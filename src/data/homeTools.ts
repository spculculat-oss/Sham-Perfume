/**
 * «كل أداة في سطر» — the one list behind the home page, the perfume path and «المزيد».
 *
 * Every row says who the tool is for and what it does, in one line, with no marketing and no accuracy claims.
 * `tab` is a real tab of src/App.tsx (tests/homeStart.test.ts checks every one), so a link here can never open a
 * blank page. A tool appears once: the home page groups them, it does not repeat them.
 */
export interface ToolLine {
  tab: string;
  name: { ar: string; en: string };
  /** Who it is for + what it calculates or helps with. */
  line: { ar: string; en: string };
}

export interface ToolGroup {
  id: 'formulate' | 'safety' | 'learn' | 'produce' | 'shop';
  title: { ar: string; en: string };
  tools: ToolLine[];
}

const T = (tab: string, nameAr: string, nameEn: string, lineAr: string, lineEn: string): ToolLine =>
  ({ tab, name: { ar: nameAr, en: nameEn }, line: { ar: lineAr, en: lineEn } });

export const CONCENTRATION_TOOL = T('concentration', 'حاسبة التركيب والتركيز', 'Concentration calculator',
  'لمن يركّب عطرًا: تحسب كمية الزيت والكحول والمثبّت والماء حسب حجم الزجاجة ونسبة التركيز.',
  'For anyone mixing a perfume: oil, alcohol, fixative and water amounts for your bottle size and strength.');
export const PYRAMID_TOOL = T('pyramid', 'الهرم العطري', 'Fragrance pyramid',
  'لمن يختار الروائح: يوزّع نوتات القمة والقلب والقاعدة ويحسب نسبة كل نوتة.',
  'For choosing notes: spreads top, heart and base notes and works out each note’s share.');
export const ALCOHOL_TOOL = T('alcohol', 'تخفيف الكحول', 'Alcohol dilution',
  'لمن معه كحول بتركيز عالٍ: تحسب كمية الماء المقطّر للوصول للتركيز المطلوب.',
  'If your alcohol is too strong: how much distilled water brings it to the strength you want.');
export const MOLECULE_TOOL = T('molecule_studio', 'استوديو تحليل التركيبة', 'Formula breakdown studio',
  'للمتقدّمين: يراجع نسب المكوّنات ويجهّز خطة التحضير بالجرام.',
  'For advanced users: reviews ingredient percentages and prepares a weighing plan in grams.');
export const PERFUME_DESIGNERS_TOOL = T('perfume_designers', 'دفتر مصمّم العطور', 'Perfume designer notebook',
  'لمن يجرّب أكثر من فكرة: يكتب المسودات ويحاكي توازنها قبل المزج الفعلي.',
  'For trying several ideas: keep drafts and simulate their balance before mixing.');
export const DESIGNER_TOOL = T('designer', 'مستشار تصميم العطر', 'Scent design advisor',
  'لمن لا يعرف من أين يبدأ: أسئلة عن الذوق والموسم تقترح هيكلًا عطريًا للتجربة.',
  'If you don’t know where to start: a few questions about taste and season suggest a structure to try.');
export const COSMETICS_TOOL = T('cosmetics', 'معمل مستحضرات التجميل', 'Cosmetics workbench',
  'لمن يحضّر كريمًا أو سيرومًا أو زيتًا: يقترح تركيبة تدريبية حسب نوع البشرة والكمية بالجرام.',
  'For making a cream, serum or oil: a practice formula by skin type and batch size in grams.');
export const COSMETIC_DESIGNERS_TOOL = T('cosmetic_designers', 'دفتر مصمّم التجميل', 'Cosmetics designer notebook',
  'لمن يكتب تركيبته بنفسه: يراجع النسب والحافظة ودرجة الحموضة وينبّه للمشاكل المحتملة.',
  'If you write your own formula: checks percentages, preservative and pH, and flags possible problems.');
export const RAW_MATERIALS_TOOL = T('raw_materials', 'موسوعة الخامات', 'Raw materials library',
  'لمن يختار خامة: رائحتها واستخدامها والحدود الاسترشادية المسجّلة لها.',
  'For choosing a material: its smell, its use and the reference limits recorded for it.');
export const GUIDE_TOOL = T('guide', 'دليل التعتيق والمثبّتات', 'Aging & fixatives guide',
  'لمن أنهى المزج: خطوات التعتيق والترشيح واختيار المثبّت المناسب.',
  'After mixing: aging and filtering steps, and how to choose a fixative.');
export const INTELLIGENCE_TOOL = T('formula_intelligence', 'مراجعة التركيبة', 'Formula review',
  'قبل الإنتاج: تكشف مجموع النسب الخاطئ والمذيبات الناقصة وتقارن بدائل التكلفة.',
  'Before production: finds wrong totals and missing solvents, and compares cost alternatives.');
export const ATLAS_TOOL = T('perfume_atlas', 'أطلس الخامات', 'Materials atlas',
  'لمحبّ المعرفة: خريطة لأماكن زراعة وحصاد الخامات العطرية.',
  'For the curious: a map of where perfume materials are grown and harvested.');
export const ACADEMY_TOOL = T('academy', 'مدرسة شام للعطور', 'Sham perfume school',
  'للمبتدئ: دروس مرتّبة من التعرّف على الخامة حتى التسعير.',
  'For beginners: ordered lessons, from meeting a material to pricing.');
export const WORLD_TOOL = T('world_perfumes', 'دراسات العطور العالمية والكتب', 'World perfume studies & books',
  'للدراسة: نماذج تعليمية مستوحاة من عطور معروفة (ليست تركيباتها الأصلية) ومكتبة كتب.',
  'For study: teaching models inspired by known perfumes (not their original formulas) and a book library.');
export const SHAHEEN_TOOL = T('master_ai', 'اسأل شاهين', 'Ask Shaheen',
  'لمن عنده سؤال: مساعد آلي يشرح ويقترح؛ راجع إجاباته قبل التنفيذ.',
  'If you have a question: an automated assistant that explains and suggests; check its answers first.');
export const COSTING_TOOL = T('costing', 'حاسبة التكلفة والسعر', 'Cost & price calculator',
  'لمن سيبيع: تجمع تكلفة الزيت والكحول والعبوة وتحسب سعر البيع والربح.',
  'For sellers: adds up oil, alcohol and packaging, then works out price and profit.');
export const MACERATION_TOOL = T('maceration_simulator', 'جدول التعتيق', 'Aging planner',
  'لمن ينتظر نضج العطر: يحسب تواريخ التعتيق والترشيح والتعبئة.',
  'While the perfume matures: dates for aging, filtering and bottling.');
export const STUDIO_TOOL = T('studio', 'مشاريعي', 'My projects',
  'لمن يعمل على أكثر من عطر: يجمع التركيبة والتكلفة والنسخ في مشروع واحد على جهازك.',
  'For more than one perfume: keeps formula, cost and versions in one project on your device.');
export const LIBRARY_TOOL = T('library', 'دفتر الوصفات', 'Saved formulas',
  'لمن حفظ تركيبة: يفتحها ويطبع بطاقة التصنيع أو يصدّرها.',
  'If you saved a formula: open it, print its production card or export it.');
export const STORE_TOOL = T('store', 'متجر شام', 'Sham store',
  'لمن يريد عطرًا جاهزًا: المنتجات والأسعار والطلب.',
  'If you want a ready perfume: products, prices and ordering.');
export const COMMUNITY_TOOL = T('community', 'مجتمع شام', 'Sham community',
  'لمن يريد رأي غيره: نقاشات وصفحات أعضاء وتجّار.',
  'If you want other people’s view: discussions, members and merchants.');

export const HOME_TOOL_GROUPS: ToolGroup[] = [
  { id: 'formulate', title: { ar: 'التركيب والحساب', en: 'Formulate & calculate' },
    tools: [CONCENTRATION_TOOL, PYRAMID_TOOL, ALCOHOL_TOOL, COSMETICS_TOOL, MOLECULE_TOOL] },
  { id: 'safety', title: { ar: 'الخامات والسلامة', en: 'Materials & safety' },
    tools: [RAW_MATERIALS_TOOL, INTELLIGENCE_TOOL, GUIDE_TOOL] },
  { id: 'learn', title: { ar: 'التعلّم', en: 'Learn' },
    tools: [ACADEMY_TOOL, WORLD_TOOL, SHAHEEN_TOOL] },
  { id: 'produce', title: { ar: 'التكلفة والإنتاج', en: 'Cost & production' },
    tools: [COSTING_TOOL, MACERATION_TOOL, STUDIO_TOOL, LIBRARY_TOOL] },
  { id: 'shop', title: { ar: 'المتجر', en: 'Store' },
    tools: [STORE_TOOL, COMMUNITY_TOOL] },
];

/** The direct links printed on the two path cards of the home page. */
export const PERFUME_PATH_LINKS = [CONCENTRATION_TOOL, PYRAMID_TOOL, RAW_MATERIALS_TOOL, COSTING_TOOL];
export const COSMETIC_PATH_LINKS = [COSMETICS_TOOL, COSMETIC_DESIGNERS_TOOL];

/** The perfume page, in working order. */
export const PERFUME_PATH_STEPS: Array<{ title: { ar: string; en: string }; tools: ToolLine[] }> = [
  { title: { ar: 'اختر الفكرة والروائح', en: 'Choose the idea and the notes' }, tools: [DESIGNER_TOOL, PYRAMID_TOOL, RAW_MATERIALS_TOOL, WORLD_TOOL] },
  { title: { ar: 'احسب التركيبة', en: 'Calculate the formula' }, tools: [CONCENTRATION_TOOL, ALCOHOL_TOOL, MOLECULE_TOOL] },
  { title: { ar: 'راجع قبل التنفيذ', en: 'Review before mixing' }, tools: [INTELLIGENCE_TOOL, PERFUME_DESIGNERS_TOOL, GUIDE_TOOL] },
  { title: { ar: 'التكلفة والإنتاج', en: 'Cost and production' }, tools: [COSTING_TOOL, MACERATION_TOOL, STUDIO_TOOL, LIBRARY_TOOL] },
];

/** «المزيد»: useful, but not what a first visitor came for. Moved off the home page, never removed. */
export const MORE_TOOLS: ToolLine[] = [
  T('islamic_library', 'مكتبة شام الإسلامية', 'Sham Islamic library', 'للقارئ: المصحف وكتب التفسير والحديث والفقه.', 'For readers: the Quran, tafsir, hadith and fiqh books.'),
  T('developer_level', 'مستودعات المطوّرين', 'Developer repositories', 'للمبرمجين: قائمة مشاريع مفتوحة المصدر وأدوات برمجة.', 'For programmers: a list of open-source projects and coding tools.'),
  T('workspace', 'مساحة شاهين', 'Shaheen workspace', 'للمهام العامة: محادثة وملفات وصور خارج موضوع العطور.', 'For general tasks: chat, files and images beyond perfumery.'),
  T('perfume_news', 'أخبار العطور', 'Perfume news', 'للمتابع: أخبار مجمّعة من مواقع خارجية مع اسم المصدر.', 'To keep up: news gathered from other sites, with the source named.'),
  ATLAS_TOOL,
  T('perfumer_analytics', 'تحليلات وصفاتي', 'My formula analytics', 'لمن حفظ وصفات كثيرة: ملخّص للعائلات والتراكيز المستخدمة.', 'If you saved many formulas: a summary of the families and strengths you use.'),
  T('perfumer_game', 'لعبة المزج', 'Blending game', 'للتسلية والتدريب: اختبار سريع على النوتات والعائلات.', 'For fun and practice: a quick test on notes and families.'),
  T('studio_3d', 'الزجاجة ثلاثية الأبعاد', '3D bottle studio', 'لمن يصمّم الشكل: معاينة الزجاجة ومستوى السائل.', 'For the look: preview the bottle and the fill level.'),
  T('studio_voice', 'استوديو الصوت', 'Voice studio', 'لمن يفضّل الكلام: تسجيل الملاحظات صوتيًا وتحويلها إلى نص.', 'If you prefer talking: record notes and turn them into text.'),
];
