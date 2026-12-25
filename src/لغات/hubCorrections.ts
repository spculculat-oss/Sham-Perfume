import type { LText } from './localize';

/**
 * Showcase card texts that claimed more than the project can show (certified, exact, encrypted, cloud sync, growth
 * figures…). Each entry replaces the WHOLE field, in every language pack: a language without its own corrected text
 * shows the English one, never the old claim. Add to this file instead of editing 45 packs.
 */
type Fields = Record<string, LText>;
const T = (ar: string, en: string): LText => ({ ar, en });

export const PORTAL_CORRECTIONS: Record<string, Fields> = {
  portal_concentration: { subtitle: T('حساب حجم ووزن كل مكوّن حسب الكثافة التي تكتبها', 'Volume and weight of each ingredient from the density you enter'), badge: T('زجاجة {v} مل', '{v} ml bottle') },
  portal_news: { subtitle: T('أخبار مجمّعة من مواقع خارجية مع اسم المصدر', 'News gathered from other sites, with the source named'), badge: T('أخبار بمصادرها', 'Sourced news') },
  portal_raw_materials: { badge: T('خامات بأرقام CAS', 'Materials with CAS numbers') },
  portal_pyramid: { subtitle: T('هرم من ثلاث طبقات وتصوّر تقريبي لما بعد الرش', 'A three-tier pyramid and an approximate after-spray scenario') },
  portal_alcohol: { subtitle: T('حساب كمية الماء المقطّر للوصول للتركيز المطلوب', 'How much distilled water reaches the strength you want'), badge: T('مثال: 96% إلى 80%', 'Example: 96% to 80%') },
  portal_library: { subtitle: T('حفظ على جهازك وطباعة بطاقات التصنيع', 'Saved on your device, with printable production cards') },
  portal_maceration_simulator: { subtitle: T('تاريخ متوقع لنهاية التعتيق حسب يوم البدء والأيام التي تحددها', 'An expected end date from your start day and planned days'), badge: T('موعد تخطيطي', 'Planning date') },
  portal_privacy: { title: T('بياناتك وخصوصيتك', 'Your data and privacy'), subtitle: T('وصفاتك محفوظة في متصفحك، ويمكنك تصديرها أو مسحها', 'Formulas stay in your browser; export or erase them any time'), badge: T('حفظ محلي', 'Stored locally') },
};

const SAMPLE = { badge: T('مثال توضيحي', 'Illustrative sample'), metric: T('ليس خبرًا', 'Not a news item'), timestamp: T('يظهر عند تعذّر تحميل الأخبار', 'Shown when news cannot load') };

export const NEWS_CORRECTIONS: Record<string, Fields> = {
  'portal_concentration:c2': { metric: T('تقدير للتجربة', 'Estimate to test'), description: T('فترة شائعة في الورش. راقب الرائحة والصفاء، وعدّل المدة حسب نتيجتك.', 'A common workshop period. Check smell and clarity, and adjust to your own result.') },
  'portal_concentration:c3': { title: T('الوزن يعتمد على كثافة الخامة', 'Weight depends on the material’s density'), description: T('القيم الافتراضية للكثافة تقديرات. اكتب كثافة المورّد لتحصل على وزن أدق.', 'The default densities are estimates. Enter the supplier’s density for a better weight.'), metric: T('كثافة تقديرية', 'Estimated density'), timestamp: T('ملاحظة حساب', 'Calculation note') },
  'portal_news:n1': SAMPLE, 'portal_news:n2': SAMPLE, 'portal_news:n3': SAMPLE, 'portal_news:n4': SAMPLE,
  'portal_raw_materials:m1': { metric: T('خامة مرتفعة السعر', 'A high-priced material') },
  'portal_raw_materials:m2': { description: T('خامتان بطيئتا التبخر تُستخدمان كقاعدة. مدة الثبات تختلف حسب التركيبة والبشرة.', 'Two slow-evaporating materials used as a base. Longevity varies with the formula and skin.') },
  'portal_raw_materials:m3': { metric: T('راجع مستند المورّد', 'Check the supplier’s document'), description: T('نوع مخفّض الفوروكومارين المرتبط بالتحسس الضوئي. اطلب من المورّد ما يثبت ذلك للدفعة.', 'A type with reduced furocoumarins, which are linked to phototoxicity. Ask the supplier for proof for your batch.') },
  'portal_pyramid:p0': { metric: T('تصوّر تقريبي', 'Approximate scenario'), timestamp: T('محاكاة تعليمية', 'Teaching simulation') },
  'portal_pyramid:p1': { metric: T('نقطة بداية', 'A starting point'), description: T('توزيع شائع للبداية. جرّب وعدّل حسب الروائح التي تختارها.', 'A common starting split. Test it and adjust to the notes you choose.') },
  'portal_pyramid:p2': { timestamp: T('هرمك الحالي', 'Your current pyramid') },
  'portal_pyramid:p3': { description: T('ترتيب تقريبي للنوتات من الأسرع تبخرًا إلى الأبطأ.', 'An approximate order of notes from fastest to slowest evaporation.'), metric: T('ترتيب تقريبي', 'Approximate order') },
  'portal_alcohol:a1': { title: T('استخدم كحولًا إيثيليًا مخصصًا للعطور، ولا تستخدم الميثانول', 'Use perfumery-grade ethanol, never methanol'), description: T('الميثانول سام ولا يُستخدم على الجلد. اطلب من المورّد شهادة تحليل الكحول.', 'Methanol is toxic and must not be used on skin. Ask the supplier for the alcohol’s certificate of analysis.'), metric: T('بدون ميثانول', 'No methanol'), badge: T('سلامة', 'Safety') },
  'portal_alcohol:a4': { badge: T('تركيز شائع', 'A common strength'), metric: T('للتجربة', 'To test') },
  'portal_guide:g1': { title: T('من 21 إلى 45 يومًا مدة تعتيق شائعة', '21 to 45 days is a common aging period'), metric: T('مكان بارد ومظلم', 'Cool, dark place'), timestamp: T('ممارسة شائعة', 'Common practice') },
  'portal_guide:g2': { title: T('التبريد قبل الترشيح يساعد على صفاء المزيج', 'Chilling before filtering helps clarity') },
  'portal_guide:g3': { metric: T('مقارنة تعليمية', 'Teaching comparison') },
  'portal_maceration_simulator:m1': { badge: T('التاريخ المتوقع', 'Expected date'), title: T('تاريخ متوقع حسب يوم البدء وعدد الأيام', 'Expected date from your start day and number of days'), description: T('حدد يوم المزج وعدد الأيام ليظهر الموعد في التقويم. النضج الفعلي تحدده بالشم والتجربة.', 'Set the mixing day and number of days to see the date. Real maturity is judged by smelling and testing.'), metric: T('حساب تقويم', 'Calendar maths'), timestamp: T('للتخطيط', 'For planning') },
  'portal_library:lib2': { title: T('طباعة بطاقة التصنيع', 'Print the production card'), description: T('بطاقة جاهزة للطباعة فيها كميات الزيت والكحول والماء وبيانات ورشتك. ليست شهادة أو موافقة رسمية.', 'A printable card with oil, alcohol and water amounts and your workshop details. It is not a certificate or official approval.') },
  'portal_library:lib3': { badge: T('الحفظ على الجهاز', 'Stored on your device'), title: T('وصفاتك محفوظة في هذا المتصفح', 'Your formulas are saved in this browser'), description: T('لا تنتقل تلقائيًا لجهاز آخر، ومسح بيانات المتصفح يحذفها. صدّر نسخة احتياطية.', 'They do not move to another device by themselves, and clearing browser data deletes them. Export a backup.'), metric: T('حفظ محلي', 'Local storage') },
  'portal_concentration:c4': { badge: T('اقتراح حسب مناخ بلدك', 'Suggestion for your climate'), title: T('{flag} {country}', '{flag} {country}'), description: T('تركيز مقترح للتجربة: {rc}%. الثبات الفعلي يختلف حسب الخامة والبشرة.', 'Suggested strength to test: {rc}%. Real longevity varies with the material and skin.'), timestamp: T('حسب إعداد البلد', 'From your country setting') },
  'portal_costing:co1': { description: T('تكلفة القطعة بعملة {cur} من الأسعار التي تكتبها.', 'Cost per bottle in {cur}, from the prices you enter.'), timestamp: T('للتخطيط', 'For planning') },
  'portal_country:cnt3': { metric: T('يمكنك تغييره يدويًا', 'You can change it by hand'), timestamp: T('اقتراح تلقائي', 'Automatic suggestion') },
  'portal_country:cnt2': { description: T('العنوان الذي كتبته: {street}. يُستخدم في بطاقات التصنيع والشحن.', 'The address you entered: {street}. Used on production cards and shipping.') },
  'portal_country:cnt4': { metric: T('اقتراح حسب المناخ', 'Climate suggestion') },
  'portal_privacy:pr1': { badge: T('الوصفات', 'Formulas'), title: T('وصفاتك تبقى في متصفحك', 'Your formulas stay in your browser'), metric: T('حفظ محلي', 'Local storage'), description: T('الحاسبات الأساسية تعمل على جهازك. الأسئلة التي ترسلها للمساعد تنتقل إلى الخادم للرد عليها.', 'The main calculators run on your device. Questions you send to the assistant go to the server to be answered.'), timestamp: T('خصوصية', 'Privacy') },
  'portal_privacy:pr3': { description: T('وصفاتك محفوظة في متصفحك بدون تشفير إضافي.', 'Your formulas are stored in your browser without extra encryption.') },
  'portal_privacy:pr4': { title: T('تنزيل ملف JSON فيه وصفاتك', 'Download a JSON file of your formulas'), description: T('احتفظ به في مكان خاص، فالملف غير مشفّر.', 'Keep it somewhere private; the file is not encrypted.') },
  'portal_privacy:pr2': { metric: T('من هذا المتصفح', 'From this browser'), title: T('امسح بياناتك المحفوظة', 'Erase your stored data'), badge: T('مسح البيانات', 'Erase data'), description: T('نزّل نسخة احتياطية أو امسح بياناتك المحفوظة في هذا المتصفح.', 'Download a backup or erase the data stored in this browser.'), timestamp: T('تحكّم كامل منك', 'You are in control') },
};

/** Returns a copy of the merged pack with the corrected fields. Every other field stays as it was. */
export function withCorrections<P extends Record<string, object>>(pack: P, corrections: Record<string, Fields>): P {
  const out: Record<string, object> = { ...pack };
  for (const [key, fields] of Object.entries(corrections)) if (out[key]) out[key] = { ...out[key], ...fields };
  return out as P;
}
