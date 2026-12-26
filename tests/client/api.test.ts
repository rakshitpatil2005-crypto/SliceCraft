// @vitest-environment jsdom
/**
 * The client must never surface a raw `SyntaxError: Unexpected token '<'` when the
 * API cannot answer with JSON — that is what a crashed Vercel function looked like
 * before server/vercel.ts answered 503 itself.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiClientError, errorMessage } from '@/lib/api';

interface FakeResponse {
  status?: number;
  text?: string;
}

const mockFetch = (response: FakeResponse | (() => Promise<never>)) => {
  const spy = vi.spyOn(globalThis, 'fetch');
  if (typeof response === 'function') {
    spy.mockImplementation(response as unknown as typeof fetch);
    return spy;
  }
  const { status = 200, text = '' } = response;
  spy.mockImplementation(async () =>
    ({
      ok: status < 400,
      status,
      text: async () => text,
      headers: new Headers(),
    }) as unknown as Response,
  );
  return spy;
};

afterEach(() => {
  vi.restoreAllMocks();
});

const catchError = async (promise: Promise<unknown>): Promise<ApiClientError> => {
  try {
    await promise;
  } catch (error) {
    return error as ApiClientError;
  }
  throw new Error('expected the request to fail');
};

describe('api() error handling', () => {
  it('turns a plain-text 500 into a friendly message instead of a JSON parse error', async () => {
    mockFetch({ status: 500, text: '<html><body>A server error has occurred</body></html>' });

    const error = await catchError(api('/menu'));

    expect(error).toBeInstanceOf(ApiClientError);
    expect(error.code).toBe('SERVER_ERROR');
    expect(error.message).toMatch(/something went wrong on our side/i);
    expect(error.message).not.toMatch(/Unexpected token/i);
    expect(errorMessage(error)).toBe(error.message);
  });

  it('explains a booting/unavailable instance (502/503/504)', async () => {
    mockFetch({ status: 503, text: 'Service Unavailable' });

    const error = await catchError(api('/auth/me'));

    expect(error.code).toBe('SERVER_ERROR');
    expect(error.message).toMatch(/starting up/i);
  });

  it('reports an HTML body served with a 200 as an unreadable response', async () => {
    // e.g. a rewrite that sends index.html to /api/menu
    mockFetch({ status: 200, text: '<!doctype html><html></html>' });

    const error = await catchError(api('/menu'));

    expect(error.code).toBe('UNREADABLE_RESPONSE');
    expect(error.message).toMatch(/unexpected reply/i);
  });

  it('turns a network failure into a friendly message', async () => {
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    const error = await catchError(api('/menu'));

    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.message).toMatch(/check your connection/i);
  });

  it('keeps the server message and field errors from a JSON envelope', async () => {
    mockFetch({
      status: 422,
      text: JSON.stringify({
        error: { code: 'VALIDATION_ERROR', message: 'Pincode is invalid', details: [{ path: 'pincode', message: 'bad' }] },
      }),
    });

    const error = await catchError(api('/addresses', { method: 'POST', body: {} }));

    expect(error.status).toBe(422);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Pincode is invalid');
    expect(error.fieldErrors).toEqual({ pincode: 'bad' });
  });

  it('still resolves successful JSON and empty bodies', async () => {
    mockFetch({ status: 200, text: JSON.stringify({ items: [1, 2] }) });
    await expect(api('/menu')).resolves.toEqual({ items: [1, 2] });

    mockFetch({ status: 204, text: '' });
    await expect(api('/auth/logout', { method: 'POST' })).resolves.toBeNull();
  });

  it('never swallows an explicit abort', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    mockFetch(() => Promise.reject(abort));

    await expect(api('/menu')).rejects.toThrow(/aborted/);
  });
});
