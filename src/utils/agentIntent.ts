import { needsLiveWeb } from './liveWeb';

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

/**
 * Keep greetings and ordinary one-step questions on the fast chat path.
 * Route research, current facts, image creation and multi-step tasks to the autonomous tool loop.
 */
export function shouldUseAutonomousAgent(message: string): boolean {
  const text = message.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').trim();
  if (text.length < 4) return false;
  if (needsLiveWeb(text) || needsImageGeneration(text)) return true;
  const research = /(?:ابحث|بحث شامل|دور على|دوّر على|دورلي|دوّرلي|هات المصادر|هات المراجع|مصادر موثوقة|مراجع موثوقة|آخر الأخبار|اخر الاخبار|أحدث الأخبار|احدث الاخبار|راجع|مراجعة شاملة|افحص|فحص كامل|تحقق من|تأكد من|تحليل شامل|حلل|حلّل|قارن|مقارنة|دراسة|بحث|تقرير|خطة عمل|اعمل خطة|جهز تقرير|جهّز تقرير|ابني خطة|استكشف|استقصاء|fact.?check|research|search the web|search online|browse|compare|comparison|deep analysis|analy[sz]e|investigat|due diligence|sources|references|latest|breaking news)/iu;
  return research.test(text);
}
