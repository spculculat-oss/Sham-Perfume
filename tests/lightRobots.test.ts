/**
 * «الروبوتات الخفيفة» — the fence around what may move off GitHub, and the promise that the move is measured.
 *
 * Read this before adding a robot to `scripts/light/jobs.ts`:
 *   - a light robot may only **read** the owner's own site (a GET) — nothing that writes, nothing that spends AI
 *     quota, nothing that reads another website (those are the commitments GitHub Support was given: no collecting
 *     data from other sites through Actions, and the same rule is kept on the new box);
 *   - a robot that needs the site's code (clone, install, test) is not light — it belongs in `scripts/robots/`;
 *   - a robot that Google/GitHub already runs for us (`pages.yml`, `aistudio-intake.yml`) is not moved: it must run
 *     where the push happened.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { JOBS, dueJobs, runCheck, runJob, type Check } from '../scripts/light/jobs';
import { BUDGET_ROBOTS, BUDGET_TIMETABLES, budget, budgetLine, MEASURED } from '../src/utils/robotBudget';
import { LIGHT_JOBS } from '../src/utils/opsLive';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

/** A `fetch` that answers from a table: the tests never touch the network. */
const fake = (answers: Record<string, { status: number; body: string; type?: string } | Error>): typeof fetch =>
  (async (input: string | URL | Request) => {
    const url = String(input);
    const path = new URL(url).pathname;
    const answer = answers[path];
    if (!answer) throw new Error(`unexpected ${url}`);
    if (answer instanceof Error) throw answer;
    return new Response(answer.body, { status: answer.status, headers: { 'Content-Type': answer.type || 'application/json' } });
  }) as typeof fetch;

const site = { origin: 'https://site.test' };

test('every light robot is a read-only question to the owner’s own site — nothing else may move', () => {
  for (const job of JOBS) {
    assert.ok(job.checks.length, `${job.id}: at least one check`);
    for (const c of job.checks) {
      assert.match(c.path, /^\/(api\/)?[\w./-]*$/, `${job.id}: a plain GET path`);
      assert.ok(!c.path.includes('http'), `${job.id}: no other website`);
      // Only GETs exist here: the runner has no method at all, which is the guarantee.
      assert.ok(!('method' in c), `${job.id}: a light check is a GET`);
    }
    assert.ok(job.everyMin >= 5, `${job.id}: not faster than every 5 minutes`);
    // The jobs are the ones the owner sees, in Arabic.
    assert.match(job.nameAr, /^[\u0600-\u06FF0-9\s«»ـ:،.\-/]+$/, `${job.id}: the name is Arabic`);
  }
});

test('a check passes only on the answer it promised — a 200 with the wrong body is a failure', async () => {
  const health: Check = { name: 'صحة', path: '/api/health', status: 200, json: { field: 'status', is: 'ok' } };
  const ok = await runCheck(health, { ...site, fetch: fake({ '/api/health': { status: 200, body: '{"status":"ok"}' } }) });
  assert.equal(ok.ok, true);

  const emptyBody = await runCheck({ ...health, path: '/', minBytes: 100, json: undefined, contains: '<html' },
    { ...site, fetch: fake({ '/': { status: 200, body: '' } }) });
  assert.equal(emptyBody.ok, false, 'a short/empty page is not a working page');

  const notJson = await runCheck(health, { ...site, fetch: fake({ '/api/health': { status: 200, body: '<html>oops</html>' } }) });
  assert.equal(notJson.ok, false);
  assert.match(notJson.detailAr, /JS?ON/);

  const wrongValue = await runCheck(health, { ...site, fetch: fake({ '/api/health': { status: 200, body: '{"status":"down"}' } }) });
  assert.equal(wrongValue.ok, false);

  const emptyCatalog = await runCheck({ name: 'منتجات', path: '/api/products', status: 200, json: { field: 'products', is: 'array' } },
    { ...site, fetch: fake({ '/api/products': { status: 200, body: '{"products":[]}' } }) });
  assert.equal(emptyCatalog.ok, false, 'an empty catalog is a broken storefront, not a quiet one');

  const down = await runCheck(health, { ...site, fetch: fake({ '/api/health': new Error('boom') }) });
  assert.equal(down.ok, false);
  assert.match(down.detailAr, /مش راد/);
  const slow = await runCheck(health, { ...site, fetch: (async () => { const e = new Error('t'); e.name = 'TimeoutError'; throw e; }) as unknown as typeof fetch });
  assert.match(slow.detailAr, /اتأخر/);
});

test('the admin door: 401 is the healthy answer, and 200 is the alarm', async () => {
  const fence = JOBS.find((j) => j.id === 'fence')!.checks[0];
  const refused = await runCheck(fence, { ...site, fetch: fake({ '/api/admin/overview': { status: 401, body: '' } }) });
  assert.equal(refused.ok, true);
  const open = await runCheck(fence, { ...site, fetch: fake({ '/api/admin/overview': { status: 200, body: '{"counts":{}}' } }) });
  assert.equal(open.ok, false);
  assert.match(open.detailAr, /مفتوح للغريب/);
  const unset = await runCheck(fence, { ...site, fetch: fake({ '/api/admin/overview': { status: 503, body: '{}' } }) });
  assert.equal(unset.ok, false);
  assert.match(unset.detailAr, /رمز الإدارة/);
});

test('a job reports one honest Arabic sentence, and a failure names the check that failed', async () => {
  const job = JOBS.find((j) => j.id === 'site')!;
  const good = await runJob(job, {
    ...site,
    fetch: fake({ '/api/health': { status: 200, body: '{"status":"ok"}' }, '/': { status: 200, body: `<html>${'x'.repeat(3000)}` } }),
  });
  assert.equal(good.ok, true);
  assert.equal(good.noteAr, 'كله تمام');

  const bad = await runJob(job, {
    ...site,
    fetch: fake({ '/api/health': { status: 502, body: '' }, '/': { status: 200, body: `<html>${'x'.repeat(3000)}` } }),
  });
  assert.equal(bad.ok, false);
  assert.match(bad.noteAr, /واجهة الصحة/);
  assert.match(bad.noteAr, /بوابة النشر/);
  // Every word the owner reads is Arabic (a Latin product name is not allowed in here).
  for (const r of [good, bad]) assert.doesNotMatch(r.noteAr.replace(/JS?ON/g, ''), /[A-Za-z]{3,}/, r.noteAr);
});

test('each light robot has its own timetable, and a long nap never queues a backlog', () => {
  const T0 = Date.parse('2026-10-20T10:00:05Z');
  // Ten minutes of ticking: the site check fires once, the six-hourly sitemap does not budge.
  const one = dueJobs(T0, T0 + 10 * 60_000);
  assert.ok(one.some((j) => j.id === 'site'), 'the site check is due within ten minutes');
  assert.ok(!one.some((j) => j.id === 'sitemap'), 'the sitemap waits its six hours');
  // Eight hours pass while the box was asleep: every job fires once, never once per missed hour.
  const after = dueJobs(T0, T0 + 8 * 3600_000);
  assert.equal(new Set(after.map((j) => j.id)).size, after.length);
  assert.deepEqual(after.map((j) => j.id).sort(), JOBS.map((j) => j.id).sort());
  // A paused job is skipped, not failed.
  const paused = JOBS.map((j) => (j.id === 'site' ? { ...j, off: true } : j));
  assert.ok(!dueJobs(T0, T0 + 8 * 3600_000, paused).some((j) => j.id === 'site'));
});

test('the light robots are on the map’s list, and their image carries three files and no key', () => {
  assert.deepEqual([...LIGHT_JOBS].sort(), JOBS.map((j) => j.id).sort(), 'the live reader knows exactly the checks the box runs');
  const docker = read('scripts/light/Dockerfile');
  assert.match(docker, /^FROM node:22-bookworm-slim$/m);
  assert.match(docker, /^EXPOSE 8080$/m, 'Northflank finds the port by itself');
  assert.match(docker, /CMD \["node", "scripts\/light\/server\.mts"\]/);
  assert.doesNotMatch(docker, /bun install|npm install|apt-get/, 'nothing is installed: that is what makes it light');
  assert.doesNotMatch(docker, /_KEY=|_TOKEN=/, 'no key in the image');
  assert.ok(existsSync(new URL('../scripts/light/server.mts', import.meta.url)));
  const ignored = read('.dockerignore');
  for (const f of ['Dockerfile', 'jobs.ts', 'server.mts']) assert.match(ignored, new RegExp(`^!scripts/light/${f.replace('.', '\\.')}$`, 'm'), f);
  assert.match(ignored, /^\*\n!scripts\/robots\/boot\.sh$/m, 'the big robots’ image is unchanged');
  // The server names the pages Northflank's health check and the admin's map read.
  const server = read('scripts/light/server.mts');
  for (const p of ["'/health'", "'/status'", "'/'"]) assert.ok(server.includes(p), p);
  assert.match(server, /listen\(PORT, '0\.0\.0\.0'/, 'a container must listen on every address');
});

test('the move is measured on real numbers, and the saving is not guessed', () => {
  const b = budget();
  // GitHub's own runs, from the three days read on 2026-10-20 (the busiest day, not the average: the suspension
  // came from a spike).
  assert.equal(MEASURED.perDay.pages.length, 3);
  assert.equal(b.runsPerDay, 44 + 10 + 10 + 2);
  assert.equal(b.minutesPerDay, 44 * 5 + 10 * 1 + 10 * 6 + 2 * 2);
  // The seven robots keep a rhythm close to today's, and the box needs seconds, not minutes.
  assert.ok(b.movedRunsPerDay >= 10 && b.movedRunsPerDay <= 60, `moved runs a day: ${b.movedRunsPerDay}`);
  assert.ok(b.savedRunsPerDay >= 10, 'the keys check followed every push: that is the run count that stops');
  assert.ok(b.roundSeconds < 180, 'one full round of every light robot is under three minutes');
  assert.match(budgetLine(b), /جيتهاب/, 'the owner reads it in one Arabic line');
  // Every light robot that moves has a timetable, and every timetable belongs to a robot.
  assert.deepEqual(Object.keys(BUDGET_TIMETABLES).sort(), BUDGET_ROBOTS.map((r) => r.workflow).sort());
  for (const [wf, crons] of Object.entries(BUDGET_TIMETABLES)) assert.ok(crons.length && crons.every((c) => /^\S+ \S+ \S+ \S+ \S+$/.test(c)), wf);
});

test('no robot that needs the site’s code, an AI engine, or another website is called light', () => {
  // These are the commitments (docs/ROBOT_DISTRIBUTION.md) and the reason the big robots stay on a real server.
  const forbidden = ['shaheen-import.yml', 'shaheen-discover.yml', 'shaheen-news.yml', 'shaheen-seo.yml', 'shaheen-manus.yml',
    'shaheen-patrol.yml', 'shaheen-council.yml', 'shaheen-brain.yml', 'shaheen-doctor.yml', 'pages.yml', 'owner-control.yml'];
  for (const wf of forbidden) assert.ok(!BUDGET_ROBOTS.some((r) => r.workflow === wf), `${wf} is not a light robot`);
  // And the light robots never touch the site's code: their jobs are HTTP paths.
  const light = BUDGET_ROBOTS.filter((r) => ['live-smoke.yml', 'shaheen-finance.yml', 'shaheen-keys.yml', 'shaheen-inventory.yml',
    'shaheen-sales.yml', 'shaheen-service.yml', 'shaheen-scent.yml'].includes(r.workflow));
  assert.equal(light.length, BUDGET_ROBOTS.length);
});
