'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Timestamp, FieldValue } = require('firebase-admin/firestore');
const { classifyFirestoreSchedule, runFirestorePublisher } = require('../lib/scheduling/firestore');
const { runScheduling, SchedulingRunError } = require('../lib/scheduling/run');
const { MemoryFirestore, MemoryRtdb, get } = require('./support/fakes.cjs');

const NOW = Date.parse('2026-01-01T00:00:00.000Z');
const now = () => NOW;
const post = (overrides = {}) => ({
  categoryId: 'category', forumId: 'new-forum', authorId: 'local-author',
  title: 'FB_b3BhcXVl', content: 'content-preserved', createdAt: Timestamp.fromMillis(NOW - 60000),
  status: 'scheduled', scheduledFor: Timestamp.fromMillis(NOW - 1),
  privacy: { isPrivate: true, sharedWith: ['local-reader'] },
  moderation: { moderatorApproved: false, isUnderReview: true },
  stats: { viewsCount: 4, likesCount: 2, repliesCount: 1 }, ...overrides,
});

test('Firestore requires a native Timestamp and treats the due boundary precisely', () => {
  assert.equal(classifyFirestoreSchedule(post({ scheduledFor: Timestamp.fromMillis(NOW) }), NOW), 'due');
  assert.equal(classifyFirestoreSchedule(post({ scheduledFor: Timestamp.fromMillis(NOW + 1) }), NOW), 'future');
  for (const value of [null, undefined, {}, NaN, Infinity, NOW, new Date(NOW), '2026-01-01T00:00:00Z', { seconds: NOW / 1000, nanoseconds: 0 }]) {
    assert.equal(classifyFirestoreSchedule(post({ scheduledFor: value }), NOW), 'invalid');
  }
  for (const status of ['draft', 'published', 'archived', 'cancelled', 'FB_c2NoZWR1bGVk']) {
    assert.equal(classifyFirestoreSchedule(post({ status }), NOW), 'inactive');
  }
});

test('new forum posts publish in place and preserve encrypted content, privacy and unapproved moderation', async () => {
  const value = post();
  const store = new MemoryFirestore({ originalDocumentId: value }, now);
  const result = await runFirestorePublisher(store, { now });
  assert.equal(result.published, 1);
  assert.deepEqual(Object.keys(store.documents), ['originalDocumentId']);
  assert.deepEqual(store.documents.originalDocumentId, { ...value, status: 'published', publishedAt: Timestamp.fromMillis(NOW) });
  assert.deepEqual(Object.keys(store.commits[0].patch).sort(), ['publishedAt', 'status']);
  assert.ok(store.commits[0].patch.publishedAt.isEqual(FieldValue.serverTimestamp()));
});

test('Firestore leaves future/invalid/draft and unsupported encrypted service-path schedules unchanged', async () => {
  const values = {
    due: post(), future: post({ scheduledFor: Timestamp.fromMillis(NOW + 1) }),
    invalid: post({ scheduledFor: { seconds: NOW / 1000, nanoseconds: 0 } }),
    missing: post({ scheduledFor: undefined }), draft: post({ status: 'draft' }),
    servicePath: post({ status: 'FB_c2NoZWR1bGVk', scheduledFor: { seconds: NOW / 1000, nanoseconds: 0 }, categoryId: 'FB_Y2F0ZWdvcnk=' }),
  };
  const store = new MemoryFirestore(values, now);
  const result = await runFirestorePublisher(store, { now });
  assert.equal(result.published, 1);
  assert.equal(result.skipped, 1);
  assert.equal(result.invalid, 2);
  assert.equal(result.scanned, 4);
  for (const id of ['future', 'invalid', 'missing', 'draft', 'servicePath']) assert.deepEqual(store.documents[id], values[id]);
});

test('repeated Firestore ticks are idempotent and never refresh publishedAt', async () => {
  let clock = NOW;
  const store = new MemoryFirestore({ a: post() }, () => clock);
  await runFirestorePublisher(store, { now: () => clock });
  const originalPublishedAt = store.documents.a.publishedAt;
  clock += 60000;
  const repeat = await runFirestorePublisher(store, { now: () => clock });
  assert.equal(repeat.published, 0);
  assert.equal(store.commits.length, 1);
  assert.ok(store.documents.a.publishedAt.isEqual(originalPublishedAt));
});

test('concurrent Firestore workers transactionally transition a document only once', async () => {
  const store = new MemoryFirestore({ a: post() }, now);
  const results = await Promise.all([runFirestorePublisher(store, { now }), runFirestorePublisher(store, { now })]);
  assert.equal(results.reduce((count, result) => count + result.published, 0), 1);
  assert.equal(store.commits.length, 1);
  assert.ok(store.callbackCalls >= 3); // At least one conflict/read retry.
});

test('failed Firestore commits retain the full schedule and do not stop other documents', async () => {
  const value = post();
  const store = new MemoryFirestore({ a: value, b: post() }, now);
  store.failIds.add('a');
  const first = await runFirestorePublisher(store, { now });
  assert.equal(first.failed, 1);
  assert.equal(first.published, 1);
  assert.deepEqual(store.documents.a, value);
  store.failIds.clear();
  assert.equal((await runFirestorePublisher(store, { now })).published, 1);
});

test('lost Firestore acknowledgement cannot cause a second update on retry', async () => {
  const store = new MemoryFirestore({ a: post() }, now);
  store.dropNextAck = true;
  assert.equal((await runFirestorePublisher(store, { now })).failed, 1);
  assert.equal(store.documents.a.status, 'published');
  assert.equal((await runFirestorePublisher(store, { now })).published, 0);
  assert.equal(store.commits.length, 1);
});

for (const change of ['reschedule', 'cancel', 'delete', 'publish-elsewhere']) {
  test(`Firestore transaction rechecks a concurrent ${change} and does not publish stale data`, async () => {
    const store = new MemoryFirestore({ a: post() }, now);
    let expected;
    store.beforeCommit = () => {
      expected = change === 'delete' ? null : {
        ...store.documents.a,
        ...(change === 'reschedule' ? { scheduledFor: Timestamp.fromMillis(NOW + 10000) } : {}),
        ...(change === 'cancel' ? { status: 'draft' } : {}),
        ...(change === 'publish-elsewhere' ? { status: 'published', publishedAt: Timestamp.fromMillis(NOW - 10) } : {}),
      };
      store.mutate('a', expected);
    };
    assert.equal((await runFirestorePublisher(store, { now })).published, 0);
    assert.deepEqual(store.documents.a ?? null, expected);
    assert.equal(store.commits.length, 0);
  });
}

test('Firestore transaction retries preserve unrelated concurrent edits', async () => {
  const store = new MemoryFirestore({ a: post() }, now);
  store.beforeCommit = () => store.mutate('a', { ...store.documents.a, title: 'latest edit', stats: { viewsCount: 15 } });
  assert.equal((await runFirestorePublisher(store, { now })).published, 1);
  assert.equal(store.documents.a.title, 'latest edit');
  assert.deepEqual(store.documents.a.stats, { viewsCount: 15 });
  assert.equal(store.commits.length, 1);
});

test('Firestore paginates by stable document ID even as publication removes documents from the query', async () => {
  const documents = Object.fromEntries(Array.from({ length: 205 }, (_, i) => [`post-${String(i).padStart(3, '0')}`, post()]));
  const store = new MemoryFirestore(documents, now);
  const result = await runFirestorePublisher(store, { now });
  assert.equal(result.published, 205);
  assert.equal(result.scanned, 205);
  assert.equal(store.queries.length, 3);
  assert.deepEqual(store.queries.map(query => query.afterId), [undefined, 'post-099', 'post-199']);
  assert.ok(Object.values(store.documents).every(value => value.status === 'published'));
});

test('a later Firestore query failure is reported without losing successful partial-pass counts', async () => {
  const documents = Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`post-${String(i).padStart(3, '0')}`, post()]));
  const store = new MemoryFirestore(documents, now);
  store.failQueryNumber = 2;
  await assert.rejects(runScheduling({ firestore: store }, 'publish', { now }), error => {
    assert.ok(error instanceof SchedulingRunError);
    assert.equal(error.summary.firestore.published, 100);
    assert.equal(error.summary.firestore.failed, 1);
    return true;
  });
  assert.equal(store.documents['post-100'].status, 'scheduled');
});

test('different Firestore document IDs are separate jobs; no unsupported cross-document dedup is claimed', async () => {
  const store = new MemoryFirestore({ a: post(), b: post() }, now);
  assert.equal((await runFirestorePublisher(store, { now })).published, 2);
  assert.equal(store.commits.length, 2);
});

test('coordinator publishes the healthy store but rejects failed work so scheduled handler retries', async () => {
  const rtdb = new MemoryRtdb({ scheduled_posts: { category: { forum: { a: { scheduledFor: new Date(NOW).toISOString(), status: 'scheduled', title: 'retained' } } } } });
  rtdb.failRootCommits = 1;
  const firestore = new MemoryFirestore({ a: post() }, now);
  await assert.rejects(runScheduling({ rtdb, firestore }, 'publish', { now }), error => {
    assert.ok(error instanceof SchedulingRunError);
    assert.equal(error.summary.rtdb.failed, 1);
    assert.equal(error.summary.firestore.published, 1);
    return true;
  });
  assert.equal(firestore.documents.a.status, 'published');
  assert.equal(get(rtdb.root, 'scheduled_posts/category/forum/a').title, 'retained');
});

test('coordinator surfaces queue read failures and still processes Firestore', async () => {
  const rtdb = { async read() { throw new Error('offline read failure'); } };
  const firestore = new MemoryFirestore({ a: post() }, now);
  await assert.rejects(runScheduling({ rtdb, firestore }, 'publish', { now }), error => error instanceof SchedulingRunError && error.summary.rtdb.failed === 1);
  assert.equal(firestore.documents.a.status, 'published');
});

test('cleanup never attempts Firestore publication or any age-based deletion', async () => {
  const firestore = new MemoryFirestore({ a: post() }, now);
  const rtdb = new MemoryRtdb({ scheduled_posts: { category: { forum: { a: { scheduledFor: '2000-01-01T00:00:00Z' } } } } });
  const summary = await runScheduling({ rtdb, firestore }, 'cleanup', { now });
  assert.equal(summary.rtdb.recovered, 0);
  assert.equal(summary.firestore, undefined);
  assert.equal(firestore.queries.length, 0);
  assert.equal(firestore.documents.a.status, 'scheduled');
  assert.equal(get(rtdb.root, 'scheduled_posts/category/forum/a').scheduledFor, '2000-01-01T00:00:00Z');
});
