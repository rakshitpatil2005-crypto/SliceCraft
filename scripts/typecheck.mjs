#!/usr/bin/env node
/**
 * Runs `tsc --noEmit` through the locally installed TypeScript.
 *
 * `npm run build` used to call `tsc` from `PATH`. On a host that installs with
 * `NODE_ENV=production` (which makes npm skip devDependencies) that produced
 * "tsc: command not found" and a failed deploy. Two things prevent that now:
 *
 *  * `typescript` is a regular dependency, not a devDependency, so a
 *    production-only install still has it;
 *  * this wrapper resolves the compiler from `node_modules` and, if it really is
 *    missing, prints what to do instead of a bare shell error.
 *
 *   npm run typecheck
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);

let tscBin;
try {
  tscBin = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc');
} catch {
  console.error(
    [
      'typecheck: TypeScript is not installed.',
      'It is a production dependency, so this usually means node_modules is incomplete.',
      'Fix: run `npm install --include=dev` (the same install command Vercel uses, see vercel.json).',
    ].join('\n'),
  );
  process.exit(1);
}

const result = spawnSync(process.execPath, [tscBin, '--noEmit', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: process.env,
});

if (result.error) {
  console.error('typecheck: failed to start TypeScript', result.error);
  process.exit(1);
}
process.exit(result.status ?? 1);
