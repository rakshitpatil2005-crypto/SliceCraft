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

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(path.startsWith('/api') ? path : `/api${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const error = (payload as ApiError | null)?.error;
    throw new ApiClientError(
      response.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? 'Request failed. Please try again.',
      error?.details,
    );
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
