import { setTimeout as delay } from 'node:timers/promises';
const origin = process.env.NEXUS_TEST_ORIGIN || 'http://127.0.0.1:3012';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) throw new Error('Only loopback sandbox readiness checks are allowed.');
const deadline = Date.now() + 600000;
let ready = false;
while (!ready && Date.now() < deadline) {
  try {
    const response = await fetch(`${origin}/api/session`, { signal: AbortSignal.timeout(3000) });
    ready = response.status === 401;
  } catch { /* server and its emulator dependencies are starting */ }
  if (!ready) await delay(500);
}
if (!ready) throw new Error('Sandbox did not become ready within ten minutes. Check .nexus/ci-runtime.log.');
console.log(`Sandbox ready at ${origin}`);
