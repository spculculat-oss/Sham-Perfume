/**
 * «مدرسة شام للعطور» — طبقة البيانات المهنية.
 *
 * الملف ده بيحوّل المنهج من شرح لنظام شغل: جدول تراكيز لكل منتج، مرجع خامات بالمعدلات
 * والثبات والسعر، قائمة المواد اللي لازم تتكتب على البطاقة، حقول بطاقة الخطر، مصفوفة
 * فحص الجودة، والمسارات المهنية والشهادات.
 *
 * كل الأرقام هنا **أمثلة شائعة للتدريب** (نطاقات متعارف عليها في الصناعة)، والحد
 * النهائي بيتحدد من: شهادة تحليل الدفعة، وحدود الاستخدام المعلنة للمادة، وتشريع
 * البلد اللي هيتوزع فيه المنتج. الملف مكتوب بأسلوب المنصة، ومفيش فيه أسماء جهات
 * خارجية ولا روابط، ومفيش ادعاء باعتماد طرف تالت.
 */

/** نطاق تركيز عملي لكل نوع منتج. */
export interface ConcentrationBand {
  product: string;
  productEn: string;
  oilPercent: string;
  solvent: string;
  note: string;
}

export const CONCENTRATION_BANDS: ConcentrationBand[] = [
  {
    product: 'عطر مركز (إكستريه)',
    productEn: 'Extrait',
    oilPercent: '٢٠–٣٠٪',
    solvent: 'كحول عطري ٩٦٪',
    note: 'أقل حجم وأعلى تركيز؛ يُترك أسبوعين على الأقل قبل التقييم النهائي.',
  },
  {
    product: 'أو دو بارفان',
    productEn: 'Eau de parfum',
    oilPercent: '١٥–٢٠٪',
    solvent: 'كحول عطري ٩٦٪',
    note: 'النطاق الأشهر للعطور التجارية؛ الثبات والانتشار في نقطة توازن.',
  },
  {
    product: 'أو دو تواليت',
    productEn: 'Eau de toilette',
    oilPercent: '٨–١٢٪',
    solvent: 'كحول عطري ٩٦٪',
    note: 'أخف وأسرع في الانفتاح؛ القاعدة الطبيعية بتظهر أقل، فقوّي التثبيت.',
  },
  {
    product: 'كولونيا',
    productEn: 'Cologne / splash',
    oilPercent: '٣–٦٪',
    solvent: 'كحول + ماء مقطّر',
    note: 'الماء بيزوّد «نضارة» وبيقلّل الثبات؛ استخدم ماء مقطّر أو منزوع الأيونات فقط.',
  },
  {
    product: 'بخاخ جسم',
    productEn: 'Body mist',
    oilPercent: '١–٣٪',
    solvent: 'كحول + ماء + مرطّب',
    note: 'تركيز منخفض جداً؛ المادة القوية ممكن تبقى حادّة لو اتخطّت ٠٫٥٪.',
  },
  {
    product: 'زيت عطري للجسم',
    productEn: 'Perfume oil',
    oilPercent: '١٠٠٪ من زيوت الأساس',
    solvent: 'زيت جوجوبا أو كابريليك',
    note: 'بدون كحول؛ التقييم بيتغيّر لأن الجلد بيبطّئ التطاير وبيبرز القاعدة.',
  },
  {
    product: 'عطر صلب',
    productEn: 'Solid perfume',
    oilPercent: '١٥–٢٥٪',
    solvent: 'شمع + زبدة + زيت حامل',
    note: 'الحرارة بتغيّر القوام؛ اختبر في ٤٠° مدة أسبوعين قبل الإنتاج.',
  },
  {
    product: 'شمعة معطّرة',
    productEn: 'Scented candle',
    oilPercent: '٣–٨٪ من وزن الشمع',
    solvent: 'شمع نباتي أو معدني',
    note: 'الحساب على وزن الشمع مش على حجم العبوة؛ العطر المستخدم لازم يتحمّل الحرارة.',
  },
  {
    product: 'موزّع رائحة',
    productEn: 'Reed diffuser',
    oilPercent: '٥–١٥٪',
    solvent: 'مذيب بطيء التطاير',
    note: 'الكحول السريع بيخلص في أيام؛ استخدم قاعدة زيتية بتطلع الرائحة على مدى أسابيع.',
  },
  {
    product: 'صابون وشامبو',
    productEn: 'Wash-off',
    oilPercent: '٠٫٥–٢٪',
    solvent: 'داخل قاعدة المنتج',
    note: 'منتج بيتغسل، فالثبات مش مطلوب؛ الأهم ألا يتفاعل العطر مع القاعدة.',
  },
];

/** مرجع خامات للتدريب: العائلة والنوتة والجرعة الشائعة والثبات والسعر. */
export interface MaterialReference {
  nameAr: string;
  nameEn: string;
  familyId: string;
  note: 'قمة' | 'قلب' | 'قاعدة';
  /** جرعة شائعة كنسبة من مركز العطر. */
  dose: string;
  /** ثبات تقريبي على البطاقة بالساعات. */
  tenacity: string;
  /** فئة سعرية ١ (رخيص) إلى ٥ (نادر). */
  priceBand: number;
  origin: string;
  role: string;
  caution?: string;
}

export const MATERIAL_REFERENCE: MaterialReference[] = [
  { nameAr: 'برغموت', nameEn: 'Bergamot', familyId: 'citrus', note: 'قمة', dose: '٥–١٥٪', tenacity: '١–٢ ساعة', priceBand: 2, origin: 'إيطاليا', role: 'ناشر مشرق يفتح التركيبة', caution: 'صور غير منزوعة البرغاپتين ليها تحذير ضوئي — اقرأ البطاقة.' },
  { nameAr: 'ليمون', nameEn: 'Lemon', familyId: 'citrus', note: 'قمة', dose: '٣–١٠٪', tenacity: 'أقل من ساعة', priceBand: 1, origin: 'إيطاليا / إسبانيا', role: 'نضارة سريعة' },
  { nameAr: 'جريب فروت', nameEn: 'Grapefruit', familyId: 'citrus', note: 'قمة', dose: '٢–٨٪', tenacity: 'أقل من ساعة', priceBand: 2, origin: 'البرازيل', role: 'حمضية مرة نضيفة' },
  { nameAr: 'ماندرين', nameEn: 'Mandarin', familyId: 'citrus', note: 'قمة', dose: '٣–١٠٪', tenacity: '١–٢ ساعة', priceBand: 2, origin: 'إيطاليا', role: 'حمضية حلوة دافية' },
  { nameAr: 'نارنج', nameEn: 'Sweet orange', familyId: 'citrus', note: 'قمة', dose: '٥–١٥٪', tenacity: 'أقل من ساعة', priceBand: 1, origin: 'البرازيل / مصر', role: 'حجم ونضارة' },
  { nameAr: 'بيتيجرين', nameEn: 'Petitgrain', familyId: 'citrus', note: 'قمة', dose: '١–٥٪', tenacity: '٢–٣ ساعات', priceBand: 3, origin: 'باراغواي', role: 'حمضية خضراء بجسر للقلب' },
  { nameAr: 'نيرولي', nameEn: 'Neroli', familyId: 'floral', note: 'قمة', dose: '٠٫٥–٣٪', tenacity: '٣–٥ ساعات', priceBand: 4, origin: 'تونس / المغرب', role: 'زهرية مشرقة بدون ثقل' },
  { nameAr: 'ورد دمشقي', nameEn: 'Damask rose', familyId: 'floral', note: 'قلب', dose: '١–٥٪', tenacity: '٦–١٠ ساعات', priceBand: 4, origin: 'سوريا / بلغاريا / تركيا', role: 'قلب كلاسيكي وعمود فقري للأناقة' },
  { nameAr: 'ياسمين', nameEn: 'Jasmine', familyId: 'floral', note: 'قلب', dose: '١–٤٪', tenacity: '٦–١٠ ساعات', priceBand: 4, origin: 'الهند / مصر', role: 'قلب حيواني-زهري دافي' },
  { nameAr: 'زهر البرتقال', nameEn: 'Orange blossom', familyId: 'floral', note: 'قلب', dose: '٠٫٥–٣٪', tenacity: '٦–٨ ساعات', priceBand: 4, origin: 'تونس / المغرب', role: 'زهرية عسلية ذكية' },
  { nameAr: 'إيلنغ إيلنغ', nameEn: 'Ylang ylang', familyId: 'floral', note: 'قلب', dose: '٠٫٥–٣٪', tenacity: '٥–٨ ساعات', priceBand: 3, origin: 'مدغشقر', role: 'زهرية كريمية استوائية' },
  { nameAr: 'بنفسج (أوريس)', nameEn: 'Violet accord', familyId: 'floral', note: 'قلب', dose: '١–٤٪', tenacity: '٤–٦ ساعات', priceBand: 3, origin: 'تركيب', role: 'مسحوقي أنيق' },
  { nameAr: 'ميموزا', nameEn: 'Mimosa absolute', familyId: 'floral', note: 'قلب', dose: '٠٫٥–٢٪', tenacity: '٥–٧ ساعات', priceBand: 3, origin: 'فرنسا / المغرب', role: 'زهرية مسحوقية ناعمة' },
  { nameAr: 'خشب الصندل', nameEn: 'Sandalwood', familyId: 'woody', note: 'قاعدة', dose: '٢–٨٪', tenacity: '٢٤ ساعة+', priceBand: 4, origin: 'الهند / أستراليا', role: 'قاعدة كريمية تحمل القلب' },
  { nameAr: 'خشب الأرز', nameEn: 'Cedarwood', familyId: 'woody', note: 'قاعدة', dose: '١–٥٪', tenacity: '٢٤ ساعة+', priceBand: 2, origin: 'الولايات المتحدة / الصين', role: 'قاعدة جافة اقتصادية' },
  { nameAr: 'فيتيفر', nameEn: 'Vetiver', familyId: 'earthy', note: 'قاعدة', dose: '١–٥٪', tenacity: '٢٤ ساعة+', priceBand: 4, origin: 'هايتي / إندونيسيا', role: 'قاعدة أرضية ناضجة', caution: 'منشأ الحصاد بيغيّر الرائحة بشكل واضح.' },
  { nameAr: 'باتشولي', nameEn: 'Patchouli', familyId: 'earthy', note: 'قاعدة', dose: '١–٤٪', tenacity: '٢٤ ساعة+', priceBand: 3, origin: 'إندونيسيا', role: 'قاعدة ترابية حلوه بتثبّت الحمضيات' },
  { nameAr: 'طحلب البلوط', nameEn: 'Oakmoss', familyId: 'earthy', note: 'قاعدة', dose: '٠٫٥–٣٪', tenacity: '٢٤ ساعة+', priceBand: 4, origin: 'البحر المتوسط / فرنسا', role: 'قاعدة غابة كلاسيكية (تشيبر)', caution: 'من أكثر المواد اللي عليها حدود استخدام وتوسيم — ممنوع تتخطى بطاقة الدفعة.' },
  { nameAr: 'لبان', nameEn: 'Frankincense', familyId: 'incense', note: 'قاعدة', dose: '١–٤٪', tenacity: '٢٤ ساعة+', priceBand: 3, origin: 'عُمان / الصومال', role: 'قاعدة راتنجية مشرقة' },
  { nameAr: 'مرّ', nameEn: 'Myrrh', familyId: 'incense', note: 'قاعدة', dose: '٠٫٥–٢٪', tenacity: '٢٤ ساعة+', priceBand: 3, origin: 'الصومال / اليمن', role: 'قاعدة راتنجية مرة دافية' },
  { nameAr: 'لبان جاوي', nameEn: 'Benzoin', familyId: 'amber', note: 'قاعدة', dose: '١–٥٪', tenacity: '٢٤ ساعة+', priceBand: 3, origin: 'إندونيسيا / لاوس', role: 'حلاوة راتنجية ومثبّت طبيعي' },
  { nameAr: 'لابدانوم', nameEn: 'Labdanum', familyId: 'amber', note: 'قاعدة', dose: '١–٤٪', tenacity: '٢٤ ساعة+', priceBand: 4, origin: 'إسبانيا / المغرب', role: 'عنبر دافي عميق' },
  { nameAr: 'فانيليا', nameEn: 'Vanilla', familyId: 'amber', note: 'قاعدة', dose: '٢–٨٪', tenacity: '٢٤ ساعة+', priceBand: 3, origin: 'مدغشقر / أوغندا', role: 'حلاوة دافية ومثبّت' },
  { nameAr: 'بلسان البيرو', nameEn: 'Peru balsam', familyId: 'amber', note: 'قاعدة', dose: '١–٣٪', tenacity: '٢٤ ساعة+', priceBand: 3, origin: 'السلفادور', role: 'راتنج حلو كثيف', caution: 'من المواد اللي بتتطلب إفصاح على البطاقة.' },
  { nameAr: 'مسك نباتي', nameEn: 'Vegetal musk', familyId: 'musky', note: 'قاعدة', dose: '٢–٨٪', tenacity: '٢٤ ساعة+', priceBand: 3, origin: 'تركيب', role: 'دفء ونعومة على الجلد' },
  { nameAr: 'مسك أبيض (جزيء)', nameEn: 'White musk molecule', familyId: 'musky', note: 'قاعدة', dose: '٥–١٥٪', tenacity: '٢٤ ساعة+', priceBand: 2, origin: 'تركيب', role: 'انتشار نضيف وسعر معقول' },
  { nameAr: 'كافور', nameEn: 'Camphor', familyId: 'camphor', note: 'قمة', dose: '٠٫١–١٪', tenacity: '١ ساعة', priceBand: 1, origin: 'تركيب', role: 'لمسة باردة (جرعة دقيقة)' },
  { nameAr: 'أوكالبتوس', nameEn: 'Eucalyptus', familyId: 'camphor', note: 'قمة', dose: '٠٫٥–٣٪', tenacity: '١–٢ ساعة', priceBand: 1, origin: 'أستراليا / الصين', role: 'انفتاح بارد منعش' },
  { nameAr: 'لافندر', nameEn: 'Lavender', familyId: 'herbal', note: 'قمة', dose: '٣–١٠٪', tenacity: '٢–٤ ساعات', priceBand: 2, origin: 'فرنسا / بلغاريا', role: 'عشبي نظيف كلاسيكي' },
  { nameAr: 'إكليل الجبل', nameEn: 'Rosemary', familyId: 'herbal', note: 'قمة', dose: '٠٫٥–٣٪', tenacity: '٢ ساعة', priceBand: 2, origin: 'تونس / إسبانيا', role: 'عشبي حاد ومنشّط' },
  { nameAr: 'مرمرية', nameEn: 'Clary sage', familyId: 'herbal', note: 'قلب', dose: '١–٤٪', tenacity: '٤ ساعات', priceBand: 2, origin: 'فرنسا / روسيا', role: 'عشبي أمبري بجسر للقاعدة' },
  { nameAr: 'مريمية', nameEn: 'Sage', familyId: 'herbal', note: 'قلب', dose: '٠٫٥–٢٪', tenacity: '٣ ساعات', priceBand: 2, origin: 'البحر المتوسط', role: 'عشبي جاف' },
  { nameAr: 'حبهان', nameEn: 'Cardamom', familyId: 'spicy', note: 'قمة', dose: '٠٫٥–٣٪', tenacity: '٣ ساعات', priceBand: 3, origin: 'غواتيمالا / الهند', role: 'توابل خضراء لامعة' },
  { nameAr: 'قرنفل', nameEn: 'Clove', familyId: 'spicy', note: 'قلب', dose: '٠٫٢–١٪', tenacity: '٨ ساعات', priceBand: 2, origin: 'مدغشقر / إندونيسيا', role: 'توابل دافية قوية', caution: 'مادة عالية الحساسية — الجرعة والتوسيم إلزامي.' },
  { nameAr: 'قرفة', nameEn: 'Cinnamon', familyId: 'spicy', note: 'قلب', dose: '٠٫٢–١٪', tenacity: '٦ ساعات', priceBand: 2, origin: 'سريلانكا / الصين', role: 'توابل حلوة دافية', caution: 'قوية على الجلد — لازم إفصاح ومراجعة الحد.' },
  { nameAr: 'زنجبيل', nameEn: 'Ginger', familyId: 'spicy', note: 'قمة', dose: '٠٫٥–٣٪', tenacity: '٣ ساعات', priceBand: 2, origin: 'الصين / نيجيريا', role: 'توابل منعشة' },
  { nameAr: 'فلفل أسود', nameEn: 'Black pepper', familyId: 'spicy', note: 'قمة', dose: '٠٫٥–٢٪', tenacity: '٢ ساعة', priceBand: 3, origin: 'الهند', role: 'حدّة جافة تفتح القاعدة' },
  { nameAr: 'أناناس', nameEn: 'Pineapple accord', familyId: 'fruity', note: 'قمة', dose: '١–٣٪', tenacity: '١ ساعة', priceBand: 2, origin: 'تركيب', role: 'فاكهي استوائي مشرق' },
  { nameAr: 'تفاح أخضر', nameEn: 'Green apple', familyId: 'fruity', note: 'قمة', dose: '١–٤٪', tenacity: '١ ساعة', priceBand: 2, origin: 'تركيب', role: 'فاكهي نضيف مقبول' },
  { nameAr: 'خوخ', nameEn: 'Peach', familyId: 'fruity', note: 'قلب', dose: '١–٤٪', tenacity: '٣ ساعات', priceBand: 3, origin: 'تركيب', role: 'فاكهي مخملي' },
  { nameAr: 'تين', nameEn: 'Fig', familyId: 'fruity', note: 'قلب', dose: '١–٣٪', tenacity: '٣ ساعات', priceBand: 3, origin: 'تركيب / فرنسا', role: 'فاكهي أخضر لبني' },
  { nameAr: 'جوز الهند', nameEn: 'Coconut', familyId: 'fruity', note: 'قاعدة', dose: '١–٤٪', tenacity: '٨ ساعات', priceBand: 2, origin: 'تركيب', role: 'قاعدة كريمية' },
  { nameAr: 'كراميل', nameEn: 'Caramel', familyId: 'amber', note: 'قاعدة', dose: '١–٤٪', tenacity: '٨ ساعات', priceBand: 2, origin: 'تركيب', role: 'حلاوة دافيّة' },
  { nameAr: 'قهوة محمّصة', nameEn: 'Roasted coffee', familyId: 'leather', note: 'قاعدة', dose: '٠٫٥–٣٪', tenacity: '١٢ ساعة', priceBand: 3, origin: 'البرازيل / إثيوبيا', role: 'تغميق جاف' },
  { nameAr: 'جلد / شمواه', nameEn: 'Suede accord', familyId: 'leather', note: 'قلب', dose: '١–٥٪', tenacity: '٢٤ ساعة', priceBand: 3, origin: 'تركيب', role: 'جلدي ناعم أنيق' },
  { nameAr: 'عود', nameEn: 'Oud accord', familyId: 'woody', note: 'قاعدة', dose: '٠٫٥–٢٪', tenacity: '٢٤ ساعة+', priceBand: 5, origin: 'الهند / كمبوديا', role: 'قاعدة نادرة عالية الكثافة', caution: 'قوي جداً وسعره عالي — جرعة صغيرة ومسجّلة.' },
  { nameAr: 'ألدهيدات شحمية', nameEn: 'Fatty aldehydes', familyId: 'aldehydic', note: 'قمة', dose: '٠٫٢–١٪', tenacity: '٤–٦ ساعات', priceBand: 2, origin: 'تركيب', role: 'لمعة صابونية كلاسيكية' },
  { nameAr: 'جزيء بحري', nameEn: 'Marine molecule', familyId: 'marine', note: 'قلب', dose: '١–٥٪', tenacity: '٨ ساعات', priceBand: 3, origin: 'تركيب', role: 'إحساس هواء البحر' },
  { nameAr: 'إيثانول عطري', nameEn: 'Perfumery ethanol 96%', familyId: 'solvent', note: 'قاعدة', dose: 'المتبقي من العبوة', tenacity: '—', priceBand: 1, origin: 'مصادر متعددة', role: 'مذيب حامل للرائحة', caution: 'لازم يكون خالي من التغيير وغير مُنكّه، ومعاه وثيقة سلامة.' },
];

/** المواد اللي لازم تتكتب على البطاقة عند حدود معينة (قائمة الإفصاح). */
export interface AllergenEntry {
  nameAr: string;
  nameEn: string;
  whereFound: string;
}

export const ALLERGEN_WATCHLIST: AllergenEntry[] = [
  { nameAr: 'ألفا-إيزو ميثيل أيونون', nameEn: 'alpha-Isomethyl ionone', whereFound: 'أكوردات بنفسج وورد صناعية' },
  { nameAr: 'أميل سينامال', nameEn: 'Amyl cinnamal', whereFound: 'ياسمين صناعي وقواعد زهرية' },
  { nameAr: 'كحول أميل سيناميل', nameEn: 'Amylcinnamyl alcohol', whereFound: 'زهور وأخشاب صناعية' },
  { nameAr: 'كحول أنيسيل', nameEn: 'Anisyl alcohol', whereFound: 'أكوردات فانيليا وزهور' },
  { nameAr: 'كحول بنزيل', nameEn: 'Benzyl alcohol', whereFound: 'مذيبات راتنجية وحفظ' },
  { nameAr: 'بنزيل بنزوات', nameEn: 'Benzyl benzoate', whereFound: 'مثبّت شائع في القواعد' },
  { nameAr: 'بنزيل سينامات', nameEn: 'Benzyl cinnamate', whereFound: 'بلسمي راتنجي' },
  { nameAr: 'بنزيل ساليسيلات', nameEn: 'Benzyl salicylate', whereFound: 'مثبّت زهري' },
  { nameAr: 'بوتيل فينيل ميثيل بروبيونال', nameEn: 'Butylphenyl methylpropional', whereFound: 'زهور صناعية (زنبق الوادي) — قيد تدريجي في أسواق كثيرة' },
  { nameAr: 'سينامال', nameEn: 'Cinnamal', whereFound: 'قرفة وأكوردات توابل' },
  { nameAr: 'كحول سيناميل', nameEn: 'Cinnamyl alcohol', whereFound: 'توابل وبلسم' },
  { nameAr: 'سيترال', nameEn: 'Citral', whereFound: 'ليمون وليمون جراس' },
  { nameAr: 'سيترونيلول', nameEn: 'Citronellol', whereFound: 'ورد وبلارجونيوم' },
  { nameAr: 'كومارين', nameEn: 'Coumarin', whereFound: 'فوجير وتونكا' },
  { nameAr: 'أوجينول', nameEn: 'Eugenol', whereFound: 'قرنفل وقرفة' },
  { nameAr: 'مستخلص الطحلب الشجري', nameEn: 'Treemoss extract', whereFound: 'قواعد تشيبر' },
  { nameAr: 'مستخلص طحلب البلوط', nameEn: 'Oakmoss extract', whereFound: 'قواعد تشيبر وفوجير' },
  { nameAr: 'فارنيسول', nameEn: 'Farnesol', whereFound: 'زهور بيضاء وميموزا' },
  { nameAr: 'جيرانيول', nameEn: 'Geraniol', whereFound: 'ورد وبلارجونيوم' },
  { nameAr: 'هكسيل سينامال', nameEn: 'Hexyl cinnamal', whereFound: 'ياسمين صناعي' },
  { nameAr: 'هيدروكسي سيترونيلال', nameEn: 'Hydroxycitronellal', whereFound: 'زنبق الوادي وزهور صناعية' },
  { nameAr: 'هيدروكسي إيزو هكسيل ٣-سيكلوهكسين كاربوكسالدهيد', nameEn: 'Hydroxyisohexyl 3-cyclohexene carboxaldehyde', whereFound: 'زنبق الوادي (ليليال سابقاً)' },
  { nameAr: 'إيزو أوجينول', nameEn: 'Isoeugenol', whereFound: 'قرنفل وأكوردات توابل' },
  { nameAr: 'ليمونين', nameEn: 'Limonene', whereFound: 'كل الحمضيات تقريباً' },
  { nameAr: 'لينالول', nameEn: 'Linalool', whereFound: 'لافندر وبرغموت وزهور' },
  { nameAr: 'ميثيل ٢-أوكتينوات', nameEn: 'Methyl 2-octynoate', whereFound: 'أكوردات خضراء (جرعات دقيقة)' },
];

/** حقول بطاقة الخطر (التوسيم) اللي لازم تظهر على عبوة المنتج. */
export interface HazardLabelField {
  field: string;
  example: string;
  why: string;
}

export const HAZARD_LABEL_FIELDS: HazardLabelField[] = [
  { field: 'رمز الخطر', example: 'لهب / تعجّب / علامة تعجّب حسب تصنيف المنتج', why: 'الرمز بيقول للعميل إيه نوع الخطر قبل ما يقرا أي كلام.' },
  { field: 'كلمة التحذير', example: '«تحذير» أو «خطر» حسب شدة التصنيف', why: 'كلمة واحدة بتفرّق بين منتج مزعج ومنتج خطر.' },
  { field: 'عبارة الخطر', example: '«سائل وغاز سريع الاشتعال» أو «قد يسبب تهيّجاً جلدياً»', why: 'بتوصف الخطر نفسه بلغة موحّدة.' },
  { field: 'عبارات الاحتياط', example: '«يُحفظ بعيداً عن الحرارة» / «يُلبس قفاز» / «يُغسل اليد بعد الاستخدام»', why: 'الحماية عملية، مش نصيحة عامة.' },
  { field: 'هوية المكوّن', example: 'اسم المادة الخطرة أو مزيج العطر بنسبته', why: 'لازم اللي بيقرا يعرف المادة اللي عليها التحذير.' },
  { field: 'الكمية الصافية', example: '٥٠ مل / ١٠٠ مل', why: 'الكمية أساس المقارنة السعرية وأساس حدود النقل.' },
  { field: 'الدفعة والتاريخ', example: 'رقم دفعة + تاريخ إنتاج وانتهاء', why: 'بدونهم مفيش تتبّع ولا استدعاء ممكن.' },
  { field: 'جهة التصنيع والتواصل', example: 'اسم المصنّع أو المستورد ووسيلة تواصل', why: 'الجهة المسؤولة لازم تكون مكتوبة، مش مخفية.' },
];

/** مصفوفة فحص الجودة قبل طرح أي دفعة. */
export interface QcTest {
  test: string;
  method: string;
  frequency: string;
  pass: string;
}

export const QC_TEST_MATRIX: QcTest[] = [
  { test: 'الرائحة (فحص حسّي)', method: 'بلاتر + مقارنة مع عيّنة مرجعية محفوظة', frequency: 'كل دفعة', pass: 'داخل مدى مقبول من العيّنة المرجعية' },
  { test: 'اللون والصفاء', method: 'مشاهدة في أنبوب زجاجي على ضوء أبيض', frequency: 'كل دفعة', pass: 'مطابق للون المعتمد، بلا عكارة' },
  { test: 'الكثافة النوعية', method: 'مخبار مدرّج أو مقياس كثافة', frequency: 'كل دفعة', pass: 'داخل ±٠٫٠١ من القيمة المعتمدة' },
  { test: 'معامل الانكسار', method: 'مقياس انكسار عند حرارة ثابتة', frequency: 'كل دفعة', pass: 'داخل نطاق المادة' },
  { test: 'نسبة الكحول', method: 'حساب بالوزن قبل الخلط + تحقق بعد الخلط', frequency: 'كل دفعة', pass: 'مطابقة للتركيز المعتمد ±١٪' },
  { test: 'الثبات الحراري', method: '٤٠° مدة ٤ أسابيع + دورة ٤° ليلاً', frequency: 'كل تركيبة جديدة', pass: 'بلا تغيّر لون أو رائحة أو عكارة' },
  { test: 'التوافق مع العبوة', method: 'تعبئة عيّنة في العبوة الفعلية وقلبها أسبوعين', frequency: 'مع كل مورّد عبوة جديد', pass: 'بلا انتفاخ أو تسريب أو تآكل' },
  { test: 'التعبئة والوزن', method: 'وزن ١٠ عبوات عشوائية', frequency: 'كل تشغيلة', pass: 'داخل الحد المسموح ±٢٪' },
  { test: 'أداء البخّاخ', method: '١٠٠ بخّة على ورق ترشيح وعدّ', frequency: 'كل مورّد جديد', pass: 'رشّ متساوٍ بلا تقطيع أو تسريب' },
  { test: 'العيّنة المحفوظة', method: 'تخزين عبوة من كل دفعة في مكان مظلم بارد', frequency: 'كل دفعة', pass: 'محفوظة ٢٤ شهراً على الأقل للمقارنة' },
];

/** مجالات الممارسة المهنية اللي المنهج بيعلمها، والوثيقة اللي بتثبتها. */
export interface ProfessionalStandard {
  area: string;
  requirement: string;
  evidence: string;
}

export const PROFESSIONAL_STANDARDS: ProfessionalStandard[] = [
  { area: 'سلامة المواد', requirement: 'ملف سلامة لكل مادة قبل أول استخدام، ومراجعة تاريخه.', evidence: 'ملف لكل مادة + سجل مراجعة.' },
  { area: 'حدود الاستخدام', requirement: 'حدود الاستخدام المعلنة لكل مادة تُطبَّق على أسوأ فئة منتج بتنتجه.', evidence: 'جدول حدود معتمد ومُحدَّث.' },
  { area: 'الإفصاح عن المواد الحسّاسة', requirement: 'كل مادة في قائمة الإفصاح تُكتب على البطاقة لو عدّت الحد المعلن.', evidence: 'بطاقة مطبوعة + حساب النسب من الفورمولا.' },
  { area: 'توسيم الخطر', requirement: 'بطاقة الخطر كاملة قبل تداول أي عبوة.', evidence: 'ملف تصميم البطاقة + عيّنة مطبوعة.' },
  { area: 'التتبّع', requirement: 'كل عبوة مربوطة بدفعة ومادة خام ومورّد.', evidence: 'سجل دفعات + أرقام مورّدين.' },
  { area: 'النظافة والتصنيع', requirement: 'فصل مناطق الوزن والتعبئة، وأدوات مخصّصة، وتنظيف موثّق.', evidence: 'جدول تنظيف موقّع.' },
  { area: 'الجودة', requirement: 'فحص كل دفعة قبل الطرح ومقارنتها بعيّنة مرجعية.', evidence: 'ورقة فحص دفعة.' },
  { area: 'الثبات والتوافق', requirement: 'اختبار حراري وتوافق عبوة قبل أول إنتاج تجاري.', evidence: 'تقرير ثبات مصوّر.' },
  { area: 'الادعاءات التجارية', requirement: 'لا وعود علاجية ولا نسب «أصلية» لعلامة تانية ولا ادعاء اعتماد.', evidence: 'مراجعة نص البطاقة والحملة.' },
  { area: 'التخزين', requirement: 'مكان بارد مظلم بعيد عن المواد الغذائية، وعبوات مغلقة.', evidence: 'صورة المكان + سجل حرارة.' },
  { area: 'النقل', requirement: 'تصنيف العبوات ووسمها قبل الشحن، وتوثيق أي مادة خطرة.', evidence: 'أوراق شحن + تصنيف.' },
  { area: 'الاحتفاظ بالسجلات', requirement: 'الاحتفاظ بملفات الدفعات والسلامة للمدة اللي يفرضها السوق.', evidence: 'أرشيف رقمي + نسخة احتياطية.' },
];

/** سلّم مهارات التقييم: من أول شمّة لحكم مكتوب. */
export interface SkillLevel {
  level: number;
  name: string;
  can: string;
  test: string;
}

export const SKILL_LADDER: SkillLevel[] = [
  { level: 1, name: 'يتعرّف', can: 'يميّز عائلة عطرية من واحدة تانية بمساعدة الكلمات.', test: 'يصنّف ٥ عيّنات على ٣ عائلات بدقة ٤ من ٥.' },
  { level: 2, name: 'يوصف', can: 'يكتب وصفاً بثلاث كلمات + نوتة + شدة.', test: 'بطاقة وصف لعشر عيّنات بلا كلمات عامة.' },
  { level: 3, name: 'يقارن', can: 'يعمل مقارنة عمياء ويحدد الاختلاف الأساسي.', test: 'يميّز نسختين متشابهتين ويشرح الفرق.' },
  { level: 4, name: 'يبني', can: 'يبني أكورد بوظائف محددة ويعدّله بناءً على تقييم.', test: 'أكورد بـ٥ مواد + نسختين معدّلتين.' },
  { level: 5, name: 'يحكم', can: 'يدي حكم قبول/رفض مكتوب لدفعة، بأسباب ومراجع.', test: 'ورقة حكم على ٣ عيّنات مع توصية إنتاج.' },
];

/** مسارات العمل اللي المنهج بيجهّز لها. */
export interface CareerTrack {
  track: string;
  role: string;
  skills: string[];
  portfolio: string;
}

export const CAREER_TRACKS: CareerTrack[] = [
  {
    track: 'معمل وتركيب',
    role: 'مساعد معمل / فنّي تركيب',
    skills: ['وزن دقيق بالمحاليل', 'قراءة فورمولا', 'تنظيف وتوثيق', 'تعبئة وتغليف'],
    portfolio: 'دفتر أوزان كامل لخمس تركيبات + سجل نظافة.',
  },
  {
    track: 'تقييم وتطوير',
    role: 'مساعد تقييم عطور',
    skills: ['وصف بلا كلمات عامة', 'مقارنة عمياء', 'تقييم ثبات وانتشار', 'كتابة تقرير تقييم'],
    portfolio: '٢٠ بطاقة وصف + ٣ تقارير مقارنة.',
  },
  {
    track: 'إنتاج وجودة',
    role: 'مسؤول جودة صغير',
    skills: ['فحص دفعة', 'عيّنة مرجعية', 'تقرير ثبات', 'تتبّع وتوثيق'],
    portfolio: 'مصفوفة فحص مطبّقة على دفعتين + تقرير ثبات.',
  },
  {
    track: 'تجارة وعلامة',
    role: 'أخصائي منتج / علامة',
    skills: ['تسعير وتكلفة', 'كتابة بطاقة بلا ادعاءات', 'اختيار موردين', 'قراءة أرقام البيع'],
    portfolio: 'ملف منتج كامل: فورمولا + تكلفة + بطاقة + خطة إطلاق.',
  },
];

/** مسارات اعتماد المدرسة (داخلية). */
export interface CredentialTrack {
  id: string;
  name: string;
  hours: string;
  requires: string[];
  assessment: string;
}

export const CREDENTIAL_TRACKS: CredentialTrack[] = [
  {
    id: 'cred-foundation',
    name: 'أساسيات شام',
    hours: '٣٠–٤٠ ساعة دراسة',
    requires: ['الوحدات ١–٣', '٨ تدريبات مكتوبة', 'ورقة تقييم عيّنة واحدة'],
    assessment: 'مراجعة نهائية من ٢٠ سؤالاً بدرجة ٨٠٪ أو أكثر.',
  },
  {
    id: 'cred-practice',
    name: 'ممارس شام',
    hours: '٦٠–٨٠ ساعة دراسة',
    requires: ['كل الوحدات', 'بطاقة مادة كاملة لـ١٠ مواد', 'مشروع تخرج ٨ خطوات', 'تقرير ثبات'],
    assessment: 'مشروع مُقيَّم بدرجة ٨٠٪ + مقابلة شفهية ١٥ دقيقة.',
  },
  {
    id: 'cred-atelier',
    name: 'معمل شام',
    hours: '١٢٠ ساعة تدريب',
    requires: ['تراكمي الممارس', '٣ تركيبات تجارية', 'ملف جودة كامل', 'ملف منتج للسوق'],
    assessment: 'لجنة داخلية: ملف + عيّنات مُعمّاة + خطة إنتاج.',
  },
];

/**
 * تنويه الشهادة: منهج شام شهادة **داخلية** للمنصة.
 * مفيش أي جهة خارجية بتعتمدها، وأي حد يقول غير كده بيضرّ الطالب.
 */
export const CREDENTIAL_NOTE = {
  ar: 'شهادات المدرسة داخلية من منصة شام: بتوثّق إنك خلّصت المنهج والتدريبات بدرجة مقبولة، وهي وسيلة تعلّم وتقييم ذاتي. مش شهادة معتمدة من جهة خارجية، ومش بديل عن أي ترخيص أو تدريب رسمي بيفرضه السوق اللي هتشتغل فيه، والحدود النهائية للاستخدام بتتحدد من شهادة تحليل الدفعة والوثائق الرسمية.',
  en: 'Sham certificates are internal to the platform: they record that you finished the curriculum and drills at an acceptable score. They are not accredited by any external body, they are not a substitute for any licence or official training required by your market, and final usage limits always come from the batch certificate and official documents.',
};
