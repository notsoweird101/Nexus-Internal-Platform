import { emptySummary, RunSummary } from './common';
import { FirestoreStore, runFirestorePublisher } from './firestore';
import { recoverRtdbLeases, RtdbStore, runRtdbPublisher, WorkerOptions } from './rtdb';

export interface SchedulingStores {
  rtdb?: RtdbStore;
  firestore?: FirestoreStore;
}
export type SchedulingSummary = Partial<Record<keyof SchedulingStores, RunSummary>>;
export type SchedulingMode = 'publish' | 'cleanup';

export class SchedulingRunError extends Error {
  constructor(public readonly summary: SchedulingSummary) {
    super('Scheduling pass had failures; unfinished work is retained for retry');
    this.name = 'SchedulingRunError';
  }
}

export async function runScheduling(stores: SchedulingStores, mode: SchedulingMode = 'publish', options: WorkerOptions = {}): Promise<SchedulingSummary> {
  const summary: SchedulingSummary = {};
  // A failed store must not stop unrelated due work in the other store.
  const work: [keyof SchedulingStores, () => Promise<RunSummary>][] = [];
  if (stores.rtdb) work.push(['rtdb', () => mode === 'cleanup'
    ? recoverRtdbLeases(stores.rtdb!, options) : runRtdbPublisher(stores.rtdb!, options)]);
  if (stores.firestore && mode === 'publish') work.push(['firestore', () => runFirestorePublisher(stores.firestore!, options)]);
  await Promise.all(work.map(async ([name, run]) => {
    try { summary[name] = await run(); }
    catch {
      summary[name] = { ...emptySummary(), failed: 1 };
      options.onIssue?.({ path: name, code: 'scan-failed' });
    }
  }));
  if (Object.values(summary).some(result => result.failed > 0)) throw new SchedulingRunError(summary);
  return summary;
}
