import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle, Boxes, Brain, CheckCircle2, ClipboardCheck, CreditCard, Download,
  FileSpreadsheet, Loader2, Plus, Printer, RefreshCw, ShieldAlert, TrendingUp, XCircle,
} from 'lucide-react';
import { AdminApiError, adminRequest, send } from './adminApi';
import { adminLocale, getAdminLang } from './adminL10n';
import { LocalizedNumberInput } from '../components/LocalizedNumberInput';
import { parseLocalizedNumber } from '../لغات/numerals';
import type {
  AdminIntelligenceDashboard,
  DecisionProposalView,
  InventoryHealth,
  MovementReason,
  ProposalKind,
} from '../../server/intelligence/adminService';

const OPERATOR_STORAGE_KEY = 'sham_admin_operator_name_v1';
const f = (ar: string, en: string) => (adminLocale().startsWith('ar') ? ar : en);

const card = 'rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-sm';
const field = 'w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-400';
const button = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-40';

const num = (n: number) => new Intl.NumberFormat(adminLocale(), { maximumFractionDigits: 3 }).format(n);
const parseOpt = (s: string) => { const n = parseLocalizedNumber(s); return Number.isFinite(n) ? n : Number.NaN; };
const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString(adminLocale(), { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Cairo' }) : '—';

type SubTab = 'sales' | 'inventory' | 'decisions' | 'worldfirst' | 'audit';

interface AdminWorldFirstOrderRow {
  id: string;
  userId: string;
  userHandle: string;
  userName: string;
  planId: string;
  planKind: 'credits' | 'monthly';
  creditsGranted: number;
  durationDays: number;
  currency: string;
  amountMajor: string;
  receivingRegion: string;
  state: 'awaiting_transfer' | 'claimed' | 'confirmed' | 'rejected' | 'cancelled';
  payerName: string | null;
  transferRef: string | null;
  paidAt: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string;
  worldfirstSettlementId: string | null;
  createdAt: string;
}

function loadOperator(): string {
  try { return sessionStorage.getItem(OPERATOR_STORAGE_KEY) || ''; } catch { return ''; }
}
function saveOperator(v: string) {
  try {
    if (v) sessionStorage.setItem(OPERATOR_STORAGE_KEY, v);
    else sessionStorage.removeItem(OPERATOR_STORAGE_KEY);
  } catch { /* ignore */ }
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminIntelligencePanel() {
  const [sub, setSub] = useState<SubTab>('decisions');
  const [data, setData] = useState<AdminIntelligenceDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dbMissing, setDbMissing] = useState(false);
  const [notice, setNotice] = useState('');

  const [operator, setOperator] = useState(loadOperator);
  const updateOperator = (v: string) => { setOperator(v); saveOperator(v); };

  // نماذج المخزون
  const [itemName, setItemName] = useState('');
  const [itemUnit, setItemUnit] = useState('g');
  const [itemInitialQty, setItemInitialQty] = useState('0');
  const [itemMinLevel, setItemMinLevel] = useState('100');
  const [itemSafetyStock, setItemSafetyStock] = useState('50');

  const [movItemId, setMovItemId] = useState('');
  const [movReason, setMovReason] = useState<MovementReason>('purchase');
  const [movDelta, setMovDelta] = useState('');
  const [movRef, setMovRef] = useState('');

  // نماذج مركز القرارات
  const [propKind, setPropKind] = useState<ProposalKind>('procurement');
  const [propItemId, setPropItemId] = useState('');
  const [propQty, setPropQty] = useState('');
  const [propProductRef, setPropProductRef] = useState('');
  const [propPrice, setPropPrice] = useState('');
  const [propCurrency, setPropCurrency] = useState('EGP');
  const [propTitle, setPropTitle] = useState('');
  const [propReason, setPropReason] = useState('');
  const [decisionFilter, setDecisionFilter] = useState<'pending' | 'all'>('pending');
  const [decideNotes, setDecideNotes] = useState<Record<string, string>>({});
  const [wfOrders, setWfOrders] = useState<AdminWorldFirstOrderRow[]>([]);
  const [wfNotes, setWfNotes] = useState<Record<string, string>>({});

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    setDbMissing(false);
    try {
      const [res, wfRes] = await Promise.all([
        adminRequest<AdminIntelligenceDashboard>('/intelligence/dashboard'),
        adminRequest<{ items: AdminWorldFirstOrderRow[] }>('/intelligence/billing/orders').catch(() => ({ items: [] })),
      ]);
      setData(res);
      setWfOrders(wfRes.items || []);
      if (res.inventory.items.length > 0) {
        setMovItemId((prev) => prev || res.inventory.items[0]!.id);
        setPropItemId((prev) => prev || res.inventory.items[0]!.id);
      }
    } catch (e) {
      if (e instanceof AdminApiError && e.code === 'INTELLIGENCE_DB_NOT_CONFIGURED') {
        setDbMissing(true);
      } else {
        setError(e instanceof Error ? e.message : f('تعذّر تحميل لوحة ذكاء الإدارة.', 'Failed to load admin intelligence.'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const act = async (fn: () => Promise<{ messageAr?: string } | unknown>, defaultMsg: string) => {
    if (operator.trim().length < 2) {
      setError(f('اكتب اسم المسئول المعتمِد في الشريط العلوي أولًا (حرفان على الأقل).', 'Enter the responsible operator name at the top first (at least 2 characters).'));
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const out = await fn();
      const msg = out && typeof out === 'object' && 'messageAr' in out && typeof (out as { messageAr?: unknown }).messageAr === 'string'
        ? (out as { messageAr: string }).messageAr
        : defaultMsg;
      setNotice(msg);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : f('تعذّرت العملية.', 'Operation failed.'));
    } finally {
      setBusy(false);
    }
  };

  const healthLabel = (h: InventoryHealth) => ({
    healthy: f('سليم', 'Healthy'),
    below_safety: f('تحت الأمان', 'Below safety'),
    below_min: f('تحت الحد الأدنى', 'Below minimum'),
    out_of_stock: f('نافد', 'Out of stock'),
  }[h]);

  const healthTone = (h: InventoryHealth) => ({
    healthy: 'bg-emerald-100 text-emerald-900',
    below_safety: 'bg-amber-100 text-amber-900',
    below_min: 'bg-orange-100 text-orange-900',
    out_of_stock: 'bg-red-100 text-red-900',
  }[h]);

  const statusBadge = (s: DecisionProposalView['status']) => {
    if (s === 'approved') return <span className="rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-0.5 text-xs font-bold">{f('معتمد للتنفيذ اليدوي', 'Approved (manual execution)')}</span>;
    if (s === 'rejected') return <span className="rounded-full bg-red-100 text-red-900 px-2.5 py-0.5 text-xs font-bold">{f('مرفوض', 'Rejected')}</span>;
    return <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-xs font-bold">{f('في انتظار الموافقة', 'Pending approval')}</span>;
  };

  const exportInventoryCsv = () => {
    if (!data) return;
    downloadCsv(
      'sham-admin-inventory.csv',
      ['id', 'name', 'unit', 'qty_on_hand', 'min_level', 'safety_stock', 'health', 'consumed_30d', 'events_30d', 'forecast_status', 'days_to_stockout'],
      data.inventory.items.map((it) => [
        it.id, it.name, it.unit, it.qtyOnHand, it.minLevel, it.safetyStock,
        it.health, it.consumedQty30d, it.consumptionEvents30d, it.forecastStatus, it.daysToStockout ?? '',
      ]),
    );
  };

  const exportDecisionsCsv = () => {
    if (!data) return;
    downloadCsv(
      'sham-admin-decisions.csv',
      ['id', 'kind', 'status', 'operator', 'decision_reason', 'decided_at', 'created_at', 'payload'],
      data.decisions.proposals.map((p) => [
        p.id, p.kind, p.status, p.operator ?? '', p.decisionReason ?? '', p.decidedAt ?? '', p.createdAt, p.payload,
      ]),
    );
  };

  if (dbMissing) {
    return (
      <div className={card} data-testid="admin-intelligence-db-missing">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-2 text-sm">
            <h2 className="font-bold text-base">{f('ذكاء الإدارة والقرارات — قاعدة البيانات غير متصلة بعد', 'Admin Intelligence — Database not connected yet')}</h2>
            <p className="text-stone-600">
              {f(
                'هذه الوحدة تقرأ المبيعات المؤكدة ودفتر المخزون وسجل القرارات من PostgreSQL فقط ولا تعرض أرقامًا وهمية. اضبط متغير DATABASE_URL على الخادم لتفعيلها.',
                'This module reads confirmed sales, inventory ledger, and decision proposals strictly from PostgreSQL and never fabricates placeholder figures. Set DATABASE_URL on the server to activate it.',
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const visibleProposals = data
    ? data.decisions.proposals.filter((p) => (decisionFilter === 'pending' ? p.status === 'pending' : true))
    : [];

  return (
    <div className="space-y-4" data-testid="admin-intelligence-panel">
      {/* الترويسة وهوية المشغّل الإجبارية */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Brain className="w-6 h-6 text-amber-700" />
            <div>
              <h1 className="font-bold text-lg">{f('ذكاء الإدارة ومركز القرارات', 'Admin Intelligence & Decision Center')}</h1>
              <p className="text-xs text-stone-500">
                {f(
                  'قراءة صادقة للمبيعات والمخزون + مقترحات قرارات بموافقة بشرية موثّقة — لا شراء ولا تغيير سعر أو مخزون تلقائيًا.',
                  'Verified sales & inventory telemetry + human-approved decision proposals — never auto-purchasing or auto-changing prices/stock.',
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void reload()} disabled={loading || busy} className={`${button} border border-stone-300 bg-stone-50 hover:bg-stone-100`}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              {f('تحديث', 'Refresh')}
            </button>
            <button type="button" onClick={() => window.print()} className={`${button} border border-stone-300 bg-stone-50 hover:bg-stone-100`}>
              <Printer className="w-4 h-4" />
              {f('طباعة / PDF', 'Print / PDF')}
            </button>
          </div>
        </div>

        <div className="mt-4 grid sm:grid-cols-[1fr_2fr] gap-3 items-center rounded-xl bg-amber-50/70 border border-amber-200 p-3">
          <div>
            <label className="block text-xs font-bold text-amber-950" htmlFor="sham-operator-input">
              {f('اسم المسئول / المعتمِد البشري (إجباري للقرارات)', 'Approving operator name (required for actions)')}
            </label>
            <span className="text-[11px] text-amber-800">
              {f('يُسجَّل مع كل حركة أو اعتماد في سجل التدقيق غير القابل للمحو.', 'Recorded with every ledger entry or decision in the append-only audit log.')}
            </span>
          </div>
          <input
            id="sham-operator-input"
            className={field}
            value={operator}
            onChange={(e) => updateOperator(e.target.value)}
            placeholder={f('مثال: مالك المنصة — أحمد', 'e.g. Owner — Ahmed')}
          />
        </div>

        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 border border-red-200 text-red-800 px-3 py-2 text-xs font-semibold">{error}</p>}
        {notice && <p role="status" className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-2 text-xs font-semibold">{notice}</p>}
      </div>

      {loading && !data && (
        <p role="status" className="text-sm flex items-center gap-2 text-stone-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          {f('جاري قراءة المؤشرات وسجل القرارات…', 'Loading intelligence telemetry and decisions…')}
        </p>
      )}

      {data && (
        <>
          {/* ملخص سريع */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={card}>
              <span className="text-xs text-stone-500">{f('طلبات مدفوعة مؤكدة', 'Confirmed paid orders')}</span>
              <p className="text-2xl font-bold mt-1">{num(data.sales.totalPaidOrders)}</p>
              <span className="text-[11px] text-stone-500">
                {f('غير مؤكد (لا يُحتسب إيرادًا):', 'Unconfirmed (excluded):')} {num(data.sales.totalUnconfirmedOrders)}
              </span>
            </div>
            <div className={card}>
              <span className="text-xs text-stone-500">{f('تنبيهات المخزون', 'Inventory alerts')}</span>
              <p className="text-2xl font-bold mt-1 text-amber-800">
                {num(data.inventory.outOfStockCount + data.inventory.belowMinCount + data.inventory.belowSafetyCount)}
              </p>
              <span className="text-[11px] text-stone-500">
                {f('نافد:', 'Out:')} {num(data.inventory.outOfStockCount)} · {f('تحت الأدنى:', 'Below min:')} {num(data.inventory.belowMinCount)}
              </span>
            </div>
            <div className={card}>
              <span className="text-xs text-stone-500">{f('قرارات تنتظر الموافقة', 'Decisions pending approval')}</span>
              <p className="text-2xl font-bold mt-1 text-amber-700">{num(data.decisions.pendingCount)}</p>
              <span className="text-[11px] text-stone-500">
                {f('معتمد:', 'Approved:')} {num(data.decisions.approvedCount)} · {f('مرفوض:', 'Rejected:')} {num(data.decisions.rejectedCount)}
              </span>
            </div>
            <div className={card}>
              <span className="text-xs text-stone-500">{f('حالة التنبؤ الإحصائي', 'Forecast readiness')}</span>
              <p className="text-sm font-bold mt-1">
                {data.sales.forecast.status === 'ready'
                  ? <span className="text-emerald-700">{f('مفعّل (العينة ≥ ٢٠)', 'Active (n ≥ 20)')}</span>
                  : <span className="text-stone-600">{f('متوقف لعدم كفاية العينة', 'Paused: sample < 20')}</span>}
              </p>
              <span className="text-[11px] text-stone-500">
                {num(data.sales.forecast.sampleEvents)} / {num(data.minSampleEvents)} {f('حدث خلال ٣٠ يومًا', 'events in 30d')}
              </span>
            </div>
          </div>

          {/* شريط الأقسام */}
          <div className="flex flex-wrap gap-2">
            {([
              ['decisions', f('مركز القرارات', 'Decision Center'), <ClipboardCheck key="d" className="w-4 h-4" />],
              ['worldfirst', f('تحويلات أرصدة WorldFirst', 'WorldFirst Credit Orders'), <CreditCard key="wf" className="w-4 h-4" />],
              ['inventory', f('المخزون والتوريد', 'Inventory & Supply'), <Boxes key="i" className="w-4 h-4" />],
              ['sales', f('المبيعات والربحية', 'Sales & Profitability'), <TrendingUp key="s" className="w-4 h-4" />],
              ['audit', f('سجل التدقيق', 'Audit Trail'), <FileSpreadsheet key="a" className="w-4 h-4" />],
            ] as const).map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSub(id)}
                className={`${button} ${sub === id ? 'bg-stone-900 text-amber-100' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'}`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>

          {/* 1) مركز القرارات */}
          {sub === 'decisions' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 font-medium">
                {data.advisoryNoticeAr}
              </div>

              <div className={`${card} space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-bold text-base">{f('توليد وإنشاء مقترحات القرارات', 'Generate & Create Decision Proposals')}</h2>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void act(
                        () => adminRequest('/intelligence/decisions/generate', send('POST', { operator })),
                        f('تم فحص المخزون وتوليد المقترحات اللازمة في انتظار موافقتك.', 'Inventory scanned; reorder proposals queued for approval.'),
                      )}
                      className={`${button} bg-amber-500 text-stone-950 hover:bg-amber-400`}
                    >
                      <AlertTriangle className="w-4 h-4" />
                      {f('مسح المخزون واقتراح أوامر التوريد', 'Scan stock & propose reorders')}
                    </button>
                    <button type="button" onClick={exportDecisionsCsv} className={`${button} border border-stone-300 bg-white`}>
                      <Download className="w-4 h-4" />
                      {f('تصدير CSV', 'Export CSV')}
                    </button>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-stone-100">
                  <div>
                    <label className="text-xs text-stone-600">{f('نوع المقترح', 'Proposal kind')}</label>
                    <select className={field} value={propKind} onChange={(e) => setPropKind(e.target.value as ProposalKind)}>
                      <option value="procurement">{f('مقترح شراء خامة', 'Material procurement')}</option>
                      <option value="pricing">{f('مقترح تعديل سعر منتج', 'Product price change')}</option>
                      <option value="custom">{f('قرار تشغيلي عام', 'General operational decision')}</option>
                    </select>
                  </div>

                  {propKind === 'procurement' && (
                    <>
                      <div>
                        <label className="text-xs text-stone-600">{f('الصنف', 'Inventory item')}</label>
                        <select className={field} value={propItemId} onChange={(e) => setPropItemId(e.target.value)}>
                          <option value="">{f('— اختر صنفًا —', '— Select item —')}</option>
                          {data.inventory.items.map((it) => (
                            <option key={it.id} value={it.id}>{it.name} ({num(it.qtyOnHand)} {it.unit})</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-stone-600">{f('الكمية المقترحة', 'Proposed qty')}</label>
                        <LocalizedNumberInput lang={getAdminLang()} allowEmpty className={field} dir="ltr" min={0.001} value={parseOpt(propQty)} onValue={(v) => setPropQty(Number.isFinite(v) ? String(v) : '')} />
                      </div>
                    </>
                  )}

                  {propKind === 'pricing' && (
                    <>
                      <div>
                        <label className="text-xs text-stone-600">{f('مرجع المنتج / SKU', 'Product ref / SKU')}</label>
                        <input className={field} dir="ltr" value={propProductRef} onChange={(e) => setPropProductRef(e.target.value)} placeholder="sham-oud-50ml" />
                      </div>
                      <div className="grid grid-cols-[2fr_1fr] gap-1.5">
                        <div>
                          <label className="text-xs text-stone-600">{f('السعر المقترح', 'Proposed price')}</label>
                          <LocalizedNumberInput lang={getAdminLang()} allowEmpty className={field} dir="ltr" min={0.01} value={parseOpt(propPrice)} onValue={(v) => setPropPrice(Number.isFinite(v) ? String(v) : '')} />
                        </div>
                        <div>
                          <label className="text-xs text-stone-600">{f('العملة', 'Curr.')}</label>
                          <input className={field} dir="ltr" maxLength={3} value={propCurrency} onChange={(e) => setPropCurrency(e.target.value.toUpperCase())} />
                        </div>
                      </div>
                    </>
                  )}

                  {propKind === 'custom' && (
                    <div className="sm:col-span-2">
                      <label className="text-xs text-stone-600">{f('عنوان القرار المقترح', 'Decision title')}</label>
                      <input className={field} value={propTitle} onChange={(e) => setPropTitle(e.target.value)} />
                    </div>
                  )}

                  <div>
                    <label className="text-xs text-stone-600">{f('مبرر المقترح (إجباري)', 'Justification (required)')}</label>
                    <input className={field} value={propReason} onChange={(e) => setPropReason(e.target.value)} placeholder={f('سبب واضح للمراجعة…', 'Clear reason for review…')} />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void act(
                    () => adminRequest('/intelligence/decisions', send('POST', {
                      operator,
                      kind: propKind,
                      itemId: propItemId,
                      proposedQty: Number(propQty),
                      productRef: propProductRef,
                      proposedPrice: Number(propPrice),
                      currency: propCurrency,
                      title: propTitle,
                      reason: propReason,
                    })),
                    f('تم تسجيل المقترح بحالة «في انتظار الموافقة».', 'Proposal recorded as pending approval.'),
                  )}
                  className={`${button} bg-stone-900 text-amber-100`}
                >
                  <Plus className="w-4 h-4" />
                  {f('إدراج في مركز القرارات (بانتظار الموافقة)', 'Queue proposal (pending approval)')}
                </button>
              </div>

              <div className={`${card} space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-sm">{f('قائمة المقترحات والقرارات', 'Proposals & Decisions Queue')}</h3>
                  <div className="flex gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setDecisionFilter('pending')}
                      className={`rounded-lg px-2.5 py-1 font-semibold ${decisionFilter === 'pending' ? 'bg-amber-500 text-stone-950' : 'bg-stone-100 text-stone-700'}`}
                    >
                      {f('المعلّقة فقط', 'Pending only')} ({num(data.decisions.pendingCount)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionFilter('all')}
                      className={`rounded-lg px-2.5 py-1 font-semibold ${decisionFilter === 'all' ? 'bg-amber-500 text-stone-950' : 'bg-stone-100 text-stone-700'}`}
                    >
                      {f('الكل', 'All')} ({num(data.decisions.proposals.length)})
                    </button>
                  </div>
                </div>

                {visibleProposals.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4 text-center">
                    {f('لا توجد مقترحات معلّقة حاليًا.', 'No proposals in this view.')}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {visibleProposals.map((p) => {
                      const summary = typeof p.expectedImpact.summaryAr === 'string'
                        ? p.expectedImpact.summaryAr
                        : JSON.stringify(p.payload);
                      const reasonText = typeof p.payload.reasonText === 'string' ? p.payload.reasonText : '';
                      const noteVal = decideNotes[p.id] || '';
                      return (
                        <div key={p.id} className="rounded-xl border border-stone-200 p-3.5 space-y-2 bg-stone-50/50">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              {statusBadge(p.status)}
                              <span className="font-mono text-xs text-stone-500" dir="ltr">{p.kind} · {p.id}</span>
                            </div>
                            <span className="text-xs text-stone-500">{when(p.createdAt)}</span>
                          </div>
                          <p className="text-sm font-semibold text-stone-900">{summary}</p>
                          {reasonText && <p className="text-xs text-stone-600">{f('المبرر:', 'Reason:')} {reasonText}</p>}

                          {p.status === 'pending' ? (
                            <div className="pt-2 border-t border-stone-200 flex flex-col sm:flex-row gap-2">
                              <input
                                className={field}
                                value={noteVal}
                                onChange={(e) => setDecideNotes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                                placeholder={f('سبب الاعتماد أو الرفض (إجباري، ٣ أحرف فأكثر)…', 'Approval/rejection reason (required, 3+ chars)…')}
                              />
                              <div className="flex gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void act(
                                    () => adminRequest(`/intelligence/decisions/${encodeURIComponent(p.id)}/decide`, send('POST', {
                                      decision: 'approved',
                                      operator,
                                      reason: noteVal,
                                    })),
                                    f('تم اعتماد القرار وتوثيقه.', 'Decision approved and logged.'),
                                  )}
                                  className={`${button} bg-emerald-700 text-white hover:bg-emerald-800`}
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                  {f('اعتماد', 'Approve')}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void act(
                                    () => adminRequest(`/intelligence/decisions/${encodeURIComponent(p.id)}/decide`, send('POST', {
                                      decision: 'rejected',
                                      operator,
                                      reason: noteVal,
                                    })),
                                    f('تم رفض المقترح وتوثيق السبب.', 'Proposal rejected and logged.'),
                                  )}
                                  className={`${button} bg-red-700 text-white hover:bg-red-800`}
                                >
                                  <XCircle className="w-4 h-4" />
                                  {f('رفض', 'Reject')}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-stone-600 pt-1 border-t border-stone-200">
                              {f('حُسم بواسطة:', 'Decided by:')} <b>{p.operator || '—'}</b> · {when(p.decidedAt)}
                              {p.decisionReason ? ` — ${p.decisionReason}` : ''}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2) المخزون والتوريد */}
          {sub === 'inventory' && (
            <div className="space-y-4">
              <div className="grid lg:grid-cols-2 gap-4">
                {/* إضافة أو تحديث صنف */}
                <div className={`${card} space-y-3`}>
                  <h2 className="font-bold text-sm">{f('تعريف خامة / صنف مخزني', 'Register or Update Inventory Item')}</h2>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="text-xs text-stone-600">{f('اسم الخامة / الصنف', 'Item name')}</label>
                      <input className={field} value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Bergamot EO / Ambroxan" />
                    </div>
                    <div>
                      <label className="text-xs text-stone-600">{f('الوحدة', 'Unit')}</label>
                      <select className={field} value={itemUnit} onChange={(e) => setItemUnit(e.target.value)}>
                        {['g', 'kg', 'ml', 'L', 'pcs'].map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-stone-600">{f('رصيد افتتاحي (عند الإنشاء)', 'Opening qty')}</label>
                      <LocalizedNumberInput lang={getAdminLang()} allowEmpty className={field} dir="ltr" min={0} value={parseOpt(itemInitialQty)} onValue={(v) => setItemInitialQty(Number.isFinite(v) ? String(v) : '')} />
                    </div>
                    <div>
                      <label className="text-xs text-stone-600">{f('الحد الأدنى', 'Min level')}</label>
                      <LocalizedNumberInput lang={getAdminLang()} allowEmpty className={field} dir="ltr" min={0} value={parseOpt(itemMinLevel)} onValue={(v) => setItemMinLevel(Number.isFinite(v) ? String(v) : '')} />
                    </div>
                    <div>
                      <label className="text-xs text-stone-600">{f('مخزون الأمان', 'Safety stock')}</label>
                      <LocalizedNumberInput lang={getAdminLang()} allowEmpty className={field} dir="ltr" min={0} value={parseOpt(itemSafetyStock)} onValue={(v) => setItemSafetyStock(Number.isFinite(v) ? String(v) : '')} />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act(
                      async () => {
                        const r = await adminRequest('/intelligence/inventory/items', send('POST', {
                          operator,
                          name: itemName,
                          unit: itemUnit,
                          initialQty: Number(itemInitialQty),
                          minLevel: Number(itemMinLevel),
                          safetyStock: Number(itemSafetyStock),
                        }));
                        setItemName('');
                        return r;
                      },
                      f('تم حفظ الصنف في دفتر المخزون وتوثيق العملية.', 'Inventory item saved and audited.'),
                    )}
                    className={`${button} bg-stone-900 text-amber-100`}
                  >
                    <Plus className="w-4 h-4" />
                    {f('حفظ الصنف', 'Save item')}
                  </button>
                </div>

                {/* تسجيل حركة فعلية */}
                <div className={`${card} space-y-3`}>
                  <h2 className="font-bold text-sm">{f('تسجيل حركة مخزون فعلية', 'Record Verified Warehouse Movement')}</h2>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="text-xs text-stone-600">{f('الصنف', 'Item')}</label>
                      <select className={field} value={movItemId} onChange={(e) => setMovItemId(e.target.value)}>
                        <option value="">{f('— اختر صنفًا —', '— Select item —')}</option>
                        {data.inventory.items.map((it) => (
                          <option key={it.id} value={it.id}>{it.name} ({num(it.qtyOnHand)} {it.unit})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-stone-600">{f('نوع الحركة', 'Reason')}</label>
                      <select className={field} value={movReason} onChange={(e) => setMovReason(e.target.value as MovementReason)}>
                        <option value="purchase">{f('استلام شراء فعلي (+)', 'Verified purchase receipt (+)')}</option>
                        <option value="production">{f('صرف تشغيل / إنتاج (−)', 'Production consumption (−)')}</option>
                        <option value="loss">{f('فاقد / تالف (−)', 'Loss / spoilage (−)')}</option>
                        <option value="adjust">{f('تسوية جردية (±)', 'Stocktake adjustment (±)')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-stone-600">{f('التغيّر في الكمية (delta)', 'Quantity delta')}</label>
                      <LocalizedNumberInput lang={getAdminLang()} allowEmpty className={field} dir="ltr" value={parseOpt(movDelta)} onValue={(v) => setMovDelta(Number.isFinite(v) ? String(v) : '')} placeholder={movReason === 'production' || movReason === 'loss' ? '-50' : '250'} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-xs text-stone-600">{f('مرجع الفاتورة / التشغيلة', 'Invoice / batch ref')}</label>
                      <input className={field} value={movRef} onChange={(e) => setMovRef(e.target.value)} placeholder="INV-2026-041" />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act(
                      async () => {
                        const r = await adminRequest('/intelligence/inventory/movements', send('POST', {
                          operator,
                          itemId: movItemId,
                          reason: movReason,
                          delta: Number(movDelta),
                          ref: movRef,
                        }));
                        setMovDelta('');
                        return r;
                      },
                      f('تم تسجيل حركة المخزون وتحديث الرصيد الفعلي.', 'Movement recorded and stock updated.'),
                    )}
                    className={`${button} bg-stone-900 text-amber-100`}
                  >
                    <Boxes className="w-4 h-4" />
                    {f('تسجيل الحركة', 'Record movement')}
                  </button>
                </div>
              </div>

              <div className={card}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="font-bold text-sm">{f('دفتر الأصناف وتوقعات النفاد', 'Inventory Ledger & Depletion Signals')}</h3>
                  <button type="button" onClick={exportInventoryCsv} className={`${button} border border-stone-300 bg-white text-xs`}>
                    <Download className="w-4 h-4" />
                    {f('تصدير المخزون CSV', 'Export inventory CSV')}
                  </button>
                </div>
                {data.inventory.items.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4 text-center">{f('لا توجد أصناف مسجلة بعد في دفتر المخزون.', 'No inventory items registered yet.')}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500 text-start">
                          <th className="py-2 pe-2 text-start">{f('الصنف', 'Item')}</th>
                          <th className="py-2 px-2 text-start">{f('الرصيد المتاح', 'On hand')}</th>
                          <th className="py-2 px-2 text-start">{f('عتبة الطلب', 'Reorder at')}</th>
                          <th className="py-2 px-2 text-start">{f('الحالة', 'Health')}</th>
                          <th className="py-2 px-2 text-start">{f('استهلاك ٣٠ يومًا', '30d use')}</th>
                          <th className="py-2 ps-2 text-start">{f('تنبؤ النفاد (شرط ≥ ٢٠ حدثًا)', 'Stockout forecast (n ≥ 20)')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.inventory.items.map((it) => (
                          <tr key={it.id} className="border-b border-stone-100">
                            <td className="py-2 pe-2 font-semibold">{it.name}</td>
                            <td className="py-2 px-2 font-mono" dir="ltr">{num(it.qtyOnHand)} {it.unit}</td>
                            <td className="py-2 px-2 font-mono" dir="ltr">{num(it.reorderThreshold)} {it.unit}</td>
                            <td className="py-2 px-2">
                              <span className={`rounded-full px-2 py-0.5 font-semibold ${healthTone(it.health)}`}>
                                {healthLabel(it.health)}
                              </span>
                            </td>
                            <td className="py-2 px-2 font-mono" dir="ltr">
                              {num(it.consumedQty30d)} {it.unit} ({num(it.consumptionEvents30d)})
                            </td>
                            <td className="py-2 ps-2 text-stone-600">
                              {it.forecastStatus === 'ready' && it.daysToStockout !== null
                                ? f(`نحو ${num(it.daysToStockout)} يوم`, `~${num(it.daysToStockout)} days`)
                                : f(`عينة غير كافية (${num(it.consumptionEvents30d)}/${num(data.minSampleEvents)})`, `Insufficient sample (${num(it.consumptionEvents30d)}/${num(data.minSampleEvents)})`)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3) المبيعات والربحية */}
          {sub === 'sales' && (
            <div className="space-y-4">
              <div className={card}>
                <h2 className="font-bold text-sm mb-2">{f('التحصيل المؤكد والربحية حسب العملة (قراءة فقط)', 'Confirmed Collections & Margin by Currency (Read-only)')}</h2>
                <p className="text-xs text-stone-500 mb-3">
                  {f(
                    'الطلبات في انتظار الدفع معروضة منفصلة للمتابعة فقط ولا تدخل في الإيراد أو الهامش المؤكد.',
                    'Awaiting-payment orders are shown separately for visibility and never counted in confirmed revenue or margin.',
                  )}
                </p>
                {data.sales.byCurrency.length === 0 ? (
                  <p className="text-xs text-stone-500 py-3">{f('لا توجد طلبات مسجلة بعد.', 'No orders recorded yet.')}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500">
                          <th className="py-2 text-start">{f('العملة', 'Currency')}</th>
                          <th className="py-2 text-start">{f('طلبات مدفوعة', 'Paid orders')}</th>
                          <th className="py-2 text-start">{f('إيراد مؤكد', 'Confirmed revenue')}</th>
                          <th className="py-2 text-start">{f('هامش المنصة (EGP)', 'Platform margin (EGP)')}</th>
                          <th className="py-2 text-start">{f('غير مؤكد (عدد / إجمالي)', 'Unconfirmed (count / sum)')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.sales.byCurrency.map((r) => (
                          <tr key={r.currency} className="border-b border-stone-100">
                            <td className="py-2 font-mono font-bold" dir="ltr">{r.currency}</td>
                            <td className="py-2 font-mono" dir="ltr">{num(r.paidOrders)}</td>
                            <td className="py-2 font-mono font-semibold text-emerald-800" dir="ltr">{num(r.confirmedRevenue)} {r.currency}</td>
                            <td className="py-2 font-mono" dir="ltr">{num(r.confirmedMarginEgp)} EGP</td>
                            <td className="py-2 font-mono text-stone-500" dir="ltr">{num(r.unconfirmedOrders)} / {num(r.unconfirmedTotal)} {r.currency}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="grid lg:grid-cols-2 gap-4">
                <div className={card}>
                  <h3 className="font-bold text-sm mb-2">{f('التنبؤ بالطلب (بوابة العينة ≥ ٢٠)', 'Order Velocity Forecast (n ≥ 20 Gate)')}</h3>
                  <p className="text-xs text-stone-700">{data.sales.forecast.messageAr}</p>
                  {data.sales.forecast.status === 'ready' && (
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-stone-50 p-2.5">
                        <span className="text-stone-500 block">{f('المعدل اليومي المؤكد', 'Confirmed daily rate')}</span>
                        <b className="font-mono text-base" dir="ltr">{num(data.sales.forecast.dailyPaidOrderRate ?? 0)} / day</b>
                      </div>
                      <div className="rounded-xl bg-stone-50 p-2.5">
                        <span className="text-stone-500 block">{f('توقع ١٤ يومًا', '14-day projection')}</span>
                        <b className="font-mono text-base" dir="ltr">{num(data.sales.forecast.projectedOrders14d ?? 0)}</b>
                      </div>
                    </div>
                  )}
                </div>

                <div className={card}>
                  <h3 className="font-bold text-sm mb-2">{f('أعلى الأصناف مبيعًا (مدفوع فقط)', 'Top Paid SKUs')}</h3>
                  {data.sales.topSkus.length === 0 ? (
                    <p className="text-xs text-stone-500">{f('لا توجد مبيعات مؤكدة لأصناف بعد.', 'No confirmed SKU sales yet.')}</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs">
                      {data.sales.topSkus.map((s) => (
                        <li key={s.sku} className="flex justify-between border-b border-stone-100 py-1">
                          <span><b>{s.title}</b> <span className="text-stone-400 font-mono" dir="ltr">({s.sku})</span></span>
                          <span className="font-mono" dir="ltr">{num(s.paidUnits)} units · {num(s.confirmedRevenue)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3.5) تحويلات أرصدة واشتراكات WorldFirst */}
          {sub === 'worldfirst' && (
            <div className={`${card} space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-sm">{f('طلبات شحن ذكاء التركيبات عبر بنك شام / WorldFirst', 'Formula Intelligence WorldFirst Credit Orders')}</h2>
                  <p className="text-xs text-stone-500">
                    {f('لا تؤكّد أي طلب قبل التحقق من وصول المبلغ فعلياً في حساب استقبال WorldFirst. عند التأكيد يُضاف الرصيد وتُسجَّل تسوية WorldFirst في الخلفية.', 'Never confirm an order before verifying actual receipt in WorldFirst. Confirming credits the member and queues the WorldFirst settlement.')}
                  </p>
                </div>
              </div>

              {wfOrders.length === 0 ? (
                <p className="text-xs text-stone-500 py-3">{f('لا توجد طلبات تحويل مسجّلة حتى الآن.', 'No WorldFirst orders recorded yet.')}</p>
              ) : (
                <div className="space-y-3">
                  {wfOrders.map((o) => {
                    const noteVal = wfNotes[o.id] || '';
                    return (
                      <div key={o.id} className="rounded-xl border border-stone-200 p-3.5 space-y-2 bg-stone-50/50">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold" dir="ltr">{o.id}</span>
                            <span className="font-mono bg-amber-100 text-amber-950 px-2 py-0.5 rounded-full" dir="ltr">
                              {o.amountMajor} {o.currency} ({o.receivingRegion})
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-stone-200 text-stone-800 font-semibold">
                              {o.state}
                            </span>
                          </div>
                          <span className="text-stone-500">{when(o.createdAt)}</span>
                        </div>
                        <div className="text-xs text-stone-700">
                          <b>{o.userName || o.userHandle || o.userId}</b> · {o.planId} (+{o.creditsGranted} credits{o.durationDays > 0 ? ` + ${o.durationDays}d` : ''})
                          {o.transferRef && (
                            <span className="ms-2 font-mono text-emerald-800" dir="ltr">
                              Ref: {o.transferRef} ({o.payerName || '—'})
                            </span>
                          )}
                        </div>

                        {(o.state === 'claimed' || o.state === 'awaiting_transfer') ? (
                          <div className="pt-2 border-t border-stone-200 flex flex-col sm:flex-row gap-2">
                            <input
                              className={field}
                              value={noteVal}
                              onChange={(e) => setWfNotes((prev) => ({ ...prev, [o.id]: e.target.value }))}
                              placeholder={f('ملاحظة المطابقة أو سبب الرفض…', 'Verification note or rejection reason…')}
                            />
                            <div className="flex gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void act(
                                  () => adminRequest(`/intelligence/billing/orders/${encodeURIComponent(o.id)}/confirm`, send('POST', {
                                    seenInWorldFirst: true,
                                    operator,
                                    note: noteVal,
                                  })),
                                  f('تم تأكيد وصول تحويل WorldFirst وتفعيل الرصيد.', 'WorldFirst receipt confirmed and credits activated.'),
                                )}
                                className={`${button} bg-emerald-700 text-white hover:bg-emerald-800`}
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                {f('تأكيد وصول المبلغ في WorldFirst', 'Confirm WorldFirst Receipt')}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void act(
                                  () => adminRequest(`/intelligence/billing/orders/${encodeURIComponent(o.id)}/reject`, send('POST', {
                                    operator,
                                    reason: noteVal,
                                  })),
                                  f('تم رفض طلب التحويل وتوثيق السبب.', 'Order rejected and reason logged.'),
                                )}
                                className={`${button} bg-red-700 text-white hover:bg-red-800`}
                              >
                                <XCircle className="w-4 h-4" />
                                {f('رفض', 'Reject')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-stone-600 pt-1 border-t border-stone-200">
                            {f('حُسم بواسطة:', 'Decided by:')} <b>{o.decidedBy || '—'}</b> · {when(o.decidedAt)}
                            {o.worldfirstSettlementId ? ` · Settlement: ${o.worldfirstSettlementId}` : ''}
                            {o.decisionNote ? ` — ${o.decisionNote}` : ''}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4) سجل التدقيق */}
          {sub === 'audit' && (
            <div className={card}>
              <h2 className="font-bold text-sm mb-3">{f('سجل التدقيق غير القابل للمحو (عمليات الذكاء والقرارات)', 'Append-Only Intelligence & Decision Audit Trail')}</h2>
              {data.audit.length === 0 ? (
                <p className="text-xs text-stone-500 py-3">{f('لا توجد أحداث مسجلة بعد.', 'No audit entries yet.')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-stone-200 text-stone-500">
                        <th className="py-2 text-start">{f('الوقت', 'Time')}</th>
                        <th className="py-2 text-start">{f('المسئول', 'Operator')}</th>
                        <th className="py-2 text-start">{f('العملية', 'Action')}</th>
                        <th className="py-2 text-start">{f('الهدف', 'Target')}</th>
                        <th className="py-2 text-start">{f('التفاصيل', 'Detail')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.audit.map((a) => (
                        <tr key={a.id} className="border-b border-stone-100 align-top">
                          <td className="py-2 pe-2 whitespace-nowrap text-stone-500">{when(a.createdAt)}</td>
                          <td className="py-2 px-2 font-semibold">{a.actor}</td>
                          <td className="py-2 px-2 font-mono" dir="ltr">{a.action}</td>
                          <td className="py-2 px-2 font-mono" dir="ltr">{a.target}</td>
                          <td className="py-2 ps-2 font-mono text-[11px] text-stone-600 break-all" dir="ltr">
                            {typeof a.detail === 'string' ? a.detail : JSON.stringify(a.detail)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
