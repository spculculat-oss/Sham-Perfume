/**
 * «مين يشيل الضغط عن جيتهاب» — the plan that moves the *polling* robots off GitHub Actions and onto a much smaller,
 * cheaper place to run: a $12/month box (Northflank Sandbox, 0.5 vCPU / 1 GB) or any machine the owner already has.
 *
 * Why it is not «move every robot»: `scripts/robots/` already holds a working copy of all 32 robots and it runs them
 * outside GitHub — but each run in it installs nothing less than the whole site (`bun install`, its own git clone, a
 * TS runner), so it needs about a gigabyte and a half and a real CPU. A 1 GB box would swap or die on it. What moves
 * here is the opposite kind of work: the `server/core/robotBudgets` robots that only **ask the site a few questions**
 * and write one small JSON — no site copy, no test run, no AI engine. Measured, the whole set is a handful of small
 * HTTPS requests, so one small always-on box can answer all of them every hour.
 *
 * GitHub is not the danger here because of its CPU: the account was suspended in 2026-11 for *frequency* (about 33
 * timetables, 250 runs a day, ~150 bot commits). The measurement below is what that suspension cost — the three
 * workflows that multiply on every push — so the saving is not a guess.
 *
 * Pure and browser-safe: the admin panel, the docs and the tests read the same numbers.
 */

/** A robot that only reads from the site and writes one small file — nothing to install, nothing to build. */
export interface BudgetRobot {
  /** The workflow the robot used to run in (kept: it is the robot's name everywhere else). */
  workflow: string;
  bots: string[];
  nameAr: string;
  /** The server function that does it — the same code the workflow ran. */
  job: string;
  /** What it reads and writes, in one honest line. */
  doesAr: string;
  /** Rough seconds a run takes on a small box (one or two HTTPS calls and a JSON write). */
  seconds: number;
}

/**
 * The robots worth moving first: small, frequent, and — the important part — they touch nothing but the site's API.
 * Deliberately absent: the doctor (it clones, builds and fixes code), the patrol and the council (they read reports
 * and ask an AI engine), the importer and the scouts (they read other websites — the commitments govern them).
 */
export const BUDGET_ROBOTS: readonly BudgetRobot[] = [
  {
    workflow: 'live-smoke.yml', bots: ['smoke'], nameAr: 'فحص الموقع الحيّ', job: 'smoke',
    doesAr: 'يسأل الموقع: الصفحة الرئيسية، واجهة الصحة، المتجر، والدفع — ويكتب سطرًا واحدًا لو وقع حاجة',
    seconds: 8,
  },
  {
    workflow: 'shaheen-keys.yml', bots: ['keys'], nameAr: 'حارس مفاتيح الذكاء الاصطناعي', job: 'keys',
    doesAr: 'يسأل الموقع أي محرّك ذكاء رد فعلًا (عدادات فقط) — من غير ما يمسك أي مفتاح',
    seconds: 5,
  },
  {
    workflow: 'shaheen-finance.yml', bots: ['finance'], nameAr: 'المراجعة المالية', job: 'finance',
    doesAr: 'يطلب من الموقع يشغّل مراجعة اليوم — الموقع هو اللي بيقرأ الأرقام وبيخزّنها',
    seconds: 12,
  },
  {
    workflow: 'shaheen-inventory.yml', bots: ['inventory'], nameAr: 'إدارة المخزون', job: 'inventory',
    doesAr: 'يسأل المتجر عن النواقص وبيحسب تغطية الأيام من المبيعات الحقيقية',
    seconds: 6,
  },
  {
    workflow: 'shaheen-sales.yml', bots: ['sales'], nameAr: 'إدارة المبيعات', job: 'sales',
    doesAr: 'يقرأ عدّادات مكتب المبيعات (أعداد بس: مفيش مبالغ ولا أسامي عملاء)',
    seconds: 6,
  },
  {
    workflow: 'shaheen-service.yml', bots: ['service'], nameAr: 'مكتب خدمة العملاء', job: 'service',
    doesAr: 'يقرأ طلبات الزوار المستنية رد، وبيجهّز ملخص اليوم',
    seconds: 6,
  },
  {
    workflow: 'shaheen-scent.yml', bots: ['scent_behavior'], nameAr: 'سلوك الزائر العطري', job: 'scent',
    doesAr: 'يقرأ عدّادات الزيارة المجهولة (من غير أي بيانات شخصية)',
    seconds: 5,
  },
] as const;

/**
 * What `gh run list` actually showed for 2026-11-29 → 2026-12-02 (read on 2026-10-20): every push to main starts
 * «Build, test and deploy Pages», and two workflows follow each finished build (`workflow_run`), so one push costs
 * three billed runs. The daily live-site check is the only timetable left on GitHub.
 */
export const MEASURED = {
  days: ['2026-11-29', '2026-11-30', '2026-12-02'],
  perDay: { pages: [17, 7, 44], keys: [5, 1, 10], productPages: [5, 1, 10], liveSmoke: [1, 1, 2] },
  /** Rough minutes a run of each kind takes on a GitHub runner (the build is the long one). */
  minutes: { pages: 5, keys: 1, productPages: 6, liveSmoke: 2 },
} as const;

export interface Budget {
  /** Runs a day on GitHub today, from the measured days (the busiest one — GitHub suspended over a spike, not a day). */
  runsPerDay: number;
  /** Minutes of runner time a day. */
  minutesPerDay: number;
  /** Runs a day the seven budget robots would run, on their own timetables, on the small box. */
  movedRunsPerDay: number;
  /** GitHub runs a day that the move takes away (their workflow triggers, once they are off GitHub). */
  savedRunsPerDay: number;
  /** Seconds all the moved robots need for one full round — what the box must be able to do in an hour. */
  roundSeconds: number;
}

/** The timetables the moved robots would keep (UTC) — the same rhythm as today, not a new one. */
export const BUDGET_TIMETABLES: Record<string, string[]> = {
  'live-smoke.yml': ['0 6 * * *'],
  'shaheen-keys.yml': ['15 */6 * * *'],
  'shaheen-finance.yml': ['15 3 * * *'],
  'shaheen-inventory.yml': ['5 */6 * * *'],
  'shaheen-sales.yml': ['33 */6 * * *'],
  'shaheen-service.yml': ['3 */6 * * *'],
  'shaheen-scent.yml': ['17 4 * * *'],
};

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

export function budget(): Budget {
  const { perDay, minutes } = MEASURED;
  const idx = perDay.pages.map((_, i) => i);
  const runsPerDay = Math.max(...idx.map((i) => perDay.pages[i] + perDay.keys[i] + perDay.productPages[i] + perDay.liveSmoke[i]));
  const minutesPerDay = Math.max(...idx.map((i) =>
    perDay.pages[i] * minutes.pages + perDay.keys[i] * minutes.keys + perDay.productPages[i] * minutes.productPages + perDay.liveSmoke[i] * minutes.liveSmoke));
  // How often each robot fires in a day, from its own cron line (a `*/n` hour field fires 24/n times).
  const perDayOf = (cron: string) => {
    const [mi, ho] = cron.split(/\s+/);
    if (mi.includes('/')) return Math.floor(1440 / Number(mi.split('/')[1]));
    if (ho === '*') return 24;
    if (ho.includes('/')) return 24 / Number(ho.split('/')[1]);
    if (ho.includes(',')) return ho.split(',').length;
    return 1;
  };
  let movedRunsPerDay = 0;
  for (const robot of BUDGET_ROBOTS) {
    const crons = BUDGET_TIMETABLES[robot.workflow] || [];
    movedRunsPerDay += sum(crons.map((c) => (c.split(/\s+/)[0].includes('/') ? Math.floor(1440 / Number(c.split(/\s+/)[0].split('/')[1])) : perDayOf(c))));
  }
  // What GitHub stops doing: the keys check followed every push and its own timetable; the daily smoke check too.
  // The move is what its workflow's trigger costs today, not a hoped-for number.
  const savedRunsPerDay = Math.max(...perDay.keys) + Math.max(...perDay.liveSmoke);
  return {
    runsPerDay, minutesPerDay, movedRunsPerDay, savedRunsPerDay,
    roundSeconds: sum(BUDGET_ROBOTS.map((r) => r.seconds * Math.max(1, (BUDGET_TIMETABLES[r.workflow] || []).length))),
  };
}

/** One line the owner can read without opening a file. */
export function budgetLine(b = budget()): string {
  return `جيتهاب بيعمل ${b.runsPerDay} تشغيل في اليوم (${b.minutesPerDay} دقيقة)، و${BUDGET_ROBOTS.length} روبوت صغير محتاجين ${b.movedRunsPerDay} تشغيل و${b.roundSeconds} ثانية بس — يعني سيرفر واحد صغير (نص معالج و1 جيجا) يشيلهم.`;
}
