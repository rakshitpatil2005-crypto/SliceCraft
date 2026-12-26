import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Guards the CI contract that is easy to break by accident:
 *
 *  * the Playwright step is allowed to fail (`continue-on-error: true`) only so the
 *    reporting steps run — a later step must re-fail the job when the suite is red;
 *  * the production bundle is scanned for private demo passwords before the job
 *    reports success.
 *
 * GitHub's own run history confirms the gate works end to end: run 51930323844 had
 * a green `verify` job and a red `Playwright end-to-end` job with the annotation
 * "Process completed with exit code 1" from the `Fail if the suite failed` step —
 * i.e. the failing spec did fail the workflow despite `continue-on-error`.
 */

const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');

const readPackage = () =>
  JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

/** Minimal step parser: steps are the `      - ...` items of a job. */
function steps(yaml: string): string[] {
  const blocks: string[] = [];
  let current: string[] | null = null;
  for (const line of yaml.split('\n')) {
    if (/^ {6}- /.test(line)) {
      if (current) blocks.push(current.join('\n'));
      current = [line];
      continue;
    }
    if (!current) continue;
    if (/^ {0,5}\S/.test(line)) {
      blocks.push(current.join('\n'));
      current = null;
      continue;
    }
    current.push(line);
  }
  if (current) blocks.push(current.join('\n'));
  return blocks;
}

const allSteps = steps(workflow);
const indexOfStep = (needle: string) => allSteps.findIndex((block) => block.includes(needle));

describe('Playwright failures cannot be masked', () => {
  it('runs the suite with continue-on-error so the reporting steps stay reachable', () => {
    const e2e = allSteps.find((block) => block.includes('id: e2e'));
    expect(e2e, 'a step with `id: e2e` must exist').toBeDefined();
    expect(e2e).toMatch(/continue-on-error:\s*true/);
  });

  it('has a later step that fails the job when the suite did not pass', () => {
    const e2eIndex = indexOfStep('id: e2e');
    const gateIndex = indexOfStep('steps.e2e.outcome != ');
    expect(e2eIndex).toBeGreaterThanOrEqual(0);
    expect(gateIndex, 'the gate step must exist').toBeGreaterThan(-1);
    expect(gateIndex, 'the gate must run after the e2e step').toBeGreaterThan(e2eIndex);

    const gate = allSteps[gateIndex];
    expect(gate).toMatch(/steps\.e2e\.outcome != 'success'/);
    expect(gate).toMatch(/exit 1/);
  });

  it('always annotates failures and uploads the report, even when the step failed', () => {
    const annotate = allSteps.find((block) => block.includes('scripts/e2e-annotate.mjs'));
    expect(annotate).toBeDefined();
    expect(annotate).toMatch(/if:\s*always\(\)/);
    const upload = allSteps.find((block) => block.includes('actions/upload-artifact'));
    expect(upload).toBeDefined();
    expect(upload).toMatch(/if:\s*always\(\)/);
  });
});

describe('private credentials never reach the bundle', () => {
  it('scans dist for private demo passwords after the production build', () => {
    const buildIndex = indexOfStep('npm run build');
    const checkIndex = indexOfStep('npm run check:bundle');
    expect(buildIndex).toBeGreaterThanOrEqual(0);
    expect(checkIndex, 'the bundle scan must run in CI').toBeGreaterThan(buildIndex);
    expect(allSteps[checkIndex]).toMatch(/run:\s*npm run check:bundle/);
  });

  it('keeps the scan wired to the scanner script', () => {
    const pkg = readPackage();
    expect(pkg.scripts['check:bundle']).toBe('node scripts/check-bundle-secrets.mjs');
  });

  it('fails CI when the committed Vercel function is stale', () => {
    const buildIndex = indexOfStep('npm run build');
    const checkIndex = indexOfStep('npm run check:api');
    expect(checkIndex, 'the api artifact check must run in CI').toBeGreaterThan(buildIndex);
    expect(readPackage().scripts['check:api']).toBe('node scripts/build-api.mjs --check');
  });

  it('pins the client build to production mode', () => {
    // CI exports NODE_ENV=test for the test steps. Vite inherits it, and with
    // DEV=true the dev-only staff logins stay in dist/ — the scanner above caught
    // exactly that on the first CI run of this change. The build wrapper pins it.
    const pkg = readPackage();
    expect(pkg.scripts.build).toContain('scripts/build-client.mjs');
    expect(readFileSync('scripts/build-client.mjs', 'utf8')).toMatch(/NODE_ENV:\s*'production'/);
  });
});
