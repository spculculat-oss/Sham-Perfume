import { useState } from 'react';
import { Copy, Download, KeyRound, Landmark, ShieldCheck } from 'lucide-react';
import { AdminApiError, adminRequest, send } from './adminApi';
import { T, TP } from './adminL10n';
import { OPERATING_RULES, POLICY_PRINCIPLE, POLICY_VERSION, RESPONSE_TARGETS, RISK_LANES } from '../utils/platformPolicies';
import { ANALYSIS_TEMPLATE, EVIDENCE_CLASSES, KNOWLEDGE_POLICY_VERSION, KNOWLEDGE_PRINCIPLE, KNOWLEDGE_RULE, STUDY_BOUNDARIES, STUDY_EXAMPLES } from '../utils/knowledgePolicy';
import { CHARTER, INSTITUTIONS, STATUS, emptyPlan, existingDepartments, nextStatuses, overdue, type GovernanceTask, type InstitutionId } from '../utils/platformGovernance';
import { QUEUE_STATUS_AR, WORKER_IDENTITIES, type ExecutionItem, type SeparationRecord, type StuckAlert, type WorkerIdentity } from '../utils/governanceOps';

const card = 'rounded-2xl border border-stone-700 bg-stone-900 p-4';
const field = 'mt-1 w-full rounded-xl border border-stone-600 bg-stone-950 p-2 text-stone-100';
const action = 'rounded-xl border border-amber-700 px-3 py-2 text-sm text-amber-200 disabled:opacity-40';
/** The Vercel page where the server secret is added (names only — the value never passes through the site). */
export const VERCEL_ENV_URL = 'https://vercel.com/sham-de37/sham-perfume-49bf/settings/environment-variables';
export const GOVERNANCE_ENV_NAME = 'SHAM_GOVERNANCE_OWNER_TOKEN';

/** 32 random bytes from the browser's secure generator, as URL-safe text (43 characters). Never sent anywhere. */
export function newGovernanceKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** What the owner should do for each refusal from the server, in plain words. */
export function governanceErrorText(e: unknown): string {
  const code = e instanceof AdminApiError ? e.code : '';
  if (code === 'OWNER_NOT_CONFIGURED') return T('الخادم لسه مفيهوش مفتاح الحوكمة (أو المفتاح أقصر من 24 حرف أو هو نفس كود الإدارة). اعمل مفتاح جديد من الزرار اللي تحت وحطه في Vercel.');
  if (code === 'OWNER_REQUIRED') return T('المفتاح ده مش هو اللي على الخادم. اتأكد إنك نسخته كامل من غير مسافات، وإنك عملت إعادة نشر بعد ما حطيته في Vercel.');
  if (code === 'RATE_LIMITED') return T('محاولات كتير غلط. استنى ربع ساعة وجرب تاني.');
  if (code === 'GOVERNANCE_STORAGE_REQUIRED') return T('الخادم مش لاقي قاعدة البيانات. اتأكد إن قاعدة البيانات لسه متوصلة في Vercel (Storage).');
  return e instanceof Error ? e.message : T('تعذر فتح سجل الحوكمة.');
}

/** Locked screen helper: makes a strong key on this device and walks the owner through adding it on the server. */
function KeyMaker({ onUse }: { onUse: (key: string) => void }) {
  const [key, setKey] = useState('');
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(key); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };
  return <div className="space-y-3 rounded-xl border border-amber-900 bg-stone-950/60 p-3">
    <div className="flex items-center gap-2 font-bold text-amber-200"><KeyRound className="h-4 w-4" />{T('أول مرة؟ اعمل مفتاح الحوكمة')}</div>
    <p className="text-xs text-stone-300">{T('المفتاح بيتعمل على جهازك إنت بس، ومش بيتبعت لأي مكان. احفظه في مكان آمن (زي مدير كلمات السر)، ومتبعتوش لحد ولا في المحادثة.')}</p>
    <button type="button" className={action} onClick={() => { setKey(newGovernanceKey()); setCopied(false); }}>{key ? T('اعمل مفتاح تاني بدله') : T('اعمل مفتاح جديد')}</button>
    {key && <>
      <div className="flex gap-2"><input readOnly dir="ltr" aria-label={T('المفتاح الجديد')} className={`${field} mt-0 font-mono text-xs`} value={key} onFocus={(e) => e.currentTarget.select()} /><button type="button" className={`${action} inline-flex items-center gap-1`} onClick={() => void copy()}><Copy className="h-4 w-4" />{copied ? T('اتنسخ') : T('انسخ')}</button></div>
      <ol className="list-decimal space-y-1.5 ps-5 text-xs text-stone-300">
        <li>{T('احفظ المفتاح عندك في مكان آمن الأول.')}</li>
        <li>{T('افتح صفحة متغيرات البيئة في Vercel:')} <a className="text-sky-300 underline" href={VERCEL_ENV_URL} target="_blank" rel="noreferrer">{T('افتح Vercel')}</a></li>
        <li>{T('دوس (Add New) — يعني إضافة جديد. في خانة الاسم (Key) اكتب:')} <code dir="ltr" className="rounded bg-stone-800 px-1 text-amber-200">{GOVERNANCE_ENV_NAME}</code></li>
        <li>{T('في خانة القيمة (Value) الصق المفتاح، وسيب (Production) متعلّم، ودوس (Save) — يعني حفظ.')}</li>
        <li>{T('من (Deployments) — يعني النشرات — افتح آخر نشرة ودوس (Redeploy) — يعني إعادة نشر — واستنى دقيقتين.')}</li>
        <li>{T('ارجع هنا ودوس «استخدم المفتاح ده» وبعدين «فتح السجل الخاص».')}</li>
      </ol>
      <button type="button" className={action} onClick={() => onUse(key)}>{T('استخدم المفتاح ده')}</button>
    </>}
  </div>;
}

const blank = () => ({ title: '', institution: 'operations' as InstitutionId, responsible: '', due: '', acceptance: '', resources: '' });
type Saved = {
  revision: number;
  plan: ReturnType<typeof emptyPlan>;
  identities?: readonly WorkerIdentity[];
  separation?: Record<string, SeparationRecord>;
  queue?: ExecutionItem[];
  alerts?: StuckAlert[];
};

/** Owner-only server-backed workspace. The key and fetched data never persist in browser storage. */
export default function GovernancePanel() {
  const [tab, setTab] = useState<'overview' | 'charter' | 'structure' | 'identities' | 'tasks' | 'queue' | 'alerts' | 'log' | 'policies' | 'knowledge'>('overview');
  const [plan, setPlan] = useState(emptyPlan);
  const [identities, setIdentities] = useState<readonly WorkerIdentity[]>(WORKER_IDENTITIES);
  const [separation, setSeparation] = useState<Record<string, SeparationRecord>>({});
  const [queue, setQueue] = useState<ExecutionItem[]>([]);
  const [alerts, setAlerts] = useState<StuckAlert[]>([]);
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [attemptNotes, setAttemptNotes] = useState<Record<string, string>>({});
  const [proposalSource, setProposalSource] = useState<'shaheen' | 'platform_owner'>('shaheen');
  const [approver, setApprover] = useState<'state_council' | 'owner'>('state_council');
  const [form, setForm] = useState(blank);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [ownerKey, setOwnerKey] = useState('');
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const apply = (saved: Saved) => {
    setPlan(saved.plan); setRevision(saved.revision);
    if (saved.identities) setIdentities(saved.identities);
    if (saved.separation) setSeparation(saved.separation);
    if (saved.queue) setQueue(saved.queue);
    if (saved.alerts) setAlerts(saved.alerts);
  };
  async function load() {
    setBusy(true); setError('');
    try {
      const saved = await adminRequest<Saved>('/governance', { headers: { 'X-Sham-Owner': ownerKey } });
      apply(saved); setConnected(true);
    } catch (e) { setConnected(false); setPlan(emptyPlan()); setError(governanceErrorText(e)); }
    finally { setBusy(false); }
  }
  async function command(body: Record<string, unknown>): Promise<boolean> {
    if (busy) return false;
    setBusy(true); setError('');
    try {
      const saved = await adminRequest<Saved>('/governance/commands', { ...send('POST', { ...body, revision }), headers: { 'Content-Type': 'application/json', 'X-Sham-Owner': ownerKey } });
      apply(saved); return true;
    } catch (e) { setError(e instanceof Error ? e.message : T('تعذر حفظ التغيير.')); return false; }
    finally { setBusy(false); }
  }
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  const count = (n: number) => TP('{n}', { n });
  function exportPlan() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...plan, revision, identities, separation, queue, alerts, charterVersion: 'ops-1', exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'sham-governance-plan.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function move(task: GovernanceTask, status: GovernanceTask['status']) {
    void command({ action: 'transition', id: task.id, status, evidence: notes[task.id] ?? task.evidence });
  }
  if (!connected) return <section className={`${card} mx-auto max-w-lg space-y-4`}>
    <h2 className="text-xl font-bold text-amber-200">{T('الحوكمة الخلفية — دخول المالك فقط')}</h2>
    <p className="text-sm text-stone-300">{T('دخول الإدارة وحده لا يفتح السجل. أدخل مفتاح الحوكمة الخاص الذي أعددته على الخادم. يُحفظ في ذاكرة القسم فقط ويُنسى عند مغادرته. لا تشاركه في المحادثة.')}</p>
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void load(); }}>
      <label>{T('مفتاح الحوكمة الخاص')}<input type="password" autoComplete="off" className={field} required value={ownerKey} onChange={(e) => setOwnerKey(e.target.value)} /></label>
      <button disabled={busy || !ownerKey} className={action}>{busy ? T('جارٍ التحقق…') : T('فتح السجل الخاص')}</button>
    </form>
    {error && <p role="alert" className="text-red-200">{error}</p>}
    <KeyMaker onUse={(key) => { setOwnerKey(key); setError(''); }} />
    <p className="text-xs text-stone-400">{T('الخدمة تتوقف بأمان إن لم يُجهّز مفتاح المالك وتخزين مركزي خاص. لا حفظ مؤقت ولا رجوع صامت للتخزين المحلي.')}</p>
  </section>;
  return <section className="space-y-4" aria-label={T('دولة المنصة')}>
    <header className="rounded-3xl border border-amber-800 bg-gradient-to-bl from-amber-950 to-stone-900 p-5">
      <div className="flex flex-wrap items-center gap-3"><Landmark className="text-amber-300" /><h2 className="text-xl font-black text-amber-100">{T('دولة المنصة — التشغيل المنظّم')}</h2><span className="rounded-full border border-amber-600 px-3 py-1 text-xs">{T('هويات وفصل وطابور وتنبيهات')}</span></div>
      <p className="mt-3 text-sm text-stone-300">{T('رؤية واحدة، مسؤوليات واضحة، ومحاسبة عادلة. نبني على أدوات شاهين الحالية ولا نستبدلها.')}</p>
    </header>
    <p className="rounded-xl border border-sky-900 bg-sky-950/40 p-3 text-sm text-sky-100">{T('السجل محفوظ على الخادم الخاص وبصلاحية المالك فقط. كل تكليف له هويات مستقلة (مقترح ≠ مراجع ≠ معتمد ≠ منفّذ)، وطابور تنفيذ مرتبط بصندوق الموافقات بمنع التكرار ومحاولات محدودة، وتنبيهات تعثّر تشرح العائق. السجل ما بيرسلش أوامر للروبوتات ولا يفرض عقوبات تلقائية. لا تكتب أسراراً أو بيانات قضايا شخصية.')}</p>
    <div className="flex flex-wrap items-center gap-3 text-xs text-stone-400"><span>{TP('نسخة السجل: {n}', { n: revision })}</span><button type="button" disabled={busy} className={action} onClick={() => void load()}>{T('تحديث من الخادم')}</button><button type="button" disabled={busy} className={action} onClick={() => { setOwnerKey(''); setConnected(false); setPlan(emptyPlan()); setQueue([]); setAlerts([]); setForm(blank()); setNotes({}); setError(''); }}>{T('قفل سجل الحوكمة')}</button></div>
    <nav aria-label={T('أقسام الحوكمة')} className="flex flex-wrap gap-2">{([['overview', 'غرفة القيادة'], ['charter', 'الميثاق'], ['identities', 'الهويات والفصل'], ['policies', 'قوانين الإنتاج الذكية'], ['knowledge', 'حرية المعرفة والتحليل'], ['structure', 'الهيكل المؤسسي'], ['tasks', 'المهام والقرارات'], ['queue', 'طابور التنفيذ'], ['alerts', 'تنبيهات التعثر'], ['log', 'سجل التخطيط']] as const).map(([id, label]) => <button type="button" key={id} onClick={() => setTab(id)} aria-pressed={tab === id} className={`${action} ${tab === id ? 'bg-amber-900/60' : ''}`}>{T(label)}</button>)}<button type="button" onClick={exportPlan} className={`${action} inline-flex items-center gap-2`}><Download className="h-4 w-4" />{T('تصدير الخطة')}</button></nav>
    {error && <p role="alert" className="rounded-xl bg-red-950 p-3 text-red-200">{error}</p>}
    {tab === 'overview' && <>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">{[
        ['المهام المحفوظة على الخادم', plan.tasks.length], ['بانتظار المراجعة', plan.tasks.filter((t) => t.status === 'review').length],
        ['في طابور التنفيذ', queue.filter((q) => q.status !== 'done' && q.status !== 'rejected').length],
        ['تنبيهات التعثر', alerts.length], ['تحتاج متابعة موعدها', plan.tasks.filter((t) => overdue(t, today)).length],
      ].map(([label, value]) => <div key={label} className={card}><p className="text-sm text-stone-400">{T(String(label))}</p><p className="mt-2 text-3xl font-black text-amber-200">{count(Number(value))}</p></div>)}</div>
      <div className={card}><h3 className="font-bold">{T('المنفّذ فعلياً')}</h3><ol className="mt-3 list-decimal space-y-3 ps-5 text-sm text-stone-300"><li>{T('ميثاق وهيكل وسجل مهام خاص محفوظ مركزياً، مع حماية مستقلة للمالك.')}</li><li>{T('هويات مستقلة للوكلاء وفصل المقترح عن المراجع والمعتمد والمنفّذ مع منع تعارض المصالح.')}</li><li>{T('طابور تنفيذ مرتبط بصندوق الموافقات: مفتاح منع تكرار، ومحاولات محدودة، ودليل إنجاز أو عائق موثّق.')}</li><li>{T('تنبيهات تعثّر تشرح سبب التوقف وخطوة المراجعة من غير استنتاج عقوبة تلقائية.')}</li><li>{T('لاحقاً: عامل خلفي مُجدول بإيقاف طوارئ مستقل، والشكاوى والاستئناف والأكاديمية والدفاع الرقمي بعد مراجعة مختصين.')}</li></ol></div>
      <p className="flex items-center gap-2 text-sm text-emerald-200"><ShieldCheck className="h-5 w-5" />{T('تجاوز الموعد يحتاج تفسيراً ومراجعة، وليس عقوبة تلقائية.')}</p>
    </>}
    {tab === 'charter' && <div className={card}><h3 className="font-bold text-amber-200">{T('ميثاق الحوكمة — مسودة تحتاج اعتماد المالك')}</h3><ol className="mt-4 list-decimal space-y-4 ps-5 text-sm">{CHARTER.map((rule) => <li key={rule}>{T(rule)}</li>)}</ol></div>}
    {tab === 'policies' && <div className="space-y-4">
      <div className={card}><h3 className="font-bold text-amber-200">{T('لائحة الإنتاج الذكية — مقترحة للاعتماد')}</h3><p className="mt-2">{T(POLICY_PRINCIPLE)}</p><p className="mt-2 text-xs text-stone-400">{POLICY_VERSION}</p><p className="mt-3 text-sm text-sky-200">{T('هذه قواعد مقترحة وليست تفويض تنفيذ. لا تغيّر إعدادات المالك أو الصلاحيات الحالية. مهَل الرد أهداف داخل ساعات العمل بعد تعيين مسؤول وبديل، وليست ضمان خدمة مفعّلاً.')}</p></div>
      <h3 className="font-bold">{T('ثلاثة مسارات حسب المخاطرة')}</h3>
      <div className="grid gap-3 lg:grid-cols-3">{RISK_LANES.map((lane) => <article key={lane.id} className={card}><h4 className="font-bold text-amber-200">{T(lane.name)}</h4><p className="mt-2 text-sm">{T(lane.examples)}</p><p className="mt-3 text-sm text-sky-200">{T(lane.condition)}</p><p className="mt-2 text-xs text-stone-400">{T(lane.review)}</p></article>)}</div>
      <div className="grid gap-3 md:grid-cols-2">{OPERATING_RULES.map((rule) => <article className={card} key={rule.id}><h4 className="font-bold text-amber-200">{T(rule.title)}</h4><p className="mt-2 text-sm leading-relaxed">{T(rule.rule)}</p><p className="mt-3 text-xs text-stone-400">{T('نقيس الفاعلية بـ:')} {T(rule.measure)}</p></article>)}</div>
      <div className={card}><h3 className="font-bold">{T('أهداف الرد والتصعيد — مقترحة')}</h3><dl className="mt-3 space-y-3">{RESPONSE_TARGETS.map((item) => <div key={item.kind}><dt className="text-sm font-bold text-amber-100">{T(item.kind)}</dt><dd className="mt-1 text-sm text-stone-300">{T(item.target)}</dd></div>)}</dl><p className="mt-4 text-sm text-sky-200">{T('تجاوز المهلة يصعّد الطلب ولا يحوّله لموافقة، ويمكن استكمال الأجزاء المستقلة المصرح بها.')}</p></div>
    </div>}
    {tab === 'knowledge' && <div className="space-y-4">
      <div className={card}><h3 className="font-bold text-amber-200">{T('حرية المعرفة والتحليل النقدي')}</h3><p className="mt-2 text-sm text-stone-400">{KNOWLEDGE_POLICY_VERSION}</p><p className="mt-3 font-bold">{T(KNOWLEDGE_PRINCIPLE)}</p><p className="mt-3 text-sm leading-relaxed">{T(KNOWLEDGE_RULE)}</p><p className="mt-3 text-sm text-sky-200">{T('هذا إطار دراسة داخل الحوكمة، وليس مكتبة مواد مستوردة أو محركاً لجمع المحتوى أو تصريحاً بالتطبيق. لا يغيّر صلاحيات الأدوات أو إعدادات المالك.')}</p></div>
      <div className={card}><h3 className="font-bold">{T('تمييز الدليل عن المعتقد')}</h3><p className="mt-2 text-sm text-stone-400">{T('التصنيف لكل ادعاء على حدة، وليس حكماً شاملاً على ثقافة أو موضوع كامل.')}</p><dl className="mt-4 grid gap-4 md:grid-cols-2">{EVIDENCE_CLASSES.map((item) => <div key={item.id}><dt className="font-bold text-amber-100">{T(item.title)}</dt><dd className="mt-1 text-sm text-stone-300">{T(item.description)}</dd></div>)}</dl></div>
      <div className={card}><h3 className="font-bold">{T('قالب تحليل أي موضوع')}</h3><ol className="mt-3 list-decimal space-y-4 ps-5">{ANALYSIS_TEMPLATE.map((item) => <li key={item.id}><h4 className="text-sm font-bold">{T(item.title)}</h4><p className="mt-1 text-sm text-stone-400">{T(item.guidance)}</p></li>)}</ol></div>
      <div className="grid gap-3 md:grid-cols-2">{STUDY_EXAMPLES.map((item) => <article key={item.title} className={card}><h3 className="font-bold text-amber-200">{T(item.title)}</h3><p className="mt-2 text-sm">{T(item.focus)}</p></article>)}</div>
      <div className={card}><h3 className="font-bold">{T('من الدراسة إلى التطبيق')}</h3><ul className="mt-3 list-disc space-y-3 ps-5 text-sm">{STUDY_BOUNDARIES.map((rule) => <li key={rule}>{T(rule)}</li>)}</ul><p className="mt-4 text-xs text-sky-200">{T('قالب السياسة في كود المشروع ليس سراً. لا تضع مواد خاصة أو أسماء أشخاص أو بيانات حساسة في ملفات الواجهة أو المستودع.')}</p></div>
    </div>}
    {tab === 'structure' && <><div className={card}>{T('المالك ← مجلس الاستراتيجية ← الحكومة التنفيذية. الرقابة والعدالة لهما مسار مراجعة مستقل. الربط أدناه مرجعي بالأقسام الحالية وليس تعيينات أو صلاحيات جديدة.')}</div><div className="grid gap-3 md:grid-cols-2">{INSTITUTIONS.map((unit) => <article key={unit.id} className={card}><h3 className="font-bold text-amber-200">{T(unit.name)}</h3><p className="mt-2 text-sm">{T(unit.mission)}</p><p className="mt-3 text-xs text-stone-400">{T('أقسام حالية ذات صلة:')} {existingDepartments(unit.id).map((d) => T(d.nameAr)).join(' · ') || T('يحتاج تحديد فريق ومختصين')}</p><span className="mt-2 inline-block text-xs text-sky-300">{T('هيكل مقترح — غير مفعّل')}</span></article>)}</div></>}
    {tab === 'identities' && <div className="space-y-4">
      <div className={card}><h3 className="font-bold text-amber-200">{T('هويات مستقلة — مفيش حد يراجع أو يعتمد شغله بنفسه')}</h3>
        <p className="mt-2 text-sm text-stone-300">{T('الخادم بيوزّع الأدوار الأربعة لكل تكليف (مقترح، مراجع، معتمد، منفّذ) من الهويات المسجّلة، وبيرفض أي تعارض مصالح أو مراجعة من نفس الجهة. المتصفح ما يختارش هوية لنفسه، وصاحب الموقع فوق كل هوية.')}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">{identities.map((w) => <article key={w.id} className={card}>
        <div className="flex flex-wrap items-center gap-2"><h4 className="font-bold text-amber-100">{T(w.nameAr)}</h4><span className="rounded-full border border-stone-600 px-2 py-0.5 text-xs text-stone-300">{w.kind === 'owner' ? T('صاحب الموقع') : T('وكيل / موظف')} · {w.role}</span></div>
        <p className="mt-2 text-sm text-stone-400">{T('النطاق')}: {T(INSTITUTIONS.find((i) => i.id === w.scope)?.name || 'فوق كل الأقسام')}</p>
        <p className="mt-1 text-sm text-stone-300">{T(w.limitAr)}</p>
      </article>)}</div>
    </div>}
    {tab === 'queue' && <div className="space-y-4">
      <div className={card}><h3 className="font-bold text-amber-200">{T('طابور التنفيذ — مرتبط بصندوق الموافقات')}</h3>
        <p className="mt-2 text-sm text-stone-300">{T('كل تكليف بيدخل الطابور مرة واحدة بمفتاح منع تكرار ومرجع من صندوق الموافقات، وبحد أقصى محاولتين. التسجيل هنا بيوثّق النتيجة بس، وما بيرسلش أمر لأي روبوت.')}</p>
      </div>
      {!queue.length && <p className={card}>{T('الطابور فاضي. من «المهام والقرارات» تقدر تضيف تكليف معتمد لصندوق الموافقات.')}</p>}
      {queue.map((q) => <article key={q.key} className={`${card} space-y-2`}>
        <div className="flex flex-wrap justify-between gap-2"><h4 className="font-bold">{q.title}</h4><span className="text-amber-300">{T(QUEUE_STATUS_AR[q.status])}</span></div>
        <p className="text-xs text-stone-400" dir="ltr">{q.key}{q.approvalRef ? ` · ${q.approvalRef}` : ''} · {TP('محاولة {n} من {m}', { n: q.attempts, m: q.maxAttempts })}</p>
        {q.lastErrorAr && <p className="text-sm text-orange-300">{T('آخر عائق:')} {q.lastErrorAr}</p>}
        {(q.status === 'queued' || q.status === 'approved') && <div className="flex flex-wrap items-center gap-2">
          <input className={`${field} max-w-md`} placeholder={T('دليل الإنجاز أو سبب عدم التنفيذ')} value={attemptNotes[q.key] ?? ''} onChange={(e) => setAttemptNotes({ ...attemptNotes, [q.key]: e.target.value })} />
          <button type="button" disabled={busy || !(attemptNotes[q.key] || '').trim()} className={action} onClick={() => void command({ action: 'attempt', key: q.key, ok: true, evidence: attemptNotes[q.key] })}>{T('سجّل إنجازاً موثّقاً')}</button>
          <button type="button" disabled={busy || !(attemptNotes[q.key] || '').trim()} className={action} onClick={() => void command({ action: 'attempt', key: q.key, ok: false, evidence: attemptNotes[q.key] })}>{T('سجّل عائقاً')}</button>
        </div>}
      </article>)}
    </div>}
    {tab === 'alerts' && <div className="space-y-4">
      <div className={card}><h3 className="font-bold text-amber-200">{T('تنبيهات التعثر — إشارة للمراجعة مش عقوبة')}</h3>
        <p className="mt-2 text-sm text-stone-300">{T('التنبيهات بتجمع المهام اللي عدّى موعدها أو اتعطّلت أو استنفدت محاولاتها، ومع كل تنبيه سبب العائق وخطوة المراجعة المقترحة. مفيش أي محاسبة أو إجراء تلقائي.')}</p>
      </div>
      {!alerts.length && <p className={card}>{T('مفيش تنبيهات تعثر دلوقتي.')}</p>}
      {alerts.map((a, i) => <article key={`${a.taskId}-${i}`} className={card}>
        <div className="flex flex-wrap justify-between gap-2"><h4 className="font-bold">{a.title}</h4><span className="text-orange-300">{TP('من {n} ساعة', { n: a.hours })}</span></div>
        <p className="mt-1 text-sm text-stone-300">{T('السبب / العائق:')} {a.reasonAr}</p>
        <p className="mt-1 text-sm text-sky-200">{T('الخطوة المقترحة:')} {a.nextAr}</p>
      </article>)}
    </div>}
    {tab === 'tasks' && <>
      <form className={`${card} grid gap-3 sm:grid-cols-2`} onSubmit={(e) => {
        e.preventDefault();
        void command({ action: 'create', task: form, proposalSource, approver }).then((saved) => { if (saved) setForm(blank()); });
      }}>
        <h3 className="font-bold sm:col-span-2">{T('تسجيل مسودة تكليف')}</h3>
        <label>{T('عنوان المهمة')}<input className={field} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
        <label>{T('الجهة المسؤولة')}<select className={field} value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value as InstitutionId })}>{INSTITUTIONS.map((i) => <option key={i.id} value={i.id}>{T(i.name)}</option>)}</select></label>
        <label>{T('المسؤول المقترح')}<input className={field} required maxLength={120} value={form.responsible} onChange={(e) => setForm({ ...form, responsible: e.target.value })} /></label>
        <label>{T('الموعد النهائي')}<input type="date" className={field} required value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></label>
        <label>{T('معيار قبول النتيجة')}<textarea className={field} required maxLength={1000} value={form.acceptance} onChange={(e) => setForm({ ...form, acceptance: e.target.value })} /></label>
        <label>{T('الموارد والاعتماديات')}<textarea className={field} required maxLength={1000} value={form.resources} onChange={(e) => setForm({ ...form, resources: e.target.value })} /></label>
        <label>{T('جهة الاقتراح')}<select className={field} value={proposalSource} onChange={(e) => setProposalSource(e.target.value as 'shaheen' | 'platform_owner')}><option value="shaheen">{T('الخبير شاهين')}</option><option value="platform_owner">{T('وكيل ملك المنصة')}</option></select></label>
        <label>{T('جهة الاعتماد')}<select className={field} value={approver} onChange={(e) => setApprover(e.target.value as 'state_council' | 'owner')}><option value="state_council">{T('دولة المنصة')}</option><option value="owner">{T('صاحب الموقع')}</option></select></label>
        <button disabled={busy} className={`${action} sm:col-span-2`}>{T('إضافة مسودة بهويات منفصلة — دون إرسال أو تنفيذ')}</button>
      </form>
      {!plan.tasks.length && <p className={card}>{T('لا توجد مهام بعد. أضف أول تكليف بمعيار قبول واضح.')}</p>}
      {plan.tasks.map((task) => <article key={task.id} className={`${card} space-y-3`}><div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold">{task.title}</h3><span className="text-amber-300">{T(STATUS[task.status])}</span></div><p className="text-sm text-stone-300">{task.responsible} · {T(INSTITUTIONS.find((i) => i.id === task.institution)!.name)} · <time dateTime={task.due}>{task.due}</time></p><p className="text-sm">{T('معيار القبول:')} {task.acceptance}</p><p className="text-sm">{T('الموارد:')} {task.resources}</p>{overdue(task, today) && <p className="text-sm text-orange-300">{T('تجاوز الموعد — راجع العوائق قبل تقييم الأداء.')}</p>}
        {separation[task.id] && <p className="rounded-lg bg-stone-950 p-2 text-xs text-stone-300">
          {T('الأدوار المنفصلة')}: {T('مقترح')} {T(identities.find((i) => i.id === separation[task.id].proposer)?.nameAr || separation[task.id].proposer)} · {T('مراجع')} {T(identities.find((i) => i.id === separation[task.id].reviewer)?.nameAr || separation[task.id].reviewer)} · {T('معتمد')} {T(identities.find((i) => i.id === separation[task.id].approver)?.nameAr || separation[task.id].approver)} · {T('منفّذ')} {T(identities.find((i) => i.id === separation[task.id].executor)?.nameAr || separation[task.id].executor)}
        </p>}
        {task.status !== 'done' ? <><label className="block text-sm">{T('دليل الإنجاز أو سبب التعطّل وخطوة المعالجة')}<textarea className={field} maxLength={2000} value={notes[task.id] ?? task.evidence} onChange={(e) => setNotes({ ...notes, [task.id]: e.target.value })} /></label><div className="flex flex-wrap gap-2">{nextStatuses(task.status).map((status) => <button type="button" key={status} disabled={busy} className={action} onClick={() => move(task, status)}>{T(STATUS[status])}</button>)}</div>
          {!queue.some((q) => q.taskId === task.id) && <div className="flex flex-wrap items-center gap-2">
            <input className={`${field} max-w-xs`} placeholder={T('مرجع صندوق الموافقات (اختياري)')} value={refs[task.id] ?? ''} onChange={(e) => setRefs({ ...refs, [task.id]: e.target.value })} />
            <button type="button" disabled={busy} className={action} onClick={() => void command({ action: 'enqueue', taskId: task.id, approvalRef: refs[task.id]?.trim() || undefined })}>{T('أضف لطابور التنفيذ (منع التكرار)')}</button>
          </div>}
        </> : <p className="text-sm text-emerald-200">{T('دليل الإنجاز:')} {task.evidence}</p>}
      </article>)}
    </>}
    {tab === 'log' && <div className={card}><p className="mb-3 text-sm text-stone-400">{T('سجل تغييرات خادمي بإصدارات متتابعة لا تعدّلها الواجهة. تغيير الحالة لا يثبت تنفيذ العمل فعلياً؛ كل حدث مسجّل بصاحب الموقع مع هويات المقترح والمراجع والمعتمد والمنفّذ الموزّعة عليه.')}</p>{!plan.events.length && <p>{T('لا توجد أحداث مسجلة بعد.')}</p>}<ol className="space-y-3">{plan.events.map((event, i) => <li key={i} className="border-b border-stone-700 pb-2 text-sm"><time className="text-xs text-stone-400">{event.at}</time><p>{plan.tasks.find((t) => t.id === event.taskId)?.title} — {T(event.text)}</p></li>)}</ol></div>}
  </section>;
}
