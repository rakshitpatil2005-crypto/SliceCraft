#!/usr/bin/env node
/**
 * Fails if a private demo password ships in the production bundle.
 *
 * Only the customer demo login is public. Kitchen, rider and admin passwords must
 * come from the environment at seed time, and the client must never contain them:
 * the one-tap staff logins live in src/lib/devStaffLogins.ts and are reached only
 * through `import('@/lib/devStaffLogins')` behind `import.meta.env.DEV`, so Vite
 * drops that chunk from a production build.
 *
 *   npm run build && node scripts/check-bundle-secrets.mjs
 *
 * Run by CI right after the build step.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const DIST = 'dist';
const DEMO_SOURCE = 'shared/demo.ts';
const PUBLIC_ROLE = 'customer';

const demoSource = readFileSync(DEMO_SOURCE, 'utf8');
const block = demoSource.match(/DEMO_PASSWORDS\s*=\s*\{([\s\S]*?)\}\s*as const/);
if (!block) {
  console.error(`check-bundle-secrets: could not parse DEMO_PASSWORDS from ${DEMO_SOURCE}`);
  process.exit(1);
}

const passwords = [...block[1].matchAll(/(\w+)\s*:\s*'([^']+)'/g)].map(([, role, value]) => ({ role, value }));
if (!passwords.length) {
  console.error('check-bundle-secrets: DEMO_PASSWORDS parsed as empty');
  process.exit(1);
}

const forbidden = passwords.filter((entry) => entry.role !== PUBLIC_ROLE);

const walk = (dir) =>
  readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

let files;
try {
  files = walk(DIST);
} catch {
  console.error(`check-bundle-secrets: ${DIST}/ is missing — run npm run build first.`);
  process.exit(1);
}

const leaks = [];
for (const file of files) {
  if (/\.(map|png|jpg|jpeg|svg|ico|woff2?)$/.test(file)) continue;
  const contents = readFileSync(file, 'utf8');
  for (const entry of forbidden) {
    if (contents.includes(entry.value)) leaks.push(`${file} contains the ${entry.role} demo password`);
  }
}

if (leaks.length) {
  console.error('check-bundle-secrets: private demo passwords leaked into the production bundle:');
  for (const leak of leaks) console.error(`  - ${leak}`);
  console.error('Staff demo logins must stay behind `import.meta.env.DEV` dynamic imports.');
  process.exit(1);
}

console.log(
  `check-bundle-secrets: OK — ${files.length} files scanned, no private demo passwords (${forbidden
    .map((entry) => entry.role)
    .join(', ')}). The public ${PUBLIC_ROLE} login is allowed to ship.`,
);
