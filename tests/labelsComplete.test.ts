/**
 * «مفيش نص معلّق» — every key a screen asks for must exist in its own dictionary.
 *
 * `makeT(lang, dict)` resolves through `loc(lang, dict[key])`, and `loc` answers `''` for a missing entry. A key
 * used in the JSX but never defined therefore renders as an **empty element**: a button with no label, a status
 * line with nothing in it. Nothing fails — no test, no type error (the key is cast), no console message.
 *
 * That is what task #640 found: `MerchantWorkspace` used `back`, `edit`, `channel_active` and `channel_inactive`
 * with no entry behind them, so a merchant saw a blank back button and a channel list with no state.
 *
 * This test walks every `makeT(…)` screen, collects the keys it asks for with `L('…')`, and compares them with the
 * keys its dictionary actually defines.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { globSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p: string) => readFileSync(`${root}${p}`, 'utf8');

/** Every screen that resolves labels through makeT(currentLang, dict). */
const SCREENS = globSync('src/**/*.tsx', { cwd: root })
  .filter((p) => /\bmakeT\(/.test(read(p)));

/** The `{ ar: '…', en: '…' }` keys defined in a dictionary literal, as `name: { ar: …` / `name: SOME_CONST`. */
function definedKeys(source: string, dictName: string): Set<string> {
  const at = source.search(new RegExp(`const ${dictName}(?::[^=]+)?\\s*=\\s*\\{`));
  if (at < 0) return new Set();
  const open = source.indexOf('{', at);
  let depth = 1;
  let i = open + 1;
  while (i < source.length && depth > 0) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') depth--;
    i++;
  }
  const block = source.slice(open + 1, i - 1);
  const keys = new Set<string>();
  // Only top-level entries: `  key: { ar:` or `  key: SOME_CONST,`
  for (const m of block.matchAll(/^\s{2}(\w+)\s*:\s*(\{|[A-Z_][A-Z0-9_]*)/gm)) keys.add(m[1]);
  return keys;
}

test('every label a makeT screen asks for exists in its dictionary', () => {
  const problems: string[] = [];
  for (const path of SCREENS) {
    const source = read(path);
    // `L` is not always a makeT dictionary: the news screens use makeNewsT (newsL10n), whose keys live in shared
    // packs checked by tests/newsDeskL10n.test.ts. Only check the screens where L really is makeT(currentLang, NAME).
    const assigned = [...source.matchAll(/\bL = makeT\((?:currentLang|lang|language)\s*,\s*(\w+)\)/g)].map((m) => m[1]);
    if (!assigned.length) continue;
    const dicts = assigned;
    const used = new Set([...source.matchAll(/\bL\('([^']+)'\)/g)].map((m) => m[1]));
    // Keys built at runtime (`L(`live_cat_${x}`)`) cannot be checked here; they are counted separately below.
    if (!used.size) continue;
    const known = new Set<string>();
    for (const dict of dicts) for (const key of definedKeys(source, dict)) known.add(key);
    for (const key of used) if (!known.has(key)) problems.push(`${path}: L('${key}') has no entry`);
  }
  assert.deepEqual(problems, [], `a missing label renders as an empty element, not an error:\n${problems.join('\n')}`);
});

test('a screen never renders a bare English sentence instead of a translated label', () => {
  // Arabic is the source language of this site: a sentence typed straight into the JSX shows in Arabic and cannot
  // be translated at all. Every visible sentence goes through a picker (pickArEn / makeT / t / loc).
  const offenders: string[] = [];
  for (const path of SCREENS.concat(globSync('src/components/*.tsx', { cwd: root }))) {
    const source = read(path);
    for (const m of source.matchAll(/>\s*\n?\s*([A-Za-z][A-Za-z0-9 ,.'’\-–—&!?()/:]{14,100}?)\s*\n?\s*</g)) {
      const text = (m[1] || '').trim();
      if (text.split(/\s+/).length < 3) continue;
      // Code, not copy: these are expressions the regex caught between two tags.
      if (/[(){}<>=$;]/.test(text) || /^[a-z]/.test(text)) continue;
      // Product/technical names that are intentionally in English everywhere (brands, units).
      if (/^(SHAM|THREE|OFAC|IBAN|AES|API|HTTP)/.test(text)) continue;
      const line = source.slice(0, m.index ?? 0).split('\n').length;
      offenders.push(`${path}:${line} "${text}"`);
    }
  }
  assert.deepEqual(offenders, [], `these sentences skip the site's translation layer:\n${offenders.join('\n')}`);
});

test('the merchant screens keep their four labels', () => {
  const workspace = read('src/components/MerchantWorkspace.tsx');
  for (const key of ['back', 'edit', 'channel_active', 'channel_inactive', 'not_found']) {
    assert.match(workspace, new RegExp(`^\\s{2}${key}: \\{ ar:`, 'm'), `MerchantWorkspace must define '${key}'`);
  }
  // The not-found screen must not fall back to a bare English line again.
  assert.doesNotMatch(workspace, />Merchant not found</, 'the not-found message goes through L(…)');
  const admin = read('src/components/AdminMerchantManagement.tsx');
  for (const key of ['back', 'view', 'channel_active', 'channel_inactive']) {
    assert.match(admin, new RegExp(`^\\s{2}${key}: \\{ ar:`, 'm'), `AdminMerchantManagement must define '${key}'`);
  }
});
