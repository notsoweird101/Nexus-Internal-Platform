import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence, GoogleAuthProvider, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';

export const useFirebaseEmulators = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === 'true';
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.databaseURL) {
  throw new Error('Firebase is not configured. Run npm run setup:local, or configure your own Firebase environment.');
}
if (useFirebaseEmulators && firebaseConfig.projectId !== 'demo-nexus-local') {
  throw new Error('Local emulators require the isolated demo-nexus-local project.');
}
if (!useFirebaseEmulators && firebaseConfig.projectId.startsWith('demo-')) {
  throw new Error('A demo Firebase project must never connect to live Firebase services.');
}

function localEndpoint(value: string | undefined, service: string): [string, number] {
  const match = /^(127\.0\.0\.1|localhost):([0-9]+)$/.exec(value || '');
  const port = Number(match?.[2]);
  if (!match || port < 1 || port > 65535) {
    throw new Error(`${service} emulator requires an explicit loopback host:port.`);
  }
  return [match[1], port];
}

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
// getAuth's popup/redirect resolver eagerly loads Google iframe code on mobile.
// Password-only emulator mode deliberately omits that resolver so it is local.
export const auth = useFirebaseEmulators
  ? initializeAuth(firebaseApp, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] })
  : getAuth(firebaseApp);
export const authA = auth;
// Use memory cache by default: shared workstations must not retain a previous
// employee's Firestore documents on disk after logout. No fake persistence flag.
export const db = getFirestore(firebaseApp);
export const database = getDatabase(firebaseApp);
export const storage = getStorage(firebaseApp);
export const googleProvider = new GoogleAuthProvider();

// Next development hot reload may evaluate this module repeatedly.
const runtime = globalThis as typeof globalThis & { __nexusEmulatorsConnected?: boolean };
if (useFirebaseEmulators && !runtime.__nexusEmulatorsConnected) {
  const [authHost, authPort] = localEndpoint(process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST, 'Auth');
  connectAuthEmulator(auth, `http://${authHost}:${authPort}`, { disableWarnings: true });
  connectFirestoreEmulator(db, ...localEndpoint(process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST, 'Firestore'));
  connectDatabaseEmulator(database, ...localEndpoint(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST, 'Database'));
  connectStorageEmulator(storage, ...localEndpoint(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST, 'Storage'));
  runtime.__nexusEmulatorsConnected = true;
}

// Kept for existing callers. Persistence is intentionally not enabled.
export const enableFirestoreCache = async () => false;
