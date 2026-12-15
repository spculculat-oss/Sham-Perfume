/**
 * SHAM INTELLIGENCE — موجّه واجهة ذكاء التركيبات (`/api/intelligence/*`):
 *  1. `POST /optimize` — محرك التحسين المحلي LP/MILP (حساب فقط، بلا شراء أو تعديل مخزون تلقائي)
 *     مع التحقق من الجلسة وخصم الرصيد الذري عبر WorldFirst عند تفعيل قاعدة البيانات.
 *  2. `/billing/*` — باقات الرصيد والاشتراك الشهري عبر «بنك شام» ومسار تسوية WorldFirst (بلا Kashier).
 *  3. `/formulas/*` + `/shared/:token` — خزنة التركيبات السحابية المعزولة بـ `owner_id`،
 *     والإصدارات غير القابلة للتعديل التدميري، وروابط المشاركة المحكومة القابلة للإلغاء الفوري.
 */
import express from 'express';
import type { Community } from '../community/router';
import { liveFxRates } from '../core/liveFx';
import { RateLimiter, clientKey } from '../core/rateLimit';
import type { FinanceService } from '../finance/service';
import { BUNDLED_FX, type FxTable } from '../../src/utils/pricing';
import {
  FormulaVaultError,
  createCloudFormula,
  deleteMyFormula,
  getMyFormula,
  getSharedFormulaByToken,
  listMyFormulas,
  saveCloudScenario,
  saveFormulaNewVersion,
  setFormulaShareLink,
} from './formulaVault';
import {
  buildBatchPlanningProblem, buildSupplierCostProblem,
  type BatchProblemInput, type SupplierProblemInput,
} from './solver/problems';
import { solve } from './solver/simplex';
import { SOLVER_ENGINE_VERSION, type SolverProblem } from './solver/types';
import {
  IntelligenceBillingError,
  cancelWorldFirstOrder,
  claimWorldFirstOrder,
  consumeOptimizationCredit,
  createWorldFirstOrder,
  getWalletSummary,
  listWorldFirstCatalog,
} from './worldFirstBilling';

/** سقفود حجم المدخلات — تُرفض برسالة عربية صريحة لا بصمت. */
export const OPTIMIZE_LIMITS = {
  requirements: 40,
  optionsPerRequirement: 15,
  products: 30,
  resources: 20,
  variables: 600,
  constraints: 4000,
  nameLength: 60,
  perMinute: 30,
} as const;

export interface IntelligenceRouterOptions {
  community?: Community;
  finance?: FinanceService;
  env?: Record<string, string | undefined>;
  fx?: () => Promise<FxTable>;
  now?: () => number;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isName = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= OPTIMIZE_LIMITS.nameLength;

/** تحقق صريح من مدخلات المشتريات — يعيد رسالة عربية أو null إذا سليمة. */
function validateSupplier(input: unknown): string | null {
  if (typeof input !== 'object' || input === null) return 'حقل input مفقود.';
  const { requirements, budget, singleSource } = input as Record<string, unknown>;
  if (budget !== undefined && (!isNum(budget) || budget <= 0)) return 'الميزانية يجب أن تكون رقمًا موجبًا.';
  if (singleSource !== undefined && typeof singleSource !== 'boolean') return 'singleSource خيار منطقي فقط.';
  if (!Array.isArray(requirements) || requirements.length === 0) return 'قائمة متطلبات الشراء فارغة.';
  if (requirements.length > OPTIMIZE_LIMITS.requirements) {
    return `عدد المتطلبات ${requirements.length} يتجاوز السقف ${OPTIMIZE_LIMITS.requirements}.`;
  }
  for (const [i, req] of requirements.entries()) {
    if (typeof req !== 'object' || req === null) return `المتطلب رقم ${i + 1} غير صالح.`;
    const { material, requiredQty, options } = req as Record<string, unknown>;
    if (!isName(material)) return `اسم الخامة في المتطلب رقم ${i + 1} مفقود أو يتجاوز ${OPTIMIZE_LIMITS.nameLength} حرفًا.`;
    if (!isNum(requiredQty) || requiredQty <= 0) return `كمية ${material} يجب أن تكون رقمًا موجبًا.`;
    if (!Array.isArray(options) || options.length === 0) return `لا خيارات موردين لخامة ${material}.`;
    if (options.length > OPTIMIZE_LIMITS.optionsPerRequirement) {
      return `خيارات الموردين لـ${material} تتجاوز السقف ${OPTIMIZE_LIMITS.optionsPerRequirement}.`;
    }
    for (const opt of options) {
      if (typeof opt !== 'object' || opt === null) return `خيار مورد غير صالح لخامة ${material}.`;
      const { supplier, price, leadTimeDays } = opt as Record<string, unknown>;
      if (!isName(supplier)) return `اسم المورد لخامة ${material} مفقود.`;
      if (!isNum(price) || price < 0) return `سعر المورد ${supplier} غير صالح.`;
      if (leadTimeDays !== undefined && (!isNum(leadTimeDays) || leadTimeDays < 0)) return `مدة توريد ${supplier} غير صالحة.`;
    }
  }
  return null;
}

/** تحقق صريح من مدخلات تخطيط الإنتاج. */
function validateBatch(input: unknown): string | null {
  if (typeof input !== 'object' || input === null) return 'حقل input مفقود.';
  const { products, resources, integerUnits } = input as Record<string, unknown>;
  if (integerUnits !== undefined && typeof integerUnits !== 'boolean') return 'integerUnits خيار منطقي فقط.';
  if (!Array.isArray(products) || products.length === 0) return 'لا منتجات في مسألة الإنتاج.';
  if (products.length > OPTIMIZE_LIMITS.products) {
    return `عدد المنتجات ${products.length} يتجاوز السقف ${OPTIMIZE_LIMITS.products}.`;
  }
  if (!Array.isArray(resources) || resources.length === 0) return 'لا موارد في مسألة الإنتاج.';
  if (resources.length > OPTIMIZE_LIMITS.resources) {
    return `عدد الموارد ${resources.length} يتجاوز السقف ${OPTIMIZE_LIMITS.resources}.`;
  }
  for (const [i, p] of products.entries()) {
    if (typeof p !== 'object' || p === null) return `المنتج رقم ${i + 1} غير صالح.`;
    const { name, profitPerUnit } = p as Record<string, unknown>;
    if (!isName(name)) return `اسم المنتج رقم ${i + 1} مفقود أو طويل.`;
    if (!isNum(profitPerUnit)) return `ربح الوحدة للمنتج ${name} غير صالح.`;
  }
  for (const [i, r] of resources.entries()) {
    if (typeof r !== 'object' || r === null) return `المورد رقم ${i + 1} غير صالح.`;
    const { name, available, perUnitUse } = r as Record<string, unknown>;
    if (!isName(name)) return `اسم المورد رقم ${i + 1} مفقود أو طويل.`;
    if (!isNum(available) || available < 0) return `رصيد المورد ${name} غير صالح.`;
    if (typeof perUnitUse !== 'object' || perUnitUse === null) return `استهلاك المورد ${name} مفقود.`;
    for (const v of Object.values(perUnitUse)) {
      if (!isNum(v) || v < 0) return `قيمة استهلاك غير صالحة في المورد ${name}.`;
    }
  }
  return null;
}

function setPrivateHeaders(res: express.Response) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
}

export function createIntelligenceRouter(options: IntelligenceRouterOptions = {}): express.Router {
  const env = options.env || process.env;
  const router = express.Router();
  const optimizeLimiter = new RateLimiter(OPTIMIZE_LIMITS.perMinute, 60_000);
  const apiLimiter = new RateLimiter(90, 60_000);
  const bundledFx = { ...BUNDLED_FX, updatedAt: BUNDLED_FX.updatedAt || '1970-01-01T00:00:00Z' };
  const readFx = options.fx || (() => liveFxRates(env, fetch).catch(() => bundledFx));

  const sendError = (res: express.Response, err: unknown) => {
    if (res.headersSent) return;
    if (err instanceof IntelligenceBillingError || err instanceof FormulaVaultError) {
      res.status(err.status).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    console.error('[intelligence]', err);
    res.status(500).json({ ok: false, code: 'INTERNAL_ERROR', error: 'تعذّر إتمام العملية في ذكاء شام — حاول مرة أخرى.' });
  };

  const withMember = (
    work: (sql: NonNullable<Awaited<ReturnType<Community['ready']>>>['sql'], userId: string, req: express.Request, res: express.Response) => Promise<unknown>,
  ) => async (req: express.Request, res: express.Response) => {
    setPrivateHeaders(res);
    if (!apiLimiter.allow(clientKey(req))) {
      res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'طلبات كثيرة خلال الدقيقة — انتظر لحظات.' });
      return;
    }
    if (!options.community) {
      res.status(503).json({ ok: false, code: 'INTELLIGENCE_DB_NOT_CONFIGURED', error: 'قاعدة البيانات السحابية غير مفعّلة على هذا الخادم.' });
      return;
    }
    try {
      const ctx = await options.community.ready();
      if (!ctx) {
        res.status(503).json({ ok: false, code: 'INTELLIGENCE_DB_NOT_CONFIGURED', error: 'قاعدة البيانات الدائمة (PostgreSQL) غير متصلة حالياً.' });
        return;
      }
      const user = await options.community.userFrom(req);
      if (!user?.id) {
        res.status(401).json({ ok: false, code: 'LOGIN_REQUIRED', error: 'يرجى تسجيل الدخول أولاً للوصول إلى الخزنة السحابية وأرصدة WorldFirst.' });
        return;
      }
      const out = await work(ctx.sql, user.id, req, res);
      if (!res.headersSent) res.json(out ?? { ok: true });
    } catch (err) {
      sendError(res, err);
    }
  };

  /* ─── 1. محرك التحسين LP / MILP (مع تحقق الرصيد عند ربط المجتمع) ─── */
  router.post('/optimize', async (req, res) => {
    setPrivateHeaders(res);
    if (!optimizeLimiter.allow(clientKey(req))) {
      res.status(429).json({ code: 'RATE_LIMITED', error: 'عدد كبير من طلبات التحسين — حاول مجددًا بعد دقيقة.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const kind = body.problem;
    let built: SolverProblem;
    try {
      if (kind === 'supplier') {
        const invalid = validateSupplier(body.input);
        if (invalid) { res.status(400).json({ code: 'INVALID_INPUT', error: invalid }); return; }
        built = buildSupplierCostProblem(body.input as SupplierProblemInput);
      } else if (kind === 'batch') {
        const invalid = validateBatch(body.input);
        if (invalid) { res.status(400).json({ code: 'INVALID_INPUT', error: invalid }); return; }
        built = buildBatchPlanningProblem(body.input as BatchProblemInput);
      } else {
        res.status(400).json({ code: 'INVALID_INPUT', error: 'نوع المسألة غير معروف — المسموح: supplier أو batch.' });
        return;
      }
      if (built.variables.length > OPTIMIZE_LIMITS.variables) {
        res.status(400).json({
          code: 'TOO_LARGE',
          error: `عدد المتغيرات ${built.variables.length} يتجاوز سقف الحل ${OPTIMIZE_LIMITS.variables}.`,
        });
        return;
      }
      if (built.constraints.length > OPTIMIZE_LIMITS.constraints) {
        res.status(400).json({
          code: 'TOO_LARGE',
          error: `عدد القيود ${built.constraints.length} يتجاوز السقف ${OPTIMIZE_LIMITS.constraints}.`,
        });
        return;
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'فشل بناء المسألة.';
      res.status(400).json({ code: 'INVALID_INPUT', error: message });
      return;
    }

    let walletCharge: Awaited<ReturnType<typeof consumeOptimizationCredit>> | undefined;
    if (options.community) {
      try {
        const ctx = await options.community.ready();
        if (ctx) {
          const user = await options.community.userFrom(req);
          if (!user?.id) {
            res.status(401).json({
              ok: false,
              code: 'LOGIN_REQUIRED',
              error: 'يرجى تسجيل الدخول لاستخدام محرك التحسين الذكي المتقدم وحفظ رصيدك عبر بنك شام / WorldFirst.',
            });
            return;
          }
          walletCharge = await consumeOptimizationCredit(ctx.sql, user.id, kind, { now: options.now });
        } else if (env.VERCEL || env.NODE_ENV === 'production' || env.SHAM_REQUIRE_BILLING === 'true') {
          res.status(503).json({
            ok: false,
            code: 'INTELLIGENCE_DB_NOT_CONFIGURED',
            error: 'خدمة التحقق من الرصيد السحابي غير متصلة حالياً — لا يتم تجاوز التحقق في بيئة الإنتاج.',
          });
          return;
        }
      } catch (err) {
        sendError(res, err);
        return;
      }
    }

    const result = solve(built);
    res.json({
      ok: true,
      engine: SOLVER_ENGINE_VERSION,
      problem: kind,
      title: built.title,
      notes: built.notes ?? [],
      ...(walletCharge ? { wallet: walletCharge } : {}),
      ...result,
    });
  });

  /* ─── 2. باقات وأرصدة بنك شام / WorldFirst (بلا Kashier نهائياً) ─── */
  router.get('/billing/plans', async (req, res) => {
    setPrivateHeaders(res);
    try {
      const fxTable = await readFx().catch(() => bundledFx);
      const currency = typeof req.query.currency === 'string' ? req.query.currency : 'USD';
      res.json({ ok: true, ...listWorldFirstCatalog(currency, fxTable) });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/billing/wallet', withMember(async (sql, userId) => {
    const nowMs = options.now ? options.now() : Date.now();
    const wallet = await getWalletSummary(sql, userId, nowMs);
    return { ok: true, ...wallet };
  }));

  router.post('/billing/orders', withMember(async (sql, userId, req, res) => {
    const fxTable = await readFx().catch(() => bundledFx);
    const created = await createWorldFirstOrder(sql, userId, req.body, { fx: fxTable, now: options.now });
    res.status(201).json({ ok: true, ...created });
  }));

  router.post('/billing/orders/:id/claim', withMember(async (sql, userId, req) => {
    const claimed = await claimWorldFirstOrder(sql, userId, String(req.params.id || ''), req.body, { now: options.now });
    return { ok: true, ...claimed };
  }));

  router.post('/billing/orders/:id/cancel', withMember(async (sql, userId, req) => {
    const cancelled = await cancelWorldFirstOrder(sql, userId, String(req.params.id || ''));
    return { ok: true, ...cancelled };
  }));

  /* ─── 3. خزنة التركيبات السحابية المعزولة بـ owner_id + روابط المشاركة المحكومة ─── */
  router.get('/formulas', withMember(async (sql, userId) => {
    const items = await listMyFormulas(sql, userId);
    return { ok: true, items };
  }));

  router.post('/formulas', withMember(async (sql, userId, req, res) => {
    const nowMs = options.now ? options.now() : Date.now();
    const item = await createCloudFormula(sql, userId, req.body, nowMs);
    res.status(201).json({ ok: true, item });
  }));

  router.get('/formulas/:id', withMember(async (sql, userId, req) => {
    const item = await getMyFormula(sql, userId, String(req.params.id || ''));
    return { ok: true, item };
  }));

  router.post('/formulas/:id/versions', withMember(async (sql, userId, req, res) => {
    const nowMs = options.now ? options.now() : Date.now();
    const item = await saveFormulaNewVersion(sql, userId, String(req.params.id || ''), req.body, nowMs);
    res.status(201).json({ ok: true, item });
  }));

  router.post('/formulas/:id/scenarios', withMember(async (sql, userId, req, res) => {
    const nowMs = options.now ? options.now() : Date.now();
    const scenario = await saveCloudScenario(sql, userId, String(req.params.id || ''), req.body, nowMs);
    res.status(201).json({ ok: true, scenario });
  }));

  router.post('/formulas/:id/share', withMember(async (sql, userId, req) => {
    const nowMs = options.now ? options.now() : Date.now();
    const enabled = Boolean((req.body as Record<string, unknown> | undefined)?.enabled);
    const share = await setFormulaShareLink(sql, userId, String(req.params.id || ''), enabled, nowMs);
    return { ok: true, ...share };
  }));

  router.delete('/formulas/:id', withMember(async (sql, userId, req) => {
    const nowMs = options.now ? options.now() : Date.now();
    const out = await deleteMyFormula(sql, userId, String(req.params.id || ''), nowMs);
    return { ok: true, ...out };
  }));

  router.get('/shared/:token', async (req, res) => {
    setPrivateHeaders(res);
    if (!apiLimiter.allow(clientKey(req))) {
      res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'طلبات كثيرة — انتظر لحظات.' });
      return;
    }
    if (!options.community) {
      res.status(503).json({ ok: false, code: 'INTELLIGENCE_DB_NOT_CONFIGURED', error: 'قاعدة البيانات السحابية غير مفعّلة.' });
      return;
    }
    try {
      const ctx = await options.community.ready();
      if (!ctx) {
        res.status(503).json({ ok: false, code: 'INTELLIGENCE_DB_NOT_CONFIGURED', error: 'قاعدة البيانات السحابية غير متصلة حالياً.' });
        return;
      }
      const shared = await getSharedFormulaByToken(ctx.sql, String(req.params.token || ''));
      res.json({ ok: true, shared });
    } catch (err) {
      sendError(res, err);
    }
  });

  return router;
}
