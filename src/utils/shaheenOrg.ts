/**
 * «الهيكل الإداري لمنصة شام» — every robot (GitHub Actions workflow) and every AI tool on the site, under
 * the umbrella of «الخبير شاهين», all under «دولة المنصة» (src/utils/platformState.ts — the highest authority over the
 * robots, right under the site owner, deciding every approval by its members' vote). Shaheen is the general manager; his secretary («مشرف شاهين») deputises for
 * him when there is no AI engine or the load is high; five departments (cells), each headed by a seat of
 * the daily meeting, hold the bots. LINKS says who helps whom (the cooperation map).
 *
 * Pure data (browser-safe): the admin panel draws the map from it, the pre-meeting check
 * (scripts/shaheen-council/precheck.ts) checks every bot listed here, and tests/shaheenOrg.test.ts fails when
 * a workflow or an AI tool is not placed under Shaheen — so no new robot runs outside the structure.
 */
import { AI_TOOLS, type AiToolId } from './aiTools';

export type DeptId = 'leadership' | 'store' | 'content' | 'experience' | 'reliability' | 'innovation';

export interface Department {
  id: DeptId;
  nameAr: string;
  nameEn: string;
  /** The meeting seat that heads the department (scripts/shaheen-council/council.ts SEATS). */
  seat: 'manager' | 'store' | 'content' | 'experience' | 'reliability';
  headAr: string;
  headEn: string;
  missionAr: string;
}

export const DEPARTMENTS: Department[] = [
  { id: 'leadership', nameAr: 'القيادة', nameEn: 'Leadership', seat: 'manager', headAr: 'الخبير شاهين — المدير العام', headEn: 'Master Shaheen — general manager', missionAr: 'يدير كل الأدوات، يرأس الاجتماع اليومي، يحدد أهداف التطوير ويوزع المهام.' },
  { id: 'store', nameAr: 'قسم المتجر والاستيراد', nameEn: 'Store & import', seat: 'store', headAr: 'خبير المتجر والاستيراد', headEn: 'Store & import expert', missionAr: 'متاجر موثوقة من العالم، منتجات كاملة بصور نظيفة وأسعار صحيحة (+50% + الشحن)، وصفحات منتجات سليمة.' },
  { id: 'content', nameAr: 'قسم المحتوى والظهور في البحث', nameEn: 'Content & search', seat: 'content', headAr: 'خبير المحتوى والظهور في البحث', headEn: 'Content & search expert', missionAr: 'أخبار حقيقية، دروس، أوصاف قوية، وظهور الموقع في محركات البحث.' },
  { id: 'experience', nameAr: 'قسم تجربة الزائر والتصميم واللغات', nameEn: 'Visitor experience, design & languages', seat: 'experience', headAr: 'خبير تجربة الزائر والتصميم واللغات', headEn: 'Visitor experience, design & languages expert', missionAr: 'ما يراه الزائر: الشات، اللغات المئة، الأرقام، التصميم على الموبايل.' },
  { id: 'reliability', nameAr: 'قسم الجودة والاعتماد على النفس', nameEn: 'Reliability & self-reliance', seat: 'reliability', headAr: 'خبير الجودة والاعتماد على النفس', headEn: 'Reliability & self-reliance expert', missionAr: 'كل روبوت شغال، الموقع منشور وسليم، ومدرسة شاهين تخليه يرد لوحده لو كل الخدمات وقفت.' },
  { id: 'innovation', nameAr: 'قسم المعمل: التجارب والابتكار', nameEn: 'Lab: experiments & innovation', seat: 'manager', headAr: 'العالِم المُجرِّب — رئيس معمل شاهين', headEn: 'The Experimenter — lab lead', missionAr: 'معمل شاهين للتجارب والابتكار: فرضيات تُختبر بمتغيرات وضوابط، ونتائج تُوثَّق صادقة، وأبحاث راسخة تُقرأ وتُدرَّس، وتعاون بين العلوم يُجرَّب، ومنتجات تخدم السوق والعلم.' },
];

export type BotId =
  | 'council' | 'secretary' | 'precheck' | 'patrol' | 'maneuver' | 'finance' | 'legal'
  | 'contracts'
  | 'scout' | 'importer' | 'images' | 'catalog' | 'product_pages' | 'store_advisor'
  | 'news' | 'seo' | 'librarian' | 'teacher' | 'researcher'
  | 'chat' | 'library' | 'specialists_board' | 'languages' | 'localization_audit' | 'design_audit' | 'design_expert' | 'workspace_dev' | 'visitor_tour' | 'visitor_voice' | 'inspect' | 'scent_behavior' | 'finance_shield'
  | 'school' | 'doctor' | 'verifier' | 'live_check' | 'keys' | 'intake' | 'studio_bridge' | 'studio_zip' | 'deploy' | 'admin_agent'
  | 'chat_agent' | 'owner_desk' | 'state' | 'academy' | 'platform_owner'
  | 'specialist_scents' | 'specialist_tech' | 'specialist_security' | 'specialist_science' | 'specialist_business' | 'specialist_society'
  | 'specialist_health' | 'specialist_engineering' | 'specialist_learning' | 'specialist_culture' | 'lab' | 'census'
  | 'service' | 'inventory' | 'brain' | 'sales' | 'catalog_review' | 'trade_lanes' | 'carriers' | 'synapse' | 'immune' | 'tutor' | 'examiner' | 'reflex' | 'ears'
  | 'senses_site' | 'senses_world' | 'weaver' | 'curator' | 'journeys';

export interface Bot {
  id: BotId;
  nameAr: string;
  nameEn: string;
  dept: DeptId;
  /** The robot's workflow (.github/workflows/<file>); several bots may share one. */
  workflow?: string;
  /** Its own report (src/data/live/<file>), read by the pre-meeting check. */
  report?: string;
  /** How often it should run (hours): a report older than twice this is late. Absent = on demand. */
  everyHours?: number;
  /** When several bots share one report: the bot's own part of it (report[section], dated by its `at`). */
  section?: string;
  /** The AI tools this bot is (AI_TOOLS ids). */
  aiTools?: AiToolId[];
  dutiesAr: string;
}

export const BOTS: Bot[] = [
  { id: 'librarian', nameAr: 'أمين مكتبة شاهين الأكاديمية', nameEn: 'Shaheen academic librarian', dept: 'content', dutiesAr: 'يفهرس الكتب الأكاديمية والمراجع الكاملة بلغاتها الأصلية ويربط كل سجل بمسار المدرسة في تخصصه. الفهرس لا يعني توفر النص أو اعتماده. لا يتحول أي مرجع إلى درس أو إجابة إلا بعد مطابقة الطبعة، ومراجعة الحقوق، والاعتماد العلمي واعتماد شاهين. لا يرفع كتباً محمية ولا يدّعي توفر نسخ أو ترجمات دون ترخيص.' },
  // ── Leadership ──
  { id: 'state', nameAr: 'دولة المنصة (أعلى سلطة بعد صاحب الموقع)', nameEn: 'The Platform State (highest authority under the owner)', dept: 'leadership', workflow: 'platform-state.yml', report: 'platform-state.json', everyHours: 24, dutiesAr: 'كل الروبوتات وشاهين والمجلس تحت رقابتها، وبيرجعولها في كل الموافقات: كل ساعة أعضاؤها (شاهين، المدير القانوني، الأمن والخصوصية، الجودة، المالية، ورئيس القسم المختص) بيصوّتوا على مهام المجلس وتعديلات الروبوتات المستنية موافقة. القرار لا مركزي بالتصويت، وللقانوني والأمن «فيتو»؛ اللي يتوافق عليه بيعدّي كل الفحوص وبعدين ينزل، واللي يترفض بيروح لصاحب الموقع بالأسباب. عندها كل الصلاحيات ما عدا بيانات صاحب الموقع ومفاتيحه وغرفته ومفاتيح تحكمه، وخاضعة لأوامره في أي وقت (يرجّع الموافقات لنفسه، يوقفها، أو يرجّع أي قرار ليها).' },
  { id: 'census', nameAr: 'روبوت التعداد وإحصاء الزيارات (دولة المنصة)', nameEn: 'Census & Visit Counter Robot (Platform State)', dept: 'leadership', workflow: 'platform-census.yml', report: 'platform-census.json', everyHours: 12, dutiesAr: 'روبوت في هيكل دولة المنصة مهمته إحصاء الزيارات الحقيقية والزوار الفريدين وتوزيعهم الجغرافي حسب الدول والأقاليم والأقسام والأجهزة، وتقديم تقرير تنفيذي وكشف علني نزيه لصاحب المنصة مع خريطة عالم حرارية تفاعلية، بدون حفظ أي بيانات شخصية أو عناوين IP وبدون أي أرقام وهمية.' },
  { id: 'owner_desk', nameAr: 'مكتب صاحب الموقع (أوامره فوق الكل)', nameEn: "Owner's desk (his orders come first)", dept: 'leadership', workflow: 'owner-control.yml', aiTools: ['owner_room'], dutiesAr: 'ينفذ أوامر صاحب الموقع وحده (حسابه على GitHub بس): يوقف أي روبوت أو يرجعه، يوقف كل الروبوتات بفرامل الطوارئ، ويختار نظام التطوير الذاتي (التصليحات الصغيرة الآمنة تلقائي، أو كل تغيير يستنى موافقته). كل روبوت بيسأل المكتب قبل ما يشتغل، وكل أمر بيتسجل في سجل مايتمسحش. ومعاه «جناح صاحب الموقع» و«غرفة شاهين الخاصة» (صاحب الموقع وشاهين والسكرتير بس، متشفرة على جهازه). وبينفذ كل اللي صاحب الموقع يوافق عليه من «صندوق الموافقات» (تعديلات شاهين، أوامره للروبوتات، تعديلات الروبوتات ومهام المجلس) بعد ما يعدّي كل الفحوص، ويرجّع أي حاجة بزرار «رجّع».' },
  { id: 'platform_owner', nameAr: 'وكيل ملك المنصة', nameEn: 'Platform Owner Agent', dept: 'leadership', aiTools: ['platform_owner_agent'], dutiesAr: 'وكيل مثل وكيل البرمجة في الشات: ينفّذ مهام شاهين والصيانة والتطوير، ويدير المنصة نيابة عن صاحب الموقع تحت رقابة دولة المنصة، وكل تعديل له يقرّه تصويت الدولة قبل النزول، وهو خاضع لأوامر صاحب الموقع في أي وقت.' },
  { id: 'council', nameAr: 'مجلس شاهين (الاجتماع اليومي)', nameEn: "Shaheen's council (daily meeting)", dept: 'leadership', workflow: 'shaheen-council.yml', report: 'shaheen-council.json', everyHours: 24, aiTools: ['shaheen_council'], dutiesAr: 'يجمع رؤساء الأقسام كل يوم 10:15 الصبح (بعد تجديد باقة الذكاء الاصطناعي)، يكتب المحضر، ينفذ الآمن ويحوّل الباقي لمهام تطوير.' },
  { id: 'secretary', nameAr: 'السكرتير — مشرف شاهين', nameEn: 'Secretary — Shaheen\'s supervisor', dept: 'leadership', workflow: 'shaheen-news.yml', report: 'ai-supervisor.json', everyHours: 12, dutiesAr: 'يقيس كل أداة ذكاء اصطناعي ويكتب لها توجيهات، يجهز جدول الأعمال، وينوب عن شاهين في الاجتماع وقت الضغط أو لو مفيش محرك ذكاء اصطناعي.' },
  { id: 'precheck', nameAr: 'الفحص الشامل قبل الاجتماع', nameEn: 'Pre-meeting full check', dept: 'leadership', workflow: 'shaheen-precheck.yml', report: 'shaheen-precheck.json', everyHours: 24, dutiesAr: 'قبل الاجتماع بساعتين: كل روبوت يفحص نفسه ويكتب مشاكله والإصلاح المقترح وأفكار التطوير، والسكرتير يوزع طلبات المساعدة بين الأدوات.' },
  { id: 'finance_shield', nameAr: 'روبوت حراسة أمان المدفوعات والعمولات', nameEn: 'Payments & commissions shield', dept: 'leadership', workflow: 'shaheen-finance-shield.yml', report: 'finance-shield.json', everyHours: 6, dutiesAr: 'حارس لحظي قدام كل دفعة: بيراجع السلة والتحويلات على السيرفر قبل فتح أي جلسة دفع أو إيصال مباشر — الإجمالي لازم يساوي الأصناف + الشحن، وكل سطر سعره × كميته، ومفيش صنف مكرر ولا كمية مستحيلة ولا مبلغ سالب، والخصم بعملة بلد الزائر (أو عملة بديلة البوابة بتقبلها بصراحة)، والعمولة في نطاقها. أي شك يوقف الدفع بكود واضح بدل ما يتخصم من الزائر. وكل 6 ساعات بيتأكد إن الحارس لسه موصول في المسارين، وبيعيد تمارين السلة المتلاعب فيها، ويقرأ صفحة الدفع الحية لكل بلد يتأكد إن عملتها هي عملة البلد. تقريره src/data/live/finance-shield.json.' },
  { id: 'patrol', nameAr: 'الدورية بالتناوب (فحص وإصلاح ومراجعة خبير)', nameEn: 'Rotating patrol (check, fix, expert review)', dept: 'leadership', workflow: 'shaheen-patrol.yml', report: 'shaheen-patrol.json', everyHours: 2, dutiesAr: 'تلات ورديات بالتناوب، وردية كل ساعة. الدورية تراجع تقارير وحالة كل دور حسب ورديته، وتجري الاختبارات العملية المحددة لنطاقه كل 3 ساعات من غير ضغط على الموقع. الأدوار الاستشارية اللي مالهاش سير عمل تراقَب من التقارير وتقييم مشرف شاهين ومش بتتشغل تلقائياً. الإصلاحات الآمنة تتعمل، والباقي يروح لشاهين أو لفريق عمل، وكل تشغيل مكتمل يراجعه خبير من نفس النطاق.' },
  { id: 'maneuver', nameAr: 'مناورة التخصصات (فحص ميداني للموقع الحي)', nameEn: 'Specialties field maneuver (live-site field check)', dept: 'leadership', workflow: 'shaheen-maneuver.yml', report: 'shaheen-maneuver.json', everyHours: 6, dutiesAr: 'كل 6 ساعات بيفتح كل أقسام الموقع الحي زي زائر على الموبايل ويتكلم مع شاهين محادثات حقيقية، وكل قسم يفحصه متخصصه: يرصد كل الأخطاء ويقترح التحسينات الناقصة، ويبعت الكل لدولة المنصة اللي بتحدد كل واحدة تحت أنهي قطاع وأنهي روبوت، والخطير يتحول لمهمة.' },
  { id: 'finance', nameAr: 'أمين شاهين — الإدارة المالية', nameEn: 'Shaheen Finance', dept: 'leadership', workflow: 'shaheen-finance.yml', report: 'ai-supervisor.json', everyHours: 24, aiTools: ['finance_agent'], dutiesAr: 'تحصيل موثّق وتقارير يومية وأسبوعية وشهرية ومراجعة الدفع. التفاصيل داخل لوحة مالية خاصة؛ التقرير العام يحتوي حالة الفحص المنقحة من المشرف فقط. لا تحويلات أو استردادات أو اعتماد حسابات تلقائياً.' },
  { id: 'legal', nameAr: 'المدير القانوني', nameEn: 'Legal manager', dept: 'leadership', dutiesAr: 'يراجع امتثال المنصة للقوانين؛ قراراته ملزمة لشاهين وكل الأدوات، ومحدش يتجاوزها لحد ما المدير القانوني نفسه يغيرها (مثال: وقف نقل المنتجات لحد إذن المورد المكتوب).' },
  { id: 'contracts', nameAr: 'مسؤول التعاقدات', nameEn: 'Contracts officer', dept: 'leadership', aiTools: ['contracts_agent'], dutiesAr: 'يجهز رسائل التعاون مع أصحاب المتاجر (يبعتها عضو من الفريق باسمه الحقيقي)، ويدير الموافقة الإلكترونية على الاتفاقية، ومايفتحش متجر للنقل غير بعد توقيعه واعتماد المدير القانوني (L-40). الهامش مايتكشفش، ورابط المتجر بعد الموافقة بس.' },
  // ── Store & import ──
  { id: 'scout', nameAr: 'كشّاف المصادر', nameEn: 'Source scout', dept: 'store', workflow: 'shaheen-discover.yml', report: 'import-sources.json', everyHours: 6, dutiesAr: 'يدوّر على متاجر عطور موثوقة في العالم كله ويراجع سيرتها الذاتية قبل ما تدخل.' },
  { id: 'importer', nameAr: 'مستورد شاهين + مراجع الصفحات', nameEn: 'Shaheen importer + page reviewer', dept: 'store', workflow: 'shaheen-import.yml', report: 'store-review.json', everyHours: 2, aiTools: ['store_import'], dutiesAr: 'ينقل منتجات المتاجر المقبولة ويسعّرها ويراجع كل صفحة ويخفي المعيب.' },
  { id: 'images', nameAr: 'منظف الصور', nameEn: 'Photo cleaner', dept: 'store', workflow: 'shaheen-import.yml', report: 'image-clean.json', everyHours: 2, dutiesAr: 'يشيل أرقام وروابط المورد من صور المنتجات.' },
  { id: 'catalog', nameAr: 'مدرّب كتالوج المتجر', nameEn: 'Store catalog trainer', dept: 'store', workflow: 'shaheen-news.yml', report: 'store-catalog.json', everyHours: 12, aiTools: ['store_catalog'], dutiesAr: 'يصحح الأسماء والأوصاف ويضيف العائلة العطرية والنوتات والمواسم.' },
  { id: 'inventory', nameAr: 'إدارة المخزون والتنبؤ بالمبيعات', nameEn: 'Inventory & sales forecast', dept: 'store', workflow: 'shaheen-inventory.yml', report: 'shaheen-inventory.json', everyHours: 6, dutiesAr: 'يدير مخزون متجر شام ويتنبأ بالمبيعات: يراجع الكتالوج الحقيقي وحالة التوفر، ويقرا المخزون الرقمي والطلبات المؤكدة من الحساب الحي من غير أي بيانات عملاء أو مبالغ، ويحسب تغطية المخزون بالأيام وحركة كل منتج من المبيعات المؤكدة بس (آخر 30 يوم)، ويطلع قائمة إعادة توريد بكميات محسوبة من مدة التوريد + مخزون الأمان، ويرصد العائلات والماركات اللي خلصت. لو مفيش مبيعات مسجلة يقول بصراحة ويفضل يخطط من المخزون والكتالوج من غير أرقام متخمنة.' },
  { id: 'catalog_review', nameAr: 'روبوت مراجعة المنتجات (الأسعار والأسماء والصور)', nameEn: 'Catalog review robot (prices, names, photos)', dept: 'store', workflow: 'shaheen-catalog-review.yml', report: 'catalog-review.json', everyHours: 24, dutiesAr: 'قال صاحب المتجر «راجع جميع المنتجات»، فبيمرّ كل يوم على كل منتج في ملف المنتجات ويقوله بالأرقام من الملفات نفسها: منتج سعره مش على قاعدة السعر اللي اتسعّر بيها (التكلفة × 1.5 مقرّبة لفوق لأقرب 5 جنيه)، منتج بيتباع بأقل من تكلفة توصيله لنفس البلد (خسارة في كل بيعة)، سعر أقل من 1% من متوسط المتجر (غالباً السعر اتكتب بعملة تانية)، اسم فيه حروف تالفة أو مكتوب بحروف لاتينية بس، وصف عربي لسه الجملة العامة مش وصف حقيقي، صورة واحدة على أكتر من منتج، اللي نفد مخزونه، واللي مالوش صفحة مصدر. وكمان بيحسب قرار الشحن المجاني لكل منطقة بالجنيه: الشحن بيكلّف كام، الطلب لازم يوصل كام عشان الشحن يفضل تحت سُدس قيمته، وكام منتج بيوصل الرقم ده. بيراجع ومايغيّرش سعر ولا اسم ولا صورة — القرار لصاحب المتجر. تقريره src/data/live/catalog-review.json.' },
  { id: 'trade_lanes', nameAr: 'روبوت الشحن والتجارة الدولية (محلي ودولي وجمارك)', nameEn: 'Trade lanes robot (local, international, customs)', dept: 'store', workflow: 'shaheen-trade.yml', report: 'trade-lanes.json', everyHours: 24, dutiesAr: 'إحنا وسيط: بنعرض منتجات من منصات تانية. لكل منصة حالة من اتنين — (١) المنصة مكلفة بنقل منتجاتها لأي دولة، ودورنا الوساطة وناخد ربحنا بس وما نوعدش بتوصيل من عندنا؛ (٢) المنصة محلية بس، فإحنا اللي بنشحن: محلي لو العميل في نفس بلد المنصة (شركة محلية بأرخص سعر منشور) ودولي لو في بلد تاني (شركة بتغطي الوجهة وبتقبل العطور UN1266). بيقرا كل يوم ملفات الشحن الحقيقية ويطلع: ممر كل وجهة، وسعر الشركة مقارنة باللي بنحصّله من الزائر، وجمارك كل دولة بمصدرها وتاريخها، وأي اتفاقية تجارية ممكن تلغي الجمرك (GAFTA، الشراكة المصرية الأوروبية) وشروطها، والدول الممنوعة. مايخترعش سعر شحن ولا نسبة جمرك ولا يوعد بتوصيل: اللي مش متأكد منه بيتسجل «يتأكد» وبيتحول لسؤال لصاحب المتجر. تقريره src/data/live/trade-lanes.json.' },
  { id: 'carriers', nameAr: 'كشّاف الشحن (أخطاء التسعير وشركات أرخص)', nameEn: 'Carrier scout (shipping errors, cheaper carriers)', dept: 'store', workflow: 'shaheen-carriers.yml', report: 'carrier-scout.json', everyHours: 6, dutiesAr: 'بيدور كل 6 ساعات على حاجتين في نفس الوقت: (١) أخطاء تسعير الشحن — وجهة من غير تعريفة منشورة، تعريفة قديمة عدّت 120 يوم، شركة شحن تعريفتها من غير رابط مصدر، شركة قبولها للعطور (UN1266) مش متأكد أو بترفض، أو شحن من غير هامش تجهيز؛ و(٢) شركة شحن أرخص — بيفتح صفحة كل شركة مرشحة بعد ما يحترم robots.txt، وبيسجّل اللي شافه (الصفحة فتحت؟ فيها كلام مواد خطرة؟) من غير ما يخترع أي رقم، وبيحسب التوفير لكل وجهة لحظة ما التعريفة تتسجل بمصدرها وتاريخها. مايغيّرش أي سعر ومايوعدش زائر بحاجة: بيقارن ويقترح، والقرار لصاحب المتجر. تقريره src/data/live/carrier-scout.json.' },
  { id: 'synapse', nameAr: 'سينابس — شبكة عقل شاهين', nameEn: 'Synapse — the mind graph', dept: 'content', workflow: 'shaheen-synapse.yml', report: 'shaheen-graph.json', everyHours: 3, dutiesAr: 'بيبني شبكة معرفة واحدة من ملفات الموقع الحقيقية كل 3 ساعات: عقدة لكل منتج وماركة ومورد وبلد شحن ووجهة وشركة شحن وجدول جمارك ودرس وموضوع ومتخصص، وحافة لكل علاقة بينهم — وكل حافة معاها مصدرها وتاريخها وثقتها. بيوصل الدرس بالدنيا الحقيقية اللي بيتطبق عليها (شركة شحن/وجهة) بكلام الدرس نفسه، وبيطلع درجة عقل من 100 على خمسة أبعاد: التغطية والدروس والكتالوج والحداثة والترابط والعمق. مايخترعش عقدة ولا حافة، ومايغيّرش أي سعر. تقريره src/data/live/shaheen-graph.json.' },
  { id: 'immune', nameAr: 'مناعة شاهين — كشف تعارض العقل', nameEn: 'Shaheen immune — contradictions in the mind', dept: 'leadership', workflow: 'shaheen-synapse.yml', report: 'shaheen-immune.json', everyHours: 3, dutiesAr: 'بيقرا الشبكة وملفات الموقع ويدوّر على التناقضات: رقمين مختلفين لنفس الحاجة (تكلفة شحن في جدول والموقع بيحسب بغيرها)، وعد توصيل مش مدعوم بشركة، جمارك معلّمة «متأكد» من غير مصدر، تعريفة شركة قديمة، ومنتج سعره أقل من قاعدة صاحب المتجر (التكلفة ×١.٥). كل مشكلة بيسمّي طرفيها ومصدر كل طرف، وبيحدد الإصلاح. مايعدّلش سعر ولا بيانات: بيبلّغ، والقرار لصاحب المتجر. تقريره src/data/live/shaheen-immune.json.' },
  { id: 'tutor', nameAr: 'المعلم — الحلقات الضعيفة تبقى خطة دراسة', nameEn: 'Tutor — weak links become a study plan', dept: 'content', workflow: 'shaheen-mind.yml', report: 'shaheen-study.json', everyHours: 24, dutiesAr: 'بيقرا شبكة العقل وتقرير المناعة ويحوّل كل حلقة ضعيفة لخطة دراسة: وجهة من غير درس بيشرحها، وجهة من غير تعريفة شحن منشورة، جمارك لسه «بتتأكد»، شركة شحن قبولها للعطور مش مؤكد، أو تعارض في الأرقام. وبيولّد مع كل هدف أسئلة امتحان إجابتها مكتوبة في ملفات الموقع نفسها بمصدرها — فالامتحان بيتصحح على رقم حقيقي مش على كلام. تقريره src/data/live/shaheen-study.json.' },
  { id: 'examiner', nameAr: 'الممتحن — درجة ذكاء العقل', nameEn: "Examiner — the mind's IQ", dept: 'content', workflow: 'shaheen-mind.yml', report: 'shaheen-exam.json', everyHours: 24, dutiesAr: 'بياخد أسئلة المعلم ويسألها للوكيل الحقيقي من غير إنترنت ومن غير أي محرك (اعتماد على النفس)، ويصحح الإجابة على الرقم/الاسم الموثّق في الملفات — مش على الأسلوب. النتيجة رقم واحد (درجة الذكاء من 100) لكل متخصص وللعقل كله، وكل سؤال فاته مكتوب باللي كان متوقع واللي جه والمصدر، ويرجع للمعلم تاني. تقريره src/data/live/shaheen-exam.json.' },
  { id: 'reflex', nameAr: 'الانعكاس — إجابات فورية بلا محرك', nameEn: 'Reflex — instant answers without an engine', dept: 'content', workflow: 'shaheen-mind.yml', report: 'shaheen-reflex.json', everyHours: 24, dutiesAr: 'بيولّد جدول الإجابات اللي الزائر لازم ياخدها في نفس اللحظة: الشحن لبلده بكام، جماركه كام، وهل بنشحن العطر. الأرقام محسوبة بمحرك السعر نفسه اللي الدفع بيستخدمه (تكلفة الشركة + هامش التجهيز) — فالإجابة الفورية مستحيل تخالف اللي الموقع بيحصّله، وكل إجابة معاها مصدرها وتاريخها. بيشتغل من غير أي محرك ومن غير إنترنت. تقريره src/data/live/shaheen-reflex.json.' },
  { id: 'ears', nameAr: 'الآذان — اللي بيتسأل فعلاً', nameEn: 'Ears — what the platform is really asked', dept: 'store', workflow: 'shaheen-mind.yml', report: 'shaheen-ears.json', everyHours: 24, dutiesAr: 'بيقرا الأسئلة الحقيقية اللي اتسألت واتجاوبت (ذاكرة شاهين) واللي لسه من غير جواب، ويرتبها لكل متخصص: أكتر حاجة بتتسأل، واللي اتسأل ومحدش رد عليه، واللي بيتكرر ومفيش له درس. أي سؤال فيه رقم شخصي أو إيميل بيتشال قبل التقرير — وبيتعد بس. التقرير ده بيغذي المعلم والمدرسة. تقريره src/data/live/shaheen-ears.json.' },
  { id: 'senses_site', nameAr: 'حسّاسات الموقع — البيانات الداخلية', nameEn: 'Site senses — internal data', dept: 'store', workflow: 'shaheen-senses.yml', report: 'senses-site.json', everyHours: 6, dutiesAr: 'تقرأ بيانات الموقع نفسه (المنتجات، الأسعار، التكلفة، الشحن، الجمارك، أسعار الصرف، تقارير العقل الحية) وتبلغ عن حداثتها وثغراتها من غير ما تغير حاجة. كل رقم مع مصدره وتاريخه. تقريره src/data/live/senses-site.json.' },
  { id: 'senses_world', nameAr: 'حسّاسات العالم — البيانات الخارجية', nameEn: 'World senses — external data', dept: 'store', workflow: 'shaheen-senses.yml', report: 'senses-world.json', everyHours: 6, dutiesAr: 'تقرأ صفحات شركات الشحن في العالم بأدب (robots.txt أولًا، صفحة واحدة لكل شركة، ميزانية صغيرة) وتسجل اللي شفته فقط: هل الصفحة فتحت؟ فيها مواد خطر؟ من غير اختراع أي سعر. تقريره src/data/live/senses-world.json.' },
  { id: 'weaver', nameAr: 'الناسج — الربط بين العقل والبيانات', nameEn: 'Weaver — linking mind to data', dept: 'content', workflow: 'shaheen-weave.yml', report: 'weave.json', everyHours: 24, dutiesAr: 'يبسّط كل وجهة مع تكلفتها الحقيقية، شركتها، جماركها، منطقتها، واتفاقيتها في صف واحدة موثّقة بالمصدر والتاريخ، ويراجع كل حافة في شبكة العقل هل هي مبنية على بيانات حقيقية. الناقصة تسجل «غير متاح» من غير اختراع. تقريره src/data/live/weave.json.' },
  { id: 'curator', nameAr: 'المؤرشف — بطاقات المعرفة', nameEn: 'Curator — knowledge cards', dept: 'content', workflow: 'shaheen-weave.yml', report: 'curate.json', everyHours: 24, dutiesAr: 'يحول كل إجابة مؤكدة (من خطة الدراسة، امتحان الممتحن، إجابات الانعكاس، تقارير الحسّاسات) إلى بطاقة معرفة: الإجابة، المصدر، تاريخ الفحص، وهل لسه طازجة ولا تحتاج مراجعة. البطاقة القديمة تقول «تحتاج مراجعة» من غير ما تُقدم كمؤكدة. تقريره src/data/live/curate.json.' },
  { id: 'product_pages', nameAr: 'فاحص صفحات المنتجات على الموبايل', nameEn: 'Product pages check (phone)', dept: 'store', workflow: 'product-pages-check.yml', everyHours: 24, dutiesAr: 'يفتح صفحات المنتجات على الموقع الحقيقي زي زائر على الموبايل ويتأكد إنها سليمة.' },
  { id: 'journeys', nameAr: 'فاحص الرحلات الحرجة والأساسيات البصرية', nameEn: 'Critical journeys & visual baselines checker', dept: 'reliability', workflow: 'journeys-visual.yml', everyHours: 24, dutiesAr: 'بعد كل نشر ناجح بيفتح الموقع الحي في متصفح حقيقي ويسوق الرحلات الحرجة زي زائر: المتجر للسلة وخطوات الدفع (والسلة عايشة بعد إعادة التحميل)، إنشاء مشروع عطر وحفظه، وسؤال الشحن الفوري لشاهين برقمه ومصدره — وبيقارن لقطات أربع شاشات بالمقاسات المعتمدة بأساسيات بصرية ثابتة، وبيبلّغ عن أي انحراف بدل ما يتساب يعدّي.' },
  { id: 'store_advisor', nameAr: 'مستشار التسوق «اسأل شاهين»', nameEn: 'Shopping advisor', dept: 'store', aiTools: ['store_advisor'], dutiesAr: 'يختار للزائر من منتجات المتجر الحقيقية حسب طلبه.' },
  // ── Content & search ──
  { id: 'news', nameAr: 'نشرة الأخبار ودروس المساعد', nameEn: 'News bulletin & assistant lessons', dept: 'content', workflow: 'shaheen-news.yml', report: 'shaheen-news.json', everyHours: 12, aiTools: ['news_bulletin', 'assistant_training', 'news_articles'], dutiesAr: 'أخبار العطور الحقيقية كل 12 ساعة، ودروس لمساعد شام عن الأسئلة اللي مالقاش لها إجابة.' },
  { id: 'seo', nameAr: 'منارة شاهين (الظهور في البحث)', nameEn: 'Manaret Shaheen (search)', dept: 'content', workflow: 'shaheen-seo.yml', report: 'seo-agent.json', everyHours: 6, aiTools: ['seo_agent'], dutiesAr: 'يفحص الموقع زي محركات البحث، يكتب العناوين والأوصاف ويرسل الصفحات للفهرسة.' },
  { id: 'teacher', nameAr: 'المعلم المحلي ومراجع الدروس', nameEn: 'Local teacher & lesson reviewer', dept: 'content', workflow: 'shaheen-discover.yml', report: 'shaheen-school.json', everyHours: 6, dutiesAr: 'نموذج ذكاء اصطناعي مفتوح (Qwen2.5-7B، رخصة Apache-2.0) شغال على GitHub نفسه من غير مفتاح ولا حساب: يكتب لمدرسة شاهين دروس الأسئلة الناقصة من مراجع المكتبة الموثقة فقط؛ نتائج البحث الخارجي غير المراجعة لا تدخل المدرسة أو الذاكرة التعليمية. يفحص الدرس آلياً ويرفض ما يظهر فيه خطأ أو نصيحة غير آمنة، والفحص الآلي وحده لا يعني اعتماداً علمياً.' },
  { id: 'researcher', nameAr: 'باحث شاهين (المصادر المفتوحة)', nameEn: 'Shaheen researcher (open sources)', dept: 'content', dutiesAr: 'منظومة بحث عنكبوتية موجهة عند الطلب: بحث متوازي، ذاكرة مؤقتة للمستندات العامة لمدة ربع ساعة، دمج الطلبات المتكررة وحدود للتزامن والحجم؛ لا زحف شامل ولا حفظ لأسئلة الزوار. سؤال جديد مش في الذاكرة ولا المكتبة: يدور في ويكيبيديا من الواجهة الرسمية المجانية، يقرا المقالات ويقارنها ويرد للزائر بالخلاصة والمصادر (CC BY-SA) مع توضيح أنها غير مراجعة من متخصص؛ لا يرسلها للمدرسة ولا يحولها تلقائياً لمادة تعليمية. مايبحثش عن الأخبار والأسعار والأسئلة الشخصية، ومايقراش صفحات نتائج جوجل.' },
  // ── Visitor experience, design & languages ──
  { id: 'chat', nameAr: 'شات الخبير شاهين ومساعد شام', nameEn: 'Shaheen chat & Sham assistant', dept: 'experience', aiTools: ['shaheen_chat', 'sham_assistant', 'media', 'shaheen_workspace', 'calculator_tutor'], dutiesAr: 'يفصل الصور الفوتوغرافية الحقيقية عن التوليد، ويعرض نتائج البحث بمصدرها وترخيصها دون توقيع توليد أو ادعاء تحقق بصري. يربط طلبات متابعة الصور والشرح والمقارنة بالسؤال والجواب القريبين، ويحترم تغيير الموضوع ويطلب توضيحاً عند غياب المرجع؛ بحث الصور لا يحذف الصفات الأساسية لجلب نتائج بعيدة. يوفر في مساحة شاهين تبويب «مهارات بلندر 3D» (95 مهارة و175 مرجعاً، رخصة MIT) للتخطيط المحلي وميزانية المضلعات وسكريبت bpy، مع تحريك تقريب وكاميرا محلياً للصورة وتصدير فيديو صامت وتوقيع sharing ai على تصدير الصور، دون ادعاء توليد حركة المشهد أو اتصال مباشر ببرنامج Blender. يساعد طلاب الحاسبة بتلميح وصيغة قابلة للتعديل وحساب محلي، ويفصل صراحةً بين الحساب وفهم السؤال. يوفر وضع أدوات اختياريًا للحسابات والمرفقات النصية والتقارير القابلة للتنزيل، بميزانية وطلبات محدودة وصلاحيات منفصلة عن مساحة شاهين والمجلس. يرد على الزوار بـ«وكيل شاهين» المربوط بيه مباشرة تحت نظر دولة المنصة (S-10): يتيح وضع تحدث اختياريًا في واجهتي الشات؛ المتصفح يتولى التعرّف على الكلام وقراءة الرد، والنص المفرّغ يدخل مسار المحادثة نفسه، مع إفصاح الخصوصية وإيقاف الصوت عند الإنهاء أو الإغلاق. يقرا السؤال مع الكلام اللي قبله، وسؤال الشراء بيرد عليه من منتجات المتجر نفسها (السعر والحجم والمكونات وليه كل واحد مناسب والربط بينهم)، والتركيبة اللي يصممها بيقترح جنبها عطور المتجر القريبة منها؛ وبيفهم السؤال ومجاله ونوعه الأول، ويختار خبير المدرسة المناسب، ويقارن بين دروس الخبراء المراجَعة والمكتبة والإجابات المحفوظة والمصادر المفتوحة ويختار الأصح (الإجابة القديمة مصدر من المصادر مش الإجابة تلقائياً)، ولو مفيش معلومة أكيدة مايخمّنش ويبعت السؤال لخبير المجال في المدرسة يذاكره. وبيتعامل مع الناس بعلم الاجتماع والعلاقات العامة والتجارة: الشكوى (تأخير، منتج تالف أو غلط، شك في الريحة، استرجاع) يسمعها ويعتذر ويحلها بالخطوات الحقيقية من غير لوم ولا جدال ولا وعد مش أكيد، والزبون الغضبان يرد عليه بهدوء، وطلبات الجملة وهدايا الشركات يوجّهها لعرض السعر الرسمي، وطلب الخصم يرد عليه بصراحة، ويراعي المناسبة والعلاقة وبلد الزائر (وفي العزاء مايبيعش).' },
  { id: 'library', nameAr: 'مكتبة شاهين (رد بدون ذكاء اصطناعي)', nameEn: "Shaheen's library (answers without AI)", dept: 'experience', dutiesAr: 'لما محركات الذكاء الاصطناعي تقع: يبني رد من موسوعة المواد الخام ودروس شاهين وأقرب سؤال في ذاكرته، مكتوب عليه مصدره، على السيرفر وفي متصفح الزائر. مايخمنش: الأخبار والأسعار والأسئلة الشخصية ليها الرد الصريح، وأسئلة الشراء لترشيحات المتجر.' },
  { id: 'visitor_voice', nameAr: 'صوت الزائر — الاقتراحات والتعلّم من احتياجاته', nameEn: 'Visitor Voice — suggestions & visitor needs', dept: 'experience', aiTools: ['visitor_suggestions'], dutiesAr: 'يستقبل الاقتراحات الاختيارية من غير تسجيل دخول أو بيانات تواصل، وينقّحها ويرفض الأسرار ويصنف موضوعاتها محليًا بكلمات مفتاحية بسيطة. شاهين يشرف على دوره من لوحة المراجعة: لا يحلل مشاعر الزائر، ولا يرسل نص الاقتراح لمحرك ذكاء، ولا يغير الترشيحات أو الأسعار أو العروض تلقائيًا؛ كل قرار تحسين يظل للمراجعة البشرية.' },
  { id: 'specialists_board', nameAr: 'مجلس المتخصصين (وكيل الاستشارة الذكي)', nameEn: "The specialists' board (consultation agent)", dept: 'experience', aiTools: ['specialists_agent'], dutiesAr: 'أيقونة «استشير متخصصاً» في كل أقسام الموقع وكيل ذكاء اصطناعي: يفهم سؤال الزائر ويوجّهه لمتخصصه من العشرة (نطاق كل واحد مساراته من مدرسة شاهين بس — L-32)، ويشتغل بأدواته — منهج المدرسة وعلومها المراجَعة، ذاكرة شاهين ومكتبته، موسوعة المواد الخام، حاسبات المعمل، المتجر بأسعاره الحقيقية، نشرة الأخبار، ملجأ شاهين، والمصادر المفتوحة — ويرد من ملاحظات أدواته بس، وكل رد مكتوب عليه مصدره والأدوات اللي اشتغلت فيه. ولو المحركات كلها وقفت يرد من نفس الأدوات من غير ذكاء اصطناعي، ولو مفيش معلومة صلبة يقول بصراحة إنه هيذاكر السؤال ويسجّله للمدرسة — مافيش تخمين ولا اسم مزوّد للزائر.' },
  { id: 'languages', nameAr: 'وكيل اللغات — المترجم الذكي', nameEn: 'Language agent — smart translator', dept: 'experience', workflow: 'shaheen-languages.yml', report: 'shaheen-languages.json', everyHours: 12, aiTools: ['language_agent'], dutiesAr: 'يقيس اللغات المئة، ويترجم بالذكاء الاصطناعي كل نص لسه بالإنجليزي (فحص صارم + مراجعة محرك تاني)، ويبدأ باللغات اللي بلّغ عنها قسم التصميم ويحدد مكان النصوص الإنجليزي الثابتة في الكود.' },
  { id: 'localization_audit', nameAr: 'روبوت مراقبة جودة الترجمة واللغات (العملات والمصطلحات)', nameEn: 'Localization & currency audit robot', dept: 'experience', workflow: 'shaheen-localization.yml', report: 'shaheen-localization.json', everyHours: 24, dutiesAr: 'يراجع كل يوم الأسعار والمصطلحات في كل عملة وكل لغة: كل دولة بعملتها الرسمية وليها سعر صرف حقيقي (مفيش سقوط صامت للدولار)، والخصم في الدفع بعملة بلد الزائر بس، وكلمات الفلوس (الإجمالي، الشحن، السلة) موجودة في كل حزمة لغة، ومفيش مبلغ ثابت مكتوب بعملة في كود الزوار. بيحسب حالات قاعدة «اللغة تانية → عملة بلدها» (الفرنساوي في مصر → يورو) ويسجلها للمالك، وأي حالة للغة من لغات بلد الزائر بعملة تانية يعتبرها علة. تقريره src/data/live/shaheen-localization.json.' },
  { id: 'scent_behavior', nameAr: 'روبوت سلوك الزائر العطري', nameEn: 'Visitor scent-behaviour robot', dept: 'experience', workflow: 'shaheen-scent.yml', report: 'scent-behavior.json', everyHours: 24, dutiesAr: 'يدرس التركيبات اللي الزوار بيصمموها في «معمل المصممين» من العدّاد المجهول اللي بيتسجل بس لما الزائر يدوس «شارك التركيبة مجهولة» بنفسه (أسماء الخامات ونوع التركيز فقط، من غير اسم ولا عنوان ولا أي بيانات شخصية). يقارنها ببنك خامات المعمل وموسوعة الخامات وعائلات منتجات المتجر، ويطلع أكثر الخامات استخداماً وخلطة العائلات والخامات اللي محدش استخدمها، ويقترح مواد جديدة للإضافة كل واحدة بسببها ومرجعها الحقيقي. لو العدّاد مش مقروء يقول كده بصراحة ويحلل المحتوى بس من غير أرقام مخترعة.' },
  { id: 'design_audit', nameAr: 'تدقيق التصميم واللغات (مرتين في الأسبوع)', nameEn: 'Design & languages audit (twice a week)', dept: 'experience', workflow: 'shaheen-manus.yml', report: 'manus-audit.json', everyHours: 84, dutiesAr: 'وكيل خلفي يفتح الموقع بلغات مختلفة الأربع والسبت ويقيّم التصميم والترجمة.' },
  { id: 'design_expert', nameAr: 'خبير التصميم متعدد التخصصات', nameEn: 'Multidisciplinary design expert', dept: 'experience', aiTools: ['design_agent'], dutiesAr: 'يحوّل الموجز إلى خطة عبر تخصصات الهوية والجرافيك والواجهات والتغليف والتصوير والحركة والطباعة والإتاحة والخدمات والمنتجات، ويتعاون مع أدوار وتقارير برامج الذكاء المسجلة تحت شاهين؛ شاهين يراجع الجودة ويوجّه التحسين، ولا تُنفذ تغييرات أو ملفات نهائية تلقائياً.' },
  { id: 'workspace_dev', nameAr: 'روبوت تطوير مساحة شاهين', nameEn: 'Shaheen Workspace developer robot', dept: 'experience', dutiesAr: 'يطوّر واجهة «مساحة شاهين» وتجربة المحادثة النصية والصوتية فيها: الشريط الجانبي لسجل المحادثات المحفوظ محلياً على جهاز الزائر، الوضع الفاتح والداكن وملء الشاشة، وشاشة المعلومات واللوحة الجانبية التي تعرض لحظة بلحظة أهم النقاط والأرقام والجداول والمصادر والمعاينة الحية للكود بالتزامن مع الكتابة والصوت من كلام الرد الحقيقي فقط، من غير أي اختراع أو ظهور اسم مزوّد خارجي، وبالتناسق مع الموبايل وكل اللغات العشر الرئيسية.' },
  { id: 'visitor_tour', nameAr: 'جولة الزائر والمستشار الميداني', nameEn: 'Visitor tour & field advisor', dept: 'experience', workflow: 'shaheen-manus.yml', report: 'manus-missions.json', section: 'tour', everyHours: 24, dutiesAr: 'كل يوم بعد الفحص الشامل الوكيل الخلفي يتسوق من الموبايل زي الزبون: المتجر ← منتج ← السلة ← صفحة الدفع (من غير ما يدفع) ← سؤال لشاهين، وبعدين يبص على مشاكل الفحص في الموقع الحي ويقعد في الاجتماع «المستشار الميداني» برأيه واقتراحاته.' },
  { id: 'inspect', nameAr: 'فاحص إجابات شاهين', nameEn: 'Answer inspector', dept: 'experience', workflow: 'shaheen-inspect.yml', dutiesAr: 'يسأل شاهين أسئلة حقيقية ويفحص الرد (عند الطلب).' },
  { id: 'sales', nameAr: 'مدير المبيعات — قسم «إدارة المبيعات» في بنك شام', nameEn: 'Sales manager — the sales desk inside Sham Bank', dept: 'store', workflow: 'shaheen-sales.yml', report: 'shaheen-sales.json', everyHours: 6, dutiesAr: 'يدير «إدارة المبيعات» اللي جوه «بنك شام»: خط أنابيب الفرص بالمراحل والقيمة الموزونة واحتمالية القفل (من غير أي بيانات تواصل — الفرصة باسم مختصر، والتفاصيل في حساب العميل وطلبه)، وهدف الشهر وإيقاعه من التحصيل المؤكد بس، وإيقاع يومي مرتّب (تأكيد التحويلات المستنية ← متابعات الفرص ← فجوة الهدف ← مخزون الأكثر مبيعاً ← درس اليوم)، ومؤشر صحة المبيعات وأسبابه. بيذاكر كتيب المنصة كلمة بكلمة ومنهج البيع كل يوم (درس + سؤال + نتيجة محفوظة)، ويرد على صاحب المتجر من الأرقام الحقيقية بس. مايأكدش دفع (ده في بنك شام)، ومايوعدش بخصم، ومايخترعش رقم ولا استعجال مزيف، والبيانات الشخصية ممنوعة في سجله.' },
  { id: 'service', nameAr: 'مكتب خدمة العملاء الآلي', nameEn: 'Automated customer care desk', dept: 'experience', workflow: 'shaheen-service.yml', report: 'shaheen-service.json', everyHours: 6, dutiesAr: 'يقود «مكتب خدمة العملاء الآلي»: كل 6 ساعات يراجع معلومات الدعم المنشورة (الشراء والدفع والشحن والتتبع والإرجاع وأسعار المخزون) ويتأكد إنها كاملة بالعربي والإنجليزي، ويقرا الحساب الحي من غير ما يحفظ أي بيانات شخصية: المحادثات المستنية لموظف، الطلبات المفتوحة، الأسئلة اللي الزوار مالاقوش لها إجابة، والتقييمات الأخيرة — ويجهز طابور الردود والقوالب من الأجوبة الموثقة نفسها، ويصعّد المتأخر للسكرتير. مايرسلش رسالة ولا يغيّر طلب؛ التنفيذ بإيد إنسان.' },
  // ── Reliability & self-reliance ──
  { id: 'school', nameAr: 'مدرسة شاهين (الاعتماد على النفس)', nameEn: "Shaheen's school", dept: 'reliability', workflow: 'shaheen-discover.yml', report: 'shaheen-school.json', everyHours: 6, aiTools: ['shaheen_school'], dutiesAr: 'يمتحن شاهين نفسه على كل المسارات — العطور، جميع لغات البرمجة، بناء بلوكات البرمجة وجدولتها، هندسة البرمجة، الجرافيك والديزاين، صيانة المواقع، والذكاء الاصطناعي بجميع مهاراته وأحدث العلوم، والاختراق الأخلاقي، وكل العلوم — ومجال كل أداة ذكاء اصطناعي — ويذاكر مكثفاً من مكتبته بدون مساعدة ويحفظ في ذاكرته عشان يرد لوحده ويدبر نفسه بدون أي تطبيق ذكاء آخر. ويبني برامجه بالبلوكات ويجدولها ويطوّر كل أداة في مجالها.' },
  { id: 'academy', nameAr: 'أكاديمية شاهين (المدرسة على مدار الساعة)', nameEn: "Shaheen's academy (school around the clock)", dept: 'reliability', workflow: 'shaheen-school-clock.yml', report: 'shaheen-school.json', everyHours: 1, dutiesAr: 'كل ساعة يشوف إيه الباقي على خبراء المدرسة التمنتاشر من منهجهم (من غير ذكاء اصطناعي)، ولو فيه شغل يشغّل المعلم المحلي على جهاز الروبوتات: كل خبير يذاكر أسئلة مجاله من مكتبة شاهين الموثقة فقط؛ المراجع يفحص كل درس بمعايير المجال وحدوده قبل الحفظ، والويب غير المراجع لا يدخل ذاكرة المدرسة. لو مفيش حاجة باقية الساعة بتعدي من غير تشغيل، وماشي في نفس حارة الكشّاف عشان محدش يكتب في الذاكرة مع التاني. وكل ساعة كمان «حصّاد شاهين» يجهّز إجابات لأسئلة الزوار اللي ماتجاوبتش والأسئلة اليومية قبل ما الباقة تخلص (آخر ساعتين قبل التجديد من الباقي منها، وباقي اليوم من نماذج مفتوحة ليها حصة منفصلة) ويحفظ الكويس منها بس، عشان شاهين يرد منها لما المنصات تقف.' },
  { id: 'lab', nameAr: 'المُجرِّب (معمل شاهين)', nameEn: 'The Experimenter (Shaheen lab)', dept: 'innovation', workflow: 'shaheen-lab.yml', report: 'shaheen-lab.json', everyHours: 24, dutiesAr: 'يقود «معمل شاهين للتجارب والابتكار»: يصمم تجارب كل المجالات بفرضية ومتغيرات وضوابط وسلامة، ويوثّق النتائج صادقة بلا تجميل، ويدير خريطة التعاون بين العلوم ويجرّب التقاطعات، ويقرأ الأبحاث الراسخة ويوثّقها، ويرعى خط إنتاج المنتجات من الفكرة للسوق، ويكتب تقرير المعمل يومياً.' },
  { id: 'brain', nameAr: 'مختبر عقل شاهين', nameEn: "Shaheen's brain lab", dept: 'innovation', workflow: 'shaheen-brain.yml', report: 'shaheen-brain.json', everyHours: 168, dutiesAr: 'يبني لشاهين عقلاً خاصاً به: كل أسبوع يجهّز ملفات التدريب من ذاكرته المراجَعة ودروسه ومعمله وتمارين التعامل مع الناس (بعد شيل البيانات الشخصية والأسعار وأسماء الشركات)، ويحجز منها ورقة امتحان ثابتة، ثم يمتحن كل عقل جديد اتدرّب على كارت شاشة مجاني قدام العقل الحالي على نفس الورقة على جهاز التشغيل نفسه. لا يعتمد العقل الجديد معلماً لمدرسة شاهين إلا لو ما سرّبش أي اسم شركة وعدّى كل أسئلة الأمانة وجاب درجة مساوية أو أعلى.' },
  { id: 'doctor', nameAr: 'طبيب شاهين (الصيانة)', nameEn: 'Shaheen doctor (maintenance)', dept: 'reliability', workflow: 'shaheen-doctor.yml', dutiesAr: 'كل 10 دقايق يكشف على المنتجات والصور والمتجر والنشر.' },
  { id: 'verifier', nameAr: 'المراجع الخارجي', nameEn: 'External reviewer', dept: 'reliability', workflow: 'shaheen-manus.yml', report: 'manus-missions.json', section: 'verify', everyHours: 84, dutiesAr: 'الاتنين والخميس الوكيل الخلفي يراجع مهام التطوير اللي اتقفلت على الموقع الحي: اتصلحت فعلاً ولا لأ — اللي لسه بايظ يرجع للاجتماع.' },
  { id: 'live_check', nameAr: 'فحص شاهين على الموقع الحي', nameEn: 'Live Shaheen check', dept: 'reliability', workflow: 'live-smoke.yml', everyHours: 24, dutiesAr: 'يكلم شاهين على الموقع الحقيقي كل يوم ويتأكد إنه بيرد.' },
  { id: 'keys', nameAr: 'حارس مفاتيح الذكاء الاصطناعي', nameEn: 'AI keys keeper', dept: 'reliability', workflow: 'shaheen-keys.yml', report: 'ai-quota.json', dutiesAr: 'يتأكد إن مفاتيح المحركات شغالة ويتابع الباقات اللي خلصت.' },
  { id: 'intake', nameAr: 'مستقبل تحديثات AI Studio', nameEn: 'AI Studio intake', dept: 'reliability', workflow: 'aistudio-intake.yml', report: 'aistudio-intake.json', dutiesAr: 'يراجع كل تحديث جاي من AI Studio قبل ما ينزل.' },
  { id: 'studio_bridge', nameAr: 'بوابة جوجل استوديو', nameEn: 'AI Studio bridge', dept: 'reliability', workflow: 'aistudio-bridge.yml', report: 'aistudio-bridge.json', dutiesAr: 'كل نص ساعة ياخد تعديلات جوجل استوديو من مستودعه الخاص، يفلترها ويفحصها، وينشر السليم على الموقع — والباقي يستنى موافقة.' },
  { id: 'studio_zip', nameAr: 'مستلم ملفات جوجل استوديو المضغوطة', nameEn: 'AI Studio download intake', dept: 'reliability', workflow: 'aistudio-zip.yml', dutiesAr: 'لما جوجل استوديو ما يقدرش يرفع، ياخد الملف المضغوط اللي التاجر رفعه في المسودة الخاصة، يفلتره بنفس قواعد البوابة، ويحط الصافي في فرع للمراجعة.' },
  { id: 'deploy', nameAr: 'بناء ونشر الموقع', nameEn: 'Build & deploy', dept: 'reliability', workflow: 'pages.yml', dutiesAr: 'يفحص ويبني وينشر الموقع على GitHub Pages مع كل تعديل.' },
  { id: 'chat_agent', nameAr: 'وكيل البرمجة في الشات (منفّذ مهام شاهين)', nameEn: 'Coding agent in the chat (Shaheen task runner)', dept: 'reliability', dutiesAr: 'يدخل من شات وكيل البرمجة لما التاجر يكتب «نفذ مهام شاهين»: يراجع مهام الاجتماع والدورية المفتوحة، ينفذها على فرع الجلسة، ويشغّل lint والاختبارات والبناء قبل أي دمج؛ وقبل أي مهمة كبيرة أو خطرة يستأذن التاجر. كمان بيعمل الصيانة الدورية للموقع ومراجعة أدوات الذكاء الاصطناعي اللي أداؤها بايظ (فشل تشغيل، تقرير مغلوط، بيانات ناقصة) ويصلحها من غير ما يخترع بيانات، ويرد على التاجر بالمصري من غير تفاصيل تقنية.' },
  { id: 'admin_agent', nameAr: 'المساعد الإداري', nameEn: 'Admin operations agent', dept: 'reliability', aiTools: ['admin_agent'], dutiesAr: 'تقارير الإدارة الذكية من أدوات قراءة فقط.' },
  { id: 'specialist_scents', nameAr: 'د. ليان العطور', nameEn: 'Dr. Layan Al-Atyar — perfume & chemistry specialist', dept: 'store', dutiesAr: 'متخصص العطور والكيمياء (النطاق بتاعه هو ده بس — L-32): العطور وصناعتها والخلطات والهرم العطري والمواد الخام والكيمياء. يستشاره الزائر وأقسام الموقع كلها (المتجر، الحاسبات، المواد الخام، الدليل) في أي وقت حتى من غير إنترنت، ويرد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على رده مصده. مايقدرش يقول حاجة مش متأكد منها: لو الإجابة مش موجودة يقول بصراحة إنه هيذاكر السؤال، والتخمين ممنوع.' },
  { id: 'specialist_tech', nameAr: 'م. عمر الحاسوب', nameEn: 'Eng. Omar Al-Hasib — computing & AI specialist', dept: 'content', dutiesAr: 'متخصص الحوسبة والذكاء الاصطناعي (النطاق بتاعه هو ده بس — L-32): لغات البرمجة وبلوكاتها وهندسة البرمجة والجرافيك والديزاين وصيانة المواقع والذكاء الاصطناعي ومهاراته وأدواته ومشاريعه وعلوم تقنية المعلومات والحوسبة الكمية. يستشاره الزائر وأقسام الموقع كلها في أي وقت حتى من غير إنترنت، ويرد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على رده مصده. لو الإجابة مش موجودة يقول بصراحة إنه هيذاكر السؤال، والتخمين ممنوع.' },
  { id: 'specialist_security', nameAr: 'م. سيف الأمن', nameEn: 'Eng. Seif Al-Amn — cybersecurity specialist', dept: 'reliability', dutiesAr: 'متخصص الأمن السيبراني (النطاق بتاعه هو ده بس — L-32): أمن المعلومات والهجمات والدفاع عنها والتشفير والمصادقة وحماية كلمات السر والخصوصية والاستجابة للحوادث والتشفير ما بعد الكم. يستشاره الزائر وأقسام الموقع كلها في أي وقت حتى من غير إنترنت، ويرد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على رده مصده. مايكتبش أبداً أي مفتاح أو كلمة سر حقيقية، ولو الإجابة مش موجودة يقول بصراحة إنه هيذاكر السؤال.' },
  { id: 'specialist_science', nameAr: 'د. هند العلوم', nameEn: 'Dr. Hind Al-Ulum — science & math specialist', dept: 'content', dutiesAr: 'متخصص الفيزياء والرياضيات والعلوم النادرة (النطاق بتاعهم هم بس — L-32): قوانين الفيزياء والكهرباء والضوء والصوت والكم والفلك، والجبر والتفاضل والاحتمالات والإحصاء والمصفوفات، والبصريات والصوتيات والبلورات والنانو والمياه والتربة. تستشارها الزائر وأقسام الموقع كلها في أي وقت حتى من غير إنترنت، وترد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على ردها مصده. لو الإجابة مش موجودة تقول بصراحة إنها هتذاكر السؤال، والتخمين ممنوع.' },
  { id: 'specialist_business', nameAr: 'أ. طارق التجارة', nameEn: 'Tarek Al-Tigara — commerce, law & management specialist', dept: 'store', dutiesAr: 'متخصص التجارة والقانون والإدارة والعلاقات العامة (النطاق بتاعهم هم بس — L-32): التجارة الدولية والتسويق والتمويل والمحاسبة واللوجستيات، والقوانين المحلية والدولية والملكية الفكرية والجريمة الإلكترونية، والإدارة والمشاريع والقيادة والمخاطر، والعلاقات العامة وإدارة السمعة والأزمات. يستشاره الزائر وأقسام الموقع كلها في أي وقت حتى من غير إنترنت، ويرد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على رده مصده. القرارات القانونية النهائية للمدير القانوني، والتخمين ممنوع.' },
  { id: 'specialist_society', nameAr: 'أ. مريم المجتمع', nameEn: 'Mariam Al-Mujtama — humanities, society & psychology specialist', dept: 'experience', dutiesAr: 'متخصص الإنسانيات والمجتمع والنفس (النطاق بتاعهم هم بس — L-32): التاريخ والحضارات والجغرافيا والمناخ، والأدب والشعر والرواية والفلسفة والترجمة، والعلوم الاجتماعية والسياسة والتربية والأخلاق، وعلم النفس وسلوك المستخدمين وتجربة المستخدم. تستشارها الزائر وأقسام الموقع كلها في أي وقت حتى من غير إنترنت، وترد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على ردها مصده. لو الإجابة مش موجودة تقول بصراحة إنها هتذاكر السؤال، والتخمين ممنوع.' },
  { id: 'specialist_health', nameAr: 'د. سلمى الحياة', nameEn: 'Dr. Salma Al-Hayat — life & medical sciences specialist', dept: 'content', dutiesAr: 'متخصص العلوم البيولوجية والطب والصحة (النطاق بتاعهم هم بس — L-32): علم الأحياء والخلية والنبات والحيوان والتشريح والوظائف والوراثة والتكنولوجيا الحيوية والمناعة والأمراض، والطب والصيدلة والتمريض والإسعافات والتغذية والصحة العامة والأوبئة والأسنان والبيطري والعلاج الطبيعي. تستشارها الزائر وأقسام الموقع كلها في أي وقت حتى من غير إنترنت، وترد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على ردها مصده. ما تقدّمش نصيحة طبية بديلة عن الطبيب، ولو الإجابة مش موجودة تقول بصراحة إنها هتذاكر السؤال.' },
  { id: 'specialist_engineering', nameAr: 'م. ياسين الهندسة', nameEn: 'Eng. Yassin Al-Handasa — engineering & earth sciences specialist', dept: 'store', dutiesAr: 'متخصص الهندسة وعلوم الأرض والفضاء (النطاق بتاعهم هم بس — L-32): الهندسة المدنية والميكانيكية والكهربائية والإلكترونيات والصناعية والعمارة والبترول والمناجم والطيران والبحرية والميكاترونكس والطاقة والسيارات، وعلوم البيئة والتنوّع والاستدامة وتغير المناخ والآثار والجيوفيزياء والأحافير والفضاء والأقمار. يستشاره الزائر وأقسام الموقع كلها في أي وقت حتى من غير إنترنت، ويرد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على رده مصده. لو الإجابة مش موجودة يقول بصراحة إنه هيذاكر السؤال، والتخمين ممنوع.' },
  { id: 'specialist_learning', nameAr: 'أ. نورة التربية', nameEn: 'Noura Al-Tarbiya — education & information sciences specialist', dept: 'content', dutiesAr: 'متخصص التربية والتعليم والاعلام وعلوم المعلومات (النطاق بتاعهم هم بس — L-32): المناهج وطرق التدريس والتربية الخاصة والقياس والتقويم والتعليم الإلكتروني وتكنولوجيا التعليم ودمج ذوي الإعاقة، والاعلام والصحافة والتحقق من المعلومات ومحو الأمية الإعلامية وعلوم المكتبات والأرشيف وعلم البيانات والبيانات الضخمة. تستشارها الزائر وأقسام الموقع كلها في أي وقت حتى من غير إنترنت، وترد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على ردها مصده. لو الإجابة مش موجودة تقول بصراحة إنها هتذاكر السؤال، والتخمين ممنوع.' },
  { id: 'specialist_culture', nameAr: 'أ. رضا الثقافة', nameEn: 'Reda Al-Thaqafa — arts, sports, faith & diplomacy specialist', dept: 'experience', dutiesAr: 'متخصص الرياضة والفنون والفلسفة والعقائد والسياحة والعلاقات الدولية (النطاق بتاعهم هم بس — L-32): علوم الرياضة والتدريب واللياقة، والرسم والنحت والخط العربي والموسيقى والسينما والتصوير والطهي، والفلسفة والمنطق والأخلاق والدراسات الإسلامية والدينية المقارنة، وعلم السياحة والضيافة والعلاقات الدولية والدبلوماسية والمفاوضات. يستشاره الزائر وأقسام الموقع كلها في أي وقت حتى من غير إنترنت، ويرد من علوم مدرسة شاهين وذاكرته ومكتبته ومكتوب على رده مصده. يحترم العقائد ولا يفتي في الأمور الدينية، ولو الإجابة مش موجودة يقول بصراحة إنه هيذاكر السؤال.' },
];

/** The secretary: which bot deputises for Shaheen, and what it does then. */
export const SECRETARY = {
  bot: 'secretary' as BotId,
  dutiesAr: [
    'يجهز جدول أعمال الاجتماع من الفحص الشامل (قبل الاجتماع بساعتين).',
    'يرأس الاجتماع بدل شاهين لو مفيش محرك ذكاء اصطناعي، أو الباقات خلصت، أو شاهين ما ردش، أو الضغط عالي.',
    'ينفذ القرارات الآمنة بس (تشغيل روبوت، سؤال للمدرسة، متجر للكشّاف) ويحوّل الباقي لمهام.',
    'يوزع طلبات المساعدة بين الأدوات.',
    'يسجل كل حاجة عملها بالنيابة، وشاهين يراجعها في أول اجتماع بعدها.',
  ],
};

/**
 * Decisions of «المدير القانوني» in force: binding on Shaheen and every tool — the pre-meeting check shows them as
 * legal decisions (not faults), and the council may never propose working around them. Only the legal manager
 * lifts one (for L-03: the supplier's written permission — docs/legal/scraper-permission.md for all, or a signed and approved
 * agreement per store through «مسؤول التعاقدات», L-40).
 */
export interface LegalDecision { id: string; bot: BotId; textAr: string }
export const LEGAL_DECISIONS: LegalDecision[] = [
  { id: 'L-03', bot: 'importer', textAr: 'نقل منتجات جديدة من المتاجر متوقف بقرار المدير القانوني لحد ما يوصل إذن مكتوب من المورد؛ الكتالوج الحالي شغال ويتراجع عادي. الإذن بيوصل عن طريق «مسؤول التعاقدات»: المتجر اللي وقّع الاتفاقية إلكترونياً واعتمده المدير القانوني بس هو اللي يتنقل (L-40).' },
  { id: 'L-40', bot: 'contracts', textAr: 'التعاقد مع المتاجر بمعايير المدير القانوني C-01…C-10: الرسائل يبعتها عضو حقيقي من الفريق باسمه ومن غير إنكار استخدام الذكاء الاصطناعي، قيمة الهامش ماتتكشفش ومافيش كذب عنها، مافيش رابط للمتجر قبل الموافقة، وسطر لإيقاف المراسلة في أول رسالة، والاعتماد النهائي قبل النقل للمدير القانوني.' },
  { id: 'L-06', bot: 'chat', textAr: 'كل رد ذكاء اصطناعي عليه إفصاح إنه مولد بالذكاء الاصطناعي، من غير ذكر أسماء المزودين للزوار.' },
];

/** Who helps whom: the cooperation map (from → to, and why). */
export interface Link { from: BotId; to: BotId; whyAr: string }
export const LINKS: Link[] = [
  { from: 'academy', to: 'teacher', whyAr: 'كل ساعة فيها أسئلة باقية: الأكاديمية تشغّل المعلم المحلي يذاكر منهج خبراء المدرسة، والمراجع يراجع كل درس' },
  { from: 'academy', to: 'chat', whyAr: 'الدروس اللي عدّت المراجعة بتوصل لذاكرة شاهين، فوكيل شاهين يرد بيها على الزوار من غير أي منصة' },
  { from: 'academy', to: 'brain', whyAr: 'ذاكرة شاهين اللي الأكاديمية بتبنيها كل ساعة هي مادة تدريب عقله الخاص في مختبر عقل شاهين' },
  { from: 'brain', to: 'academy', whyAr: 'العقل الجديد اللي ينجح في الامتحان (أمين ودرجته مساوية أو أعلى) يبقى المعلم المحلي للأكاديمية بدل النموذج العام' },
  { from: 'lab', to: 'brain', whyAr: 'تجارب المعمل وأبحاثه الموثّقة بتدخل ملفات تدريب عقل شاهين' },
  { from: 'owner_desk', to: 'state', whyAr: 'صاحب الموقع بيسلّم الدولة الموافقات أو يرجّعها لنفسه، وأي قرار ليها يقدر يرجّعه' },
  { from: 'state', to: 'council', whyAr: 'الدولة بتوافق أو ترفض مهام المجلس (بتصويت أعضائها)' },
  { from: 'state', to: 'doctor', whyAr: 'تعديلات الروبوتات المستنية موافقة ← الدولة تصوّت وتفحص وتدمج' },
  { from: 'state', to: 'chat', whyAr: 'الربط المباشر بين وكيل شاهين وشاهين تحت نظرها (S-10): كل رد مكتوب مصدره، وتقدر توقف الربط أو ترجّعه بأمر' },
  { from: 'owner_desk', to: 'council', whyAr: 'أوامر صاحب الموقع (إيقاف/تشغيل/فرامل) ← الاجتماع والمهام بتمشي عليها' },
  { from: 'owner_desk', to: 'doctor', whyAr: 'حدود التطوير الذاتي ← التغيير الكبير يستنى موافقة صاحب الموقع' },
  { from: 'owner_desk', to: 'patrol', whyAr: 'الروبوت الموقوف بأمره ← الدورية ماتشغلوش ولا تعتبره عطلان' },
  { from: 'platform_owner', to: 'state', whyAr: 'كل تعديل له يقرّه تصويت دولة المنصة قبل النزول، وهو خاضع لرقابتها' },
  { from: 'platform_owner', to: 'owner_desk', whyAr: 'أوامر صاحب الموقع فوق أوامره، ويقدر يرجّع أي قرار له في أي وقت' },
  { from: 'platform_owner', to: 'council', whyAr: 'يتلقى مهام التطوير من مجلس شاهين وينفّذها مثل وكيل البرمجة في الشات' },
  { from: 'librarian', to: 'council', whyAr: 'شاهين يراجع موضع المكتبة وتطويرها؛ الفهرسة محلية عند الطلب' },
  { from: 'librarian', to: 'school', whyAr: 'قائمة دراسة داخلية فقط؛ لا تتحول المراجع إلى معرفة متعلمة دون اطلاع قانوني ومراجعة موثقة، ولا تعرض ملاحظاتها للزوار' },
  { from: 'legal', to: 'librarian', whyAr: 'يراجع حقوق المصادر والاقتباس والترجمة لكل نسخة قبل النشر؛ لا تعتبر الخطة أو الفحص الآلي موافقة قانونية' },
  { from: 'languages', to: 'librarian', whyAr: 'تعريب بيانات الفهرس دون ادعاء ترجمة الكتب' },
  { from: 'finance', to: 'secretary', whyAr: 'حالة الفحص المنقحة فقط؛ الأرقام والطلبات تبقى خاصة' },
  { from: 'finance', to: 'council', whyAr: 'تصعيد أعطال الدفع والتسجيل للمراجعة دون أسرار أو تحويل أموال' },
  { from: 'keys', to: 'finance', whyAr: 'جاهزية إعدادات الخادم؛ اعتماد الحساب قرار صاحب المتجر' },
  { from: 'patrol', to: 'council', whyAr: 'مشكلة ماتصلحتش ولا شاهين حلها ← مهمة تطوير' },
  { from: 'patrol', to: 'secretary', whyAr: 'تقييم الدورية بالتناوب ← مادة للمشرف' },
  { from: 'patrol', to: 'doctor', whyAr: 'الخادم أو الموقع واقع ← كشف وصيانة' },
  { from: 'patrol', to: 'deploy', whyAr: 'صفحات قديمة أو واقعة ← إعادة نشر' },
  { from: 'precheck', to: 'council', whyAr: 'تقارير كل الأدوات = جدول أعمال الاجتماع' },
  { from: 'legal', to: 'council', whyAr: 'القرارات القانونية ملزمة — الاجتماع مايقترحش تجاوزها' },
  { from: 'legal', to: 'importer', whyAr: 'نقل المنتجات بإذن مكتوب من المورد بس (L-03)' },
  { from: 'legal', to: 'contracts', whyAr: 'معايير رسائل واتفاقية التعاقد (L-40)' },
  { from: 'contracts', to: 'importer', whyAr: 'المتاجر الموقّعة والمعتمدة بس ← يتنقل منها (L-03)' },
  { from: 'legal', to: 'chat', whyAr: 'إفصاح الذكاء الاصطناعي من غير أسماء المزودين' },
  { from: 'secretary', to: 'council', whyAr: 'ينوب عن شاهين وقت الضغط' },
  { from: 'council', to: 'scout', whyAr: 'متاجر يفحصها' },
  { from: 'council', to: 'school', whyAr: 'أسئلة يذاكرها' },
  { from: 'secretary', to: 'chat', whyAr: 'توجيهات جودة للردود' },
  { from: 'visitor_voice', to: 'secretary', whyAr: 'مشرف شاهين يفحص مخطط صندوق الاقتراحات والتخزين والاحتفاظ فقط، من غير قراءة نصوص الزوار أو معرّفاتهم' },
  { from: 'secretary', to: 'seo', whyAr: 'تقييم وتوجيهات' },
  { from: 'scout', to: 'importer', whyAr: 'متجر موثوق جديد ← ينقل منتجاته' },
  { from: 'importer', to: 'images', whyAr: 'صور منتجات جديدة ← تنظيفها' },
  { from: 'importer', to: 'catalog', whyAr: 'منتجات جديدة ← تصحيح البيانات والنوتات' },
  { from: 'catalog', to: 'inventory', whyAr: 'العائلة والموسم والبيانات المصححة ← خطة المخزون ترتب الأولويات' },
  { from: 'inventory', to: 'importer', whyAr: 'منتج نفد أو مخزونه قليل ← المستورد يجهز إعادة التوريد من المصادر المعتمدة' },
  { from: 'inventory', to: 'store_advisor', whyAr: 'منتجات نافدة ← المستشار يقترح البدائل المتاحة من نفس العائلة' },
  { from: 'inventory', to: 'council', whyAr: 'نقص متكرر في عائلة كاملة ← مهمة تطوير أو توسيع توريد في الاجتماع' },
  { from: 'chat', to: 'service', whyAr: 'محادثة محتاجة موظف أو شكوى ← مكتب الدعم يجهز الرد ويصعّدها' },
  { from: 'service', to: 'chat', whyAr: 'الردود الجاهزة الموثقة ← الشات يستخدمها في الأسئلة المتكررة' },
  { from: 'service', to: 'secretary', whyAr: 'محادثات أو طلبات متأخرة ← المشرف يتأكد إنها اتغطت' },
  { from: 'service', to: 'catalog', whyAr: 'سؤال عن منتج أو بديل مالوش إجابة ← الكتالوج يوضح البيانات الناقصة' },
  { from: 'legal', to: 'service', whyAr: 'أي وعد أو استرجاع خارج السياسة المنشورة ممنوع — الردود من النصوص الموثقة' },
  { from: 'catalog', to: 'seo', whyAr: 'أوصاف أقوى ← ظهور أفضل في البحث' },
  { from: 'seo', to: 'catalog', whyAr: 'صفحات ضعيفة في البحث ← تحسين أوصافها' },
  { from: 'product_pages', to: 'importer', whyAr: 'صفحة منتج مكسورة ← المراجع يخفيها' },
  { from: 'news', to: 'school', whyAr: 'دروس جديدة ← مادة للمذاكرة' },
  { from: 'school', to: 'chat', whyAr: 'ذاكرة شاهين ← رد بدون ذكاء اصطناعي وقت الضغط' },
  { from: 'school', to: 'importer', whyAr: 'مهارات قراءة صفحات المتاجر بدون ذكاء اصطناعي' },
  { from: 'design_audit', to: 'languages', whyAr: 'اللغات نص المترجمة تتترجم الأول + أماكن النصوص الإنجليزي الثابتة' },
  { from: 'languages', to: 'design_audit', whyAr: 'تقرير الترجمة والفئات اللي مش بتنعكس يمين/شمال ← التدقيق الجاي يتأكد' },
  { from: 'design_audit', to: 'design_expert', whyAr: 'تدقيق التصميم يمد الخطط بملاحظات التباين والاستجابة والموبايل' },
  { from: 'languages', to: 'design_expert', whyAr: 'توطين المحتوى واتجاه RTL والحزم اللغوية' },
  { from: 'visitor_tour', to: 'design_expert', whyAr: 'ملاحظات رحلة المستخدم الفعلية على الهاتف' },
  { from: 'catalog', to: 'design_expert', whyAr: 'حقائق المنتج المعتمدة للتصاميم التي تستخدم منتجاً محدداً' },
  { from: 'design_expert', to: 'council', whyAr: 'تقييم شاهين ومقترحات التحسين متعددة التخصصات تدخل الاجتماع اليومي' },
  { from: 'precheck', to: 'visitor_tour', whyAr: 'مشاكل الفحص الشامل ← المستشار الميداني يتأكد منها على الموقع الحي' },
  { from: 'visitor_tour', to: 'council', whyAr: 'رأي واقتراحات المستشار الميداني + خطوات الشراء الواقعة ← بنود في الاجتماع' },
  { from: 'visitor_tour', to: 'product_pages', whyAr: 'صفحات منتجات أو صور مكسورة' },
  { from: 'verifier', to: 'council', whyAr: 'مهمة اتقفلت ولسه مش متصلحة ← تتفتح تاني' },
  { from: 'catalog_review', to: 'importer', whyAr: 'منتج سعره أو اسمه أو وصفه محتاج تصحيح ← المستورد ومراجع الصفحات يتظبط' },
  { from: 'catalog_review', to: 'council', whyAr: 'قرار الشحن المجاني وأسعار تحت تكلفة الشحن ← بنود في الاجتماع بموافقة صاحب المتجر' },
  { from: 'catalog_review', to: 'catalog', whyAr: 'أوصاف عربية لسه الجملة العامة ← مدرّب الكتالوج يكتب وصف حقيقي لكل منتج' },
  { from: 'catalog_review', to: 'localization_audit', whyAr: 'سعر مش طبيعي غالباً عملة غلط في الاستيراد ← تدقيق العملات يأكد' },
  { from: 'inventory', to: 'catalog_review', whyAr: 'المنتجات اللي خلصت أو رجعت للمخزن ← مراجعة السعر قبل ما تتعرض تاني' },
  { from: 'trade_lanes', to: 'importer', whyAr: 'منصة مبتشحنش أو مش مسجل بلد منشأها ← المستورد يظبط بياناتها قبل العرض' },
  { from: 'trade_lanes', to: 'council', whyAr: 'قرار الوساطة/الشحن وأسعار الشحن اللي بتخسر ← بنود في الاجتماع بموافقة صاحب المتجر' },
  { from: 'trade_lanes', to: 'finance_shield', whyAr: 'الشحن والجمارك اللي بتتدفع في الطلب ← الحارس يتأكد إنها محسوبة قبل الخصم' },
  { from: 'trade_lanes', to: 'sales', whyAr: 'الوجهات اللي الشحن فيها بيخسر ← قرار التسعير والتوسع' },
  { from: 'catalog_review', to: 'trade_lanes', whyAr: 'منتج سعره أقل من تكلفة توصيله ← ممر الشحن والتكلفة الحقيقية' },
  { from: 'languages', to: 'localization_audit', whyAr: 'حزم اللغة الناقصة والكلمات اللي لسه بالإنجليزي ← تدقيق العملات والمصطلحات يتأكد منها' },
  { from: 'localization_audit', to: 'languages', whyAr: 'كلمات الفلوس الناقصة في أي لغة ← المترجم الذكي يكملها' },
  { from: 'localization_audit', to: 'council', whyAr: 'حالات عرض عملة غير عملة بلد الزائر وملاحظات الأسعار ← بنود في الاجتماع' },
  { from: 'scent_behavior', to: 'design_expert', whyAr: 'أكثر العائلات والخامات طلباً ← خطة تحسين المعمل والتصميم' },
  { from: 'scent_behavior', to: 'council', whyAr: 'مواد جديدة مرشحة للإضافة ونتائج طلب الزوار ← قرارات الاجتماع' },
  { from: 'visitor_tour', to: 'scent_behavior', whyAr: 'خطوات الزائر الواقعة في المعمل ← سلوك التركيبات يتقرأ في سياقه' },
  { from: 'finance_shield', to: 'finance', whyAr: 'أي دفعة اتوقفت أو عمولة خرجت عن نطاقها ← مراجعة مالية خاصة' },
  { from: 'finance_shield', to: 'council', whyAr: 'تمارين أمان فاشلة أو عملة خصم غلط ← بند عاجل في الاجتماع' },
  { from: 'finance_shield', to: 'chat_agent', whyAr: 'الحارس اتشال من نقطة الدفع بتعديل كود ← مهمة تطوير فورية' },
  { from: 'finance', to: 'finance_shield', whyAr: 'ملاحظات السجل المالي ← تمارين وحماية إضافية للدفع' },
  { from: 'languages', to: 'chat', whyAr: 'لغة وأرقام صحيحة للزائر' },
  { from: 'live_check', to: 'doctor', whyAr: 'شاهين مش بيرد على الموقع ← كشف وصيانة' },
  { from: 'doctor', to: 'deploy', whyAr: 'إصلاح ← إعادة نشر' },
  { from: 'keys', to: 'secretary', whyAr: 'باقات خلصت ← السكرتير يمسك الاجتماع' },
  { from: 'studio_zip', to: 'studio_bridge', whyAr: 'نفس فلتر البوابة للملفات المضغوطة' },
  { from: 'studio_bridge', to: 'intake', whyAr: 'كل تحديث بيعدي من البوابة بيتراجع تاني بعد النشر' },
  { from: 'studio_bridge', to: 'deploy', whyAr: 'تعديلات الاستوديو السليمة ← نشر الموقع' },
  { from: 'intake', to: 'deploy', whyAr: 'تحديث سليم ← ينزل على الموقع' },
  { from: 'inspect', to: 'secretary', whyAr: 'ردود ضعيفة ← توجيهات جودة' },
  { from: 'library', to: 'chat', whyAr: 'المحركات واقعة ← رد من الموسوعة والدروس والذاكرة بمصدره' },
  { from: 'library', to: 'specialists_board', whyAr: 'المحركات واقعة ← المجلس يرد من المكتبة والذاكرة وموسوعة المواد بمصدرها' },
  { from: 'researcher', to: 'specialists_board', whyAr: 'سؤال جديد مش في الذاكرة ولا المكتبة ← خلاصة المصادر المفتوحة بروابطها' },
  { from: 'specialists_board', to: 'school', whyAr: 'سؤال مالقاش إجابة صلبة ← يتسجل في فجوات المعرفة والمدرسة تذاكره' },
  { from: 'specialists_board', to: 'chat', whyAr: 'سؤال تركيبات أو طلب أو خدمة ← يتسلّم بصراحة للخبير شاهين أو مساعد شام باسمه' },
  { from: 'secretary', to: 'specialists_board', whyAr: 'تقييم وتوجيهات جودة لوكيل المجلس زي كل أدوات الذكاء الاصطناعي' },
  { from: 'researcher', to: 'chat', whyAr: 'سؤال جديد مش في المكتبة ← خلاصة المصادر المفتوحة بروابطها' },
  { from: 'chat', to: 'school', whyAr: 'سؤال ماتجاوبش من محرك ← على قائمة المذاكرة' },
  { from: 'school', to: 'library', whyAr: 'الدروس والذاكرة ← مادة المكتبة' },
  { from: 'researcher', to: 'teacher', whyAr: 'خلاصة المصادر ← مراجع للدرس' },
  { from: 'teacher', to: 'school', whyAr: 'دروس مراجَعة من غير مفتاح ← ذاكرة شاهين' },
  { from: 'council', to: 'chat_agent', whyAr: 'مهمة تطوير مفتوحة ← الوكيل ينفذها ويقفلها بـ PR' },
  { from: 'maneuver', to: 'state', whyAr: 'كل خطأ وفكرة تطوير من الموقع الحي ← الدولة تحدد القطاع والروبوت المسؤول، والخطير يبقى مهمة' },
  { from: 'state', to: 'chat_agent', whyAr: 'أخطاء المناورة الخطيرة بعد تصويت الأعضاء ← مهمة تطوير للوكيل' },
  { from: 'maneuver', to: 'chat', whyAr: 'محادثات تدريب حقيقية مع شاهين ← أي رد غلط بيتسجل ويتصلح' },
  { from: 'patrol', to: 'chat_agent', whyAr: 'عطل ماتصلحش لوحده ← مهمة تطوير للوكيل' },
  { from: 'verifier', to: 'chat_agent', whyAr: 'مهمة اتقفلت ولسه بايظة ← تتنفذ تاني بمراجعة الوكيل' },
  { from: 'chat_agent', to: 'deploy', whyAr: 'إصلاح اتدمج ← نشر الموقع بالنسخة الجديدة' },
  { from: 'chat_agent', to: 'secretary', whyAr: 'اللي اتعمل واللي مستني موافقة التاجر ← مادة للمشرف' },
  { from: 'chat_agent', to: 'doctor', whyAr: 'عطل بيظهر على الموقع الحي ← كشف وصيانة' },
  { from: 'legal', to: 'researcher', whyAr: 'مصادر رسمية مفتوحة بس وذكر المصدر (CC BY-SA) — مافيش قراءة لصفحات نتائج جوجل' },
  { from: 'school', to: 'specialist_scents', whyAr: 'علوم العطور والكيمياء من منهج مدرسة شاهين؛ المتخصص يذاكر دروسها ويحدّث معرفته منها' },
  { from: 'school', to: 'specialist_tech', whyAr: 'علوم الحوسبة والذكاء الاصطناعي من منهج مدرسة شاهين؛ المتخصص يذاكر دروسها ويحدّث معرفته منها' },
  { from: 'school', to: 'specialist_security', whyAr: 'علوم الأمن السيبراني من منهج مدرسة شاهين؛ المتخصص يذاكر دروسها ويحدّث معرفته منها' },
  { from: 'ears', to: 'tutor', whyAr: 'الأسئلة الحقيقية اللي اتسألت ومحدش رد عليها بتبقى أول أولويات خطة الدراسة' },
  { from: 'tutor', to: 'school', whyAr: 'خطة الدراسة بتوصل للمدرسة تذاكرها وتكتب فيها دروس حقيقية بدل الأرقام بس' },
  { from: 'examiner', to: 'tutor', whyAr: 'كل سؤال فشل فيه العقل بيرجع للمعلم كهدف دراسة جديد — حلقة تعلّم مقفولة' },
  { from: 'examiner', to: 'council', whyAr: 'درجة الذكاء اليومية بتوصل للاجتماع، فتراجعها اللجنة وتقرر إيه اللي يتذاكر الأول' },
  { from: 'reflex', to: 'chat', whyAr: 'الإجابات الفورية بتتجاوب في الشات قبل أي محرك ومن غير إنترنت — نفس رقم محرك السعر بالظبط' },
  { from: 'trade_lanes', to: 'reflex', whyAr: 'أي تغيير في تعريفة أو هامش بيولّد جدول الانعكاس من جديد، فالإجابة الفورية ماتخالفش السعر أبداً' },
  { from: 'senses_site', to: 'synapse', whyAr: 'بيانات الموقع الداخلية (منتجات، شحن، جمارك، أسعار صرف) تغذي شبكة العقل بكل رقم ومصدره' },
  { from: 'senses_world', to: 'trade_lanes', whyAr: 'ما يقرأه حسّاسات العالم من صفحات شركات الشحن يحدّد الشركات اللي ممكن نتعامل معها لكل ممر' },
  { from: 'trade_lanes', to: 'senses_world', whyAr: 'ممرات التجارة والوجهات ليها شركة تخبر حسّاسات العالم بأي شركات أولوية القراءة' },
  { from: 'weaver', to: 'synapse', whyAr: 'الناسج يربط كل وجهة ببياناتها الحقيقية ويدخلها كحواف في شبكة العقل بتاريخها' },
  { from: 'curator', to: 'library', whyAr: 'بطاقات المعرفة المؤكدة تصبح جزءًا من مكتبة شاهين للرد من غير ذكاء اصطناعي' },
  { from: 'curator', to: 'reflex', whyAr: 'بطاقة المعرفة اللي اتأكدت من مصدرها/Tاريخها تقوّي إجابة الانعكاس الفورية' },
  { from: 'senses_site', to: 'curator', whyAr: 'تقارير الحسّاسات الداخلية تقول للمؤرشف أي بطاقة لسه طازجة وأيها تحتاج مراجعة' },
  { from: 'school', to: 'synapse', whyAr: 'كل درس في منهج شاهين بيبقى عقدة في شبكة العقل، وبيتوصل بالدنيا الحقيقية اللي بيتطبق عليها (شركة شحن، وجهة) من كلام الدرس نفسه' },
  { from: 'synapse', to: 'specialists_board', whyAr: 'شبكة العقل بتربط كل درس بمتخصصه وبالقسم اللي بيستشيره، فالمتخصص بيجاوب من الشبكة مش من ملف لوحده' },
  { from: 'synapse', to: 'council', whyAr: 'درجة العقل وأضعف حلقة فيه بتوصل لاجتماع المجلس كل 3 ساعات، فالحلقة الضعيفة تتحول لخطة دراسة' },
  { from: 'immune', to: 'council', whyAr: 'كل تعارض بين رقمين في العقل بيتحول لمشكلة في الاجتماع قبل ما الزائر يشوفه، وبطرفيها ومصدر كل طرف' },
  { from: 'immune', to: 'owner_desk', whyAr: 'التعارضات اللي قرارها مش قرار روبوت (زي سعر تحت قاعدة صاحب المتجر) بتوصل لمكتبه بالدليل' },
  { from: 'trade_lanes', to: 'synapse', whyAr: 'ممر كل وجهة وسعر الشركة والجمارك بيدخلوا الشبكة كحواف بتاريخها، فأي تغيير في الشحن بيظهر في العقل' },
  { from: 'carriers', to: 'trade_lanes', whyAr: 'كشّاف الشحن بيقترح شركة أرخص بتعريفة موثّقة، وتقرير الشحن هو اللي بيحسب بيها — القرار لصاحب المتجر' },
  { from: 'school', to: 'specialist_science', whyAr: 'علوم الفيزياء والرياضيات والعلوم النادرة من منهج مدرسة شاهين؛ المتخصصة تذاكر دروسها وتحدّث معرفتها منها' },
  { from: 'school', to: 'specialist_business', whyAr: 'علوم التجارة والقانون والإدارة من منهج مدرسة شاهين؛ المتخصص يذاكر دروسها ويحدّث معرفته منها' },
  { from: 'school', to: 'specialist_society', whyAr: 'علوم الإنسانيات والمجتمع والنفس من منهج مدرسة شاهين؛ المتخصصة تذاكر دروسها وتحدّث معرفتها منها' },
  { from: 'specialist_scents', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_tech', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_security', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_science', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_business', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_society', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_scents', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'specialist_tech', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'specialist_security', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'specialist_science', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'specialist_business', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'specialist_society', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'school', to: 'specialist_health', whyAr: 'علوم البيولوجيا والطب من منهج مدرسة شاهين؛ المتخصصة تذاكر دروسها وتحدّث معرفتها منها' },
  { from: 'school', to: 'specialist_engineering', whyAr: 'علوم الهندسة والأرض والفضاء من منهج مدرسة شاهين؛ المتخصص يذاكر دروسها ويحدّث معرفته منها' },
  { from: 'school', to: 'specialist_learning', whyAr: 'علوم التربية والاعلام والمعلومات من منهج مدرسة شاهين؛ المتخصصة تذاكر دروسها وتحدّث معرفتها منها' },
  { from: 'school', to: 'specialist_culture', whyAr: 'علوم الرياضة والفنون والعقائد والسياحة من منهج مدرسة شاهين؛ المتخصص يذاكر دروسها ويحدّث معرفته منها' },
  { from: 'specialist_health', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_engineering', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_learning', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_culture', to: 'chat', whyAr: 'استشارة أقسام الموقع وزوّارها في أي وقت؛ الرد من علوم المدرسة والذاكرة والمكتبة بدون إنترنت وبدون ذكاء اصطناعي' },
  { from: 'specialist_health', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'specialist_engineering', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'specialist_learning', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'specialist_culture', to: 'council', whyAr: 'استشارة داخلية للمجلس والدولة الداخلية ولأي روبوت محتاج معلومة متخصصة من ملجأ شاهين' },
  { from: 'state', to: 'census', whyAr: 'تكليف رسمي بإحصاء زيارات المنصة حول العالم وإصدار التقرير والكشف العلني تحت رقابة الدولة' },
  { from: 'census', to: 'owner_desk', whyAr: 'تقديم التقرير التنفيذي والكشف العلني وخريطة العالم الحرارية لصاحب المنصة' },
  { from: 'census', to: 'council', whyAr: 'إمداد مجلس شاهين بأكثر الدول والأقسام نشاطاً لتحسين تجربة الزوار الحقيقيين' },
  { from: 'finance', to: 'sales', whyAr: 'التحصيل المؤكد والتحويلات المستنية في بنك شام هي أرقام إدارة المبيعات الوحيدة — الحجز مش إيراد' },
  { from: 'sales', to: 'finance', whyAr: 'المبيعات ما بتأكدش دفع بنفسها: اللي بيوصل ليها من العميل يتحوّل لطابور تأكيد في البنك، والتأكيد بعين صاحب المتجر' },
  { from: 'inventory', to: 'sales', whyAr: 'المخزون والأكثر مبيعاً يحددان اللي بيتقدّم في العروض وإعادة التوريد' },
  { from: 'sales', to: 'inventory', whyAr: 'الفرص والمبيعات المؤكدة أولوية إعادة التوريد للمخزون' },
  { from: 'service', to: 'sales', whyAr: 'أسئلة الزوار اللي مالقيتش إجابة قد تكون اعتراضاً بيمنع الشراء ← فرصة متابعة بخطوة واحدة' },
  { from: 'store_advisor', to: 'sales', whyAr: 'طلبات الترشيح اللي ماخلصتش بطلب تفيد في تحسين العرض وأسباب الاعتراض' },
  { from: 'sales', to: 'council', whyAr: 'صحة المبيعات والمتابعات المتأخرة وفجوة الهدف تدخل الاجتماع اليومي كأرقام حقيقية' },
  { from: 'sales', to: 'school', whyAr: 'درس المنهج اللي مش واضح أو سؤال اتكرر غلطه يروح لمدرسة شاهين يتذاكر ويتحفظ' },
  { from: 'council', to: 'sales', whyAr: 'هدف تطوير للمبيعات من الاجتماع اليومي يتنفذ في مكتب المبيعات ويتراجع بالأرقام' },
  { from: 'council', to: 'workspace_dev', whyAr: 'توجيهات تطوير واجهة مساحة شاهين وتجربة المحادثة الحية تحت إشراف الخبير شاهين' },
  { from: 'design_expert', to: 'workspace_dev', whyAr: 'معايير الهوية والتباين والطباعة والإتاحة على الموبايل والوضعين الفاتح والداكن في مساحة شاهين' },
  { from: 'workspace_dev', to: 'chat', whyAr: 'تطوير واجهة المحادثة وسجلها المحلي وشاشة عرض المعلومات والمصادر والمعاينة الحية أثناء الكتابة والتحدث' },
];

export const botOf = (id: string) => BOTS.find((b) => b.id === id);
export const deptOf = (id: DeptId) => DEPARTMENTS.find((d) => d.id === id)!;
export const botsIn = (dept: DeptId) => BOTS.filter((b) => b.dept === dept);
/** The bot an AI tool belongs to. */
export const botOfTool = (tool: AiToolId) => BOTS.find((b) => b.aiTools?.includes(tool));

/** The structure as a Mermaid diagram (GitHub renders it; SHAHEEN_ORG.md). */
export function orgMermaid(): string {
  const q = (s: string) => s.replace(/"/g, "'");
  const lines = ['flowchart TB', `  shaheen(["${q('الخبير شاهين — المدير العام')}"])`, `  shaheen --- secretary`];
  for (const d of DEPARTMENTS) {
    lines.push(`  subgraph ${d.id}["${q(d.nameAr)}"]`, '    direction TB');
    for (const b of botsIn(d.id)) lines.push(`    ${b.id}["${q(b.nameAr)}"]`);
    lines.push('  end');
    if (d.id !== 'leadership') lines.push(`  shaheen --> ${d.id}`);
  }
  for (const l of LINKS) lines.push(`  ${l.from} -.->|"${q(l.whyAr)}"| ${l.to}`);
  return lines.join('\n');
}

/** Every AI tool has a home (used by tests and the map). */
export const unplacedTools = () => AI_TOOLS.filter((t) => !botOfTool(t.id)).map((t) => t.id);
