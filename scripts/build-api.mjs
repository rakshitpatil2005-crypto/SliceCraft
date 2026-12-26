#!/usr/bin/env node
/**
 * Bundles the Vercel serverless entrypoint into `api/index.js` as CommonJS.
 *
 * Why this exists: `@vercel/node` compiles `api/*.ts` itself, but the emitted file
 * is an ES module while this package is CommonJS, so Node refuses to start it:
 *
 *   Warning: Failed to load the ES module: /var/task/api/index.js.
 *   Make sure to set "type": "module" in package.json or use .mjs
 *
 * Rather than flipping the whole repo to ESM (which would ripple through Vite,
 * Vitest, Playwright, tailwind and the scripts), we ship a single CommonJS file:
 * our own modules are bundled, `node_modules` imports stay `require()` calls, and
 * Vercel only ever sees plain CJS at `api/index.js`.
 *
 *   npm run build:api
 *
 * Runs as part of `npm run build`, and by tests/deploy/apiFunction.test.ts, which
 * loads the artifact with plain Node and serves real requests through it.
 */
import { rmSync } from 'node:fs';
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

rmSync(OUT, { force: true });

const result = await build({
  entryPoints: ['server/vercel.ts'],
  outfile: OUT,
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
  // esbuild marks the entry's default export as `exports.default`; Vercel accepts
  // either shape, but exporting the handler itself keeps `require(api)(req,res)`
  // working for the smoke test below and for `vercel dev`.
  footer: {
    js: 'const __handler = module.exports.default ?? module.exports; module.exports = __handler; module.exports.default = __handler;',
  },
});

const bytes = Object.values(result.metafile.outputs).reduce((total, output) => total + output.bytes, 0);
console.log(`build-api: wrote ${path.resolve(OUT)} (${(bytes / 1024).toFixed(1)} KiB, CommonJS)`);
