/**
 * «الروبوتات الخفيفة» — the robots that only ask the live site a question, written so they can live on a small box
 * (Northflank Sandbox: 0.5 vCPU / 1 GB) instead of GitHub Actions.
 *
 * Why these and not the others: everything in `scripts/robots/` runs a full copy of the site (bun install, its own
 * clone, a TypeScript runner) — that needs about a gigabyte and a real CPU, so it belongs on a real server, not on a
 * $12 box. A robot that does `GET /api/health` and writes one line needs nothing installed at all: this file has no
 * imports, and `probeOne` takes its `fetch` from the caller so every decision is testable without a network.
 *
 * The point (owner's request, 2026-10-20): GitHub Actions was suspended once for *frequency*. A watchdog that only
 * watches must not depend on the platform it watches — and must not spend that platform's minutes doing it.
 */

/** One question to the site, and what a healthy answer looks like. */
export interface Check {
  /** Short name, as the owner reads it on the status page. */
  name: string;
  /** Path on the site (`/api/health`, `/sitemap.xml` …). */
  path: string;
  /** HTTP status the site must answer with. */
  status: number;
  /** The answer must be JSON with this value at this dotted path (e.g. `status` = `ok`). */
  json?: { field: string; is: string };
  /** The body must contain this text (an HTML page, a sitemap line). */
  contains?: string;
  /** The body must be at least this long — a 200 with an empty body is not a working page. */
  minBytes?: number;
  /** This check's own words for a status that means something specific here (overrides the general table). */
  whyAr?: Record<number, string>;
}

export interface Job {
  id: string;
  nameAr: string;
  /** How often it runs, in minutes. Every job here is a handful of HTTPS requests. */
  everyMin: number;
  checks: Check[];
  /** A robot paused on purpose (the owner's switch) is skipped, never failed. */
  off?: boolean;
}

/**
 * The light robots. Each one is a promise about the live site that a person would otherwise have to check by hand,
 * and that today is either checked once a day (`live-smoke`) or not at all.
 */
export const JOBS: readonly Job[] = [
  {
    id: 'site', nameAr: 'الموقع نفسه', everyMin: 10,
    checks: [
      { name: 'واجهة الصحة', path: '/api/health', status: 200, json: { field: 'status', is: 'ok' } },
      { name: 'الصفحة الرئيسية', path: '/', status: 200, contains: '<html', minBytes: 2_000 },
    ],
  },
  {
    id: 'store', nameAr: 'المتجر والمنتجات', everyMin: 30,
    checks: [
      // The store answers `products` (one catalog for every client) — an empty list is the alarm, not a 200.
      { name: 'قائمة المنتجات', path: '/api/products', status: 200, json: { field: 'products', is: 'array' } },
    ],
  },
  {
    id: 'payments', nameAr: 'طرق الدفع', everyMin: 60,
    checks: [
      // The owner hides a method by turning it off: `enabled: false` is a healthy answer, «مش راد» is not.
      { name: 'إعدادات الدفع', path: '/api/store/payments', status: 200, json: { field: 'enabled', is: 'boolean' } },
    ],
  },
  {
    id: 'community', nameAr: 'مساحة شاهين', everyMin: 60,
    checks: [
      { name: 'حالة المساحة', path: '/api/community/status', status: 200, json: { field: 'enabled', is: 'boolean' } },
    ],
  },
  {
    id: 'fence', nameAr: 'باب الإدارة', everyMin: 120,
    checks: [
      // No key on purpose: the admin door must refuse a stranger. `SHAM_ADMIN_TOKEN` unset is its own answer.
      {
        name: 'الباب مقفول على الغريب', path: '/api/admin/overview', status: 401,
        whyAr: {
          200: 'مفتوح للغريب — لازم يتراجع فورًا', 503: 'رمز الإدارة مش متظبط على السيرفر',
          429: 'بيرفض بس لأنه بيحدّ الطلبات — مش تأكيد إن الباب مقفول',
        },
      },
    ],
  },
  {
    id: 'sitemap', nameAr: 'خريطة الموقع', everyMin: 360,
    checks: [
      { name: 'الخريطة موجودة', path: '/sitemap.xml', status: 200, contains: '<urlset', minBytes: 10_000 },
    ],
  },
] as const;

export const jobOf = (id: string): Job | undefined => JOBS.find((j) => j.id === id);

/** The jobs that must run in (from, to] — each at most once, so a long outage never queues a backlog. */
export function dueJobs(from: number, to: number, jobs: readonly Job[] = JOBS): Job[] {
  return jobs.filter((j) => !j.off && Math.floor(from / (j.everyMin * 60_000)) !== Math.floor(to / (j.everyMin * 60_000)));
}

export interface CheckResult { name: string; ok: boolean; detailAr: string }
export interface JobResult {
  id: string;
  nameAr: string;
  ok: boolean;
  checks: CheckResult[];
  /** One line for the owner: what is wrong, in Arabic, or that everything answered. */
  noteAr: string;
  at: string;
  ms: number;
}

/** «الرد مش JSON» is a different problem from «الموقع مش راد» — the owner's fix is different too. */
const AR: Record<number, string> = {
  401: 'بيرفض الغريب — وده الصح', 403: 'بيرفض', 404: 'مش موجود', 429: 'بيحدّ الطلبات',
  500: 'السيرفر وقع', 502: 'بوابة النشر مش لاقية السيرفر', 503: 'السيرفر مش جاهز', 504: 'السيرفر اتأخر',
};
const whyStatus = (got: number, want: number) => `رد ${got}${AR[got] ? ` (${AR[got]})` : ''} بدل ${want}`;

/** The dotted value of a JSON body (one level is all these answers need). */
function readField(body: unknown, field: string): unknown {
  return field.split('.').reduce<unknown>((v, k) => (v && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined), body);
}

export interface ProbeDeps {
  /** Injected: the tests never touch the network. */
  fetch: typeof fetch;
  /** The site's origin, e.g. https://sham-perfume-49bf.vercel.app */
  origin: string;
  /** Per-request ceiling. */
  timeoutMs?: number;
}

/** Runs one check. Never throws: a failure is an answer with a reason. */
export async function runCheck(check: Check, deps: ProbeDeps): Promise<CheckResult> {
  const url = `${deps.origin.replace(/\/$/, '')}${check.path}`;
  let response: Response;
  try {
    response = await deps.fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(deps.timeoutMs ?? 15_000),
      headers: { 'User-Agent': 'sham-light-robots', Accept: '*/*' },
    });
  } catch (error) {
    const name = (error as Error)?.name;
    return { name: check.name, ok: false, detailAr: name === 'TimeoutError' ? 'الموقع اتأخر ومردّش في الوقت' : 'الموقع مش راد خالص' };
  }
  if (response.status !== check.status) {
    const own = check.whyAr?.[response.status];
    return { name: check.name, ok: false, detailAr: own || whyStatus(response.status, check.status) };
  }
  let text = '';
  try { text = await response.text(); } catch { text = ''; }
  // A 200 with an empty body is not a working page (seen on a deploy that answered before its files existed).
  if (check.minBytes && text.length < check.minBytes) {
    return { name: check.name, ok: false, detailAr: `رد ${response.status} بس الرد قصير أوي (${text.length} حرف) — الصفحة مش كاملة` };
  }
  if (check.json) {
    let body: unknown;
    try { body = JSON.parse(text); } catch { return { name: check.name, ok: false, detailAr: 'الرد مش JSON — غالبًا صفحة خطأ' }; }
    const value = readField(body, check.json.field);
    // `array` = a list with at least one row (an empty catalog is a broken storefront, not a quiet one);
    // `boolean` = a real true/false; anything else is compared as text (`status` = `ok`).
    const ok = check.json.is === 'array' ? Array.isArray(value) && value.length > 0
      : check.json.is === 'boolean' ? typeof value === 'boolean'
        : String(value) === check.json.is;
    if (!ok) return { name: check.name, ok: false, detailAr: `مفيش «${check.json.field}» بالشكل المتوقع` };
  }
  if (check.contains && !text.includes(check.contains)) {
    return { name: check.name, ok: false, detailAr: `الرد مفيهوش «${check.contains}» — يمكن الصفحة اتغيرت` };
  }
  return { name: check.name, ok: true, detailAr: 'تمام' };
}

/** Runs a whole job (its checks together: a store that is slow must not look like a dead site). */
export async function runJob(job: Job, deps: ProbeDeps, now = new Date()): Promise<JobResult> {
  const started = Date.now();
  const checks = await Promise.all(job.checks.map((c) => runCheck(c, deps)));
  const bad = checks.filter((c) => !c.ok);
  return {
    id: job.id, nameAr: job.nameAr, ok: bad.length === 0, checks,
    noteAr: bad.length ? bad.map((c) => `${c.name}: ${c.detailAr}`).join(' — ') : 'كله تمام',
    at: now.toISOString(), ms: Date.now() - started,
  };
}

/** What the status page says when the box itself has not run anything yet. */
export const NOTHING_YET = 'لسه مفيش فحص — السيرفر لسه بيقوم';
