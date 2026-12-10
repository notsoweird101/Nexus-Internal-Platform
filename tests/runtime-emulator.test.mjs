import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const enabled = process.env.NEXUS_RUNTIME_EMULATOR_TESTS === '1';
test('real Firebase Auth → Next session → database authorization and scheduling', { skip: !enabled, timeout: 300000 }, async t => {
  assert.equal(process.env.FIREBASE_PROJECT_ID, 'demo-nexus-local', 'Runtime tests are emulator-only.');
  for (const key of ['FIREBASE_AUTH_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_DATABASE_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST']) {
    assert.match(process.env[key] || '', /^(127\.0\.0\.1|localhost):\d+$/);
  }
  const origin = process.env.NEXUS_TEST_ORIGIN || 'http://127.0.0.1:3012';
  assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
  const { initializeApp, deleteApp } = await import('firebase-admin/app');
  const { getAuth } = await import('firebase-admin/auth');
  const { getDatabase } = await import('firebase-admin/database');
  const { getFirestore, Timestamp } = await import('firebase-admin/firestore');
  const app = initializeApp({ projectId: 'demo-nexus-local', databaseURL: process.env.FIREBASE_DATABASE_URL }, `runtime-test-${Date.now()}`);
  const adminAuth = getAuth(app), db = getDatabase(app), firestore = getFirestore(app);
  const prefix = `test-${randomUUID().slice(0, 8)}`;
  const identities = ['admin', 'member', 'uninvited', 'unverified', 'disabled'].map(role => ({
    id: `${prefix}-${role}`, email: `${prefix}-${role}@example.test`, role,
  }));
  for (const identity of identities) {
    await adminAuth.createUser({ uid: identity.id, email: identity.email, emailVerified: identity.role !== 'unverified', password: 'FixtureLocalOnly!2026' });
    if (identity.role !== 'uninvited') await db.ref(`invitedUsers/${identity.id}`).set({
      email: identity.email, name: `Fictional ${identity.role}`, status: 'Invited', access: 'Forum',
      type: identity.role === 'admin' ? 'ADMIN' : 'In-House Team', enabled: identity.role !== 'disabled',
    });
  }
  t.after(async () => {
    for (const identity of identities) {
      await db.ref(`invitedUsers/${identity.id}`).remove();
      await adminAuth.deleteUser(identity.id);
    }
    for (const path of [`scheduled_posts/${prefix}`, `post/${prefix}`, `_scheduling_receipts/${prefix}`]) await db.ref(path).remove();
    await firestore.doc(`postshift/${prefix}`).delete();
    await firestore.terminate();
    db.goOffline();
    await deleteApp(app);
  });
  const request = (path, init = {}) => fetch(`${origin}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(90000), ...init });
  const post = (path, body, cookie = '') => request(path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
  const token = async role => {
    const identity = identities.find(item => item.role === role);
    const result = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-nexus-local`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: identity.email, password: 'FixtureLocalOnly!2026', returnSecureToken: true }),
    });
    assert.equal(result.status, 200, 'Auth emulator sign in must succeed.');
    return (await result.json()).idToken;
  };
  let memberCookie, adminCookie;

  await t.test('anonymous page and API access are rejected', async () => {
    const page = await request('/home');
    assert.equal(page.status, 307);
    assert.equal(new URL(page.headers.get('location'), origin).pathname, '/login');
    assert.equal((await request('/api/session')).status, 401);
    assert.equal((await post('/api/sendEmail', { email: 'nobody@example.test', access: 'Forum' })).status, 401);
  });
  await t.test('invalid token, missing token, and cross-origin login fail closed', async () => {
    assert.equal((await post('/api/session', { idToken: 'forged' })).status, 401);
    assert.equal((await post('/api/session', {})).status, 400);
    const foreign = await request('/api/session', { method: 'POST', headers: { Origin: 'https://attacker.example', 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(foreign.status, 403);
    assert.equal((await request('/api/session', { method: 'POST', body: '{}' })).status, 403);
  });
  await t.test('uninvited, unverified, and disabled accounts cannot create sessions', async () => {
    for (const role of ['uninvited', 'unverified', 'disabled']) {
      assert.equal((await post('/api/session', { idToken: await token(role) })).status, 403, role);
    }
  });
  await t.test('forged client roles and invitation IDs never become session authority', async () => {
    const response = await post('/api/session', { idToken: await token('member'), userData: { userId: 'demo-admin', userType: 'ADMIN', access: 'Forum', name: 'Forged Admin' } });
    assert.equal(response.status, 200, await response.clone().text());
    const body = await response.json();
    assert.equal(body.user.userId, `${prefix}-member`);
    assert.equal(body.user.userType, 'In-House Team');
    assert.equal(body.user.name, 'Fictional member');
    assert.ok(body.user.expiresAt > Date.now() && body.user.expiresAt <= Date.now() + 86400000);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Max-Age=86400/i);
    memberCookie = cookie.split(';')[0];
    const member = await adminAuth.getUser(`${prefix}-member`);
    assert.equal(member.customClaims.nexusRole, 'In-House Team');
    assert.equal(member.customClaims.nexusUserId, `${prefix}-member`);
    assert.equal((await db.ref(`invitedUsers/${prefix}-member/status`).get()).val(), 'Joined');
  });
  await t.test('session-update ignores attacker-controlled role changes', async () => {
    const response = await post('/api/session/update', { userId: 'demo-admin', updates: { userType: 'ADMIN', access: 'Trainee' } }, memberCookie);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).user.userType, 'In-House Team');
    const result = await request('/api/session', { headers: { Cookie: memberCookie } });
    assert.equal((await result.json()).user.userType, 'In-House Team');
    assert.equal((await post('/api/sendEmail', { email: 'nobody@example.test', access: 'Forum' }, memberCookie)).status, 403);
  });
  await t.test('real issued claims permit self profile but reject role escalation', async () => {
    const idToken = await token('member'); // now includes trusted server-issued claims
    const address = `http://${process.env.FIREBASE_DATABASE_EMULATOR_HOST}/invitedUsers/${prefix}-member`;
    const query = `?ns=demo-nexus-local-default-rtdb&auth=${encodeURIComponent(idToken)}`;
    const own = await fetch(`${address}/name.json${query}`, { method: 'PUT', body: JSON.stringify('Fictional edited profile') });
    assert.equal(own.status, 200);
    const forged = await fetch(`${address}/type.json${query}`, { method: 'PUT', body: JSON.stringify('ADMIN') });
    assert.ok([401, 403].includes(forged.status), 'Role write must be denied by the actual RTDB emulator.');
    assert.equal((await db.ref(`invitedUsers/${prefix}-member/type`).get()).val(), 'In-House Team');
  });
  await t.test('configured-off integrations fail explicitly, without live calls', async () => {
    const response = await post('/api/session', { idToken: await token('admin') });
    assert.equal(response.status, 200);
    adminCookie = response.headers.get('set-cookie').split(';')[0];
    assert.equal((await post('/api/sendEmail', { email: 'nobody@example.test', access: 'Forum' }, adminCookie)).status, 503);
    assert.equal((await post('/Evals/api/metabase', { questionId: '7' }, adminCookie)).status, 503);
    assert.equal((await request('/api/get-zoho-token')).status, 410);
    assert.equal((await request('/api/simple-zoho-test')).status, 410);
  });
  await t.test('server rechecks disabled invitations and clears claims', async () => {
    await db.ref(`invitedUsers/${prefix}-member/enabled`).set(false);
    const response = await request('/api/session', { headers: { Cookie: memberCookie } });
    assert.equal(response.status, 401);
    assert.equal((await adminAuth.getUser(`${prefix}-member`)).customClaims.nexusEnabled, false);
  });
  await t.test('real scheduler transport publishes both stores and is replay-safe', async () => {
    const scheduled = { title: 'Fictional scheduled post', description: 'Local transport fixture', userID: `${prefix}-admin`, userType: 'ADMIN', timestamp: Date.now(), status: 'scheduled', scheduledFor: new Date(Date.now() - 60000).toISOString(), views: { count: 0 } };
    await db.ref(`scheduled_posts/${prefix}/general/due`).set(scheduled);
    await db.ref(`scheduled_posts/${prefix}/general/future`).set({ ...scheduled, scheduledFor: new Date(Date.now() + 86400000).toISOString() });
    await firestore.doc(`postshift/${prefix}`).set({ title: 'Fictional scheduled Firestore post', status: 'scheduled', scheduledFor: Timestamp.fromMillis(Date.now() - 60000), privacy: { isPrivate: false }, moderation: { moderatorApproved: true } });
    const env = { ...process.env };
    delete env.GOOGLE_APPLICATION_CREDENTIALS;
    for (let run = 0; run < 2; run++) await promisify(execFile)(process.execPath, ['functions/lib/runSchedulingLocal.js'], { cwd: new URL('../', import.meta.url), env, timeout: 60000 });
    assert.equal((await db.ref(`scheduled_posts/${prefix}/general/due`).get()).exists(), false);
    assert.equal((await db.ref(`scheduled_posts/${prefix}/general/future`).get()).exists(), true);
    const published = (await db.ref(`post/${prefix}/general`).get()).val();
    assert.equal(Object.keys(published).length, 1);
    assert.equal(published.due.status, 'published');
    assert.equal((await firestore.doc(`postshift/${prefix}`).get()).data().status, 'published');
  });
  await t.test('logout clears the cookie and rejects foreign-origin requests', async () => {
    assert.equal((await request('/api/session', { method: 'DELETE', headers: { Origin: 'https://attacker.example', Cookie: adminCookie } })).status, 403);
    const result = await request('/api/session', { method: 'DELETE', headers: { Origin: origin, Cookie: adminCookie } });
    assert.equal(result.status, 200);
    assert.match(result.headers.get('set-cookie'), /Max-Age=0/i);
  });
});
