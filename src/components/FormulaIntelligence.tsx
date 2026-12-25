import React, { useMemo, useState } from 'react';
import {
  AlertTriangle, BarChart3, Beaker, CheckCircle2, ClipboardList, Cloud, CreditCard, Download, Factory, GitCompare,
  Info, Package, Play, Plus, Printer, Save, Search, ShoppingCart, Target, Trash2, Upload,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { loc, makeT } from '../لغات/localize';
import { numeralLocaleTag, parseLocalizedNumber } from '../لغات/numerals';
import { SupportedLanguage } from '../types/i18n';
import { LocalizedNumberInput } from './LocalizedNumberInput';
import { RAW_MATERIALS_DATABASE } from '../data/rawMaterials';
import {
  analyzeCost, auditFormula, planBatch,
  type FormulaLine, type NoteRole,
} from '../utils/intelligence/formulaAnalysis';
import { CSV_HEADER, formatFormulaCsv, parseFormulaCsv } from '../utils/intelligence/formulaCsv';
import {
  compareScenarios, deleteScenario, loadScenarios, materializeScenario, saveScenario,
  type FormulaScenario,
} from '../utils/intelligence/scenarios';
import { LegalDisclaimer } from './LegalDisclaimer';
import { FormulaCloudVaultTab, FormulaWorldFirstTab } from './FormulaCloudAndWorldFirst';
import { runOptimize, type OptimizeResult } from '../utils/intelligence/optimizeApi';
import { cloudFormulaShareTokenFromHash } from '../utils/intelligence/cloudVaultApi';

/**
 * SHAM FORMULA INTELLIGENCE — واجهة المرحلة4: إدخال التركيبة (يدوي/موسوعة/CSV)،
 * اختيار الهدف، ثم تدقيق + تكلفة + تخطيط دفعة، وسيناريوهات مستقلة، وتقرير قابل للطباعة.
 *
 * نصوص القوالب تمر عبر L (ar+en) — الفرنسية/الهندية تُملأ لاحقًا عبر aiPacks،
 * واختبارات i18n الجديدة يجب أن تمر عبر makeT لا نصوص JSX خام.
 *
 * صلاحيات: تحليلات محلية مجانية — لا ادعاءات IFRA ولا تكافؤ شمسي من رياضيات التكلفة
 * (انظر LegalDisclaimer وسطر الأمانة في التقرير).
 */

const S = {
  title: { ar: 'ذكاء التركيبات', en: 'Formula Intelligence' },
  subtitle: {
    ar: 'أدخل تركيبتك، اختر هدفك، واحصل على تدقيق وتكلفة وتخطيط دفعة — تحليل محلي مجاني.',
    en: 'Enter your formula, pick a goal, and get an audit, cost, and batch plan — free local analysis.',
  },
  localNote: {
    ar: 'التحليلات الأساسية محلية ومجانية دائماً؛ أما محرك التحسين المتقدم والخزنة السحابية فيعملان عبر بنك شام / WorldFirst.',
    en: 'Core formula analyses run locally for free; advanced optimization & private cloud vault run via Sham Bank / WorldFirst.',
  },
  tabEntry: { ar: 'التركيبة', en: 'Formula' },
  tabResults: { ar: 'النتائج', en: 'Results' },
  tabScenarios: { ar: 'السيناريوهات', en: 'Scenarios' },
  tabVault: { ar: 'الخزنة السحابية', en: 'Cloud Vault' },
  tabWorldFirst: { ar: 'رصيد WorldFirst', en: 'WorldFirst Credits' },
  optWalletLeft: { ar: 'الرصيد المتبقي بعد التحسين:', en: 'Remaining credits after optimization:' },

  goal: { ar: 'هدف التحليل', en: 'Analysis goal' },
  goalProduce: { ar: 'إنتاج جديد (تكلفة وناتج)', en: 'New production (cost & output)' },
  goalNotes: { ar: 'تحليل ملاحظات', en: 'Notes analysis' },
  goalPlan: { ar: 'مخطط مبيعات', en: 'Sales plan' },
  goalSuppliers: { ar: 'تحليل موردين', en: 'Supplier analysis' },
  goalAudit: { ar: 'تدقيق تركيبة', en: 'Formula audit' },
  goalCost: { ar: 'تكلفة إنتاج', en: 'Production cost' },
  goalBatch: { ar: 'تخطيط دفعة', en: 'Batch planning' },

  colMaterial: { ar: 'المادة', en: 'Material' },
  colPct: { ar: 'النسبة %', en: '% of concentrate' },
  colCost: { ar: 'ج/جم', en: 'EGP/g' },
  colRole: { ar: 'الدور', en: 'Role' },
  addRow: { ar: 'إضافة سطر', en: 'Add row' },
  materialPh: { ar: 'ابحث في الموسوعة…', en: 'Search encyclopedia…' },
  pickMaterial: { ar: 'إضافة من الموسوعة', en: 'Add from encyclopedia' },

  roleBase: { ar: 'أساس', en: 'Base' },
  roleSolvent: { ar: 'مذيب', en: 'Solvent' },
  roleTop: { ar: 'علوي', en: 'Top' },
  roleHeart: { ar: 'قلب', en: 'Heart' },
  roleOther: { ar: 'أخرى', en: 'Other' },
  roleNone: { ar: '—', en: '—' },

  importHead: { ar: 'استيراد / تصدير CSV', en: 'CSV import / export' },
  importPh: { ar: 'ألصق محتوى القالب هنا…', en: 'Paste template content here…' },
  doImport: { ar: 'استيراد', en: 'Import' },
  doExport: { ar: 'تصدير القالب', en: 'Export template' },
  importDone: { ar: 'تم الاستيراد.', en: 'Imported.' },

  auditHead: { ar: 'نتيجة التدقيق', en: 'Audit result' },
  auditOk: { ar: 'التركيبة سليمة.', en: 'Formula looks sound.' },
  costHead: { ar: 'تكلفة التركيبة', en: 'Formula cost' },
  costPerGram: { ar: 'التكلفة لكل جرام', en: 'Cost per gram' },
  costPerKg: { ar: 'التكلفة لكل كجم', en: 'Cost per kilo' },
  costCoverage: { ar: 'التغطية', en: 'Coverage' },
  costNone: {
    ar: 'لا تكلفة معلَنة: لا سعر معروف لأي مادة — أضف الأسعار أولاً.',
    en: 'No cost computable: no known price for any material — add prices first.',
  },
  costMissing: { ar: 'أسطر بلا سعر (غير محتسبة):', en: 'Lines without price (excluded):' },
  topContrib: { ar: 'أعلى المساهمات في التكلفة', en: 'Top cost contributors' },

  batchHead: { ar: 'تخطيط الدفعة', en: 'Batch plan' },
  batchG: { ar: 'حجم الدفعة (جم)', en: 'Batch size (g)' },
  bottleMl: { ar: 'سعة الزجاجة (مل)', en: 'Bottle (ml)' },
  lossPct: { ar: 'نسبة الفاقد %', en: 'Loss %' },
  densityPh: { ar: 'الكثافة (جم/مل) — اختياري', en: 'Density (g/ml) — optional' },
  batchTotal: { ar: 'إجمالي بالفاقد', en: 'Total with loss' },
  batchBottles: { ar: 'عدد الزجاجات', en: 'Bottles' },
  batchBottleCap: { ar: 'سعة الزجاجة بالجرام', en: 'Bottle capacity' },
  densityAssumed: {
    ar: 'الكثافة غير معلنة ⇒ افتراض 1.0 (يُعلَم ولا يُخفي).',
    en: 'Density not stated ⇒ assumed 1.0 (flagged, not hidden).',
  },
  batchLine: { ar: 'السطر', en: 'Line' },
  batchBase: { ar: 'الأساسي', en: 'Base' },
  batchWithLoss: { ar: 'مع الفاقد', en: 'With loss' },
  print: { ar: 'طباعة / حفظ PDF', en: 'Print / Save PDF' },

  scenHead: { ar: 'السيناريوهات المحفوظة', en: 'Saved scenarios' },
  scenTitlePh: { ar: 'اسم السيناريو…', en: 'Scenario name…' },
  scenSave: { ar: 'حفظ نسخة', en: 'Save copy' },
  scenSaved: { ar: 'تم حفظ النسخة.', en: 'Copy saved.' },
  scenEmpty: { ar: 'لا سيناريوهات بعد — كل حفظة نسخة مستقلة لا تمس تركيبتك الأصلية.', en: 'No scenarios yet — each save is an independent copy that never touches your original formula.' },
  scenLoad: { ar: 'تحميل', en: 'Load' },
  scenDelete: { ar: 'حذف', en: 'Delete' },
  scenCompare: { ar: 'مقارنة', en: 'Compare' },
  compareHead: { ar: 'المقارنة', en: 'Comparison' },
  compareNone: { ar: 'اختر سيناريوين للمقارنة.', en: 'Pick two scenarios to compare.' },
  deltaMat: { ar: 'المادة', en: 'Material' },
  deltaA: { ar: 'أ %', en: 'A %' },
  deltaB: { ar: 'ب %', en: 'B %' },
  delta: { ar: 'التغيير', en: 'Delta' },
  deltaCost: { ar: 'فرق التكلفة', en: 'Cost delta' },
  scenarioCopied: { ar: 'سُلِّح إلى المحرر كنسخة جديدة.', en: 'Loaded into the editor as a fresh copy.' },

  honesty: {
    ar: 'أمانة النتائج: التكلفة وحدها لا تعني تكافؤًا شميًا، وتحذير السلامة لا يعني مطابقة IFRA — التحقق من المصادر واجب.',
    en: 'Result honesty: cost math alone never means olfactory equivalence, and a safety warning is not IFRA compliance — verify sources.',
  },

  tabOptimize: { ar: 'التحسين', en: 'Optimize' },
  optIntro: {
    ar: 'المسائل تُحل على الخادم (LP/MILP) — النتائج عرضية: لا شراء ولا تغيير سعر أو مخزون.',
    en: 'Problems are solved on the server (LP/MILP) — results are advisory: no purchases, no price or stock changes.',
  },
  optUnavailable: {
    ar: 'هذه النسخة ثابتة بلا خادم — التحسين يحتاج واجهة الخادم (شغّلها عبر Vercel/الخادم).',
    en: 'This static build has no API server — optimization needs the endpoint (run it via Vercel/the server).',
  },
  optSupHead: { ar: 'تحسين تكلفة المشتريات', en: 'Purchase cost optimization' },
  optSupHint: {
    ar: 'لكل خامة: الكمية المطلوبة وخيارات الموردين بسعر الوحدة — الحد الأدنى للإجمالي، أو ضع ميزانية كقيد.',
    en: 'Per material: required qty and supplier options with unit price — minimize the total, or add a budget cap.',
  },
  optBatchHead: { ar: 'تخطيط الإنتاج والأرباح', en: 'Production & profit planning' },
  optBatchHint: {
    ar: 'منتجات بأرباح وحدوية وموارد محدودة — أقصى ربح ممكن ضمن الرصيد المتاح.',
    en: 'Products with unit profit and limited resources — maximum profit within available capacity.',
  },
  optMaterial: { ar: 'الخامة', en: 'Material' },
  optQty: { ar: 'الكمية المطلوبة', en: 'Required qty' },
  optSupplierCol: { ar: 'المورد', en: 'Supplier' },
  optPriceCol: { ar: 'سعر الوحدة', en: 'Unit price' },
  optLead: { ar: 'أيام التوريد (اختياري)', en: 'Lead days (optional)' },
  optAddReq: { ar: 'خامة', en: 'Material' },
  optAddOpt: { ar: 'مورد', en: 'Supplier' },
  optBudget: { ar: 'ميزانية قصوى (اختياري)', en: 'Max budget (optional)' },
  optSingle: { ar: 'مصدر واحد لكل خامة (MILP)', en: 'Single source per material (MILP)' },
  optRun: { ar: 'حلّ المسألة', en: 'Solve' },
  optBusy: { ar: 'جارٍ الحل…', en: 'Solving…' },
  optProduct: { ar: 'المنتج', en: 'Product' },
  optProfit: { ar: 'ربح الوحدة', en: 'Profit / unit' },
  optResource: { ar: 'المورد', en: 'Resource' },
  optAvailable: { ar: 'المتاح', en: 'Available' },
  optUseOf: { ar: 'استهلاك الوحدة من', en: 'Per-unit use of' },
  optInteger: { ar: 'وحدات صحيحة (زجاجات كاملة)', en: 'Integer units (whole bottles)' },
  optAddProduct: { ar: 'منتج', en: 'Product' },
  optAddResource: { ar: 'مورد', en: 'Resource' },
  optObjectiveMin: { ar: 'إجمالي التكلفة', en: 'Total cost' },
  optObjectiveMax: { ar: 'الربح المتوقع', en: 'Expected profit' },
  optAssignments: { ar: 'القيم الحالية', en: 'Assignments' },
  optActive: { ar: 'القيود المؤثرة', en: 'Active constraints' },
  optProof: { ar: 'الإثبات', en: 'Proof' },
  optProven: { ar: 'الأمثلية مُثبتة رياضيًا', en: 'Optimality proven' },
  optNotProven: { ar: 'حل قابل للتطبيق — الأمثلية غير مُثبتة', en: 'Feasible — optimality not proven' },
  optNotes: { ar: 'ملاحظات بناء المسألة', en: 'Problem notes' },
  optAdvisory: {
    ar: 'حساب عرضي فقط: لا يُنفَّذ أي شراء ولا يُغيَّر سعر أو مخزون — القرار لك.',
    en: 'Computational advisory only: no purchase is executed and no price or stock changes — the decision is yours.',
  },
  optFill: { ar: 'أكمل الحقول أولًا: ', en: 'Complete the fields first: ' },
  optDupProduct: { ar: 'اسم منتج مكرر', en: 'Duplicate product name' },
  stOptimal: { ar: 'أمثل مُثبت', en: 'Proven optimal' },
  stFeasible: { ar: 'قابل للتطبيق (غير مُثبت)', en: 'Feasible (not proven)' },
  stInfeasible: { ar: 'غير ممكن ضمن القيود', en: 'Infeasible within constraints' },
  stUnbounded: { ar: 'الدالة غير مقيدة', en: 'Unbounded' },
} as const;

const ROLES: Array<{ key: NoteRole; label: keyof typeof S }> = [
  { key: 'top', label: 'roleTop' },
  { key: 'heart', label: 'roleHeart' },
  { key: 'base', label: 'roleBase' },
  { key: 'solvent', label: 'roleSolvent' },
  { key: 'other', label: 'roleOther' },
];

const GOALS = [
  { key: 'produce', label: 'goalProduce' },
  { key: 'notes', label: 'goalNotes' },
  { key: 'plan', label: 'goalPlan' },
  { key: 'suppliers', label: 'goalSuppliers' },
  { key: 'audit', label: 'goalAudit' },
  { key: 'cost', label: 'goalCost' },
  { key: 'batch', label: 'goalBatch' },
] as const;

type Goal = (typeof GOALS)[number]['key'];
type View = 'entry' | 'results' | 'scenarios' | 'optimize' | 'vault' | 'worldfirst';

let seq = 1;
const newLine = (): FormulaLine => ({
  id: `f-${Date.now().toString(36)}-${seq++}`,
  nameAr: '', nameEn: '', percentage: 0,
});

/* مفاتيح ثابتة لصفوف نماذج التحسين (React keys + تتبع الحالة). */
const newKey = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${seq++}`;

interface SupOptionState { key: string; supplier: string; price: string; lead: string }
interface SupReqState { key: string; material: string; qty: string; options: SupOptionState[] }
interface BatProductState { key: string; name: string; profit: string }
interface BatResourceState { key: string; name: string; available: string; use: Record<string, string> }

const newSupReq = (): SupReqState => ({
  key: newKey('req'), material: '', qty: '',
  options: [{ key: newKey('opt'), supplier: '', price: '', lead: '' }],
});
const newBatProduct = (name = '', profit = ''): BatProductState => ({ key: newKey('prod'), name, profit });
const newBatResource = (productKeys: string[]): BatResourceState => ({
  key: newKey('res'), name: '', available: '',
  use: Object.fromEntries(productKeys.map((k) => [k, ''])),
});

const num = (v: string): number | null => {
  const n = parseLocalizedNumber(v);
  return Number.isFinite(n) ? n : null;
};

export const FormulaIntelligence: React.FC<{ currentLang: SupportedLanguage }> = ({ currentLang }) => {
  const { currentLang: ctxLang } = useLanguage();
  const lang: SupportedLanguage = currentLang || ctxLang;
  const L = makeT(lang, S);

  const [lines, setLines] = useState<FormulaLine[]>(() => [newLine()]);
  const [goal, setGoal] = useState<Goal>('cost');
  const [sharedCloudToken] = useState(() =>
    typeof window === 'undefined' ? '' : cloudFormulaShareTokenFromHash(window.location.hash)
  );
  const [view, setView] = useState<View>(sharedCloudToken ? 'vault' : 'entry');
  const [materialQuery, setMaterialQuery] = useState('');
  const [csvText, setCsvText] = useState('');
  const [csvMessage, setCsvMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [batchG, setBatchG] = useState('1000');
  const [bottleMl, setBottleMl] = useState('50');
  const [lossPct, setLossPct] = useState('0');
  const [density, setDensity] = useState('');
  const [scenarioTitle, setScenarioTitle] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [scenarios, setScenarios] = useState<FormulaScenario[]>(() => loadScenarios(globalThis.localStorage));
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');

  /* ── التحسين (المرحلة 5): نماذج المشتريات والإنتاج + نتائج الخادم ── */
  const [supReqs, setSupReqs] = useState<SupReqState[]>(() => [newSupReq()]);
  const [supBudget, setSupBudget] = useState('');
  const [supSingle, setSupSingle] = useState(false);
  const [supBusy, setSupBusy] = useState(false);
  const [supResult, setSupResult] = useState<OptimizeResult | null>(null);
  const [supError, setSupError] = useState('');
  const [batProducts, setBatProducts] = useState<BatProductState[]>(() => [newBatProduct('A', '5'), newBatProduct('B', '4')]);
  const [batResources, setBatResources] = useState<BatResourceState[]>(() => [newBatResource([])]);
  const [batInteger, setBatInteger] = useState(false);
  const [batBusy, setBatBusy] = useState(false);
  const [batResult, setBatResult] = useState<OptimizeResult | null>(null);
  const [batError, setBatError] = useState('');

  /* صفوف "مسودة" بلا اسم وبلا نسبة تُستبعد من التحليل حتى يملأها المستخدم. */
  const active = useMemo(
    () => lines.filter((l) => l.nameEn.trim() || l.nameAr.trim() || l.percentage > 0),
    [lines],
  );

  const audit = useMemo(() => auditFormula(active), [active]);
  const cost = useMemo(() => analyzeCost(active), [active]);
  const batch = useMemo(() => planBatch(active, {
    batchG: num(batchG) ?? 0,
    bottleMl: num(bottleMl) ?? 0,
    lossPct: num(lossPct) ?? 0,
    densityGPerMl: num(density) ?? undefined,
  }), [active, batchG, bottleMl, lossPct, density]);

  const updateLine = (id: string, patch: Partial<FormulaLine>) =>
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const addFromEncyclopedia = (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return;
    const hit = RAW_MATERIALS_DATABASE.find(
      (m) => m.nameEn.toLowerCase().includes(q) || m.nameAr.includes(query.trim()),
    );
    if (!hit) return;
    setLines((prev) => [...prev, { ...newLine(), nameAr: hit.nameAr, nameEn: hit.nameEn }]);
    setMaterialQuery('');
  };

  const handleImport = () => {
    const { lines: imported, errors } = parseFormulaCsv(csvText);
    if (errors.length > 0) {
      setCsvMessage({ ok: false, text: errors.slice(0, 5).join(' — ') });
      return;
    }
    if (imported.length === 0) {
      setCsvMessage({ ok: false, text: lang === 'ar' ? 'لا صفوف صالحة.' : 'No valid rows.' });
      return;
    }
    setLines(imported.map((l) => ({ ...l, id: `csv-${Date.now().toString(36)}-${seq++}` })));
    setCsvMessage({ ok: true, text: `${L('importDone')} (${imported.length})` });
  };

  const handleExport = () => {
    const blob = new Blob([`\ufeff${formatFormulaCsv(active)}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sham-formula.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveScenario = () => {
    const title = scenarioTitle.trim()
      || (lang === 'ar' ? `سيناريو ${new Date().toLocaleDateString(numeralLocaleTag(lang))}` : `Scenario ${new Date().toLocaleDateString(numeralLocaleTag(lang))}`);
    saveScenario(globalThis.localStorage, {
      title, goal, lines: active, audit, cost, batch,
    });
    setScenarios(loadScenarios(globalThis.localStorage));
    setScenarioTitle('');
    setSaveMessage(L('scenSaved'));
    window.setTimeout(() => setSaveMessage(''), 2500);
  };

  const handleLoadScenario = (s: FormulaScenario) => {
    setLines(materializeScenario(s).map((l) => ({ ...l, id: `sc-${Date.now().toString(36)}-${seq++}` })));
    setGoal(s.goal as Goal);
    setView('entry');
    setSaveMessage(L('scenarioCopied'));
    window.setTimeout(() => setSaveMessage(''), 2500);
  };

  /* ── محرّكات التحسين: تحقق محلي مبسط ثم استدعاء الخادم ── */
  const updateReq = (key: string, patch: Partial<SupReqState>) =>
    setSupReqs((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const updateSupOption = (reqKey: string, optKey: string, patch: Partial<SupOptionState>) =>
    setSupReqs((prev) => prev.map((r) => (r.key === reqKey
      ? { ...r, options: r.options.map((o) => (o.key === optKey ? { ...o, ...patch } : o)) }
      : r)));
  const updateProduct = (key: string, patch: Partial<BatProductState>) =>
    setBatProducts((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const updateResource = (key: string, patch: Partial<BatResourceState>) =>
    setBatResources((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const updateResourceUse = (resKey: string, prodKey: string, value: string) =>
    setBatResources((prev) => prev.map((r) => (r.key === resKey ? { ...r, use: { ...r.use, [prodKey]: value } } : r)));

  const optimizeFailMessage = (e: unknown): string => {
    const err = e as { code?: string; message?: string };
    if (err?.code === 'OPTIMIZE_NOT_CONFIGURED') return L('optUnavailable');
    return err?.message || 'NETWORK';
  };

  const handleRunSupplier = async () => {
    setSupError(''); setSupResult(null);
    for (const r of supReqs) {
      if (!r.material.trim()) { setSupError(L('optFill') + L('optMaterial')); return; }
      const q = num(r.qty);
      if (q === null || q <= 0) { setSupError(L('optFill') + `${r.material}: ${L('optQty')}`); return; }
      for (const o of r.options) {
        if (!o.supplier.trim()) { setSupError(L('optFill') + `${r.material}: ${L('optSupplierCol')}`); return; }
        const p = num(o.price);
        if (p === null || p < 0) { setSupError(L('optFill') + `${o.supplier}: ${L('optPriceCol')}`); return; }
      }
    }
    const budget = num(supBudget);
    if (supBudget.trim() && (budget === null || budget <= 0)) { setSupError(L('optFill') + L('optBudget')); return; }
    setSupBusy(true);
    try {
      const result = await runOptimize('supplier', {
        requirements: supReqs.map((r) => ({
          material: r.material.trim(),
          requiredQty: num(r.qty),
          options: r.options.map((o) => {
            const lead = num(o.lead);
            return { supplier: o.supplier.trim(), price: num(o.price), ...(lead !== null && lead >= 0 ? { leadTimeDays: lead } : {}) };
          }),
        })),
        ...(budget !== null && budget > 0 ? { budget } : {}),
        ...(supSingle ? { singleSource: true } : {}),
      });
      setSupResult(result);
    } catch (e) {
      setSupError(optimizeFailMessage(e));
    } finally {
      setSupBusy(false);
    }
  };

  const handleRunBatch = async () => {
    setBatError(''); setBatResult(null);
    const names = batProducts.map((p) => p.name.trim());
    if (names.some((n) => !n)) { setBatError(L('optFill') + L('optProduct')); return; }
    if (new Set(names).size !== names.length) { setBatError(L('optDupProduct')); return; }
    for (const p of batProducts) {
      if (num(p.profit) === null) { setBatError(L('optFill') + `${p.name}: ${L('optProfit')}`); return; }
    }
    if (batResources.length === 0) { setBatError(L('optFill') + L('optResource')); return; }
    for (const r of batResources) {
      if (!r.name.trim()) { setBatError(L('optFill') + L('optResource')); return; }
      const av = num(r.available);
      if (av === null || av < 0) { setBatError(L('optFill') + `${r.name}: ${L('optAvailable')}`); return; }
    }
    setBatBusy(true);
    try {
      const result = await runOptimize('batch', {
        products: batProducts.map((p) => ({ name: p.name.trim(), profitPerUnit: num(p.profit) })),
        resources: batResources.map((r) => ({
          name: r.name.trim(),
          available: num(r.available),
          perUnitUse: Object.fromEntries(batProducts.map((p) => [p.name.trim(), num(r.use[p.key]) ?? 0])),
        })),
        ...(batInteger ? { integerUnits: true } : {}),
      });
      setBatResult(result);
    } catch (e) {
      setBatError(optimizeFailMessage(e));
    } finally {
      setBatBusy(false);
    }
  };

  const scenarioById = (id: string) => scenarios.find((s) => s.id === id);
  const compA = scenarioById(compareA);
  const compB = scenarioById(compareB);
  const diff = compA && compB ? compareScenarios(compA, compB) : null;

  const filteredMaterials = useMemo(() => {
    const q = materialQuery.trim().toLowerCase();
    if (!q) return [];
    return RAW_MATERIALS_DATABASE.filter(
      (m) => m.nameEn.toLowerCase().includes(q) || m.nameAr.includes(materialQuery.trim()),
    ).slice(0, 8);
  }, [materialQuery]);

  const card = 'rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5';
  const inputCls = 'w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40';
  const btnCls = 'rounded-xl px-4 py-2 text-sm font-semibold bg-amber-500 text-black hover:bg-amber-400 transition-colors';
  const btnGhost = 'rounded-xl px-3 py-2 text-sm border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors';

  const severityMeta = { error: { Icon: AlertTriangle, cls: 'text-red-600' }, warning: { Icon: AlertTriangle, cls: 'text-amber-600' }, info: { Icon: Info, cls: 'text-sky-600' } };

  const statusTone: Record<OptimizeResult['status'], string> = {
    optimal: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
    feasible: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    infeasible: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
    unbounded: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  };
  const statusText = (s: OptimizeResult['status']) =>
    L(s === 'optimal' ? 'stOptimal' : s === 'feasible' ? 'stFeasible' : s === 'infeasible' ? 'stInfeasible' : 'stUnbounded');

  /** بطاقة نتيجة واحدة مشتركة: الحالة، القيمة الحدية، الحلول، القيود المؤثرة، الإثبات، ثم سطر الأمانة. */
  const renderOptResult = (r: OptimizeResult, sense: 'min' | 'max') => {
    const entries = Object.entries(r.assignments).filter(([, v]) => Math.abs(v) > 1e-9);
    return (
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 mt-3 space-y-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${statusTone[r.status]}`}>{statusText(r.status)}</span>
          {r.objectiveValue !== null && (
            <span className="font-semibold">
              {sense === 'min' ? L('optObjectiveMin') : L('optObjectiveMax')}:{' '}
              <span dir="ltr" className="font-mono">{r.objectiveValue.toFixed(4)}</span>
            </span>
          )}
          <span className="text-[11px] text-neutral-500 font-mono" dir="ltr">{r.engine} · {r.method}</span>
        </div>
        <p className="text-neutral-700 dark:text-neutral-300">{r.messageAr}</p>
        {entries.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-neutral-500 mb-1">{L('optAssignments')}</div>
            <ul className="grid sm:grid-cols-2 gap-x-4">
              {entries.map(([k, v]) => (
                <li key={k} className="flex justify-between border-b border-neutral-100 dark:border-neutral-800 py-0.5">
                  <span dir="ltr" className="font-mono text-xs">{k}</span>
                  <span dir="ltr" className="font-mono">{Number(v.toFixed(6))}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {r.activeConstraints.length > 0 && (
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-xs font-semibold text-neutral-500">{L('optActive')}:</span>
            {r.activeConstraints.map((c) => (
              <span key={c} dir="ltr" className="px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-[11px] font-mono">
                {c}
              </span>
            ))}
          </div>
        )}
        <p className="text-xs">
          <span className="font-semibold">{L('optProof')}:</span>{' '}
          {r.provenOptimal ? L('optProven') : L('optNotProven')}
          <span className="text-neutral-500"> · {r.iterations} iter{typeof r.nodes === 'number' ? ` · ${r.nodes} nodes` : ''}</span>
        </p>
        {r.notes.length > 0 && (
          <details className="text-xs text-neutral-500">
            <summary className="cursor-pointer">{L('optNotes')}</summary>
            <ul className="mt-1 list-disc ps-5 space-y-0.5">
              {r.notes.map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          </details>
        )}
        {r.wallet && (
          <p className="text-xs font-mono text-amber-700 dark:text-amber-300">
            {L('optWalletLeft')} {r.wallet.creditsRemaining}
          </p>
        )}
        <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">{L('optAdvisory')}</p>
      </div>
    );
  };

  return (
    <div className="rounded-3xl border border-[#2a211b] bg-gradient-to-b from-[#15100c] to-[#0e0b08] text-[#f4ece2] shadow-[0_24px_60px_-28px_rgba(0,0,0,0.85)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
        {/* الترويسة */}
        <div className="flex flex-wrap items-start gap-3">
          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-300">
            <Beaker size={28} />
          </div>
          <div className="flex-1 min-w-[240px]">
            <h1 className="text-2xl font-black text-[#f4ece2]">{L('title')}</h1>
            <p className="text-sm text-[#cfc2b2] mt-1">{L('subtitle')}</p>
            <p className="text-xs text-[#a69684] mt-1">{L('localNote')}</p>
          </div>
        </div>

        {/* تبويبات */}
        <div className="flex flex-wrap gap-2" role="tablist">
          {([
            ['entry', 'tabEntry', ClipboardList],
            ['results', 'tabResults', BarChart3],
            ['optimize', 'tabOptimize', Target],
            ['scenarios', 'tabScenarios', GitCompare],
            ['vault', 'tabVault', Cloud],
            ['worldfirst', 'tabWorldFirst', CreditCard],
          ] as Array<[View, keyof typeof S, typeof ClipboardList]>).map(([key, label, Icon]) => (
            <button
              key={key}
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${view === key ? 'sham-bone-pill font-extrabold' : 'border border-[#332820] bg-[#18130e] text-[#d6c9b8] hover:border-amber-500/50 hover:text-[#f4ece2]'}`}
            >
              <Icon size={16} /> {L(label)}
            </button>
          ))}
        </div>

        {view === 'entry' && (
          <div className="space-y-4">
            {/* الهدف */}
            <div className={card}>
              <label className="block text-sm font-semibold mb-2">{L('goal')}</label>
              <select value={goal} onChange={(e) => setGoal(e.target.value as Goal)} className={inputCls}>
                {GOALS.map((g) => <option key={g.key} value={g.key}>{L(g.label)}</option>)}
              </select>
            </div>

            {/* جدول التركيبة */}
            <div className={card}>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold flex items-center gap-2"><Beaker size={16} /> {L('tabEntry')}</h2>
                <button className={btnGhost} onClick={() => setLines((p) => [...p, newLine()])}>
                  <span className="flex items-center gap-1"><Plus size={14} /> {L('addRow')}</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-neutral-500 dark:text-neutral-400 text-xs">
                      <th className="text-start py-2 px-2 font-medium">{L('colMaterial')}</th>
                      <th className="text-start py-2 px-2 font-medium">{L('colPct')}</th>
                      <th className="text-start py-2 px-2 font-medium">{L('colCost')}</th>
                      <th className="text-start py-2 px-2 font-medium">{L('colRole')}</th>
                      <th className="py-2 px-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.id} className="border-t border-neutral-100 dark:border-neutral-800">
                        <td className="py-1.5 px-2 min-w-[220px]">
                          <input
                            className={inputCls}
                            value={l.nameEn}
                            placeholder={L('colMaterial')}
                            onChange={(e) => updateLine(l.id, { nameEn: e.target.value })}
                          />
                          <input
                            className={`${inputCls} mt-1`}
                            value={l.nameAr}
                            dir="rtl"
                            placeholder={L('colMaterial')}
                            onChange={(e) => updateLine(l.id, { nameAr: e.target.value })}
                          />
                        </td>
                        <td className="py-1.5 px-2 w-24">
                          <LocalizedNumberInput
                            lang={lang} dir="ltr" min={0} max={100}
                            className={inputCls}
                            value={Number.isFinite(l.percentage) ? l.percentage : 0}
                            onValue={(v) => updateLine(l.id, { percentage: Number.isFinite(v) ? v : 0 })}
                          />
                        </td>
                        <td className="py-1.5 px-2 w-28">
                          <LocalizedNumberInput
                            lang={lang} dir="ltr" min={0} allowEmpty
                            className={inputCls}
                            value={l.costPerGram ?? Number.NaN}
                            placeholder="—"
                            onValue={(v) => updateLine(l.id, { costPerGram: Number.isFinite(v) ? v : undefined })}
                          />
                        </td>
                        <td className="py-1.5 px-2 w-32">
                          <select
                            className={inputCls}
                            value={l.noteRole ?? ''}
                            onChange={(e) => updateLine(l.id, { noteRole: (e.target.value || undefined) as NoteRole | undefined })}
                          >
                            <option value="">{L('roleNone')}</option>
                            {ROLES.map((r) => <option key={r.key} value={r.key}>{L(r.label)}</option>)}
                          </select>
                        </td>
                        <td className="py-1.5 px-2 text-center">
                          <button
                            aria-label={L('scenDelete')}
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            onClick={() => setLines((prev) => (prev.length > 1 ? prev.filter((x) => x.id !== l.id) : [newLine()]))}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-neutral-500 mt-2">{L('honesty')}</p>
            </div>

            {/* الموسوعة */}
            <div className={card}>
              <h2 className="font-semibold flex items-center gap-2 mb-3"><Search size={16} /> {L('pickMaterial')}</h2>
              <input
                className={inputCls}
                value={materialQuery}
                placeholder={L('materialPh')}
                onChange={(e) => setMaterialQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addFromEncyclopedia(materialQuery); } }}
              />
              {filteredMaterials.length > 0 && (
                <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800">
                  {filteredMaterials.map((m) => (
                    <li key={m.id}>
                      <button
                        className="w-full text-start px-3 py-2 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800 flex justify-between"
                        onClick={() => addFromEncyclopedia(m.nameEn)}
                      >
                        <span>{m.nameEn} — {m.nameAr}</span>
                        <span className="text-amber-600 flex items-center gap-1"><Plus size={13} /></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* CSV */}
            <div className={card}>
              <h2 className="font-semibold flex items-center gap-2 mb-3"><Upload size={16} /> {L('importHead')}</h2>
              <textarea
                className={`${inputCls} font-mono text-xs`}
                rows={4}
                dir="ltr"
                value={csvText}
                placeholder={L('importPh')}
                onChange={(e) => setCsvText(e.target.value)}
              />
              <div className="flex flex-wrap gap-2 mt-2">
                <button className={btnCls} onClick={handleImport}>{L('doImport')}</button>
                <button className={btnGhost} onClick={handleExport}>
                  <span className="flex items-center gap-1"><Download size={14} /> {L('doExport')}</span>
                </button>
              </div>
              {csvMessage && (
                <p className={`text-xs mt-2 ${csvMessage.ok ? 'text-green-600' : 'text-red-600'}`} dir="auto">
                  {csvMessage.text}
                </p>
              )}
              <p className="text-[11px] text-neutral-500 mt-2 font-mono" dir="ltr">{CSV_HEADER}</p>
            </div>

            <div className="flex justify-end">
              <button className={btnCls} onClick={() => setView('results')}>{L('tabResults')} ←</button>
            </div>
          </div>
        )}

        {view === 'results' && (
          <div className="space-y-4">
            {/* التدقيق */}
            <div className={card}>
              <h2 className="font-semibold flex items-center gap-2 mb-3"><CheckCircle2 size={16} className="text-green-600" /> {L('auditHead')}</h2>
              {active.length === 0 || audit.findings.length === 0 ? (
                <p className="text-sm text-green-700 dark:text-green-400">{L('auditOk')}</p>
              ) : (
                <ul className="space-y-2">
                  {audit.findings.map((f, i) => {
                    const meta = severityMeta[f.severity];
                    return (
                      <li key={`${f.code}-${i}`} className="flex gap-2 text-sm">
                        <meta.Icon size={15} className={`${meta.cls} mt-0.5 shrink-0`} />
                        <span>
                          {loc(lang, { ar: f.messageAr, en: f.messageEn })}
                          {f.lineIds.length > 0 && (
                            <span className="text-neutral-400 text-xs"> ({f.lineIds.join(', ')})</span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* التكلفة */}
            <div className={card}>
              <h2 className="font-semibold flex items-center gap-2 mb-3"><BarChart3 size={16} className="text-amber-600" /> {L('costHead')}</h2>
              {cost.costPerGram === null ? (
                <p className="text-sm text-amber-700 dark:text-amber-400">{L('costNone')}</p>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 p-3">
                      <div className="text-xs text-neutral-500">{L('costPerGram')}</div>
                      <div className="text-lg font-bold">{cost.costPerGram.toFixed(3)} EGP</div>
                    </div>
                    <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 p-3">
                      <div className="text-xs text-neutral-500">{L('costPerKg')}</div>
                      <div className="text-lg font-bold">{(cost.costPerGram * 1000).toFixed(0)} EGP</div>
                    </div>
                    <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 p-3">
                      <div className="text-xs text-neutral-500">{L('costCoverage')}</div>
                      <div className="text-lg font-bold">{cost.coverage.knownPercent}%</div>
                    </div>
                  </div>
                  {cost.missingCostLineIds.length > 0 && (
                    <p className="text-xs text-amber-600">
                      {L('costMissing')} <span dir="ltr">{cost.missingCostLineIds.join(', ')}</span>
                    </p>
                  )}
                  <div>
                    <div className="text-xs font-semibold text-neutral-500 mb-1">{L('topContrib')}</div>
                    <ul className="text-sm space-y-1">
                      {cost.topContributors.map((t) => (
                        <li key={t.lineId} className="flex justify-between border-b border-neutral-100 dark:border-neutral-800 py-1">
                          <span>{t.nameEn || t.nameAr}</span>
                          <span dir="ltr" className="font-mono">
                            {(t.lineCost ?? 0).toFixed(3)} ({(((t.lineCost ?? 0) / (cost.costPerGram || 1)) * 100).toFixed(1)}%)
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* الدفعة */}
            <div className={card}>
              <h2 className="font-semibold flex items-center gap-2 mb-3"><Package size={16} className="text-sky-600" /> {L('batchHead')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                <label className="text-xs text-neutral-500 space-y-1">
                  {L('batchG')}
                  <LocalizedNumberInput lang={lang} dir="ltr" min={0} allowEmpty className={inputCls} value={num(batchG) ?? Number.NaN} onValue={(v) => setBatchG(Number.isFinite(v) ? String(v) : '')} />
                </label>
                <label className="text-xs text-neutral-500 space-y-1">
                  {L('bottleMl')}
                  <LocalizedNumberInput lang={lang} dir="ltr" min={0} allowEmpty className={inputCls} value={num(bottleMl) ?? Number.NaN} onValue={(v) => setBottleMl(Number.isFinite(v) ? String(v) : '')} />
                </label>
                <label className="text-xs text-neutral-500 space-y-1">
                  {L('lossPct')}
                  <LocalizedNumberInput lang={lang} dir="ltr" min={0} max={100} allowEmpty className={inputCls} value={num(lossPct) ?? Number.NaN} onValue={(v) => setLossPct(Number.isFinite(v) ? String(v) : '')} />
                </label>
                <label className="text-xs text-neutral-500 space-y-1">
                  {L('densityPh')}
                  <LocalizedNumberInput lang={lang} dir="ltr" min={0} allowEmpty className={inputCls} value={num(density) ?? Number.NaN} placeholder="1.0" onValue={(v) => setDensity(Number.isFinite(v) ? String(v) : '')} />
                </label>
              </div>
              {batch.lines.length === 0 ? (
                <p className="text-sm text-neutral-500">{L('scenEmpty')}</p>
              ) : (
                <div className="space-y-3">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-xs text-neutral-500">
                          <th className="text-start py-1 px-2">{L('colMaterial')}</th>
                          <th className="text-end py-1 px-2">{L('batchBase')}</th>
                          <th className="text-end py-1 px-2">{L('batchWithLoss')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batch.lines.map((b) => (
                          <tr key={b.lineId} className="border-t border-neutral-100 dark:border-neutral-800">
                            <td className="py-1 px-2">{b.nameEn || b.nameAr}</td>
                            <td className="py-1 px-2 text-end font-mono">{b.baseG.toFixed(1)}</td>
                            <td className="py-1 px-2 text-end font-mono">{b.withLossG.toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 p-3">
                      <div className="text-xs text-neutral-500">{L('batchTotal')}</div>
                      <div className="text-lg font-bold font-mono">{batch.totalWithLossG.toFixed(1)} g</div>
                    </div>
                    <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 p-3">
                      <div className="text-xs text-neutral-500">{L('batchBottles')}</div>
                      <div className="text-lg font-bold">{batch.bottles ?? '—'}</div>
                    </div>
                    <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800 p-3">
                      <div className="text-xs text-neutral-500">{L('batchBottleCap')}</div>
                      <div className="text-lg font-bold font-mono">{batch.bottleCapacityG ? `${batch.bottleCapacityG} g` : '—'}</div>
                    </div>
                  </div>
                  {batch.densityAssumed && <p className="text-xs text-amber-600">{L('densityAssumed')}</p>}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <button className={btnGhost} onClick={() => setView('entry')}>← {L('tabEntry')}</button>
              <button className={btnCls} onClick={() => window.print()}>
                <span className="flex items-center gap-1"><Printer size={15} /> {L('print')}</span>
              </button>
            </div>

            <LegalDisclaimer type="chemical" lang={currentLang} />
          </div>
        )}

        {view === 'optimize' && (
          <div className="space-y-4">
            <p className="text-xs text-neutral-500">{L('optIntro')}</p>

            {/* تحسين المشتريات */}
            <div className={card}>
              <h2 className="font-semibold flex items-center gap-2 mb-1">
                <ShoppingCart size={16} className="text-emerald-600" /> {L('optSupHead')}
              </h2>
              <p className="text-xs text-neutral-500 mb-3">{L('optSupHint')}</p>

              <div className="space-y-3">
                {supReqs.map((req) => (
                  <div key={req.key} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3">
                    <div className="flex flex-wrap gap-2 items-end">
                      <label className="flex-1 min-w-[160px] text-xs text-neutral-500 space-y-1">
                        {L('optMaterial')}
                        <input className={inputCls} value={req.material} onChange={(e) => updateReq(req.key, { material: e.target.value })} />
                      </label>
                      <label className="w-32 text-xs text-neutral-500 space-y-1">
                        {L('optQty')}
                        <LocalizedNumberInput lang={lang} dir="ltr" min={0} allowEmpty className={inputCls} value={num(req.qty) ?? Number.NaN} onValue={(v) => updateReq(req.key, { qty: Number.isFinite(v) ? String(v) : '' })} />
                      </label>
                      {supReqs.length > 1 && (
                        <button
                          className={btnGhost} aria-label={L('scenDelete')}
                          onClick={() => setSupReqs((p) => p.filter((x) => x.key !== req.key))}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {req.options.map((o) => (
                        <div key={o.key} className="grid grid-cols-[1fr_90px_96px_auto] gap-2 items-end">
                          <input
                            className={inputCls} placeholder={L('optSupplierCol')} value={o.supplier}
                            onChange={(e) => updateSupOption(req.key, o.key, { supplier: e.target.value })}
                          />
                          <LocalizedNumberInput
                            lang={lang} dir="ltr" min={0} allowEmpty
                            className={inputCls} placeholder={L('optPriceCol')} value={num(o.price) ?? Number.NaN}
                            onValue={(v) => updateSupOption(req.key, o.key, { price: Number.isFinite(v) ? String(v) : '' })}
                          />
                          <LocalizedNumberInput
                            lang={lang} dir="ltr" min={0} allowEmpty
                            className={inputCls} placeholder={L('optLead')} value={num(o.lead) ?? Number.NaN}
                            onValue={(v) => updateSupOption(req.key, o.key, { lead: Number.isFinite(v) ? String(v) : '' })}
                          />
                          <button
                            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 disabled:opacity-30"
                            aria-label={L('scenDelete')} disabled={req.options.length === 1}
                            onClick={() => updateReq(req.key, { options: req.options.filter((x) => x.key !== o.key) })}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                      <button
                        className={btnGhost}
                        onClick={() => updateReq(req.key, { options: [...req.options, { key: newKey('opt'), supplier: '', price: '', lead: '' }] })}
                      >
                        <span className="flex items-center gap-1"><Plus size={13} /> {L('optAddOpt')}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button className={`${btnGhost} mt-3`} onClick={() => setSupReqs((p) => [...p, newSupReq()])}>
                <span className="flex items-center gap-1"><Plus size={14} /> {L('optAddReq')}</span>
              </button>

              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <label className="text-xs text-neutral-500 space-y-1">
                  {L('optBudget')}
                  <LocalizedNumberInput lang={lang} dir="ltr" min={0} allowEmpty className={inputCls} value={num(supBudget) ?? Number.NaN} onValue={(v) => setSupBudget(Number.isFinite(v) ? String(v) : '')} />
                </label>
                <label className="flex items-center gap-2 text-sm self-end pb-2">
                  <input type="checkbox" checked={supSingle} onChange={(e) => setSupSingle(e.target.checked)} />
                  {L('optSingle')}
                </label>
              </div>

              {supError && <p className="text-xs text-red-600 mt-2">{supError}</p>}
              <button className={`${btnCls} mt-3`} disabled={supBusy} onClick={handleRunSupplier}>
                <span className="flex items-center gap-1">
                  <Play size={14} /> {supBusy ? L('optBusy') : L('optRun')}
                </span>
              </button>
              {supResult && renderOptResult(supResult, 'min')}
            </div>

            {/* تخطيط الإنتاج */}
            <div className={card}>
              <h2 className="font-semibold flex items-center gap-2 mb-1">
                <Factory size={16} className="text-sky-600" /> {L('optBatchHead')}
              </h2>
              <p className="text-xs text-neutral-500 mb-3">{L('optBatchHint')}</p>

              <div className="text-xs font-semibold text-neutral-500 mb-1">{L('optProduct')}</div>
              <div className="grid sm:grid-cols-2 gap-2">
                {batProducts.map((p) => (
                  <div key={p.key} className="flex gap-2 items-end">
                    <label className="flex-1 text-xs text-neutral-500 space-y-1">
                      {L('optProduct')}
                      <input className={inputCls} value={p.name} onChange={(e) => updateProduct(p.key, { name: e.target.value })} />
                    </label>
                    <label className="w-28 text-xs text-neutral-500 space-y-1">
                      {L('optProfit')}
                      <LocalizedNumberInput lang={lang} dir="ltr" allowEmpty className={inputCls} value={num(p.profit) ?? Number.NaN} onValue={(v) => updateProduct(p.key, { profit: Number.isFinite(v) ? String(v) : '' })} />
                    </label>
                    <button
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 disabled:opacity-30"
                      aria-label={L('scenDelete')} disabled={batProducts.length === 1}
                      onClick={() => {
                        setBatProducts((prev) => prev.filter((x) => x.key !== p.key));
                        setBatResources((prev) => prev.map((r) => {
                          const use = { ...r.use };
                          delete use[p.key];
                          return { ...r, use };
                        }));
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <button className={`${btnGhost} mt-2`} onClick={() => setBatProducts((prev) => [...prev, newBatProduct()])}>
                <span className="flex items-center gap-1"><Plus size={14} /> {L('optAddProduct')}</span>
              </button>

              <div className="text-xs font-semibold text-neutral-500 mt-4 mb-1">{L('optResource')}</div>
              <div className="space-y-2">
                {batResources.map((r) => (
                  <div key={r.key} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3">
                    <div className="flex flex-wrap gap-2 items-end">
                      <label className="flex-1 min-w-[140px] text-xs text-neutral-500 space-y-1">
                        {L('optResource')}
                        <input className={inputCls} value={r.name} onChange={(e) => updateResource(r.key, { name: e.target.value })} />
                      </label>
                      <label className="w-32 text-xs text-neutral-500 space-y-1">
                        {L('optAvailable')}
                        <LocalizedNumberInput lang={lang} dir="ltr" min={0} allowEmpty className={inputCls} value={num(r.available) ?? Number.NaN} onValue={(v) => updateResource(r.key, { available: Number.isFinite(v) ? String(v) : '' })} />
                      </label>
                      {batResources.length > 1 && (
                        <button
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600"
                          aria-label={L('scenDelete')}
                          onClick={() => setBatResources((prev) => prev.filter((x) => x.key !== r.key))}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                      {batProducts.map((p) => (
                        <label key={p.key} className="text-[11px] text-neutral-500 space-y-0.5">
                          {L('optUseOf')} {p.name || '—'}
                          <LocalizedNumberInput
                            lang={lang} dir="ltr" min={0} allowEmpty
                            className={inputCls} value={num(r.use[p.key] ?? '') ?? Number.NaN}
                            onValue={(v) => updateResourceUse(r.key, p.key, Number.isFinite(v) ? String(v) : '')}
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button className={`${btnGhost} mt-2`} onClick={() => setBatResources((prev) => [...prev, newBatResource(batProducts.map((p) => p.key))])}>
                <span className="flex items-center gap-1"><Plus size={14} /> {L('optAddResource')}</span>
              </button>

              <label className="flex items-center gap-2 text-sm mt-4">
                <input type="checkbox" checked={batInteger} onChange={(e) => setBatInteger(e.target.checked)} />
                {L('optInteger')}
              </label>

              {batError && <p className="text-xs text-red-600 mt-2">{batError}</p>}
              <button className={`${btnCls} mt-3`} disabled={batBusy} onClick={handleRunBatch}>
                <span className="flex items-center gap-1">
                  <Play size={14} /> {batBusy ? L('optBusy') : L('optRun')}
                </span>
              </button>
              {batResult && renderOptResult(batResult, 'max')}
            </div>
          </div>
        )}

        {view === 'scenarios' && (
          <div className="space-y-4">
            <div className={card}>
              <h2 className="font-semibold flex items-center gap-2 mb-3"><Save size={16} /> {L('scenHead')}</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  className={`${inputCls} max-w-xs`}
                  value={scenarioTitle}
                  placeholder={L('scenTitlePh')}
                  onChange={(e) => setScenarioTitle(e.target.value)}
                />
                <button className={btnCls} onClick={handleSaveScenario}>{L('scenSave')}</button>
              </div>
              {saveMessage && <p className="text-xs text-green-600 mt-2">{saveMessage}</p>}

              {scenarios.length === 0 ? (
                <p className="text-sm text-neutral-500 mt-3">{L('scenEmpty')}</p>
              ) : (
                <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
                  {scenarios.map((s) => (
                    <li key={s.id} className="py-2.5 flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[180px]">
                        <div className="text-sm font-semibold">{s.title}</div>
                        <div className="text-xs text-neutral-500">
                          {new Date(s.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB')}
                          {' · '}<span dir="ltr">{s.summary.sumPercent}%</span>
                          {' · '}{s.summary.auditOk ? '✓' : `✗ (${s.summary.auditErrors})`}
                          {s.summary.costPerGram !== null && <> · {s.summary.costPerGram.toFixed(3)} EGP/g</>}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button className={btnGhost} onClick={() => handleLoadScenario(s)}>{L('scenLoad')}</button>
                        <button
                          className={btnGhost}
                          onClick={() => { setScenarios(deleteScenario(globalThis.localStorage, s.id)); }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {scenarios.length >= 2 && (
              <div className={card}>
                <h2 className="font-semibold flex items-center gap-2 mb-3"><GitCompare size={16} /> {L('compareHead')}</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <select className={inputCls} value={compareA} onChange={(e) => setCompareA(e.target.value)}>
                    <option value="">—</option>
                    {scenarios.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                  <select className={inputCls} value={compareB} onChange={(e) => setCompareB(e.target.value)}>
                    <option value="">—</option>
                    {scenarios.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                </div>
                {!diff && <p className="text-sm text-neutral-500 mt-3">{L('compareNone')}</p>}
                {diff && (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-xs text-neutral-500">
                          <th className="text-start py-1 px-2">{L('deltaMat')}</th>
                          <th className="text-end py-1 px-2">{L('deltaA')}</th>
                          <th className="text-end py-1 px-2">{L('deltaB')}</th>
                          <th className="text-end py-1 px-2">{L('delta')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {diff.rows.map((r) => (
                          <tr key={r.key} className="border-t border-neutral-100 dark:border-neutral-800">
                            <td className="py-1 px-2">{r.nameEn || r.nameAr || r.key}</td>
                            <td className="py-1 px-2 text-end font-mono">{r.pctA ?? '—'}%</td>
                            <td className="py-1 px-2 text-end font-mono">{r.pctB ?? '—'}%</td>
                            <td className={`py-1 px-2 text-end font-mono ${r.delta > 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {r.delta > 0 ? '+' : ''}{r.delta}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="text-xs text-neutral-500 mt-2">
                      {L('deltaCost')}: {diff.costDelta === null ? '—' : `${diff.costDelta > 0 ? '+' : ''}${diff.costDelta.toFixed(3)} EGP/g`}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {view === 'vault' && (
          <FormulaCloudVaultTab
            lang={lang}
            activeLines={active}
            initialShareToken={sharedCloudToken}
            onLoadLines={(loaded) => {
              setLines(loaded.map((l) => ({
                id: `vault-${Date.now().toString(36)}-${seq++}`,
                nameAr: l.name,
                nameEn: l.name,
                percentage: l.percentage,
                costPerGram: l.costPerGram,
                noteRole: l.role,
              })));
              setView('entry');
            }}
          />
        )}

        {view === 'worldfirst' && (
          <FormulaWorldFirstTab lang={lang} />
        )}
      </div>
    </div>
  );
};

export default FormulaIntelligence;
