import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Roadmap P0.2: modals carry the obsidian-amber identity (same tokens as SectionStageHeader),
// so nothing renders as a foreign light card over the dark stage.
const read = (name: string) => readFileSync(new URL(`../src/components/${name}.tsx`, import.meta.url), 'utf8');

test('privacy and environment modals use the dark stage shell, not a light bg-white card', () => {
  for (const name of ['DataPrivacyModal', 'EnvironmentRegionalModal']) {
    const src = read(name);
    assert.match(src, /bg-gradient-to-br from-\[#16110d\] via-\[#110d0a\] to-\[#0c0907\]/, `${name} shell is the obsidian gradient`);
    assert.match(src, /border-\[#2a211b\]/, `${name} shell border matches the stage`);
    assert.match(src, /text-\[#f4ece2\]/, `${name} main text is the bone tone`);
    assert.doesNotMatch(src, /\bbg-white\b/, `${name} has no light shell`);
    assert.doesNotMatch(src, /\bbg-stone-(50|100|200|800|900)\b/, `${name} has no light stone surfaces left`);
    assert.doesNotMatch(src, /\bborder-stone-(100|200)\b/, `${name} has no light stone borders left`);
  }
});

test('primary actions in the converted modals use the shared bone pill', () => {
  assert.match(read('DataPrivacyModal'), /sham-bone-pill/, 'export/close actions are bone pills');
  assert.match(read('EnvironmentRegionalModal'), /sham-bone-pill/, 'apply-formula/close actions are bone pills');
});

test('auth, country/address and payment modals also carry the dark identity (roadmap P0 slice 6)', () => {
  for (const name of ['AuthModal', 'CountryAndAddressModal', 'PaymentEnvironmentModal']) {
    const src = read(name);
    assert.match(src, /bg-gradient-to-br from-\[#16110d\] via-\[#110d0a\] to-\[#0c0907\]/, `${name} shell is the obsidian gradient`);
    assert.doesNotMatch(src, /bg-white(?![0-9/])/, `${name} has no bare light surface left (translucent white on dark headers is allowed)`);
    assert.doesNotMatch(src, /bg-stone-(50|100|200)(?![0-9/])/, `${name} has no light stone surfaces left`);
    assert.doesNotMatch(src, /text-stone-(900|950)\b/, `${name} has no light-theme body text left`);
  }
  assert.match(read('PaymentEnvironmentModal'), /from-amber-500\/15 to-amber-500\/5/, 'the default payment card keeps its golden selection wash on dark');
  assert.match(read('CountryAndAddressModal'), /bg-amber-500\/15 text-amber-200/, 'the selected country tab stays readable on dark');
});
