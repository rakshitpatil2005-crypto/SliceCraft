#!/usr/bin/env node
/**
 * Builds the client in **production mode**, whatever `NODE_ENV` the caller has.
 *
 * Vite reads the ambient `NODE_ENV`, so a CI job that exports `NODE_ENV=test` for
 * its test steps would otherwise produce a bundle with `import.meta.env.DEV === true`
 * — which keeps development-only code (the one-tap staff demo logins) in `dist/`.
 * Pinning it here means `npm run build` produces the same artifact locally, in CI
 * and on Vercel.
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
// vite's package.json exports do not expose ./bin/vite.js, but they do expose the
// package itself, so resolve from its directory.
let viteBin;
try {
  viteBin = path.join(path.dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
} catch {
  console.error(
    [
      'build-client: Vite is not installed.',
      'Fix: run `npm install --include=dev` (the same install command Vercel uses, see vercel.json).',
    ].join('\n'),
  );
  process.exit(1);
}

const result = spawnSync(process.execPath, [viteBin, 'build', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'production' },
});

if (result.error) {
  console.error('build-client: failed to start Vite', result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
