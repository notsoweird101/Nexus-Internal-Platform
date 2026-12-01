import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, Script } from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

// Run with Node 22.6+ (Node 24 recommended):
// node --experimental-strip-types --test tests/integrations.test.ts
// No environment files, real Firebase modules, network transports or credentials are loaded.
const root = fileURLToPath(new URL('../', import.meta.url));
const sourceRoot = resolve(root, 'src');
const SENTINEL = 'SENSITIVE_FIXTURE_DO_NOT_RETURN';
const ORIGIN = 'https://nexus.example.test';
const VIDEO_ID = 'abcdefghijk';
const VIDEO_QUERY = `?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${VIDEO_ID}`)}`;
const compiled = new Map<string, string>();
const routePaths = {
  email: 'src/app/api/sendEmail/route.ts',
  zoho: 'src/app/api/create-complete-zoho-employee/route.ts',
  import: 'src/app/api/import-metabase/route.ts',
  metabase: 'src/app/Evals/api/metabase/route.ts',
  youtube: 'src/app/api/youtube-metadata/route.ts',
  tokens: 'src/app/api/get-zoho-token/route.ts',
  debug: 'src/app/api/simple-zoho-test/route.ts',
};
const bodies = {
  email: { email: 'invitee@example.test', access: 'Forum', userType: 'ADMIN' },
  zoho: { employeeData: { email: 'employee@example.test', firstName: 'Fictional', lastName: 'Employee', employeeId: 'DEMO-1' } },
  import: undefined,
  metabase: { questionId: '7' },
};
const emailEnv = {
  EMAIL_ENABLED: 'true', SMTP_HOST: 'smtp.example.test', SMTP_PORT: '587', SMTP_SECURE: 'false',
  SMTP_USER: 'smtp-user-fixture', SMTP_PASSWORD: SENTINEL, SMTP_FROM: 'sender@example.test',
  INVITATION_FORUM_URL: 'https://forum.example.test/signin?a=1&b=2',
  INVITATION_TRAINING_URL: 'https://training.example.test/signin',
};
const metabaseEnv = {
  METABASE_ENABLED: 'true', METABASE_URL: 'https://metabase.example.test',
  METABASE_USERNAME: 'reader@example.test', METABASE_PASSWORD: SENTINEL, METABASE_ALLOWED_QUESTION_IDS: '7, 8',
};
const zohoEnv = {
  ZOHO_ENABLED: 'true', ZOHO_ACCOUNTS_URL: 'https://accounts.zoho.in', ZOHO_PEOPLE_URL: 'https://people.zoho.in',
  ZOHO_CLIENT_ID: 'client-id-fixture', ZOHO_CLIENT_SECRET: SENTINEL, ZOHO_REFRESH_TOKEN: 'refresh-token-fixture',
};
const importEnv = { METABASE_IMPORT_ENABLED: 'true', METABASE_IMPORT_CSV_URL: 'https://metabase.example.test/public/question/fixture.csv' };
const allEnv = { ...emailEnv, ...metabaseEnv, ...zohoEnv, ...importEnv, YOUTUBE_METADATA_ENABLED: 'true' };
const csvHeader = 'email_address,work_date,first_recording_time_ist,last_recording_time_ist,working_hours,total_recording_mins,total_recordings';
const csvRow = 'worker@example.test,2026-11-30,09:00,17:00,8,120,4';
const csv = `${csvHeader}\r\n${csvRow}\r\n`;

interface HarnessOptions {
  env?: Record<string, string>;
  fetch?: (url: string, init: RequestInit, call: number) => Promise<Response> | Response;
  smtp?: (message: any) => Promise<any>;
  timerLimit?: number;
  databaseError?: boolean;
  stallDatabase?: boolean;
  failCommit?: number;
  stallCommit?: boolean;
}

function harness(options: HarnessOptions = {}) {
  const state = {
    session: {
      userId: 'fixture-admin', email: 'admin@example.test', userType: 'ADMIN', access: 'Forum',
      name: 'Fictional Admin', photoURL: '', isLoggedIn: true, expiresAt: Date.now() + 60_000,
    },
    invitation: { email: 'admin@example.test', type: 'ADMIN', status: 'Joined', access: 'Forum' } as any,
    paths: [] as string[], fetches: [] as Array<{ url: string; init: RequestInit }>,
    writes: [] as any[], commits: 0, initializations: 0, sessionReads: 0,
    smtpOptions: [] as any[], messages: [] as any[], closes: 0, logs: [] as unknown[][],
  };
  const firestore = Object.assign(() => ({
    collection: (name: string) => {
      assert.equal(name, 'work_sessions');
      return { doc: (id: string) => ({ id }) };
    },
    batch: () => {
      const writes: any[] = [];
      return {
        set: (ref: any, data: any, config: any) => writes.push({ id: ref.id, data, config }),
        commit: async () => {
          state.commits++;
          if (options.stallCommit) return new Promise(() => undefined);
          if (state.commits === options.failCommit) throw new Error(SENTINEL);
          state.writes.push(...writes);
          return [];
        },
      };
    },
  }), { Timestamp: { now: () => 'fixture-timestamp' } });
  const admin = {
    database: () => ({ ref: (path: string) => {
      state.paths.push(path);
      return { get: async () => {
        if (options.databaseError) throw new Error(SENTINEL);
        if (options.stallDatabase) return new Promise(() => undefined);
        return { val: () => state.invitation };
      } };
    } }),
    firestore,
  };
  const context = createContext({
    URL, URLSearchParams, Headers, Request, Response, TextDecoder, AbortController,
    process: { env: { ...options.env } },
    setTimeout: (callback: (...args: any[]) => void, delay: number) => setTimeout(callback, Math.min(delay, options.timerLimit ?? delay)),
    clearTimeout,
    console: Object.fromEntries(['log', 'info', 'warn', 'error', 'debug'].map(level => [level, (...args: unknown[]) => state.logs.push(args)])),
    fetch: async (url: URL | string, init: RequestInit) => {
      state.fetches.push({ url: String(url), init });
      if (!options.fetch) throw new Error('UNMOCKED NETWORK IS BLOCKED');
      return options.fetch(String(url), init, state.fetches.length);
    },
  });
  const cache = new Map<string, { exports: any }>();
  const allowedSources = new Set([
    ...Object.values(routePaths),
    'src/app/lib/api-guard.ts', 'src/app/lib/integration-runtime.ts',
    'src/app/lib/integration-metabase.ts', 'src/app/lib/zoho-auth.ts',
  ].map(path => resolve(root, path)));
  const load = (filename: string): any => {
    if (cache.has(filename)) return cache.get(filename)!.exports;
    assert.ok(allowedSources.has(filename), `Source is not in the isolated allowlist: ${filename}`);
    if (!compiled.has(filename)) {
      compiled.set(filename, ts.transpileModule(readFileSync(filename, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
        fileName: filename,
      }).outputText);
    }
    const module = { exports: {} };
    cache.set(filename, module);
    const localRequire = (specifier: string) => {
      if (specifier === 'server-only') return {};
      if (specifier === 'next/server') return { NextResponse: { json: (body: unknown, init: ResponseInit) => Response.json(body, init) } };
      if (specifier === 'node:crypto') return { createHash };
      if (specifier === 'nodemailer') return { createTransport: (config: unknown) => {
        state.smtpOptions.push(config);
        return {
          sendMail: async (message: any) => {
            state.messages.push(message);
            return options.smtp ? options.smtp(message) : { accepted: [message.to], rejected: [] };
          },
          close: () => state.closes++,
        };
      } };
      let dependency: string;
      if (specifier.startsWith('@/')) dependency = resolve(sourceRoot, specifier.slice(2)) + '.ts';
      else if (specifier.startsWith('.')) dependency = resolve(dirname(filename), specifier) + '.ts';
      else throw new Error(`Unmocked dependency is blocked: ${specifier}`);
      if (dependency === resolve(root, 'src/app/lib/get-session.ts')) return { getSession: async () => {
        state.sessionReads++;
        return state.session;
      } };
      if (dependency === resolve(root, 'src/app/lib/firebase-admin.ts')) return { initializeFirebaseAdmin: () => {
        state.initializations++;
        return admin;
      } };
      return load(dependency);
    };
    new Script(`(function(require, module, exports) { ${compiled.get(filename)}\n})`, { filename })
      .runInContext(context)(localRequire, module, module.exports);
    return module.exports;
  };
  return {
    state,
    route: (key: keyof typeof routePaths) => load(resolve(root, routePaths[key])),
    runtime: () => load(resolve(root, 'src/app/lib/integration-runtime.ts')),
    csvParser: () => load(resolve(root, 'src/app/lib/integration-metabase.ts')).parseWorkSessionsCsv,
  };
}

function request(method = 'POST', body?: unknown, settings: { origin?: string | null; query?: string; headers?: Record<string, string>; raw?: string } = {}) {
  const headers = new Headers(settings.headers);
  if (settings.origin !== null) headers.set('origin', settings.origin ?? ORIGIN);
  if (body !== undefined || settings.raw !== undefined) headers.set('content-type', headers.get('content-type') || 'application/json');
  const req = new Request(`${ORIGIN}/fixture${settings.query || ''}`, {
    method, headers, body: settings.raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  Object.defineProperty(req, 'nextUrl', { value: new URL(req.url) });
  return req;
}

function noProviderActivity(h: ReturnType<typeof harness>) {
  assert.equal(h.state.fetches.length, 0);
  assert.equal(h.state.messages.length, 0);
  assert.equal(h.state.smtpOptions.length, 0);
  assert.equal(h.state.writes.length, 0);
}

async function expectError(response: Response, status: number, code?: string) {
  assert.equal(response.status, status);
  assert.match(response.headers.get('cache-control') || '', /no-store/);
  const text = await response.text();
  assert.ok(!text.includes(SENTINEL), 'Private provider detail leaked');
  assert.ok(!text.includes('refresh-token-fixture'), 'Refresh token leaked');
  const body = JSON.parse(text);
  assert.equal(body.success, false);
  assert.equal(body.details, undefined);
  assert.equal(body.stack, undefined);
  if (code) assert.equal(body.code, code);
  return body;
}

const protectedCalls = [
  { route: 'email', method: 'POST', body: bodies.email },
  { route: 'zoho', method: 'POST', body: bodies.zoho },
  { route: 'import', method: 'POST', body: bodies.import },
  { route: 'metabase', method: 'POST', body: bodies.metabase },
  { route: 'metabase', method: 'GET', body: undefined },
  { route: 'youtube', method: 'GET', body: undefined, query: VIDEO_QUERY },
] as const;

for (const call of protectedCalls) {
  test(`${call.method} ${call.route}: anonymous requests cannot read DB or contact a provider`, async () => {
    const h = harness({ env: allEnv });
    h.state.session.isLoggedIn = false;
    await expectError(await h.route(call.route)[call.method](request(call.method, call.body, { query: 'query' in call ? call.query : '' })), 401);
    assert.equal(h.state.paths.length, 0);
    noProviderActivity(h);
  });
  test(`${call.method} ${call.route}: default disabled returns helpful 503 after live authorization`, async () => {
    const h = harness();
    const body = await expectError(await h.route(call.route)[call.method](request(call.method, call.body, { query: 'query' in call ? call.query : '' })), 503, 'INTEGRATION_DISABLED');
    assert.match(body.message, /docs\/INTEGRATIONS\.md/);
    assert.deepEqual(h.state.paths, ['invitedUsers/fixture-admin']);
    noProviderActivity(h);
  });
}

for (const route of ['email', 'zoho', 'import', 'metabase'] as const) {
  for (const origin of [null, 'null', 'https://attacker.example.test', `${ORIGIN}/`, 'http://nexus.example.test', `${ORIGIN}:444`]) {
    test(`${route}: rejects invalid/missing Origin ${JSON.stringify(origin)}`, async () => {
      const h = harness({ env: allEnv });
      await expectError(await h.route(route).POST(request('POST', bodies[route], { origin })), 403, 'INVALID_ORIGIN');
      assert.equal(h.state.paths.length, 0);
      noProviderActivity(h);
    });
  }
}

test('cross-site fetch metadata is rejected even with a forged matching Origin', async () => {
  const h = harness();
  await expectError(await h.route('email').POST(request('POST', bodies.email, { headers: { 'sec-fetch-site': 'cross-site' } })), 403);
  noProviderActivity(h);
});

test('caller and cookie admin fields do not elevate a regular database user', async () => {
  const h = harness({ env: allEnv });
  h.state.invitation.type = 'Domain Expert';
  await expectError(await h.route('email').POST(request('POST', bodies.email)), 403, 'FORBIDDEN');
  noProviderActivity(h);
});

test('live database role/access wins over stale cookie fields and is re-read on every request', async () => {
  const h = harness();
  h.state.session.userType = 'Domain Expert';
  h.state.session.access = 'Trainee';
  await expectError(await h.route('email').POST(request('POST', bodies.email)), 503, 'INTEGRATION_DISABLED');
  h.state.invitation.type = 'Domain Expert';
  await expectError(await h.route('email').POST(request('POST', bodies.email)), 403, 'FORBIDDEN');
  assert.equal(h.state.paths.length, 2);
});

for (const role of ['ADMIN', 'admin', 'General Agents', 'GENERAL AGENTS', 'generalagents']) {
  test(`recognized database administrator alias: ${role}`, async () => {
    const h = harness();
    h.state.invitation.type = role;
    await expectError(await h.route('email').POST(request('POST', bodies.email)), 503, 'INTEGRATION_DISABLED');
  });
}

for (const [label, patch] of [
  ['email mismatch', { email: 'other@example.test' }], ['inactive', { status: 'Inactive' }],
  ['missing status', { status: undefined }], ['unknown status', { status: 'Pending' }],
  ['malformed status', { status: ['Joined'] }], ['malformed access', { access: ['Forum'] }],
  ['disabled access', { access: 'Disabled' }], ['missing access', { access: undefined }],
  ['trainee administrator', { access: 'Trainee' }], ['unknown role', { type: 'Super Admin' }],
  ['inherited object key', { type: 'constructor' }], ['disabled flag', { disabled: true }], ['not enabled', { enabled: false }],
] as const) {
  test(`live invitation rejects ${label}`, async () => {
    const h = harness({ env: allEnv });
    Object.assign(h.state.invitation, patch);
    await expectError(await h.route('email').POST(request('POST', bodies.email)), 403);
    noProviderActivity(h);
  });
}

test('deleted invitations and malformed session identifiers fail closed', async () => {
  const h = harness();
  h.state.invitation = null;
  await expectError(await h.route('email').POST(request('POST', bodies.email)), 403);
  h.state.session.userId = '../other-admin';
  await expectError(await h.route('email').POST(request('POST', bodies.email)), 401);
  assert.equal(h.state.paths.length, 1);
});

test('expired sessions fail before database access', async () => {
  const h = harness();
  h.state.session.expiresAt = Date.now() - 1;
  await expectError(await h.route('email').POST(request('POST', bodies.email)), 401);
  assert.equal(h.state.paths.length, 0);
});

test('database failure returns sanitized 503 without attempting a provider', async () => {
  const h = harness({ env: allEnv, databaseError: true });
  await expectError(await h.route('email').POST(request('POST', bodies.email)), 503, 'AUTH_UNAVAILABLE');
  noProviderActivity(h);
  assert.equal(h.state.logs.length, 0);
});

test('stalled live authorization has a deadline and never falls back to cookie permissions', async () => {
  const h = harness({ env: allEnv, stallDatabase: true, timerLimit: 5 });
  await expectError(await h.route('email').POST(request('POST', bodies.email)), 503, 'AUTH_UNAVAILABLE');
  noProviderActivity(h);
});

test('metadata allows a live, active trainee but not an unknown role', async () => {
  const h = harness();
  h.state.invitation = { email: 'admin@example.test', type: 'Agent Trainer', access: 'Trainee', status: 'Invited' };
  await expectError(await h.route('youtube').GET(request('GET', undefined, { query: VIDEO_QUERY })), 503, 'INTEGRATION_DISABLED');
  h.state.invitation.type = 'constructor';
  await expectError(await h.route('youtube').GET(request('GET', undefined, { query: VIDEO_QUERY })), 403);
});

for (const flag of ['false', 'TRUE', '1', '']) {
  test(`credentials do not enable an integration unless flag is exactly true (${flag})`, async () => {
    const h = harness({ env: { ...emailEnv, EMAIL_ENABLED: flag } });
    await expectError(await h.route('email').POST(request('POST', bodies.email)), 503, 'INTEGRATION_DISABLED');
    noProviderActivity(h);
  });
}

for (const [route, env] of [
  ['email', { EMAIL_ENABLED: 'true' }], ['zoho', { ZOHO_ENABLED: 'true' }],
  ['import', { METABASE_IMPORT_ENABLED: 'true' }], ['metabase', { METABASE_ENABLED: 'true' }],
] as const) {
  test(`${route}: explicit enablement without configuration still cannot make network requests`, async () => {
    const h = harness({ env });
    await expectError(await h.route(route).POST(request('POST', bodies[route])), 503, 'INTEGRATION_NOT_CONFIGURED');
    noProviderActivity(h);
  });
}

test('raw token and debug endpoints are permanently retired without looking up auth/config/data', async () => {
  const h = harness({ env: allEnv });
  h.state.session.isLoggedIn = false;
  await expectError(await h.route('tokens').GET(), 410, 'ENDPOINT_RETIRED');
  await expectError(await h.route('debug').POST(request('POST', { accessToken: SENTINEL })), 410, 'ENDPOINT_RETIRED');
  assert.equal(h.state.sessionReads, 0);
  assert.equal(h.state.initializations, 0);
  noProviderActivity(h);
});

test('Metabase GET is protected and does not disclose configuration or test a connection', async () => {
  const h = harness({ env: metabaseEnv });
  const response = await h.route('metabase').GET(request('GET'));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(Object.keys(body), ['message']);
  assert.ok(!JSON.stringify(body).includes('reader@example.test'));
  noProviderActivity(h);
});

for (const route of ['email', 'zoho', 'metabase'] as const) {
  test(`${route}: bounded JSON object and content type are required`, async () => {
    const h = harness({ env: allEnv });
    await expectError(await h.route(route).POST(request('POST', undefined, { raw: '{' })), 400, 'INVALID_JSON');
    await expectError(await h.route(route).POST(request('POST', [])), 400, 'INVALID_JSON');
    await expectError(await h.route(route).POST(request('POST', bodies[route], { headers: { 'content-type': 'text/plain' } })), 415);
    await expectError(await h.route(route).POST(request('POST', undefined, { raw: JSON.stringify({ padding: 'x'.repeat(16 * 1024) }) })), 413);
    noProviderActivity(h);
  });
}

test('SMTP success preserves contract, uses only server credentials and requires TLS', async () => {
  const h = harness({ env: emailEnv });
  const response = await h.route('email').POST(request('POST', bodies.email));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { message: 'Invitation email sent successfully!' });
  assert.equal(h.state.smtpOptions[0].auth.pass, SENTINEL);
  assert.equal(h.state.smtpOptions[0].requireTLS, true);
  assert.equal(h.state.smtpOptions[0].disableFileAccess, true);
  assert.equal(h.state.smtpOptions[0].disableUrlAccess, true);
  assert.equal(h.state.smtpOptions[0].socketTimeout, 10_000);
  assert.equal(h.state.messages[0].from, 'sender@example.test');
  assert.equal(h.state.messages[0].to, 'invitee@example.test');
  assert.match(h.state.messages[0].html, /a=1&amp;b=2/);
  assert.equal(h.state.closes, 1);
  assert.equal(h.state.logs.length, 0);
});

test('stalled JSON input is cancelled after its deadline', async () => {
  let cancelled = false;
  const h = harness({ env: emailEnv, timerLimit: 5 });
  const body = new ReadableStream({ cancel() { cancelled = true; } });
  const req = new Request(`${ORIGIN}/fixture`, {
    method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body, duplex: 'half',
  } as RequestInit & { duplex: string });
  Object.defineProperty(req, 'nextUrl', { value: new URL(req.url) });
  await expectError(await h.route('email').POST(req), 408, 'REQUEST_TIMEOUT');
  assert.equal(cancelled, true);
  noProviderActivity(h);
});

test('SMTP trainee template uses operator-controlled training link', async () => {
  const h = harness({ env: emailEnv });
  assert.equal((await h.route('email').POST(request('POST', { ...bodies.email, access: 'Trainee' }))).status, 200);
  assert.match(h.state.messages[0].html, /https:\/\/training\.example\.test\/signin/);
});

for (const email of ['one@example.test,two@example.test', 'one@example.test\r\nBcc: two@example.test', 'Bad <one@example.test>', 'x@localhost']) {
  test(`SMTP rejects non-single-mailbox input: ${JSON.stringify(email)}`, async () => {
    const h = harness({ env: emailEnv });
    await expectError(await h.route('email').POST(request('POST', { ...bodies.email, email })), 400);
    noProviderActivity(h);
  });
}

test('SMTP failures and non-acceptance are not reported as success and cannot leak errors', async () => {
  for (const smtp of [async () => { throw new Error(SENTINEL); }, async () => ({ accepted: [], response: SENTINEL })]) {
    const h = harness({ env: emailEnv, smtp });
    await expectError(await h.route('email').POST(request('POST', bodies.email)), 502, 'EMAIL_FAILED');
    assert.equal(h.state.closes, 1);
    assert.equal(h.state.logs.length, 0);
  }
});

test('SMTP confirmation has a deadline and closes the transport', async () => {
  const h = harness({ env: emailEnv, timerLimit: 5, smtp: () => new Promise(() => undefined) });
  await expectError(await h.route('email').POST(request('POST', bodies.email)), 504, 'EMAIL_TIMEOUT');
  assert.equal(h.state.closes, 1);
});

for (const patch of [{ SMTP_PORT: 'invalid' }, { SMTP_SECURE: 'no' }, { SMTP_FROM: 'two,mailboxes@example.test' }, { INVITATION_FORUM_URL: 'javascript:alert(1)' }]) {
  test(`SMTP invalid server configuration fails closed: ${Object.keys(patch)[0]}`, async () => {
    const h = harness({ env: { ...emailEnv, ...patch } });
    await expectError(await h.route('email').POST(request('POST', bodies.email)), 503);
    noProviderActivity(h);
  });
}

test('Zoho rejects caller-supplied credentials, destinations and arbitrary fields', async () => {
  const h = harness({ env: zohoEnv });
  for (const body of [
    { ...bodies.zoho, accessToken: SENTINEL }, { ...bodies.zoho, apiDomain: 'https://attacker.example.test' },
    { employeeData: { ...bodies.zoho.employeeData, arbitrary: true } },
    { employeeData: { ...bodies.zoho.employeeData, firstName: '\n' } },
  ]) await expectError(await h.route('zoho').POST(request('POST', body)), 400);
  noProviderActivity(h);
});

test('Zoho keeps tokens private and performs exactly one documented employee insert', async () => {
  const h = harness({ env: zohoEnv, fetch: (_url, _init, call) => Response.json(call === 1
    ? { access_token: SENTINEL, refresh_token: 'refresh-token-fixture' }
    : { response: { status: 0, result: { pkId: '1234567890', private: SENTINEL } }, private: SENTINEL }) });
  const response = await h.route('zoho').POST(request('POST', bodies.zoho));
  assert.equal(response.status, 200);
  const text = await response.text();
  assert.ok(!text.includes(SENTINEL));
  assert.ok(!text.includes('refresh-token-fixture'));
  assert.deepEqual(JSON.parse(text), {
    success: true, message: 'Employee created successfully!', employeeId: '1234567890',
    method: 'Zoho People employee form', totalAttempts: 1,
  });
  assert.equal(h.state.fetches.length, 2);
  const [auth, insert] = h.state.fetches;
  assert.equal(auth.url, 'https://accounts.zoho.in/oauth/v2/token');
  assert.equal(new URLSearchParams(String(auth.init.body)).get('refresh_token'), 'refresh-token-fixture');
  assert.equal(insert.url, 'https://people.zoho.in/people/api/forms/json/employee/insertRecord');
  assert.equal(new Headers(insert.init.headers).get('Authorization'), `Zoho-oauthtoken ${SENTINEL}`);
  assert.deepEqual(JSON.parse(new URLSearchParams(String(insert.init.body)).get('inputData')!), {
    FirstName: 'Fictional', EmailID: 'employee@example.test', LastName: 'Employee', EmployeeID: 'DEMO-1',
  });
  for (const call of h.state.fetches) {
    assert.equal(call.init.redirect, 'error');
    assert.equal(call.init.cache, 'no-store');
    assert.ok(call.init.signal instanceof AbortSignal);
  }
  assert.equal(h.state.logs.length, 0);
});

for (const result of [
  { response: { status: 1, errors: [SENTINEL] } },
  { response: { status: 0, result: {} } },
  { success: true, result: { id: 'created' }, private: SENTINEL },
]) {
  test(`Zoho HTTP 200 without a confirmed record is failure: ${JSON.stringify(result).replace(SENTINEL, 'redacted-fixture')}`, async () => {
    const h = harness({ env: zohoEnv, fetch: (_url, _init, call) => Response.json(call === 1 ? { access_token: SENTINEL } : result) });
    await expectError(await h.route('zoho').POST(request('POST', bodies.zoho)), 502, 'ZOHO_CREATE_FAILED');
    assert.equal(h.state.fetches.length, 2);
    assert.equal(h.state.logs.length, 0);
  });
}

test('Zoho OAuth failure cannot trigger employee writes or expose response tokens', async () => {
  const h = harness({ env: zohoEnv, fetch: () => Response.json({ error: SENTINEL, refresh_token: 'refresh-token-fixture' }) });
  await expectError(await h.route('zoho').POST(request('POST', bodies.zoho)), 502);
  assert.equal(h.state.fetches.length, 1);
});

test('Zoho rejects mismatched regions and non-Zoho hosts in server configuration', async () => {
  for (const patch of [{ ZOHO_PEOPLE_URL: 'https://people.zoho.com' }, { ZOHO_ACCOUNTS_URL: 'https://accounts.zoho.in.attacker.example.test' }]) {
    const h = harness({ env: { ...zohoEnv, ...patch } });
    await expectError(await h.route('zoho').POST(request('POST', bodies.zoho)), 503);
    noProviderActivity(h);
  }
});

test('Metabase preserves rows/columns only, never authentication or provider metadata', async () => {
  const h = harness({ env: metabaseEnv, fetch: (_url, _init, call) => Response.json(call === 1 ? { id: SENTINEL } : {
    status: 'completed', data: { rows: [['fictional tool', 3]], cols: [{ name: 'tool_name', display_name: 'Tool Name' }, { name: 'success' }], private: SENTINEL }, private: SENTINEL,
  }) });
  const response = await h.route('metabase').POST(request('POST', bodies.metabase));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: { rows: [['fictional tool', 3]], cols: [
    { name: 'tool_name', display_name: 'Tool Name' }, { name: 'success', display_name: 'success' },
  ] } });
  assert.equal(h.state.fetches.length, 2);
  assert.equal(h.state.fetches[1].url, 'https://metabase.example.test/api/card/7/query');
  assert.equal(new Headers(h.state.fetches[1].init.headers).get('X-Metabase-Session'), SENTINEL);
  assert.equal(h.state.logs.length, 0);
});

test('Metabase validates IDs and server allowlist before logging into the provider', async () => {
  const h = harness({ env: metabaseEnv });
  for (const questionId of ['0', '../7', '07', -1, {}, '12345678901']) {
    await expectError(await h.route('metabase').POST(request('POST', { questionId })), 400);
  }
  await expectError(await h.route('metabase').POST(request('POST', { questionId: '9' })), 403, 'QUESTION_NOT_ALLOWED');
  noProviderActivity(h);
});

test('Metabase connection test returns only actual authentication success', async () => {
  const good = harness({ env: metabaseEnv, fetch: () => Response.json({ id: SENTINEL }) });
  const response = await good.route('metabase').POST(request('POST', { testConnection: true }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { connected: true, message: 'Connection successful' });
  const bad = harness({ env: metabaseEnv, fetch: () => new Response(SENTINEL, { status: 401 }) });
  await expectError(await bad.route('metabase').POST(request('POST', { testConnection: true })), 502);
});

test('Metabase rejects invalid upstream shape and non-success status rather than forwarding it', async () => {
  for (const data of [{ error: SENTINEL }, { data: { rows: [[]], cols: [{ name: 'x' }] } }, { status: 'failed', data: { rows: [], cols: [] }, error: SENTINEL }]) {
    const h = harness({ env: metabaseEnv, fetch: (_url, _init, call) => Response.json(call === 1 ? { id: SENTINEL } : data) });
    await expectError(await h.route('metabase').POST(request('POST', bodies.metabase)), 502);
  }
});

for (const url of ['http://metabase.example.test', 'https://name:password@metabase.example.test', 'https://metabase.example.test/subpath', 'https://metabase.example.test/#secret']) {
  test(`Metabase rejects insecure or non-origin configuration: ${url}`, async () => {
    const h = harness({ env: { ...metabaseEnv, METABASE_URL: url } });
    await expectError(await h.route('metabase').POST(request('POST', bodies.metabase)), 503);
    noProviderActivity(h);
  });
}

for (const url of [
  `https://www.youtube.com/watch?v=${VIDEO_ID}&t=12`, `https://youtu.be/${VIDEO_ID}?t=12`,
  `https://youtube.com/embed/${VIDEO_ID}`, `https://m.youtube.com/shorts/${VIDEO_ID}`, `https://youtube.com/live/${VIDEO_ID}`,
]) {
  test(`YouTube accepts constrained URL form: ${url}`, async () => {
    const h = harness({ env: { YOUTUBE_METADATA_ENABLED: 'true' }, fetch: () => Response.json({ title: 'Fixture video', author_name: 'Fixture channel', private: SENTINEL }) });
    const response = await h.route('youtube').GET(request('GET', undefined, { query: `?url=${encodeURIComponent(url)}` }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { title: 'Fixture video', author: 'Fixture channel', thumbnailUrl: `https://img.youtube.com/vi/${VIDEO_ID}/hqdefault.jpg` });
    const providerUrl = new URL(h.state.fetches[0].url);
    assert.equal(providerUrl.origin, 'https://www.youtube.com');
    assert.equal(providerUrl.pathname, '/oembed');
    assert.equal(providerUrl.searchParams.get('url'), `https://www.youtube.com/watch?v=${VIDEO_ID}`);
    assert.equal(h.state.fetches[0].init.redirect, 'error');
  });
}

for (const url of [
  `https://attacker.example.test/youtube.com/watch?v=${VIDEO_ID}`, `https://youtube.com.attacker.example.test/watch?v=${VIDEO_ID}`,
  `http://youtube.com/watch?v=${VIDEO_ID}`, `https://user:pass@youtube.com/watch?v=${VIDEO_ID}`, `https://youtube.com:444/watch?v=${VIDEO_ID}`,
  'https://youtube.com/watch?v=abc!defghijk', `https://youtube.com/watch?v=${VIDEO_ID}&v=${VIDEO_ID}`, 'https://youtu.be/short',
  `file:///youtube.com/watch?v=${VIDEO_ID}`, `https://127.0.0.1/watch?v=${VIDEO_ID}`,
]) {
  test(`YouTube rejects unsafe/malformed URL: ${url}`, async () => {
    const h = harness({ env: allEnv });
    await expectError(await h.route('youtube').GET(request('GET', undefined, { query: `?url=${encodeURIComponent(url)}` })), 400);
    noProviderActivity(h);
  });
}

test('YouTube never returns a fabricated success for missing title or upstream errors', async () => {
  for (const fetch of [() => Response.json({ private: SENTINEL }), () => new Response(SENTINEL, { status: 500 }), () => { throw new Error(SENTINEL); }]) {
    const h = harness({ env: allEnv, fetch });
    await expectError(await h.route('youtube').GET(request('GET', undefined, { query: VIDEO_QUERY })), 502);
    assert.equal(h.state.logs.length, 0);
  }
});

test('YouTube rejects duplicate URL parameters instead of choosing one silently', async () => {
  const h = harness({ env: allEnv });
  await expectError(await h.route('youtube').GET(request('GET', undefined, { query: `${VIDEO_QUERY}&url=https://example.test` })), 400);
  noProviderActivity(h);
});

test('provider responses are byte bounded even without a Content-Length header', async () => {
  const h = harness({ env: allEnv, fetch: () => new Response('x'.repeat(64 * 1024 + 1)) });
  await expectError(await h.route('youtube').GET(request('GET', undefined, { query: VIDEO_QUERY })), 502);
});

test('provider redirect responses are failures, not redirect-following proxies', async () => {
  const h = harness({ env: allEnv, fetch: (_url, init) => {
    assert.equal(init.redirect, 'error');
    return new Response(null, { status: 302, headers: { Location: 'https://attacker.example.test' } });
  } });
  await expectError(await h.route('youtube').GET(request('GET', undefined, { query: VIDEO_QUERY })), 502);
  assert.equal(h.state.fetches.length, 1);
});

test('provider deadline aborts a stalled request with sanitized 504', async () => {
  const h = harness({ env: allEnv, timerLimit: 5, fetch: (_url, init) => new Promise((_, reject) => {
    init.signal!.addEventListener('abort', () => reject(new Error(SENTINEL)), { once: true });
  }) });
  await expectError(await h.route('youtube').GET(request('GET', undefined, { query: VIDEO_QUERY })), 504, 'PROVIDER_TIMEOUT');
  assert.equal(h.state.fetches[0].init.signal!.aborted, true);
});

test('provider deadline also covers a stalled response body after HTTP headers', async () => {
  const h = harness({ env: allEnv, timerLimit: 5, fetch: (_url, init) => new Response(new ReadableStream({
    start(controller) { init.signal!.addEventListener('abort', () => controller.error(new Error(SENTINEL)), { once: true }); },
  })) });
  await expectError(await h.route('youtube').GET(request('GET', undefined, { query: VIDEO_QUERY })), 504, 'PROVIDER_TIMEOUT');
});

test('CSV import validates quoted fields, preserves data contract and uses stable non-colliding IDs', async () => {
  const quoted = `\uFEFF${csvHeader}\r\nworker@example.test,2026-11-30,"09:00, IST","17:00 ""IST""",8,120,4\r\n\r\n`;
  const h = harness({ env: importEnv, fetch: () => new Response(quoted) });
  for (let i = 0; i < 2; i++) {
    const response = await h.route('import').POST(request());
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true, imported: 1, message: 'Successfully imported 1 work session records' });
  }
  assert.equal(h.state.writes[0].id, h.state.writes[1].id);
  assert.deepEqual(JSON.parse(JSON.stringify(h.state.writes[0].data)), {
    email_address: 'worker@example.test', work_date: '2026-11-30', first_recording_time_ist: '09:00, IST',
    last_recording_time_ist: '17:00 "IST"', working_hours: 8, total_recording_mins: 120,
    total_recordings: 4, date_index: '2026-11-30', imported_at: 'fixture-timestamp',
  });
  assert.equal(h.state.writes[0].config.merge, true);
  assert.match(h.state.writes[0].id, /^2026-11-30_[0-9a-f]{64}$/);
  const parsed = h.csvParser()(`${csvHeader}\n${csvRow.replace('worker', 'a.b')}\n${csvRow.replace('worker', 'a_b')}`);
  assert.notEqual(parsed[0].id, parsed[1].id);
});

for (const [label, invalid] of [
  ['missing header', `wrong,header\n${csvRow}`],
  ['malformed quoting', `${csvHeader}\n"unterminated`],
  ['impossible date', `${csvHeader}\n${csvRow.replace('2026-11-30', '2026-02-30')}`],
  ['invalid number', `${csvHeader}\n${csvRow.replace(',8,120,4', ',NaN,120,4')}`],
  ['too many hours', `${csvHeader}\n${csvRow.replace(',8,120,4', ',25,120,4')}`],
  ['fractional count', `${csvHeader}\n${csvRow.replace(',8,120,4', ',8,120,1.5')}`],
  ['duplicate date/email', `${csv}\n${csvRow}`],
  ['valid row then invalid row', `${csv}\n${csvRow.replace('worker@example.test', 'not an email')}`],
  ['over row limit', `${csvHeader}\n${Array.from({ length: 5001 }, (_, i) => csvRow.replace('worker', `worker${i}`)).join('\n')}`],
]) {
  test(`CSV invalid input never produces partial writes: ${label}`, async () => {
    const h = harness({ env: importEnv, fetch: () => new Response(invalid) });
    await expectError(await h.route('import').POST(request()), 502, 'INVALID_IMPORT_DATA');
    assert.equal(h.state.writes.length, 0);
    assert.equal(h.state.commits, 0);
  });
}

test('CSV import input is bounded to 2 MiB', async () => {
  const h = harness({ env: importEnv, fetch: () => new Response('x'.repeat(2 * 1024 * 1024 + 1)) });
  await expectError(await h.route('import').POST(request()), 502);
  assert.equal(h.state.writes.length, 0);
});

test('CSV import batches at 500 and reports real partial commit failures', async () => {
  const many = `${csvHeader}\n${Array.from({ length: 501 }, (_, i) => csvRow.replace('worker', `worker${i}`)).join('\n')}`;
  const h = harness({ env: importEnv, fetch: () => new Response(many), failCommit: 2 });
  const body = await expectError(await h.route('import').POST(request()), 503, 'IMPORT_FAILED');
  assert.match(body.message, /Earlier batches may have been saved/);
  assert.equal(h.state.writes.length, 500);
  assert.equal(h.state.commits, 2);
});

test('CSV database commit timeout is not presented as a confirmed import', async () => {
  const h = harness({ env: importEnv, fetch: () => new Response(csv), stallCommit: true, timerLimit: 5 });
  await expectError(await h.route('import').POST(request()), 504, 'IMPORT_TIMEOUT');
});

test('unexpected failures are sanitized and have no stack, raw details or tokens', async () => {
  const h = harness();
  await expectError(h.runtime().apiErrorResponse(new Error(SENTINEL)), 500, 'INTERNAL_ERROR');
});

test('credential-bearing helpers are server-only and routes do not use browser Firebase SDKs', () => {
  for (const file of ['api-guard', 'integration-runtime', 'integration-metabase', 'zoho-auth']) {
    assert.match(readFileSync(resolve(root, `src/app/lib/${file}.ts`), 'utf8'), /^import 'server-only';/);
  }
  for (const path of Object.values(routePaths)) {
    const source = readFileSync(resolve(root, path), 'utf8');
    assert.doesNotMatch(source, /init-firebase|firebase\/firestore|console\.(log|error|warn)/);
    assert.doesNotMatch(source, /(?:username|password|pass|clientSecret|refreshToken)\s*:\s*['"][^'"]+['"]/);
  }
});
