/**
 * A3 harness guard: the browser journeys + visual-baseline inspection
 * (scripts/inspect/journeys.mjs + .github/workflows/journeys-visual.yml) stays wired —
 * the four approved sizes, the three critical journeys' anchors, and the baseline
 * comparison mode. The journeys themselves run in Chrome on GitHub runners (no browser
 * binary exists in the unit-test sandbox); this guard keeps the harness from silently
 * losing a journey, a size, or its compare step in the meantime.
 * Baselines: none seeded yet, or the complete set of 16 — never a partial set.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const script = read('scripts/inspect/journeys.mjs');
const workflow = read('.github/workflows/journeys-visual.yml');

const SIZES = [
  { width: 390, height: 844 },
  { width: 720, height: 800 },
  { width: 800, height: 900 },
  { width: 1440, height: 900 },
];
const SCREENS = ['home', 'store', 'studio', 'product'];

test('journeys harness drives the three critical journeys in a real browser', () => {
  // Store → cart (grid, add-to-cart, drawer steps, persistence key).
  for (const anchor of ['store-grid', 'store-add-to-cart', 'store-cart-button', 'store-cart', 'checkout-steps', 'sham-store-cart']) {
    assert.ok(script.includes(anchor), `store journey lost its anchor: ${anchor}`);
  }
  // Project create + persistence (studio input label + storage key).
  for (const anchor of ['اسم المشروع الجديد', 'sham_perfume_projects_v1']) {
    assert.ok(script.includes(anchor), `project journey lost its anchor: ${anchor}`);
  }
  // Shaheen reflex (instant answer must carry the price and its source).
  assert.ok(script.includes('الشحن لمصر بكام؟'), 'reflex question changed');
  assert.ok(script.includes('المصدر'), 'reflex source assertion lost');
  // Browser driver + system Chrome, same pattern as the other inspections.
  assert.ok(script.includes('puppeteer'), 'harness no longer drives a real browser');
  assert.ok(script.includes('/usr/bin/google-chrome'), 'Chrome path changed without updating the workflow');
});

test('visual comparison covers the four approved sizes and four screens', () => {
  for (const { width, height } of SIZES) {
    assert.ok(script.includes(`width: ${width}`) && script.includes(`height: ${height}`), `size ${width}x${height} dropped from the harness`);
  }
  for (const screen of SCREENS) assert.ok(script.includes(`'${screen}'`) || script.includes(`"${screen}"`) || script.includes(`id: '${screen}'`), `screen ${screen} dropped`);
  assert.ok(script.includes('INSPECT_UPDATE_BASELINES'), 'baseline seeding mode lost');
  assert.ok(script.includes('getImageData'), 'canvas pixel-diff lost');
  assert.ok(script.includes('tests/visual-baselines'), 'baselines directory pointer lost');
});

test('workflow runs the harness after deploy, on harness pushes, and can re-seed baselines', () => {
  assert.ok(workflow.includes('scripts/inspect/journeys.mjs'), 'workflow no longer runs the harness');
  assert.ok(workflow.includes('puppeteer-core'), 'workflow no longer installs the browser driver');
  assert.ok(workflow.includes('workflow_run'), 'post-deploy trigger lost');
  assert.ok(workflow.includes('update_baselines'), 'baseline seeding input lost');
  assert.ok(workflow.includes('gate.mjs journeys'), 'owner gate lost');
});

test('visual baselines are either unseeded or the complete approved set', () => {
  const dir = new URL('../tests/visual-baselines/', import.meta.url);
  assert.ok(existsSync(dir), 'tests/visual-baselines/ is missing');
  const jpgs = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort();
  const expected = SIZES.flatMap(({ width, height }) => SCREENS.map((s) => `${s}-${width}x${height}.jpg`)).sort();
  assert.deepEqual(jpgs, jpgs.length === 0 ? [] : expected, 'baselines must be seeded as one complete set (16 files) via a dispatch run');
});
