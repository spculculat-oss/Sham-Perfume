/**
 * «مهمة #637»: the pre-meeting check must not leave a robot red for ever because of a test that has since been fixed.
 *
 * What happened: on 2026-11-18 the importer's «Regression tests with the new products» step failed on two tests —
 * `liveFx` («the server asks the rates service itself…») and `salesCraft` («the owner's gift set…»). Both were
 * fixed afterwards (#675 and its neighbours), and both pass in the suite today. But `shaheen-precheck.json` is a
 * stored report: it keeps the 2026-11-18 run, so the check kept saying «importer: آخر تشغيل فشل» and the patrol
 * opened task after task for a robot that was only waiting to be started. The report only clears when the robot
 * runs again — a report that is old because nothing ran is not a breakdown.
 *
 * These tests pin the two halves of that rule so nobody "fixes" it in the wrong direction.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { HEAVY_NOTE_AR, runPrecheck } from '../scripts/shaheen-council/precheck';
import { hasSchedule, onDemandWorkflows } from '../scripts/shaheen-council/runs';

const NOW = Date.parse('2026-11-20T20:00:00Z');
const live = (name: string) => new URL(`../src/data/live/${name}`, import.meta.url);
const read = (name: string) => (existsSync(live(name)) ? JSON.parse(readFileSync(live(name), 'utf8')) : {});

test('the two tests that stopped the importer now pass, so the stored failure is history, not a live fault', () => {
  // The replay of the 2026-11-18 run: the very failures the patrol recorded.
  const reports = { 'store-review.json': read('store-review.json') };
  const failed = { 'shaheen-import.yml': { conclusion: 'failure', status: 'completed', at: '2026-11-18T14:37:51Z', failedStep: 'Regression tests with the new products', errors: ['test — not ok 599 - the server asks the rates service itself, at most every 6 hours, and keeps the newest table'] } };
  const before = runPrecheck(reports, failed, NOW).bots.find((b) => b.id === 'importer')!;
  assert.equal(before.status, 'fail');
  assert.ok(before.problems.includes('آخر تشغيل فشل'), 'a failed run is reported while it is the last run');
  assert.ok(before.cause?.[0], 'and the cause is kept so the fix is visible');

  // Once the importer runs again and succeeds, the same stored report is healthy — the only thing the check may
  // still say is that the run is old on a machine that does not know the robot runs on request.
  const after = runPrecheck(reports, { 'shaheen-import.yml': { conclusion: 'success', status: 'completed', at: '2026-11-20T19:00:00Z' } }, NOW,
    undefined, new Set(['shaheen-import.yml']));
  const importer = after.bots.find((b) => b.id === 'importer')!;
  assert.equal(importer.status, 'ok');
  assert.deepEqual(importer.problems, []);
  assert.equal(importer.lastRun?.conclusion, 'success', 'the pre-meeting check keeps the run, the patrol is what reports lastRunOk');
});

test('the importer and the photo cleaner run on request only — an old report is never «very late»', () => {
  const od = onDemandWorkflows();
  assert.equal(od.has('shaheen-import.yml'), true, 'no cron on GitHub: the owner’s commitment to Support');
  assert.equal(od.has('live-smoke.yml'), false, 'the daily live check keeps its timer');
  // And the workflow file really has no schedule trigger (a comment mentioning one is not a trigger).
  assert.equal(hasSchedule(readFileSync(new URL('../.github/workflows/shaheen-import.yml', import.meta.url), 'utf8')), false);

  // An old importer report, on a machine that knows the robot is on demand: a hint to run it, not a breakdown.
  const old = '2026-11-01T00:00:00Z';
  const bot = runPrecheck({ 'store-review.json': { ...read('store-review.json'), checkedAt: old } }, {}, NOW, undefined, od)
    .bots.find((b) => b.id === 'importer')!;
  assert.equal(bot.status, 'ok');
  assert.doesNotMatch(bot.problems.join(' | '), /متأخر/);
});

test('the legal guard is what keeps the importer safe to start: no written permission, no new products', () => {
  // L-03 stands regardless of this task: starting the importer may only re-review the catalog that is already there.
  assert.equal(existsSync(new URL('../docs/legal/scraper-permission.md', import.meta.url)), false,
    'if a written supplier permission ever lands, the import rule changes — this test must be re-read, not deleted');
});

test('a step the free server skips is not a breakdown — and it never hides behind another robot’s skip', () => {
  const reports = { 'image-clean.json': { updatedAt: '2026-11-01T00:00:00Z' }, 'store-review.json': { ...read('store-review.json'), checkedAt: '2026-11-01T00:00:00Z' } };
  // On the free Render plan «منقّح الصور» is a heavy step: the importer runs, the cleaner is skipped, so its report
  // ages. Before this it was reported «التقرير متأخر جداً (…)» — a red robot for a plan limit.
  const cleanStep = '«منقّح الصور» removes other sources\' contact marks from the product photos — منقّح الصور بيشغّل نماذج صور محتاجة ذاكرة أكبر من السيرفر المجاني';
  const run = { 'shaheen-import.yml': { conclusion: 'success', status: 'completed', at: '2026-11-20T19:00:00Z', skipped: [cleanStep] } };
  // No `onDemand` set here on purpose: the on-demand rule is a different excuse, tested above. This test is only
  // about the skip, so nothing else may explain a green result.
  const check = runPrecheck(reports, run, NOW);
  const images = check.bots.find((b) => b.id === 'images')!;
  assert.equal(images.status, 'ok', 'a plan limit is not a fault');
  assert.doesNotMatch(images.problems.join(' | '), /متأخر/);
  assert.ok(images.ideas.some((i) => i.includes(HEAVY_NOTE_AR)), 'and it says why the report is old');

  // The importer's own step was not skipped, so its own silence is still a real finding — one robot's skip must
  // not whitewash the whole run.
  const importer = check.bots.find((b) => b.id === 'importer')!;
  assert.equal(importer.status, 'fail', 'the importer’s step ran; an old report of its own is still a fault');
  assert.match(importer.problems.join(' | '), /متأخر/);

  // The harder case: the same run *failed* somewhere else. A skipped own step must still not be read as «آخر تشغيل
  // فشل» — that is the sentence the patrol turns into a task, and it is what made #675 chase the cleaner.
  const broken = runPrecheck(reports, { 'shaheen-import.yml': { ...run['shaheen-import.yml'], conclusion: 'failure', failedStep: 'Every product gets its own page (build check)' } }, NOW);
  const cleaner = broken.bots.find((b) => b.id === 'images')!;
  assert.equal(cleaner.status, 'ok', 'its own step was skipped; somebody else’s failure is not its own');
  assert.doesNotMatch(cleaner.problems.join(' | '), /آخر تشغيل فشل/);
  // …while a failure with nothing skipped stays a failure.
  const plain = runPrecheck(reports, { 'shaheen-import.yml': { ...run['shaheen-import.yml'], conclusion: 'failure', skipped: undefined } }, NOW);
  assert.equal(plain.bots.find((b) => b.id === 'images')!.status, 'fail');
});
