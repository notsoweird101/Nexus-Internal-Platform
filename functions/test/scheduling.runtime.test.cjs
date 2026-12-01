'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { getApps } = require('firebase-admin/app');
const { FieldPath, Timestamp } = require('firebase-admin/firestore');
const { parseLocalOptions, validateLocalEnvironment } = require('../lib/scheduling/localEnvironment');
const { adminRtdbStore, adminFirestoreStore } = require('../lib/scheduling/adminStores');

const environment = () => ({
  SCHEDULING_PROJECT_ID: 'demo-scheduling-local',
  FIREBASE_DATABASE_EMULATOR_HOST: '127.0.0.1:9000',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
});
const all = { mode: 'publish', store: 'all' };

test('local runner validates demo project, exact loopback hosts and matching database namespace', () => {
  const local = validateLocalEnvironment(environment(), all);
  assert.deepEqual(local, { projectId: 'demo-scheduling-local', databaseURL: 'http://127.0.0.1:9000/?ns=demo-scheduling-local-default-rtdb' });
  assert.equal(validateLocalEnvironment({ ...environment(), SCHEDULING_DATABASE_NAMESPACE: 'demo-scheduling-local' }, all).databaseURL,
    'http://127.0.0.1:9000/?ns=demo-scheduling-local');
  assert.doesNotThrow(() => validateLocalEnvironment({ ...environment(), FIRESTORE_EMULATOR_HOST: '[::1]:8080' }, all));
  assert.doesNotThrow(() => validateLocalEnvironment({ ...environment(), FIRESTORE_EMULATOR_HOST: 'localhost:8080' }, all));
});

for (const [label, change] of [
  ['missing project', { SCHEDULING_PROJECT_ID: undefined }],
  ['non-demo project', { SCHEDULING_PROJECT_ID: 'not-a-demo-project' }],
  ['missing RTDB emulator', { FIREBASE_DATABASE_EMULATOR_HOST: undefined }],
  ['missing Firestore emulator', { FIRESTORE_EMULATOR_HOST: undefined }],
  ['remote RTDB host', { FIREBASE_DATABASE_EMULATOR_HOST: 'example.invalid:9000' }],
  ['remote Firestore host', { FIRESTORE_EMULATOR_HOST: 'example.invalid:8080' }],
  ['URL instead of host', { FIRESTORE_EMULATOR_HOST: 'http://127.0.0.1:8080' }],
  ['lookalike localhost', { FIRESTORE_EMULATOR_HOST: 'localhost.example.invalid:8080' }],
  ['invalid port', { FIRESTORE_EMULATOR_HOST: '127.0.0.1:65536' }],
  ['foreign namespace', { SCHEDULING_DATABASE_NAMESPACE: 'not-the-selected-project' }],
  ['credential file variable', { GOOGLE_APPLICATION_CREDENTIALS: '/does-not-exist/test-only.json' }],
]) {
  test(`local runner refuses ${label} before SDK initialization`, () => {
    assert.throws(() => validateLocalEnvironment({ ...environment(), ...change }, all));
    assert.equal(getApps().length, 0);
  });
}

test('store selection and cleanup require only the emulators they actually use', () => {
  assert.deepEqual(parseLocalOptions([]), all);
  assert.deepEqual(parseLocalOptions(['--cleanup', '--store=rtdb']), { mode: 'cleanup', store: 'rtdb' });
  assert.throws(() => parseLocalOptions(['--store=production']));
  assert.throws(() => parseLocalOptions(['--cleanup', '--store=firestore']));
  assert.throws(() => parseLocalOptions(['--now=9999999999999']));
  assert.doesNotThrow(() => validateLocalEnvironment({ ...environment(), FIRESTORE_EMULATOR_HOST: undefined }, { mode: 'cleanup', store: 'all' }));
  assert.doesNotThrow(() => validateLocalEnvironment({ ...environment(), FIREBASE_DATABASE_EMULATOR_HOST: undefined }, { mode: 'publish', store: 'firestore' }));
});

test('local CLI fails closed with no emulator environment and does not attempt a network connection', () => {
  const result = spawnSync(process.execPath, [
    '--require', path.join(__dirname, 'support/offline-only.cjs'), path.join(__dirname, '../lib/runSchedulingLocal.js'),
  ], { encoding: 'utf8', env: {}, timeout: 10000 });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /explicit demo-/);
  assert.doesNotMatch(result.stderr, /Network access is forbidden/);
});

test('both scheduled handler exports remain discoverable without initializing an Admin app', () => {
  const handlers = require('../lib/index');
  assert.deepEqual(Object.keys(handlers).sort(), ['cleanupScheduledPosts', 'publishScheduledPosts']);
  assert.equal(typeof handlers.publishScheduledPosts, 'function');
  assert.equal(typeof handlers.cleanupScheduledPosts, 'function');
  assert.equal(handlers.publishScheduledPosts.__endpoint.scheduleTrigger.schedule, '* * * * *');
  assert.equal(handlers.cleanupScheduledPosts.__endpoint.scheduleTrigger.schedule, '0 0 * * *');
  assert.equal(handlers.publishScheduledPosts.__endpoint.scheduleTrigger.retryConfig.retryCount, 3);
  assert.equal(getApps().length, 0);
});

test('Admin RTDB adapter uses Admin references and server transactions with local events disabled', async () => {
  const calls = [];
  const snapshot = { val: () => ({ value: 1 }) };
  const store = adminRtdbStore({ ref(referencePath) {
    assert.notEqual(referencePath, '', 'The real RTDB SDK rejects empty reference paths.');
    calls.push(referencePath);
    return {
      async get() { return snapshot; },
      async transaction(reduce, callback, applyLocally) {
        assert.equal(callback, undefined);
        assert.equal(applyLocally, false);
        assert.deepEqual(reduce({ existing: true }), { existing: true, changed: true });
        return { committed: true, snapshot };
      },
    };
  } });
  assert.deepEqual(await store.read('scheduled_posts'), { value: 1 });
  assert.deepEqual(await store.transaction('', current => ({ ...current, changed: true })), { committed: true, value: { value: 1 } });
  assert.deepEqual(calls, ['scheduled_posts', '/']);
});

test('Admin Firestore adapter pages the plaintext status query and rereads documents inside transactions', async () => {
  const calls = [];
  let data = { status: 'scheduled', scheduledFor: Timestamp.fromMillis(1) };
  const reference = { id: 'a' };
  const updates = [];
  const query = {
    where(field, operator, value) { calls.push(['where', field, operator, value]); return this; },
    orderBy(field) { assert.ok(field.isEqual(FieldPath.documentId())); calls.push(['orderBy']); return this; },
    limit(count) { calls.push(['limit', count]); return this; },
    startAfter(id) { calls.push(['startAfter', id]); return this; },
    async get() { return { docs: [{ id: 'a' }, { id: 'b' }] }; },
    doc(id) { assert.equal(id, 'a'); return reference; },
  };
  const store = adminFirestoreStore({
    collection(name) { assert.equal(name, 'postshift'); return query; },
    async runTransaction(callback) {
      return callback({
        async get(ref) { assert.equal(ref, reference); return { exists: data !== null, data: () => data }; },
        update(ref, patch) { assert.equal(ref, reference); updates.push(patch); },
      });
    },
  });
  assert.deepEqual(await store.listScheduled('previous', 100), ['a', 'b']);
  assert.deepEqual(calls, [['where', 'status', '==', 'scheduled'], ['orderBy'], ['limit', 100], ['startAfter', 'previous']]);
  assert.equal(await store.transactPost('a', current => current.status === 'scheduled' ? { status: 'published' } : undefined), true);
  data = null;
  assert.equal(await store.transactPost('a', current => current ? { status: 'published' } : undefined), false);
  assert.deepEqual(updates, [{ status: 'published' }]);
});
