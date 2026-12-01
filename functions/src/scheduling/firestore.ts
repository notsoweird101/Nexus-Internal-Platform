import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { emptySummary, isRecord, RecordValue, RunSummary } from './common';
import { WorkerOptions } from './rtdb';

export interface FirestoreStore {
  // Equality on plaintext status only, paginated by document ID. Timestamp
  // validation and the final due check happen again INSIDE each transaction.
  listScheduled(afterId: string | undefined, limit: number): Promise<string[]>;
  transactPost(id: string, reduce: (current: unknown) => RecordValue | undefined): Promise<boolean>;
}

export function classifyFirestoreSchedule(post: unknown, now: number): 'due' | 'future' | 'inactive' | 'invalid' {
  if (!isRecord(post)) return 'invalid';
  if (post.status !== 'scheduled') return 'inactive';
  // postService.createPost's recursively serialized/encrypted values are NOT
  // native Timestamps. Do not guess, decode, or publish that unsupported schema.
  if (!(post.scheduledFor instanceof Timestamp)) return 'invalid';
  const dueAt = post.scheduledFor.toMillis();
  if (!Number.isFinite(dueAt)) return 'invalid';
  return dueAt <= now ? 'due' : 'future';
}

export async function runFirestorePublisher(store: FirestoreStore, options: WorkerOptions = {}): Promise<RunSummary> {
  const now = options.now ?? Date.now;
  const summary = emptySummary();
  const pageSize = 100;
  let afterId: string | undefined;
  while (true) {
    let ids: string[];
    try { ids = await store.listScheduled(afterId, pageSize); }
    catch {
      summary.failed++;
      options.onIssue?.({ path: 'postshift', code: 'scan-failed' });
      break;
    }
    for (const id of ids) {
      summary.scanned++;
      const decision: { kind: ReturnType<typeof classifyFirestoreSchedule> } = { kind: 'inactive' };
      try {
        const committed = await store.transactPost(id, current => {
          decision.kind = classifyFirestoreSchedule(current, now());
          if (decision.kind !== 'due') return undefined;
          // Same document ID, one atomic state transition, no queue deletion.
          // Privacy, moderation, content, counters and scheduledFor stay intact.
          return { status: 'published', publishedAt: FieldValue.serverTimestamp() };
        });
        if (committed) summary.published++;
        else if (decision.kind === 'invalid') {
          summary.invalid++;
          options.onIssue?.({ path: `postshift/${id}`, code: 'invalid-schedule' });
        } else summary.skipped++;
      } catch {
        summary.failed++;
        options.onIssue?.({ path: `postshift/${id}`, code: 'publication-failed' });
      }
    }
    if (ids.length < pageSize) break;
    const cursor = ids[ids.length - 1];
    if (cursor === afterId) throw new Error('Scheduling query did not advance');
    afterId = cursor;
  }
  return summary;
}
