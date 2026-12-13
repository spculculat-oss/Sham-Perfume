/**
 * SHAM INTELLIGENCE — واجهة محرك التحسين: POST /api/intelligence/optimize.
 *
 * تشغّل solve() المحلي (S3 داخل Express — القرار المعتمد: بلا Python sidecar) على مسائل
 * المشتريات (LP/MILP) وتخطيط الإنتاج. قواعد البريف المُلزمة هنا:
 *  - حساب فقط: لا شراء تلقائي ولا تغيير سعر ولا لمس مخزون — النتيجة اقتراح عرضي للمستخدم.
 *  - بلا مفاتيح في الواجهة: كل شيء يُحسب على الخادم؛ لا سرّ يُصدَّر لليمين.
 *  - سقفود حجم صارمة (حدود MVP: عشرات المتغيرات) + حدّ معدّل لكل IP — الحماية الحقيقية
 *    للأدوار والرصيد تأتي مع الاشتراكات (المرحلة 6).
 *  - حالة غير مثالية (infeasible/unbounded) تُرجع حالة الحل لا خطأ HTTP — الشفافية أولاً.
 */
import express from 'express';
import { RateLimiter, clientKey } from '../core/rateLimit';
import {
  buildBatchPlanningProblem, buildSupplierCostProblem,
  type BatchProblemInput, type SupplierProblemInput,
} from './solver/problems';
import { solve } from './solver/simplex';
import { SOLVER_ENGINE_VERSION, type SolverProblem } from './solver/types';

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

export function createIntelligenceRouter(): express.Router {
  const router = express.Router();
  // حدّ معدّل بسيط لكل IP (ذاكرة كل نسخة خادم) — تفاصيل الأدوار والرصيد في المرحلة 6.
  const limiter = new RateLimiter(OPTIMIZE_LIMITS.perMinute, 60_000);

  router.post('/optimize', (req, res) => {
    if (!limiter.allow(clientKey(req))) {
      res.status(429).json({ code: 'RATE_LIMITED', error: 'عدد كبير من طلبات التحسين — حاول مجددًا بعد دقيقة.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const kind = body.problem;
    try {
      let built: SolverProblem;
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
      const result = solve(built);
      res.json({
        ok: true,
        engine: SOLVER_ENGINE_VERSION,
        problem: kind,
        title: built.title,
        notes: built.notes ?? [],
        ...result,
      });
    } catch (e) {
      // بنّاؤو المسائل يرمون أخطاء عربية صريحة عند مدخلات غير صالحة — نُعيدها كما هي.
      const message = e instanceof Error ? e.message : 'فشل بناء المسألة.';
      res.status(400).json({ code: 'INVALID_INPUT', error: message });
    }
  });

  return router;
}
