import { createHash } from 'node:crypto';

export type RecordValue = Record<string, unknown>;
export type Clock = () => number;

export interface RunSummary {
  scanned: number;
  published: number;
  deduplicated: number;
  recovered: number;
  skipped: number;
  invalid: number;
  failed: number;
}

export function emptySummary(): RunSummary {
  return { scanned: 0, published: 0, deduplicated: 0, recovered: 0, skipped: 0, invalid: 0, failed: 0 };
}

export function isRecord(value: unknown): value is RecordValue {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isMillis(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

// Accept the legacy composer's zoned ISO strings, not locale dates, numeric
// strings, missing time zones, or dates that Date.parse silently rolls over.
export function parseScheduledIso(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, zone] = match;
  const [year, month, day, hour, minute, second] = [yearText, monthText, dayText, hourText, minuteText, secondText].map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || hour > 23 || minute > 59 || second > 59) return null;
  if (zone !== 'Z' && (Number(zone.slice(1, 3)) > 23 || Number(zone.slice(4)) > 59)) return null;
  const millis = Date.parse(value);
  return Number.isFinite(millis) ? millis : null;
}

export function isRtdbKey(value: string): boolean {
  return value.length > 0 && Buffer.byteLength(value, 'utf8') <= 768 && !/[.#$\[\]/\u0000-\u001f\u007f]/.test(value);
}

// Deterministic regardless of object property insertion order. RTDB values are
// JSON; no application payload is decoded or decrypted by the scheduler.
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export function digest(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value)).digest('hex');
}

export function valueAt(root: unknown, path: string): unknown {
  let value = root;
  for (const key of path.split('/').filter(Boolean)) {
    if (!isRecord(value) || !Object.prototype.hasOwnProperty.call(value, key)) return null;
    value = value[key];
  }
  return value;
}

// Copy-on-write multi-location patch. This is applied INSIDE the RTDB root
// transaction, not via an unconditional update() after a separate lease read.
// The server's compare-and-swap therefore fences expired owners and concurrent
// edits while committing the post, durable receipt and source removal together.
export function applyMultiLocationUpdate(root: RecordValue, updates: RecordValue): RecordValue {
  function replace(node: unknown, keys: string[], value: unknown): RecordValue | null {
    const [key, ...rest] = keys;
    const previous = isRecord(node) ? node : {};
    const child = rest.length ? replace(valueAt(previous, key), rest, value) : value;
    const next = { ...previous, [key]: child };
    if (child === null) delete next[key];
    return Object.keys(next).length ? next : null;
  }
  let result = root;
  for (const [path, value] of Object.entries(updates)) {
    const keys = path.split('/');
    if (!keys.every(isRtdbKey)) throw new Error('Invalid scheduling update path');
    result = replace(result, keys, value) ?? {};
  }
  return result;
}
