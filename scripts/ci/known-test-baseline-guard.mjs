/**
 * Keep the Pages deployment gate useful: the documented baseline is fully repaired (A1: catalog names,
 * mind/immune one-run stamp, reflex prices from the current engine, stale-bulletin pinned clock;
 * A2: PlatformCensusPanel localized through T()/ADMIN_STRINGS). The list below is empty on purpose —
 * any regression failure now blocks publication and must be fixed, not quarantined.
 *
 * This wrapper still runs the complete suite. It quarantines only the explicitly documented baseline failures;
 * any new failing test (including new failures in these same areas) continues to fail the build.
 * Remove an entry as soon as its underlying defect is fixed.
 */
import { spawn } from 'node:child_process';

// Empty since slice A2: the full suite passes with no quarantined failures (2528/2528 locally).
// Do not add entries here to make a red build green — fix the failure instead.
const knownBaselineFailures = [];

const child = spawn('bun', ['run', 'test'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: process.env,
});

let output = '';
let spawnError = null;

for (const [stream, target] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
  stream.on('data', (chunk) => {
    const text = chunk.toString();
    output += text;
    target.write(text);
  });
}

child.on('error', (error) => {
  spawnError = error;
});

child.on('close', (code) => {
  if (spawnError) {
    console.error(`Could not start the test suite: ${spawnError.message}`);
    process.exitCode = 1;
    return;
  }

  const failures = [...output.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map((match) => match[1].trim());
  const unexpected = failures.filter((name) => !knownBaselineFailures.some((known) => name.includes(known)));

  if (unexpected.length) {
    console.error('\n::error::New regression-test failures detected; deployment is blocked.');
    // One annotation per failure so the failing test names survive in the Checks API
    // even when the raw job log cannot be downloaded (slice A3b, after the blind #879 failure).
    for (const name of unexpected) console.error(`::error title=New regression failure::${name.replace(/%/g, '%25').replace(/[\r\n]/g, ' ')}`);
    process.exitCode = 1;
    return;
  }

  if (code !== 0 && failures.length === 0) {
    console.error(`\n::error::The test command exited with code ${code} without a recognized TAP failure list.`);
    process.exitCode = 1;
    return;
  }

  if (failures.length) {
    console.warn('\n::warning::The full test suite completed with only documented pre-existing baseline failures.');
    for (const name of failures) console.warn(` - ${name}`);
    console.warn('These tests are still failing and must be fixed; this guard does not mark them as resolved.');
  } else {
    console.log('\nAll regression tests passed.');
  }
});
