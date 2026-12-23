/**
 * First-run defaults. Everything here is editable from the admin dashboard.
 * Commercial services start enabled but the product catalog starts EMPTY on purpose:
 * the assistant must never quote prices or stock the business has not entered.
 */
import { withShaheenDefaults } from '../config/shaheen';
import { defaultCouncil } from './council';
import { platformKnowledge } from './platformGuide';
import { storeKnowledge } from './storeGuide';
import type { CoreSettings, KnowledgeDoc, Product, ServiceDef } from './types';

/**
 * Version of the built-in knowledge seed. Bump it when `defaultKnowledge()` gains documents the
 * platform already runs: `Repository.ready()` then adds the missing ones to existing stores without
 * touching a single document the merchant edited or deleted.
 */
export const KNOWLEDGE_SEED_VERSION = 32;

/** Which seed version introduced a document: 1 = original, 2 = platform guide, 3 = store guide, 4 = visitor suggestions, 5 = Shaheen voice chat, 6 = opt-in tool mode, 7 = signed local image animation and conversation continuity / real-photo search, 8 = Shaheen's imaginative images (styles, shapes, edits by words), 9 = Shaheen's own painter (local illustration when the image service is unavailable), 10 = the painter's imagination and graphics (wonders, light, new subjects), 11 = the painter studio (guessing, real textures, tools, depth clip); 14 = voice mode in the public services chat; 15 = floating engineering calculator; 16 = alarm/timer/stopwatch and home headlines; 17 = numbered compass dial; 18 = entry-country daily news and live calculator results; 19 = world publisher directory and licensed headline photos; 20 = entry-country press and news directories; 21 = calculator graphing and Shaheen Study; 22 = standard desk calculator; 23 = illustrated press directory; 24 = Qibla in the home compass; 25 = optional prayer times and adhkar; 26 = prayer tool recovery and the adhan listening library; 27 = Islamic library and the Mushaf reader; 28 = redesigned Home news briefing; 29 = browser-local recordings for adhan. */
export function knowledgeDocVersion(id: string): number {
  if (id === 'kb-platform-more' || id === 'kb-platform-sources') return 32;
  if (id === 'kb-platform-prayer-device-audio') return 29;
  if (id === 'kb-platform-home-news-desk') return 28;
  if (id === 'kb-platform-islamic-library') return 27;
  if (id === 'kb-platform-prayer-listening') return 26;
  if (id === 'kb-platform-prayer-times') return 25;
  if (id === 'kb-platform-qibla-compass') return 24;
  if (id === 'kb-platform-press-showcase') return 23;
  if (id === 'kb-platform-calculator-standard') return 22;
  if (id === 'kb-platform-calculator-study') return 21;
  if (id === 'kb-platform-news-directories') return 20;
  if (id === 'kb-platform-world-headline-sources') return 19;
  if (id === 'kb-platform-daily-news-editions' || id === 'kb-platform-calculator-live') return 18;
  if (id === 'kb-platform-visitor-compass') return 17;
  if (id === 'kb-platform-clock-tools' || id === 'kb-platform-home-headlines') return 16;
  if (id === 'kb-platform-engineering-calculator') return 15;
  if (id === 'kb-platform-assistant-voice') return 14;
  if (id === 'kb-platform-block-tools') return 13;
  if (id === 'kb-platform-live-chat') return 12;
  if (id === 'kb-platform-painter-studio') return 11;
  if (id === 'kb-platform-painter-wonders') return 10;
  if (id === 'kb-platform-painter') return 9;
  if (id === 'kb-platform-imagination') return 8;
  if (id === 'kb-platform-workspace-motion' || id === 'kb-platform-conversation-context' || id === 'kb-platform-real-photos') return 7;
  if (id === 'kb-platform-shaheen-tools') return 6;
  if (id === 'kb-platform-shaheen-voice') return 5;
  if (id === 'kb-platform-suggestions') return 4;
  if (id.startsWith('kb-platform-')) return 2;
  if (id.startsWith('kb-store-') || id.startsWith('kb-shaheen-')) return 3;
  return 1;
}

/**
 * Only the documents introduced AFTER `from` — used to upgrade an existing store without touching
 * (or resurrecting) anything the merchant already has. `from = 1` means a store seeded before the
 * platform guide existed.
 */
export function knowledgeSeedAdditions(from: number): KnowledgeDoc[] {
  return defaultKnowledge()
    .filter((doc) => {
      const version = knowledgeDocVersion(doc.id);
      return version > from && version <= KNOWLEDGE_SEED_VERSION;
    })
    .sort((a, b) => knowledgeDocVersion(a.id) - knowledgeDocVersion(b.id));
}

const now = () => new Date().toISOString();

const contactNote = { name: 'notes', labelAr: 'تفاصيل إضافية', labelEn: 'Additional details', type: 'textarea' as const };

export function defaultServices(): ServiceDef[] {
  const t = now();
  return [
    {
      id: 'platform-tools', kind: 'info', order: 1, enabled: true, updatedAt: t,
      nameAr: 'أدوات المنصة والحاسبات', nameEn: 'Platform tools & calculators',
      descriptionAr: 'حاسبة التركيز، الهرم العطري، تخفيف الكحول، التكاليف، محاكي التعتيق، المكتبات والأخبار.',
      descriptionEn: 'Concentration, pyramid, alcohol dilution and costing calculators, maceration simulator, libraries and news.',
      keywords: ['حاسبه', 'حساب', 'تركيز', 'هرم', 'كحول', 'تخفيف', 'تكلفه', 'تعتيق', 'مكتبه', 'موسوعه', 'اخبار', 'calculator', 'pyramid', 'dilution', 'cost', 'maceration', 'library', 'news'],
      formFields: [],
    },
    {
      id: 'store', kind: 'store', order: 2, enabled: true, updatedAt: t,
      nameAr: 'المتجر: عطور وزيوت ومواد خام', nameEn: 'Store: perfumes, oils & raw materials',
      descriptionAr: 'شراء عطور جاهزة وزيوت عطرية ومواد خام وعبوات، مع تتبع الطلب.',
      descriptionEn: 'Buy ready perfumes, fragrance oils, raw materials and packaging, with order tracking.',
      keywords: ['شراء', 'اشتري', 'سعر', 'اسعار', 'بكام', 'متجر', 'منتج', 'زيت', 'زيوت', 'خام', 'عبوه', 'زجاجه', 'متاح', 'مخزون', 'سله', 'buy', 'price', 'shop', 'store', 'product', 'oil', 'stock', 'bottle'],
      formFields: [
        { name: 'address', labelAr: 'عنوان التوصيل', labelEn: 'Delivery address', type: 'textarea', required: true },
        { name: 'payment', labelAr: 'طريقة الدفع المفضلة', labelEn: 'Preferred payment', type: 'select', options: ['cash_on_delivery', 'bank_transfer', 'wallet'], required: true },
      ],
    },
    {
      id: 'custom-formula', kind: 'custom_order', order: 3, enabled: true, updatedAt: t,
      nameAr: 'تركيب عطر مخصص', nameEn: 'Bespoke perfume composition',
      descriptionAr: 'نصمم لك عطراً خاصاً حسب ذوقك والمناسبة والميزانية، ونرسل لك عرض سعر قبل التنفيذ.',
      descriptionEn: 'A perfume designed for your taste, occasion and budget, with a quote before production.',
      keywords: ['مخصص', 'خاص', 'تركيب', 'تركيبه', 'اصمم', 'تصميم', 'هديه', 'توقيع', 'bespoke', 'custom', 'signature', 'design', 'gift'],
      formFields: [
        { name: 'family', labelAr: 'العائلة العطرية المفضلة', labelEn: 'Preferred fragrance family', type: 'select', options: ['oriental', 'woody', 'floral', 'citrus', 'fresh', 'gourmand', 'oud', 'unsure'], required: true },
        { name: 'volume_ml', labelAr: 'الحجم (مل)', labelEn: 'Volume (ml)', type: 'number', required: true },
        { name: 'budget', labelAr: 'الميزانية التقريبية', labelEn: 'Approximate budget', type: 'text' },
        contactNote,
      ],
    },
    {
      id: 'b2b', kind: 'b2b', order: 4, enabled: true, updatedAt: t,
      nameAr: 'الجملة والتصنيع لحساب الغير (B2B)', nameEn: 'Wholesale & private label (B2B)',
      descriptionAr: 'كميات كبيرة، تصنيع بعلامتك التجارية، توريد للمحلات والمصانع، وعروض أسعار رسمية.',
      descriptionEn: 'Bulk quantities, private label manufacturing, supply for shops and factories, formal quotations.',
      keywords: ['جمله', 'كميات', 'كميه كبيره', 'مصنع', 'مصانع', 'توريد', 'علامه تجاريه', 'براند', 'شركه', 'عرض سعر', 'تعاقد', 'wholesale', 'bulk', 'b2b', 'private label', 'factory', 'supply', 'quotation', 'brand'],
      formFields: [
        { name: 'company', labelAr: 'اسم الشركة', labelEn: 'Company name', type: 'text', required: true },
        { name: 'quantity', labelAr: 'الكمية المطلوبة', labelEn: 'Required quantity', type: 'text', required: true },
        { name: 'products', labelAr: 'المنتجات المطلوبة', labelEn: 'Requested products', type: 'textarea', required: true },
        { name: 'country', labelAr: 'الدولة / المدينة', labelEn: 'Country / city', type: 'text' },
      ],
    },
    {
      id: 'consultation', kind: 'consultation', order: 5, enabled: true, updatedAt: t,
      nameAr: 'استشارة خبير عطور', nameEn: 'Perfumer consultation',
      descriptionAr: 'جلسة مع خبير لمراجعة تركيبتك أو خطة مشروعك. للاستشارة الفورية الآلية استخدم شاهين.',
      descriptionEn: 'A session with an expert to review your formula or project plan. For instant AI advice use Shaheen.',
      keywords: ['استشاره', 'خبير', 'جلسه', 'مراجعه تركيبه', 'تدريب', 'كورس', 'consultation', 'expert', 'session', 'training', 'course'],
      formFields: [
        { name: 'topic', labelAr: 'موضوع الاستشارة', labelEn: 'Topic', type: 'textarea', required: true },
        { name: 'preferred_time', labelAr: 'الوقت المناسب', labelEn: 'Preferred time', type: 'text' },
      ],
    },
    {
      id: 'support', kind: 'support', order: 6, enabled: true, updatedAt: t,
      nameAr: 'الدعم وخدمة العملاء', nameEn: 'Customer support',
      descriptionAr: 'شكاوى، استرجاع، مشاكل في الموقع أو الطلبات، والتحدث مع موظف.',
      descriptionEn: 'Complaints, returns, website or order issues, and talking to a human.',
      keywords: ['شكوي', 'مشكله', 'استرجاع', 'استبدال', 'موظف', 'بشري', 'تواصل', 'دعم', 'مساعده', 'complaint', 'problem', 'refund', 'return', 'human', 'agent', 'support', 'help', 'contact'],
      formFields: [
        { name: 'subject', labelAr: 'الموضوع', labelEn: 'Subject', type: 'text', required: true },
        { name: 'order_ref', labelAr: 'رقم الطلب (إن وجد)', labelEn: 'Order reference (if any)', type: 'text' },
        { name: 'message', labelAr: 'الرسالة', labelEn: 'Message', type: 'textarea', required: true },
      ],
    },
  ];
}

export function defaultKnowledge(): KnowledgeDoc[] {
  const t = now();
  const doc = (id: string, title: string, content: string, tags: string[], serviceId?: string): KnowledgeDoc =>
    ({ id, title, content, tags, serviceId, updatedAt: t });
  return [
    doc('kb-about', 'عن منصة صمم عطرك مع شام',
      'منصة شام لتصميم العطور تقدم حاسبات احترافية ومكتبات للمواد الخام والعطور العالمية وأخبار العطور، ومساعد شاهين المتخصص في تصميم التركيبات. يمكن حفظ التركيبات في دفتر الوصفات وطباعة بطاقة تصنيع لكل تركيبة. تضيف شام خدمات تجارية: متجر، تركيب عطور مخصصة، جملة وتصنيع لحساب الغير، واستشارات.',
      ['شام', 'منصه', 'about'], 'platform-tools'),
    doc('kb-concentration', 'حاسبة التركيز',
      'حاسبة التركيز تحسب كمية الزيت العطري والكحول والماء والمثبت حسب حجم الزجاجة ونوع التركيز. التركيزات الشائعة تقريبياً: كولونيا 2 إلى 5 بالمئة، أو دو تواليت 5 إلى 15، أو دو بارفان 15 إلى 20، بارفان أو إكستريه 20 إلى 30 بالمئة. هذه نطاقات تسويقية تقريبية وليست معياراً إلزامياً. افتح تبويب حاسبة التركيز من القائمة.',
      ['تركيز', 'حاسبه', 'edp', 'edt', 'parfum'], 'platform-tools'),
    doc('kb-pyramid', 'حاسبة الهرم العطري',
      'الهرم العطري يقسم الزيت إلى نوتات عليا تظهر أولاً وتتبخر سريعاً، ونوتات قلب، ونوتات قاعدة تدوم أطول. حاسبة الهرم توزع نسب كل نوتة من إجمالي الزيت وتتحقق أن المجموع 100 بالمئة، ويمكن نقلها لحاسبة التركيز.',
      ['هرم', 'نوتات', 'pyramid', 'notes'], 'platform-tools'),
    doc('kb-alcohol', 'حاسبة تخفيف الكحول',
      'حاسبة تخفيف الكحول تحسب كمية الماء المقطر اللازمة لتخفيف كحول بدرجة معينة إلى درجة مطلوبة. التخفيف بالحجم تقريبي بسبب انكماش خليط الكحول والماء.',
      ['كحول', 'تخفيف', 'alcohol', 'dilution'], 'platform-tools'),
    doc('kb-costing', 'حاسبة التكاليف والأرباح',
      'حاسبة التكاليف تجمع تكلفة الزيوت والكحول والعبوة والتغليف والتشغيل وتقترح سعر بيع حسب هامش الربح المطلوب وعملة بلدك.',
      ['تكلفه', 'ربح', 'تسعير', 'cost', 'pricing'], 'platform-tools'),
    doc('kb-maceration', 'التعتيق والتثبيت',
      'التعتيق أو الماسيراشن هو ترك العطر بعد الخلط فترة في مكان مظلم ومعتدل الحرارة ليتجانس. المدة تختلف حسب المواد والتركيز، وكثيراً ما تتراوح بين أسبوعين وعدة أسابيع. محاكي التعتيق ودليل المثبتات في المنصة يشرحان العوامل المؤثرة.',
      ['تعتيق', 'ماسيراشن', 'تثبيت', 'مثبت', 'maceration', 'fixative'], 'platform-tools'),
    doc('kb-safety', 'سلامة المواد العطرية',
      'سلامة أي مادة تعتمد على المادة نفسها والتركيز النهائي ونوع المنتج وشهادة المورد ومعايير IFRA المعمول بها. لا نقدم ضماناً عاماً للأمان. لا تستخدم الزيوت المركزة مباشرة على الجلد ولا تبتلعها. أسئلة الحمل والأطفال والحساسية والربو تحتاج مختصاً مؤهلاً.',
      ['سلامه', 'حساسيه', 'ifra', 'safety'], 'platform-tools'),
    doc('kb-orders', 'كيف أطلب من شام؟',
      'يمكنك الطلب من خلال مساعد شام: اختر الخدمة، املأ بيانات التواصل والتفاصيل، وستحصل على رقم طلب يبدأ بـ SH. يراجع فريق شام الطلب ويتواصل معك لتأكيد السعر النهائي والشحن والدفع. يمكنك تتبع حالة طلبك برقم الطلب مع رقم الهاتف أو البريد المستخدم في الطلب.',
      ['طلب', 'تتبع', 'شحن', 'دفع', 'order', 'tracking'], 'store'),
    doc('kb-custom', 'خطوات طلب عطر مخصص',
      'في العطر المخصص نسألك عن العائلة العطرية والمناسبة والحجم والميزانية. يرسل فريق شام عرض سعر ومقترح تركيبة، وبعد موافقتك يبدأ التحضير والتعتيق. مدة التنفيذ تتحدد في عرض السعر.',
      ['مخصص', 'عرض سعر', 'bespoke'], 'custom-formula'),
    doc('kb-b2b', 'خدمات الجملة والتصنيع لحساب الغير',
      'نستقبل طلبات الكميات الكبيرة والتصنيع بعلامتك التجارية والتوريد للمحلات. أرسل اسم الشركة والكمية والمنتجات المطلوبة وسيعد الفريق عرض سعر رسمياً. الأسعار والحد الأدنى للكميات تحدد في العرض حسب المنتج.',
      ['جمله', 'b2b', 'private label', 'توريد'], 'b2b'),
    doc('kb-privacy', 'الخصوصية وبيانات المحادثات',
      'يحفظ مساعد شام محادثات الخدمة وطلبات العملاء على خادم شام لمتابعتها من الإدارة. لا تكتب كلمات مرور أو بيانات بطاقات بنكية في المحادثة. يمكنك طلب حذف بياناتك عبر خدمة الدعم.',
      ['خصوصيه', 'بيانات', 'privacy'], 'support'),
    // «دليل المنصة»: كل أداة وميزة جديدة في المنصة، من نفس ملف server/core/platformGuide.ts
    // اللي بيستخدمه الراوتر وبرومبت النموذج — فالمساعد يعرفها بالاسم من غير أي مفتاح ذكاء اصطناعي.
    ...platformKnowledge(),
    // «دليل المتجر»: الشراء والدفع والشحن والتتبع والإرجاع وسوق التجار من server/core/storeGuide.ts.
    ...storeKnowledge(),
  ];
}

export function defaultSettings(): CoreSettings & { id: string } {
  return {
    id: 'core',
    assistantNameAr: 'مساعد شام',
    assistantNameEn: 'Sham Assistant',
    welcomeAr: 'أهلاً بك في شام 👋 أنا مساعد شام للخدمات. أقدر أساعدك في الأدوات والحاسبات، الطلبات والمتجر، العطور المخصصة، الجملة، الاستشارات والدعم. تحب تبدأ بإيه؟',
    welcomeEn: 'Welcome to Sham 👋 I am the Sham services assistant. I can help with tools and calculators, store orders, bespoke perfumes, wholesale, consultations and support. Where would you like to start?',
    personaAr: 'ودود، مختصر، مهني، يتحدث بلهجة الزائر عند الإمكان، ولا يعد بأسعار أو مواعيد غير موجودة في البيانات.',
    enginePolicy: ['self_hosted', 'gemini', 'openai', 'claude', 'deepseek', 'openrouter', 'perplexity', 'sham_local'],
    temperature: 0.3,
    council: defaultCouncil(),
    shaheen: withShaheenDefaults(undefined),
    currency: 'EGP',
    handoffContact: '',
    businessHours: '',
    knowledgeSeedVersion: KNOWLEDGE_SEED_VERSION,
    updatedAt: now(),
  };
}

/** Optional demo catalog, only when SHAM_SEED_DEMO=true. Marked demo so admin and visitors can tell. */
export function demoProducts(): Product[] {
  const t = now();
  const p = (id: string, sku: string, nameAr: string, nameEn: string, category: Product['category'], price: number, stock: number, unit: string, tags: string[]): Product =>
    ({ id, sku, nameAr, nameEn, category, price, currency: 'EGP', stock, unit, tags, active: true, demo: true,
      descriptionAr: `${nameAr} — منتج تجريبي لعرض المتجر`, descriptionEn: `${nameEn} — demo product`, updatedAt: t });
  return [
    p('demo-oud-oil', 'DEMO-OUD-30', 'زيت عود تجريبي', 'Demo oud oil', 'oil', 450, 12, '30ml', ['عود', 'oud', 'شرقي']),
    p('demo-rose-oil', 'DEMO-ROSE-30', 'زيت ورد تجريبي', 'Demo rose oil', 'oil', 380, 0, '30ml', ['ورد', 'rose', 'زهري']),
    p('demo-bottle', 'DEMO-BTL-50', 'زجاجة بخاخ 50 مل تجريبية', 'Demo 50ml spray bottle', 'packaging', 35, 200, 'piece', ['زجاجه', 'bottle', 'عبوه']),
  ];
}
