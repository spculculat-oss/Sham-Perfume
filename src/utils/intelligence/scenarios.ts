/**
 * SHAM FORMULA INTELLIGENCE — سيناريوهات محلية مستقلة (نسخ immutable).
 *
 * قاعدة البريف: «لا يُعدَّل على التركيبة الأصلية عند أي تحليل — كل سيناريو نسخة مستقلة».
 * الحفظ يأخذ نسخة JSON من الحالة وقت الحفظ؛ التحميل يعيد نسخة جديدة — لا مشاركة مراجع أبدًا.
 * التخزين localStorage (local-first) — المزامنة السحابية اختيارية لاحقًا.
 */
import type { AuditResult, BatchResult, CostResult, FormulaLine } from './formulaAnalysis';

export const SCENARIOS_STORAGE_KEY = 'sham_intelligence_scenarios_v1';
export const SCENARIOS_ENGINE_VERSION = 'sham-formula-intel-1.0.0';
const MAX_SCENARIOS = 50;

/** واجهة تخزين مصغّرة (قابلة للاختبار بمخزن في الذاكرة). */
export interface ScenarioStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** ملخص قابل للحفظ مع السيناريو (للمقارنة دون إعادة تحليل). */
export interface ScenarioSummary {
  sumPercent: number;
  auditOk: boolean;
  auditErrors: number;
  auditWarnings: number;
  costPerGram: number | null;
  costKnownPercent: number;
  batchG: number | null;
  bottles: number | null;
}

export interface FormulaScenario {
  id: string;
  createdAt: string;
  title: string;
  /** معرّف هدف التحليل المختار وقت الحفظ. */
  goal: string;
  /** نسخة مستقلة تمامًا من الأسطر وقت الحفظ. */
  lines: FormulaLine[];
  summary: ScenarioSummary;
  engineVersion: string;
}

export interface SaveScenarioInput {
  title: string;
  goal: string;
  lines: FormulaLine[];
  audit: AuditResult;
  cost: CostResult;
  batch: BatchResult | null;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** يقرأ كل السيناريوهات — ملف تالف يُتجاهل بأمان. */
export function loadScenarios(storage: ScenarioStorage): FormulaScenario[] {
  try {
    const raw = storage.getItem(SCENARIOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s): s is FormulaScenario =>
      !!s && typeof s.id === 'string' && Array.isArray(s.lines) && typeof s.title === 'string');
  } catch {
    return [];
  }
}

/**
 * يحفظ نسخة مستقلة من التركيبة + ملخص نتائجها.
 * الأسطر المُمرَّرة لا تتغير إطلاقًا (تُنسخ داخليًا) — الاختبار يثبت ذلك.
 */
export function saveScenario(storage: ScenarioStorage, input: SaveScenarioInput): FormulaScenario {
  const scenario: FormulaScenario = {
    id: `sc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    title: input.title.trim() || 'سيناريو بدون اسم',
    goal: input.goal,
    lines: clone(input.lines),
    summary: {
      sumPercent: input.audit.sumPercent,
      auditOk: input.audit.ok,
      auditErrors: input.audit.counts.errors,
      auditWarnings: input.audit.counts.warnings,
      costPerGram: input.cost.costPerGram,
      costKnownPercent: input.cost.coverage.knownPercent,
      batchG: input.batch?.batchG ?? null,
      bottles: input.batch?.bottles ?? null,
    },
    engineVersion: SCENARIOS_ENGINE_VERSION,
  };

  const all = loadScenarios(storage);
  all.unshift(scenario); // الأحدث أولًا
  const trimmed = all.slice(0, MAX_SCENARIOS);
  storage.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(trimmed));
  return clone(scenario);
}

/** يحذف سيناريو بالمعرّف — يعيد القائمة الجديدة. */
export function deleteScenario(storage: ScenarioStorage, id: string): FormulaScenario[] {
  const remaining = loadScenarios(storage).filter((s) => s.id !== id);
  storage.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(remaining));
  return remaining;
}

/** يحمّل سيناريو إلى المحرر كنسخة عمل جديدة — الأصل المحفوظ لا يتأثر. */
export function materializeScenario(scenario: FormulaScenario): FormulaLine[] {
  return clone(scenario.lines);
}

export interface ScenarioDiffRow {
  key: string;
  nameAr: string;
  nameEn: string;
  pctA: number | null;
  pctB: number | null;
  delta: number;
}

export interface ScenarioComparison {
  rows: ScenarioDiffRow[];
  onlyInA: ScenarioDiffRow[];
  onlyInB: ScenarioDiffRow[];
  costDelta: number | null;
  sumDelta: number;
}

/** مقارنة سيناريوهات: فروق النسب مادة بمادة + فرق التكلفة. */
export function compareScenarios(a: FormulaScenario, b: FormulaScenario): ScenarioComparison {
  const keyOf = (l: FormulaLine) => l.materialId || `${l.nameEn || ''}|${l.nameAr || ''}`.toLowerCase();
  const mapA = new Map(a.lines.map((l) => [keyOf(l), l]));
  const mapB = new Map(b.lines.map((l) => [keyOf(l), l]));
  const keys = [...new Set([...mapA.keys(), ...mapB.keys()])];

  const rows: ScenarioDiffRow[] = [];
  const onlyInA: ScenarioDiffRow[] = [];
  const onlyInB: ScenarioDiffRow[] = [];

  for (const key of keys) {
    const la = mapA.get(key);
    const lb = mapB.get(key);
    const base = { key, nameAr: (la ?? lb)!.nameAr, nameEn: (la ?? lb)!.nameEn };
    if (la && lb) {
      const delta = Math.round((lb.percentage - la.percentage) * 1e6) / 1e6;
      if (delta !== 0) rows.push({ ...base, pctA: la.percentage, pctB: lb.percentage, delta });
    } else if (la) {
      onlyInA.push({ ...base, pctA: la.percentage, pctB: null, delta: -la.percentage });
    } else if (lb) {
      onlyInB.push({ ...base, pctA: null, pctB: lb.percentage, delta: lb.percentage });
    }
  }

  const costA = a.summary.costPerGram;
  const costB = b.summary.costPerGram;
  return {
    rows,
    onlyInA,
    onlyInB,
    costDelta: costA !== null && costB !== null ? Math.round((costB - costA) * 1e6) / 1e6 : null,
    sumDelta: Math.round((b.summary.sumPercent - a.summary.sumPercent) * 1e6) / 1e6,
  };
}
