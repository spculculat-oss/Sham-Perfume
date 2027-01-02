/**
 * «معيار نجاح كل دور» — the 77 roles under Shaheen (src/utils/shaheenOrg.ts) are measured, not just listed.
 * 45 roles have their own report (src/data/live/*.json); the remaining 32 are on-demand roles or workflows whose
 * result is read from another file / run log. This registry gives every one of them a plain-Arabic measure, a
 * pass condition and a concrete source of evidence, so no role is left with «بدون بيانات» and no invented score.
 *
 * Pure (browser-safe): the pre-meeting check (scripts/shaheen-council/precheck.ts), SHAHEEN_ORG.md
 * (scripts/shaheen-council/org-doc.ts) and the admin ops map all read it.
 */
import { BOTS, type Bot, type BotId } from './shaheenOrg';

export interface BotCriterion {
  /** What we look at, in plain Arabic. */
  measureAr: string;
  /** What counts as success — checkable, never a vague aspiration. */
  passAr: string;
  /** Where the real evidence lives. */
  sourceAr: string;
  /** A track in shaheen-school.json (`tracks[track]`), when a specialist is measured by school coverage. */
  track?: string;
  /** An AI tool in ai-supervisor.json (`tools[tool]`), when the role is measured by that tool's score. */
  tool?: string;
}

const specialist = (track: string, nameAr: string): BotCriterion => ({
  measureAr: `تغطية مسار «${nameAr}» في مدرسة شاهين وتقييم مجلس المتخصصين`,
  passAr: 'تغطية 80% على الأقل من أسئلة المسار، والردود من المراجع الموثقة بس من غير تخمين',
  sourceAr: `shaheen-school.json → tracks.${track} و ai-supervisor.json → specialists_agent`,
  track,
  tool: 'specialists_agent',
});

/** Explicit criteria for the 31 roles that have no report of their own. */
export const BOT_CRITERIA: Partial<Record<BotId, BotCriterion>> = {
  librarian: {
    measureAr: 'فهرسة الكتب الأكاديمية وربط كل مرجع بمسار المدرسة وطبقته',
    passAr: 'كل سجل مفهرس مكتوب عليه الطبعة ومسار المدرسة، ومفيش ادعاء بتوفر نص كتاب محمي',
    sourceAr: 'src/library/catalog.ts و src/library/reviewHandoff.ts و shaheen-school.json → tracks.academic',
    track: 'academic',
  },
  platform_owner: {
    measureAr: 'التزام وكيل ملك المنصة بقرارات الدولة وتقييمه',
    passAr: 'كل تعديل له وافقت عليه دولة المنصة الأول، وتقييمه 8/10 على الأقل',
    sourceAr: 'platform-state.json و ai-supervisor.json → platform_owner_agent',
    tool: 'platform_owner_agent',
  },
  legal: {
    measureAr: 'القرارات القانونية السارية وعدم تجاوز الروبوتات لها',
    passAr: 'كل قرار مسجّل ومطبّق، ومفيش روبوت بيتجاوزه إلا بأمر صاحب الموقع (S-11)',
    sourceAr: 'قرارات المدير القانوني في src/utils/shaheenOrg.ts ونتائج الفحص الشامل',
  },
  contracts: {
    measureAr: 'رد خدمة التعاقدات على طلبات المستورد قبل إدخال متجر جديد',
    passAr: 'الخدمة تردّ، وكل متجر بيستورد منه مسجّل إنه وقّع',
    sourceAr: 'store-review.json → import.contracts',
  },
  store_advisor: {
    measureAr: 'دقة ترشيحات مستشار التسوق من المنتجات المتوفرة فعلاً',
    passAr: 'تقييم 8/10 على الأقل، ومفيش ترشيح لمنتج نافد أو غير موجود',
    sourceAr: 'ai-supervisor.json → store_advisor و shaheen-inventory.json',
    tool: 'store_advisor',
  },
  researcher: {
    measureAr: 'التزام الباحث بالمصادر المفتوحة وحدود البحث',
    passAr: 'كل خلاصة مكتوب عليها مصدرها، ومفيش زحف شامل ولا حفظ لأسئلة الزوار ولا أخبار أو أسعار',
    sourceAr: 'src/utils/webResearch.ts و src/utils/researchSpider.ts',
  },
  chat: {
    measureAr: 'تقييم أدوات الشات الخمسة وجودة مصادر الرد',
    passAr: 'متوسط تقييم الأدوات الخمسة 8/10 على الأقل، ومفيش رد من غير مصدر',
    sourceAr: 'ai-supervisor.json → shaheen_chat, sham_assistant, media, shaheen_workspace, calculator_tutor',
  },
  library: {
    measureAr: 'جاهزية الرد من المكتبة بدون ذكاء اصطناعي وقت توقّف المحركات',
    passAr: 'الرد من موسوعة الخامات ودروس المدرسة بس ومكتوب عليه مصدره، ومايخمنش في الأخبار والأسعار',
    sourceAr: 'src/utils/shaheenLibrary.ts و shaheen-school.json → reliance.score',
  },
  visitor_voice: {
    measureAr: 'نظافة اقتراحات الزوار وتصنيفها محلياً',
    passAr: 'الاقتراحات بتتنقّح من الأسرار وتتصنف على جهاز الخادم، ومفيش نص بيتبعت لمحرك ذكاء ولا تغيير تلقائي للأسعار',
    sourceAr: 'ai-supervisor.json → visitor_suggestions',
    tool: 'visitor_suggestions',
  },
  specialists_board: {
    measureAr: 'توجيه السؤال للمتخصص الصحيح والرد بمصدر',
    passAr: 'تقييم 8/10 على الأقل، وكل رد مكتوب عليه مصدره، ومفيش تخمين ولا اسم مزوّد للزائر',
    sourceAr: 'ai-supervisor.json → specialists_agent',
    tool: 'specialists_agent',
  },
  design_expert: {
    measureAr: 'جودة خطة التصميم متعددة التخصصات',
    passAr: 'تقييم 8/10 على الأقل، ومفيش تنفيذ ملفات نهائية تلقائي من غير مراجعة',
    sourceAr: 'ai-supervisor.json → design_agent و manus-audit.json',
    tool: 'design_agent',
  },
  workspace_dev: {
    measureAr: 'جاهزية واجهة «مساحة شاهين» وعرض المعلومات الحية',
    passAr: 'سجل المحادثات واللوحة الجانبية بيعرضوا من كلام الرد الحقيقي بس، والواجهة متوافقة مع الموبايل',
    sourceAr: 'واجهة مساحة شاهين في الموقع الحي و manus-audit.json',
  },
  chat_agent: {
    measureAr: 'تنفيذ مهام الاجتماع والدورية بعد موافقة صاحب الموقع',
    passAr: 'كل مهمة اتنفذت عدّت lint والاختبارات والبناء قبل الدمج، ومفيش دمج من غير موافقة',
    sourceAr: 'shaheen-council.json → tasks و shaheen-patrol.json → open',
  },
  admin_agent: {
    measureAr: 'مساعدة الإدارة داخل حدود صلاحية المالك',
    passAr: 'تقييم 8/10 على الأقل، ومفيش أمر يتنفّذ خارج صلاحيات صاحب الموقع',
    sourceAr: 'ai-supervisor.json → admin_agent',
    tool: 'admin_agent',
  },

  // ── The ten specialists: each is measured on its own track in Shaheen's school ──
  specialist_scents: specialist('perfume', 'العطور وموادها'),
  specialist_tech: specialist('prog_langs', 'لغات البرمجة والتقنية'),
  specialist_security: specialist('security', 'الأمن وحماية الخصوصية'),
  specialist_science: specialist('chemistry', 'الكيمياء والعلوم'),
  specialist_business: specialist('commerce', 'التجارة والإدارة'),
  specialist_society: specialist('social', 'المجتمع والعلوم الاجتماعية'),
  specialist_health: specialist('medicine', 'الصحة والطب'),
  specialist_engineering: specialist('engineering', 'الهندسة'),
  specialist_learning: specialist('education', 'التعليم والتدريب'),
  specialist_culture: specialist('literature', 'الأدب والثقافة'),

  // ── Workflows whose result is read from the owner's switches, another report, or the run log ──
  owner_desk: {
    measureAr: 'تنفيذ أوامر صاحب الموقع وتسجيلها في سجل لا يُمسح',
    passAr: 'كل أمر من حساب المالك بيتنفّذ ويتسجّل، وفرامل الطوارئ بتوقف كل روبوت قبل أي تشغيل تالي',
    sourceAr: 'src/data/owner/controls.json و state-orders.json وسجل تشغيل owner-control.yml',
  },
  product_pages: {
    measureAr: 'سلامة صفحات المنتجات المنشورة',
    passAr: 'كل صفحة منتج بتفتح وبيطابق بيانات منتجات المتجر من غير أخطاء',
    sourceAr: 'سجل تشغيل product-pages-check.yml و store-review.json',
  },
  journeys: {
    measureAr: 'نجاح الرحلات الحرجة في المتصفح ومطابقة اللقطات البصرية للأساسيات',
    passAr: 'الرحلات الثلاث بتعدّي في متصفح حقيقي، وفرق اللقطات عن الأساسيات أقل من 1.5%',
    sourceAr: 'سجل تشغيل journeys-visual.yml وأثر اللقطات المرفق به',
  },
  inspect: {
    measureAr: 'فحص إجابات شاهين عند الطلب',
    passAr: 'كل طلب فحص بيرجع حكم واضح (سليمة / فيها مشكلة)، ومفيش سؤال يفضل بلا تقييم',
    sourceAr: 'سجل تشغيل shaheen-inspect.yml',
  },
  doctor: {
    measureAr: 'الكشف الدوري على المنتجات والصور والمتجر كل 10 دقايق',
    passAr: 'كل دورة فحص بتسجّل نتيجتها، وأي عطل بيتبلّغ للدورية للإصلاح',
    sourceAr: 'سجل تشغيل shaheen-doctor.yml و shaheen-patrol.json',
  },
  live_check: {
    measureAr: 'فحص الموقع المنشور يومياً',
    passAr: 'فحص واحد على الأقل كل يوم للموقع الحي بنتيجة نجاح أو بلاغ عطل',
    sourceAr: 'سجل تشغيل live-smoke.yml',
  },
  studio_zip: {
    measureAr: 'استقبال ملفات الاستوديو وإحالتها للمراجعة',
    passAr: 'كل ملف بيوصل بيتسجّل ويتبعت للمراجعة، ومفيش ملف يضيع بلا أثر',
    sourceAr: 'سجل تشغيل aistudio-zip.yml و aistudio-intake.json',
  },
  deploy: {
    measureAr: 'نشر الموقع بعد الفحوص',
    passAr: 'النشر ما بيحصلش غير بعد ما lint والاختبارات والبناء يعدّوا كلهم',
    sourceAr: 'سجل تشغيل pages.yml',
  },
};

/** The criterion of any of the 76 roles: explicit for the 31 gaps, report-based for the other 45. */
export function criterionOf(bot: Bot): BotCriterion {
  const explicit = BOT_CRITERIA[bot.id];
  if (explicit) return explicit;
  const cadence = bot.everyHours
    ? `تقرير حديث عمره أقل من ${bot.everyHours * 2} ساعة وآخر تشغيل ناجح`
    : 'تقرير صالح عند آخر تشغيل، من غير تأخير أو عطل مسجّل';
  return {
    measureAr: `تقرير ${bot.report} وآخر تشغيل للروبوت`,
    passAr: cadence,
    sourceAr: `src/data/live/${bot.report}`,
  };
}

/** Guard for the structure tests: every registered role has a measurable criterion. */
export const rolesWithoutCriterion = () => BOTS.filter((b) => !b.report && !BOT_CRITERIA[b.id]).map((b) => b.id);
