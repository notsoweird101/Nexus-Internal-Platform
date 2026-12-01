import { getApps, initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { getFirestore } from 'firebase-admin/firestore';
import * as logger from 'firebase-functions/logger';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { adminFirestoreStore, adminRtdbStore } from './scheduling/adminStores';
import { validateLocalEnvironment } from './scheduling/localEnvironment';
import { runScheduling, SchedulingMode, SchedulingRunError, SchedulingStores } from './scheduling/run';

// Lazy initialization: importing the handlers for discovery/tests must not open
// connections or discover credentials. Deployed functions use runtime ADC and
// FIREBASE_CONFIG; local invocation is demo-project/loopback-only and fails closed.
function getStores(mode: SchedulingMode): SchedulingStores {
  const local = process.env.FUNCTIONS_EMULATOR === 'true' || process.env.FIREBASE_DATABASE_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST
    ? validateLocalEnvironment(process.env, { mode, store: 'all' }) : undefined;
  const app = getApps().find(candidate => candidate.name === '[DEFAULT]') ?? initializeApp(local);
  if (local && (app.options.projectId !== local.projectId || app.options.databaseURL !== local.databaseURL)) {
    throw new Error('Existing Admin app does not match the selected demo project and database namespace');
  }
  return {
    rtdb: adminRtdbStore(getDatabase(app)),
    ...(mode === 'publish' ? { firestore: adminFirestoreStore(getFirestore(app)) } : {}),
  };
}

async function run(mode: SchedulingMode): Promise<void> {
  try {
    const summary = await runScheduling(getStores(mode), mode, {
      onIssue: issue => logger.warn('Scheduling item retained', issue),
    });
    logger.info(`Scheduling ${mode} completed`, summary);
  } catch (error) {
    // No payloads, tokens or credential values in logs. Rethrow so Cloud
    // Scheduler retries failures instead of treating a failed publish as success.
    logger.error(`Scheduling ${mode} failed`, error instanceof SchedulingRunError ? error.summary : { code: 'initialization-or-scan-failed' });
    throw error;
  }
}

const runtimeOptions = {
  region: 'us-central1',
  timeZone: 'UTC',
  timeoutSeconds: 120,
  maxInstances: 1,
  concurrency: 1,
  retryCount: 3,
  minBackoffSeconds: 60,
  maxBackoffSeconds: 3600,
  maxRetrySeconds: 3600,
};

export const publishScheduledPosts = onSchedule({ ...runtimeOptions, schedule: '* * * * *' }, async () => {
  await run('publish');
});

// Compatibility export: this now only recovers expired RTDB leases. It NEVER
// deletes old schedules, invalid records, failed work, posts, or dedup receipts.
export const cleanupScheduledPosts = onSchedule({ ...runtimeOptions, schedule: '0 0 * * *' }, async () => {
  await run('cleanup');
});
