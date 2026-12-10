import 'server-only';

import { NextResponse } from 'next/server';

export const INTEGRATION_TIMEOUT_MS = 10_000;
export const MAX_PROVIDER_BYTES = 2 * 1024 * 1024;

/** Only deliberately public messages belong in this error. Never wrap provider errors in it. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function apiJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export function apiErrorResponse(error: unknown) {
  const safe = error instanceof ApiError
    ? error
    : new ApiError(500, 'INTERNAL_ERROR', 'The request could not be completed.');
  return apiJson({ success: false, error: safe.message, message: safe.message, code: safe.code }, safe.status);
}

export function requireIntegration(name: string, flag: string, variables: string[] = []) {
  if (process.env[flag] !== 'true') {
    throw new ApiError(503, 'INTEGRATION_DISABLED',
      `${name} integration is disabled. Set ${flag}=true and configure your own server environment; see docs/INTEGRATIONS.md.`);
  }
  const missing = variables.filter(key => !process.env[key]?.trim());
  if (missing.length) {
    throw new ApiError(503, 'INTEGRATION_NOT_CONFIGURED',
      `${name} integration is not configured. Missing server environment: ${missing.join(', ')}. See docs/INTEGRATIONS.md.`);
  }
}

export function configurationError() {
  return new ApiError(503, 'INTEGRATION_NOT_CONFIGURED',
    'Integration server configuration is invalid. Check docs/INTEGRATIONS.md.');
}

/** These are operator-controlled URLs, never URLs supplied by an API caller. */
export function configuredHttpsUrl(variable: string, originOnly = false): URL {
  try {
    const url = new URL(process.env[variable] || '');
    if (url.protocol !== 'https:' || url.username || url.password || url.hash ||
        (originOnly && (url.pathname !== '/' || url.search))) {
      throw configurationError();
    }
    return url;
  } catch {
    throw configurationError();
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isEmail(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 254 || value !== value.trim()) return false;
  const local = value.split('@')[0];
  return local.length <= 64 && !local.startsWith('.') && !local.endsWith('.') && !local.includes('..') &&
    /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(value);
}

export function inputEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : value;
  if (!isEmail(email)) {
    throw new ApiError(400, 'INVALID_INPUT', 'A single valid email address is required.');
  }
  return email;
}

export function inputString(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new ApiError(400, 'INVALID_INPUT', `${field} must be a nonempty string of at most ${maxLength} characters.`);
  }
  return value.trim();
}

export async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, error: ApiError): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(error), timeoutMs); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function boundedText(
  source: Pick<Request, 'body' | 'headers'>,
  maxBytes: number,
  tooLarge: ApiError,
  signal: AbortSignal,
): Promise<string> {
  if (signal.aborted) throw new Error('Aborted');
  if (Number(source.headers.get('content-length')) > maxBytes) {
    void source.body?.cancel().catch(() => undefined);
    throw tooLarge;
  }
  if (!source.body) return '';
  const reader = source.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener('abort', cancel, { once: true });
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (signal.aborted) throw new Error('Aborted');
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        void reader.cancel().catch(() => undefined);
        throw tooLarge;
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  if (!/^application\/json(?:\s*;|\s*$)/i.test(request.headers.get('content-type') || '')) {
    throw new ApiError(415, 'INVALID_CONTENT_TYPE', 'Use Content-Type: application/json.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), INTEGRATION_TIMEOUT_MS);
  try {
    const text = await boundedText(
      request, 16 * 1024, new ApiError(413, 'BODY_TOO_LARGE', 'JSON body exceeds 16 KiB.'), controller.signal,
    );
    const data: unknown = JSON.parse(text);
    if (!isRecord(data)) throw new Error('Not an object');
    return data;
  } catch (error) {
    if (controller.signal.aborted) throw new ApiError(408, 'REQUEST_TIMEOUT', 'Request body timed out.');
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'INVALID_JSON', 'A valid JSON object is required.');
  } finally {
    clearTimeout(timer);
  }
}

export function providerError() {
  return new ApiError(502, 'PROVIDER_ERROR',
    'The integration provider did not return a valid successful response. Check your provider configuration.');
}

/** The deadline covers headers AND body. No redirects, implicit retries or Next data caching. */
export async function fetchProviderText(
  url: URL | string,
  init: RequestInit = {},
  maxBytes = MAX_PROVIDER_BYTES,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), INTEGRATION_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...init, redirect: 'error', cache: 'no-store', signal: controller.signal,
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      throw providerError();
    }
    return await boundedText(response, maxBytes, providerError(), controller.signal);
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError(504, 'PROVIDER_TIMEOUT',
        'Integration request timed out. Confirm provider state before retrying a write.');
    }
    if (error instanceof ApiError) throw error;
    // Do not log or echo URLs, headers, raw response bodies, tokens, or exception messages.
    throw providerError();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchProviderJson(url: URL | string, init: RequestInit = {}, maxBytes = MAX_PROVIDER_BYTES): Promise<unknown> {
  const text = await fetchProviderText(url, init, maxBytes);
  try {
    return JSON.parse(text);
  } catch {
    throw providerError();
  }
}
