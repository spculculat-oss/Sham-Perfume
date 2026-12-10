/**
 * «مدرسة شام للعطور» — أنواع المنهج التعليمي والتدريبي.
 *
 * المنهج مكتوب من أول وجديد لمنصة شام: بيشرح كيف تُقرأ بطاقة مادة عطرية، وكيف تُصنَّف
 * الروائح وتُوصَف، وكيف تُختار الخامة وتُختبر وتُشترى بأمان — وكل درس فيه تدريب عملي
 * على أداة من أدوات الموقع نفسها. مفيش هنا نقل حرفي من أي مرجع، ولا أسماء تجارية،
 * ولا ادعاء باعتماد علمي: هو منهج تعلّم عملي، والمرجع النهائي في الأمان والحدود هو
 * شهادة المورّد ووثائق الجهات الرسمية.
 */

/** زر يفتح أداة داخل الموقع أثناء التدريب. */
export interface AcademyToolLink {
  /** تبويب الموقع اللي بيُفتح (activeTab). */
  tab: string;
  /** اسم الأداة زي ما بيظهر للزائر. */
  label: string;
  /** ليه التدريب محتاج الأداة دي بالتحديد. */
  why: string;
}

/** تدريب عملي في آخر الدرس. */
export interface AcademyDrill {
  title: string;
  /** المطلوب من المتدرّب في سطرين. */
  brief: string;
  steps: string[];
  tool?: AcademyToolLink;
  /** مخرَج ملموس يثبت إن التدريب اتعمل. */
  output: string;
}

/** سؤال فحص ذاتي بنظام الاختيار من متعدد. */
export interface AcademyQuiz {
  q: string;
  options: string[];
  /** فهرس الإجابة الصحيحة داخل options. */
  answer: number;
  why: string;
}

/** مصطلح في نهاية الدرس. */
export interface AcademyTerm {
  term: string;
  def: string;
}

export interface AcademyLesson {
  id: string;
  title: string;
  /** المدة المتوقعة بالدقائق. */
  minutes: number;
  goal: string;
  body: string[];
  bullets?: string[];
  terms?: AcademyTerm[];
  drill?: AcademyDrill;
  quiz: AcademyQuiz[];
}

export interface AcademyModule {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  /** الناتج المتوقع بعد إنهاء الوحدة. */
  outcome: string;
  lessons: AcademyLesson[];
}

/** عائلة عطرية رئيسية في تصنيف المدرسة. */
export interface ScentFamily {
  id: string;
  nameAr: string;
  nameEn: string;
  emoji: string;
  /** وصف العائلة في جملة. */
  summary: string;
  /** الواصفات الفرعية اللي بتقع تحت العائلة. */
  descriptors: string[];
  /** أمثلة خامات من موسوعة الموقع. */
  materials: string[];
  /** أكتر خطأ شائع في تصنيف الخامة هنا. */
  caution: string;
}

/** واصف عطري واحد (كلمة وصف بتُستخدم في البطاقة والدفتر). */
export interface ScentDescriptor {
  name: string;
  familyId: string;
  meaning: string;
  example: string;
}

/** حقل من حقول بطاقة المادة، وليه موجود وإزاي يتقري. */
export interface DossierField {
  key: string;
  nameAr: string;
  nameEn: string;
  why: string;
  howToRead: string;
  /** الغلطة اللي بتتكرر في الحقل ده. */
  trap: string;
}

/** بطاقة مادة نموذجية للتدريب. */
export interface SampleCard {
  id: string;
  nameAr: string;
  nameEn: string;
  kind: string;
  rows: { label: string; value: string }[];
  /** القراءة الصحيحة للبطاقة في ٣ أسطر. */
  reading: string;
  exercise: string;
}

/** بند في مشروع التخرج. */
export interface ProjectStep {
  id: string;
  title: string;
  detail: string;
  toolTab?: string;
  toolLabel?: string;
}
