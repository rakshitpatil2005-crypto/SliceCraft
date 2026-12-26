import type { ApiError } from '@shared/types';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Field-level messages from Zod, keyed by dot-path. */
  get fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    return (this.details as { path?: string; message?: string }[]).reduce<Record<string, string>>(
      (accumulator, detail) => {
        if (detail?.path && detail?.message) accumulator[detail.path] = detail.message;
        return accumulator;
      },
      {},
    );
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Friendly copy for the cases where the server cannot send a JSON envelope.
 *
 * These are the shapes a visitor used to see as `SyntaxError: Unexpected token '<'`:
 * a crashed serverless function (plain "A server error has occurred" page), a proxy
 * returning HTML, a booting instance answering 503, or no network at all.
 */
const FRIENDLY = {
  network: "We can't reach the SliceCraft kitchen right now. Check your connection and try again.",
  starting: 'The SliceCraft kitchen is starting up. Please try again in a moment.',
  server: 'Something went wrong on our side. Please try again in a moment.',
  unreadable: 'We got an unexpected reply from the server. Please refresh and try again.',
  missing: "We couldn't find that — please refresh the page.",
} as const;

const messageForStatus = (status: number): string => {
  if (status === 404) return FRIENDLY.missing;
  if (status === 502 || status === 503 || status === 504) return FRIENDLY.starting;
  if (status >= 500) return FRIENDLY.server;
  return 'Request failed. Please try again.';
};

const codeForStatus = (status: number): string => {
  if (status >= 500) return 'SERVER_ERROR';
  if (status === 404) return 'NOT_FOUND';
  return 'REQUEST_FAILED';
};

const isRecord = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Parses a body once; `undefined` means "not JSON" rather than throwing a SyntaxError. */
const parseBody = (text: string): unknown => {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path.startsWith('/api') ? path : `/api${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (caught) {
    // Let callers handle cancellations; anything else is a connectivity problem.
    if (caught instanceof Error && caught.name === 'AbortError') throw caught;
    throw new ApiClientError(0, 'NETWORK_ERROR', FRIENDLY.network);
  }

  const text = await response.text().catch(() => '');
  const payload = parseBody(text);

  if (!response.ok) {
    const error = isRecord(payload) && isRecord(payload.error) ? (payload.error as ApiError['error']) : null;
    throw new ApiClientError(
      response.status,
      error?.code ?? codeForStatus(response.status),
      error?.message ?? messageForStatus(response.status),
      error?.details,
    );
  }

  if (payload === undefined) {
    // A 200/201 whose body is not JSON (typically index.html from a bad rewrite).
    throw new ApiClientError(response.status || 500, 'UNREADABLE_RESPONSE', FRIENDLY.unreadable);
  }

  return payload as T;
}

export const errorMessage = (error: unknown, fallback = 'Something went wrong. Please try again.'): string =>
  error instanceof ApiClientError ? error.message : error instanceof Error ? error.message : fallback;

/** Turns a cart payload into a stable key so duplicate configurations merge. */
export function cartLineKey(parts: {
  menuItemId: string;
  sizeId?: string | null;
  crustId?: string | null;
  halfOfItemId?: string | null;
  toppingIds: string[];
  note?: string | null;
}): string {
  return [
    parts.menuItemId,
    parts.sizeId ?? 'std',
    parts.crustId ?? 'std',
    parts.halfOfItemId ?? 'single',
    [...parts.toppingIds].sort().join('-') || 'plain',
    parts.note?.trim() ? 'note' : '',
  ].join('|');
}
