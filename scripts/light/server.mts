/**
 * «سيرفر الروبوتات الخفيفة» — one small always-on box (Northflank Sandbox: 0.5 vCPU / 1 GB, no sleeping) that asks
 * the live site a few questions on a timetable and says so on a page. It is deliberately *not* `scripts/robots/`:
 * that one runs a full copy of the site for every robot (bun install, a TS runner, ~1.5 GB), which is why it needs a
 * real server and why it could not be the thing that moves off GitHub. This one runs on Node's own http module and
 * **installs nothing** — `bun install` is skipped entirely (see scripts/light/boot.sh).
 *
 *   node scripts/light/server.mts        (or: npm run light:serve)
 *
 * Pages: `/` Arabic summary, `/health` (200 when the box is up — Northflank's health check), `/status` (JSON, the same
 * shape the admin's map already reads from the robots' server).
 *
 * Settings (Northflank → Environment):
 *   LIGHT_SITE_URL    the site to watch (default https://sham-perfume-49bf.vercel.app)
 *   LIGHT_JOBS        comma-separated job ids to run (default: all — see scripts/light/jobs.ts)
 *   LIGHT_ENABLED     0 = answer the pages but run nothing (a quiet box while the owner decides)
 *   LIGHT_EVERY_MIN   the loop's resolution in minutes (default 1)
 *   LIGHT_OFF         comma-separated job ids to skip (a robot paused on purpose is skipped, never failed)
 *   PORT              the port to listen on (Northflank: set it to the port you expose, e.g. 8080)
 *   NF_HOSTS          injected by Northflank; also used to work out this box's own address
 *
 * Nothing secret is here: every check is a public GET on the owner's own site. No key, no personal data.
 */
import { createServer } from 'node:http';
import { JOBS, dueJobs, jobOf, runJob, NOTHING_YET, type Job, type JobResult } from './jobs.ts';

const env = process.env;
const SITE = (env.LIGHT_SITE_URL || 'https://sham-perfume-49bf.vercel.app').trim().replace(/\/$/, '');
const ENABLED = env.LIGHT_ENABLED !== '0';
const EVERY_MIN = Math.max(1, Math.min(60, Number(env.LIGHT_EVERY_MIN) || 1));
const PORT = Number(env.PORT || 8080);
const only = (env.LIGHT_JOBS || '').split(/[\s,]+/).filter(Boolean);
const off = new Set((env.LIGHT_OFF || '').split(/[\s,]+/).filter(Boolean));

/** The jobs this box runs: the ones the owner listed (or all), minus the ones he paused. */
const jobs: Job[] = JOBS.filter((j) => (!only.length || only.includes(j.id)) && !off.has(j.id));

interface Run extends JobResult { ranAt: string }
const runs: Run[] = [];
const state: { lastTick: number; lastRunAt?: string; startedAt: string } = { lastTick: Date.now(), startedAt: new Date().toISOString() };
const say = (line: string) => console.log(`[light ${new Date().toISOString().slice(11, 19)}] ${line}`);

/**
 * One round: everything due since the last tick, one job at a time (the box is small; the jobs are seconds).
 * `first` runs every job once when the box starts — otherwise a fresh deploy answers its page with nothing on it
 * for up to an hour, and the owner cannot tell «it works» from «it is asleep».
 */
async function tick(first = false) {
  const now = Date.now();
  const due = first ? jobs : dueJobs(state.lastTick, now, jobs);
  state.lastTick = now;
  for (const job of due) {
    const result = await runJob(job, { fetch, origin: SITE });
    runs.push({ ...result, ranAt: new Date().toISOString() });
    if (runs.length > 400) runs.splice(0, runs.length - 400);
    state.lastRunAt = result.at;
    say(`${job.id}: ${result.ok ? 'ok' : 'FAILED'} (${result.ms} ms) ${result.ok ? '' : result.noteAr}`);
    // A failure is announced on the site itself: no mail server to configure, and the page is where the owner looks.
    if (!result.ok) console.log(`::error title=${job.nameAr}::${result.noteAr}`);
  }
}

/** The last run of each job, newest first — exactly what the admin map needs to colour a bot. */
function lastByJob(): Run[] {
  const seen = new Set<string>();
  return [...runs].reverse().filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
}

function status() {
  const last = lastByJob();
  return {
    ok: true, startedAt: state.startedAt, at: new Date().toISOString(), heavy: false,
    enabled: ENABLED, site: SITE, everyMin: EVERY_MIN,
    jobs: jobs.map((j) => ({ id: j.id, nameAr: j.nameAr, everyMin: j.everyMin })),
    runs: last.map((r) => ({
      // The map reads GitHub's runs and this server's the same way (src/utils/opsLive.ts → serverRunsAsGh):
      // the job id plays the workflow's part, and a failure carries its Arabic reason.
      id: Date.parse(r.at), workflow: r.id, status: 'completed', conclusion: r.ok ? 'success' : 'failure',
      trigger: 'schedule', createdAt: r.at, startedAt: r.ranAt, updatedAt: r.at,
      step: r.checks.find((c) => c.ok)?.name, errors: r.ok ? [] : r.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.detailAr}`),
      noteAr: r.ok ? undefined : r.noteAr, ms: r.ms,
    })),
    queue: [], snapshot: { pending: 0 },
    noteAr: runs.length ? undefined : NOTHING_YET,
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function page(): string {
  const s = status();
  const rows = s.runs.map((r) => `<tr><td>${esc(jobOf(r.workflow)?.nameAr || r.workflow)}</td>
<td>${r.conclusion === 'success' ? '✅ تمام' : '🔴 مش تمام'}</td><td dir="ltr">${esc(r.at.slice(0, 16).replace('T', ' '))}</td>
<td>${esc(r.conclusion === 'success' ? 'كل الفحوصات ردّت صح' : (r.noteAr || ''))}</td></tr>`).join('');
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>الروبوتات الخفيفة — شام</title>
<style>body{font-family:system-ui,sans-serif;background:#0c0a09;color:#e7e5e4;margin:0;padding:16px}table{width:100%;border-collapse:collapse;font-size:14px}td{border-bottom:1px solid #292524;padding:6px}h1{color:#fbbf24;font-size:20px}a{color:#fbbf24}</style>
<h1>الروبوتات الخفيفة 🤖</h1>
<p>${ENABLED ? `شغال من ${esc(s.startedAt.slice(0, 16).replace('T', ' '))} (UTC)` : '⏸️ الفحص موقوف من إعدادات السيرفر (LIGHT_ENABLED=0)'} ·
بيراقب <span dir="ltr">${esc(SITE)}</span> · ${jobs.length} مهمة · كل ${EVERY_MIN} دقيقة</p>
<p>${runs.length ? `آخر فحص: ${esc((state.lastRunAt || '').slice(0, 16).replace('T', ' '))}` : NOTHING_YET}</p>
<table>${rows || '<tr><td>لسه مفيش فحص — استنى دقيقة</td></tr>'}</table>
<p style="font-size:12px;color:#a8a29e">مفيش أي مفتاح هنا: كل فحص طلب عام على موقعك. الخريطة في لوحة التحكم بتقرأ نفس الصفحة (/status).</p>
</html>`;
}

createServer((req, res) => {
  const path = (req.url || '/').split('?')[0];
  const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  if (path === '/health') { res.writeHead(200, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' }); res.end('ok'); return; }
  if (path === '/status') { res.writeHead(200, { ...headers, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(status())); return; }
  if (path === '/') { res.writeHead(200, { ...headers, 'Content-Type': 'text/html; charset=utf-8' }); res.end(page()); return; }
  res.writeHead(404, headers); res.end();
}).listen(PORT, '0.0.0.0', () => say(`Listening on ${PORT} · ${jobs.length} jobs · watching ${SITE}`));

// The loop: a plain timer (no cron), so a restart or a nap never queues a backlog — dueJobs runs each job once.
let stopped = false;
const loop = async () => {
  let first = true;
  while (!stopped) {
    if (ENABLED) { try { await tick(first); } catch (e) { say(`tick: ${(e as Error).message}`); } }
    first = false;
    await new Promise((r) => setTimeout(r, EVERY_MIN * 60_000));
  }
};
void loop();

const stop = (why: string) => { stopped = true; say(`stopping (${why})`); process.exit(0); };
process.on('SIGTERM', () => stop('SIGTERM'));
process.on('SIGINT', () => stop('SIGINT'));
