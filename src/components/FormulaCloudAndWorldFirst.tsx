import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2, Cloud, Copy, CreditCard, Eye, History, Link2, Lock, Plus, RefreshCw, ShieldCheck, Trash2, XCircle,
} from 'lucide-react';
import type { WorldFirstCurrency, WorldFirstReceivingRegion } from '../bank/worldFirstRail';
import { getSessionToken } from '../community/api';
import { SupportedLanguage } from '../types/i18n';
import type { FormulaLine, NoteRole } from '../utils/intelligence/formulaAnalysis';
import {
  CloudIntelligenceError,
  buildCloudFormulaShareUrl,
  cancelWorldFirstCreditOrder,
  claimWorldFirstCreditOrder,
  createCloudFormulaApi,
  createWorldFirstCreditOrder,
  deleteCloudFormulaApi,
  fetchSharedFormulaByToken,
  fetchWalletSummary,
  fetchWorldFirstPlans,
  getCloudFormula,
  listCloudFormulas,
  saveCloudFormulaVersionApi,
  setCloudFormulaShareApi,
  type CloudFormulaDetail,
  type CloudFormulaSummary,
  type SharedFormulaView,
  type WalletSummaryResponse,
  type WorldFirstCatalogResponse,
} from '../utils/intelligence/cloudVaultApi';
import { makeT } from '../لغات/localize';
import { numeralLocaleTag } from '../لغات/numerals';

const S = {
  vaultHead: { ar: 'الخزنة السحابية الخاصة للتركيبات', en: 'Private Cloud Formula Vault' },
  vaultSub: {
    ar: 'كل تركيبة معزولة بحسابك (owner_id)، وتُحفظ كنسخ غير قابلة للتعديل التدميري (v1, v2...) وبخصوصية private افتراضياً.',
    en: 'Every formula is isolated to your account (owner_id), saved as immutable versions (v1, v2...) with private visibility by default.',
  },
  signInNotice: {
    ar: 'يرجى تسجيل الدخول في مجتمع شام لتفعيل المزامنة السحابية الخاصة وشحن أرصدة WorldFirst.',
    en: 'Please sign in to Sham Community to enable private cloud sync and WorldFirst credit top-ups.',
  },
  formulaTitlePh: { ar: 'اسم التركيبة السحابية…', en: 'Cloud formula title…' },
  formulaNotesPh: { ar: 'ملاحظات التعتيق أو المختبر (خاصة بالمالك)…', en: 'Maceration or lab notes (owner-private)…' },
  saveNewCloud: { ar: 'حفظ كتركيبة سحابية جديدة (v1)', en: 'Save as new cloud formula (v1)' },
  saveNextVer: { ar: 'حفظ إصدار جديد مستقل', en: 'Save new immutable version' },
  refresh: { ar: 'تحديث', en: 'Refresh' },
  emptyVault: { ar: 'لا توجد تركيبات محفوظة في خزنتك السحابية بعد.', en: 'No formulas in your private cloud vault yet.' },
  privateBadge: { ar: 'خاص بالمالك', en: 'Owner Private' },
  sharedBadge: { ar: 'رابط قراءة مفعل', en: 'Share Link Active' },
  versionsCount: { ar: 'إصدارات', en: 'versions' },
  linesCount: { ar: 'أسطر', en: 'lines' },
  loadToBench: { ar: 'تحميل للمعمل', en: 'Load to workbench' },
  inspectVer: { ar: 'سجل الإصدارات والمشاركة', en: 'Versions & Share' },
  archiveBtn: { ar: 'أرشفة وإلغاء المشاركة', en: 'Archive & revoke share' },
  versionHistory: { ar: 'سلسلة الإصدارات غير القابلة للتعديل', en: 'Immutable Version History' },
  enableShare: { ar: 'إنشاء رابط مشاركة للقراءة فقط', en: 'Enable read-only share link' },
  revokeShare: { ar: 'إلغاء رابط المشاركة فوراً', en: 'Revoke share link immediately' },
  copyToken: { ar: 'نسخ رمز المشاركة', en: 'Copy share token' },
  copyShareUrl: { ar: 'نسخ رابط المشاركة الكامل', en: 'Copy full share link' },
  copied: { ar: 'تم النسخ', en: 'Copied' },
  sharePrivacyNote: {
    ar: 'رابط المشاركة يعرض النسب والأدوار فقط للقراءة مع تنبيه الأمانة العلمية — ولا يكشف هويتك أو أسعار الموردين أبداً.',
    en: 'Share links expose read-only percentages and note roles with scientific honesty disclaimers — never your identity or supplier prices.',
  },
  previewSharedHead: { ar: 'معاينة تركيبة مشتركة برمز القراءة', en: 'Preview Shared Formula by Token' },
  readOnlyPreview: { ar: 'معاينة للقراءة فقط', en: 'Read-only preview', fr: 'Aperçu en lecture seule', es: 'Vista previa de solo lectura', it: 'Anteprima di sola lettura', de: 'Schreibgeschützte Vorschau', ru: 'Предпросмотр только для чтения', zh: '只读预览', tr: 'Salt okunur önizleme', fa: 'پیش‌نمایش فقط‌خواندنی' },
  previewTokenPh: { ar: 'ألصق رمز المشاركة هنا…', en: 'Paste share token here…' },
  previewBtn: { ar: 'عرض التركيبة المشتركة', en: 'Open shared formula' },
  savedOk: { ar: 'تم الحفظ في الخزنة السحابية بنجاح.', en: 'Saved to private cloud vault.' },
  loadedOk: { ar: 'تم تحميل التركيبة إلى جدول المعمل.', en: 'Formula loaded into workbench.' },

  wfHead: { ar: 'أرصدة واشتراكات ذكاء التركيبات · بنك شام (WorldFirst)', en: 'Formula Intelligence Credits · Sham Bank (WorldFirst)' },
  wfSub: {
    ar: 'تحصيل مصرفي مباشر عبر حسابات استقبال بنك شام المدعومة بـ WorldFirst بعشر عملات دولية — بلا وسطاء بطاقات وبلا تفعيل قبل تأكيد وصول التحويل.',
    en: 'Direct bank collection via Sham Bank receiving accounts backed by WorldFirst in 10 currencies — verified upon actual receipt.',
  },
  creditsBalance: { ar: 'الرصيد الدائم المتاح', en: 'Permanent Credits Available' },
  monthlyStatus: { ar: 'باقة المختبر الشهرية', en: 'Studio Monthly Pass' },
  monthlyActiveTxt: { ar: 'مفعّلة حتى', en: 'Active until' },
  monthlyInactiveTxt: { ar: 'غير مفعّلة (تعمل بالرصيد الدائم)', en: 'Inactive (using permanent credits)' },
  railBadge: { ar: 'البنك الظاهر: بنك شام · التسوية: WorldFirst', en: 'Visible Bank: Sham Bank · Settlement: WorldFirst' },
  pickCurrency: { ar: 'عملة التحويل في WorldFirst', en: 'WorldFirst Transfer Currency' },
  pickRegion: { ar: 'منطقة حساب الاستقبال', en: 'Receiving Account Region' },
  badgePopular: { ar: 'الأكثر طلباً', en: 'Popular' },
  badgeBestSpace: { ar: 'أوسع مساحة عمل', en: 'Maximum Space' },
  creditsUnit: { ar: 'تحسين ذكي دائم', en: 'permanent smart optimizations' },
  orderPlanBtn: { ar: 'طلب الباقة عبر WorldFirst', en: 'Order via WorldFirst' },
  ordersHead: { ar: 'طلبات التحويل عبر بنك شام / WorldFirst', en: 'Sham Bank / WorldFirst Transfer Orders' },
  noOrders: { ar: 'لا توجد طلبات تحويل مسجّلة بعد.', en: 'No WorldFirst transfer orders yet.' },
  stAwaiting: { ar: 'بانتظار التحويل وإدخال المرجع', en: 'Awaiting transfer & reference' },
  stClaimed: { ar: 'قيد تحقق الإدارة في WorldFirst', en: 'Pending admin verification in WorldFirst' },
  stConfirmed: { ar: 'مؤكد وتمت إضافة الرصيد', en: 'Confirmed & credited' },
  stRejected: { ar: 'مرفوض', en: 'Rejected' },
  stCancelled: { ar: 'ملغى', en: 'Cancelled' },
  payerNamePh: { ar: 'اسم المحوِّل كما في حساب البنك / WorldFirst', en: 'Payer name as shown on bank / WorldFirst receipt' },
  transferRefPh: { ar: 'رقم العملية المرجعي فقط (لا تكتب رقم حساب أو IBAN)', en: 'Transaction reference only (never enter IBAN/account no.)' },
  submitClaim: { ar: 'إبلاغ بإتمام التحويل', en: 'Submit transfer reference' },
  cancelOrder: { ar: 'إلغاء الطلب', en: 'Cancel order' },
  ledgerHead: { ar: 'سجل حركات الرصيد الموثّق', en: 'Verified Credit Ledger' },
  honestyRailNote: {
    ar: 'قاعدة الأمانة المصرفية: لا يُحفظ أي رقم حساب خام أو مفتاح خاص هنا، ولا يُفعَّل الرصيد تلقائياً قبل مطابقة المالك لوصول المبلغ في WorldFirst.',
    en: 'Banking honesty rule: raw account numbers or keys are never stored here, and credits activate strictly after owner confirmation in WorldFirst.',
  },
} as const;

const inputCls = 'w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-sm';
const cardCls = 'rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 shadow-sm';
const btnPrimary = 'rounded-xl px-3.5 py-2 text-sm font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors disabled:opacity-50';
const btnGhost = 'rounded-xl px-3 py-1.5 text-xs font-semibold border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors disabled:opacity-50';

export const FormulaCloudVaultTab: React.FC<{
  lang: SupportedLanguage;
  activeLines: FormulaLine[];
  initialShareToken?: string;
  onLoadLines: (lines: Array<{ name: string; percentage: number; costPerGram?: number; role?: NoteRole }>, title: string) => void;
}> = ({ lang, activeLines, initialShareToken = '', onLoadLines }) => {
  const L = makeT(lang, S);
  const ar = lang === 'ar';
  const hasSession = Boolean(getSessionToken());

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<CloudFormulaSummary[]>([]);
  const [selected, setSelected] = useState<CloudFormulaDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);

  const [tokenInput, setTokenInput] = useState(initialShareToken);
  const [sharedView, setSharedView] = useState<SharedFormulaView | null>(null);

  const loadVault = useCallback(async () => {
    if (!getSessionToken()) return;
    setErr('');
    try {
      const res = await listCloudFormulas();
      setItems(res.items);
    } catch (e) {
      setErr(e instanceof CloudIntelligenceError ? e.message : 'Error');
    }
  }, []);

  useEffect(() => { void loadVault(); }, [loadVault]);

  const serializeActive = () => activeLines.map((l) => ({
    name: (l.nameEn || l.nameAr || '').trim(),
    percentage: l.percentage,
    ...(typeof l.costPerGram === 'number' ? { costPerGram: l.costPerGram } : {}),
    role: l.noteRole || 'other',
  })).filter((l) => l.name.length > 0);

  const handleSaveNew = async () => {
    setErr(''); setMsg(''); setBusy(true);
    try {
      const payload = {
        title: title.trim() || (ar ? `تركيبة ${new Date().toLocaleDateString(numeralLocaleTag(lang))}` : `Formula ${new Date().toLocaleDateString(numeralLocaleTag(lang))}`),
        notes,
        lines: serializeActive(),
      };
      const res = await createCloudFormulaApi(payload);
      setSelected(res.item);
      setTitle(res.item.title);
      setMsg(L('savedOk'));
      await loadVault();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveVersion = async () => {
    if (!selected) return;
    setErr(''); setMsg(''); setBusy(true);
    try {
      const payload = {
        title: title.trim() || selected.title,
        notes: notes || selected.notes,
        lines: serializeActive(),
      };
      const res = await saveCloudFormulaVersionApi(selected.id, payload);
      setSelected(res.item);
      setMsg(`${L('savedOk')} (v${res.item.version})`);
      await loadVault();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenDetail = async (id: string) => {
    setErr(''); setBusy(true);
    try {
      const res = await getCloudFormula(id);
      setSelected(res.item);
      setTitle(res.item.title);
      setNotes(res.item.notes);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleShare = async (enabled: boolean) => {
    if (!selected) return;
    setErr(''); setBusy(true);
    try {
      await setCloudFormulaShareApi(selected.id, enabled);
      const refreshed = await getCloudFormula(selected.id);
      setSelected(refreshed.item);
      await loadVault();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const handleArchive = async (id: string) => {
    setErr(''); setBusy(true);
    try {
      await deleteCloudFormulaApi(id);
      if (selected?.id === id) setSelected(null);
      await loadVault();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewShared = useCallback(async (shareToken: string) => {
    const cleanToken = shareToken.trim();
    if (!cleanToken) return;
    setErr(''); setSharedView(null); setBusy(true);
    try {
      const res = await fetchSharedFormulaByToken(cleanToken);
      setSharedView(res.shared);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Not found');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (initialShareToken) void handlePreviewShared(initialShareToken);
  }, [initialShareToken, handlePreviewShared]);

  return (
    <div className="space-y-4">
      <div className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h2 className="font-semibold flex items-center gap-2">
            <Cloud size={18} className="text-amber-600" /> {L('vaultHead')}
          </h2>
          {hasSession && (
            <button className={btnGhost} onClick={() => void loadVault()}>
              <span className="flex items-center gap-1"><RefreshCw size={13} /> {L('refresh')}</span>
            </button>
          )}
        </div>
        <p className="text-xs text-neutral-500 mb-4">{L('vaultSub')}</p>

        {!hasSession ? (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-sm text-amber-900 dark:text-amber-200">
            {L('signInNotice')}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                className={inputCls}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={L('formulaTitlePh')}
              />
              <input
                className={inputCls}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={L('formulaNotesPh')}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={btnPrimary} disabled={busy || serializeActive().length === 0} onClick={handleSaveNew}>
                <span className="flex items-center gap-1"><Plus size={14} /> {L('saveNewCloud')}</span>
              </button>
              {selected && (
                <button className={btnGhost} disabled={busy || serializeActive().length === 0} onClick={handleSaveVersion}>
                  <span className="flex items-center gap-1"><History size={14} /> {L('saveNextVer')} (v{selected.version + 1})</span>
                </button>
              )}
            </div>
            {msg && <p className="text-xs text-emerald-600 font-medium">{msg}</p>}
            {err && <p className="text-xs text-red-600 font-medium">{err}</p>}

            {items.length === 0 ? (
              <p className="text-sm text-neutral-500 pt-2">{L('emptyVault')}</p>
            ) : (
              <ul className="divide-y divide-neutral-100 dark:divide-neutral-800 pt-2">
                {items.map((item) => (
                  <li key={item.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-2">
                        <span>{item.title}</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-neutral-100 dark:bg-neutral-800 font-mono">
                          v{item.version} ({item.versionCount} {L('versionsCount')})
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] flex items-center gap-1 ${item.privacy === 'shared_link' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'}`}>
                          {item.privacy === 'shared_link' ? <Link2 size={11} /> : <Lock size={11} />}
                          {item.privacy === 'shared_link' ? L('sharedBadge') : L('privateBadge')}
                        </span>
                      </div>
                      <div className="text-xs text-neutral-500 mt-0.5">
                        {item.lineCount} {L('linesCount')} · {new Date(item.updatedAt).toLocaleString(ar ? 'ar-EG' : 'en-GB')}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button className={btnGhost} onClick={() => void handleOpenDetail(item.id)}>{L('inspectVer')}</button>
                      <button className={btnGhost} onClick={() => void handleArchive(item.id)} aria-label={L('archiveBtn')}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {selected && (
        <div className={cardCls}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-semibold text-base">{selected.title} · <span className="font-mono">v{selected.version}</span></h3>
              <p className="text-xs text-neutral-500">{L('sharePrivacyNote')}</p>
            </div>
            <button
              className={btnPrimary}
              onClick={() => {
                onLoadLines(
                  selected.lines.map((l) => ({
                    name: l.name,
                    percentage: l.percentage,
                    costPerGram: l.costPerGram,
                    role: (l.role as NoteRole) || 'other',
                  })),
                  selected.title,
                );
                setMsg(L('loadedOk'));
              }}
            >
              {L('loadToBench')}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-4">
            {selected.privacy === 'shared_link' && selected.shareToken ? (
              <>
                <code dir="ltr" className="px-2.5 py-1 rounded bg-neutral-100 dark:bg-neutral-800 text-xs font-mono">
                  {selected.shareToken}
                </code>
                <button
                  className={btnGhost}
                  onClick={() => {
                    void navigator.clipboard?.writeText(selected.shareToken || '');
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  }}
                >
                  <span className="flex items-center gap-1"><Copy size={12} /> {copied ? L('copied') : L('copyToken')}</span>
                </button>
                <code dir="ltr" className="max-w-full break-all px-2.5 py-1 rounded bg-neutral-100 dark:bg-neutral-800 text-xs font-mono">
                  {buildCloudFormulaShareUrl(selected.shareToken, window.location.href)}
                </code>
                <button
                  className={btnGhost}
                  onClick={() => {
                    const shareUrl = buildCloudFormulaShareUrl(selected.shareToken || '', window.location.href);
                    if (!shareUrl) return;
                    void navigator.clipboard?.writeText(shareUrl);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  }}
                >
                  <span className="flex items-center gap-1"><Link2 size={12} /> {copied ? L('copied') : L('copyShareUrl')}</span>
                </button>
                <button className={btnGhost} disabled={busy} onClick={() => void handleToggleShare(false)}>
                  <span className="flex items-center gap-1 text-red-600"><XCircle size={13} /> {L('revokeShare')}</span>
                </button>
              </>
            ) : (
              <button className={btnGhost} disabled={busy} onClick={() => void handleToggleShare(true)}>
                <span className="flex items-center gap-1"><Link2 size={13} /> {L('enableShare')}</span>
              </button>
            )}
          </div>

          <div>
            <h4 className="text-xs font-semibold text-neutral-500 mb-1.5">{L('versionHistory')}</h4>
            <div className="flex flex-wrap gap-1.5">
              {selected.versions.map((v) => (
                <button
                  key={v.id}
                  onClick={() => void handleOpenDetail(v.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono border ${v.id === selected.id ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 border-transparent' : 'border-neutral-300 dark:border-neutral-700'}`}
                >
                  v{v.version}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className={cardCls}>
        <h3 className="font-semibold text-sm flex items-center gap-2 mb-2">
          <Eye size={15} /> {L('previewSharedHead')}
        </h3>
        <div className="flex flex-wrap gap-2">
          <input
            dir="ltr"
            className={`${inputCls} max-w-sm font-mono`}
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder={L('previewTokenPh')}
          />
          <button className={btnGhost} disabled={busy || !tokenInput.trim()} onClick={() => void handlePreviewShared(tokenInput)}>
            {L('previewBtn')}
          </button>
        </div>
        {sharedView && (
          <div className="mt-3 rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-sm">{sharedView.title} · <span className="font-mono">v{sharedView.version}</span></div>
              {sharedView.readOnly && <span className="px-2 py-0.5 rounded-full text-[11px] bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200">{L('readOnlyPreview')}</span>}
            </div>
            <ul className="text-xs space-y-1">
              {sharedView.lines.map((l) => (
                <li key={l.id} className="flex justify-between border-b border-neutral-100 dark:border-neutral-800 py-1">
                  <span>{l.name} ({l.role})</span>
                  <span dir="ltr" className="font-mono">{l.percentage}%</span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              {ar ? sharedView.disclaimerAr : sharedView.disclaimerEn}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export const FormulaWorldFirstTab: React.FC<{ lang: SupportedLanguage }> = ({ lang }) => {
  const L = makeT(lang, S);
  const ar = lang === 'ar';
  const hasSession = Boolean(getSessionToken());

  const [currency, setCurrency] = useState<WorldFirstCurrency>('USD');
  const [region, setRegion] = useState<WorldFirstReceivingRegion>('SG');
  const [catalog, setCatalog] = useState<WorldFirstCatalogResponse | null>(null);
  const [wallet, setWallet] = useState<WalletSummaryResponse | null>(null);
  const [claimPayer, setClaimPayer] = useState<Record<string, string>>({});
  const [claimRef, setClaimRef] = useState<Record<string, string>>({});
  const [instructions, setInstructions] = useState('');
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async (curr: WorldFirstCurrency) => {
    setErr('');
    try {
      const cat = await fetchWorldFirstPlans(curr);
      setCatalog(cat);
      if (getSessionToken()) {
        const w = await fetchWalletSummary();
        setWallet(w);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    }
  }, []);

  useEffect(() => { void loadAll(currency); }, [currency, loadAll]);

  const handleOrder = async (planId: string) => {
    setErr(''); setNotice(''); setInstructions(''); setBusy(true);
    try {
      const res = await createWorldFirstCreditOrder(planId, currency, region);
      setInstructions(ar ? res.instructionsAr : res.instructionsEn);
      await loadAll(currency);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async (orderId: string) => {
    setErr(''); setNotice(''); setBusy(true);
    try {
      const res = await claimWorldFirstCreditOrder(orderId, {
        payerName: claimPayer[orderId] || '',
        transferRef: claimRef[orderId] || '',
      });
      setNotice(res.messageAr);
      await loadAll(currency);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (orderId: string) => {
    setErr(''); setBusy(true);
    try {
      await cancelWorldFirstCreditOrder(orderId);
      await loadAll(currency);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const orderStateLabel = (st: string) => {
    if (st === 'awaiting_transfer') return L('stAwaiting');
    if (st === 'claimed') return L('stClaimed');
    if (st === 'confirmed') return L('stConfirmed');
    if (st === 'rejected') return L('stRejected');
    return L('stCancelled');
  };

  return (
    <div className="space-y-4">
      <div className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h2 className="font-semibold flex items-center gap-2">
            <CreditCard size={18} className="text-amber-600" /> {L('wfHead')}
          </h2>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 flex items-center gap-1">
            <ShieldCheck size={13} /> {L('railBadge')}
          </span>
        </div>
        <p className="text-xs text-neutral-500 mb-4">{L('wfSub')}</p>

        {wallet && (
          <div className="grid sm:grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/60 p-3.5 border border-neutral-200 dark:border-neutral-700">
              <div className="text-xs text-neutral-500">{L('creditsBalance')}</div>
              <div className="text-2xl font-bold font-mono mt-0.5">{wallet.creditsRemaining}</div>
            </div>
            <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/60 p-3.5 border border-neutral-200 dark:border-neutral-700">
              <div className="text-xs text-neutral-500">{L('monthlyStatus')}</div>
              <div className="text-sm font-semibold mt-1">
                {wallet.monthlyActive && wallet.monthlyEndsAt
                  ? `${L('monthlyActiveTxt')} ${new Date(wallet.monthlyEndsAt).toLocaleDateString(ar ? 'ar-EG' : 'en-GB')} (${wallet.monthlyUsed}/${wallet.monthlyCap})`
                  : L('monthlyInactiveTxt')}
              </div>
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-3 mb-4">
          <label className="text-xs font-semibold space-y-1">
            <span>{L('pickCurrency')}</span>
            <select
              className={inputCls}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as WorldFirstCurrency)}
            >
              {(catalog?.supportedCurrencies || ['USD', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD', 'HKD', 'JPY', 'NZD', 'CNH']).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>{L('pickRegion')}</span>
            <select
              className={inputCls}
              value={region}
              onChange={(e) => setRegion(e.target.value as WorldFirstReceivingRegion)}
            >
              {(catalog?.receivingRegions || []).map((r) => (
                <option key={r.id} value={r.id}>{ar ? r.ar : r.en} ({r.id})</option>
              ))}
            </select>
          </label>
        </div>

        {!hasSession && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 mb-4">
            {L('signInNotice')}
          </div>
        )}

        {instructions && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 p-3.5 text-sm text-emerald-900 dark:text-emerald-200 mb-4">
            <CheckCircle2 size={16} className="inline me-1.5" />
            {instructions}
          </div>
        )}
        {notice && <p className="text-xs text-emerald-600 font-medium mb-3">{notice}</p>}
        {err && <p className="text-xs text-red-600 font-medium mb-3">{err}</p>}

        <div className="grid sm:grid-cols-2 gap-3">
          {(catalog?.plans || []).map((p) => (
            <div key={p.id} className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{ar ? p.titleAr : p.titleEn}</span>
                  {p.badge && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                      {p.badge === 'best_space' ? L('badgeBestSpace') : L('badgePopular')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-500 mt-1">{ar ? p.descAr : p.descEn}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800">
                <div>
                  <span dir="ltr" className="text-lg font-bold font-mono">{p.amountMajor} {p.currency}</span>
                  <div className="text-[11px] text-neutral-500">+{p.creditsGranted} {L('creditsUnit')}</div>
                </div>
                <button
                  className={btnPrimary}
                  disabled={!hasSession || busy}
                  onClick={() => void handleOrder(p.id)}
                >
                  {L('orderPlanBtn')}
                </button>
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-neutral-500 mt-4">{L('honestyRailNote')}</p>
      </div>

      {hasSession && wallet && (
        <div className={cardCls}>
          <h3 className="font-semibold text-sm mb-3">{L('ordersHead')}</h3>
          {wallet.orders.length === 0 ? (
            <p className="text-xs text-neutral-500">{L('noOrders')}</p>
          ) : (
            <ul className="space-y-3">
              {wallet.orders.map((o) => (
                <li key={o.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span dir="ltr" className="font-mono font-bold">{o.id} · {o.amountMajor} {o.currency}</span>
                    <span className="px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 font-semibold">
                      {orderStateLabel(o.state)}
                    </span>
                  </div>
                  {o.state === 'awaiting_transfer' && (
                    <div className="grid sm:grid-cols-3 gap-2 pt-1">
                      <input
                        className={inputCls}
                        placeholder={L('payerNamePh')}
                        value={claimPayer[o.id] || ''}
                        onChange={(e) => setClaimPayer((p) => ({ ...p, [o.id]: e.target.value }))}
                      />
                      <input
                        dir="ltr"
                        className={`${inputCls} font-mono`}
                        placeholder={L('transferRefPh')}
                        value={claimRef[o.id] || ''}
                        onChange={(e) => setClaimRef((p) => ({ ...p, [o.id]: e.target.value }))}
                      />
                      <div className="flex gap-1.5">
                        <button className={btnPrimary} disabled={busy} onClick={() => void handleClaim(o.id)}>
                          {L('submitClaim')}
                        </button>
                        <button className={btnGhost} disabled={busy} onClick={() => void handleCancel(o.id)}>
                          {L('cancelOrder')}
                        </button>
                      </div>
                    </div>
                  )}
                  {o.decisionNote && (
                    <p className="text-xs text-neutral-500">{o.decisionNote}</p>
                  )}
                </li>
              ))}
            </ul>
          )}

          {wallet.ledger.length > 0 && (
            <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800">
              <h4 className="text-xs font-semibold text-neutral-500 mb-2">{L('ledgerHead')}</h4>
              <ul className="text-xs space-y-1">
                {wallet.ledger.slice(0, 8).map((entry) => (
                  <li key={entry.id} className="flex justify-between font-mono">
                    <span>{entry.reason} {entry.refId ? `(${entry.refId})` : ''}</span>
                    <span dir="ltr" className={entry.delta >= 0 ? 'text-emerald-600' : 'text-amber-600'}>
                      {entry.delta > 0 ? `+${entry.delta}` : entry.delta} → {entry.balanceAfter}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
