import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { parseEnv } from 'node:util';

export const root = fileURLToPath(new URL('../', import.meta.url));
export async function setupLocal() {
  const path = new URL('../.env.local', import.meta.url);
  try { await readFile(path); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const template = await readFile(new URL('../.env.local.example', import.meta.url), 'utf8');
    await writeFile(path, template.replace('SESSION_SECRET=GENERATE_WITH_SETUP_LOCAL', `SESSION_SECRET=${randomBytes(48).toString('hex')}`), { flag: 'wx', mode: 0o600 });
    console.log('Created ignored .env.local with a random local session secret.');
  }
  const env = parseEnv(await readFile(path, 'utf8'));
  if (env.FIREBASE_PROJECT_ID !== 'demo-nexus-local' || env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS !== 'true') {
    throw new Error('Refusing to overwrite or use a non-demo .env.local. Move it aside deliberately before setting up the sandbox.');
  }
  for (const key of ['FIREBASE_AUTH_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_DATABASE_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST']) {
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(env[key] || '')) throw new Error(`Unsafe/missing ${key}`);
    if (env[`NEXT_PUBLIC_${key}`] !== env[key]) throw new Error(`Client/server ${key} do not match.`);
  }
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) throw new Error('Generate a local SESSION_SECRET with at least 32 random characters.');
  if (['EMAIL_ENABLED', 'ZOHO_ENABLED', 'METABASE_ENABLED', 'METABASE_IMPORT_ENABLED', 'YOUTUBE_METADATA_ENABLED'].some(key => env[key] !== 'false')) {
    throw new Error('The isolated local runner requires external integrations to be disabled.');
  }
  return env;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await setupLocal();
  console.log('Sandbox configuration is ready. Run npm run local.');
}
