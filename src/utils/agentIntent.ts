import { needsLiveWeb } from './liveWeb';

/**
 * Keep greetings and ordinary one-step questions on the fast chat path.
 * Route research, current facts and multi-step tasks to the autonomous tool loop.
 */
export function shouldUseAutonomousAgent(message: string): boolean {
  const text = message.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').trim();
  if (text.length < 4) return false;
  if (needsLiveWeb(text)) return true;
  const research = /(?:ابحث|بحث شامل|دور على|دوّر على|دورلي|دوّرلي|هات المصادر|هات المراجع|مصادر موثوقة|مراجع موثوقة|آخر الأخبار|اخر الاخبار|أحدث الأخبار|احدث الاخبار|راجع|مراجعة شاملة|افحص|فحص كامل|تحقق من|تأكد من|تحليل شامل|حلل|حلّل|قارن|مقارنة|دراسة|بحث|تقرير|خطة عمل|اعمل خطة|جهز تقرير|جهّز تقرير|ابني خطة|استكشف|استقصاء|fact.?check|research|search the web|search online|browse|compare|comparison|deep analysis|analy[sz]e|investigat|due diligence|sources|references|latest|breaking news)\b?/iu;
  return research.test(text);
}
