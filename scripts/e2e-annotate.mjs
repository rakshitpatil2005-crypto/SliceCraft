/**
 * Turns the Playwright JSON report into GitHub Actions annotations.
 *
 *   node scripts/e2e-annotate.mjs [test-results/results.json]
 *
 * Playwright's output lives in the job log, which is easy to miss and hard to
 * skim. Re-emitting every failure as an `::error::` annotation puts the spec
 * name, message and location straight into the pull request's Checks tab.
 */
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'test-results/results.json';

const oneLine = (value, limit = 900) =>
  String(value ?? '')
    .replace(/\u001b\[[0-9;]*m/g, '')
    .replace(/\r?\n/g, ' | ')
    .replace(/%/g, '%25')
    .replace(/\r/g, '%0D')
    .slice(0, limit);

let report;
try {
  report = JSON.parse(readFileSync(file, 'utf8'));
} catch {
  console.log('::error title=Playwright::No JSON report found — the suite probably failed to start.');
  process.exit(0);
}

const failures = [];

function walkSuite(suite, trail) {
  const titles = [...trail, suite.title].filter(Boolean);
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      for (const result of test.results ?? []) {
        if (result.status === 'failed' || result.status === 'timedOut') {
          const error = result.error ?? {};
          const location = error.location ?? {};
          failures.push({
            title: [...titles, spec.title].join(' › '),
            file: spec.file ?? location.file ?? 'e2e',
            line: location.line ?? 1,
            message: error.message ?? error.value ?? 'Unknown failure',
            status: result.status,
          });
        }
      }
    }
  }
  for (const child of suite.suites ?? []) walkSuite(child, titles);
}

for (const suite of report.suites ?? []) walkSuite(suite, []);
for (const error of report.errors ?? []) {
  failures.push({ title: 'Playwright global error', file: 'e2e', line: 1, message: error.message ?? String(error), status: 'failed' });
}

const total = (report.stats?.expected ?? 0) + (report.stats?.unexpected ?? 0) + (report.stats?.flaky ?? 0) + (report.stats?.skipped ?? 0);
console.log(
  `::notice title=Playwright summary::${report.stats?.expected ?? 0} passed, ${report.stats?.unexpected ?? 0} failed, ` +
    `${report.stats?.flaky ?? 0} flaky, ${report.stats?.skipped ?? 0} skipped (${total} tests)`,
);

for (const failure of failures.slice(0, 12)) {
  const where = `file=${failure.file},line=${failure.line}`;
  console.log(`::error ${where},title=${oneLine(failure.title, 180)}::${oneLine(failure.message)}`);
}

if (failures.length > 12) {
  console.log(`::error title=Playwright::${failures.length - 12} more failures — see the playwright-report artifact.`);
}
