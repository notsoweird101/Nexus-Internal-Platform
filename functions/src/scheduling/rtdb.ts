import { randomUUID } from 'node:crypto';
import {
  applyMultiLocationUpdate, Clock, digest, emptySummary, isMillis, isRecord,
  isRtdbKey, parseScheduledIso, RecordValue, RunSummary, valueAt,
} from './common';

export const LEASE_MS = 2 * 60 * 1000;
export const LEGACY_LEASE_MS = 60 * 60 * 1000;
export const RETRY_BASE_MS = 60 * 1000;
export const MAX_RETRY_MS = 60 * 60 * 1000;
const LEGACY_SCHEDULED_STATUS = `FB_${Buffer.from('scheduled').toString('base64')}`;
const LEGACY_PUBLISHED_STATUS = `FB_${Buffer.from('published').toString('base64')}`;

export interface RtdbStore {
  read(path: string): Promise<unknown>;
  transaction(path: string, reduce: (current: unknown) => unknown): Promise<{ committed: boolean; value: unknown }>;
}

export interface RtdbJob {
  categoryId: string;
  forumId: string;
  postId: string;
}

export interface WorkerOptions {
  now?: Clock;
  token?: () => string;
  onIssue?: (issue: { path: string; code: string }) => void;
}

export interface RtdbClaim {
  job: RtdbJob;
  token: string;
  fingerprint: string;
}

export class PublicationConflict extends Error {
  constructor() {
    super('Scheduling destination or receipt conflicts with this job; source retained');
    this.name = 'PublicationConflict';
  }
}

export function sourcePath(job: RtdbJob): string {
  if (![job.categoryId, job.forumId, job.postId].every(isRtdbKey)) throw new Error('Invalid scheduling source path');
  return `scheduled_posts/${job.categoryId}/${job.forumId}/${job.postId}`;
}

function uniqueId(post: RecordValue): string | undefined {
  return typeof post.uniqueId === 'string' && post.uniqueId.trim() ? post.uniqueId : undefined;
}

export function rtdbIdentity(job: RtdbJob, post: RecordValue): { destinationId: string; destinationPath: string; receiptPath: string } {
  sourcePath(job); // Validate before building any paths.
  const unique = uniqueId(post);
  const identity = unique === undefined ? ['source', job.postId] : ['unique', unique];
  const key = digest(['rtdb-scheduling-v1', ...identity]);
  const destinationId = unique === undefined ? job.postId : `scheduled-${key}`;
  return {
    destinationId,
    destinationPath: `post/${job.categoryId}/${job.forumId}/${destinationId}`,
    receiptPath: `_scheduling_receipts/${job.categoryId}/${job.forumId}/${key}`,
  };
}

export function classifyRtdbSchedule(post: unknown, now: number): 'due' | 'future' | 'inactive' | 'invalid' {
  if (!isRecord(post)) return 'invalid';
  // The legacy composer encodes status with the deterministic FB_ fallback,
  // but overwrites scheduledFor with a plain ISO string. Never decode content.
  if (post.status !== undefined && post.status !== 'scheduled' && post.status !== LEGACY_SCHEDULED_STATUS) return 'inactive';
  const dueAt = parseScheduledIso(post.scheduledFor);
  if (dueAt === null) return 'invalid';
  return dueAt <= now ? 'due' : 'future';
}

function scheduleData(post: RecordValue): RecordValue {
  const data = { ...post };
  for (const key of ['_scheduler', 'processing', 'processingStarted', 'processingError']) delete data[key];
  return data;
}

export function publishedPayload(post: RecordValue): RecordValue {
  const data = scheduleData(post);
  delete data.scheduledFor;
  data.status = 'published';
  return data;
}

function attempts(state: RecordValue): number {
  return isMillis(state.attempts) ? state.attempts : 0;
}

export function retryDelay(attempt: number): number {
  return Math.min(MAX_RETRY_MS, RETRY_BASE_MS * 2 ** Math.min(10, Math.max(0, attempt - 1)));
}

// Pure transaction reducer. Returning null for an initial uncached null makes
// the SDK check the server version instead of aborting on an empty local cache.
export function claimRtdbPost(current: unknown, token: string, now: number): unknown {
  if (current === null) return null;
  if (!isRecord(current) || classifyRtdbSchedule(current, now) !== 'due') return undefined;
  if (current._scheduler !== undefined && !isRecord(current._scheduler)) return undefined;
  const state = isRecord(current._scheduler) ? current._scheduler : {};
  if (state.token !== undefined) {
    if (typeof state.token !== 'string' || !isMillis(state.leaseUntil) || state.leaseUntil > now) return undefined;
  }
  if (state.retryAt !== undefined && (!isMillis(state.retryAt) || state.retryAt > now)) return undefined;
  if (state.token === undefined && current.processing === true) {
    // Respect the old worker's one-hour processing window. A malformed legacy
    // timestamp is retained for repair, not silently interpreted as expired.
    if (!isMillis(current.processingStarted) || current.processingStarted + LEGACY_LEASE_MS > now) return undefined;
  }
  return {
    ...current,
    processing: true,
    processingStarted: now,
    _scheduler: {
      token,
      leaseUntil: now + LEASE_MS,
      attempts: Math.min(Number.MAX_SAFE_INTEGER, attempts(state) + 1),
      fingerprint: digest(scheduleData(current)),
    },
  };
}

function isPublished(post: unknown): post is RecordValue {
  return isRecord(post) && (post.status === 'published' || post.status === LEGACY_PUBLISHED_STATUS);
}

export function commitRtdbPost(root: unknown, claim: RtdbClaim, now: number): { value: unknown; outcome: 'published' | 'deduplicated' | 'skipped' } {
  if (root === null) return { value: null, outcome: 'skipped' };
  const path = sourcePath(claim.job);
  const current = valueAt(root, path);
  if (!isRecord(root) || !isRecord(current) || !isRecord(current._scheduler)) return { value: undefined, outcome: 'skipped' };
  const lease = current._scheduler;
  if (lease.token !== claim.token || !isMillis(lease.leaseUntil) || lease.leaseUntil <= now ||
      lease.fingerprint !== claim.fingerprint || digest(scheduleData(current)) !== claim.fingerprint ||
      classifyRtdbSchedule(current, now) !== 'due') return { value: undefined, outcome: 'skipped' };

  const identity = rtdbIdentity(claim.job, current);
  const payload = publishedPayload(current);
  const payloadHash = digest(payload);
  const forumPath = `post/${claim.job.categoryId}/${claim.job.forumId}`;
  for (const parent of [
    'post', `post/${claim.job.categoryId}`, forumPath,
    '_scheduling_receipts', `_scheduling_receipts/${claim.job.categoryId}`,
    `_scheduling_receipts/${claim.job.categoryId}/${claim.job.forumId}`,
  ]) {
    const value = valueAt(root, parent);
    if (value !== null && !isRecord(value)) throw new PublicationConflict();
  }
  const receipt = valueAt(root, identity.receiptPath);
  if (receipt !== null) {
    if (!isRecord(receipt) || receipt.version !== 1 || receipt.payloadHash !== payloadHash ||
        !isMillis(receipt.publishedAt) || typeof receipt.destinationId !== 'string' ||
        !isRtdbKey(receipt.destinationId)) throw new PublicationConflict();
    // A durable receipt also prevents resurrection after a published post has
    // subsequently been deleted. Receipts are not aged out by cleanup.
    return { value: applyMultiLocationUpdate(root, { [path]: null }), outcome: 'deduplicated' };
  }

  const forum = valueAt(root, forumPath);
  const unique = uniqueId(current);
  let existingId: string | undefined;
  if (unique !== undefined && isRecord(forum)) {
    // Adopt publications from the legacy browser/old worker without overwriting
    // their engagement or edited content. uniqueId is an immutable logical ID.
    existingId = Object.keys(forum).sort().find(id => isRtdbKey(id) && isPublished(forum[id]) && uniqueId(forum[id] as RecordValue) === unique);
  }
  const destination = valueAt(root, identity.destinationPath);
  if (!existingId && destination !== null) {
    if (isPublished(destination) && digest(publishedPayload(destination)) === payloadHash) existingId = identity.destinationId;
    else throw new PublicationConflict();
  }

  const updates: RecordValue = {
    [path]: null,
    [identity.receiptPath]: {
      version: 1,
      destinationId: existingId ?? identity.destinationId,
      payloadHash,
      publishedAt: now,
      sourceId: claim.job.postId,
    },
  };
  if (!existingId) updates[identity.destinationPath] = payload;
  return {
    value: applyMultiLocationUpdate(root, updates),
    outcome: existingId ? 'deduplicated' : 'published',
  };
}

function jobs(queue: unknown): RtdbJob[] {
  const result: RtdbJob[] = [];
  if (!isRecord(queue)) return result;
  for (const categoryId of Object.keys(queue).sort()) {
    const category = queue[categoryId];
    if (!isRtdbKey(categoryId) || !isRecord(category)) continue;
    for (const forumId of Object.keys(category).sort()) {
      const forum = category[forumId];
      if (!isRtdbKey(forumId) || !isRecord(forum)) continue;
      for (const postId of Object.keys(forum).sort()) {
        if (isRtdbKey(postId)) result.push({ categoryId, forumId, postId });
      }
    }
  }
  return result;
}

async function releaseForRetry(store: RtdbStore, claim: RtdbClaim, now: Clock): Promise<void> {
  await store.transaction(sourcePath(claim.job), current => {
    if (current === null) return null;
    if (!isRecord(current) || !isRecord(current._scheduler) || current._scheduler.token !== claim.token) return undefined;
    const attempt = attempts(current._scheduler);
    const at = now();
    const next: RecordValue = {
      ...current,
      processing: false,
      _scheduler: { attempts: attempt, retryAt: at + retryDelay(attempt), lastFailureAt: at, lastError: 'publication-not-committed' },
    };
    delete next.processingStarted;
    return next;
  });
}

export async function runRtdbPublisher(store: RtdbStore, options: WorkerOptions = {}): Promise<RunSummary> {
  const now = options.now ?? Date.now;
  const summary = emptySummary();
  const queue = await store.read('scheduled_posts');
  for (const job of jobs(queue)) {
    summary.scanned++;
    const path = sourcePath(job);
    const classification = classifyRtdbSchedule(valueAt(queue, `${job.categoryId}/${job.forumId}/${job.postId}`), now());
    if (classification === 'invalid') {
      summary.invalid++;
      options.onIssue?.({ path, code: 'invalid-schedule' });
      continue;
    }
    if (classification !== 'due') { summary.skipped++; continue; }
    let claim: RtdbClaim | undefined;
    try {
      const token = (options.token ?? randomUUID)();
      const result = await store.transaction(path, current => claimRtdbPost(current, token, now()));
      if (!result.committed || !isRecord(result.value) || !isRecord(result.value._scheduler) || result.value._scheduler.token !== token) {
        summary.skipped++;
        continue;
      }
      claim = { job, token, fingerprint: String(result.value._scheduler.fingerprint) };
      let outcome: 'published' | 'deduplicated' | 'skipped' = 'skipped';
      const completion = await store.transaction('', root => {
        const decision = commitRtdbPost(root, claim!, now());
        // Only telemetry is captured; each transaction retry recomputes ALL
        // checks and the entire patch from its new server snapshot.
        outcome = decision.outcome;
        return decision.value;
      });
      if (completion.committed && outcome !== 'skipped') summary[outcome]++;
      else {
        summary.skipped++;
        await releaseForRetry(store, claim, now);
      }
    } catch (error) {
      summary.failed++;
      options.onIssue?.({ path, code: error instanceof PublicationConflict ? 'publication-conflict' : 'publication-failed' });
      if (claim) {
        try { await releaseForRetry(store, claim, now); }
        catch { /* No source deletion: the owned lease can expire and be retried. */ }
      }
    }
  }
  return summary;
}

export async function recoverRtdbLeases(store: RtdbStore, options: WorkerOptions = {}): Promise<RunSummary> {
  const now = options.now ?? Date.now;
  const summary = emptySummary();
  const queue = await store.read('scheduled_posts');
  for (const job of jobs(queue)) {
    summary.scanned++;
    const path = sourcePath(job);
    let recovered = false;
    try {
      const result = await store.transaction(path, current => {
        recovered = false;
        if (current === null) return null;
        if (!isRecord(current)) return undefined;
        const state = isRecord(current._scheduler) ? current._scheduler : {};
        const at = now();
        const expired = typeof state.token === 'string' && isMillis(state.leaseUntil) && state.leaseUntil <= at;
        const legacyExpired = current._scheduler === undefined && current.processing === true &&
          isMillis(current.processingStarted) && current.processingStarted + LEGACY_LEASE_MS <= at;
        if (!expired && !legacyExpired) return undefined;
        const metadata: RecordValue = { ...state, attempts: attempts(state), lastRecoveredAt: at };
        for (const key of ['token', 'leaseUntil', 'fingerprint']) delete metadata[key];
        const next: RecordValue = { ...current, processing: false, _scheduler: metadata };
        delete next.processingStarted;
        recovered = true;
        return next;
      });
      if (result.committed && recovered) summary.recovered++;
      else summary.skipped++;
    } catch {
      summary.failed++;
      options.onIssue?.({ path, code: 'lease-recovery-failed' });
    }
  }
  return summary;
}
