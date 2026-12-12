import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { LOAD_FORMULA_EVENT, openFormulaInLab, sharedFormula } from '../src/community/sync';

const src = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('community cards with legacy ingredient rows can be loaded as pyramid notes', () => {
  const formula = sharedFormula('Legacy rose', {
    formulation: { concentrationPercent: 18 },
    ingredients: [
      { name: 'Bergamot', percent: 20, category: 'top' },
      { name: 'Rose', percentageOfOil: 50, category: 'heart' },
      { nameAr: 'خشب الأرز', nameEn: 'Cedarwood', percent: 30, category: 'base' },
    ],
  });

  assert.ok(formula);
  assert.deepEqual(formula.pyramidNotes.map(({ nameAr, nameEn, category, percentageOfOil }) => ({ nameAr, nameEn, category, percentageOfOil })), [
    { nameAr: 'Bergamot', nameEn: 'Bergamot', category: 'top', percentageOfOil: 20 },
    { nameAr: 'Rose', nameEn: 'Rose', category: 'heart', percentageOfOil: 50 },
    { nameAr: 'خشب الأرز', nameEn: 'Cedarwood', category: 'base', percentageOfOil: 30 },
  ]);
  assert.equal(formula.formulation.concentrationPercent, 18);
});

test('legacy ingredient weights become proportions only when the card has no percentages', () => {
  const formula = sharedFormula('Measured blend', {
    ingredients: [
      { name: 'Rose', grams: 2 },
      { name: 'Oud', grams: 3 },
    ],
  });

  assert.ok(formula);
  assert.deepEqual(formula.pyramidNotes.map(({ nameEn, percentageOfOil }) => ({ nameEn, percentageOfOil })), [
    { nameEn: 'Rose', percentageOfOil: 40 },
    { nameEn: 'Oud', percentageOfOil: 60 },
  ]);
  assert.equal(sharedFormula('Bad blend', { ingredients: [{ name: 'Rose', grams: 0 }] }), null);
});

test('the Use button dispatches the sanitized formula event and rejects cards with no usable values', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const events: Event[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { dispatchEvent: (event: Event) => { events.push(event); return true; } },
  });

  try {
    const data = { ingredients: [{ name: 'Oud', percent: 100 }] };
    assert.equal(openFormulaInLab('Oud blend', data), true);
    assert.equal(events.length, 1);
    assert.equal(events[0].type, LOAD_FORMULA_EVENT);
    assert.deepEqual((events[0] as CustomEvent).detail, sharedFormula('Oud blend', data));
    assert.equal(openFormulaInLab('Empty card', { ingredients: [{ name: 'Unknown' }] }), false);
    assert.equal(events.length, 1, 'an unusable card does not dispatch a calculator load');
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('loading a shared card clears old pyramid notes when the incoming formula has none', () => {
  const app = src('src/App.tsx');
  const loadHandler = app.match(/loadSharedRef\.current = \(f: SharedFormula\) => \{([\s\S]*?)\n  \};/)?.[1];
  assert.ok(loadHandler, 'the shared formula bridge is registered in the app');
  assert.match(loadHandler, /setPyramidNotes\(f\.pyramidNotes\);/);
  assert.doesNotMatch(loadHandler, /if\s*\(f\.pyramidNotes\.length\)/, 'an empty incoming pyramid replaces stale notes instead of keeping them');
  assert.match(loadHandler, /navigateToTab\('concentration'\);/, 'using a community formula opens the lab calculator');
});
