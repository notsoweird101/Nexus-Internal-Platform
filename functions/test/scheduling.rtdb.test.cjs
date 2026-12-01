'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseScheduledIso, applyMultiLocationUpdate, digest } = require('../lib/scheduling/common');
const {
  LEASE_MS, LEGACY_LEASE_MS, RETRY_BASE_MS, MAX_RETRY_MS, retryDelay,
  classifyRtdbSchedule, claimRtdbPost, commitRtdbPost, rtdbIdentity,
  publishedPayload, sourcePath, runRtdbPublisher, recoverRtdbLeases,
} = require('../lib/scheduling/rtdb');
const { MemoryRtdb, get } = require('./support/fakes.cjs');

const NOW = Date.parse('2026-01-01T00:00:00.000Z');
const iso = millis => new Date(millis).toISOString();
const post = (overrides = {}) => ({
  title: 'opaque-encrypted-title', description: 'opaque-encrypted-description',
  userID: 'local-author', timestamp: NOW - 10000, views: { count: 0 }, likes: {},
  scheduledFor: iso(NOW - 1), status: 'scheduled', ...overrides,
});
const job = (postId = 'a', categoryId = 'category', forumId = 'forum') => ({ categoryId, forumId, postId });
const root = posts => ({ scheduled_posts: { category: { forum: posts } } });
const at = time => ({ now: () => time });
const published = store => get(store.root, 'post/category/forum') ?? {};

function leased(value, token = 'owner-a', time = NOW, item = job()) {
  const data = claimRtdbPost(value, token, time);
  return { data, claim: { job: item, token, fingerprint: data._scheduler.fingerprint } };
}

test('RTDB due includes the exact boundary; future schedules are not due', () => {
  assert.equal(classifyRtdbSchedule(post({ scheduledFor: iso(NOW) }), NOW), 'due');
  assert.equal(classifyRtdbSchedule(post({ scheduledFor: iso(NOW + 1) }), NOW), 'future');
});

test('RTDB rejects missing, non-finite, locale, timezone-less and rolled-over timestamps', () => {
  for (const value of [undefined, null, '', 0, NOW, NaN, Infinity, {}, 'tomorrow', '2026-01-01',
    '2026-01-01T00:00:00', '2026-02-30T00:00:00Z', '2025-02-29T00:00:00Z',
    '2026-01-01T24:00:00Z', '2026-01-01T00:00:60Z', '2026-01-01T00:00:00+24:00']) {
    assert.equal(parseScheduledIso(value), null, String(value));
    assert.equal(classifyRtdbSchedule(post({ scheduledFor: value }), NOW), 'invalid');
  }
});

test('RTDB accepts valid leap days and explicit offset instants', () => {
  assert.equal(parseScheduledIso('2024-02-29T05:30:00+05:30'), Date.parse('2024-02-29T00:00:00Z'));
  assert.equal(parseScheduledIso('2026-01-01T05:30:00.000+05:30'), NOW);
  assert.equal(parseScheduledIso('2026-01-01T00:00:00.1Z'), NOW + 100);
});

test('actual legacy FB_ scheduled status and missing status work; draft/cancelled/published do not', () => {
  for (const status of ['scheduled', 'FB_c2NoZWR1bGVk', undefined]) assert.equal(classifyRtdbSchedule(post({ status }), NOW), 'due');
  for (const status of ['draft', 'cancelled', 'published', 'FB_ZHJhZnQ=', 'FB_cHVibGlzaGVk']) assert.equal(classifyRtdbSchedule(post({ status }), NOW), 'inactive');
});

test('destination IDs are deterministic, path-safe, forum-scoped and fall back to source IDs', () => {
  const value = post({ uniqueId: 'opaque/encoded.#$[] identity' });
  const a = rtdbIdentity(job('a'), value);
  const b = rtdbIdentity(job('b'), value);
  assert.deepEqual(a, b);
  assert.match(a.destinationId, /^scheduled-[a-f0-9]{64}$/);
  assert.notEqual(a.receiptPath, rtdbIdentity(job('a', 'other', 'forum'), value).receiptPath);
  assert.notEqual(a.destinationPath, rtdbIdentity(job('a', 'category', 'other'), value).destinationPath);
  assert.equal(rtdbIdentity(job('original-key'), post()).destinationId, 'original-key');
  assert.throws(() => sourcePath(job('a', '../category')));
});

test('multi-location patch is immutable, prunes the source and preserves unrelated data', () => {
  const original = { scheduled_posts: { category: { forum: { a: post() } } }, unrelated: { keep: [1, 2] } };
  const snapshot = structuredClone(original);
  const changed = applyMultiLocationUpdate(original, { 'post/category/forum/a': { title: 'x' }, 'scheduled_posts/category/forum/a': null });
  assert.deepEqual(original, snapshot);
  assert.deepEqual(changed, { unrelated: { keep: [1, 2] }, post: { category: { forum: { a: { title: 'x' } } } } });
  assert.equal(digest({ b: 1, a: { c: 2 } }), digest({ a: { c: 2 }, b: 1 }));
});

test('RTDB worker atomically publishes only due jobs and retains future/invalid/inactive entries', async () => {
  const store = new MemoryRtdb({ ...root({ a: post(), future: post({ scheduledFor: iso(NOW + 1) }), invalid: post({ scheduledFor: 'bad' }), draft: post({ status: 'draft' }) }), unrelated: { keep: true } });
  const summary = await runRtdbPublisher(store, at(NOW));
  assert.equal(summary.published, 1);
  assert.equal(summary.invalid, 1);
  assert.equal(summary.skipped, 2);
  assert.equal(get(store.root, sourcePath(job())), null);
  assert.deepEqual(published(store).a, publishedPayload(post()));
  assert.equal(published(store).a._scheduler, undefined);
  assert.equal(published(store).a.scheduledFor, undefined);
  assert.equal(get(store.root, 'scheduled_posts/category/forum/future').status, 'scheduled');
  assert.equal(get(store.root, 'scheduled_posts/category/forum/invalid').scheduledFor, 'bad');
  assert.equal(store.root.unrelated.keep, true);
  const commits = store.commits.filter(commit => commit.path === '');
  assert.equal(commits.length, 1);
  assert.equal(get(commits[0].after, sourcePath(job())), null);
  assert.ok(get(commits[0].after, 'post/category/forum/a'));
  assert.ok(get(commits[0].after, rtdbIdentity(job(), post()).receiptPath));
});

test('an active lease blocks another worker; an expired lease is reclaimed with a new token', async () => {
  const { data } = leased(post());
  const store = new MemoryRtdb(root({ a: data }));
  const first = await runRtdbPublisher(store, at(NOW + LEASE_MS - 1));
  assert.equal(first.skipped, 1);
  assert.deepEqual(get(store.root, sourcePath(job())), data);
  const second = await runRtdbPublisher(store, { ...at(NOW + LEASE_MS), token: () => 'owner-b' });
  assert.equal(second.published, 1);
  assert.equal(store.commits.find(commit => commit.path === sourcePath(job())).after._scheduler.attempts, 2);
});

test('stale/expired owners cannot publish, remove, or overwrite a replacement lease', () => {
  const a = leased(post());
  const b = leased(a.data, 'owner-b', NOW + LEASE_MS);
  assert.equal(commitRtdbPost(root({ a: a.data }), a.claim, NOW + LEASE_MS).value, undefined);
  assert.equal(commitRtdbPost(root({ a: b.data }), a.claim, NOW + LEASE_MS + 1).value, undefined);
  assert.equal(commitRtdbPost(root({ a: b.data }), b.claim, NOW + LEASE_MS + 1).outcome, 'published');
});

test('legacy processing timestamps respect the one-hour window and malformed leases stay retained', async () => {
  const store = new MemoryRtdb(root({
    active: post({ processing: true, processingStarted: NOW - 1 }),
    expired: post({ processing: true, processingStarted: NOW - LEGACY_LEASE_MS }),
    malformed: post({ processing: true, processingStarted: 'not-a-time' }),
    corruptLease: post({ _scheduler: { token: 'owner', leaseUntil: 'bad' } }),
  }));
  const summary = await runRtdbPublisher(store, at(NOW));
  assert.equal(summary.published, 1);
  assert.ok(published(store).expired);
  assert.equal(summary.skipped, 3);
  assert.equal(get(store.root, 'scheduled_posts/category/forum/malformed').processingStarted, 'not-a-time');
});

test('concurrent RTDB workers produce one publication for the same source', async () => {
  const store = new MemoryRtdb(root({ a: post() }));
  const results = await Promise.all([runRtdbPublisher(store, at(NOW)), runRtdbPublisher(store, at(NOW))]);
  assert.equal(results.reduce((sum, result) => sum + result.published, 0), 1);
  assert.equal(Object.keys(published(store)).length, 1);
  assert.equal(get(store.root, 'scheduled_posts'), null);
});

test('duplicate unique IDs across source keys deduplicate in one forum, including concurrent ticks', async () => {
  const same = post({ uniqueId: 'FB_bG9jYWwtaWQ=' });
  const store = new MemoryRtdb(root({ a: same, b: same }));
  const results = await Promise.all([runRtdbPublisher(store, at(NOW)), runRtdbPublisher(store, at(NOW))]);
  assert.equal(results.reduce((sum, result) => sum + result.published, 0), 1);
  assert.equal(results.reduce((sum, result) => sum + result.deduplicated, 0), 1);
  assert.equal(Object.keys(published(store)).length, 1);
  assert.equal(get(store.root, 'scheduled_posts'), null);
});

test('identical source/unique IDs in different categories and forums are independent', async () => {
  const same = post({ uniqueId: 'same-id' });
  const store = new MemoryRtdb({ scheduled_posts: { category: { forum: { a: same }, other: { a: same } }, otherCategory: { forum: { a: same } } } });
  const summary = await runRtdbPublisher(store, at(NOW));
  assert.equal(summary.published, 3);
  assert.ok(get(store.root, rtdbIdentity(job('a', 'otherCategory'), same).destinationPath));
});

test('a future duplicate is retained until due, never deleted merely because its key was seen', async () => {
  const same = post({ uniqueId: 'shared' });
  const store = new MemoryRtdb(root({ a: post({ ...same, scheduledFor: iso(NOW + 1000) }), b: same }));
  const summary = await runRtdbPublisher(store, at(NOW));
  assert.equal(summary.published, 1);
  assert.ok(get(store.root, sourcePath(job('a'))));
  const later = await runRtdbPublisher(store, at(NOW + 1000));
  assert.equal(later.deduplicated, 1);
  assert.equal(Object.keys(published(store)).length, 1);
});

test('a failed atomic publication retains payload and retries after bounded exponential backoff', async () => {
  const value = post();
  const store = new MemoryRtdb(root({ a: value }));
  store.failRootCommits = 1;
  const failed = await runRtdbPublisher(store, at(NOW));
  assert.equal(failed.failed, 1);
  assert.equal(Object.keys(published(store)).length, 0);
  const retained = get(store.root, sourcePath(job()));
  assert.equal(retained.title, value.title);
  assert.equal(retained.scheduledFor, value.scheduledFor);
  assert.equal(retained.processing, false);
  assert.equal(retained._scheduler.attempts, 1);
  assert.equal(retained._scheduler.retryAt, NOW + RETRY_BASE_MS);
  assert.equal((await runRtdbPublisher(store, at(NOW + RETRY_BASE_MS - 1))).published, 0);
  assert.equal((await runRtdbPublisher(store, at(NOW + RETRY_BASE_MS))).published, 1);
  assert.equal(retryDelay(2), 2 * RETRY_BASE_MS);
  assert.equal(retryDelay(1000), MAX_RETRY_MS);
});

test('claim failures do not delete or modify the queued source', async () => {
  const original = root({ a: post() });
  const store = new MemoryRtdb(original);
  store.failClaims = 1;
  assert.equal((await runRtdbPublisher(store, at(NOW))).failed, 1);
  assert.deepEqual(store.root, original);
});

test('failure to release a lease still retains work and permits recovery after expiry', async () => {
  const store = new MemoryRtdb(root({ a: post() }));
  store.failRootCommits = 1;
  store.failReleases = true;
  assert.equal((await runRtdbPublisher(store, at(NOW))).failed, 1);
  assert.equal(get(store.root, sourcePath(job())).processing, true);
  store.failReleases = false;
  assert.equal((await runRtdbPublisher(store, at(NOW + LEASE_MS))).published, 1);
});

test('lost commit acknowledgement is retry-safe; replay never overwrites later engagement', async () => {
  const value = post({ uniqueId: 'stable-retry' });
  const store = new MemoryRtdb(root({ a: value }));
  store.dropRootAcks = 1;
  assert.equal((await runRtdbPublisher(store, at(NOW))).failed, 1);
  assert.equal(get(store.root, sourcePath(job())), null);
  const destination = rtdbIdentity(job(), value).destinationPath;
  store.mutate(`${destination}/views/count`, 12);
  const snapshot = structuredClone(get(store.root, destination));
  store.mutate(sourcePath(job()), value);
  const replay = await runRtdbPublisher(store, at(NOW + 1));
  assert.equal(replay.deduplicated, 1);
  assert.deepEqual(get(store.root, destination), snapshot);
  assert.equal(Object.keys(published(store)).length, 1);
});

test('durable receipts prevent resurrection when a published post was later deleted', async () => {
  const value = post();
  const store = new MemoryRtdb(root({ a: value }));
  await runRtdbPublisher(store, at(NOW));
  store.mutate(rtdbIdentity(job(), value).destinationPath, null);
  store.mutate(sourcePath(job()), value);
  assert.equal((await runRtdbPublisher(store, at(NOW + 1))).deduplicated, 1);
  assert.equal(Object.keys(published(store)).length, 0);
});

test('reusing an idempotency key for different content is a retained conflict, not a deletion', async () => {
  const value = post({ uniqueId: 'stable' });
  const store = new MemoryRtdb(root({ a: value }));
  await runRtdbPublisher(store, at(NOW));
  store.mutate(sourcePath(job('b')), post({ ...value, title: 'different content' }));
  const result = await runRtdbPublisher(store, at(NOW + 1));
  assert.equal(result.failed, 1);
  assert.equal(get(store.root, sourcePath(job('b'))).title, 'different content');
  assert.equal(Object.values(published(store))[0].title, value.title);
});

test('a colliding unrelated destination is never overwritten', async () => {
  const unrelated = { title: 'existing unrelated content', status: 'published' };
  const store = new MemoryRtdb({ ...root({ a: post() }), post: { category: { forum: { a: unrelated } } } });
  assert.equal((await runRtdbPublisher(store, at(NOW))).failed, 1);
  assert.deepEqual(published(store).a, unrelated);
  assert.ok(get(store.root, sourcePath(job())));
});

test('legacy published duplicates with opaque uniqueId are adopted without overwriting their edits', async () => {
  const value = post({ uniqueId: 'FB_b3BhcXVl' });
  const existing = { ...publishedPayload(value), title: 'edited after publishing', views: { count: 30 } };
  const store = new MemoryRtdb({ ...root({ a: value }), post: { category: { forum: { oldBrowserId: existing } } } });
  const result = await runRtdbPublisher(store, at(NOW));
  assert.equal(result.deduplicated, 1);
  assert.deepEqual(published(store), { oldBrowserId: existing });
  assert.equal(get(store.root, rtdbIdentity(job(), value).receiptPath).destinationId, 'oldBrowserId');
});

test('a failed first duplicate cannot cause later work to be dropped without proof of publication', async () => {
  const value = post({ uniqueId: 'shared' });
  const store = new MemoryRtdb(root({ a: value, b: value }));
  store.failRootCommits = 1;
  const first = await runRtdbPublisher(store, at(NOW));
  assert.equal(first.failed, 1);
  assert.equal(first.published, 1);
  assert.ok(get(store.root, sourcePath(job('a'))));
  assert.equal(get(store.root, sourcePath(job('b'))), null);
  assert.equal((await runRtdbPublisher(store, at(NOW + RETRY_BASE_MS))).deduplicated, 1);
  assert.equal(Object.keys(published(store)).length, 1);
});

test('a schedule moved into the future during claim is not published from a stale scan', async () => {
  const store = new MemoryRtdb(root({ a: post() }));
  store.beforeItemCommit = () => store.mutate(sourcePath(job()), post({ scheduledFor: iso(NOW + 60000) }));
  const result = await runRtdbPublisher(store, at(NOW));
  assert.equal(result.published, 0);
  assert.equal(get(store.root, sourcePath(job())).scheduledFor, iso(NOW + 60000));
});

test('concurrent edits after a claim abort the root publication and preserve the new content', async () => {
  const store = new MemoryRtdb(root({ a: post() }));
  store.beforeRootCommit = () => store.mutate(`${sourcePath(job())}/title`, 'newer edited content');
  assert.equal((await runRtdbPublisher(store, at(NOW))).published, 0);
  assert.equal(get(store.root, sourcePath(job())).title, 'newer edited content');
  assert.equal(Object.keys(published(store)).length, 0);
});

test('root transaction retries fence an old worker after lease takeover; release cannot clear the new lease', async () => {
  let now = NOW;
  const store = new MemoryRtdb(root({ a: post() }));
  store.beforeRootCommit = () => {
    now += LEASE_MS;
    store.mutate(sourcePath(job()), claimRtdbPost(get(store.root, sourcePath(job())), 'new-owner', now));
  };
  assert.equal((await runRtdbPublisher(store, { now: () => now, token: () => 'old-owner' })).published, 0);
  assert.equal(get(store.root, sourcePath(job()))._scheduler.token, 'new-owner');
  assert.equal(Object.keys(published(store)).length, 0);
});

test('uncached null and repeated transaction callbacks remain side-effect-free and produce one commit', async () => {
  const store = new MemoryRtdb(root({ a: post() }));
  store.uncached = true;
  store.beforeRootCommit = () => store.mutate('unrelated/change', 'kept');
  const result = await runRtdbPublisher(store, at(NOW));
  assert.equal(result.published, 1);
  assert.equal(store.commits.filter(commit => commit.path === '').length, 1);
  assert.ok(store.callbackCalls >= 5);
  assert.equal(get(store.root, 'unrelated/change'), 'kept');
});

test('cleanup only recovers expired leases, never deletes by age, failure, or invalid schedule', async () => {
  const active = leased(post(), 'active', NOW).data;
  const expired = leased(post({ scheduledFor: iso(NOW - LEASE_MS - 1) }), 'expired', NOW - LEASE_MS).data;
  const store = new MemoryRtdb({ ...root({
    active, expired, ancient: post({ scheduledFor: '2000-01-01T00:00:00Z' }),
    invalid: post({ scheduledFor: 'invalid' }),
    legacy: post({ processing: true, processingStarted: NOW - LEGACY_LEASE_MS }),
    failed: post({ _scheduler: { attempts: 5, retryAt: NOW + RETRY_BASE_MS } }),
  }), _scheduling_receipts: { retained: { version: 1 } } });
  const result = await recoverRtdbLeases(store, at(NOW));
  assert.equal(result.recovered, 2);
  assert.equal(Object.keys(get(store.root, 'scheduled_posts/category/forum')).length, 6);
  assert.deepEqual(get(store.root, 'scheduled_posts/category/forum/active'), active);
  assert.equal(get(store.root, 'scheduled_posts/category/forum/expired')._scheduler.token, undefined);
  assert.equal(get(store.root, 'scheduled_posts/category/forum/expired')._scheduler.attempts, 1);
  assert.equal(get(store.root, 'scheduled_posts/category/forum/failed')._scheduler.retryAt, NOW + RETRY_BASE_MS);
  assert.deepEqual(store.root._scheduling_receipts, { retained: { version: 1 } });
});

test('cleanup rechecks the lease transactionally and cannot clear a concurrent new owner', async () => {
  const old = leased(post({ scheduledFor: iso(NOW - LEASE_MS - 1) }), 'old', NOW - LEASE_MS).data;
  const current = claimRtdbPost(old, 'new', NOW);
  const store = new MemoryRtdb(root({ a: old }));
  store.beforeItemCommit = () => store.mutate(sourcePath(job()), current);
  assert.equal((await recoverRtdbLeases(store, at(NOW))).recovered, 0);
  assert.deepEqual(get(store.root, sourcePath(job())), current);
});

test('malformed destination and receipt ancestors are conflicts, never overwritten by a path patch', async () => {
  for (const parent of ['post', 'post/category', 'post/category/forum', '_scheduling_receipts', '_scheduling_receipts/category/forum']) {
    const store = new MemoryRtdb(root({ a: post() }));
    store.mutate(parent, 'malformed-existing-data');
    assert.equal((await runRtdbPublisher(store, at(NOW))).failed, 1, parent);
    assert.equal(get(store.root, parent), 'malformed-existing-data');
    assert.ok(get(store.root, sourcePath(job())));
  }
});

test('malformed durable receipts cannot authorize source deletion', async () => {
  const value = post();
  const store = new MemoryRtdb(root({ a: value }));
  store.mutate(rtdbIdentity(job(), value).receiptPath, {
    version: 1, destinationId: 'a', payloadHash: digest(publishedPayload(value)), publishedAt: 'invalid-time',
  });
  assert.equal((await runRtdbPublisher(store, at(NOW))).failed, 1);
  assert.ok(get(store.root, sourcePath(job())));
  assert.equal(Object.keys(published(store)).length, 0);
});
