import { SchedulingMode } from './run';

export type StoreSelection = 'all' | 'rtdb' | 'firestore';
export interface LocalOptions {
  mode: SchedulingMode;
  store: StoreSelection;
}
export interface LocalEnvironment {
  projectId: string;
  databaseURL?: string;
}

export function parseLocalOptions(args: string[]): LocalOptions {
  let mode: SchedulingMode = 'publish';
  let store: StoreSelection = 'all';
  for (const arg of args) {
    if (arg === '--cleanup') mode = 'cleanup';
    else if (arg === '--store=rtdb') store = 'rtdb';
    else if (arg === '--store=firestore') store = 'firestore';
    else if (arg === '--store=all') store = 'all';
    else throw new Error('Use only --cleanup and/or --store=all|rtdb|firestore');
  }
  if (mode === 'cleanup' && store === 'firestore') throw new Error('Firestore publication is transactional and has no leases to clean up');
  return { mode, store };
}

function requireLoopbackHost(value: string | undefined, name: string): string {
  const match = /^(127\.0\.0\.1|localhost|\[::1\]):([1-9]\d{0,4})$/.exec(value ?? '');
  if (!match || Number(match[2]) > 65535) throw new Error(`${name} must be a loopback host:port, without http://`);
  return value!;
}

export function validateLocalEnvironment(env: NodeJS.ProcessEnv, options: LocalOptions): LocalEnvironment {
  // Explicit demo projects only. Do not read .firebaserc, .env, service account
  // files, or FIREBASE_CONFIG from the original application for a local run.
  const projectId = env.SCHEDULING_PROJECT_ID || env.GCLOUD_PROJECT || env.GOOGLE_CLOUD_PROJECT;
  if (!projectId || !/^demo-[a-z0-9][a-z0-9-]*$/.test(projectId) || projectId.length > 63) {
    throw new Error('Set SCHEDULING_PROJECT_ID (or GCLOUD_PROJECT) to an explicit demo- emulator project');
  }
  if (env.GOOGLE_APPLICATION_CREDENTIALS) throw new Error('Unset GOOGLE_APPLICATION_CREDENTIALS for the emulator-only runner; no credentials are needed');
  let databaseURL: string | undefined;
  if (options.store !== 'firestore') {
    const host = requireLoopbackHost(env.FIREBASE_DATABASE_EMULATOR_HOST, 'FIREBASE_DATABASE_EMULATOR_HOST');
    const namespace = env.SCHEDULING_DATABASE_NAMESPACE || `${projectId}-default-rtdb`;
    if (namespace !== projectId && namespace !== `${projectId}-default-rtdb`) throw new Error('SCHEDULING_DATABASE_NAMESPACE must match the selected demo project');
    databaseURL = `http://${host}/?ns=${namespace}`;
  }
  if (options.store !== 'rtdb' && options.mode === 'publish') requireLoopbackHost(env.FIRESTORE_EMULATOR_HOST, 'FIRESTORE_EMULATOR_HOST');
  return { projectId, databaseURL };
}
