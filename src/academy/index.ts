import type { AcademyModule } from './types';
import { FOUNDATION_MODULES } from './modulesFoundation';
import { MATERIALS_MODULES } from './modulesMaterials';
import { CRAFT_MODULES } from './modulesCraft';
import { PROFESSIONAL_MODULES } from './modulesProfessional';

/**
 * «مدرسة شام للعطور» — نقطة واحدة لكل محتوى المنهج.
 *
 * المنهج مبنيّ على طريقة عمل المعمل الحقيقية: تشم، تقرا بطاقة، تصنّف، تبني أكورد،
 * تحسب، تختبر، وتشتري بأمان. كل درس مربوط بأداة من أدوات الموقع عشان التعلّم ميوقفش
 * عند القراءة. مفيش أي إشارة لمصدر خارجي ولا أسماء مواقع، ومفيش نقل حرفي.
 */

export * from './types';
export * from './reference';
export * from './standards';

export const ACADEMY_MODULES: AcademyModule[] = [
  ...FOUNDATION_MODULES,
  ...MATERIALS_MODULES,
  ...CRAFT_MODULES,
  ...PROFESSIONAL_MODULES,
];

export const ACADEMY_LESSON_COUNT = ACADEMY_MODULES.reduce((sum, module) => sum + module.lessons.length, 0);
export const ACADEMY_QUIZ_COUNT = ACADEMY_MODULES.reduce(
  (sum, module) => sum + module.lessons.reduce((count, lesson) => count + lesson.quiz.length, 0),
  0,
);
export const ACADEMY_DRILL_COUNT = ACADEMY_MODULES.reduce(
  (sum, module) => sum + module.lessons.filter((lesson) => Boolean(lesson.drill)).length,
  0,
);
export const ACADEMY_MINUTES = ACADEMY_MODULES.reduce(
  (sum, module) => sum + module.lessons.reduce((count, lesson) => count + lesson.minutes, 0),
  0,
);

export function findAcademyLesson(lessonId: string) {
  for (const module of ACADEMY_MODULES) {
    const lesson = module.lessons.find((item) => item.id === lessonId);
    if (lesson) return { module, lesson };
  }
  return undefined;
}

export const ACADEMY_INTRO = {
  titleAr: 'مدرسة شام للعطور',
  titleEn: 'Sham Perfume School',
  leadAr:
    'منهج تعليمي وتدريبي كامل: تتعلم تقرا بطاقة مادة عطرية، تصنّف الرائحة، تبني أكورد، تحسب التركيبة، تختبرها، وتشتري خامتك بأمان — خطوة بخطوة وعلى أدوات الموقع نفسها.',
  leadEn:
    'A complete, hands-on perfumery curriculum: read a material sheet, classify a scent, build an accord, calculate a formula, test it, and source materials safely — step by step, using the site’s own tools.',
  noteAr:
    'المنهج مادة تعليمية أصلية من إعداد شام، وشهاداته داخلية بتوثّق إتمام المنهج والتقييم — مش معتمدة من جهة خارجية ولا بديل عن شهادة المورّد أو وثائق السلامة أو التراخيص اللي يفرضها السوق. الأرقام المذكورة أمثلة شائعة، والحد النهائي دايماً من بطاقة الدفعة.',
  noteEn:
    'Original educational material by Sham. Its credentials are internal records of completing the curriculum and its assessments — they are not accredited by any external body and do not replace a supplier certificate, official safety documents or the licences your market requires. Figures are typical examples; the final limit always comes from the batch sheet.',
};
