/**
 * «أسعار الصرف الحية»: الانتظار في الاختباربس — لا سباق.
 *
 * Task #675 in the patrol ("مستورد شاهين + مراجع الصفحات: آخر تشغيل فشل") was not an importer bug: the import
 * workflow runs the whole suite before publishing, and this one test lost a race and turned the run red.
 *
 * The refresh in server/core/liveFx.ts runs as a job and clears `pending` in a `finally` — a microtask. The test
 * waited for it with `setTimeout(…, 5)`, which is a guess: on a loaded runner (the patrol runs the suite in
 * parallel with the other shift robots) the timer can fire before the `finally`, and the next read still sees the
 * old table. The test then failed with no bug behind it, and both `importer` and `images` were reported as broken.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8');
const server = read('server/core/liveFx.ts');
const suite = read('tests/liveFx.test.ts');

test('the live rates test waits for the refresh itself, never for a guessed delay', () => {
  assert.doesNotMatch(suite, /setTimeout\(r,\s*\d+\)/,
    'a fixed delay cannot order the microtask that clears `pending`: await whenLiveFxSettled() instead');
  assert.match(suite, /await whenLiveFxSettled\(\)/,
    'the test must await the running refresh');
});

test('the server exposes the running refresh so a test can await it', () => {
  assert.match(server, /export function whenLiveFxSettled\(\): Promise<void> \{ return memory\.pending \?\? Promise\.resolve\(\); \}/,
    'whenLiveFxSettled() returns the in-flight refresh (or an already-resolved promise)');
  // It must read the same `pending` the refresh clears, or awaiting it would answer at once and prove nothing.
  assert.match(server, /memory\.pending = job;/);
  assert.match(server, /if \(memory\.pending === job\) memory\.pending = undefined;/);
});

test('whenLiveFxSettled() stays pending while a refresh is in flight, then resolves with it', async () => {
  const { liveFxRates, resetLiveFx, whenLiveFxSettled, FX_SOURCE_URL } = await import('../server/core/liveFx');
  resetLiveFx();
  const rates = (egp: number) => {
    const r: Record<string, number> = { USD: 1, EGP: egp, EUR: 0.9, SAR: 3.75 };
    for (let i = 0; i < 120; i++) r[`X${i}`] = 1 + i;
    return r;
  };
  let gate: (() => void) | undefined;
  const gatePromise = new Promise<void>((r) => { gate = r; });
  // A table dated in the future: `newer()` then keeps this answer whatever the published fixture says, so the
  // assertions below are about the wait and not about which file happens to be newest.
  const at = Date.parse('2030-01-01T00:00:00Z') / 1000;
  const live = { VERCEL: '1', SHAM_LIVE_DATA_URL: 'https://repo.test/live/' };
  const request = (async (url: string) => {
    if (String(url) !== FX_SOURCE_URL) return { ok: false, json: async () => undefined } as unknown as Response;
    await gatePromise;
    return { ok: true, json: async () => ({ result: 'success', time_last_update_unix: at, rates: rates(51) }) } as unknown as Response;
  }) as unknown as typeof fetch;

  // A cold start waits for the answer itself, so start it without awaiting and hold the answer back.
  const cold = liveFxRates(live, request, () => Date.now());
  // The refresh is registered after the published file has been read (one await inside liveFxRates):
  // drain the microtasks so the request is genuinely in flight before asserting on the wait.
  for (let i = 0; i < 20; i++) await Promise.resolve();
  let resolved = false;
  const waiting = whenLiveFxSettled().then(() => { resolved = true; });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(resolved, false, 'the wait must not end while the rates service has not answered');

  gate!();
  await waiting;
  assert.equal(resolved, true, 'the wait ends when the refresh settles');
  const table = await cold;
  assert.equal(typeof table.rates.EGP, 'number', 'the read still returns a usable table');
  resetLiveFx();
});
