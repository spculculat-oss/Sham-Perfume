import { useEffect, useState } from 'react';
import { Globe2, Loader2 } from 'lucide-react';
import { T, TP } from './adminL10n';
import { adminRequest } from './adminApi';
import { GATE_LIMITS, gateSummary, type GateStats } from '../utils/netGate';
import { SEARXNG_INSTANCE } from '../data/searxngInstance';

const referenceKinds: Record<string, string> = {
  search: 'واجهة البحث', code: 'مصدر الشيفرة', support: 'الدعم',
  'tls-audit': 'فحص TLS', 'security-audit': 'فحص أمني', 'certificate-transparency': 'سجل الشهادات',
};

/**
 * «بوابة الإنترنت» in the owner's suite: how much of today's allowance the robots used, and who asked most.
 * Counts only — the gate never keeps the questions or the pages (src/utils/netGate.ts).
 */
export default function NetGateCard() {
  const [stats, setStats] = useState<GateStats | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    adminRequest<GateStats>('/gate/status').then((s) => { if (alive) setStats(s); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);
  const summary = stats ? gateSummary(stats) : undefined;
  return (
    <div className="rounded-2xl border border-sky-900 bg-stone-900/70 p-4 text-xs text-stone-300" data-testid="net-gate-card">
      <h3 className="mb-1 flex items-center gap-2 text-sm font-bold text-sky-200"><Globe2 className="h-4 w-4" />{T('بوابة الإنترنت')}</h3>
      <p className="mb-2 text-[11px] leading-relaxed text-stone-400">{T('الباب الوحيد بين الروبوتات والإنترنت: أي روبوت محتاج معلومة بيطلبها منها، وهي بتدوّر وتقرا المواقع العامة بس، وبتشيل أي بيانات حساسة قبل ما تخرج، وبتفتكر النتايج علشان الحصة المجانية ماتخلصش.')}</p>
      <details className="mb-2 rounded-xl border border-stone-800 px-3 py-2">
        <summary className="cursor-pointer font-semibold text-sky-200">{T('مصادر ربط SearXNG')}</summary>
        <p className="mt-2 text-[11px] leading-relaxed text-amber-200">{T('واجهة البحث وحدها تُستخدم للبحث؛ بقية الروابط معلومات مرجعية أو دعم أو فحوصات وليست محركات بحث.')}</p>
        <p className="my-1 break-all text-[10px] text-stone-400" dir="ltr">{SEARXNG_INSTANCE.listingExcerpt}</p>
        <ul className="space-y-1">
          {SEARXNG_INSTANCE.references.map((reference) => (
            <li key={reference.role} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <a href={reference.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2">{T(reference.label)}</a>
              <span className="text-[10px] text-stone-500">{T(referenceKinds[reference.role] || 'Reference')}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[10px] text-stone-500">{T('المعلومات والتقييمات أعلاه كما أرسلها المالك، ولم نتحقق من حداثتها أو من توافر النسخة مباشرة.')}</p>
      </details>
      {!stats && !failed && <div className="flex items-center gap-2 text-stone-500"><Loader2 className="h-3.5 w-3.5 animate-spin" />{T('بجيب أرقام النهارده…')}</div>}
      {failed && <p className="text-stone-500">{T('الأرقام مش متاحة دلوقتي (السيرفر مش واصل أو محتاج الكود السري).')}</p>}
      {stats && summary && (
        <>
          <div className="mb-2 flex flex-wrap gap-2">
            <span className="rounded-full border border-stone-700 px-2 py-0.5">{TP('بحث {n}', { n: stats.total.search })}</span>
            <span className="rounded-full border border-stone-700 px-2 py-0.5">{TP('قراءة صفحات {n}', { n: stats.total.read })}</span>
            <span className="rounded-full border border-stone-700 px-2 py-0.5">{TP('أسئلة كاملة {n}', { n: stats.total.ask })}</span>
            <span className="rounded-full border border-emerald-800 px-2 py-0.5 text-emerald-200">{TP('من الذاكرة {n}', { n: stats.total.cached })}</span>
            {stats.total.refused > 0 && <span className="rounded-full border border-amber-800 px-2 py-0.5 text-amber-200">{TP('اترفض {n}', { n: stats.total.refused })}</span>}
          </div>
          <div className="mb-1 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full bg-sky-500" style={{ width: `${summary.usedPercent}%` }} /></div>
          <p className="mb-2 text-[11px] text-stone-400">{TP('اتستخدم {p}% من حصة النهارده · لكل روبوت لحد {s} بحث و{r} صفحة في اليوم', { p: summary.usedPercent, s: GATE_LIMITS.perBot.search, r: GATE_LIMITS.perBot.read })}</p>
          {stats.google && (
            <p className="mb-2 text-[11px] leading-relaxed" data-testid="google-search-health">
              <b className="text-sky-200">{T('بحث جوجل:')}</b>{' '}
              {stats.google.ok === 0 && stats.google.failed === 0 ? <span className="text-stone-500">{T('لسه محدش دوّر من ساعة ما السيرفر اشتغل.')}</span>
                : <span>{TP('اشتغل {ok} مرة · فشل {failed} مرة', { ok: stats.google.ok, failed: stats.google.failed })}</span>}
              {stats.google.lastError && (!stats.google.lastOk || stats.google.lastError.at > stats.google.lastOk.at) && (
                <span className="block text-amber-200" dir="auto">{TP('آخر فشل: {model} · كود {status} {detail}', { model: stats.google.lastError.model, status: stats.google.lastError.status, detail: stats.google.lastError.detail || '' })}</span>
              )}
            </p>
          )}
          {summary.top.length > 0
            ? <ul className="space-y-0.5">{summary.top.map((b) => <li key={b.id} className="flex justify-between gap-2"><span>{b.nameAr}</span><b className="tabular-nums" dir="ltr">{b.calls}</b></li>)}</ul>
            : <p className="text-stone-500">{T('محدش من الروبوتات استخدمها النهارده لسه.')}</p>}
        </>
      )}
    </div>
  );
}
