/**
 * «جمع المعلومات» لمدرسة شاهين عبر «بوابة الإنترنت» (قرار صاحب الموقع O-14):
 * الباب الوحيد بين روبوتات المنصة والإنترنت — كل طلب بيعدّي على التنظيف والحصة والذاكرة والسجلات بتاعتها.
 *
 * النتايج هنا مرشّحات غير مراجَعة للعرض والبحث بس: ما بتدخلش دروس المدرسة ولا ذاكرة شاهين
 * قبل الاعتماد العلمي (دليل الروبوتات: «نتائج الباحث العامة غير مراجعة ... ولا تدخل مدرسة شاهين»).
 */
import { gateBrief, type GateAnswer } from '../../src/utils/netGate';

export interface GateGatherItem {
  q: string;
  lang: string;
  brief: string;
  sources: { title: string; url: string }[];
  via?: GateAnswer['via'];
  cached?: boolean;
  at: string;
}

export interface GateGathering {
  at: string;
  via: 'net_gate';
  /** true when the school reached the site's live /api/admin/gate (SHAM_ADMIN_TOKEN set). */
  live: boolean;
  items: GateGatherItem[];
  errors: number;
}

export const GATHER_QUESTIONS: readonly (readonly [string, string])[] = [
  ['ايه هو البخور وبيتعمل ازاي؟', 'ar'],
  ['ايه هو المسك؟', 'ar'],
  ['ايه تاريخ ماء الورد؟', 'ar'],
  ['ايه هي معايير ايفرا للعطور؟', 'ar'],
  ['What is ambergris?', 'en'],
];

export interface SchoolGate {
  ask(q: string): Promise<GateAnswer>;
}

export async function gatherViaGate(
  gate: SchoolGate,
  questions: readonly (readonly [string, string])[] = GATHER_QUESTIONS,
  { now = new Date().toISOString(), onNote = () => undefined }: { now?: string; onNote?: (line: string) => void } = {},
): Promise<Omit<GateGathering, 'live'>> {
  const items: GateGatherItem[] = [];
  let errors = 0;
  for (const [q, lang] of questions) {
    try {
      const answer = await gate.ask(q);
      items.push({
        q, lang,
        brief: gateBrief(answer, 600),
        sources: answer.sources.slice(0, 6).map((s) => ({ title: s.title, url: s.url })),
        via: answer.via,
        cached: answer.cached,
        at: now,
      });
      onNote(`بوابة الإنترنت — جمع المعلومات «${q}»: ${answer.sources.length} مصدر (${answer.via}${answer.cached ? ' · من الذاكرة' : ''})`);
    } catch (error) {
      errors++;
      onNote(`بوابة الإنترنت — جمع المعلومات «${q}»: فشل (${(error as Error).message.slice(0, 80)})`);
    }
  }
  return { at: now, via: 'net_gate', items, errors };
}
