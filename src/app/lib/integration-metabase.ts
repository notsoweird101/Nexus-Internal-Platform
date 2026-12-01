import 'server-only';

import { createHash } from 'node:crypto';
import {
  ApiError, configurationError, configuredHttpsUrl, fetchProviderJson, isEmail,
  isRecord, providerError, requireIntegration,
} from './integration-runtime';

export function metabaseConfiguration() {
  requireIntegration('Metabase', 'METABASE_ENABLED', [
    'METABASE_URL', 'METABASE_USERNAME', 'METABASE_PASSWORD', 'METABASE_ALLOWED_QUESTION_IDS',
  ]);
  const ids = process.env.METABASE_ALLOWED_QUESTION_IDS!.split(',').map(id => id.trim());
  if (!ids.length || ids.length > 100 || ids.some(id => !/^[1-9]\d{0,9}$/.test(id))) {
    throw configurationError();
  }
  return {
    url: configuredHttpsUrl('METABASE_URL', true),
    username: process.env.METABASE_USERNAME!,
    password: process.env.METABASE_PASSWORD!,
    questionIds: new Set(ids),
  };
}

type MetabaseConfiguration = ReturnType<typeof metabaseConfiguration>;

async function authenticate(config: MetabaseConfiguration): Promise<string> {
  const data = await fetchProviderJson(new URL('/api/session', config.url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: config.username, password: config.password }),
  }, 64 * 1024);
  if (!isRecord(data) || typeof data.id !== 'string' || !/^[\x21-\x7e]{1,4096}$/.test(data.id)) {
    throw providerError();
  }
  return data.id;
}

export async function testMetabaseConnection(config: MetabaseConfiguration) {
  await authenticate(config);
  // No token or configuration is returned to the caller, even for diagnostics.
}

export async function fetchMetabaseQuestion(config: MetabaseConfiguration, questionId: unknown) {
  if ((typeof questionId !== 'string' && typeof questionId !== 'number') ||
      !/^[1-9]\d{0,9}$/.test(String(questionId))) {
    throw new ApiError(400, 'INVALID_INPUT', 'Question ID must be a positive integer of at most 10 digits.');
  }
  const id = String(questionId);
  if (!config.questionIds.has(id)) {
    throw new ApiError(403, 'QUESTION_NOT_ALLOWED', 'This question is not enabled for this integration.');
  }
  const sessionToken = await authenticate(config);
  const payload = await fetchProviderJson(new URL(`/api/card/${id}/query`, config.url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Metabase-Session': sessionToken },
    body: JSON.stringify({}),
  });
  if (!isRecord(payload) || !isRecord(payload.data) ||
      (payload.status !== undefined && payload.status !== 'completed')) throw providerError();
  const { rows, cols } = payload.data;
  if (!Array.isArray(rows) || rows.length > 10_000 || !Array.isArray(cols) || cols.length > 200) throw providerError();
  const safeColumns = cols.map(col => {
    if (!isRecord(col) || typeof col.name !== 'string' || col.name.length > 256 ||
        (col.display_name !== undefined && (typeof col.display_name !== 'string' || col.display_name.length > 256))) {
      throw providerError();
    }
    return { name: col.name, display_name: col.display_name ?? col.name };
  });
  if (rows.some(row => !Array.isArray(row) || row.length !== cols.length || row.some(value =>
    !(value === null || typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value)) ||
      (typeof value === 'string' && value.length <= 8192))))) throw providerError();
  // Preserve the data.rows/data.cols contract, not arbitrary provider metadata or session fields.
  return { data: { rows, cols: safeColumns } };
}

const WORK_SESSION_COLUMNS = [
  'email_address', 'work_date', 'first_recording_time_ist', 'last_recording_time_ist',
  'working_hours', 'total_recording_mins', 'total_recordings',
] as const;

function invalidCsv() {
  return new ApiError(502, 'INVALID_IMPORT_DATA',
    'The CSV must contain valid work-session columns and at most 5000 rows. See docs/INTEGRATIONS.md.');
}

/** Small bounded RFC-4180 parser: commas/newlines in quotes and escaped quotes are not split. */
function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  const finishField = () => {
    row.push(field);
    if (row.length > 100) throw invalidCsv();
    field = '';
    closed = false;
  };
  const finishRow = () => {
    finishField();
    if (row.some(value => value.trim())) rows.push(row);
    if (rows.length > 5001) throw invalidCsv();
    row = [];
  };
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else field += char;
    } else if (char === ',') finishField();
    else if (char === '\r' || char === '\n') {
      finishRow();
      if (char === '\r' && input[i + 1] === '\n') i++;
    } else if (char === '"' && !field && !closed) quoted = true;
    else {
      if (closed || char === '"') throw invalidCsv();
      field += char;
    }
    if (field.length > 1024) throw invalidCsv();
  }
  if (quoted) throw invalidCsv();
  if (field || row.length || closed) finishRow();
  return rows;
}

function csvNumber(value: string, maximum: number, integer = false) {
  if (!/^\d+(?:\.\d+)?$/.test(value)) throw invalidCsv();
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > maximum || (integer && !Number.isSafeInteger(number))) {
    throw invalidCsv();
  }
  return number;
}

export function parseWorkSessionsCsv(text: string) {
  const rows = csvRows(text);
  const header = rows.shift()?.map(value => value.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  if (!header || new Set(header).size !== header.length || WORK_SESSION_COLUMNS.some(key => !header.includes(key))) {
    throw invalidCsv();
  }
  const seen = new Set<string>();
  return rows.map(row => {
    if (row.length !== header.length) throw invalidCsv();
    const values = Object.fromEntries(WORK_SESSION_COLUMNS.map(key => [key, row[header.indexOf(key)].trim()]));
    const email = values.email_address.toLowerCase();
    const date = values.work_date;
    const time = Date.parse(`${date}T00:00:00.000Z`);
    if (!isEmail(email) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(time) ||
        new Date(time).toISOString().slice(0, 10) !== date ||
        [values.first_recording_time_ist, values.last_recording_time_ist].some(value =>
          value.length > 100 || /[\u0000-\u001f\u007f]/.test(value))) throw invalidCsv();
    // Stable and collision-resistant, unlike replacing @ and . with underscores.
    const id = `${date}_${createHash('sha256').update(email).digest('hex')}`;
    if (seen.has(id)) throw invalidCsv();
    seen.add(id);
    return {
      id,
      data: {
        email_address: email,
        work_date: date,
        first_recording_time_ist: values.first_recording_time_ist,
        last_recording_time_ist: values.last_recording_time_ist,
        working_hours: csvNumber(values.working_hours, 24),
        total_recording_mins: csvNumber(values.total_recording_mins, 1440),
        total_recordings: csvNumber(values.total_recordings, Number.MAX_SAFE_INTEGER, true),
        date_index: date,
      },
    };
  });
}
