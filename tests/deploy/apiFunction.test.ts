import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Reproduces the Vercel deployment locally, so the "@vercel/node emitted an ES
 * module" outage cannot ship again:
 *
 *  1. build the API exactly the way the deploy does (`npm run build:api`),
 *  2. load `api/index.js` with **plain Node** (require, no tsx, no Vercel CLI),
 *  3. serve it over HTTP and exercise health, menu, reviews, session, signup,
 *     sign-in, address and ordering.
 *
 * The original failure was:
 *   Warning: Failed to load the ES module: /var/task/api/index.js
 *   Node.js process exited with exit status: 1
 * so the CommonJS assertions below are the point of the exercise, not a formality.
 */

const repoFile = (path: string) => readFileSync(path, 'utf8');

const runNode = (args: string[], env: NodeJS.ProcessEnv = {}) =>
  execFileSync(process.execPath, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...env },
    timeout: 120_000,
  });

describe('the Vercel serverless function', () => {
  it('keeps a committed CommonJS function at api/index.js that matches the source', () => {
    expect(existsSync('api/index.js'), 'api/index.js must be committed — Vercel looks for it in the repo').toBe(true);
    // Rebuild in memory and compare: a stale artifact would deploy old code.
    const output = runNode(['scripts/build-api.mjs', '--check']);
    expect(output).toMatch(/matches the current source/);
    expect(statSync('api/index.js').size).toBeGreaterThan(10_000);

    const bundle = repoFile('api/index.js');
    // No ESM syntax may survive: that is exactly what Node refused to load.
    expect(bundle).not.toMatch(/^\s*export\s+default/m);
    expect(bundle).not.toMatch(/^\s*import\s+[\w{*]/m);
    expect(bundle).toMatch(/"use strict"/);
    expect(bundle).toMatch(/require\(/);
  });

  it('declares CommonJS in package.json and points Vercel at the built file', () => {
    const pkg = JSON.parse(repoFile('package.json')) as { type?: string; scripts: Record<string, string> };
    expect(pkg.type).toBe('commonjs');
    expect(pkg.scripts['build:api']).toContain('build-api.mjs');
    expect(pkg.scripts['check:api']).toContain('--check');
    // `npm run build` must emit the function too, otherwise Vercel deploys a repo
    // without api/index.js.
    expect(pkg.scripts.build).toContain('build-api.mjs');

    const vercel = JSON.parse(repoFile('vercel.json')) as {
      functions: Record<string, unknown>;
      rewrites: { source: string; destination: string }[];
      installCommand?: string;
    };
    expect(Object.keys(vercel.functions)).toContain('api/index.js');
    expect(Object.keys(vercel.functions)).not.toContain('api/index.ts');
    expect(vercel.rewrites.some((rule) => rule.destination === '/api/index.js')).toBe(true);
    // A production-only install skips devDependencies and used to break `tsc`.
    expect(vercel.installCommand).toContain('--include=dev');
  });

  it('loads the built file with plain Node as a callable handler', () => {
    const probe = runNode([
      '-e',
      [
        "const handler = require('./api/index.js');",
        "const callable = typeof handler === 'function' ? handler : handler.default;",
        "if (typeof callable !== 'function') { console.error('not callable'); process.exit(1); }",
        'process.stdout.write(`callable:${typeof callable},arity:${callable.length}`);',
      ].join('\n'),
    ]);
    expect(probe).toMatch(/callable:function/);
  });

  it('serves a visitor journey through that file: health → menu → signup → sign in → order', () => {
    const output = runNode(['scripts/smoke-api.mjs'], {
      DATA_STORE: 'memory',
      SEED_ON_START: 'true',
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      JWT_SECRET: 'deploy-test-secret-0123456789abcdef',
    });

    for (const label of [
      'GET /api/health',
      'GET /api/menu',
      'GET /api/reviews',
      'POST /api/auth/register',
      'POST /api/auth/login',
      'POST /api/addresses',
      'POST /api/orders',
    ]) {
      expect(output).toContain(`✓ ${label}`);
    }
    expect(output).toMatch(/smoke-api: OK/);
  }, 120_000);
});
