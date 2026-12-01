import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Timestamp } from 'firebase/firestore';
import { activeInvitation, canonicalRole, sameOrigin, validApplicationId } from '../src/app/lib/auth-policy.ts';
import { decryptObject, decryptText, encryptObject } from '../src/app/utils/encryption.ts';

const invitation = { email: 'member@example.test', type: 'In-House Team', access: 'Forum', status: 'Invited' };
test('canonical roles use an allowlist, including legacy administrator aliases', () => {
  assert.equal(canonicalRole(' general agents '), 'ADMIN');
  assert.equal(canonicalRole('Admin'), 'ADMIN');
  assert.equal(canonicalRole('In-House Team TL'), 'In-House Team TL');
  for (const role of ['', 'root', '__proto__', 'constructor', null, 4]) assert.equal(canonicalRole(role), null);
});
test('valid invitations require the verified identity email and bound UID', () => {
  assert.equal(activeInvitation(invitation, 'MEMBER@example.test', 'uid-1'), true);
  assert.equal(activeInvitation({ ...invitation, status: 'Joined', firebaseUid: 'uid-1' }, invitation.email, 'uid-1'), true);
  assert.equal(activeInvitation({ ...invitation, firebaseUid: 'someone-else' }, invitation.email, 'uid-1'), false);
  assert.equal(activeInvitation(invitation, 'attacker@example.test', 'uid-1'), false);
  assert.equal(activeInvitation(invitation, invitation.email, ''), false);
});
test('disabled and malformed invitations fail closed', () => {
  for (const change of [{ status: 'Disabled' }, { status: 'Pending' }, { enabled: false }, { disabled: true }, { type: 'root' }, { access: 'Owner' }, { email: undefined }]) {
    assert.equal(activeInvitation({ ...invitation, ...change }, invitation.email, 'uid-1'), false);
  }
  assert.equal(activeInvitation(null, invitation.email, 'uid-1'), false);
});
test('legacy invitation IDs cannot inject database paths', () => {
  for (const id of ['demo-admin', '-firebase_push_id', 'abc_123']) assert.equal(validApplicationId(id), true);
  for (const id of ['a/b', 'a.b', 'a#b', '', 'x'.repeat(129), null]) assert.equal(validApplicationId(id), false);
});
test('session mutations require an exact same-origin request', () => {
  assert.equal(sameOrigin('http://127.0.0.1:3012', 'http://127.0.0.1:3012', 'same-origin'), true);
  for (const origin of [null, 'https://evil.example', 'null', 'http://localhost:3012', 'http://127.0.0.1:3012.evil.example']) {
    assert.equal(sameOrigin(origin, 'http://127.0.0.1:3012', null), false);
  }
  assert.equal(sameOrigin('https://nexus.example', 'https://nexus.example', 'cross-site'), false);
});
test('new forum writes keep identity, query fields, and Timestamp objects canonical', async () => {
  const time = Timestamp.fromMillis(1000);
  const post = { authorId: 'demo-member', status: 'scheduled', createdAt: time, scheduledFor: time, title: 'Hello' };
  const written = await encryptObject(post);
  assert.equal(written.authorId, post.authorId);
  assert.equal(written.status, 'scheduled');
  assert.equal(written.createdAt, time);
  const read = await decryptObject(written);
  assert.equal(read.scheduledFor.toMillis(), 1000);
  assert.equal(read.scheduledFor, time);
});
test('legacy FB_ text remains readable without pretending it is secure encryption', async () => {
  const text = 'Hello नमस्ते';
  const encoded = `FB_${btoa(encodeURIComponent(text))}`;
  assert.equal(await decryptText(encoded), text);
  assert.equal(await decryptText('ordinary text'), 'ordinary text');
  assert.equal(await decryptText('FB_%%%'), 'FB_%%%');
  assert.deepEqual(await decryptObject({ title: encoded, tags: [encoded] }), { title: text, tags: [text] });
});
