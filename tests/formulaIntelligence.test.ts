import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeCost, auditFormula, planBatch, type FormulaLine } from '../src/utils/intelligence/formulaAnalysis';
import { CSV_HEADER, formatFormulaCsv, parseFormulaCsv } from '../src/utils/intelligence/formulaCsv';
import {
  compareScenarios, deleteScenario, loadScenarios, materializeScenario,
  saveScenario, type ScenarioStorage,
} from '../src/utils/intelligence/scenarios';

/**
 * SHAM FORMULA INTELLIGENCE — اختبارات المرحلة4: تدقيق، تكلفة (مثال البريف 4.3)،
 * دفعات، CSV بنموذجه، وسيناريوهات مستقلة لا تمس الأصل.
 */

const line = (over: Partial<FormulaLine> & { id: string; percentage: number }): FormulaLine => ({
  nameAr: 'مادة', nameEn: 'Material', ...over,
});

const memStorage = (): ScenarioStorage & { dump(): string | null } => {
  const m = new Map<string, string>();
  return {
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    setItem: (k, v) => { m.set(k, v); },
    dump: () => m.get('sham_intelligence_scenarios_v1') ?? null,
  };
};

/* ─── التدقيق ─── */

test('audit: تركيبة سليمة = ok بلا أخطاء، وخلل المجموع = error صريح', () => {
  const good = [line({ id: 'a', percentage: 60 }), line({ id: 'b', percentage: 40 })];
  const r1 = auditFormula(good);
  assert.equal(r1.ok, true);
  assert.equal(r1.sumPercent, 100);
  assert.equal(r1.counts.errors, 0);

  const bad = [line({ id: 'a', percentage: 60 }), line({ id: 'b', percentage: 30 })];
  const r2 = auditFormula(bad);
  assert.equal(r2.ok, false);
  assert.equal(r2.sumPercent, 90);
  const finding = r2.findings.find((f) => f.code === 'sum_not_100');
  assert.ok(finding, 'خلل المجموع يُبلَّغ عنه');
  assert.equal(finding!.severity, 'error');
});

test('audit: نسبة صفرية/سالبة خطأ، والتكرار تحذير، والتغطية الناقصة تُعلَّم', () => {
  const r = auditFormula([
    line({ id: 'a', percentage: 50, costPerGram: 2 }),
    line({ id: 'b', percentage: 50, costPerGram: 3 }),
    line({ id: 'c', percentage: 0 }),
    line({ id: 'd', percentage: 10, nameEn: 'Dup', nameAr: 'مكرر' }),
    line({ id: 'e', percentage: 10, nameEn: 'Dup', nameAr: 'مكرر' }),
  ]);
  assert.ok(r.findings.some((f) => f.code === 'invalid_percentage' && f.lineIds.includes('c')));
  assert.ok(r.findings.some((f) => f.code === 'duplicate_material' && f.lineIds.includes('d') && f.lineIds.includes('e')));
  // الأسطر a,b بها تكلفة؛ d,e بلا → missing_cost يضم d,e
  const missing = r.findings.find((f) => f.code === 'missing_cost')!;
  assert.ok(missing.lineIds.includes('d') && missing.lineIds.includes('e'));
  assert.ok(!missing.lineIds.includes('a'));
});

test('audit: المادة المخففة تُبلَّغ عن جزء المذيب غير المحتسب (info لا ادعاء سلامة)', () => {
  const r = auditFormula([line({ id: 'a', percentage: 100, dilutionFactor: 0.1 })]);
  const info = r.findings.find((f) => f.code === 'dilution_solvent_unaccounted');
  assert.ok(info);
  assert.equal(info!.severity, 'info');
  assert.match(info!.messageEn, /solvent share/);
  assert.equal(r.ok, true, 'المخفف ليس خطأً');
});

test('audit: ربط بمعرّف غائب عن الموسوعة = تحذير، والموسوعة الحاضرة لا تُنتج تحذيرًا', () => {
  const idx = new Map([['mat-ambroxan', { casNumber: '6790-58-5' }]]);
  const withLink = auditFormula([line({ id: 'a', percentage: 100, materialId: 'mat-ambroxan' })], idx);
  assert.ok(!withLink.findings.some((f) => f.code === 'unlinked_material'));
  const broken = auditFormula([line({ id: 'a', percentage: 100, materialId: 'mat-ghost' })], idx);
  assert.ok(broken.findings.some((f) => f.code === 'unlinked_material'));
});

/* ─── التكلفة ─── */

test('cost: مثال البريف C = 4.3 جنيه + ترتيب المساهمات وتغطية صريحة', () => {
  const r = analyzeCost([
    line({ id: '1', percentage: 30, costPerGram: 2, nameEn: 'Iso E Super' }),
    line({ id: '2', percentage: 20, costPerGram: 8, nameEn: 'Ambroxan' }),
    line({ id: '3', percentage: 30, costPerGram: 3, nameEn: 'Hedione' }),
    line({ id: '4', percentage: 20, costPerGram: 6, nameEn: 'Musk' }),
  ]);
  assert.ok(Math.abs(r.costPerGram! - 4.3) < 1e-9, `C=${r.costPerGram}`);
  assert.equal(r.coverage.knownPercent, 100);
  assert.equal(r.topContributors[0].nameEn, 'Ambroxan', 'أعلى مساهمة: 0.2×8=1.6');
  assert.equal(r.topContributors[0].lineCost, 1.6);
});

test('cost: سطر بلا سعر لا يُخمَّن — التكلفة تُحسب من المعروف والتغطية تُصرَّح', () => {
  const r = analyzeCost([
    line({ id: 'a', percentage: 70, costPerGram: 4 }),
    line({ id: 'b', percentage: 30 }),
  ]);
  assert.equal(r.costPerGram, 2.8);
  assert.equal(r.coverage.knownPercent, 70);
  assert.deepEqual(r.missingCostLineIds, ['b']);
  const none = analyzeCost([line({ id: 'x', percentage: 100 })]);
  assert.equal(none.costPerGram, null, 'لا مادة معروفة ⇒ لا تكلفة — لا صفر كاذب');
});

/* ─── الدفعات ─── */

test('batch: دفعة 1000g بفاقد 2% وزجاجة 50ml وكثافة 0.92', () => {
  const r = planBatch(
    [line({ id: 'a', percentage: 60 }), line({ id: 'b', percentage: 40 })],
    { batchG: 1000, bottleMl: 50, lossPct: 2, densityGPerMl: 0.92 },
  );
  assert.equal(r.lines[0].baseG, 600);
  assert.equal(r.lines[0].withLossG, 612);
  assert.equal(r.lines[1].withLossG, 408);
  assert.equal(r.totalWithLossG, 1020);
  // سعة الزجاجة 50×0.92=46g ⇒ floor(1000/46)=21
  assert.equal(r.bottleCapacityG, 46);
  assert.equal(r.bottles, 21);
  assert.equal(r.densityAssumed, false);
});

test('batch: غياب الكثافة يُعلَم بدل إخفائه (k=1 مع علم densityAssumed)', () => {
  const r = planBatch([line({ id: 'a', percentage: 100 })], { batchG: 500, bottleMl: 100 });
  assert.equal(r.densityAssumed, true);
  assert.equal(r.densityUsed, 1);
  assert.equal(r.bottles, 5);
  const noBottle = planBatch([line({ id: 'a', percentage: 100 })], { batchG: 500 });
  assert.equal(noBottle.bottles, null, 'بلا زجاجة ⇒ لا عدد — لا تخمين');
});

/* ─── CSV ─── */

test('csv: استيراد بالقالب + احترام الفاصلة داخل الاقتباسات + أخطاء بترقيم الصفوف', () => {
  const text = [
    CSV_HEADER,
    'Iso E Super,إيزو إي سوبر,30,2,base,',
    '"Musk, white",مسك أبيض,20,6,solvent,',
    ',,50,1,base,',
    'No Pct,,abc,1,base,',
  ].join('\n');
  const { lines, errors } = parseFormulaCsv(text);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].nameEn, 'Iso E Super');
  assert.equal(lines[1].nameEn, 'Musk, white', 'فاصلة داخل اقتباس محفوظة');
  assert.equal(lines[1].costPerGram, 6);
  assert.equal(errors.length, 2);
  assert.match(errors[0], /الصف 4/, 'الصف الفارغ (مع احتساب الرأس كصف1)');
  assert.match(errors[1], /الصف 5/);
});

test('csv: الرؤوس العربية مقبولة، والتصدير يعيد استيرادًا مكافئًا', () => {
  const arabic = ['الاسم (إنجليزي),الاسم (عربي),النسبة,تكلفة الجرام,النوع,التخفيف', 'Ambroxan,أمبروكسان,20,8,base,'].join('\n');
  const parsed = parseFormulaCsv(arabic);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.lines[0].percentage, 20);

  const original: FormulaLine[] = [
    { id: '1', nameEn: 'A, with comma', nameAr: 'أ', percentage: 50.5, costPerGram: 1.25, noteRole: 'top' },
    { id: '2', nameEn: 'B', nameAr: 'ب', percentage: 49.5, noteRole: 'base', dilutionFactor: 0.1 },
  ];
  const round = parseFormulaCsv(formatFormulaCsv(original));
  assert.equal(round.errors.length, 0);
  assert.equal(round.lines.length, 2);
  assert.equal(round.lines[0].nameEn, 'A, with comma');
  assert.equal(round.lines[0].percentage, 50.5);
  assert.equal(round.lines[1].dilutionFactor, 0.1);
});

/* ─── السيناريوهات ─── */

test('scenario: الحفظ ينسخ الأسطر — تعديل المحرر لاحقًا لا يمس المحفوظ أبدًا', () => {
  const storage = memStorage();
  const live: FormulaLine[] = [line({ id: 'a', percentage: 70, costPerGram: 2 }), line({ id: 'b', percentage: 30 })];
  const audit = auditFormula(live);
  const cost = analyzeCost(live);

  const saved = saveScenario(storage, { title: 'أساسي', goal: 'cost', lines: live, audit, cost, batch: null });
  assert.equal(saved.summary.costPerGram, cost.costPerGram);

  // المستخدم يعدّل المحرر بعد الحفظ
  live[0].percentage = 10;
  live.push(line({ id: 'c', percentage: 90 }));

  const loaded = loadScenarios(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].lines.length, 2, 'النسخة المحفوظة لم تتأثر بإضافة سطر');
  assert.equal(loaded[0].lines[0].percentage, 70, 'النسبة المحفوظة70 لم تتغير إلى 10');

  // التحميل إلى المحرر يعطي نسخة جديدة — تعديلها لا يمس المخزن
  const editable = materializeScenario(loaded[0]);
  editable[0].percentage = 5;
  assert.equal(loadScenarios(storage)[0].lines[0].percentage, 70);
});

test('scenario: مقارنة سيناريوهات تُظهر فروق النسب والتكلفة — والحذف يعمل', () => {
  const storage = memStorage();
  const mk = (title: string, pctA: number, cost: number) => {
    const lines = [line({ id: 'a', percentage: pctA, costPerGram: cost, nameEn: 'X', materialId: 'mat-x' }),
      line({ id: 'b', percentage: 100 - pctA, nameEn: 'Y', materialId: 'mat-y' })];
    return saveScenario(storage, {
      title, goal: 'cost', lines, audit: auditFormula(lines), cost: analyzeCost(lines), batch: null,
    });
  };
  const s1 = mk('أ', 60, 2);
  const s2 = mk('ب', 75, 3);

  const diff = compareScenarios(s1, s2);
  assert.equal(diff.rows.length, 2, 'X وY تغيّرتا');
  const rowX = diff.rows.find((r) => r.key === 'mat-x')!;
  assert.equal(rowX.delta, 15);
  assert.equal(rowX.pctA, 60);
  assert.equal(rowX.pctB, 75);
  const rowY = diff.rows.find((r) => r.key === 'mat-y')!;
  assert.equal(rowY.delta, -15);
  assert.ok(diff.costDelta !== null && diff.costDelta > 0);

  const after = deleteScenario(storage, s1.id);
  assert.equal(after.length, 1);
  assert.equal(loadScenarios(storage)[0].id, s2.id);

  // ملف تالف لا يُسقط القراءة
  storage.setItem('sham_intelligence_scenarios_v1', '{broken');
  assert.deepEqual(loadScenarios(storage), []);
});
