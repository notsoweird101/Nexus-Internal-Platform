import 'server-only';
import admin from 'firebase-admin';

export const initializeFirebaseAdmin = () => {
  if (admin.apps.length) return admin;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const databaseURL = process.env.FIREBASE_DATABASE_URL;
  if (!projectId || !databaseURL) throw new Error('Server Firebase configuration is missing.');

  const emulatorMode = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === 'true';
  const emulatorVariables = ['FIREBASE_AUTH_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_DATABASE_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST'];
  if (emulatorMode) {
    if (projectId !== 'demo-nexus-local') throw new Error('Emulators require demo-nexus-local.');
    for (const name of emulatorVariables) {
      if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env[name] || '')) {
        throw new Error(`${name} must name a loopback emulator.`);
      }
    }
    // SDKs recognize the emulator environment and use local unauthenticated
    // transports. Keep the native credential type for Firestore compatibility.
    admin.initializeApp({
      projectId, databaseURL,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    });
  } else {
    if (projectId.startsWith('demo-') || emulatorVariables.some(name => process.env[name])) {
      throw new Error('Mixed live/emulator Firebase configuration is not allowed.');
    }
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    if (Boolean(privateKey) !== Boolean(clientEmail)) throw new Error('Provide both Firebase server credential fields, or use ADC.');
    admin.initializeApp({
      projectId, databaseURL,
      credential: privateKey && clientEmail
        ? admin.credential.cert({ projectId, clientEmail, privateKey })
        : admin.credential.applicationDefault(),
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    });
  }
  return admin;
};
