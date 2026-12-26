import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vite.config';

/**
 * PostgreSQL integration suite.
 *
 *   npm run test:pg
 *
 * Uses PGlite behind a TCP socket by default; set TEST_DATABASE_URL to test a
 * real PostgreSQL/Neon branch instead (the suite truncates all tables).
 */
const config = mergeConfig(
  base,
  defineConfig({
    test: {
      globalSetup: ['tests/pgServer.ts'],
      fileParallelism: false,
      testTimeout: 120_000,
      hookTimeout: 120_000,
    },
  }),
);

// mergeConfig concatenates arrays, so pin the suite explicitly.
config.test!.include = ['tests/server/postgres.test.ts'];

export default config;
