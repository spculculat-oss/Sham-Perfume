/**
 * SHAM FORMULA INTELLIGENCE — نظام الأرصدة والاشتراكات عبر «بنك شام» ومسار تسوية WorldFirst.
 *
 * القواعد الحاكمة (المرحلة 7 + ثوابت بنك شام / WorldFirst):
 *  - بلا Kashier نهائياً: التحصيل يتم حصراً عبر حسابات استقبال بنك شام المدعومة بـ WorldFirst.
 *  - العملات المعتمدة هي عملات محافظ WorldFirst العشر فقط:
 *    AUD, HKD, SGD, JPY, EUR, GBP, CAD, USD, NZD, CNH.
 *  - الأمانة المصرفية: البنك الظاهر للعميل هو «بنك شام» (`visibleBank: 'sham'`) ومؤسسة التسوية
 *    هي `worldfirst` (`sendsExternal: false`, `transmission: 'blocked'`).
 *  - لا يُحفظ أي IBAN أو رقم حساب خام أو مفتاح سري في قاعدة البيانات.
 *  - لا يُضاف رصيد ولا يُفعّل اشتراك بمجرد إبلاغ العميل (`claimed`) — التفعيل يتم حصراً
 *    بعد تأكيد المالك/المسؤول وصول المبلغ فعلياً في WorldFirst، وبمعاملة ذرية تمنع التكرار المزدوج.
 */
import { randomBytes } from 'node:crypto';
import {
  WORLDFIRST_RECEIVING_REGIONS,
  WORLDFIRST_WALLETS,
  isWorldFirstCurrency,
  type WorldFirstCurrency,
  type WorldFirstReceivingRegion,
} from '../../src/bank/worldFirstRail';
import { BUNDLED_FX, type FxTable } from '../../src/utils/pricing';
import type { Sql } from '../community/db';
import { financeId } from '../finance/report';
import type { FinanceService } from '../finance/service';
import type { FinanceEntry } from '../finance/types';
import { WorldFirstRail } from '../finance/worldFirstRail';

export class IntelligenceBillingError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = 'IntelligenceBillingError';
  }
}

export const FREE_WELCOME_CREDITS = 3;
export const MONTHLY_FAIR_USE_CAP = 1000;
export const ORDER_HOLD_HOURS = 72;
export const MAX_OPEN_ORDERS_PER_USER = 3;

export type IntelligencePlanId = 'starter_15' | 'atelier_60' | 'master_250' | 'studio_monthly';
export type IntelligencePlanKind = 'credits' | 'monthly';
export type WorldFirstOrderState = 'awaiting_transfer' | 'claimed' | 'confirmed' | 'rejected' | 'cancelled';

export interface IntelligencePlanSpec {
  id: IntelligencePlanId;
  kind: IntelligencePlanKind;
  baseUsd: number;
  creditsGranted: number;
  durationDays: number;
  monthlyCap?: number;
  badge?: 'popular' | 'best_space';
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
}

export const WORLDFIRST_INTELLIGENCE_PLANS: readonly IntelligencePlanSpec[] = [
  {
    id: 'starter_15',
    kind: 'credits',
    baseUsd: 9,
    creditsGranted: 15,
    durationDays: 0,
    titleAr: 'باقة البداية — 15 تحسين ذكي',
    titleEn: 'Starter Pack — 15 Smart Optimizations',
    descAr: 'رصيد دائم لا تنتهي صلاحيته لمسائل اختيار الموردين وتخطيط الدفعات (LP/MILP).',
    descEn: 'Non-expiring optimization credits for supplier selection & batch planning (LP/MILP).',
  },
  {
    id: 'atelier_60',
    kind: 'credits',
    baseUsd: 24,
    creditsGranted: 60,
    durationDays: 0,
    badge: 'popular',
    titleAr: 'باقة الأتيليه — 60 تحسين ذكي',
    titleEn: 'Atelier Pack — 60 Smart Optimizations',
    descAr: 'وفرة عالية لصانعي العطور المستقلين — رصيد دائم صالح في أي وقت.',
    descEn: 'High-value permanent credit pack for independent perfumers and studios.',
  },
  {
    id: 'master_250',
    kind: 'credits',
    baseUsd: 69,
    creditsGranted: 250,
    durationDays: 0,
    titleAr: 'باقة دار العطور — 250 تحسين ذكي',
    titleEn: 'Perfume House Pack — 250 Smart Optimizations',
    descAr: 'مصممة لخطوط الإنتاج والمختبرات كثيفة التجارب برصيد دائم كبير.',
    descEn: 'Built for production houses and heavy R&D formulation workflows.',
  },
  {
    id: 'studio_monthly',
    kind: 'monthly',
    baseUsd: 29,
    creditsGranted: 50,
    durationDays: 30,
    monthlyCap: MONTHLY_FAIR_USE_CAP,
    badge: 'best_space',
    titleAr: 'اشتراك المختبر الشهري المفتوح + 50 رصيد دائم',
    titleEn: 'Studio Monthly Pass (30 Days) + 50 Permanent Credits',
    descAr: 'أوسع مساحة عمل: حتى 1,000 تشغيل تحسين خلال 30 يوماً بدون خصم من رصيدك الدائم + 50 رصيداً دائماً هدية.',
    descEn: 'Maximum workspace freedom: up to 1,000 optimization runs over 30 days + 50 permanent bonus credits.',
  },
] as const;

const IBAN_PATTERN = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/;
const LONG_ACCOUNT_DIGITS = /\b\d{12,}\b/;
const SECRET_KEYS = new Set(['iban', 'accountNumber', 'accountNo', 'routingNumber', 'privateKey', 'privateKeyPem', 'apiKey', 'sent']);

/** حارس أمانة WorldFirst: يمنع تمرير أو حفظ أي رقم حساب بنكي خام أو مفتاح خاص أو حالة إرسال مزيفة. */
export function assertNoWorldFirstSecret(input: unknown): void {
  if (!input || typeof input !== 'object') return;
  const obj = input as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (SECRET_KEYS.has(key)) {
      throw new IntelligenceBillingError(400, 'SECRET', 'لا يُسمح بإرسال أرقام حسابات بنكية أو مفاتيح سرية في هذا الطلب.');
    }
  }
  const text = JSON.stringify(obj);
  if (
    text.includes('PRIVATE KEY')
    || /\birak_[A-Za-z0-9_-]{8,}/.test(text)
    || IBAN_PATTERN.test(text)
    || LONG_ACCOUNT_DIGITS.test(text)
  ) {
    throw new IntelligenceBillingError(400, 'SECRET', 'تم رفض الطلب لاحتوائه على نمط رقم حساب بنكي أو مفتاح سري — أرسل مرجع العملية فقط.');
  }
}

const minorFactor = (currency: WorldFirstCurrency): number => (currency === 'JPY' ? 1 : 100);

export function formatWorldFirstMajor(minor: number, currency: WorldFirstCurrency): string {
  const factor = minorFactor(currency);
  if (factor === 1) return String(Math.round(minor));
  return (minor / factor).toFixed(2);
}

export function quotePlanInWorldFirstCurrency(
  planId: string,
  currencyInput: string,
  fx: FxTable = BUNDLED_FX,
): {
  plan: IntelligencePlanSpec;
  currency: WorldFirstCurrency;
  amountMinor: number;
  amountMajor: string;
} {
  const plan = WORLDFIRST_INTELLIGENCE_PLANS.find((p) => p.id === planId);
  if (!plan) {
    throw new IntelligenceBillingError(400, 'INVALID_PLAN', 'باقة الرصيد المطلوبة غير معروفة.');
  }
  const code = String(currencyInput || 'USD').trim().toUpperCase();
  if (!isWorldFirstCurrency(code)) {
    throw new IntelligenceBillingError(
      400,
      'INVALID_WORLDFIRST_CURRENCY',
      `العملة ${code || 'غير المحددة'} غير مدعومة في محافظ WorldFirst. العملات المتاحة: ${WORLDFIRST_WALLETS.map((w) => w.currency).join(', ')}.`,
    );
  }
  const rate = code === 'USD'
    ? 1
    : Number(fx.rates?.[code] ?? (code === 'CNH' ? fx.rates?.CNY : undefined) ?? BUNDLED_FX.rates[code] ?? 1);
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 1;
  const factor = minorFactor(code);
  const amountMinor = code === 'USD'
    ? Math.round(plan.baseUsd * 100)
    : factor === 1
      ? Math.max(100, Math.round((plan.baseUsd * safeRate) / 10) * 10)
      : Math.max(100, Math.round(plan.baseUsd * safeRate * factor));
  return {
    plan,
    currency: code,
    amountMinor,
    amountMajor: formatWorldFirstMajor(amountMinor, code),
  };
}

const REGION_LABELS: Record<WorldFirstReceivingRegion, { ar: string; en: string }> = {
  SG: { ar: 'سنغافورة', en: 'Singapore' },
  HK: { ar: 'هونغ كونغ', en: 'Hong Kong' },
  JP: { ar: 'اليابان', en: 'Japan' },
  AU: { ar: 'أستراليا', en: 'Australia' },
  NZ: { ar: 'نيوزيلندا', en: 'New Zealand' },
  GB: { ar: 'المملكة المتحدة', en: 'United Kingdom' },
  US: { ar: 'الولايات المتحدة', en: 'United States' },
  NL: { ar: 'هولندا (منطقة اليورو)', en: 'Netherlands (Eurozone)' },
};

export function listWorldFirstCatalog(currencyInput = 'USD', fx: FxTable = BUNDLED_FX) {
  const code = isWorldFirstCurrency(String(currencyInput || 'USD').trim().toUpperCase())
    ? (String(currencyInput || 'USD').trim().toUpperCase() as WorldFirstCurrency)
    : 'USD';
  return {
    visibleBank: 'sham' as const,
    settlementInstitution: 'worldfirst' as const,
    sendsExternal: false as const,
    transmission: 'blocked' as const,
    freeWelcomeCredits: FREE_WELCOME_CREDITS,
    currency: code,
    supportedCurrencies: WORLDFIRST_WALLETS.map((w) => w.currency),
    receivingRegions: WORLDFIRST_RECEIVING_REGIONS.map((id) => ({ id, ...REGION_LABELS[id] })),
    plans: WORLDFIRST_INTELLIGENCE_PLANS.map((p) => {
      const q = quotePlanInWorldFirstCurrency(p.id, code, fx);
      return {
        ...p,
        currency: q.currency,
        amountMinor: q.amountMinor,
        amountMajor: q.amountMajor,
      };
    }),
  };
}

const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`;
const newWorldFirstOrderRef = () => `WFI-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;

/** يضمن تهيئة صف المستخدم برصيد الترحيب المجاني (+3) مرة واحدة فقط بذرية تامة. */
export async function ensureSubscriptionWallet(sql: Sql, userId: string, nowMs = Date.now()): Promise<void> {
  const nowIso = new Date(nowMs).toISOString();
  await sql.tx(async (tx) => {
    const existing = await tx.query(`SELECT user_id FROM formula_subscriptions WHERE user_id = $1 FOR UPDATE`, [userId]);
    if (existing.length > 0) return;
    await tx.query(
      `INSERT INTO formula_subscriptions (
         user_id, plan, credits_remaining, credits_total_purchased, monthly_optimizations_used, status, updated_at
       ) VALUES ($1, 'free', $2, 0, 0, 'active', $3)
       ON CONFLICT (user_id) DO NOTHING`,
      [userId, FREE_WELCOME_CREDITS, nowIso],
    );
    const [sub] = await tx.query<{ credits_remaining: number }>(
      `SELECT credits_remaining FROM formula_subscriptions WHERE user_id = $1`,
      [userId],
    );
    await tx.query(
      `INSERT INTO formula_credit_ledger (id, user_id, delta, balance_after, reason, ref_id, created_at)
       VALUES ($1, $2, $3, $4, 'welcome_grant', 'initial_welcome', $5)
       ON CONFLICT DO NOTHING`,
      [newId('fcl'), userId, FREE_WELCOME_CREDITS, Number(sub?.credits_remaining ?? FREE_WELCOME_CREDITS), nowIso],
    );
  });
}

function mapOrderRow(r: Record<string, any>) {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    planId: String(r.plan_id) as IntelligencePlanId,
    planKind: String(r.plan_kind) as IntelligencePlanKind,
    creditsGranted: Number(r.credits_granted ?? 0),
    durationDays: Number(r.duration_days ?? 0),
    currency: String(r.currency) as WorldFirstCurrency,
    amountMinor: Number(r.amount_minor ?? 0),
    amountMajor: String(r.amount_major),
    visibleBank: 'sham' as const,
    settlementInstitution: 'worldfirst' as const,
    receivingRegion: String(r.receiving_region || 'SG') as WorldFirstReceivingRegion,
    state: String(r.state) as WorldFirstOrderState,
    payerName: r.payer_name ? String(r.payer_name) : null,
    transferRef: r.transfer_ref ? String(r.transfer_ref) : null,
    paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : null,
    claimedAt: r.claimed_at ? new Date(r.claimed_at).toISOString() : null,
    decidedBy: r.decided_by ? String(r.decided_by) : null,
    decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : null,
    decisionNote: String(r.decision_note ?? ''),
    worldfirstSettlementId: r.worldfirst_settlement_id ? String(r.worldfirst_settlement_id) : null,
    createdAt: new Date(r.created_at).toISOString(),
    expiresAt: new Date(r.expires_at).toISOString(),
  };
}

export async function getWalletSummary(sql: Sql, userId: string, nowMs = Date.now()) {
  await ensureSubscriptionWallet(sql, userId, nowMs);
  const [sub] = await sql.query(
    `SELECT plan, credits_remaining, credits_total_purchased, monthly_optimizations_used,
            last_worldfirst_ref, period_start, period_end, status, updated_at
     FROM formula_subscriptions WHERE user_id = $1`,
    [userId],
  );
  const orders = await sql.query(
    `SELECT * FROM formula_worldfirst_orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [userId],
  );
  const ledger = await sql.query(
    `SELECT id, delta, balance_after, reason, ref_id, created_at
     FROM formula_credit_ledger WHERE user_id = $1 ORDER BY created_at DESC LIMIT 25`,
    [userId],
  );

  const periodEndMs = sub?.period_end ? Date.parse(String(sub.period_end)) : NaN;
  const monthlyActive = Number.isFinite(periodEndMs) && periodEndMs > nowMs;
  const monthlyUsed = monthlyActive ? Number(sub?.monthly_optimizations_used ?? 0) : 0;

  return {
    visibleBank: 'sham' as const,
    settlementInstitution: 'worldfirst' as const,
    sendsExternal: false as const,
    plan: String(sub?.plan || 'free'),
    creditsRemaining: Number(sub?.credits_remaining ?? 0),
    creditsTotalPurchased: Number(sub?.credits_total_purchased ?? 0),
    monthlyActive,
    monthlyEndsAt: monthlyActive && sub?.period_end ? new Date(sub.period_end).toISOString() : null,
    monthlyUsed,
    monthlyCap: MONTHLY_FAIR_USE_CAP,
    lastWorldFirstRef: sub?.last_worldfirst_ref ? String(sub.last_worldfirst_ref) : null,
    supportedCurrencies: WORLDFIRST_WALLETS.map((w) => w.currency),
    orders: orders.map(mapOrderRow),
    ledger: ledger.map((l) => ({
      id: String(l.id),
      delta: Number(l.delta),
      balanceAfter: Number(l.balance_after),
      reason: String(l.reason),
      refId: String(l.ref_id || ''),
      createdAt: new Date(l.created_at).toISOString(),
    })),
  };
}

export async function createWorldFirstOrder(
  sql: Sql,
  userId: string,
  body: unknown,
  opts: { fx?: FxTable; now?: () => number } = {},
) {
  assertNoWorldFirstSecret(body);
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const nowMs = opts.now ? opts.now() : Date.now();
  await ensureSubscriptionWallet(sql, userId, nowMs);

  const quote = quotePlanInWorldFirstCurrency(
    String(b.planId || ''),
    String(b.currency || 'USD'),
    opts.fx || BUNDLED_FX,
  );
  const regionRaw = String(b.receivingRegion || 'SG').trim().toUpperCase();
  const validRegion = (WORLDFIRST_RECEIVING_REGIONS as readonly string[]).includes(regionRaw)
    ? (regionRaw as WorldFirstReceivingRegion)
    : 'SG';

  const openCountRows = await sql.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM formula_worldfirst_orders
     WHERE user_id = $1 AND state IN ('awaiting_transfer', 'claimed')`,
    [userId],
  );
  if (Number(openCountRows[0]?.n ?? 0) >= MAX_OPEN_ORDERS_PER_USER) {
    throw new IntelligenceBillingError(
      409,
      'TOO_MANY_OPEN_ORDERS',
      'لديك 3 طلبات شحن مفتوحة حالياً — أكمل تحويل أحدها أو ألغِ الطلب غير المستخدم قبل فتح طلب جديد.',
    );
  }

  const id = newWorldFirstOrderRef();
  const nowIso = new Date(nowMs).toISOString();
  const expiresIso = new Date(nowMs + ORDER_HOLD_HOURS * 3600_000).toISOString();

  await sql.query(
    `INSERT INTO formula_worldfirst_orders (
       id, user_id, plan_id, plan_kind, credits_granted, duration_days,
       currency, amount_minor, amount_major, visible_bank, settlement_institution,
       receiving_region, state, created_at, expires_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'sham', 'worldfirst', $10, 'awaiting_transfer', $11, $12)`,
    [
      id,
      userId,
      quote.plan.id,
      quote.plan.kind,
      quote.plan.creditsGranted,
      quote.plan.durationDays,
      quote.currency,
      quote.amountMinor,
      quote.amountMajor,
      validRegion,
      nowIso,
      expiresIso,
    ],
  );

  const [created] = await sql.query(`SELECT * FROM formula_worldfirst_orders WHERE id = $1`, [id]);
  return {
    order: mapOrderRow(created),
    instructionsAr: `حوّل مبلغ ${quote.amountMajor} ${quote.currency} عبر حساب استقبال بنك شام المدعوم بـ WorldFirst (أو تحويل WorldFirst إلى WorldFirst) واكتب المرجع ${id} في بيان التحويل، ثم أدخل رقم العملية المرجعي أدناه ليؤكده المالك بعد وصول المبلغ.`,
    instructionsEn: `Transfer ${quote.amountMajor} ${quote.currency} via Sham Bank's WorldFirst Receiving Account (or WorldFirst-to-WorldFirst transfer) quoting reference ${id}, then submit your transfer reference below for owner confirmation upon receipt.`,
  };
}

export async function claimWorldFirstOrder(
  sql: Sql,
  userId: string,
  orderId: string,
  body: unknown,
  opts: { now?: () => number } = {},
) {
  assertNoWorldFirstSecret(body);
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const nowMs = opts.now ? opts.now() : Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const payerName = typeof b.payerName === 'string' ? b.payerName.trim() : '';
  if (payerName.length < 2 || payerName.length > 80) {
    throw new IntelligenceBillingError(400, 'INVALID_PAYER_NAME', 'اكتب اسم المحوِّل كما يظهر في إيصال WorldFirst / البنك (من حرفين إلى 80 حرفاً).');
  }
  const transferRef = typeof b.transferRef === 'string' ? b.transferRef.trim().toUpperCase() : '';
  if (transferRef.length < 4 || transferRef.length > 40 || !/^[A-Z0-9#/_.:-]+$/.test(transferRef)) {
    throw new IntelligenceBillingError(400, 'INVALID_TRANSFER_REF', 'رقم مرجع التحويل يجب أن يكون من 4 إلى 40 حرفاً/رقماً إنجليزياً دون مسافات أو أرقام حسابات.');
  }
  const paidAtMs = b.paidAt ? Date.parse(String(b.paidAt)) : nowMs;
  if (!Number.isFinite(paidAtMs) || paidAtMs > nowMs + 15 * 60_000) {
    throw new IntelligenceBillingError(400, 'INVALID_PAID_AT', 'وقت التحويل غير صالح.');
  }

  return sql.tx(async (tx) => {
    const [row] = await tx.query(
      `SELECT * FROM formula_worldfirst_orders WHERE id = $1 AND user_id = $2 FOR UPDATE`,
      [orderId, userId],
    );
    if (!row) {
      throw new IntelligenceBillingError(404, 'ORDER_NOT_FOUND', 'طلب الشحن غير موجود.');
    }
    if (row.state !== 'awaiting_transfer') {
      throw new IntelligenceBillingError(
        409,
        'INVALID_ORDER_STATE',
        row.state === 'claimed'
          ? 'تم إرسال إشعار التحويل مسبقاً وهو قيد مراجعة الإدارة في WorldFirst.'
          : 'لا يمكن تحديث حالة هذا الطلب.',
      );
    }
    if (nowMs > Date.parse(String(row.expires_at))) {
      await tx.query(`UPDATE formula_worldfirst_orders SET state = 'cancelled' WHERE id = $1`, [orderId]);
      throw new IntelligenceBillingError(409, 'ORDER_EXPIRED', 'انتهت مهلة حجز الطلب — أنشئ طلباً جديداً.');
    }
    const dup = await tx.query(
      `SELECT id FROM formula_worldfirst_orders WHERE id <> $1 AND upper(transfer_ref) = $2 AND state IN ('claimed', 'confirmed') LIMIT 1`,
      [orderId, transferRef],
    );
    if (dup.length > 0) {
      throw new IntelligenceBillingError(409, 'DUPLICATE_TRANSFER_REF', 'مرجع التحويل هذا مسجّل مسبقاً لطلب آخر.');
    }

    await tx.query(
      `UPDATE formula_worldfirst_orders
       SET state = 'claimed', payer_name = $2, transfer_ref = $3, paid_at = $4, claimed_at = $5
       WHERE id = $1`,
      [orderId, payerName, transferRef, new Date(paidAtMs).toISOString(), nowIso],
    );
    const [updated] = await tx.query(`SELECT * FROM formula_worldfirst_orders WHERE id = $1`, [orderId]);
    return {
      order: mapOrderRow(updated),
      messageAr: 'تم تسجيل إشعار التحويل بنجاح. لن يُضاف الرصيد تلقائياً قبل تحقق الإدارة من وصول المبلغ فعلياً في WorldFirst.',
    };
  });
}

export async function cancelWorldFirstOrder(sql: Sql, userId: string, orderId: string) {
  const updated = await sql.query(
    `UPDATE formula_worldfirst_orders
     SET state = 'cancelled'
     WHERE id = $1 AND user_id = $2 AND state = 'awaiting_transfer'
     RETURNING *`,
    [orderId, userId],
  );
  if (!updated.length) {
    throw new IntelligenceBillingError(404, 'ORDER_NOT_CANCELLABLE', 'الطلب غير موجود أو دخل مرحلة المراجعة.');
  }
  return { order: mapOrderRow(updated[0]) };
}

export async function listAdminWorldFirstOrders(sql: Sql, stateFilter?: string) {
  const allowed = new Set(['awaiting_transfer', 'claimed', 'confirmed', 'rejected', 'cancelled']);
  const rows = stateFilter && allowed.has(stateFilter)
    ? await sql.query(
        `SELECT o.*, u.handle AS user_handle, u.name AS user_name
         FROM formula_worldfirst_orders o
         LEFT JOIN users u ON u.id = o.user_id
         WHERE o.state = $1
         ORDER BY o.created_at DESC LIMIT 100`,
        [stateFilter],
      )
    : await sql.query(
        `SELECT o.*, u.handle AS user_handle, u.name AS user_name
         FROM formula_worldfirst_orders o
         LEFT JOIN users u ON u.id = o.user_id
         ORDER BY CASE WHEN o.state = 'claimed' THEN 0 WHEN o.state = 'awaiting_transfer' THEN 1 ELSE 2 END, o.created_at DESC
         LIMIT 100`,
      );
  return rows.map((r) => ({
    ...mapOrderRow(r),
    userHandle: r.user_handle ? String(r.user_handle) : '',
    userName: r.user_name ? String(r.user_name) : '',
  }));
}

export async function confirmWorldFirstOrder(
  sql: Sql,
  orderId: string,
  body: unknown,
  opts: { finance?: FinanceService; env?: Record<string, string | undefined>; now?: () => number } = {},
) {
  assertNoWorldFirstSecret(body);
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  if (b.seenInWorldFirst !== true) {
    throw new IntelligenceBillingError(
      400,
      'CONFIRMATION_REQUIRED',
      'يجب تأكيد رؤية المبلغ فعلياً في حساب WorldFirst (`seenInWorldFirst: true`) قبل تفعيل الرصيد.',
    );
  }
  const operator = typeof b.operator === 'string' ? b.operator.trim() : '';
  if (operator.length < 2 || operator.length > 80) {
    throw new IntelligenceBillingError(400, 'OPERATOR_REQUIRED', 'اسم المسؤول المعتمِد مطلوب لتوثيق تأكيد الاستلام.');
  }
  const note = typeof b.note === 'string' ? b.note.trim().slice(0, 160) : '';
  const nowMs = opts.now ? opts.now() : Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const confirmed = await sql.tx(async (tx) => {
    const [row] = await tx.query(`SELECT * FROM formula_worldfirst_orders WHERE id = $1 FOR UPDATE`, [orderId]);
    if (!row) {
      throw new IntelligenceBillingError(404, 'ORDER_NOT_FOUND', 'طلب الشحن غير موجود.');
    }
    if (row.state === 'confirmed') {
      return { alreadyConfirmed: true, row };
    }
    if (row.state === 'rejected' || row.state === 'cancelled') {
      throw new IntelligenceBillingError(409, 'INVALID_ORDER_STATE', 'لا يمكن تأكيد طلب مرفوض أو ملغى.');
    }

    const userId = String(row.user_id);
    const creditsGranted = Number(row.credits_granted ?? 0);
    const durationDays = Number(row.duration_days ?? 0);
    const planId = String(row.plan_id);
    const planKind = String(row.plan_kind);

    await tx.query(
      `INSERT INTO formula_subscriptions (
         user_id, plan, credits_remaining, credits_total_purchased, monthly_optimizations_used, status, updated_at
       ) VALUES ($1, 'free', $2, 0, 0, 'active', $3)
       ON CONFLICT (user_id) DO NOTHING`,
      [userId, FREE_WELCOME_CREDITS, nowIso],
    );

    const [subBefore] = await tx.query(
      `SELECT credits_remaining, period_end FROM formula_subscriptions WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );

    const existingGrant = await tx.query(
      `SELECT id FROM formula_credit_ledger WHERE user_id = $1 AND reason = 'worldfirst_topup' AND ref_id = $2`,
      [userId, orderId],
    );

    let nextBalance = Number(subBefore?.credits_remaining ?? 0);
    if (existingGrant.length === 0) {
      nextBalance += creditsGranted;
      let periodStartExpr: string | null = null;
      let periodEndExpr: string | null = null;
      if (planKind === 'monthly' && durationDays > 0) {
        const prevEnd = subBefore?.period_end ? Date.parse(String(subBefore.period_end)) : NaN;
        const baseMs = Number.isFinite(prevEnd) && prevEnd > nowMs ? prevEnd : nowMs;
        periodStartExpr = nowIso;
        periodEndExpr = new Date(baseMs + durationDays * 86_400_000).toISOString();
        await tx.query(
          `UPDATE formula_subscriptions
           SET plan = $2,
               credits_remaining = $3,
               credits_total_purchased = credits_total_purchased + $4,
               monthly_optimizations_used = 0,
               period_start = $5,
               period_end = $6,
               last_worldfirst_ref = $7,
               status = 'active',
               updated_at = $8
           WHERE user_id = $1`,
          [userId, planId, nextBalance, creditsGranted, periodStartExpr, periodEndExpr, orderId, nowIso],
        );
      } else {
        await tx.query(
          `UPDATE formula_subscriptions
           SET plan = CASE WHEN plan = 'free' THEN $2 ELSE plan END,
               credits_remaining = $3,
               credits_total_purchased = credits_total_purchased + $4,
               last_worldfirst_ref = $5,
               status = 'active',
               updated_at = $6
           WHERE user_id = $1`,
          [userId, planId, nextBalance, creditsGranted, orderId, nowIso],
        );
      }

      await tx.query(
        `INSERT INTO formula_credit_ledger (id, user_id, delta, balance_after, reason, ref_id, created_at)
         VALUES ($1, $2, $3, $4, 'worldfirst_topup', $5, $6)`,
        [newId('fcl'), userId, creditsGranted, nextBalance, orderId, nowIso],
      );
    }

    await tx.query(
      `UPDATE formula_worldfirst_orders
       SET state = 'confirmed', decided_by = $2, decided_at = $3, decision_note = $4
       WHERE id = $1`,
      [orderId, operator, nowIso, note],
    );
    const [afterRow] = await tx.query(`SELECT * FROM formula_worldfirst_orders WHERE id = $1`, [orderId]);
    return { alreadyConfirmed: false, row: afterRow };
  });

  let settlementId = confirmed.row.worldfirst_settlement_id ? String(confirmed.row.worldfirst_settlement_id) : null;
  if (!confirmed.alreadyConfirmed && opts.finance) {
    const currency = String(confirmed.row.currency) as WorldFirstCurrency;
    const amountMinor = Number(confirmed.row.amount_minor);
    const amountMajor = String(confirmed.row.amount_major);
    const saleId = financeId('sale', 'live', orderId);
    const entry: FinanceEntry = {
      id: saleId,
      kind: 'sale',
      mode: 'live',
      currency,
      amountMinor,
      orderRef: orderId,
      at: nowIso,
      recordedAt: nowIso,
      source: 'direct',
    };
    await opts.finance.store.create('financeEntries', saleId, entry).catch(() => false);
    const rail = new WorldFirstRail(opts.finance.store, () => nowIso, opts.env || opts.finance.env);
    const queued = await rail.queue({
      saleId: orderId,
      currency,
      customerPaid: amountMajor,
      merchantCost: '0',
      shipping: '0',
    }).catch(() => null);
    if (queued?.id) {
      settlementId = queued.id;
      await sql.query(
        `UPDATE formula_worldfirst_orders SET worldfirst_settlement_id = $2 WHERE id = $1`,
        [orderId, settlementId],
      );
      confirmed.row.worldfirst_settlement_id = settlementId;
    }
  }

  return {
    alreadyConfirmed: confirmed.alreadyConfirmed,
    order: mapOrderRow(confirmed.row),
  };
}

export async function rejectWorldFirstOrder(
  sql: Sql,
  orderId: string,
  body: unknown,
  opts: { now?: () => number } = {},
) {
  assertNoWorldFirstSecret(body);
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const operator = typeof b.operator === 'string' ? b.operator.trim() : '';
  if (operator.length < 2 || operator.length > 80) {
    throw new IntelligenceBillingError(400, 'OPERATOR_REQUIRED', 'اسم المسؤول مطلوب لتوثيق الرفض.');
  }
  const reason = typeof b.reason === 'string' ? b.reason.trim() : '';
  if (reason.length < 3 || reason.length > 160) {
    throw new IntelligenceBillingError(400, 'REASON_REQUIRED', 'اكتب سبب الرفض بوضوح (3 إلى 160 حرفاً).');
  }
  const nowIso = new Date(opts.now ? opts.now() : Date.now()).toISOString();

  return sql.tx(async (tx) => {
    const [row] = await tx.query(`SELECT * FROM formula_worldfirst_orders WHERE id = $1 FOR UPDATE`, [orderId]);
    if (!row) throw new IntelligenceBillingError(404, 'ORDER_NOT_FOUND', 'طلب الشحن غير موجود.');
    if (row.state === 'confirmed') {
      throw new IntelligenceBillingError(409, 'ALREADY_CONFIRMED', 'الطلب مؤكد ومفعّل بالفعل — لا يمكن رفضه بعد التأكيد.');
    }
    await tx.query(
      `UPDATE formula_worldfirst_orders
       SET state = 'rejected', decided_by = $2, decided_at = $3, decision_note = $4
       WHERE id = $1`,
      [orderId, operator, nowIso, reason],
    );
    const [updated] = await tx.query(`SELECT * FROM formula_worldfirst_orders WHERE id = $1`, [orderId]);
    return { order: mapOrderRow(updated) };
  });
}

/**
 * يستهلك وحدة تحسين ذكي واحدة بذرية تامة عند توفر اشتراك شهري نشط أو رصيد >= 1.
 * يرمي 402 CREDITS_REQUIRED إذا نفد الرصيد دون المساس بالرصيد السالب أبداً.
 */
export async function consumeOptimizationCredit(
  sql: Sql,
  userId: string,
  problemKind: 'supplier' | 'batch',
  opts: { now?: () => number } = {},
): Promise<{
  source: 'monthly_pass' | 'credit_wallet';
  creditsRemaining: number;
  monthlyActive: boolean;
  monthlyRemaining: number | null;
}> {
  const nowMs = opts.now ? opts.now() : Date.now();
  const nowIso = new Date(nowMs).toISOString();
  await ensureSubscriptionWallet(sql, userId, nowMs);

  return sql.tx(async (tx) => {
    const [sub] = await tx.query(
      `SELECT plan, credits_remaining, monthly_optimizations_used, period_end
       FROM formula_subscriptions WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    const periodEndMs = sub?.period_end ? Date.parse(String(sub.period_end)) : NaN;
    const monthlyActive = Number.isFinite(periodEndMs) && periodEndMs > nowMs;
    const monthlyUsed = Number(sub?.monthly_optimizations_used ?? 0);

    if (monthlyActive && monthlyUsed < MONTHLY_FAIR_USE_CAP) {
      const nextUsed = monthlyUsed + 1;
      await tx.query(
        `UPDATE formula_subscriptions
         SET monthly_optimizations_used = $2, updated_at = $3
         WHERE user_id = $1`,
        [userId, nextUsed, nowIso],
      );
      return {
        source: 'monthly_pass',
        creditsRemaining: Number(sub.credits_remaining ?? 0),
        monthlyActive: true,
        monthlyRemaining: MONTHLY_FAIR_USE_CAP - nextUsed,
      };
    }

    const deducted = await tx.query<{ credits_remaining: number }>(
      `UPDATE formula_subscriptions
       SET credits_remaining = credits_remaining - 1, updated_at = $2
       WHERE user_id = $1 AND credits_remaining >= 1
       RETURNING credits_remaining`,
      [userId, nowIso],
    );
    if (!deducted.length) {
      throw new IntelligenceBillingError(
        402,
        'CREDITS_REQUIRED',
        'نفد رصيد التحسين الذكي المتقدم. اشحن باقة رصيد أو فعّل باقة المختبر الشهرية عبر بنك شام / WorldFirst للمتابعة (التحليلات المحلية مجانية دائماً).',
      );
    }

    const balanceAfter = Number(deducted[0].credits_remaining);
    const runRef = newId(`opt_${problemKind}`);
    await tx.query(
      `INSERT INTO formula_credit_ledger (id, user_id, delta, balance_after, reason, ref_id, created_at)
       VALUES ($1, $2, -1, $3, $4, $5, $6)`,
      [newId('fcl'), userId, balanceAfter, `optimize_${problemKind}`, runRef, nowIso],
    );
    return {
      source: 'credit_wallet',
      creditsRemaining: balanceAfter,
      monthlyActive: false,
      monthlyRemaining: null,
    };
  });
}
