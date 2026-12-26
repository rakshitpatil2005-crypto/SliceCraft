import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `server/env` reads NODE_ENV once, at import time, so each case re-imports the
 * store module with a fresh environment instead of mutating a live singleton.
 */
const loadStore = async () => {
  vi.resetModules();
  return import('../../server/store');
};

describe('bootstrapStore in production', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('DATA_STORE', '');
    vi.stubEnv('JWT_SECRET', 'test-secret-at-least-32-characters-long');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('refuses to serve an empty in-memory store', async () => {
    const { bootstrapStore } = await loadStore();
    await expect(bootstrapStore()).rejects.toThrow(/DATABASE_URL is not set/);
    await expect(bootstrapStore()).rejects.toThrow(/DATA_STORE=memory/);
  });

  it('still allows an explicitly requested in-memory demo store', async () => {
    vi.stubEnv('DATA_STORE', 'memory');
    const { bootstrapStore, resolveStoreKind } = await loadStore();
    expect(resolveStoreKind()).toBe('memory');
    await expect(bootstrapStore()).resolves.toMatchObject({ kind: 'memory' });
  });
});

describe('bootstrapStore in development', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('falls back to the in-memory store instead of failing', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('DATA_STORE', '');
    const { bootstrapStore } = await loadStore();
    await expect(bootstrapStore()).resolves.toMatchObject({ kind: 'memory' });
  });

  it('seeds the demo catalogue, because a local store starts empty', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('DATA_STORE', '');
    // tests/setup.ts disables seeding for speed; this case opts back in.
    vi.stubEnv('SEED_ON_START', 'true');
    const { bootstrapStore } = await loadStore();
    const store = await bootstrapStore();
    expect((await store.listMenuItems()).length).toBeGreaterThan(0);
  });
});
