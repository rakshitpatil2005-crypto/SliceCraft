#!/usr/bin/env node
/**
 * Bundles the Vercel serverless entrypoint into `api/index.js` as CommonJS.
 *
 * Why this exists: when Vercel compiles `api/*.ts` itself it preserves the ES module
 * syntax of the source (this repo's tsconfig uses `"module": "ESNext"`), while the
 * package is CommonJS, so Node refuses to start the function:
 *
 *   Warning: Failed to load the ES module: /var/task/api/index.js.
 *   Make sure to set "type": "module" in package.json or use .mjs
 *
 * Switching the whole repo to ESM would then demand extensions on every relative
 * import (and would ripple through Vite, Vitest, Playwright and the scripts), so we
 * ship one prebuilt CommonJS file instead: our own modules are bundled, `node_modules`
 * imports stay `require()` calls, and Vercel only ever runs plain CJS.
 *
 * `api/index.js` is **committed** — Vercel has to find the function file in the
 * repository, and a build artifact that only exists after a build is not good enough.
 * The output is deterministic, so:
 *
 *   npm run build:api            regenerate it (part of `npm run build`)
 *   npm run build:api -- --check fail if the committed file is stale (CI)
 */
import { readFileSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';

let build;
try {
  ({ build } = await import('esbuild'));
} catch {
  console.error(
    [
      'build-api: esbuild is not installed.',
      'Fix: run `npm install --include=dev` (the same install command Vercel uses, see vercel.json).',
    ].join('\n'),
  );
  process.exit(1);
}

const OUT = 'api/index.js';
const TMP = 'api/.index.build.js';
const check = process.argv.includes('--check');

rmSync(TMP, { force: true });

const result = await build({
  entryPoints: ['server/vercel.ts'],
  outfile: TMP,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  // node_modules are installed next to the function on Vercel; bundling them
  // would only bloat the artifact and duplicate native/binary assets.
  packages: 'external',
  sourcemap: false,
  legalComments: 'none',
  logLevel: 'warning',
  metafile: true,
  banner: {
    js: [
      '/**',
      ' * GENERATED FILE — do not edit by hand.',
      ' *',
      ' * `npm run build:api` bundles server/vercel.ts into this CommonJS file, which is',
      ' * the function Vercel runs (see vercel.json → functions / rewrites). It is',
      ' * committed so the function file exists in the repository itself.',
      ' * Source of truth: server/vercel.ts',
      ' */',
    ].join('\n'),
  },
  // esbuild marks the entry's default export as `exports.default`; Vercel accepts
  // either shape, but exporting the handler itself keeps `require(api)(req, res)`
  // working for the smoke test and for `vercel dev`.
  footer: {
    js: 'const __handler = module.exports.default ?? module.exports; module.exports = __handler; module.exports.default = __handler;',
  },
});

const bytes = Object.values(result.metafile.outputs).reduce((total, output) => total + output.bytes, 0);
const fresh = readFileSync(TMP, 'utf8');

if (check) {
  let committed = '';
  try {
    committed = readFileSync(OUT, 'utf8');
  } catch {
    rmSync(TMP, { force: true });
    console.error(`build-api --check: ${OUT} is missing. Run npm run build:api and commit it.`);
    process.exit(1);
  }
  rmSync(TMP, { force: true });
  if (fresh !== committed) {
    console.error(`build-api --check: ${OUT} is stale. Run npm run build:api and commit the result.`);
    process.exit(1);
  }
  console.log(`build-api --check: ${OUT} matches the current source`);
  process.exit(0);
}

renameSync(TMP, OUT);
console.log(`build-api: wrote ${path.resolve(OUT)} (${(bytes / 1024).toFixed(1)} KiB, CommonJS)`);
