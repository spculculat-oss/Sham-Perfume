/**
 * «نبض آخر ٣٠ يوم» (مستلهم من منهجية last30days):
 * محلّل أوامر المحادثة (`/last30days`، `/30`، `/نبض30`، `/نبض`) وكاشف نمط البحث
 * (`general` | `compare` | `discover` | `howto`) — مشترك بين المتصفح والخادم بلا اعتماديات Node.
 */

export type PulseWindowDays = 7 | 14 | 30;
export type PulseMode = 'general' | 'compare' | 'discover' | 'howto';

export interface ParsedPulseCommand {
  topic: string;
  days: PulseWindowDays;
}

/**
 * يكتشف أوامر البحث السريعة داخل محادثة «مساحة شاهين»:
 *   /last30days Oud & Ambroxan trends
 *   /last30days Apple --days 14
 *   /30 اتجاهات العطور الصيفية
 *   /نبض30 بدائل البرغموت الطبيعي 7d
 */
export function parsePulse30Command(raw: string): ParsedPulseCommand | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(?:\/last30days|\/pulse30|\/30|\/نبض30|\/نبض)\s+([\s\S]+)$/i);
  if (!match) return null;

  let rest = match[1]!.trim();
  let days: PulseWindowDays = 30;

  const flagMatch = rest.match(/(?:^|\s)(?:--days[=\s]+|-d\s+)(7|14|30)\b/i);
  if (flagMatch) {
    days = Number(flagMatch[1]) as PulseWindowDays;
    rest = rest.replace(flagMatch[0], ' ').trim();
  } else {
    const shortMatch = rest.match(/(?:^|\s)(7|14|30)d$/i);
    if (shortMatch) {
      days = Number(shortMatch[1]) as PulseWindowDays;
      rest = rest.slice(0, rest.length - shortMatch[0].length).trim();
    }
  }

  const topic = rest.replace(/^["'«»]+|["'«»]+$/g, '').trim().slice(0, 240);
  if (!topic) return null;
  return { topic, days };
}

/** يصنّف نية الموضوع لتكييف الاستعلامات والتوليف (مقارنة / استكشاف ترند / أسلوب تطبيقي / إحاطة شاملة). */
export function detectPulseMode(topic: string): { mode: PulseMode; sides?: [string, string] } {
  const clean = topic.trim();

  // 1) نمط المقارنة: "X vs Y" أو "مقارنة بين X و Y" أو "X مقابل Y"
  const vsEn = clean.match(/^(.{2,80}?)\s+(?:vs\.?|versus|compared\s+to)\s+(.{2,80})$/i);
  if (vsEn) {
    return { mode: 'compare', sides: [vsEn[1]!.trim(), vsEn[2]!.trim()] };
  }
  const vsAr = clean.match(/^(?:مقارنة\s+بين|قارن\s+بين|الفرق\s+بين)\s+(.{2,80}?)\s+و\s*(.{2,80})$/u)
    || clean.match(/^(.{2,80}?)\s+(?:مقابل|ضد)\s+(.{2,80})$/u);
  if (vsAr) {
    return { mode: 'compare', sides: [vsAr[1]!.trim(), vsAr[2]!.trim()] };
  }

  // 2) نمط استكشاف المواضيع المتصاعدة (Discovery)
  if (/(?:what(?:'s|\s+is)\s+(?:exploding|trending|hot|rising)|trending\s+in|ترند|الترند|المتصاعد|أبرز\s+اتجاهات|احدث\s+اتجاهات|أحدث\s+اتجاهات|ماذا\s+يتصدر)/iu.test(clean)) {
    return { mode: 'discover' };
  }

  // 3) نمط المهارات التطبيقية والبرومبتات (How-to / Prompting)
  if (/(?:\bprompt(?:ing|s)?\b|\bworkflow\b|\bbest\s+practices\b|برومبت|هندسة\s+الأوامر|كيف\s+(?:أستخدم|استخدم|تستخدم)|طريقة\s+احترافية)/iu.test(clean)) {
    return { mode: 'howto' };
  }

  return { mode: 'general' };
}
