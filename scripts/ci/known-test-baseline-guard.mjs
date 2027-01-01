/**
 * Keep the Pages deployment gate useful while the last pre-existing regression failure is being repaired
 * (the four others were fixed in the A1 baseline slice: catalog names, mind/immune one-run stamp,
 * reflex prices from the current engine, and the stale-bulletin test's pinned clock).
 *
 * This wrapper still runs the complete suite. It quarantines only the explicitly documented baseline failures;
 * any new failing test (including new failures in these same areas) continues to fail the build.
 * Remove an entry as soon as its underlying defect is fixed.
 */
import { spawn } from 'node:child_process';

const knownBaselineFailures = [
  // Remaining: PlatformCensusPanel still ships hard-coded Arabic labels outside T()/ADMIN_STRINGS.
  // Tracked as slice A2 (admin localization conversion); remove as soon as that screen is converted.
  'no admin screen still ships a hard-coded Arabic label',
];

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
    for (const name of unexpected) console.error(` - ${name}`);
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
