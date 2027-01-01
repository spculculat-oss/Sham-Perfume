import React from 'react';
import { ArrowUpRight, FlaskConical, Layers, ShieldCheck, Sparkles } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { pickArEn } from '../لغات/localize';

interface SectionMeta {
  code: string;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  links: Array<{ tab: string; ar: string; en: string }>;
}

const SECTION_META: Record<string, SectionMeta> = {
  studio: {
    code: '01',
    badgeAr: 'استوديو المشاريع · SHAM 2.0',
    badgeEn: 'PROJECT STUDIO · SHAM 2.0',
    titleAr: 'معمل إدارة المشاريع والنسخ العطرية',
    titleEn: 'Fragrance Project & Version Control Studio',
    descAr: 'مساحة موحّدة تربط التركيبة والهرم العطري والمواد الخام والتخفيف والتكلفة وخطة التعتيق مع مقارنة النسخ محليًا على جهازك.',
    descEn: 'Unified workbench linking formula ratios, olfactory pyramid, raw materials, dilution, costing, and version diffs locally on your device.',
    links: [
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'formula_intelligence', ar: 'ذكاء التركيبات', en: 'Formula Intelligence' },
      { tab: 'pyramid', ar: 'الهرم العطري', en: 'Olfactory Pyramid' },
      { tab: 'costing', ar: 'التكاليف والتسعير', en: 'Batch Costing' },
    ],
  },
  formula_intelligence: {
    code: '02',
    badgeAr: 'محرك الفحص والتحسين · LP/MILP',
    badgeEn: 'AUDIT & OPTIMIZER · LP/MILP',
    titleAr: 'ذكاء التركيبات والتكلفة وبنك شام',
    titleEn: 'Formula Intelligence, Optimizer & Sham Treasury',
    descAr: 'تدقيق مجاني محلي للنسب والمذيبات والحدود المرجعية، مع تحسين رياضي لتكلفة الخامات وتسوية متعددة العملات عبر WorldFirst.',
    descEn: 'Free local ratio, solvent, and reference-limit audit, paired with mathematical supplier cost optimization and WorldFirst settlement.',
    links: [
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'raw_materials', ar: 'موسوعة الخامات', en: 'Raw Materials' },
      { tab: 'costing', ar: 'حاسبة التكاليف', en: 'Cost Calculator' },
      { tab: 'studio', ar: 'استوديو المشاريع', en: 'Project Studio' },
    ],
  },
  pyramid: {
    code: '03',
    badgeAr: 'هندسة التطاير · 3 طبقات',
    badgeEn: 'VOLATILITY ARCHITECTURE · 3 TIERS',
    titleAr: 'مختبر الهرم العطري ومحاكي الرش الحي',
    titleEn: 'Olfactory Pyramid & Live Post-Spray Simulator',
    descAr: 'موازنة نوتات القمة والقلب والقاعدة زمنيًا ومعمليًا مع محاكاة انتشار الجزيئات على البشرة خلال 24 ساعة.',
    descEn: 'Balance top, heart, and base volatility curves with a live 24-hour molecular skin-evaporation timeline.',
    links: [
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'raw_materials', ar: 'إضافة خامات للهرم', en: 'Add Raw Materials' },
      { tab: 'maceration_simulator', ar: 'محاكي التعتيق', en: 'Maceration Simulator' },
      { tab: 'molecule_studio', ar: 'مختبر الجزيئات', en: 'Molecule Studio' },
    ],
  },
  alcohol: {
    code: '04',
    badgeAr: 'معادلة التخفيف · C₁V₁',
    badgeEn: 'DILUTION EQUATION · C₁V₁',
    titleAr: 'حاسبة تخفيف الكحول الطبي والمذيبات',
    titleEn: 'Pharmaceutical Alcohol & Solvent Dilution Lab',
    descAr: 'احسب كمية الماء المقطر اللازمة لتخفيف الإيثانول قبل المزج. النتيجة لا تشمل انكماش الحجم.',
    descEn: 'Work out the distilled water needed to dilute ethanol before mixing. Volume contraction is not included.',
    links: [
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'maceration_simulator', ar: 'محاكي التعتيق', en: 'Maceration Simulator' },
      { tab: 'guide', ar: 'دليل المثبتات والتعتيق', en: 'Fixatives Guide' },
    ],
  },
  costing: {
    code: '05',
    badgeAr: 'اقتصاديات الزجاجة · تسعير الدفعات',
    badgeEn: 'UNIT ECONOMICS · BATCH PRICING',
    titleAr: 'حاسبة التكاليف الصناعية وهوامش الربح',
    titleEn: 'Industrial Bottle Costing & Margin Workbench',
    descAr: 'تفصيل صافي تكلفة الزيت والكحول والزجاجة والبخاخ والتغليف وحساب هامش ربح التجزئة والجملة بعملة معملك.',
    descEn: 'Granular unit breakdown across oil, ethanol, flacon, atomizer, and packaging with retail and wholesale margin modeling.',
    links: [
      { tab: 'formula_intelligence', ar: 'تحسين تكلفة الموردين', en: 'Supplier Optimizer' },
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'studio', ar: 'حفظ في مشروع', en: 'Save in Project' },
    ],
  },
  maceration_simulator: {
    code: '06',
    badgeAr: 'التقويم الزمني للنضج · 15–18°C',
    badgeEn: 'MATURATION TIMELINE · 15–18°C',
    titleAr: 'محاكي التعتيق الزمني وجدولة الدفعات',
    titleEn: 'Timed Maceration & Batch Conditioning Planner',
    descAr: 'تخطيط استرشادي لمدة التعتيق البارد والترشيح ونوع الوعاء مع متابعة مراحل تجانس الزيت والإيثانول يومًا بيوم.',
    descEn: 'Structured cold-maceration calendar tracking vessel choice, filtration milestones, and batch readiness.',
    links: [
      { tab: 'guide', ar: 'بروتوكول التعتيق والمثبتات', en: 'Aging & Fixatives Guide' },
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'library', ar: 'دفتر التركيبات', en: 'Formula Notebook' },
    ],
  },
  raw_materials: {
    code: '07',
    badgeAr: 'أرشيف الجزيئات · أرقام CAS',
    badgeEn: 'MOLECULAR ARCHIVE · CAS INDEX',
    titleAr: 'موسوعة المواد الخام والمذيبات العطرية',
    titleEn: 'Raw Materials, Aromachemicals & Solvents Encyclopedia',
    descAr: 'بطاقات مرجعية للمواد الطبيعية والأروماكيميكال والمثبتات مع أرقام CAS والعائلات العطرية والحدود الاسترشادية.',
    descEn: 'Reference dossiers for naturals, aromachemicals, and fixatives with CAS numbers, odor families, and reference limits.',
    links: [
      { tab: 'pyramid', ar: 'الهرم العطري', en: 'Olfactory Pyramid' },
      { tab: 'molecule_studio', ar: 'مختبر الجزيئات', en: 'Molecule Studio' },
      { tab: 'formula_intelligence', ar: 'ذكاء التركيبات', en: 'Formula Intelligence' },
    ],
  },
  world_perfumes: {
    code: '08',
    badgeAr: 'دراسات أكوردات تعليمية · مرجع استرشادي',
    badgeEn: 'ACCORD STUDIES · EDUCATIONAL REFERENCE',
    titleAr: 'مكتبة دراسات العطور والأكوردات العالمية',
    titleEn: 'World Fragrance Accord Studies & Reference Library',
    descAr: 'نماذج تعليمية مستلهمة من النوتات المعلنة لدراسة توازن العائلات العطرية ونقلها إلى حاسبة المعمل للتجربة.',
    descEn: 'Illustrative accord studies inspired by public note pyramids—load any study into the lab calculator to experiment.',
    links: [
      { tab: 'concentration', ar: 'تطبيق في حاسبة التراكيز', en: 'Open Concentration Lab' },
      { tab: 'pyramid', ar: 'فحص الهرم العطري', en: 'Inspect Pyramid' },
      { tab: 'raw_materials', ar: 'موسوعة الخامات', en: 'Raw Materials' },
    ],
  },
  molecule_studio: {
    code: '09',
    badgeAr: 'تحليل النسب والتحضير · 0.01g',
    badgeEn: 'COMPOSITION & PREP · 0.01g',
    titleAr: 'مختبر تركيب وتحليل الجزيئات العطرية',
    titleEn: 'Integrated Molecular Composition & Preparation Studio',
    descAr: 'لوحة موحّدة لمراجعة نسب التركيز والهرم الجزيئي وخطة التحضير وطباعة بطاقة التصنيع المعملية.',
    descEn: 'Integrated composition board uniting ratio diagnostics, molecular pyramid balance, and batch spec-sheet prep.',
    links: [
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'formula_intelligence', ar: 'ذكاء التركيبات', en: 'Formula Intelligence' },
      { tab: 'studio_3d', ar: 'العرض ثلاثي الأبعاد', en: '3D Spatial Studio' },
    ],
  },
  perfume_news: {
    code: '10',
    badgeAr: 'أخبار مجمّعة بمصادرها',
    badgeEn: 'SOURCED NEWS',
    titleAr: 'مرصد أخبار العطور والمعارض العالمية',
    titleEn: 'World Perfume News, Harvests & Trade Observatory',
    descAr: 'تغطية متجددة لمعارض ميلانو ودبي وباريس ومواسم حصاد غراس وتحديثات صناعة العطور العالمية.',
    descEn: 'Curated coverage across Milan, Dubai, and Paris exhibitions, Grasse botanical harvests, and global industry shifts.',
    links: [
      { tab: 'world_perfumes', ar: 'دراسات الأكوردات', en: 'Accord Studies' },
      { tab: 'raw_materials', ar: 'موسوعة الخامات', en: 'Raw Materials' },
      { tab: 'store', ar: 'متجر شام', en: 'Sham Store' },
    ],
  },
  cosmetics: {
    code: '11',
    badgeAr: 'مختبر التجميل والعناية · HLB & INCI',
    badgeEn: 'COSMETICS LAB OS · HLB & INCI',
    titleAr: 'منصة تركيب مستحضرات التجميل والعناية',
    titleEn: 'Cosmetics, Skincare & Emulsion Formulation Suite',
    descAr: 'تركيب الكريمات والسيرومات والزيوت والزبدات مع موازنة الأطوار الحرارية A/B/C والـ pH وقائمة INCI التنازلية.',
    descEn: 'Formulate creams, serums, oils, and butters with thermal phase A/B/C balancing, pH checks, and descending INCI specs.',
    links: [
      { tab: 'cosmetic_designers', ar: 'قسم مصممي التجميل', en: 'Cosmetic Designers' },
      { tab: 'concentration', ar: 'معمل العطور', en: 'Perfume Lab' },
      { tab: 'master_ai', ar: 'استشارة الخبير شاهين', en: 'Ask Master Shahin' },
    ],
  },
  perfume_designers: {
    code: '12',
    badgeAr: 'دفتر المصمم والمحاكاة · عطور',
    badgeEn: 'DESIGNER JOURNAL & SIMULATOR · PERFUME',
    titleAr: 'قسم مصممي العطور والمحاكاة الكاملة',
    titleEn: 'Perfume Designers Journal & Full Batch Simulation',
    descAr: 'دوّن مسوداتك الإبداعية واختبر ثبات وفوحان وتناغم النوتات عبر محرك المحاكاة الاسترشادي قبل المزج الفعلي.',
    descEn: 'Draft bespoke accords and run pre-compounding sillage, harmony, and stability simulations.',
    links: [
      { tab: 'studio', ar: 'استوديو المشاريع', en: 'Project Studio' },
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'cosmetic_designers', ar: 'مصممو التجميل', en: 'Cosmetic Designers' },
    ],
  },
  cosmetic_designers: {
    code: '13',
    badgeAr: 'دفتر المصمم والمحاكاة · تجميل',
    badgeEn: 'DESIGNER JOURNAL & SIMULATOR · COSMETICS',
    titleAr: 'قسم مصممي مستحضرات التجميل والعناية',
    titleEn: 'Cosmetics Designers Journal & Stability Workbench',
    descAr: 'تدوين تركيبات العناية بالبشرة والشعر ومحاكاة القوام والاستحلاب والحفظ قبل تحضير الدفعة التجريبية.',
    descEn: 'Document skincare and haircare formulations with texture, emulsion, and preservation checks.',
    links: [
      { tab: 'cosmetics', ar: 'مصنع التجميل', en: 'Cosmetics Lab' },
      { tab: 'perfume_designers', ar: 'مصممو العطور', en: 'Perfume Designers' },
      { tab: 'master_ai', ar: 'الخبير شاهين', en: 'Master Shahin' },
    ],
  },
  library: {
    code: '14',
    badgeAr: 'محفوظ على جهازك · تصدير واستيراد',
    badgeEn: 'SAVED ON YOUR DEVICE · EXPORT & PRINT',
    titleAr: 'دفتر وأرشيف التركيبات العطرية المحفوظة',
    titleEn: 'Saved Formulas Notebook & Batch Archive',
    descAr: 'إدارة جميع وصفاتك المحفوظة محليًا مع التصدير والاستيراد والنسخ الاحتياطي وطباعة بطاقات التصنيع.',
    descEn: 'Manage saved formulas on your device with JSON backup, batch codes, and one-click manufacturing spec sheets.',
    links: [
      { tab: 'studio', ar: 'استوديو المشاريع', en: 'Project Studio' },
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'perfumer_analytics', ar: 'تحليلات العطار', en: 'Perfumer Analytics' },
    ],
  },
  guide: {
    code: '15',
    badgeAr: 'المرجع العلمي · التعتيق والمثبتات',
    badgeEn: 'SCIENTIFIC PROTOCOL · AGING & FIXATIVES',
    titleAr: 'دليل التعتيق البارد وجداول المثبتات الكيميائية',
    titleEn: 'Cold Maceration Protocol & Fixatives Reference Guide',
    descAr: 'قواعد التعتيق والترشيح والتبريد واختيار المثبتات المناسبة لكل عائلة عطرية ومناخ.',
    descEn: ' structured guidelines on cold conditioning, chill-filtering, UV protection, and fixative selection.',
    links: [
      { tab: 'maceration_simulator', ar: 'محاكي التعتيق الزمني', en: 'Maceration Simulator' },
      { tab: 'raw_materials', ar: 'موسوعة الخامات', en: 'Raw Materials' },
      { tab: 'alcohol', ar: 'حاسبة تخفيف الكحول', en: 'Alcohol Dilution' },
    ],
  },
  designer: {
    code: '16',
    badgeAr: 'مستشار التصميم التفاعلي · نوتات ومناخ',
    badgeEn: 'BESPOKE SCENT ADVISOR · CLIMATE & NOTES',
    titleAr: 'مستشار تصميم البصمة العطرية الشخصية',
    titleEn: 'Interactive Bespoke Scent & Accord Advisor',
    descAr: 'بناء هيكل عطري متناسق خطوة بخطوة حسب الطابع والموسم والمناخ ثم تحويله مباشرةً إلى حاسبة المعمل.',
    descEn: 'Step-by-step scent profile builder tailored to season, occasion, and climate with direct lab handoff.',
    links: [
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'pyramid', ar: 'الهرم العطري', en: 'Olfactory Pyramid' },
      { tab: 'perfume_designers', ar: 'قسم المصممين', en: 'Designers Studio' },
    ],
  },
  studio_3d: {
    code: '17',
    badgeAr: 'محاكاة فراغية · 3D & WebGL',
    badgeEn: 'SPATIAL VISUALIZER · 3D & WEBGL',
    titleAr: 'استوديو الزجاجة والهرم ثلاثي الأبعاد',
    titleEn: '3D Flacon, Spray & Olfactory Spatial Studio',
    descAr: 'معاينة تفاعلية ثلاثية الأبعاد لشكل الزجاجة ومستوى السائل وطبقات الهرم العطري وانتشار الرذاذ.',
    descEn: 'Interactive 3D visualization of flacon geometry, fill volume, olfactory tiers, and spray dispersion.',
    links: [
      { tab: 'molecule_studio', ar: 'مختبر الجزيئات', en: 'Molecule Studio' },
      { tab: 'pyramid', ar: 'الهرم العطري', en: 'Olfactory Pyramid' },
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
    ],
  },
  perfumer_analytics: {
    code: '18',
    badgeAr: 'مؤشرات الأرشيف · إحصاءات المعمل',
    badgeEn: 'PORTFOLIO METRICS · LAB ANALYTICS',
    titleAr: 'لوحة تحليلات ومؤشرات أرشيف العطار',
    titleEn: 'Perfumer Portfolio & Formulation Analytics',
    descAr: 'قراءة تحليلية لتوزيع العائلات العطرية ومتوسط التراكيز وأيام التعتيق عبر تركيباتك المحفوظة.',
    descEn: 'Portfolio-wide breakdown of scent families, concentration averages, and maceration profiles across saved formulas.',
    links: [
      { tab: 'library', ar: 'دفتر التركيبات', en: 'Formula Notebook' },
      { tab: 'studio', ar: 'استوديو المشاريع', en: 'Project Studio' },
      { tab: 'formula_intelligence', ar: 'ذكاء التركيبات', en: 'Formula Intelligence' },
    ],
  },
  perfume_atlas: {
    code: '19',
    badgeAr: 'خريطة المصادر الطبيعية · جغرافيا الخامات',
    badgeEn: 'BOTANICAL ORIGINS · WORLD ATLAS',
    titleAr: 'أطلس منابع الخامات العطرية حول العالم',
    titleEn: 'World Perfume Botanicals & Raw Material Atlas',
    descAr: 'استكشاف أقاليم الحصاد والتقطير من ورد غراس والطائف إلى عود آسام وبرغموت كالابريا ولبان ظفار.',
    descEn: 'Explore iconic harvesting terroirs from Grasse and Taif rose to Calabrian bergamot and Omani frankincense.',
    links: [
      { tab: 'raw_materials', ar: 'موسوعة الخامات', en: 'Raw Materials' },
      { tab: 'perfume_news', ar: 'أخبار الحصاد والمعارض', en: 'Harvest News' },
      { tab: 'world_perfumes', ar: 'دراسات الأكوردات', en: 'Accord Studies' },
    ],
  },
  perfumer_game: {
    code: '20',
    badgeAr: 'تحدي الأنف العطري · تدريب تفاعلي',
    badgeEn: 'OLFACTORY TRAINING · ATELIER CHALLENGE',
    titleAr: 'تحدي وتدريب الأتيليه لصنّاع العطور',
    titleEn: 'Perfumer Atelier Olfactory Training Challenge',
    descAr: 'اختبر سرعة ودقة تمييز النوتات والعائلات العطرية وبناء التوليفات المتوازنة بأسلوب تفاعلي.',
    descEn: 'Sharpen note recognition, volatility placement, and accord balancing through interactive lab challenges.',
    links: [
      { tab: 'academy', ar: 'مدرسة شام للعطور', en: 'Perfume School' },
      { tab: 'raw_materials', ar: 'موسوعة الخامات', en: 'Raw Materials' },
      { tab: 'pyramid', ar: 'الهرم العطري', en: 'Olfactory Pyramid' },
    ],
  },
  studio_voice: {
    code: '21',
    badgeAr: 'مختبر الصوت والإملاء · 100 لغة',
    badgeEn: 'VOICE & AUDIO LAB · MULTILINGUAL',
    titleAr: 'استوديو الصوت والمحادثة وتفريغ الملاحظات',
    titleEn: 'Voice Consultation, Audio & Transcription Studio',
    descAr: 'سجّل ملاحظاتك المعملية صوتيًا أو حوّلها إلى نص واستمع إلى إرشادات المعمل بلغات المنصة.',
    descEn: 'Dictate lab observations, transcribe voice notes, and run spoken consultations.',
    links: [
      { tab: 'workspace', ar: 'مساحة شاهين الذكية', en: 'Shaheen Workspace' },
      { tab: 'master_ai', ar: 'الخبير شاهين', en: 'Master Shahin' },
      { tab: 'studio', ar: 'استوديو المشاريع', en: 'Project Studio' },
    ],
  },
  master_ai: {
    code: '22',
    badgeAr: 'مستشار المعمل الذكي · نقل مباشر للحاسبات',
    badgeEn: 'MASTER PERFUMER AI · LAB BRIDGE',
    titleAr: 'غرفة استشارة الخبير شاهين ومجلس الخبراء',
    titleEn: 'Master Perfumer Shahin & Advisory Council Suite',
    descAr: 'استشارة عطرية وتجميلية متخصصة بالأوضاع السريعة والعميقة مع استوديو خيال شاهين ونقل النتائج للحاسبات فورًا.',
    descEn: 'Specialized perfumery and cosmetics advisor with fast/deep modes, imagination studio, and direct calculator transfer.',
    links: [
      { tab: 'workspace', ar: 'مساحة شاهين الكاملة', en: 'Full Workspace' },
      { tab: 'concentration', ar: 'حاسبة التراكيز', en: 'Concentration Lab' },
      { tab: 'formula_intelligence', ar: 'ذكاء التركيبات', en: 'Formula Intelligence' },
    ],
  },
  academy: {
    code: '23',
    badgeAr: 'منهج عملي متكامل · 10 وحدات · 51 درسًا',
    badgeEn: 'HANDS-ON CURRICULUM · 10 MODULES · 51 LESSONS',
    titleAr: 'مدرسة شام لصناعة وتصميم العطور',
    titleEn: 'Sham School of Perfumery & Formulation Science',
    descAr: 'منهج تطبيقي متدرج من قراءة بطاقة المادة الخام والجزيئات إلى بناء الأكوردات والأمان والتسعير.',
    descEn: 'Structured 51-lesson curriculum spanning raw material dossiers, molecular structure, accord building, safety, and costing.',
    links: [
      { tab: 'raw_materials', ar: 'موسوعة الخامات', en: 'Raw Materials' },
      { tab: 'concentration', ar: 'طبّق في المعمل', en: 'Practice in Lab' },
      { tab: 'developer_level', ar: 'طبقة المطور الذكي', en: 'Smart Developer Hub' },
    ],
  },
  developer_level: {
    code: '24',
    badgeAr: '40 مستودعًا مفتوحًا · مسارات هندسية',
    badgeEn: '40 CURATED REPOS · ENGINEERING PATHS',
    titleAr: 'المستوى التالي: بوابة المطور الذكي وأدوات AI',
    titleEn: 'Next Level: Smart Developer & AI Engineering Hub',
    descAr: 'دليل منظم يضم 40 مستودعًا مرجعيًا على GitHub في مسارات التعلم وبناء الوكلاء وأدوات التطوير الحديثة.',
    descEn: 'Curated directory of 40 open-source GitHub repositories across engineering roadmaps, AI agents, and developer tooling.',
    links: [
      { tab: 'workspace', ar: 'مساحة شاهين الذكية', en: 'Shaheen Workspace' },
      { tab: 'formula_intelligence', ar: 'محرك التحسين الرياضي', en: 'LP/MILP Optimizer' },
      { tab: 'academy', ar: 'مدرسة شام', en: 'Sham School' },
    ],
  },
  store: {
    code: '25',
    badgeAr: 'متجر دار شام · أسعار واضحة بعملتك',
    badgeEn: 'SHAM BOUTIQUE · LOCALIZED PRICING',
    titleAr: 'متجر شام للعطور المختارة والمجموعات الأصلية',
    titleEn: 'Sham Fragrance Boutique & Curated Catalog',
    descAr: 'تصفح مئات العطور المصنفة بالعائلات العطرية والنوتات والمواسم مع عرض الأسعار بعملة دولتك وطلب مباشر.',
    descEn: 'Browse hundreds of curated fragrances indexed by scent family, notes, and season with local currency pricing.',
    links: [
      { tab: 'world_perfumes', ar: 'دراسات الأكوردات', en: 'Accord Studies' },
      { tab: 'concentration', ar: 'صمّم عطرك بنفسك', en: 'Design Your Own' },
      { tab: 'community/stores', ar: 'سوق التجار', en: 'Merchants Market' },
    ],
  },
  productDetail: {
    code: '26',
    badgeAr: 'بطاقة المنتج · النوتات والسعر',
    badgeEn: 'PRODUCT CARD · NOTES & PRICE',
    titleAr: 'تفاصيل العطر والهرم العطري والطلب',
    titleEn: 'Fragrance Dossier, Note Pyramid & Order Desk',
    descAr: 'مراجعة النوتات العطرية الكاملة والتركيز والحجم والسعر المحلي مع إمكانية الإضافة للسلة أو سؤال الخبير شاهين.',
    descEn: 'Inspect top, heart, and base notes, concentration, bottle size, and localized pricing.',
    links: [
      { tab: 'store', ar: 'كل عطور المتجر', en: 'Back to Store' },
      { tab: 'concentration', ar: 'حاسبة المعمل', en: 'Lab Calculator' },
      { tab: 'master_ai', ar: 'اسأل شاهين عن العطر', en: 'Ask Shahin' },
    ],
  },
  community: {
    code: '27',
    badgeAr: 'مجتمع العطارين والتجار',
    badgeEn: 'PERFUMERS & MERCHANTS',
    titleAr: 'مجتمع شام لصنّاع العطور والخبراء والتجار',
    titleEn: 'Sham Community Network, Discussions & Market',
    descAr: 'شارك تجاربك وتركيباتك ونقاشات الخامات ويوميات المعمل وتواصل مع العطارين والمتاجر المعتمدة.',
    descEn: 'Share formulas, raw material discussions, lab stories, and connect with perfumers and verified stores.',
    links: [
      { tab: 'studio', ar: 'استوديو المشاريع', en: 'Project Studio' },
      { tab: 'store', ar: 'متجر شام', en: 'Sham Store' },
      { tab: 'academy', ar: 'مدرسة شام', en: 'Sham School' },
    ],
  },
  islamic_library: {
    code: '28',
    badgeAr: 'قاعة القراءة والتراث · المصحف وأمهات الكتب',
    badgeEn: 'HERITAGE READING HALL · QURAN & CLASSICS',
    titleAr: 'مكتبة شام الإسلامية وقاعة القراءة الهادئة',
    titleEn: 'Sham Islamic Heritage Library & Reading Hall',
    descAr: 'تصفح المصحف الشريف وكتب التفسير والحديث والفقه والسيرة في قاعة قراءة مريحة ومفهرسة.',
    descEn: 'Read the Noble Quran alongside indexed classical works of tafsir, hadith, fiqh, and seerah.',
    links: [
      { tab: 'home', ar: 'البوابة الرئيسية', en: 'Main Hub' },
      { tab: 'academy', ar: 'مدرسة شام', en: 'Sham School' },
    ],
  },
};

export interface SectionStageHeaderProps {
  activeTab: string;
  currentLang: SupportedLanguage;
  bottleVolumeMl: number;
  concentrationPercent: number;
  currencyCode: string;
  savedCount: number;
  activeProjectName?: string;
  onNavigate: (tab: string) => void;
  /**
   * Roadmap P0.2 header unification: slimmer stage (tighter padding, smaller title, description
   * clamped to two lines with the full text in the tooltip) for pages that already carry the full
   * breadcrumbs card — same badges, title and links, just less vertical delay before the content.
   * Defaults to the full stage so standalone renders and SEO checks are unchanged.
   */
  compact?: boolean;
}

const NO_OWN_H1 = new Set(['library', 'alcohol', 'costing', 'maceration_simulator', 'perfume_atlas', 'perfumer_game', 'studio_voice', 'studio_3d', 'world_perfumes', 'pyramid', 'raw_materials', 'guide', 'master_ai', 'community']);

export const SectionStageHeader: React.FC<SectionStageHeaderProps> = ({
  activeTab,
  currentLang,
  bottleVolumeMl,
  concentrationPercent,
  currencyCode,
  savedCount,
  activeProjectName,
  onNavigate,
  compact = false,
}) => {
  // One <h1> per page: these tabs have none of their own below this header.
  const Title = NO_OWN_H1.has(activeTab) ? 'h1' : 'h2';
  const key = activeTab.startsWith('community/') ? 'community' : activeTab;
  const meta = SECTION_META[key];
  if (!meta) return null;

  const t = (ar: string, en: string) => pickArEn(currentLang, ar, en);

  return (
    <section
      data-testid="section-stage-header"
      data-compact={compact || undefined}
      className={`relative overflow-hidden rounded-2xl border border-[#2a211b] bg-gradient-to-br from-[#16110d] via-[#110d0a] to-[#0c0907] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.85)] print:hidden ${compact ? 'mb-3 p-3 sm:p-4' : 'mb-6 p-4 sm:p-6'}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -end-20 h-56 w-56 rounded-full bg-[#ff5a1f]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -start-20 h-56 w-56 rounded-full bg-amber-500/10 blur-3xl"
      />

      <div className={`relative flex flex-col lg:flex-row lg:items-center lg:justify-between ${compact ? 'gap-3' : 'gap-4'}`}>
        <div className={`max-w-3xl ${compact ? 'space-y-1.5' : 'space-y-2'}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ff5a1f]/40 bg-[#ff5a1f]/12 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#ff8a5c]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff5a1f] sham-signal-dot" />
              {meta.code} · {t(meta.badgeAr, meta.badgeEn)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#2e241d] bg-[#1a1410] px-2.5 py-0.5 font-mono text-[11px] text-[#c9bba8]">
              <FlaskConical className="h-3 w-3 text-amber-400" />
              {bottleVolumeMl}ml · {concentrationPercent}%
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#2e241d] bg-[#1a1410] px-2.5 py-0.5 font-mono text-[11px] text-[#c9bba8]">
              <Layers className="h-3 w-3 text-emerald-400" />
              {currencyCode} · {savedCount} {t('وصفة', 'saved')}
            </span>
            {activeProjectName && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                {activeProjectName}
              </span>
            )}
          </div>

          <Title className={`font-black tracking-tight text-[#f4ece2] ${compact ? 'text-base sm:text-lg' : 'text-lg sm:text-2xl'}`}>
            {t(meta.titleAr, meta.titleEn)}
          </Title>
          <p
            className={`text-xs leading-relaxed text-[#bcae9c] ${compact ? 'line-clamp-2 sm:text-[13px]' : 'sm:text-sm'}`}
            title={compact ? t(meta.descAr, meta.descEn) : undefined}
          >
            {t(meta.descAr, meta.descEn)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:max-w-md lg:justify-end">
          {meta.links.map((item, idx) => (
            <button
              key={item.tab}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className={
                idx === 0
                  ? 'sham-bone-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer'
                  : 'inline-flex items-center gap-1.5 rounded-full border border-[#332820] bg-[#1a140f] hover:border-amber-500/50 hover:text-amber-300 px-3 py-1.5 text-xs font-bold text-[#e7ddd1] transition cursor-pointer'
              }
            >
              {idx === 0 && <Sparkles className="h-3.5 w-3.5 text-[#ff5a1f]" />}
              <span>{t(item.ar, item.en)}</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-75" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
