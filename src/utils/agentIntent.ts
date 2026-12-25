const REAL_PHOTO = /(?:صورة\s+(?:حقيقية|حقيقيه|أصلية|اصلية|أرشيفية|ارشيفيه|فوتوغرافية)|لقطة\s+(?:حقيقية|حقيقيه)|تصوير\s+(?:حقيقي|فوتوغرافي)|\b(?:real|actual|archival)\s+(?:photo|photograph)\b)/iu;
const IMAGE_CREATE = /(?:ارسم|ارسمل(?:ي|ه)|رسمة|رسم(?:ه)?|صمم(?:\s+لي)?\s+(?:صورة|صور|بوستر|ملصق|شعار)|انشئ\s+(?:صورة|صور)|اعمل\s+(?:صورة|صور)|اعمللي\s+صورة|ولد\s+(?:صورة|صور)|توليد\s+(?:صورة|صور)|عايزك\s+(?:تعمل|تعملي|تنشئ|ترسم|تصمم)\s+(?:لي\s+)?(?:صورة|صوره|صور|بوستر|شعار)|(?:عايز|عاوز|محتاج|محتاجة|ممكن)\s+(?:منك\s+)?(?:تعمل|تعملي|تنشئ|ترسم|تصمم|صورة|صوره|صور|بوستر|شعار)(?:\s+(?:لي\s+)?(?:صورة|صوره|صور|بوستر|شعار))?|صورة\s+(?:كرتونية|واقعية|سينمائية|ثلاثية|فنية)|\b(?:generate|create|draw|render)\s+(?:me\s+)?(?:an?\s+)?(?:[\p{L}\p{N}-]+\s+){0,5}(?:image|picture|illustration|poster|logo)\b|\bmake\s+(?:me\s+)?(?:an?\s+)?image\b)/iu;
const IMAGE_EDIT = /(?:عدل|عدّل|تعديل|غير|غيّر|امسح|احذف|شيل|ازيل|أزل|إزالة|بدل|بدّل|اضف|أضف|زود|زوّد|خلي|خلّي|حوّل|تحويل|حسّن|حسن|رتب|رتّب|\b(?:edit|modify|change|remove|add|replace|enhance|retouch)\b)/iu;

/** Explicit image creation, excluding requests for real photographs that must go through image search. */
export function needsImageGeneration(message: string): boolean {
  const text = message.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').trim();
  return text.length >= 4 && !REAL_PHOTO.test(text) && IMAGE_CREATE.test(text);
}

/** Image editing is only routed to the image tool when an image is actually attached to this turn. */
export function needsImageEdit(message: string): boolean {
  const text = message.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').trim();
  return text.length >= 4 && IMAGE_EDIT.test(text) && /(?:الصورة|الصوره|الصورة دي|الصورة المرفقة|الصورة دي|\b(?:this|attached|uploaded)\s+(?:image|photo|picture)\b)/iu.test(text);
}

const normalizedIntent = (message: string) => message.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  // The image-reading context contains instruction words like «تحللها»; only route on the visitor's own request.
  .replace(/\n\s*\[صورة أرفقها الزائر[\s\S]*$/u, '').trim();

/**
 * Local content requests should not be forced through external research just because they contain «analyze»,
 * «compare» or «review». An explicit request for web evidence (sources, current facts, etc.) still takes priority.
 */
const LOCAL_CONTENT_ACTION = /(?:\b(?:analy[sz](?:e|ing)?|analysis|compar(?:e|ing)|comparison|summari[sz](?:e|ing)?|review|classify|extract|rewrite|proofread|translate|check|describe|evaluate|explain)\b|حلل|حلّل|تحليل|قارن|مقارنة|لخص|لخّص|راجع|استخرج|ترجم|صحح|صحّح|قيم|قيّم|اشرح|وصف)/iu;
const LOCAL_CONTENT_TARGET = /(?:\b(?:this|that|my|attached|uploaded|provided|following|above|these|both|the)\s+(?:(?:two|three)\s+)?(?:texts?|paragraphs?|documents?|files?|images?|photos?|spreadsheets?|csvs?|datasets?|data|tables?|code|emails?|essays?|poems?|stories|reports?|articles?|passages?|messages?|notes?)\b|(?:النص|النصوص|الفقرة|الفقرات|المستند|المستندات|الملف|الملفات|الصورة|الصور|الجدول|الجداول|الكود|الرسالة|الرسائل|المقال|المقالات|القصيدة|القصائد|البيانات|المرفق|المرفقات)(?:\s+(?:ده|دي|دا|دول|هذا|هذه|المرفق|المرفقة|أعلاه|التالي|التالية))?)/iu;
const EXPLICIT_WEB_EVIDENCE = /(?:\b(?:search|research|browse|online|web|internet|cite|fact.?check|investigate|due diligence|latest|current|live)\b|\b(?:find|provide|show|list|include|use|verify|check|gather|collect)\b.{0,28}\b(?:sources?|references?|citations?)\b|\b(?:with|using|from)\b.{0,24}\b(?:credible|reliable|official|primary|independent)?\s*(?:sources?|references?)\b|\b(?:sources?|references?)\s+(?:for|about|on)\b|ابحث|بحث شامل|دور على|دوّر على|دورلي|دوّرلي|هات المصادر|هات المراجع|مصادر موثوقة|مراجع موثوقة|مصادر رسمية|مراجع رسمية|تحقق من المصادر|تحقق من المراجع|اذكر المصادر|اذكر المراجع|استخدم المصادر|استخدم المراجع|وثق المصادر|وثّق المصادر|الإنترنت|الانترنت|على النت|اليوم|دلوقتي|حالي(?:اً|ا))/iu;

/** True when the visitor asks for work on supplied content rather than external facts. */
export function isLocalContentTask(message: string): boolean {
  const text = normalizedIntent(message);
  return text.length >= 4 && LOCAL_CONTENT_ACTION.test(text) && LOCAL_CONTENT_TARGET.test(text)
    && !EXPLICIT_WEB_EVIDENCE.test(text);
}

/** Research requests must be searched in code before the model is allowed to draft an answer. */
const WEB_RESEARCH = /(?:ابحث|بحث شامل|دور على|دوّر على|دورلي|دوّرلي|هات المصادر|هات المراجع|مصادر موثوقة|مراجع موثوقة|راجع(?:\s+الموضوع)?|مراجعة شاملة|افحص|فحص كامل|تحقق من|تأكد من|تحليل(?:\s+(?:شامل|عميق|معمق|متعمق))?|حلل|حلّل|قارن|مقارنة|دراسة|بحث|استكشف|استقصاء|fact.?check|research|search the web|search online|browse|compare|comparison|deep analysis|analysis|analy[sz]e|investigat|due diligence|sources|references|latest)/iu;

/** Does this request explicitly expect web-backed research (not just any task handled by the agent)? */
export function needsWebResearch(message: string): boolean {
  const text = normalizedIntent(message);
  return text.length >= 4 && !isLocalContentTask(text) && WEB_RESEARCH.test(text);
}

const AUTONOMOUS_TASK = /(?:تقرير|خطة عمل|اعمل خطة|جهز تقرير|جهّز تقرير|ابني خطة|\breport\b|\baction plan\b)/iu;

/**
 * Keep ordinary chat and simple current-fact questions on the normal chat route. `/api/chat` already
 * runs its bounded live-search gate for news and changing facts; the autonomous route is reserved for
 * explicit research, multi-step tasks and image work.
 */
export function shouldUseAutonomousAgent(message: string): boolean {
  const text = normalizedIntent(message);
  if (text.length < 4) return false;
  if (needsImageGeneration(text)) return true;
  if (isLocalContentTask(text)) return false;
  return WEB_RESEARCH.test(text) || AUTONOMOUS_TASK.test(text);
}
