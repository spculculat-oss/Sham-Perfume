import assert from 'node:assert/strict';
import test from 'node:test';
import { solve } from '../server/intelligence/solver/simplex';
import { buildBatchPlanningProblem, buildSupplierCostProblem, evaluateFormulaCost } from '../server/intelligence/solver/problems';
import type { SolverProblem } from '../server/intelligence/solver/types';

/**
 * SHAM INTELLIGENCE — اختبارات المرحلة 3: أمثلة مرجعية معروفة النتيجة،
 * حالات (amthal/ghair mumkin/ghair mahdod) بصراحة، وتمييز الأمثلية المُثبتة عن التقريبية.
 */

const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

test('تكلفة التركيبة بمعادلة البريف: C = Σ xᵢcᵢ = 4.3 جنيه', () => {
  const { costPerGram, breakdown } = evaluateFormulaCost([
    { name: 'Iso E Super', percentage: 30, costPerGram: 2 },
    { name: 'Ambroxan', percentage: 20, costPerGram: 8 },
    { name: 'Hedione', percentage: 30, costPerGram: 3 },
    { name: 'Musk', percentage: 20, costPerGram: 6 },
  ]);
  assert.ok(near(costPerGram, 4.3), `C=${costPerGram}`);
  assert.equal(breakdown.length, 4);
  assert.ok(near(breakdown.reduce((s, b) => s + b.lineCost, 0), 4.3));
});

test('LP أمثل مُثبت: max 3x+5y القيود الكلاسيكية → (2,6)=36 والقيود المؤثرة ظاهرة', () => {
  const problem: SolverProblem = {
    title: 'classic',
    objective: { sense: 'max', coeffs: { x: 3, y: 5 } },
    variables: [{ name: 'x' }, { name: 'y' }],
    constraints: [
      { name: 'c-x≤4', coeffs: { x: 1 }, op: '<=', rhs: 4 },
      { name: 'c-2y≤12', coeffs: { y: 2 }, op: '<=', rhs: 12 },
      { name: 'c-3x+2y≤18', coeffs: { x: 3, y: 2 }, op: '<=', rhs: 18 },
    ],
  };
  const r = solve(problem);
  assert.equal(r.status, 'optimal');
  assert.equal(r.provenOptimal, true);
  assert.equal(r.method, 'two-phase-simplex');
  assert.ok(near(r.objectiveValue!, 36), `obj=${r.objectiveValue}`);
  assert.ok(near(r.assignments.x, 2) && near(r.assignments.y, 6));
  assert.ok(r.activeConstraints.includes('c-2y≤12'), 'القيد الثاني مؤثر (y=6 على الحد)');
  assert.ok(r.activeConstraints.includes('c-3x+2y≤18'), 'القيد الثالث مؤثر');
  assert.ok(!r.activeConstraints.includes('c-x≤4'), 'القيد الأول غير مؤثر (x=2 فراغه 2)');
  assert.ok(r.messageAr.length > 0);
});

test('غير ممكن: لا حل يحقق x+y≤1 و x+y≥3 معًا', () => {
  const r = solve({
    title: 'infeasible',
    objective: { sense: 'max', coeffs: { x: 1 } },
    variables: [{ name: 'x' }, { name: 'y' }],
    constraints: [
      { name: 'le', coeffs: { x: 1, y: 1 }, op: '<=', rhs: 1 },
      { name: 'ge', coeffs: { x: 1, y: 1 }, op: '>=', rhs: 3 },
    ],
  });
  assert.equal(r.status, 'infeasible');
  assert.equal(r.objectiveValue, null);
  assert.ok(r.messageAr.includes('لا يوجد حل'));
});

test('غير محدود: max x و x≥1 بلا سقف', () => {
  const r = solve({
    title: 'unbounded',
    objective: { sense: 'max', coeffs: { x: 1 } },
    variables: [{ name: 'x' }],
    constraints: [{ name: 'floor', coeffs: { x: 1 }, op: '>=', rhs: 1 }],
  });
  assert.equal(r.status, 'unbounded');
  assert.equal(r.objectiveValue, null);
});

test('lower≠0 مرفوض برسالة صريحة لا بصمت', () => {
  assert.throws(
    () => solve({
      title: 'lb',
      objective: { sense: 'max', coeffs: { x: 1 } },
      variables: [{ name: 'x', lower: 2 }],
      constraints: [],
    }),
    /lower≠0/,
  );
});

test('مشتريات LP: التوزيع الأرخص يُختار والميزانية غير المكافية تُعلن غير ممكنة', () => {
  const build = (budget?: number) =>
    buildSupplierCostProblem({
      requirements: [{ material: 'Ambroxan', requiredQty: 100, options: [
        { supplier: 'S1', price: 2 },
        { supplier: 'S2', price: 3 },
      ] }],
      budget,
    });
  const r = solve(build());
  assert.equal(r.status, 'optimal');
  assert.ok(near(r.objectiveValue!, 200), `obj=${r.objectiveValue}`);
  assert.ok(near(r.assignments['qty:Ambroxan:S1'], 100));
  assert.ok(near(r.assignments['qty:Ambroxan:S2'] ?? 0, 0));
  assert.ok(r.activeConstraints.includes('demand:Ambroxan'));

  const overBudget = solve(build(150));
  assert.equal(overBudget.status, 'infeasible', 'الأرخص 200 > 150 — لا حل');
});

test('MILP مصدر واحد: Branch & Bound يُثبت الاختيار الصحيح', () => {
  const r = solve(
    buildSupplierCostProblem({
      singleSource: true,
      requirements: [
        { material: 'M1', requiredQty: 100, options: [{ supplier: 'A', price: 2 }, { supplier: 'B', price: 4 }] },
        { material: 'M2', requiredQty: 50, options: [{ supplier: 'C', price: 6 }, { supplier: 'D', price: 5 }] },
      ],
    }),
  );
  assert.equal(r.status, 'optimal');
  assert.equal(r.provenOptimal, true);
  assert.equal(r.method, 'branch-and-bound');
  assert.ok((r.nodes ?? 0) >= 1);
  // الأرخص: M1 من A (200) + M2 من D (250) = 450
  assert.ok(near(r.objectiveValue!, 450), `obj=${r.objectiveValue}`);
  assert.ok(near(r.assignments['src:M1:A'], 1));
  assert.ok(near(r.assignments['src:M2:D'], 1));
  assert.equal(r.assignments['qty:M1:B'], 0);
});

test('MILP: الاسترخاء الشبيهي كسري (45) والحل الصحيح الصحيح (43) — مُثبَت لا مُقرَّب', () => {
  const base = {
    title: 'integer-demo',
    objective: { sense: 'max' as const, coeffs: { x: 10, y: 6 } },
    constraints: [{ name: 'cap', coeffs: { x: 1, y: 1 }, op: '<=' as const, rhs: 4.5 }],
  };
  const lp = solve({ ...base, variables: [{ name: 'x' }, { name: 'y' }] });
  assert.equal(lp.status, 'optimal');
  assert.ok(near(lp.objectiveValue!, 45), `LP relaxation=${lp.objectiveValue}`);
  assert.ok(near(lp.assignments.x, 4.5), 'الاسترخاء يعطي x كسريًا');

  const milp = solve({ ...base, variables: [{ name: 'x', integer: true }, { name: 'y' }] });
  assert.equal(milp.status, 'optimal');
  assert.equal(milp.provenOptimal, true, 'شجرة الفروع اكتملت — أمثلية مُثبتة');
  assert.equal(milp.method, 'branch-and-bound');
  assert.ok(near(milp.objectiveValue!, 43), `MILP=${milp.objectiveValue}`);
  assert.ok(near(milp.assignments.x, 4) && near(milp.assignments.y, 0.5));
  assert.ok((milp.nodes ?? 0) >= 2, 'فرعان على الأقل');
});

test('تخطيط إنتاج: أقصى ربح بموارد محدودة (105 عند التقاطع الكسري)', () => {
  const r = solve(
    buildBatchPlanningProblem({
      products: [
        { name: 'A', profitPerUnit: 5 },
        { name: 'B', profitPerUnit: 4 },
      ],
      resources: [
        { name: 'material', perUnitUse: { A: 2, B: 3 }, available: 60 },
        { name: 'machine', perUnitUse: { A: 3, B: 1 }, available: 45 },
      ],
    }),
  );
  assert.equal(r.status, 'optimal');
  // القمة: 2a+3b=60 و3a+b=45 → a=75/7≈10.714 , b=90/7≈12.857 → 5a+4b=105
  assert.ok(near(r.objectiveValue!, 105, 1e-4), `obj=${r.objectiveValue}`);
  assert.ok(near(r.assignments['qty:A'], 75 / 7, 1e-4));
  assert.ok(near(r.assignments['qty:B'], 90 / 7, 1e-4));
  assert.ok(r.activeConstraints.includes('resource:material'));
  assert.ok(r.activeConstraints.includes('resource:machine'));
});
