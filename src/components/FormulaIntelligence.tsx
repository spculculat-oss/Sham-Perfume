import React, { useMemo, useState } from 'react';
import {
  AlertTriangle, BarChart3, Beaker, CheckCircle2, ClipboardList, Download, GitCompare,
  Info, Package, Plus, Printer, Save, Search, Trash2, Upload,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { loc, makeT } from '../لغات/localize';
import { SupportedLanguage } from '../types/i18n';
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
    ar: 'هذه التحليلات تُنفَّذ محليًا في متصفحك ولا تستهلك رصيدًا (الترخيص يُفعَّل لاحقًا عبر الخادم).',
    en: 'These analyses run locally in your browser and consume no credits (licensing activates later via the server).',
  },
  tabEntry: { ar: 'التركيبة', en: 'Formula' },
  tabResults: { ar: 'النتائج', en: 'Results' },
  tabScenarios: { ar: 'السيناريوهات', en: 'Scenarios' },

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
    ar: 'أمانة النتائج: التكلفة وحدها لا تعني تكافؤًا شمسيًا، وتحذير السلامة لا يعني مطابقة IFRA — التحقق من المصادر واجب.',
    en: 'Result honesty: cost math alone never means olfactory equivalence, and a safety warning is not IFRA compliance — verify sources.',
  },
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
type View = 'entry' | 'results' | 'scenarios';

let seq = 1;
const newLine = (): FormulaLine => ({
  id: `f-${Date.now().toString(36)}-${seq++}`,
  nameAr: '', nameEn: '', percentage: 0,
});

const num = (v: string): number | null => {
  const t = v.trim().replace(/٫/g, '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

export const FormulaIntelligence: React.FC<{ currentLang: SupportedLanguage }> = ({ currentLang }) => {
  const { currentLang: ctxLang } = useLanguage();
  const lang: SupportedLanguage = currentLang || ctxLang;
  const L = makeT(lang, S);

  const [lines, setLines] = useState<FormulaLine[]>(() => [newLine()]);
  const [goal, setGoal] = useState<Goal>('cost');
  const [view, setView] = useState<View>('entry');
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
      || (lang === 'ar' ? `سيناريو ${new Date().toLocaleDateString('ar-EG')}` : `Scenario ${new Date().toLocaleDateString()}`);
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-neutral-50 to-neutral-100 dark:from-neutral-950 dark:to-neutral-900">
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* الترويسة */}
        <div className="flex flex-wrap items-start gap-3">
          <div className="p-3 rounded-2xl bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
            <Beaker size={28} />
          </div>
          <div className="flex-1 min-w-[240px]">
            <h1 className="text-2xl font-bold">{L('title')}</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">{L('subtitle')}</p>
            <p className="text-xs text-neutral-500 dark:text-neutral-500 mt-1">{L('localNote')}</p>
          </div>
        </div>

        {/* تبويبات */}
        <div className="flex gap-2" role="tablist">
          {([
            ['entry', 'tabEntry', ClipboardList],
            ['results', 'tabResults', BarChart3],
            ['scenarios', 'tabScenarios', GitCompare],
          ] as Array<[View, keyof typeof S, typeof ClipboardList]>).map(([key, label, Icon]) => (
            <button
              key={key}
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${view === key ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'}`}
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
                          <input
                            type="number" min={0} max={100} step="any"
                            className={inputCls}
                            value={Number.isFinite(l.percentage) ? l.percentage : 0}
                            onChange={(e) => updateLine(l.id, { percentage: Number(e.target.value) })}
                          />
                        </td>
                        <td className="py-1.5 px-2 w-28">
                          <input
                            type="number" min={0} step="any"
                            className={inputCls}
                            value={l.costPerGram ?? ''}
                            placeholder="—"
                            onChange={(e) => updateLine(l.id, { costPerGram: num(e.target.value) ?? undefined })}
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
                  <input type="number" min={0} className={inputCls} value={batchG} onChange={(e) => setBatchG(e.target.value)} />
                </label>
                <label className="text-xs text-neutral-500 space-y-1">
                  {L('bottleMl')}
                  <input type="number" min={0} className={inputCls} value={bottleMl} onChange={(e) => setBottleMl(e.target.value)} />
                </label>
                <label className="text-xs text-neutral-500 space-y-1">
                  {L('lossPct')}
                  <input type="number" min={0} max={100} className={inputCls} value={lossPct} onChange={(e) => setLossPct(e.target.value)} />
                </label>
                <label className="text-xs text-neutral-500 space-y-1">
                  {L('densityPh')}
                  <input type="number" min={0} step="any" className={inputCls} value={density} placeholder="1.0" onChange={(e) => setDensity(e.target.value)} />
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

            <LegalDisclaimer type="chemical" />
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
      </div>
    </div>
  );
};

export default FormulaIntelligence;
