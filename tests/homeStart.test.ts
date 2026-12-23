import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HomeStart, PerfumePath } from '../src/components/HomeStart';
import { SourcesAndLimits } from '../src/components/SourcesAndLimits';
import { CONCENTRATION_PRESETS } from '../src/data/presets';
import { COSMETIC_PATH_LINKS, HOME_TOOL_GROUPS, MORE_TOOLS, PERFUME_PATH_LINKS, PERFUME_PATH_STEPS } from '../src/data/homeTools';
import { BEGINNER_PRODUCTS, beginnerFormula } from '../src/utils/beginnerPath';
import { calculatePerfumeFormulation } from '../src/utils/calculations';
import { getFormulaPositiveReviews } from '../src/utils/formulaReviews';
import type { FormulationState } from '../src/types/perfume';
import { FORMULATION_TABS, isKnownTab, SITE_TABS } from '../src/utils/siteTabs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const app = read('src/App.tsx');
const appTabs = new Set([...app.matchAll(/activeTab === '([a-zA-Z0-9_]+)'/g)].map((m) => m[1]));
const allTools = [...HOME_TOOL_GROUPS.flatMap((g) => g.tools), ...MORE_TOOLS, ...PERFUME_PATH_LINKS, ...COSMETIC_PATH_LINKS, ...PERFUME_PATH_STEPS.flatMap((s) => s.tools)];
const noop = () => {};
/** The same starting values as src/App.tsx. */
const DEFAULT_FORMULATION: FormulationState = {
  bottleVolumeMl: 50,
  batchCount: 1,
  concentrationPercent: 20,
  concentrationType: 'edp',
  alcoholPercentage: 96,
  waterPercent: 0,
  fixativePercent: 1.0,
  oilDensity: 0.92,
  alcoholDensity: 0.80,
  unitMode: 'grams',
};
const home = (currentLang: 'ar' | 'en') => renderToStaticMarkup(React.createElement(HomeStart, { currentLang, formulation: DEFAULT_FORMULATION, onOpenCalculator: noop, onNavigate: noop }));

test('every tool link opens a real page, and no page was left without a link', () => {
  for (const tool of allTools) assert.ok(appTabs.has(tool.tab), `«${tool.name.ar}» opens the missing tab ${tool.tab}`);
  assert.deepEqual([...SITE_TABS].sort(), [...appTabs].sort(), 'siteTabs.ts lists exactly the pages of App.tsx');
  const linked = new Set<string>([...allTools.map((t) => t.tab), 'home', 'perfumes', 'more', 'sources', 'productDetail']);
  for (const tab of SITE_TABS) assert.ok(linked.has(tab), `nothing on the home, perfume or «المزيد» page links to ${tab}`);
});

test('a mistyped or old address gets a message instead of an empty page', () => {
  assert.equal(isKnownTab('community/messenger/12'), true);
  assert.equal(isKnownTab('formula=abc'), true);
  assert.equal(isKnownTab('formula_optimize'), false);
  assert.match(app, /!isKnownTab\(activeTab\) && \(/);
});

test('home: one headline, two paths, five tool groups, one line per tool and each tool once', () => {
  const html = home('ar');
  assert.equal(html.match(/<h1\b/g)?.length, 1);
  assert.match(html, /صمّم عطرك/);
  assert.match(html, /طوّر مستحضر تجميل/);
  assert.match(html, /data-testid="home-path-perfumes"/);
  assert.match(html, /data-testid="home-path-cosmetics"/);
  assert.deepEqual(HOME_TOOL_GROUPS.map((g) => g.title.ar), ['التركيب والحساب', 'الخامات والسلامة', 'التعلّم', 'التكلفة والإنتاج', 'المتجر']);
  const tabs = HOME_TOOL_GROUPS.flatMap((g) => g.tools.map((t) => t.tab));
  assert.equal(new Set(tabs).size, tabs.length, 'a tool is listed twice');
  for (const tool of allTools) assert.ok(tool.line.ar.length > 15 && tool.line.ar.length <= 100, `${tool.tab}: the line must stay one short line`);
});

test('the new pages make no «live», certified or absolute claims', () => {
  const pages = [home('ar'), home('en'),
    renderToStaticMarkup(React.createElement(PerfumePath, { currentLang: 'ar', formulation: DEFAULT_FORMULATION, onOpenCalculator: noop, onNavigate: noop }))];
  for (const html of pages) assert.doesNotMatch(html, /آمن تمام|معتمد|مشف|مباشر|الأفضل|\bLIVE\b|certified|guarantee|100%/i);
  const sources = renderToStaticMarkup(React.createElement(SourcesAndLimits, { currentLang: 'ar', onOpenPrivacy: noop }));
  assert.match(sources, /صحيفة بيانات السلامة/);
  assert.match(sources, /لا تصدر شهادة مطابقة IFRA/);
  assert.match(sources, /٠٫٩٢/, 'the density shown is the calculator’s own default');
});

test('the beginner path shows the full calculator’s numbers, never its own', () => {
  for (const product of BEGINNER_PRODUCTS) {
    const preset = CONCENTRATION_PRESETS.find((p) => p.id === product.id)!;
    assert.deepEqual([product.min, product.max], [preset.minPercentage, preset.maxPercentage], `${product.id}: usual range`);
    const result = beginnerFormula(DEFAULT_FORMULATION, product, 50, product.start);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.amounts, calculatePerfumeFormulation({ ...DEFAULT_FORMULATION, bottleVolumeMl: 50, concentrationPercent: product.start, concentrationType: product.id, batchCount: 1 }));
  }
});

test('the beginner path checks its two numbers before it calculates', () => {
  const edp = BEGINNER_PRODUCTS[0];
  const run = (volume: number, percent: number) => beginnerFormula(DEFAULT_FORMULATION, edp, volume, percent);
  assert.deepEqual(run(Number.NaN, Number.NaN).errors, ['volume_missing', 'percent_missing']);
  assert.deepEqual(run(0, 20).errors, ['volume_range']);
  assert.deepEqual(run(501, 51).errors, ['volume_range', 'percent_range']);
  assert.equal(run(0, 20).amounts, null, 'no amounts next to an error');
  assert.ok(run(50, 10).notices.includes('below_usual'));
  assert.ok(run(50, 35).notices.includes('above_usual') && run(50, 35).notices.includes('high_concentration'));
});

test('every formulation tool shows the guidance notice, and the notice names what to check', () => {
  assert.match(app, /FORMULATION_TABS\.has\(activeTab\) && <ToolNotice/);
  for (const tab of ['concentration', 'alcohol', 'costing', 'cosmetics', 'molecule_studio', 'perfume_designers', 'cosmetic_designers', 'designer', 'formula_intelligence']) assert.ok(FORMULATION_TABS.has(tab), tab);
  for (const tab of FORMULATION_TABS) assert.ok(isKnownTab(tab), tab);
  assert.match(read('src/components/ToolNotice.tsx'), /بيانات المورّد وصحيفة بيانات السلامة \(SDS\) وحدود الاستخدام/);
});

test('texts that claimed safety or approval without proof stay out', () => {
  const calculator = read('src/components/ConcentrationCalculator.tsx');
  assert.doesNotMatch(calculator, /معتمد وفق معايير IFRA|Skin-safe|Compliant with IFRA/);
  assert.doesNotMatch(read('src/components/Footer.tsx'), /✓ (GDPR|IFRA|UN1266)|\[يُعبأ\]|\[fill\]/);
  assert.doesNotMatch(read('src/data/rawMaterials.ts'), /ifraLimitPercent:`[^`]*آمن/);
  assert.doesNotMatch(read('src/components/SectionStageHeader.tsx'), /المشفرة|ENCRYPTED|تحديث حي|تفاعل حي/);
  for (const review of getFormulaPositiveReviews()) if (review.isExample) assert.match(`${review.reviewerNameAr} ${review.reviewerRoleAr}`, /مثال توضيحي.*وليس رأي عميل/);
});
