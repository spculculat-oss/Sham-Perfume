import type { TextUnit } from './translator';
import { isUsableNewsEnglish } from '../../src/لغات/liveNewsL10n';

/** Only visible live-news copy, not URLs, source names, IDs or other feed metadata. */
export function liveNewsUnits(data: unknown): TextUnit[] {
  if (!data || typeof data !== 'object') return [];
  const file = data as { digest?: { en?: unknown }; items?: unknown };
  const texts = new Set<string>();
  const add = (value: unknown) => { if (isUsableNewsEnglish(value)) texts.add(value); };
  add(file.digest?.en);
  if (Array.isArray(file.items)) for (const raw of file.items) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as { title?: { en?: unknown }; summary?: { en?: unknown }; note?: { en?: unknown } };
    add(item.title?.en); add(item.summary?.en); add(item.note?.en);
  }
  return [...texts].map((en) => ({ pack: 'news', key: en, en, tier: 0 }));
}
