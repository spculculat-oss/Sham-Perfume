import type { SupportedLanguage } from '../types/i18n';
import { aiNews, aiText } from './aiPacks';

/** Do not treat an Arabic feed headline copied into `en` as an English fallback. */
export const isUsableNewsEnglish = (s: unknown): s is string =>
  typeof s === 'string' && !!s.trim() && !/\p{Script=Arabic}/u.test(s);

/** A translation belongs to this exact English version; newly edited text falls back until translated. */
export function localizedLiveNews(pair: { ar?: string; en?: string } | undefined, lang: SupportedLanguage): string {
  if (!pair) return '';
  if (lang === 'ar') return pair.ar || pair.en || '';
  if (!isUsableNewsEnglish(pair.en)) return '';
  return (lang !== 'en' && (aiNews(lang, pair.en) || aiText(lang, pair.en))) || pair.en;
}
