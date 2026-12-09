/**
 * «فحوصات الموقع الخفيفة على Cloudflare Workers» — scheduled, read-only probes of the live site.
 *
 * Runs the same read-only HTTP checks from `scripts/light/jobs.ts` on a ten-minute Cloudflare Cron Trigger,
 * serves `/health`, `/status` (same JSON shape read by `src/utils/opsLive.ts`), and `/` (Arabic summary page).
 *
 * Persistence:
 *   - Optional KV binding `SHAM_LIGHT_KV`: persists run history and schedules across Worker restarts/isolates.
 *   - Without KV: state is isolate-local and can reset on a cold start; HTTP status reads never trigger site probes.
 *
 * No secrets live here: every check is a public GET on the owner's own site.
 */
import { JOBS, dueJobs, jobOf, runJob, NOTHING_YET, type Job, type JobResult } from '../jobs.ts';

export interface KVStore {
  get<T = unknown>(key: string, type: 'json'): Promise<T | null>;
  put(key: string, value: string): Promise<void>;
}

export interface WorkerEnv {
  LIGHT_SITE_URL?: string;
  LIGHT_JOBS?: string;
  LIGHT_OFF?: string;
  LIGHT_ENABLED?: string;
  SHAM_LIGHT_KV?: KVStore;
}

export interface ScheduledEventLike {
  scheduledTime?: number;
  cron?: string;
}

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

export interface WorkerRun extends JobResult {
  ranAt: string;
}

interface StoredState {
  startedAt: string;
  lastTick: number;
  lastRunAt?: string;
  runs: WorkerRun[];
}

export interface WorkerDeps {
  fetch?: typeof fetch;
  now?: () => number;
}

const DEFAULT_SITE = 'https://sham-perfume-49bf.vercel.app';
const STATE_KEY = 'state:v1';
const MAX_STORED_RUNS = 60;
const CRON_EVERY_MIN = 10;

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex',
};

const esc = (s: string): string =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function parseConfig(env: WorkerEnv) {
  const site = (env.LIGHT_SITE_URL || DEFAULT_SITE).trim().replace(/\/$/, '');
  const enabled = env.LIGHT_ENABLED !== '0';
  const only = (env.LIGHT_JOBS || '').split(/[\s,]+/).filter(Boolean);
  const off = new Set((env.LIGHT_OFF || '').split(/[\s,]+/).filter(Boolean));
  const jobs: Job[] = JOBS.filter((j) => (!only.length || only.includes(j.id)) && !off.has(j.id));
  return { site, enabled, jobs };
}

function lastByJob(runs: readonly WorkerRun[]): WorkerRun[] {
  const seen = new Set<string>();
  return [...runs].reverse().filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
}

function buildStatus(state: StoredState, env: WorkerEnv, nowMs: number) {
  const { site, enabled, jobs } = parseConfig(env);
  const last = lastByJob(state.runs);
  const nowIso = new Date(nowMs).toISOString();
  return {
    ok: true,
    startedAt: state.startedAt,
    at: nowIso,
    heavy: false,
    enabled,
    site,
    everyMin: CRON_EVERY_MIN,
    persistence: env.SHAM_LIGHT_KV ? 'kv' : 'memory',
    jobs: jobs.map((j) => ({ id: j.id, nameAr: j.nameAr, everyMin: j.everyMin })),
    runs: last.map((r) => ({
      id: Date.parse(r.at),
      workflow: r.id,
      status: 'completed' as const,
      conclusion: (r.ok ? 'success' : 'failure') as 'success' | 'failure',
      trigger: 'schedule' as const,
      createdAt: r.at,
      startedAt: r.ranAt,
      updatedAt: r.at,
      step: r.checks.find((c) => c.ok)?.name,
      errors: r.ok ? [] : r.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.detailAr}`),
      noteAr: r.ok ? undefined : r.noteAr,
      ms: r.ms,
    })),
    queue: [] as string[],
    snapshot: { pending: 0 },
    noteAr: state.runs.length ? undefined : NOTHING_YET,
  };
}

function renderPage(state: StoredState, env: WorkerEnv, nowMs: number): string {
  const s = buildStatus(state, env, nowMs);
  const rows = s.runs
    .map(
      (r) => `<tr><td>${esc(jobOf(r.workflow)?.nameAr || r.workflow)}</td>
<td>${r.conclusion === 'success' ? '✅ تمام' : '🔴 مش تمام'}</td><td dir="ltr">${esc(r.createdAt.slice(0, 16).replace('T', ' '))}</td>
<td>${esc(r.conclusion === 'success' ? 'كل الفحوصات ردّت صح' : (r.noteAr || ''))}</td></tr>`,
    )
    .join('');

  const kvNote = env.SHAM_LIGHT_KV
    ? 'الحفظ الدائم مفعّل (Cloudflare KV).'
    : 'الحفظ المؤقت بالذاكرة (اختياري: اربط KV باسم SHAM_LIGHT_KV لحفظ السجل بين الدورات).';

  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>الروبوتات الخفيفة — شام (Cloudflare)</title>
<style>body{font-family:system-ui,sans-serif;background:#0c0a09;color:#e7e5e4;margin:0;padding:16px}table{width:100%;border-collapse:collapse;font-size:14px}td{border-bottom:1px solid #292524;padding:6px}h1{color:#fbbf24;font-size:20px}a{color:#fbbf24}</style>
<h1>الروبوتات الخفيفة 🤖 (Cloudflare)</h1>
<p>${s.enabled ? `شغال من ${esc(s.startedAt.slice(0, 16).replace('T', ' '))} (UTC)` : '⏸️ الفحص موقوف من الإعدادات (LIGHT_ENABLED=0)'} ·
بيراقب <span dir="ltr">${esc(s.site)}</span> · ${s.jobs.length} مهمة · مجدول كل ${CRON_EVERY_MIN} دقايق</p>
<p>${state.runs.length ? `آخر فحص: ${esc((state.lastRunAt || '').slice(0, 16).replace('T', ' '))}` : NOTHING_YET}</p>
  <table>${rows || '<tr><td>لسه مفيش فحص — استنى أول دورة من الجدول</td></tr>'}</table>
<p style="font-size:12px;color:#a8a29e">${esc(kvNote)} مفيش أي مفتاح هنا: كل فحص طلب عام على موقعك. الخريطة في لوحة التحكم بتقرأ نفس الصفحة (/status).</p>
</html>`;
}

export function createLightWorker(deps: WorkerDeps = {}) {
  const fetchFn = deps.fetch ?? ((input: string | URL | Request, init?: RequestInit) => globalThis.fetch(input, init));
  const nowFn = deps.now ?? (() => Date.now());
  let memoryState: StoredState | undefined;
  let inflightRound: Promise<StoredState> | undefined;

  async function loadState(env: WorkerEnv): Promise<StoredState> {
    if (env.SHAM_LIGHT_KV) {
      try {
        const saved = await env.SHAM_LIGHT_KV.get<StoredState>(STATE_KEY, 'json');
        if (saved && Array.isArray(saved.runs)) {
          memoryState = saved;
          return saved;
        }
      } catch {
        // Fall back to isolate memory if KV is temporarily unavailable.
      }
    }
    if (!memoryState) {
      const nowMs = nowFn();
      memoryState = { startedAt: new Date(nowMs).toISOString(), lastTick: nowMs, runs: [] };
    }
    return memoryState;
  }

  async function saveState(env: WorkerEnv, state: StoredState): Promise<void> {
    if (state.runs.length > MAX_STORED_RUNS) {
      state.runs = state.runs.slice(state.runs.length - MAX_STORED_RUNS);
    }
    memoryState = state;
    if (env.SHAM_LIGHT_KV) {
      try {
        await env.SHAM_LIGHT_KV.put(STATE_KEY, JSON.stringify(state));
      } catch {
        // Never fail a status check if KV write hits a quota or transient error.
      }
    }
  }

  async function runRound(env: WorkerEnv, forceAll = false, referenceMs?: number): Promise<StoredState> {
    if (inflightRound) return inflightRound;
    inflightRound = (async () => {
      const { site, enabled, jobs } = parseConfig(env);
      const state = await loadState(env);
      if (!enabled || !jobs.length) return state;

      const nowMs = referenceMs ?? nowFn();
      const firstRun = state.runs.length === 0;
      const due = forceAll || firstRun ? jobs : dueJobs(state.lastTick, nowMs, jobs);
      state.lastTick = nowMs;
      if (!due.length) {
        await saveState(env, state);
        return state;
      }

      const results = await Promise.all(due.map((job) => runJob(job, { fetch: fetchFn, origin: site }, new Date(nowMs))));
      const ranAt = new Date(nowFn()).toISOString();
      for (const result of results) {
        state.runs.push({ ...result, ranAt });
        state.lastRunAt = result.at;
      }
      await saveState(env, state);
      return state;
    })().finally(() => {
      inflightRound = undefined;
    });
    return inflightRound;
  }

  return {
    async fetch(request: Request, env: WorkerEnv): Promise<Response> {
      if (request.method !== 'GET') {
        return new Response('Method not allowed', { status: 405, headers: { ...HEADERS, Allow: 'GET' } });
      }
      const url = new URL(request.url);
      const path = url.pathname;
      if (path === '/health') {
        return new Response('ok', { status: 200, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } });
      }
      if (path === '/status' || path === '/') {
        const nowMs = nowFn();
        const state = await loadState(env);
        if (path === '/status') {
          return new Response(JSON.stringify(buildStatus(state, env, nowMs)), {
            status: 200,
            headers: { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
          });
        }
        return new Response(renderPage(state, env, nowMs), {
          status: 200,
          headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('Not found', { status: 404, headers: HEADERS });
    },

    async scheduled(event: ScheduledEventLike, env: WorkerEnv, ctx?: ExecutionContextLike): Promise<void> {
      const work = runRound(env, false, event.scheduledTime ?? nowFn());
      if (ctx) ctx.waitUntil(work);
      else await work;
    },
  };
}

const defaultWorker = createLightWorker();
export default defaultWorker;
