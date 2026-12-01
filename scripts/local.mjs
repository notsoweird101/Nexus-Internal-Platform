import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { setupLocal, root } from './local-env.mjs';
import { seedLocal } from './seed-local.mjs';

const local = await setupLocal();
const env = { ...process.env, ...local, CI: 'true', FIREBASE_CLI_DISABLE_MOTD: '1', FIREBASE_CLI_DISABLE_UPDATE_CHECK: '1', JAVA_TOOL_OPTIONS: '-Xmx768m' };
delete env.GOOGLE_APPLICATION_CREDENTIALS;
delete env.FIREBASE_CONFIG;
const port = Number(process.env.NEXUS_PORT || 3012);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('NEXUS_PORT must be an unprivileged TCP port.');
env.APP_ORIGIN = `http://127.0.0.1:${port}`;
const children = new Set();
let stopping = false;
let timer;

async function assertFree(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () => reject(new Error(`Port ${port} is already in use. Stop the previous sandbox or choose a different application port. No existing process was stopped.`)));
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}
for (const p of [port, 9095, 8085, 9005, 9195, 4015, 4415, 4515, 9155]) await assertFree(p);
await mkdir(join(root, '.nexus'), { recursive: true });

function child(args, options = {}) {
  // Separate process groups prevent terminal Ctrl+C reaching Firebase twice
  // (once directly and once via the runner), which would cancel its export.
  const processChild = spawn(process.execPath, args, { cwd: root, env, stdio: 'inherit', detached: process.platform !== 'win32', ...options });
  children.add(processChild);
  processChild.on('exit', () => children.delete(processChild));
  return processChild;
}
const firebaseArgs = [join(root, 'node_modules/firebase-tools/lib/bin/firebase.js'), 'emulators:start', '--project', 'demo-nexus-local', '--only', 'auth,firestore,database,storage', '--export-on-exit', '.nexus/emulator-data'];
if (existsSync(join(root, '.nexus/emulator-data/firebase-export-metadata.json'))) firebaseArgs.push('--import', '.nexus/emulator-data');
const firebase = child(firebaseArgs);

async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  clearInterval(timer);
  for (const processChild of children) processChild.kill(processChild === firebase ? 'SIGINT' : 'SIGTERM');
  // Give the emulator CLI time to save its local export on graceful exit.
  const deadline = Date.now() + 15000;
  while (children.size && Date.now() < deadline) await delay(100);
  for (const processChild of children) processChild.kill('SIGKILL');
  process.exit(code);
}
process.on('SIGINT', () => { void stop(); });
process.on('SIGTERM', () => { void stop(); });
firebase.on('exit', code => { if (!stopping) { console.error('Emulators stopped.'); void stop(code || 1); } });

try {
  let ready = false;
  const deadline = Date.now() + 600000;
  while (!ready && Date.now() < deadline) {
    try {
      const response = await fetch('http://127.0.0.1:4415/emulators', { signal: AbortSignal.timeout(2000) });
      const services = await response.json();
      ready = ['auth', 'firestore', 'database', 'storage'].every(name => services[name]);
      if (ready) {
        const responses = await Promise.all([9095, 8085, 9005, 9195].map(p => fetch(`http://127.0.0.1:${p}/`, { signal: AbortSignal.timeout(2000) })));
        // Storage intentionally answers 501 at '/', RTDB answers 400 without a
        // namespace. Both prove a listening service, not a successful data read.
        ready = responses.every(result => ![502, 503, 504].includes(result.status));
      }
    } catch { ready = false; /* JVM/download/startup still in progress */ }
    if (!ready) await delay(500);
  }
  if (!ready) throw new Error('Emulators did not become ready within ten minutes. See their diagnostics above.');
  await seedLocal();
  const mode = process.argv.includes('--production') ? ['start'] : ['dev', '--webpack'];
  const next = child([join(root, 'node_modules/next/dist/bin/next'), ...mode, '--hostname', '127.0.0.1', '--port', String(port)]);
  next.on('exit', code => { if (!stopping) void stop(code || 1); });

  // Emulator Suite does not run cloud cron automatically. Use the SAME tested
  // Admin SDK worker locally once a minute, never the unsafe browser publisher.
  const workerPath = join(root, 'functions/lib/runSchedulingLocal.js');
  let workerRunning = false;
  const tick = () => {
    if (stopping || workerRunning || !existsSync(workerPath)) return;
    workerRunning = true;
    child([workerPath]).on('exit', code => {
      workerRunning = false;
      if (code) console.error('Scheduled-post worker failed; retained jobs will retry.');
    });
  };
  if (existsSync(workerPath)) { tick(); timer = setInterval(tick, 60000); }
  else console.warn('Scheduling is not built. Run npm --prefix functions ci && npm run functions:build before restarting.');
  console.log(`\nNexus local sandbox: http://127.0.0.1:${port}\nFirebase Emulator UI: http://127.0.0.1:4015\nUse Ctrl+C to export local state and shut down. External integrations are OFF.\n`);
} catch (error) {
  console.error(error.message);
  await stop(1);
}
