/**
 * «شغّل روبوت دلوقتي» — the owner starts a robot from his own panel, without opening GitHub.
 *
 * The robots' timetables were taken off GitHub in 2026-11 (docs/ROBOT_DISTRIBUTION.md): the owner's commitment to
 * Support is that Actions only builds, tests and deploys. So a robot that must run *now* is started by a person —
 * and that person should not have to find the right workflow among forty files.
 *
 * This wraps GitHub's own dispatch API. A workflow that is missing from ALLOWED cannot be started here even with a
 * valid token: the list is the whole security model, and it is short on purpose — the owner's own control room opens
 * PRs and merges code, so letting the panel start `owner-control` or `pages` would turn a stolen admin token into a
 * way to push anything.
 */
import type { Request } from 'express';

export interface DispatchOptions {
  /** The owner's fine-grained token: Actions read-only is enough (the repository is verified by the token itself). */
  token?: string;
  repo?: string;
  /** Injected in tests. */
  fetch?: typeof fetch;
}

/**
 * Robots the owner may start by hand: the monitoring and maintenance ones. Deliberately absent are
 * `owner-control.yml` (applies code), `pages.yml` (deploys), and every robot that reads other websites — those are
 * the ones the commitments govern, so they keep their own workflow's manual button and nothing else.
 */
export const ALLOWED = [
  'shaheen-patrol.yml',
  'shaheen-council.yml',
  'shaheen-precheck.yml',
  'shaheen-catalog-review.yml',
  'shaheen-languages.yml',
  'shaheen-doctor.yml',
  'shaheen-service.yml',
  'live-smoke.yml',
  'product-pages-check.yml',
] as const;

export type AllowedRobot = typeof ALLOWED[number];
export const isAllowed = (workflow: string): workflow is AllowedRobot => (ALLOWED as readonly string[]).includes(workflow);

/** The shift the patrol may be given, exactly as its own `workflow_dispatch` input accepts it. */
const SHIFTS = ['auto', '0', '1', '2', 'all'] as const;
export type Shift = typeof SHIFTS[number];
export const isShift = (v: unknown): v is Shift => typeof v === 'string' && (SHIFTS as readonly string[]).includes(v);

export interface DispatchResult { ok: boolean; status: number; workflow?: string; error?: string }

const api = (repo: string, workflow: string) =>
  `https://api.github.com/repos/${repo}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`;

/**
 * Starts one robot on `main`. Inputs are narrowed to what that robot's workflow declares — the patrol's shift is the
 * only one the owner can choose today, and an unknown string would make GitHub answer 422 with a message nobody can
 * read, so it is refused here with one he can.
 */
export async function dispatchRobot(
  workflow: string,
  opts: DispatchOptions & { ref?: string; shift?: unknown } = {},
): Promise<DispatchResult> {
  if (!isAllowed(workflow)) return { ok: false, status: 400, error: 'ROBOT_NOT_ALLOWED' };
  if (!opts.token) return { ok: false, status: 503, error: 'GITHUB_TOKEN_MISSING' };
  const ref = opts.ref || 'main';
  const inputs: Record<string, string> = {};
  if (workflow === 'shaheen-patrol.yml' && opts.shift !== undefined) {
    if (!isShift(opts.shift)) return { ok: false, status: 400, error: 'BAD_SHIFT' };
    inputs.shift = opts.shift;
  }
  const doFetch = opts.fetch || fetch;
  try {
    const response = await doFetch(api(opts.repo || 'spculculat-oss/Sham-Perfume', workflow), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${opts.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
        'User-Agent': 'sham-perfume-admin',
      },
      body: JSON.stringify({ ref, ...(Object.keys(inputs).length ? { inputs } : {}) }),
    });
    // GitHub answers 204 with an empty body when the run was queued.
    if (response.status === 204) return { ok: true, status: 202, workflow };
    if (response.status === 404) return { ok: false, status: 404, error: 'WORKFLOW_NOT_FOUND' };
    if (response.status === 401 || response.status === 403) return { ok: false, status: 403, error: 'TOKEN_REFUSED' };
    if (response.status === 422) return { ok: false, status: 422, error: 'BAD_INPUTS' };
    return { ok: false, status: 502, error: `GITHUB_${response.status}` };
  } catch {
    return { ok: false, status: 502, error: 'GITHUB_UNREACHABLE' };
  }
}

/** The robots, with what the panel needs to draw a button: its Arabic name and whether it may be started here. */
export function robotButtons(names: Record<string, string> = {}) {
  return ALLOWED.map((workflow) => ({
    workflow,
    nameAr: names[workflow] || workflow,
    hasShift: workflow === 'shaheen-patrol.yml',
  }));
}

/** A short, plain-Arabic reason for the panel (never GitHub's raw message, which names internal paths). */
export const REASON_AR: Record<string, string> = {
  ROBOT_NOT_ALLOWED: 'الروبوت ده مش متاح للتشغيل من هنا',
  GITHUB_TOKEN_MISSING: 'مفتاح GitHub مش متظبط على السيرفر — ضيفه في إعدادات Vercel باسم ROBOTS_GITHUB_TOKEN',
  WORKFLOW_NOT_FOUND: 'جيتهاب مالقاش الروبوت ده — يمكن اسمه اتغير',
  TOKEN_REFUSED: 'مفتاح GitHub مرفوض — صلاحياته أو إنه خلص',
  BAD_INPUTS: 'قيمة الوردية غلط',
  BAD_SHIFT: 'اختار وردية من: auto أو 0 أو 1 أو 2 أو all',
  GITHUB_UNREACHABLE: 'مش قادر أوصل جيتهاب دلوقتي — جرب تاني',
  // GitHub answered something we did not expect (500, 429, a gateway error). The number is hidden from the owner on
  // purpose: it means nothing to him, and it would name an internal path if we passed GitHub's own message through.
  GITHUB_502: 'جيتهاب رد بخطأ غير متوقع — جرب تاني بعد شوية',
};

/** Body → options, without trusting anything the browser sent beyond these two names. */
export const dispatchOptionsFrom = (body: unknown, env: Record<string, string | undefined>) => {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  return {
    workflow: typeof b.workflow === 'string' ? b.workflow.trim() : '',
    shift: b.shift,
    token: (env.ROBOTS_GITHUB_TOKEN || env.GITHUB_TOKEN || '').trim(),
    repo: (env.SHAM_REPO || 'spculculat-oss/Sham-Perfume').trim(),
  };
};

/** Narrow view for the response: what was asked, what happened, and why in Arabic. Never the token. */
export const publicDispatch = (r: DispatchResult, req?: Request) => ({
  ok: r.ok,
  workflow: r.workflow,
  ...(r.error ? { error: r.error, reasonAr: REASON_AR[r.error] || 'حصل خطأ' } : { reasonAr: 'الروبوت اشتغل' }),
  ...(req ? { requestedAt: new Date().toISOString() } : {}),
});
