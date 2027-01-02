/**
 * «مين شغال دلوقتي» — the live layer of the operations map: which bot is running right now, which one is stopped
 * (and why), which one waits for its turn (and when), and which scenario (journey) is moving through the tools.
 *
 * Pure and browser-safe. The admin map (src/admin/ShaheenOpsMapPanel.tsx) feeds it the latest GitHub Actions runs of
 * the public repository (read without any key) and falls back to the pre-meeting check for bots whose last run is
 * older than the live list. Schedules are copied from .github/workflows/*.yml — tests/opsLive.test.ts fails when they
 * drift apart.
 */
import { BOTS, botOf, type Bot, type BotId } from './shaheenOrg';
import { JOURNEYS, type Journey } from './opsMap';
import type { OwnerControls } from './ownerAuthority';
import type { StateOrders } from './platformState';

// ── Schedules (UTC cron) and the other triggers ──────────────────────────────────────────────────────────────
/**
 * The robots' timetables (UTC cron). Since 2026-11 they run on the robots' own server (the owner's Ubuntu machine,
 * with a Hugging Face Space and Render as fallbacks) (scripts/robots, docs/ROBOT_DISTRIBUTION.md):
 * GitHub Actions only builds, tests and deploys the site, so a
 * timetable listed here but not in GITHUB_SCHEDULES does not run on GitHub (see OFF_GITHUB).
 */
export const SCHEDULES: Record<string, string[]> = {
  'aistudio-bridge.yml': ['7,37 * * * *'],
  'live-smoke.yml': ['0 6 * * *'],
  'platform-census.yml': ['15 */6 * * *'],
  'platform-state.yml': ['27 * * * *'],
  'product-pages-check.yml': ['50 5 * * *'],
  'shaheen-council.yml': ['15 8 * * *'],
  'shaheen-discover.yml': ['17 */6 * * *'],
  'shaheen-doctor.yml': ['*/10 * * * *'],
  'shaheen-finance.yml': ['15 3 * * *'],
  'shaheen-finance-shield.yml': ['35 */6 * * *'],
  'shaheen-catalog-review.yml': ['23 6 * * *'],
  'shaheen-import.yml': ['37 */2 * * *'],
  'shaheen-trade.yml': ['47 5 * * *'],
  'shaheen-weave.yml': ['41 5 * * *'],
  'shaheen-carriers.yml': ['13 0,6,12,18 * * *'],
  'shaheen-synapse.yml': ['27 */3 * * *'],
  'shaheen-mind.yml': ['41 4 * * *'],
  'shaheen-inventory.yml': ['5 */6 * * *'],
  'shaheen-lab.yml': ['20 6 * * *'],
  'shaheen-localization.yml': ['41 9 * * *'],
  'shaheen-scent.yml': ['17 4 * * *'],
  'shaheen-senses.yml': ['13 0,6,12,18 * * *'],
  'shaheen-brain.yml': ['20 3 * * 5'],
  'shaheen-languages.yml': ['11 9 * * *', '11 21 * * *'],
  'shaheen-maneuver.yml': ['41 1,7,13,19 * * *'],
  'shaheen-manus.yml': ['0 7 * * *', '15 5 * * 3,6', '30 9 * * 1,4'],
  'shaheen-news.yml': ['7 3,15 * * *'],
  'shaheen-patrol.yml': ['52 * * * *'],
  'shaheen-precheck.yml': ['10 6 * * *'],
  'shaheen-school-clock.yml': ['47 * * * *'],
  'shaheen-service.yml': ['3 */6 * * *'],
  'shaheen-seo.yml': ['23 */6 * * *'],
  'shaheen-sales.yml': ['33 */6 * * *'],
};
/** The cron lines still in .github/workflows — exactly as in the files (a daily check of the live site only). */
export const GITHUB_SCHEDULES: Record<string, string[]> = {
  'live-smoke.yml': ['0 6 * * *'],
};
/** Robots whose timetable no longer runs on GitHub: they run on the robots' server instead. */
export const OFF_GITHUB: ReadonlySet<string> = new Set(Object.keys(SCHEDULES).filter((f) => !GITHUB_SCHEDULES[f]));

// ── The robots' server (the owner's Ubuntu machine; a Hugging Face Space and Render as fallbacks) ────────────
const cleanUrl = (raw: unknown): string => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'https:' ? url.origin : '';
  } catch { return ''; }
};
/**
 * Where the robots' server may answer, in order: an optional address for the owner's Ubuntu machine
 * (`VITE_ROBOTS_SERVER_URL` at build time, when he exposes it through a domain or tunnel), then the free
 * Hugging Face Space «sham3331/sham-robots» (docs/HUGGINGFACE_ROBOTS.md), then Render (render.yaml).
 * A local Ubuntu machine with no public address needs none: its results reach the site in the daily
 * snapshot commit on main, which the map reads from GitHub. Read-only, no key, no personal data.
 */
export const DEFAULT_ROBOTS_SERVER_URLS: readonly string[] = ['https://sham3331-sham-robots.hf.space', 'https://sham-robots.onrender.com'];
export const robotsServerUrls = (override?: unknown): readonly string[] => {
  const own = cleanUrl(override);
  return own ? [own, ...DEFAULT_ROBOTS_SERVER_URLS] : [...DEFAULT_ROBOTS_SERVER_URLS];
};
// `import.meta.env` is Vite's, and this file is also read by Node (the tests and the robots' server), where it does
// not exist — so it is read through a local shape instead of the bundle-only type.
const buildEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
export const ROBOTS_SERVER_URLS = robotsServerUrls(buildEnv?.VITE_ROBOTS_SERVER_URL);
export const ROBOTS_SERVER_URL = ROBOTS_SERVER_URLS[0];

// ── «فحوصات الموقع الخفيفة» (Cloudflare Workers or Northflank, scripts/light) ──────────────────────────────
/**
 * The light check runner's address, when the owner has deployed one: `VITE_LIGHT_ROBOTS_URL` at build time
 * (Vercel → Environment Variables, then a redeploy), e.g. a `workers.dev` URL. Empty = no runner configured.
 * It answers the same `/status` shape, so its check runs can join the live activity data without a key.
 */
export const LIGHT_ROBOTS_URL = cleanUrl(buildEnv?.VITE_LIGHT_ROBOTS_URL);
/** The read-only site-check ids returned by scripts/light; these are separate from the owner-controlled BOTS workflows. */
export const LIGHT_JOBS: readonly string[] = ['site', 'store', 'payments', 'community', 'fence', 'sitemap'];
/** One robot run on the server, as its /status page lists it. */
export interface RobotServerRun {
  id: number; workflow: string; status: 'queued' | 'in_progress' | 'completed';
  conclusion: 'success' | 'failure' | 'skipped' | 'timed_out' | 'cancelled' | null;
  trigger: 'schedule' | 'rerun' | 'boot'; createdAt: string; startedAt?: string; updatedAt: string;
  /** The step running now (or the step that failed). */
  step?: string; failedStep?: string; errors?: string[];
  /** Steps left out because the server is too small for them (heavy), or why the whole run was skipped. */
  skipped?: string[]; noteAr?: string;
}
export interface RobotServerStatus {
  ok: boolean; startedAt: string; at: string; heavy: boolean;
  runs: RobotServerRun[]; queue: string[];
  snapshot: { lastAt?: string; lastSha?: string; pending: number; nextAt?: string; error?: string };
}
/** The server's runs in the shape of GitHub's runs, newest first — so the live map reads both the same way. */
export function serverRunsAsGh(status: Pick<RobotServerStatus, 'runs'> | undefined, url = ROBOTS_SERVER_URL): GhRun[] {
  return (status?.runs || []).map((r) => ({
    id: r.id, name: r.workflow, path: `.github/workflows/${r.workflow}`, event: r.trigger === 'rerun' ? 'repository_dispatch' : 'schedule',
    status: r.status, conclusion: r.conclusion, created_at: r.createdAt, updated_at: r.updatedAt, run_started_at: r.startedAt,
    html_url: `${url}/status`, head_branch: 'main', display_title: r.noteAr || r.step || r.workflow,
  })).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}
/** GitHub's runs and the server's together, newest first (the map keeps the newest run of each robot). */
export const mergeRuns = (github: GhRun[], server: GhRun[]): GhRun[] =>
  [...github, ...server].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

/** What starts a workflow that has no timetable (or also starts it besides the timetable). */
export const TRIGGERS_AR: Record<string, string> = {
  'pages.yml': 'بيشتغل مع كل تحديث للموقع',
  'aistudio-intake.yml': 'بيشتغل بعد كل نشر للموقع',
  'product-pages-check.yml': 'وكمان بعد كل نشر للموقع',
  'journeys-visual.yml': 'بيشتغل بعد كل نشر للموقع، وعلى فروع التطوير عند لمس ملفات الفحص',
  'aistudio-zip.yml': 'بيشتغل لما يوصل ملف من الاستوديو',
  'shaheen-inspect.yml': 'بيشتغل لما حد يطلبه',
  'shaheen-keys.yml': 'بيشتغل مع كل تحديث للموقع',
  'shaheen-manus.yml': 'وكمان بعد الفحص الشامل',
  'owner-control.yml': 'بيشتغل لما صاحب الموقع يدّي أمر من حسابه، أو يوافق على تعديل من غرفة شاهين',
};

const field = (spec: string, min: number, max: number): Set<number> => {
  const out = new Set<number>();
  for (const part of spec.split(',')) {
    const [range, stepRaw] = part.split('/');
    const step = stepRaw ? Number(stepRaw) : 1;
    const [a, b] = range === '*' ? [min, max] : range.includes('-') ? range.split('-').map(Number) : [Number(range), stepRaw ? max : Number(range)];
    for (let v = a; v <= b; v += step) out.add(v);
  }
  return out;
};
/** The next time (after `now`) a UTC cron expression fires — minute, hour, day of month, month, day of week. */
export function nextCron(cron: string, now: number): number {
  const [mi, ho, dom, mon, dow] = cron.trim().split(/\s+/);
  const M = field(mi, 0, 59); const H = field(ho, 0, 23); const D = field(dom, 1, 31); const MO = field(mon, 1, 12); const W = field(dow, 0, 6);
  let t = Math.floor(now / 60_000) * 60_000 + 60_000;
  for (let i = 0; i < 60 * 24 * 8; i++, t += 60_000) {
    const d = new Date(t);
    if (M.has(d.getUTCMinutes()) && H.has(d.getUTCHours()) && D.has(d.getUTCDate()) && MO.has(d.getUTCMonth() + 1) && W.has(d.getUTCDay())) return t;
  }
  return NaN;
}
export const nextRunOf = (workflow: string | undefined, now: number): number | undefined => {
  const times = (workflow && SCHEDULES[workflow] || []).map((c) => nextCron(c, now)).filter(Number.isFinite);
  return times.length ? Math.min(...times) : undefined;
};

// ── Live runs ────────────────────────────────────────────────────────────────────────────────────────────────
/** The fields used from GitHub's «list workflow runs» answer. */
export interface GhRun {
  id: number; name?: string; path: string; event: string; status: string; conclusion: string | null;
  created_at: string; updated_at: string; run_started_at?: string; html_url: string; head_branch?: string; display_title?: string;
}
export interface GhJob { name: string; status: string; conclusion: string | null; steps?: { name: string; status: string; conclusion: string | null; number: number }[] }
export interface GhWorkflow { path: string; state: string }

export const ACTIVE = new Set(['in_progress', 'queued', 'waiting', 'requested', 'pending']);
const fileOf = (path: string) => path.split('/').pop()?.replace(/@.*$/, '') || path;

/** The newest run of every workflow on main (the list comes newest first). */
export function latestByWorkflow(runs: GhRun[]): Record<string, GhRun> {
  const out: Record<string, GhRun> = {};
  for (const r of runs) {
    if (r.head_branch && r.head_branch !== 'main') continue;
    const f = fileOf(r.path);
    if (!out[f]) out[f] = r;
  }
  return out;
}
/** The newest finished run of every workflow (skipped runs did no work and say nothing). */
export function lastFinishedByWorkflow(runs: GhRun[]): Record<string, GhRun> {
  const out: Record<string, GhRun> = {};
  for (const r of runs) {
    if ((r.head_branch && r.head_branch !== 'main') || r.status !== 'completed' || r.conclusion === 'skipped') continue;
    const f = fileOf(r.path);
    if (!out[f]) out[f] = r;
  }
  return out;
}

export const EVENT_AR: Record<string, string> = {
  schedule: 'في ميعاده', push: 'بعد تحديث للموقع', workflow_run: 'بعد ما أداة تانية خلصت', workflow_dispatch: 'تشغيل يدوي',
  pull_request: 'لمراجعة تعديل جديد', repository_dispatch: 'بطلب من أداة تانية',
};

/** «الخطوة الحالية»: the running step of a running job (number of steps done / all). */
export function currentStep(jobs: GhJob[]): { job: string; step?: string; done: number; total: number } | undefined {
  const job = jobs.find((j) => j.status === 'in_progress') || jobs.find((j) => ACTIVE.has(j.status));
  if (!job) return undefined;
  const steps = job.steps || [];
  const now = steps.find((s) => s.status === 'in_progress') || steps.find((s) => s.status !== 'completed');
  return { job: job.name, step: now?.name, done: steps.filter((s) => s.status === 'completed').length, total: steps.length };
}

// ── Each bot's live state ─────────────────────────────────────────────────────────────────────────────────────
/** `paused`: stopped on purpose — by the owner, by «دولة المنصة», or by the emergency brake (not a fault). */
export type LiveState = 'running' | 'queued' | 'paused' | 'stopped' | 'waiting' | 'ondemand' | 'unknown';
export type PausedBy = 'owner' | 'state' | 'frozen' | 'unreachable';
export interface BotLive {
  id: BotId;
  state: LiveState;
  /** One plain-Arabic line: what it does now / why it stopped / when it runs next. */
  noteAr: string;
  since?: string;
  next?: string;
  run?: { id: number; url: string; event: string; startedAt: string };
  pausedBy?: PausedBy;
}
/** What the pre-meeting check last saw (fallback for bots whose last run is older than the live list). */
export interface FallbackRun { conclusion: string | null; status: string; at: string; url?: string }

const ON_DEMAND_AR: Partial<Record<BotId, string>> = {
  chat: 'بيشتغل لما زائر يسأل شاهين', store_advisor: 'بيشتغل لما زائر يطلب ترشيح', legal: 'قراراته سارية طول الوقت',
  contracts: 'بيشتغل لما حد من الفريق يجهز رسالة تعاون', admin_agent: 'بيشتغل لما الإدارة تطلب', design_expert: 'بيشتغل مع مراجعات التصميم',
  workspace_dev: 'بيطوّر واجهة مساحة شاهين والعرض الحي للمعلومات',
};
const hours = (iso: string, now: number) => (now - Date.parse(iso)) / 3_600_000;

export function botLive(bot: Bot, input: { latest: Record<string, GhRun>; finished: Record<string, GhRun>; workflows?: GhWorkflow[]; fallback?: FallbackRun; now: number; pausedBy?: PausedBy; onRobotServer?: boolean; lightServer?: boolean }): BotLive {
  const { now } = input;
  const wf = bot.workflow;
  if (!wf) return { id: bot.id, state: 'ondemand', noteAr: ON_DEMAND_AR[bot.id] || 'بيشتغل عند الطلب' };
  const nextAt = nextRunOf(wf, now);
  const next = nextAt ? new Date(nextAt).toISOString() : undefined;
  const disabled = input.workflows?.find((w) => fileOf(w.path) === wf && w.state !== 'active');
  if (disabled) return { id: bot.id, state: 'stopped', noteAr: 'متوقفة: التشغيل الآلي بتاعها اتقفل', next: undefined };
  // «الروبوتات الخفيفة»: the watchdog robots now run on a small box of the owner's (scripts/light), not on GitHub —
  // their next turn comes from that box's timetables, and none of them pretends to be waiting for a GitHub schedule.
  if (LIGHT_JOBS.includes(wf.replace(/\.yml$/, ''))) {
    const turn = nextRunOf(wf, now);
    return {
      id: bot.id, state: 'waiting', next: turn ? new Date(turn).toISOString() : undefined,
      noteAr: input.onRobotServer || input.lightServer ? 'شغالة على سيرفر الروبوتات الخفيفة — مش على جيتهاب'
        : 'شغالة على سيرفر الروبوتات الخفيفة (الخريطة مش شايفاه دلوقتي)',
    };
  }

  const live = input.latest[wf];
  if (live && ACTIVE.has(live.status)) {
    const startedAt = live.run_started_at || live.created_at;
    return {
      id: bot.id, state: live.status === 'in_progress' ? 'running' : 'queued', since: startedAt, next,
      noteAr: live.status === 'in_progress' ? `شغالة دلوقتي (${EVENT_AR[live.event] || live.event})` : 'في الطابور، هتبدأ حالاً',
      run: { id: live.id, url: live.html_url, event: live.event, startedAt },
    };
  }
  // Paused on purpose: its gate stops it before any work (a run already going finishes first, shown above).
  if (input.pausedBy) {
    return { id: bot.id, state: 'paused', pausedBy: input.pausedBy, noteAr: PAUSED_AR[input.pausedBy] };
  }
  // Its timetable runs on the robots' own server (the owner's local Ubuntu box, with HF Space / Render as backups).
  // When none of those public addresses answers, the map cannot see the server — it is NOT an order to stop.
  if (OFF_GITHUB.has(wf) && !input.onRobotServer) {
    return { id: bot.id, state: 'waiting', pausedBy: 'unreachable', noteAr: PAUSED_AR.unreachable, next };
  }
  const done = input.finished[wf];
  const last: FallbackRun | undefined = done ? { conclusion: done.conclusion, status: done.status, at: done.updated_at, url: done.html_url }
    : input.fallback?.status === 'completed' && input.fallback.conclusion !== 'skipped' ? input.fallback : undefined;
  const trigger = TRIGGERS_AR[wf];
  if (!last) return { id: bot.id, state: 'unknown', noteAr: next ? 'لسه ماشتغلتش — أول دور ليها في ميعادها' : trigger || 'لسه ماشتغلتش', next };
  if (last.conclusion === 'failure' || last.conclusion === 'timed_out' || last.conclusion === 'cancelled' || last.conclusion === 'startup_failure') {
    const why = last.conclusion === 'timed_out' ? 'خلص وقتها قبل ما تكمل' : last.conclusion === 'cancelled' ? 'آخر تشغيل اتلغى' : 'آخر تشغيل فشل';
    return { id: bot.id, state: 'stopped', since: last.at, next, noteAr: `واقفة: ${why}${next ? ' — هتحاول تاني في ميعادها' : ''}` };
  }
  if (bot.everyHours && SCHEDULES[wf] && hours(last.at, now) > bot.everyHours * 2) {
    return { id: bot.id, state: 'stopped', since: last.at, next, noteAr: `واقفة: متأخرة (آخر تشغيل من ${Math.round(hours(last.at, now))} ساعة)` };
  }
  return { id: bot.id, state: 'waiting', since: last.at, next, noteAr: next ? 'خلصت شغلها بنجاح ومستنية دورها' : `خلصت شغلها بنجاح — ${trigger || 'بتشتغل عند الطلب'}` };
}

export const PAUSED_AR: Record<PausedBy, string> = {
  owner: 'موقوف بأمر صاحب الموقع', state: 'موقوف بأمر دولة المنصة', frozen: 'موقوف: فرامل الطوارئ شغالة (كل الروبوتات واقفة)',
  unreachable: 'شغّال على سيرفر الروبوتات (أوبونتو المحلي) — الخريطة مش شايفاها من برّه، ونتايجها بتنزل في اللقطة اليومية',
};
/** Who stopped a bot on purpose: its workflow's gate stops it when any robot sharing that workflow is paused. */
export function pausedByOf(bot: Bot, controls?: OwnerControls, stateOrders?: StateOrders): PausedBy | undefined {
  if (!bot.workflow) return undefined;
  if (controls?.frozen) return 'frozen';
  const together = BOTS.filter((b) => b.workflow === bot.workflow).map((b) => b.id as string);
  if (controls && together.some((id) => controls.paused.includes(id as BotId))) return 'owner';
  if (stateOrders && together.some((id) => stateOrders.paused.includes(id))) return 'state';
  return undefined;
}

export function allLive(input: { runs: GhRun[]; workflows?: GhWorkflow[]; fallback?: Partial<Record<BotId, FallbackRun>>; now: number; controls?: OwnerControls; stateOrders?: StateOrders; onRobotServer?: boolean; lightServer?: boolean }): BotLive[] {
  const latest = latestByWorkflow(input.runs); const finished = lastFinishedByWorkflow(input.runs);
  return BOTS.map((b) => botLive(b, { latest, finished, workflows: input.workflows, fallback: input.fallback?.[b.id], now: input.now, pausedBy: pausedByOf(b, input.controls, input.stateOrders), onRobotServer: input.onRobotServer, lightServer: input.lightServer }));
}

// ── «بيعمل إيه دلوقتي» in plain Arabic ───────────────────────────────────────────────────────────────────────
/** A workflow step's name (English, from the workflow file) as a short Arabic phrase; undefined when unknown. */
const STEP_AR: [RegExp, string][] = [
  [/^set up job$/i, 'بيبدأ ويجهّز نفسه'],
  [/^(post |complete job)/i, 'بيخلّص ويقفل'],
  [/owner'?s switch|may this robot run|gate/i, 'بيسأل مفتاح صاحب الموقع ودولة المنصة'],
  [/checkout|check out|read the owner/i, 'بيجيب آخر نسخة من الموقع'],
  [/set ?up (node|pinned bun|bun)|node\.js|setup-node|setup-bun/i, 'بيجهّز أدوات التشغيل'],
  [/install|dependencies/i, 'بيجهّز المكتبات'],
  [/cache/i, 'بيجهّز الملفات المحفوظة'],
  [/lint|type ?check/i, 'بيراجع الكود'],
  [/\btests?\b|smoke|check/i, 'بيفحص ويختبر'],
  [/build/i, 'بيبني الموقع'],
  [/deploy|pages/i, 'بينشر الموقع'],
  [/publish|save|commit|push/i, 'بيحفظ نتيجة شغله على الموقع'],
  [/upload|artifact/i, 'بيرفع الملفات'],
  [/vote|decide/i, 'الأعضاء بيصوّتوا وبيقرروا'],
  [/import|scout|discover|fetch|collect|bring/i, 'بيجمع البيانات'],
  [/translat|languag/i, 'بيترجم'],
  [/news|lesson/i, 'بيجهّز الأخبار والدروس'],
  [/review|inspect|patrol|audit/i, 'بيراجع ويفحص'],
  [/report|summary|meeting|minutes/i, 'بيكتب التقرير'],
];
export function stepAr(step?: string): string | undefined {
  if (!step) return undefined;
  return STEP_AR.find(([re]) => re.test(step))?.[1];
}
/** The bot's job in one short line (the first clause of its duties). */
export function dutyShort(bot: Bot, max = 110): string {
  const first = bot.dutiesAr.split(/[؛.]\s/)[0].trim();
  return first.length > max ? `${first.slice(0, max - 1).trimEnd()}…` : first;
}

// ── What happened lately ─────────────────────────────────────────────────────────────────────────────────────
export type FeedKind = 'running' | 'queued' | 'success' | 'failed' | 'cancelled';
export interface FeedItem { id: number; at: string; workflow: string; bots: BotId[]; kind: FeedKind; event: string; url: string }
/** The latest runs on main as a log, newest first: who started, who finished well, who failed (skipped runs did nothing). */
export function activityFeed(runs: GhRun[], limit = 15): FeedItem[] {
  const out: FeedItem[] = [];
  for (const r of [...runs].sort((a, b) => b.updated_at.localeCompare(a.updated_at))) {
    if ((r.head_branch && r.head_branch !== 'main') || r.conclusion === 'skipped') continue;
    const workflow = fileOf(r.path);
    const kind: FeedKind = r.status === 'in_progress' ? 'running' : ACTIVE.has(r.status) ? 'queued'
      : r.conclusion === 'success' || r.conclusion === 'neutral' ? 'success' : r.conclusion === 'cancelled' ? 'cancelled' : 'failed';
    out.push({ id: r.id, at: kind === 'running' || kind === 'queued' ? r.run_started_at || r.created_at : r.updated_at, workflow, bots: BOTS.filter((b) => b.workflow === workflow).map((b) => b.id), kind, event: r.event, url: r.html_url });
    if (out.length >= limit) break;
  }
  return out;
}

// ── The scenario moving right now ───────────────────────────────────────────────────────────────────────────
export interface LiveScenario { journey: Journey; step: number; bot: BotId }
/** Every journey with a running step (the first running step of each), the most advanced first. */
export function liveScenarios(live: BotLive[]): LiveScenario[] {
  const running = new Set(live.filter((l) => l.state === 'running' || l.state === 'queued').map((l) => l.id));
  const out: LiveScenario[] = [];
  for (const j of JOURNEYS) {
    const i = j.steps.findIndex((s) => running.has(s.bot));
    if (i >= 0) out.push({ journey: j, step: i, bot: j.steps[i].bot });
  }
  return out.sort((a, b) => b.step - a.step);
}

export const LIVE_ORDER: LiveState[] = ['running', 'queued', 'stopped', 'paused', 'waiting', 'unknown', 'ondemand'];
export const liveName = (id: BotId) => botOf(id)?.nameAr || id;
