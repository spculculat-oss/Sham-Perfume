import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Roadmap Phase 2 (mobile/responsive) slice 1, from the static audit at the approved test sizes:
// spec-sheet tables must scroll sideways on a phone instead of being clipped by overflow-hidden,
// and phone text fields keep a 16px floor so iOS Safari does not magnify the page on focus.

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

test('phone-width text fields carry a 16px floor (no iOS focus magnification)', () => {
  assert.match(css, /@media \(max-width: 767\.98px\)/, 'the rule is scoped to phone widths');
  const block = css.slice(css.indexOf('@media (max-width: 767.98px)'));
  assert.match(block, /font-size: 16px !important/, '16px floor wins over small text utilities');
  for (const excluded of ['range', 'checkbox', 'radio', 'file', 'color']) {
    assert.match(block, new RegExp(`:not\\(\\[type='${excluded}'\\]\\)`), `${excluded} controls stay excluded`);
  }
  assert.match(block, /select,[\s\S]*?textarea/, 'selects and textareas are covered too');
});

test('modal close buttons and dock controls meet the 40px touch target the cookie bar already uses', () => {
  const read = (name: string) => readFileSync(new URL(`../src/components/${name}.tsx`, import.meta.url), 'utf8');
  for (const name of ['AuthModal', 'DataPrivacyModal', 'EnvironmentRegionalModal', 'PaymentEnvironmentModal']) {
    assert.match(read(name), /grid h-10 w-10/, `${name} close button is a 40px touch target`);
  }
  assert.match(read('CountryAndAddressModal'), /min-h-10/, 'the country modal close button keeps a 40px height');
  const dock = read('FloatingDock');
  assert.match(dock, /flex h-8 w-8 items-center justify-center rounded-full/, 'the per-icon hide badge grew from 24px to 32px');
  assert.match(dock, /grid h-10 w-10 shrink-0 place-items-center rounded-full text-\[#bcae9c\]/, 'the quick-access panel close is a 40px target');
});

test('manufacturing spec tables scroll on phones instead of clipping their columns', () => {
  const src = readFileSync(new URL('../src/components/ManufacturingSpecSheet.tsx', import.meta.url), 'utf8');
  assert.equal(src.match(/border border-stone-200 rounded-xl overflow-x-auto/g)?.length, 2, 'both breakdown tables sit in sideways-scroll wrappers');
  assert.equal(src.match(/min-w-\[560px\]/g)?.length, 2, 'both tables keep readable column widths below 560px');
  assert.doesNotMatch(src, /border border-stone-200 rounded-xl overflow-hidden/, 'no clipped table wrapper remains');
});
