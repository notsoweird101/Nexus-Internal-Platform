import { spawn } from 'node:child_process';
import { setupLocal, root } from './local-env.mjs';

const local = await setupLocal();
const env = { ...process.env, ...local, NEXUS_RUNTIME_EMULATOR_TESTS: '1', NEXUS_RULES_EMULATOR_TESTS: '1' };
delete env.GOOGLE_APPLICATION_CREDENTIALS;
delete env.FIREBASE_CONFIG;
const child = spawn(process.execPath, ['--test', '--test-concurrency=1', 'tests/runtime-emulator.test.mjs', 'tests/database-rules.test.mjs'], { cwd: root, env, stdio: 'inherit' });
child.on('exit', code => { process.exitCode = code ?? 1; });
