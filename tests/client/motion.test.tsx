// @vitest-environment jsdom
/**
 * Regression guard for the confetti helper.
 *
 * canvas-confetti dereferences a 2D context inside requestAnimationFrame. In
 * environments without one (jsdom, SSR, hardened browsers) that used to throw
 * `Cannot read properties of null (reading 'clearRect')` from an animation
 * frame — an uncaught timer error that fails `vitest run` even when every
 * assertion passes. `burstConfetti` must therefore no-op instead.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const confettiSpy = vi.fn();

vi.mock('canvas-confetti', () => ({ default: (config: unknown) => confettiSpy(config) }));

const context2d = { clearRect: vi.fn(), fillRect: vi.fn() };

function stubCanvas(returned: unknown) {
  const getContext = vi.fn(() => returned);
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    writable: true,
    value: getContext,
  });
  return getContext;
}

beforeEach(() => {
  confettiSpy.mockClear();
  vi.resetModules();
  vi.useFakeTimers();
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('burstConfetti', () => {
  it('does nothing when the browser cannot give us a 2D context', async () => {
    stubCanvas(null);
    const { burstConfetti } = await import('@/components/motion');

    expect(() => burstConfetti({ rain: true })).not.toThrow();
    vi.advanceTimersByTime(2_000);
    expect(confettiSpy).not.toHaveBeenCalled();
  });

  it('still celebrates when a context is available', async () => {
    stubCanvas(context2d);
    const { burstConfetti } = await import('@/components/motion');

    burstConfetti();
    expect(confettiSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(300);
    expect(confettiSpy).toHaveBeenCalledTimes(3);
  });

  it('respects prefers-reduced-motion before touching the canvas', async () => {
    stubCanvas(context2d);
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: (query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }),
    });
    const { burstConfetti } = await import('@/components/motion');

    burstConfetti();
    expect(confettiSpy).not.toHaveBeenCalled();
  });
});
