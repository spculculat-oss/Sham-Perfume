import assert from 'node:assert/strict';
import test from 'node:test';
import { liveNewsUnits } from '../scripts/shaheen-languages/live-news';
import { smartTranslate } from '../scripts/shaheen-languages/smart';
import { mergePack, type AiPackFile, type TextUnit } from '../scripts/shaheen-languages/translator';
import { clearAiPacks, registerAiPack } from '../src/لغات/aiPacks';
import { localizedLiveNews } from '../src/لغات/liveNewsL10n';
import { SUPPORTED_LANGUAGES } from '../src/types/i18n';

const bulletin = {
  digest: { ar: 'ملخص', en: 'Latest perfume digest' },
  items: [{ title: { ar: 'خبر', en: 'New fragrance launched' }, summary: { ar: 'ملخص', en: 'New fragrance launched' }, note: { ar: 'تعليق', en: 'Expert notes' }, url: 'https://example.com', source: 'A source' },
    { title: { ar: 'عنوان عربي', en: 'عنوان عربي' } }],
};

test('harvests only usable, unique, visible content, not source metadata or an Arabic feed copied to en', () => {
  const units = liveNewsUnits(bulletin);
  assert.deepEqual(units.map((u) => u.en), ['Latest perfume digest', 'New fragrance launched', 'Expert notes']);
  assert.ok(units.every((u) => u.pack === 'news' && u.key === u.en && u.tier === 0));
  assert.deepEqual(liveNewsUnits(null), []);
  assert.deepEqual(liveNewsUnits({ items: [null, {}, { title: {} }] }), []);
});

test('all supported languages resolve only their own exact translation or the English original, never a stale translation', () => {
  try {
    for (const { code } of SUPPORTED_LANGUAGES) {
      clearAiPacks();
      registerAiPack(code, { news: { 'New fragrance launched': 'translated version' } });
      const pair = { ar: 'خبر', en: 'New fragrance launched' };
      assert.equal(localizedLiveNews(pair, code), code === 'ar' ? 'خبر' : code === 'en' ? pair.en : 'translated version');
      assert.equal(localizedLiveNews({ ar: 'خبر جديد', en: 'Updated fragrance launched' }, code), code === 'ar' ? 'خبر جديد' : 'Updated fragrance launched');
      assert.equal(localizedLiveNews({ ar: 'خبر', en: 'خبر' }, code), code === 'ar' ? 'خبر' : '');
      clearAiPacks();
      registerAiPack(code, { text: { 'New fragrance launched': 'existing translation' } });
      assert.equal(localizedLiveNews(pair, code), code === 'ar' ? 'خبر' : code === 'en' ? pair.en : 'existing translation');
    }
  } finally { clearAiPacks(); }
});

test('merge preserves other packs, and an agent run really writes usable news translations', async () => {
  const unit: TextUnit = { pack: 'news', key: 'New fragrance launched', en: 'New fragrance launched', tier: 0 };
  assert.deepEqual(mergePack({ ui: { a: 'A' } }, [{ unit, text: 'Neuer Duft vorgestellt' }]), { ui: { a: 'A' }, news: { [unit.key]: 'Neuer Duft vorgestellt' } });
  const packs: Record<string, AiPackFile> = {};
  const report = await smartTranslate({
    languages: [{ code: 'ar', name: 'Arabic', nativeName: 'العربية' }, { code: 'en', name: 'English', nativeName: 'English' }, { code: 'de', name: 'German', nativeName: 'Deutsch' }],
    units: [unit], own: () => undefined, readPack: (lang) => packs[lang] || {}, writePack: (lang, p) => { packs[lang] = p; },
    ask: async () => '{"1":"Neuer Duft vorgestellt"}', engines: ['test'], priority: [], maxCalls: 5, maxNewsCalls: 1,
    deadline: 100, now: () => 0,
  });
  assert.equal(report.run.translated, 1);
  assert.equal(report.remainingByTier['0'], 0);
  try {
    registerAiPack('de', packs.de!);
    assert.equal(localizedLiveNews({ ar: 'خبر', en: unit.en }, 'de'), 'Neuer Duft vorgestellt');
  } finally { clearAiPacks(); }
});

test('news has a call budget and does not starve the ordinary translation backlog', async () => {
  const units: TextUnit[] = [
    { pack: 'news', key: 'New fragrance launched', en: 'New fragrance launched', tier: 0 },
    { pack: 'ui', key: 'open', en: 'Open the lab', tier: 1 },
  ];
  const packs: Record<string, AiPackFile> = {};
  const calls: string[] = [];
  const report = await smartTranslate({
    languages: [{ code: 'de', name: 'German', nativeName: 'Deutsch' }, { code: 'fr', name: 'French', nativeName: 'Français' }],
    units, own: () => undefined, readPack: (lang) => packs[lang] || {}, writePack: (lang, p) => { packs[lang] = p; },
    ask: async (_system, prompt) => { calls.push(prompt); return '{"1":"Traduction locale"}'; },
    engines: ['test'], priority: [], maxCalls: 5, maxNewsCalls: 1, deadline: 1, now: () => 0,
  });
  assert.equal(calls.length, 3);
  assert.equal(report.remainingByTier['0'], 1);
  assert.equal(report.remainingByTier['1'], 0);
});

test('the first news language rotates between successive 12-hour windows', async () => {
  const languages = ['de', 'fr', 'es'].map((code) => ({ code, name: code, nativeName: code }));
  const unit: TextUnit = { pack: 'news', key: 'New fragrance launched', en: 'New fragrance launched', tier: 0 };
  const run = async (now: number) => {
    const packs: Record<string, AiPackFile> = {};
    const result = await smartTranslate({
      languages, units: [unit], own: () => undefined, readPack: (lang) => packs[lang] || {},
      writePack: (lang, p) => { packs[lang] = p; }, ask: async () => '{"1":"Neuer Duft vorgestellt"}',
      engines: ['test'], priority: [], maxCalls: 1, maxNewsCalls: 1, deadline: now + 1000, now: () => now,
    });
    return result.run.languages[0];
  };
  assert.equal(await run(0), 'de');
  assert.equal(await run(43_200_000), 'fr');
  assert.equal(await run(86_400_000), 'es');
});
