import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const rootURL = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, rootURL), 'utf8');
const [databaseText, firestore, storage] = await Promise.all([
  read('database.rules.json'), read('firestore.rules'), read('storage.rules'),
]);
const rules = JSON.parse(databaseText).rules;
const PROJECT = 'demo-nexus-local';

function entries(node, path = []) {
  return Object.entries(node).flatMap(([key, value]) =>
    key.startsWith('.') ? [{ path, key, value }]
      : entries(value, [...path, key]));
}

// OFFLINE predicate checks, NOT a Firebase rules compiler or emulator. These
// evaluate the actual RTDB expressions and ancestor grants. They deliberately
// do not pretend to model queries, atomic validation, null pruning, or listeners.
function valueAt(tree, path) {
  return path.reduce((value, key) => value?.[key], tree) ?? null;
}
function snapshot(tree, path = []) {
  const value = () => valueAt(tree, path);
  return {
    val: value,
    exists: () => value() !== null,
    child: (key) => snapshot(tree, [...path, ...String(key).split('/')]),
    parent: () => snapshot(tree, path.slice(0, -1)),
    isString: () => typeof value() === 'string',
    isNumber: () => typeof value() === 'number',
    isBoolean: () => typeof value() === 'boolean',
    hasChild: (key) => valueAt(tree, [...path, ...key.split('/')]) !== null,
    hasChildren: (keys) => keys
      ? keys.every((key) => valueAt(tree, [...path, ...key.split('/')]) !== null)
      : value() !== null && typeof value() === 'object' && Object.keys(value()).length > 0,
  };
}
function predicate(expression, { before, after = before, path = [], auth, variables = {} }) {
  if (typeof expression !== 'string') return expression === true;
  try {
    return runInNewContext(`
      String.prototype.matches = function (pattern) { return pattern.test(this); };
      String.prototype.contains = function (value) { return this.includes(value); };
      String.prototype.beginsWith = function (value) { return this.startsWith(value); };
      Boolean(${expression});
    `, {
      auth, data: snapshot(before, path), newData: snapshot(after, path),
      root: snapshot(before), now: Date.now(), ...variables,
    }, { timeout: 100 }) === true;
  } catch {
    // Invalid/missing token fields and invalid snapshot operations fail closed.
    return false;
  }
}
function writeGrant(path, context) {
  const segments = path.split('/');
  let node = rules;
  const variables = {};
  for (let i = 0; node && i <= segments.length; i++) {
    if (predicate(node['.write'], { ...context, path: segments.slice(0, i), variables })) return true;
    if (i === segments.length) break;
    const key = Object.hasOwn(node, segments[i]) ? segments[i]
      : Object.keys(node).find((candidate) => candidate.startsWith('$'));
    if (!key) return false;
    if (key.startsWith('$')) variables[key] = segments[i];
    node = node[key];
  }
  return false;
}
const invitation = (email, type = 'Domain Expert') => ({
  email, type, status: 'Joined', access: 'Forum', name: 'Fictional rules user',
  enabled: true, disabled: false,
});
const token = (id, role = 'Domain Expert', overrides = {}) => ({
  uid: `firebase-${id}`, // Intentionally different from the app/invitation ID.
  token: {
    email: `${id}@example.test`, email_verified: true,
    nexusUserId: id, nexusRole: role, nexusAccess: 'Forum', nexusEnabled: true,
    ...overrides,
  },
});
const fixtures = {
  invitedUsers: {
    'rules-admin': invitation('rules-admin@example.test', 'ADMIN'),
    'rules-alice': invitation('rules-alice@example.test'),
    'rules-bob': invitation('rules-bob@example.test'),
  },
};
const admin = token('rules-admin', 'ADMIN');
const alice = token('rules-alice');
const bob = token('rules-bob');

test('RTDB JSON and all expressions parse offline (not Firebase compilation)', () => {
  for (const { value } of entries(rules)) {
    if (typeof value === 'string') {
      assert.doesNotThrow(() => new Function('auth', 'data', 'newData', 'root', 'now',
        '$userId', '$categoryId', '$forumId', '$postId', '$replyId', '$emailKey',
        '$notificationId', '$requestId', '$reportId', '$urlHash', `return (${value});`));
    }
  }
});

test('unknown roots and invitation collection replacements have no write grant', () => {
  assert.equal(rules['.read'], false);
  assert.equal(rules['.write'], false);
  assert.ok(!Object.keys(rules).some((key) => key.startsWith('$')));
  assert.equal(rules.invitedUsers['.write'], undefined);
  assert.equal(rules.invitedUsers.$userId['.write'].includes("auth.token.nexusRole == 'ADMIN'"), true);
  for (const auth of [admin, alice]) {
    for (const path of ['unknown/path', 'invitedUsers', 'boards/private/tasks/new']) {
      assert.equal(writeGrant(path, { auth, before: fixtures }), false, path);
    }
  }
});

test('every RTDB grant requires verified, enabled, claimed invited access', () => {
  for (const { path, key, value } of entries(rules)) {
    if (!['.read', '.write'].includes(key) || value === false) continue;
    const label = `${path.join('/')}/${key}`;
    assert.equal(typeof value, 'string', label);
    for (const expected of ['auth != null', 'email_verified == true', 'nexusEnabled == true', 'nexusUserId', 'nexusAccess']) {
      assert.ok(value.includes(expected), `${label}: missing ${expected}`);
    }
    assert.ok(value.includes('nexusUserId.matches(') || value.includes('$userId == auth.token.nexusUserId'),
      `${label}: ownership must not degrade to null == null`);
    const variables = Object.fromEntries(path.filter((part) => part.startsWith('$')).map((part) => [part, 'rules-alice']));
    assert.equal(predicate(value, {
      before: {}, auth: token('unused', 'ADMIN', { nexusUserId: null }), variables,
      path: path.map((part) => part.startsWith('$') ? 'rules-alice' : part),
    }), false, `${label}: missing app ID must fail closed even with missing owner data`);
  }
});

test('active admin predicate uses authoritative invitation, not uid or a payload role', () => {
  assert.equal(writeGrant('invitedUsers/rules-bob/type', { auth: admin, before: fixtures }), true);
  for (const auth of [null, { uid: 'rules-admin', token: {} }, alice,
    token('rules-admin', 'ADMIN', { email_verified: false }),
    token('rules-admin', 'ADMIN', { nexusEnabled: false }),
    token('rules-admin', 'ADMIN', { nexusAccess: 'Trainee' }),
    token('rules-admin', 'ADMIN', { email: 'someone-else@example.test' }),
  ]) {
    assert.equal(writeGrant('invitedUsers/rules-bob/type', { auth, before: fixtures }), false);
  }
});

test('stale ADMIN claim cannot perform RTDB privileged writes after live revocation', () => {
  for (const patch of [
    { status: 'Inactive' }, { status: 'Disabled' }, { enabled: false },
    { disabled: true }, { type: 'Domain Expert' }, { access: 'Trainee' },
    { email: 'changed@example.test' },
  ]) {
    const before = structuredClone(fixtures);
    Object.assign(before.invitedUsers['rules-admin'], patch);
    for (const path of ['invitedUsers/rules-bob/type', 'categories/new', 'linkPreviews/new']) {
      assert.equal(writeGrant(path, { auth: admin, before }), false, JSON.stringify({ patch, path }));
    }
  }
  const removed = structuredClone(fixtures);
  delete removed.invitedUsers['rules-admin'];
  assert.equal(writeGrant('invitedUsers/rules-bob/type', { auth: admin, before: removed }), false);
  const legacy = structuredClone(fixtures);
  legacy.invitedUsers['rules-admin'].type = 'General Agents';
  assert.equal(writeGrant('invitedUsers/rules-bob/type', { auth: admin, before: legacy }), true);
  assert.equal(writeGrant('invitedUsers/rules-bob/type', {
    auth: token('rules-admin', 'General Agents'), before: legacy,
  }), false, 'Only the trusted canonical ADMIN claim elevates the legacy alias');
});

test('self grants exist only on safe invitation leaves, never on invitation parents', () => {
  const safe = ['name', 'profileImage', 'isOnline', 'lastSeen', 'lastActivity'];
  const actual = Object.entries(rules.invitedUsers.$userId)
    .filter(([key, value]) => !key.startsWith('.') && value['.write']).map(([key]) => key);
  assert.deepEqual(actual.sort(), safe.sort());
  for (const leaf of safe) {
    assert.equal(writeGrant(`invitedUsers/rules-alice/${leaf}`, { auth: alice, before: fixtures }), true, leaf);
    assert.equal(writeGrant(`invitedUsers/rules-alice/${leaf}`, { auth: bob, before: fixtures }), false, leaf);
  }
  for (const leaf of ['', 'type', 'access', 'permissions', 'status', 'email', 'enabled', 'disabled', 'boards', 'teamMembers', 'unknown']) {
    assert.equal(writeGrant(`invitedUsers/rules-alice${leaf ? `/${leaf}` : ''}`, {
      auth: alice, before: fixtures,
    }), false, leaf || 'parent');
  }
  assert.equal(writeGrant(`invitedUsers/${alice.uid}/name`, { auth: alice, before: fixtures }), false);
});

test('invitation required fields and email immutability resist partial deletion/rebinding', () => {
  const path = ['invitedUsers', 'rules-alice'];
  const after = structuredClone(fixtures);
  delete after.invitedUsers['rules-alice'].email;
  assert.equal(predicate(rules.invitedUsers.$userId['.validate'], {
    before: fixtures, after, path, auth: admin,
  }), false);
  after.invitedUsers['rules-alice'].email = 'attacker@example.test';
  assert.equal(predicate(rules.invitedUsers.$userId.email['.validate'], {
    before: fixtures, after, path: [...path, 'email'], auth: admin,
  }), false);
});

test('safe and privileged multi-path targets do not share a self parent grant', () => {
  const safePaths = ['invitedUsers/rules-alice/name', 'invitedUsers/rules-alice/lastSeen'];
  assert.ok(safePaths.every((path) => writeGrant(path, { auth: alice, before: fixtures })));
  assert.equal([...safePaths, 'invitedUsers/rules-alice/type']
    .every((path) => writeGrant(path, { auth: alice, before: fixtures })), false);
});

test('presence is own app ID only and rejects unknown fields by validation', () => {
  assert.equal(writeGrant('presence/rules-alice', { auth: alice, before: fixtures }), true);
  assert.equal(writeGrant('presence/rules-bob', { auth: alice, before: fixtures }), false);
  assert.equal(rules.presence.$userId.$field['.validate'], false);
});

test('legacy post parent grants cannot rewrite another author or arbitrary replies', () => {
  const before = structuredClone(fixtures);
  before.post = { category: { forum: { thread: {
    userID: 'rules-alice', userType: 'Domain Expert', title: 'Fictional post', timestamp: 1,
  } } } };
  const after = structuredClone(before);
  after.post.category.forum.thread.userID = 'rules-bob';
  assert.equal(writeGrant('post/category/forum/thread', { auth: alice, before, after }), false);
  assert.equal(writeGrant('post/category/forum/thread/description', { auth: alice, before }), true);
  assert.equal(writeGrant('post/category/forum/thread/description', { auth: bob, before }), false);
  assert.equal(writeGrant('post/category/forum/thread/likes/rules-bob', { auth: alice, before }), false);
  assert.equal(writeGrant('post/category/forum/thread/likes/rules-alice', { auth: alice, before }), true);
  assert.equal(writeGrant('post/category/forum/thread/replies', { auth: alice, before }), false);
});

test('Firestore and Storage have trusted-claims gates and explicit deny fallback', () => {
  for (const source of [firestore, storage]) {
    assert.match(source, /rules_version = '2'/);
    assert.match(source, /function invited\(\)/);
    assert.match(source, /request\.auth\.token\.email_verified == true/);
    assert.match(source, /request\.auth\.token\.nexusEnabled == true/);
    assert.match(source, /request\.auth\.token\.nexusUserId/);
    assert.match(source, /allow read, write: if false;/);
    assert.doesNotMatch(source, /allow\s+[^;]+:\s*if\s+(true|request\.auth\s*!=\s*null)\s*;/);
  }
  assert.match(firestore, /data\.createdBy == userId\(\) \|\| userId\(\) in data\.members/);
  assert.match(firestore, /unchanged\(\['createdBy', 'createdAt', 'id'\]\)/);
  assert.doesNotMatch(firestore, /request\.auth\.uid\s*==/);
  assert.match(storage, /sameOwner\(\)/);
  assert.match(storage, /folder == 'Board Management'/);
  assert.doesNotMatch(storage, /allow list:/);
  // These forbidden MIME values must not appear in a positive comparison/list.
  assert.doesNotMatch(storage, /['"](?:text\/html|image\/svg\+xml|application\/javascript|application\/octet-stream)['"]/);
});

// Opt-in integration is for the parent, AFTER it has started local emulators
// with these files. No package installation, startup, rules deployment, network
// activity, or fixture writes happen in the default/offline test invocation.
const integration = process.env.NEXUS_RULES_EMULATOR_TESTS === '1';
function localEndpoint(name, value = process.env[name]) {
  assert.match(value ?? '', /^(127\.0\.0\.1|localhost):[0-9]{1,5}$/, `${name} must be an explicit loopback host:port`);
  const [host, portText] = value.split(':');
  const port = Number(portText);
  assert.ok(port > 0 && port <= 65535, `${name} port out of range`);
  return { host, port, value };
}
function localProject(environment) {
  for (const name of ['GCLOUD_PROJECT', 'GOOGLE_CLOUD_PROJECT', 'FIREBASE_PROJECT_ID']) {
    if (environment[name]) assert.equal(environment[name], PROJECT, `${name} must be ${PROJECT}`);
  }
}

// Safety checks run BEFORE SDK imports and cannot fall back to a real project.
test('emulator opt-in rejects missing/non-loopback endpoints and foreign project IDs', () => {
  for (const invalid of ['', 'firebase.example.test:9000', '0.0.0.0:9000', '127.0.0.1:0', '127.0.0.1:65536', 'http://localhost:9000']) {
    assert.throws(() => localEndpoint('test-endpoint', invalid));
  }
  assert.deepEqual(localEndpoint('test-endpoint', '127.0.0.1:9000'), { host: '127.0.0.1', port: 9000, value: '127.0.0.1:9000' });
  assert.doesNotThrow(() => localProject({ GCLOUD_PROJECT: PROJECT }));
  assert.throws(() => localProject({ GCLOUD_PROJECT: 'not-a-local-demo' }));
  if (integration) {
    for (const name of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_DATABASE_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST']) localEndpoint(name);
    localProject(process.env);
  }
});

test('Firebase emulator authorization integration (explicit local opt-in only)', {
  skip: !integration, timeout: 120000,
}, async (t) => {
  const fsHost = localEndpoint('FIRESTORE_EMULATOR_HOST');
  const rtdbHost = localEndpoint('FIREBASE_DATABASE_EMULATOR_HOST');
  const storageHost = localEndpoint('FIREBASE_STORAGE_EMULATOR_HOST');
  localProject(process.env);

  const [appSDK, fs, rtdb, files, adminSDK, adminFS, adminRTDB] = await Promise.all([
    import('firebase/app'), import('firebase/firestore'), import('firebase/database'),
    import('firebase/storage'), import('firebase-admin/app'),
    import('firebase-admin/firestore'), import('firebase-admin/database'),
  ]);
  const run = `rules-${process.pid}-${Date.now()}`;
  const ids = { admin: `${run}-admin`, alice: `${run}-alice`, bob: `${run}-bob` };
  const databaseURL = `http://${rtdbHost.value}/?ns=${PROJECT}-default-rtdb`;
  const apps = [];
  const cleanupRTDB = new Set();
  const cleanupFS = new Set();
  const cleanupFiles = new Set();
  const fixtureApp = adminSDK.initializeApp({
    projectId: PROJECT, databaseURL,
    // Emulator-only credential: never consult ADC or a real service account.
    credential: { getAccessToken: async () => ({ access_token: 'owner', expires_in: 3600 }) },
  }, `${run}-fixtures`);
  const fixtureDB = adminRTDB.getDatabase(fixtureApp);
  // The Admin getFirestore(app) factory rejects a custom RTDB-only credential.
  // Its exported Firestore constructor instead supports an explicit insecure
  // emulator channel, which supplies the emulator owner header without ADC.
  const fixtureFS = new adminFS.Firestore({
    projectId: PROJECT, host: fsHost.value, ssl: false, preferRest: false,
  });

  function client(label, role, overrides = {}) {
    const id = ids[label] ?? `${run}-${label}`;
    const app = appSDK.initializeApp({
      projectId: PROJECT, apiKey: 'emulator-only-not-a-live-key', databaseURL,
      storageBucket: `${PROJECT}.appspot.com`,
    }, `${run}-${label}-${apps.length}`);
    apps.push(app);
    const claims = role === null ? null : {
      sub: `firebase-${id}`, email: `${id}@example.test`, email_verified: true,
      nexusUserId: id, nexusRole: role, nexusAccess: 'Forum', nexusEnabled: true, ...overrides,
    };
    const options = claims ? { mockUserToken: claims } : undefined;
    const firestoreDB = fs.getFirestore(app);
    fs.connectFirestoreEmulator(firestoreDB, fsHost.host, fsHost.port, options);
    const realtimeDB = rtdb.getDatabase(app);
    rtdb.connectDatabaseEmulator(realtimeDB, rtdbHost.host, rtdbHost.port, options);
    const bucket = files.getStorage(app);
    files.connectStorageEmulator(bucket, storageHost.host, storageHost.port, options);
    return { fs: firestoreDB, db: realtimeDB, bucket, id };
  }
  const adminClient = client('admin', 'ADMIN');
  const aliceClient = client('alice', 'Domain Expert');
  const bobClient = client('bob', 'Domain Expert');
  const unauthenticated = client('anonymous', null);
  const uninvited = client('uninvited', 'Domain Expert', { nexusUserId: '', nexusEnabled: false });
  const authOnly = client('auth-only', 'Domain Expert', {
    nexusUserId: undefined, nexusRole: undefined, nexusAccess: undefined, nexusEnabled: undefined,
  });
  const unverified = client('unverified', 'ADMIN', { email_verified: false });
  const wrongEmail = client('admin', 'ADMIN', { email: 'not-the-invited-admin@example.test' });
  const denied = (promise) => assert.rejects(promise, (error) =>
    /permission[-_ ]denied|storage\/unauthorized/i.test(`${error?.code} ${error?.message}`));
  const rpath = (client, path) => rtdb.ref(client.db, path);
  const fpath = (client, path) => fs.doc(client.fs, path);
  const seedRTDB = async (path, value) => {
    cleanupRTDB.add(path);
    await fixtureDB.ref(path).set(value);
  };
  const seedFS = async (path, value) => {
    cleanupFS.add(path);
    await fixtureFS.doc(path).set(value);
  };
  const upload = async (client, path, data, metadata) => {
    const result = await files.uploadBytes(files.ref(client.bucket, path), data, metadata);
    cleanupFiles.add(path);
    return result;
  };

  t.after(async () => {
    // Delete only this run's fictional fixtures, never clear a whole emulator.
    try {
      for (const path of cleanupFiles) {
        try { await files.deleteObject(files.ref(adminClient.bucket, path)); }
        catch (error) { if (error?.code !== 'storage/object-not-found') throw error; }
      }
      for (const path of [...cleanupFS].sort((a, b) => b.length - a.length)) await fixtureFS.doc(path).delete();
      for (const path of cleanupRTDB) await fixtureDB.ref(path).remove();
    } finally {
      await Promise.all(apps.map((app) => appSDK.deleteApp(app)));
      await fixtureFS.terminate();
      await adminSDK.deleteApp(fixtureApp);
    }
  });

  for (const [label, id] of Object.entries(ids)) {
    await seedRTDB(`invitedUsers/${id}`, invitation(`${id}@example.test`, label === 'admin' ? 'ADMIN' : 'Domain Expert'));
  }
  const board = `boards/${run}-private`;
  const list = `${board}/lists/${run}-list`;
  const task = `${board}/tasks/${run}-task`;
  await seedFS(board, { name: 'Fictional private board', createdBy: ids.admin, members: [ids.alice], settings: {} });
  await seedFS(list, { boardId: `${run}-private`, name: 'To Do', position: 0 });
  await seedFS(task, {
    boardId: `${run}-private`, listId: `${run}-list`, title: 'Fictional task',
    createdBy: ids.alice, status: 'todo', assignedTo: [ids.alice],
  });
  await seedRTDB(`categories/${run}`, { name: 'Fictional category' });
  const existingFile = `uploads/${run}-fixture.txt`;
  await upload(adminClient, existingFile, new Uint8Array([65]), { contentType: 'text/plain' });

  await t.test('anonymous, auth-only, uninvited, and unverified clients cannot read business data', async () => {
    for (const client of [unauthenticated, authOnly, uninvited, unverified]) {
      await denied(fs.getDoc(fpath(client, board)));
      await denied(rtdb.get(rpath(client, 'invitedUsers')));
      await denied(files.getMetadata(files.ref(client.bucket, existingFile)));
    }
  });

  await t.test('self profile leaves work; role escalation, UID confusion, parent and mixed writes fail', async () => {
    const row = `invitedUsers/${ids.alice}`;
    await rtdb.update(rpath(aliceClient, row), { name: 'Fictional Alice', lastSeen: Date.now() });
    for (const patch of [
      { type: 'ADMIN' }, { access: 'Trainee' }, { permissions: { canManageUsers: true } },
      { enabled: true }, { disabled: false }, { status: 'Joined' }, { boards: ['stolen'] },
      { teamMembers: [ids.bob] }, { email: 'rebound@example.test' },
    ]) await denied(rtdb.update(rpath(aliceClient, row), patch));
    await denied(rtdb.set(rpath(aliceClient, row), invitation(`${ids.alice}@example.test`, 'ADMIN')));
    await denied(rtdb.set(rpath(aliceClient, `invitedUsers/firebase-${ids.alice}/name`), 'UID is not an app ID'));
    await denied(rtdb.update(rtdb.ref(aliceClient.db), {
      [`${row}/name`]: 'Must not commit', [`${row}/type`]: 'ADMIN',
    }));
    assert.equal((await fixtureDB.ref(`${row}/name`).get()).val(), 'Fictional Alice');
    await denied(rtdb.remove(rpath(aliceClient, `${row}/type`)));
    await denied(rtdb.update(rpath(bobClient, row), { name: 'Not mine' }));
    await rtdb.set(rpath(aliceClient, `presence/${ids.alice}`), { state: 'online', timestamp: Date.now() });
    cleanupRTDB.add(`presence/${ids.alice}`);
    await denied(rtdb.set(rpath(aliceClient, `presence/${ids.bob}`), { state: 'online', timestamp: Date.now() }));
    await denied(rtdb.update(rpath(aliceClient, `presence/${ids.alice}`), { nexusRole: 'ADMIN' }));
  });

  await t.test('live active ADMIN can invite/change permissions; stale admin and mismatched email cannot', async () => {
    const added = `invitedUsers/${run}-new-invite`;
    cleanupRTDB.add(added);
    await rtdb.set(rpath(adminClient, added), invitation(`${run}-new-invite@example.test`));
    await rtdb.update(rpath(adminClient, added), { type: 'ADMIN', permissions: ['canManageUsers'] });
    await denied(rtdb.update(rpath(adminClient, added), { email: 'rebound@example.test' }));
    await denied(rtdb.set(rpath(wrongEmail, `categories/${run}-wrong-email`), { name: 'Denied' }));
    const original = invitation(`${ids.admin}@example.test`, 'ADMIN');
    for (const patch of [{ type: 'Domain Expert' }, { status: 'Inactive' }, { enabled: false }, { disabled: true }, { access: 'Trainee' }]) {
      await fixtureDB.ref(`invitedUsers/${ids.admin}`).set({ ...original, ...patch });
      await denied(rtdb.update(rpath(adminClient, added), { type: 'Domain Expert' }));
      await denied(rtdb.update(rpath(adminClient, `categories/${run}`), { name: 'Denied' }));
    }
    // This is an intentional demonstration of claims staleness, not a failure:
    // Firestore cannot see the live RTDB invitation (currently access=Trainee).
    const staleDoc = `Evals/${run}-stale-token`;
    cleanupFS.add(staleDoc);
    await fs.setDoc(fpath(adminClient, staleDoc), { fictional: true });
    await fixtureDB.ref(`invitedUsers/${ids.admin}`).set(original);
    await rtdb.remove(rpath(adminClient, added));
  });

  await t.test('board queries and nested content enforce members/creator with immutable ownership', async () => {
    assert.equal((await fs.getDoc(fpath(aliceClient, board))).exists(), true);
    await denied(fs.getDoc(fpath(bobClient, board)));
    await denied(fs.getDoc(fpath(bobClient, task)));
    await denied(fs.getDocs(fs.collection(aliceClient.fs, 'boards')));
    const memberQuery = fs.query(fs.collection(aliceClient.fs, 'boards'), fs.where('members', 'array-contains', ids.alice));
    assert.ok((await fs.getDocs(memberQuery)).docs.some((doc) => doc.id === `${run}-private`));
    await fs.getDocs(fs.collection(aliceClient.fs, `${board}/lists`));
    await fs.getDocs(fs.collection(aliceClient.fs, `${board}/tasks`));
    await denied(fs.updateDoc(fpath(aliceClient, board), { members: [ids.alice, ids.bob] }));
    await denied(fs.updateDoc(fpath(aliceClient, task), { createdBy: ids.bob }));
    await denied(fs.updateDoc(fpath(adminClient, board), { createdBy: ids.alice }));
    await fs.updateDoc(fpath(aliceClient, task), { title: 'Updated by a board member' });
    const comment = `${task}/comments/${run}-comment`;
    cleanupFS.add(comment);
    await fs.setDoc(fpath(aliceClient, comment), {
      boardId: `${run}-private`, taskId: `${run}-task`, authorId: ids.alice,
      authorType: 'Domain Expert', content: 'Fictional comment',
    });
    await denied(fs.updateDoc(fpath(aliceClient, comment), { authorId: ids.bob }));
    await denied(fs.getDoc(fpath(bobClient, comment)));
    await denied(fs.setDoc(fpath(aliceClient, `${task}/comments/${run}-impersonated`), {
      boardId: `${run}-private`, taskId: `${run}-task`, authorId: ids.bob,
      authorType: 'ADMIN', content: 'Denied',
    }));
    await fs.updateDoc(fpath(adminClient, board), { members: [ids.alice, ids.bob] });
    await fs.getDoc(fpath(bobClient, board));
    await fs.updateDoc(fpath(adminClient, board), { members: [ids.alice] });
    await denied(fs.getDocFromServer(fpath(bobClient, board)));
  });

  await t.test('team task mirrors cannot bypass a linked private board', async () => {
    const teamId = `${run}-team`;
    const teamPath = `teams/${teamId}`;
    const taskPath = `team-tasks/${run}-team-task`;
    await seedFS(teamPath, {
      teamName: 'Fictional team', createdBy: ids.admin, teamRepresentative: ids.alice,
      teamMembers: [ids.alice, ids.bob], boardId: `${run}-private`, isActive: true,
    });
    cleanupFS.add(taskPath);
    await fs.setDoc(fpath(aliceClient, taskPath), {
      teamId, boardId: `${run}-private`, boardTaskId: `${run}-task`,
      title: 'Fictional mirrored task', createdBy: ids.alice, assignedTo: [ids.alice], status: 'todo',
    });
    await fs.getDoc(fpath(bobClient, teamPath)); // Team directory metadata is internal-wide.
    await denied(fs.getDoc(fpath(bobClient, taskPath))); // Even though Bob is a team member.
    await fs.getDocs(fs.query(fs.collection(aliceClient.fs, 'team-tasks'), fs.where('teamId', '==', teamId)));
    await denied(fs.getDocs(fs.collection(aliceClient.fs, 'team-tasks')));
    await denied(fs.updateDoc(fpath(aliceClient, taskPath), { teamId: 'other-team' }));
    await denied(fs.updateDoc(fpath(aliceClient, taskPath), { boardId: 'other-board' }));
    await denied(fs.updateDoc(fpath(aliceClient, teamPath), { teamMembers: [ids.alice] }));
  });

  await t.test('admin provisioning on behalf and ordinary self-created boards both work', async () => {
    const own = `boards/${run}-own`;
    cleanupFS.add(own);
    await fs.setDoc(fpath(aliceClient, own), { name: 'Fictional own board', createdBy: ids.alice, members: [ids.alice] });
    const createdQuery = fs.query(fs.collection(aliceClient.fs, 'boards'), fs.where('createdBy', '==', ids.alice));
    assert.ok((await fs.getDocs(createdQuery)).docs.some((doc) => doc.id === `${run}-own`));
    await denied(fs.setDoc(fpath(aliceClient, `boards/${run}-forged`), { name: 'Denied', createdBy: ids.bob, members: [ids.alice] }));
    const delegated = `boards/${run}-delegated`;
    cleanupFS.add(delegated);
    await fs.setDoc(fpath(adminClient, delegated), { name: 'Fictional team board', createdBy: ids.alice, members: [ids.alice] });
    const delegatedList = `${delegated}/lists/${run}-delegated-list`;
    const delegatedTask = `${delegated}/tasks/${run}-delegated-task`;
    cleanupFS.add(delegatedList);
    cleanupFS.add(delegatedTask);
    const batch = fs.writeBatch(adminClient.fs);
    batch.set(fpath(adminClient, delegatedList), { boardId: `${run}-delegated`, name: 'To Do', position: 0 });
    batch.set(fpath(adminClient, delegatedTask), {
      boardId: `${run}-delegated`, listId: `${run}-delegated-list`, title: 'Fictional welcome task',
      createdBy: ids.alice, status: 'todo', assignedTo: [ids.alice],
    });
    await batch.commit();
  });

  await t.test('global configs are ADMIN-write, invited-read, and unknown paths deny even ADMIN', async () => {
    for (const path of [`Evals/${run}`, `forumshift/${run}`, `data-progression-featurewise/${run}`]) {
      cleanupFS.add(path);
      await fs.setDoc(fpath(adminClient, path), { createdBy: ids.admin, name: 'Fictional config' });
      await fs.getDoc(fpath(aliceClient, path));
      await denied(fs.updateDoc(fpath(aliceClient, path), { name: 'Denied' }));
      await fs.updateDoc(fpath(adminClient, path), { name: 'Updated by ADMIN' });
    }
    await fs.getDocs(fs.collection(aliceClient.fs, 'Evals'));
    await fs.getDocs(fs.collection(aliceClient.fs, 'forumshift'));
    await denied(fs.setDoc(fpath(adminClient, `unknown/${run}`), { fictional: true }));
    await denied(rtdb.set(rpath(adminClient, `unknown/${run}`), { fictional: true }));
    await denied(fs.setDoc(fpath(adminClient, `${board}/unknown/${run}`), { fictional: true }));
  });

  await t.test('clients cannot forge scheduler leases or durable receipts', async () => {
    const path = `scheduled_posts/${run}/general/job`;
    const value = { userID: ids.alice, userType: 'Domain Expert', title: 'Fictional schedule', status: 'scheduled', scheduledFor: '2099-01-01T00:00:00.000Z', views: { count: 0 } };
    cleanupRTDB.add(`scheduled_posts/${run}`);
    await rtdb.set(rpath(aliceClient, path), value);
    for (const patch of [{ _scheduler: { token: 'forged', leaseUntil: 9999999999999 } }, { processing: true }, { processingStarted: 1 }, { processingError: 'forged' }]) {
      await denied(rtdb.update(rpath(adminClient, path), patch));
    }
    await denied(rtdb.set(rpath(adminClient, `_scheduling_receipts/${run}/general/forged`), { publishedAt: 1 }));
  });

  await t.test('Storage enforces invited access, bounded safe types, and bound owner/admin deletion', async () => {
    const flat = `uploads/${run}-flat.txt`;
    await upload(aliceClient, flat, new Uint8Array([65]), { contentType: 'text/plain' });
    await files.getMetadata(files.ref(bobClient.bucket, flat)); // Known internal-wide visibility.
    await denied(files.deleteObject(files.ref(aliceClient.bucket, flat))); // No owner metadata.
    await denied(upload(bobClient, flat, new Uint8Array([66]), { contentType: 'text/plain' }));
    const owned = `Board Management/attachments/${run}-owned.txt`;
    await upload(aliceClient, owned, new Uint8Array([65]), {
      contentType: 'text/plain', customMetadata: { nexusUserId: ids.alice, firebaseUid: `firebase-${ids.alice}` },
    });
    await denied(files.deleteObject(files.ref(bobClient.bucket, owned)));
    await denied(files.updateMetadata(files.ref(aliceClient.bucket, owned), {
      customMetadata: { nexusUserId: ids.bob, firebaseUid: `firebase-${ids.bob}` },
    }));
    await files.deleteObject(files.ref(aliceClient.bucket, owned));
    for (const [extension, contentType] of [
      ['html', 'text/html'], ['svg', 'image/svg+xml'], ['js', 'application/javascript'], ['bin', 'application/octet-stream'],
    ]) await denied(upload(aliceClient, `uploads/${run}-unsafe.${extension}`, new Uint8Array([65]), { contentType }));
    await denied(upload(aliceClient, `unknown/${run}.txt`, new Uint8Array([65]), { contentType: 'text/plain' }));
    await denied(upload(uninvited, `uploads/${run}-uninvited.txt`, new Uint8Array([65]), { contentType: 'text/plain' }));
    await denied(upload(aliceClient, `uploads/${run}-oversize.txt`, new Uint8Array(10 * 1024 * 1024 + 1), { contentType: 'text/plain' }));
    await denied(upload(aliceClient, `uploads/${run}-spoofed.txt`, new Uint8Array([65]), {
      contentType: 'text/plain', customMetadata: { nexusUserId: ids.bob, firebaseUid: `firebase-${ids.bob}` },
    }));
    await files.deleteObject(files.ref(adminClient.bucket, flat));
  });
});
