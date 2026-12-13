/**
 * SHAM INTELLIGENCE — بنّاؤات مسائل التحسين من أدخلات الأعمال:
 * تكلفة التركيبة · تحسين المشتريات (LP / MILP) · تخطيط الإنتاج.
 *
 * كل مسألة تُبنى بالبنية المطلوبة في البريف (متغيرات/دالة/قيود/مدخلات) وتُحل عبر solve().
 * لا يغيّر أي بنّاء المواد أو نسبها — القرارات للمستخدم، والمحرك يحسب فقط.
 */
import type { SolverConstraint, SolverProblem, SolverVariable } from './types';

/** سطر تركيبة: النسبة المئوية وتكلفة الجرام. */
export interface FormulaCostLine {
  name?: string;
  percentage: number;
  costPerGram: number;
}

/**
 * C = Σ xᵢcᵢ — تكلفة الجرام الواحد (مثال البريف: 0.3·2 + 0.2·8 + 0.3·3 + 0.2·6 = 4.3 جنيه).
 * لا يُصحَّح على النسب هنا — تدقيق المجموع وظيفة Formula Audit منفصلة.
 */
export function evaluateFormulaCost(lines: FormulaCostLine[]): {
  costPerGram: number;
  breakdown: { name: string; fraction: number; lineCost: number }[];
} {
  let total = 0;
  const breakdown = lines.map((l, i) => {
    const fraction = l.percentage / 100;
    const lineCost = fraction * l.costPerGram;
    total += lineCost;
    return { name: l.name ?? `line-${i + 1}`, fraction, lineCost };
  });
  return { costPerGram: Math.round(total * 1e9) / 1e9, breakdown };
}

/* ─── تحسين المشتريات ─── */

export interface SupplierOption {
  supplier: string;
  /** سعر الوحدة الواحدة من الكمية المطلوبة (بنفس وحدة requiredQty). */
  price: number;
  leadTimeDays?: number;
}

export interface PurchaseRequirement {
  material: string;
  requiredQty: number;
  options: SupplierOption[];
}

export interface SupplierProblemInput {
  requirements: PurchaseRequirement[];
  /** ميزانية قصوى اختيارية — قيد صريح يظهر كقيود مؤثرة عند الحد. */
  budget?: number;
  /**
   * مصدر واحد لكل خامة → متغيرات منطقية (MILP عبر Branch & Bound).
   * false (افتراضي) → يسمح التوزيع بين الموردين (LP خالص).
   */
  singleSource?: boolean;
}

/** يبني مسألة اختيار الموردين: الحد الأدنى للتكلفة مع (اختياريًا) قيد ميزانية ومصدر واحد. */
export function buildSupplierCostProblem(input: SupplierProblemInput): SolverProblem {
  const variables: SolverVariable[] = [];
  const constraints: SolverConstraint[] = [];
  const objective: Record<string, number> = {};
  const notes: string[] = [];

  for (const req of input.requirements) {
    if (req.options.length === 0) throw new Error(`ShamSolver: الخامة ${req.material} بلا خيارات موردين`);
    if (req.requiredQty <= 0) throw new Error(`ShamSolver: كمية ${req.material} يجب أن تكون موجبة`);

    const demandCoeffs: Record<string, number> = {};
    for (const opt of req.options) {
      const q = `qty:${req.material}:${opt.supplier}`;
      variables.push({ name: q });
      objective[q] = opt.price;
      demandCoeffs[q] = 1;
      if (input.singleSource) {
        const y = `src:${req.material}:${opt.supplier}`;
        variables.push({ name: y, integer: true, upper: 1 });
        // qty = required × y — المصدر الواحد يكامل الكميات
        constraints.push({
          name: `link:${req.material}:${opt.supplier}`,
          coeffs: { [q]: 1, [y]: -req.requiredQty },
          op: '=',
          rhs: 0,
        });
      }
    }
    constraints.push({ name: `demand:${req.material}`, coeffs: demandCoeffs, op: '=', rhs: req.requiredQty });
    if (input.singleSource) {
      const pick: Record<string, number> = {};
      for (const opt of req.options) pick[`src:${req.material}:${opt.supplier}`] = 1;
      constraints.push({ name: `pick:${req.material}`, coeffs: pick, op: '=', rhs: 1 });
    }
    notes.push(`${req.material}: مطلوب ${req.requiredQty} من ${req.options.length} موردين`);
  }

  if (input.budget !== undefined) {
    constraints.push({
      name: 'budget',
      coeffs: { ...objective },
      op: '<=',
      rhs: input.budget,
    });
    notes.push(`ميزانية قصوى ${input.budget}`);
  }

  return {
    title: 'تحسين تكلفة المشتريات',
    objective: { sense: 'min', coeffs: objective },
    variables,
    constraints,
    notes: [
      ...notes,
      input.singleSource
        ? 'مصدر واحد لكل خامة: مسألة صحيحة (MILP) تُحل بـ Branch & Bound.'
        : 'يُسمح التوزيع بين الموردين: مسألة خطية (LP).',
    ],
  };
}

/* ─── تخطيط الإنتاج ─── */

export interface BatchProduct {
  name: string;
  profitPerUnit: number;
}

export interface BatchResource {
  name: string;
  /** استهلاك كل وحدة من كل منتج (اسم المنتج → الكمية). */
  perUnitUse: Record<string, number>;
  /** الرصيد المتاح من المورد. */
  available: number;
}

export interface BatchProblemInput {
  products: BatchProduct[];
  resources: BatchResource[];
  /** هل عدّ الزجاجات صحيحًا (MILP) أم كمية مستمرة (LP)؟ */
  integerUnits?: boolean;
}

/**
 * «هل أنتج 100 زجاجة A أم 200 من B؟» — أقصى ربح ضمن موارد محدودة:
 * max Σ profit_p·x_p  subj. Σ use_rp·x_p ≤ available_r , x ≥ 0.
 */
export function buildBatchPlanningProblem(input: BatchProblemInput): SolverProblem {
  if (input.products.length === 0) throw new Error('ShamSolver: لا منتجات في مسألة الإنتاج');
  const variables: SolverVariable[] = input.products.map((p) => ({
    name: `qty:${p.name}`,
    ...(input.integerUnits ? { integer: true } : {}),
  }));
  const objective: Record<string, number> = {};
  for (const p of input.products) objective[`qty:${p.name}`] = p.profitPerUnit;

  const constraints: SolverConstraint[] = input.resources.map((r) => {
    const coeffs: Record<string, number> = {};
    for (const p of input.products) {
      const use = r.perUnitUse[p.name] ?? 0;
      if (use) coeffs[`qty:${p.name}`] = use;
    }
    return { name: `resource:${r.name}`, coeffs, op: '<=' as const, rhs: r.available };
  });

  return {
    title: 'تخطيط الإنتاج والأرباح',
    objective: { sense: 'max', coeffs: objective },
    variables,
    constraints,
    notes: [
      ...input.resources.map((r) => `${r.name}: متاح ${r.available}`),
      input.integerUnits ? 'وحدات صحيحة: MILP عبر Branch & Bound.' : 'وحدات مستمرة: LP.',
    ],
  };
}
