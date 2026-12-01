import { deleteApp, initializeApp } from 'firebase-admin/app';
import { Database, getDatabase } from 'firebase-admin/database';
import { Firestore, getFirestore } from 'firebase-admin/firestore';
import { adminFirestoreStore, adminRtdbStore } from './scheduling/adminStores';
import { parseLocalOptions, validateLocalEnvironment } from './scheduling/localEnvironment';
import { runScheduling, SchedulingRunError, SchedulingStores } from './scheduling/run';

export async function runLocalScheduling(args: string[]): Promise<void> {
  const options = parseLocalOptions(args);
  // Validate BEFORE app creation or any I/O. Missing emulators cannot silently
  // fall back to a remote database. Explicit options ignore FIREBASE_CONFIG.
  const local = validateLocalEnvironment(process.env, options);
  const app = initializeApp(local, 'scheduling-local');
  let database: Database | undefined;
  let firestore: Firestore | undefined;
  const deadline = setTimeout(() => {
    console.error('Local scheduling timed out after 60 seconds. Verify the emulators are running; retained work is safe to retry.');
    process.exit(1);
  }, 60_000);
  deadline.unref();
  try {
    const stores: SchedulingStores = {};
    if (options.store !== 'firestore') {
      database = getDatabase(app);
      stores.rtdb = adminRtdbStore(database);
    }
    if (options.store !== 'rtdb' && options.mode === 'publish') {
      firestore = getFirestore(app);
      stores.firestore = adminFirestoreStore(firestore);
    }
    const summary = await runScheduling(stores, options.mode, {
      onIssue: issue => console.warn(JSON.stringify(issue)),
    });
    console.log(JSON.stringify({ mode: options.mode, projectId: local.projectId, ...summary }, null, 2));
  } finally {
    database?.goOffline();
    if (firestore) await firestore.terminate();
    await deleteApp(app);
    clearTimeout(deadline);
  }
}

if (require.main === module) {
  if (process.argv.slice(2).includes('--help')) {
    console.log('One emulator-only pass: npm run schedule:local -- [--cleanup] [--store=all|rtdb|firestore]');
    console.log('Set an explicit demo- SCHEDULING_PROJECT_ID and the selected loopback emulator host variables. No credentials or deployment.');
  } else {
    runLocalScheduling(process.argv.slice(2)).catch(error => {
      if (error instanceof SchedulingRunError) console.error(JSON.stringify(error.summary, null, 2));
      console.error(error instanceof Error ? error.message : 'Local scheduling failed');
      process.exitCode = 1;
    });
  }
}
