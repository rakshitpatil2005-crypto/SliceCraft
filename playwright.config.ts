import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end suite. Runs the real API (in-memory store, auto-seeded) and the
 * Vite dev server, so no database is needed:
 *
 *   npm run test:e2e
 *
 * Playwright will reuse a server that is already listening unless CI is set.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [['list'], ['json', { outputFile: 'test-results/results.json' }], ['html', { open: 'never' }]]
    : [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    video: 'off',
    screenshot: 'only-on-failure',
    reducedMotion: 'reduce',
  },
  projects: [
    // Signs every demo role in once and writes e2e/.auth/<role>.json (gitignored).
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'desktop-chrome',
      testIgnore: /auth\.setup\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } },
    },
    {
      name: 'mobile-chrome',
      testIgnore: /auth\.setup\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://127.0.0.1:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
          DATA_STORE: 'memory',
          SEED_ON_START: 'true',
          JWT_SECRET: 'e2e-secret-slicecraft-please-rotate',
          NODE_ENV: 'development',
        },
      },
});
