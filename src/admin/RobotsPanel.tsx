/**
 * «شغّل روبوت دلوقتي» — the owner's one-click start, in his own panel.
 *
 * Why it exists: the robots' timetables were taken off GitHub in 2026-11 (the owner's commitment to Support), so a
 * robot that must run now is started by a person. Finding the right file among forty workflows is work nobody should
 * do twice — this card lists only the robots the server allows (server/core/robotDispatch.ts → ALLOWED) and starts
 * the chosen one.
 *
 * The page never sees a GitHub token: the browser sends the admin token it already has, and the server dispatches.
 */
import { useCallback, useEffect, useState } from 'react';
import { Play, RefreshCw } from 'lucide-react';
import { T } from './adminL10n';
import { adminRequest, send } from './adminApi';

interface Robot { workflow: string; nameAr: string; hasShift: boolean }
interface RobotsReply { robots: Robot[]; configured: boolean }
interface RunReply { ok: boolean; workflow?: string; reasonAr: string; error?: string }

const card = 'rounded-2xl border border-stone-200 bg-white p-4 shadow-sm';
const SHIFTS = ['auto', '0', '1', '2', 'all'] as const;
const SHIFT_AR: Record<string, string> = {
  auto: 'تلقائي (وردية الساعة دي)',
  '0': 'المتجر والأسعار',
  '1': 'المحتوى والزوار',
  '2': 'الاعتمادية والقيادة',
  all: 'كل الورديات',
};

export default function RobotsPanel() {
  const [list, setList] = useState<RobotsReply | null>(null);
  const [shift, setShift] = useState<string>('auto');
  const [busy, setBusy] = useState<string>('');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    adminRequest<RobotsReply>('/robots')
      .then(setList)
      .catch(() => setList(null))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (robot: Robot) => {
    setBusy(robot.workflow);
    setNote(null);
    try {
      const reply = await adminRequest<RunReply>('/robots/run', send('POST', {
        workflow: robot.workflow,
        ...(robot.hasShift ? { shift } : {}),
      }));
      setNote({ ok: reply.ok, text: reply.reasonAr });
    } catch (error) {
      // A 4xx carries the Arabic reason the server chose — never GitHub's raw message (it names internal paths).
      setNote({ ok: false, text: (error as Error).message || T('مش قادر أشغّل الروبوت دلوقتي') });
    } finally { setBusy(''); }
  };

  return (
    <div className={card} dir="rtl">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-base font-black text-stone-900">
            <Play className="h-5 w-5 text-emerald-700" />{T('شغّل روبوت دلوقتي')}
          </h3>
          <p className="mt-1 text-xs text-stone-500">
            {T('الروبوتات مش بتشتغل بمواعيد على جيتهاب (قرار صاحب الموقع)، فالتشغيل بيبقى بضغطة من هنا. المفاتيح على السيرفر ومش بتتبعت للمتصفح.')}
          </p>
        </div>
        <button type="button" onClick={load} disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-bold text-stone-700 disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />{T('تحديث')}
        </button>
      </div>

      {!list ? (
        <p className="mt-3 rounded-xl bg-stone-50 p-3 text-xs text-stone-500">
          {T('محتاج تدخل برمز الإدارة الأول عشان الصفحة تعرف تجيب قائمة الروبوتات.')}
        </p>
      ) : (
        <>
          {!list.configured && (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {T('مفتاح GitHub مش متظبط — ضيف ROBOTS_GITHUB_TOKEN في إعدادات Vercel عشان الأزرار تشتغل.')}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="text-xs font-bold text-stone-700">{T('وردية الدورية:')}</label>
            <select value={shift} onChange={(e) => setShift(e.target.value)}
              className="rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-800">
              {SHIFTS.map((s) => <option key={s} value={s}>{SHIFT_AR[s]}</option>)}
            </select>
          </div>

          <ul className="mt-3 grid gap-1.5 md:grid-cols-2">
            {list.robots.map((robot) => (
              <li key={robot.workflow} className="flex items-center justify-between gap-2 rounded-lg border border-stone-100 px-2.5 py-2">
                <span className="text-xs font-bold text-stone-800">{robot.nameAr}</span>
                <button type="button" onClick={() => run(robot)} disabled={Boolean(busy) || !list.configured}
                  className="rounded-lg bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40">
                  {busy === robot.workflow ? T('بيشتغل…') : T('شغّله')}
                </button>
              </li>
            ))}
          </ul>

          {note && (
            <p className={`mt-3 rounded-xl p-3 text-xs font-bold ${note.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
              {note.text}
            </p>
          )}

          <p className="mt-3 text-[11px] text-stone-500">
            {T('بعد ما تشغّل روبوت، النتيجة بتظهر في صفحة «الدورية بالتناوب» بعد شوية دقايق.')}
          </p>
        </>
      )}
    </div>
  );
}
