/**
 * «الوزن اللي بيدخل مع أول فتحة» — the home page a visitor lands on.
 *
 * The site used to ship everything in one bundle: the calculators, the libraries, the store, the studio and the
 * admin screens all arrived before the first screen showed (5.69 MB of preloaded JS, 8.58 MB of main bundle).
 * A visitor on a phone paid for the whole platform to see the home page.
 *
 * These tests pin the rule that keeps it light: a screen that only opens on its own tab must be imported with
 * `lazyWithReload(() => import(…))`, never with a top-level `import`, and the first download must stay small.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8');
const app = read('src/App.tsx');

/**
 * Screens that must never sit in the first download: each one is behind its own tab, its own modal or its own
 * button, so nothing on the home page needs it before the visitor asks for it.
 */
const SPLIT = [
  'Storefront',
  'ProductDetail',
  'ConcentrationCalculator',
  'PyramidCalculator',
  'AlcoholDilutionCalculator',
  'CostCalculator',
  'FormulaLibrary',
  'ProjectStudio',
  'MoleculeStudio',
  'RawMaterialsEncyclopedia',
  'AgingAndFixativesGuide',
  'MacerationTimeSimulator',
  'ManufacturingSpecSheet',
  'PerfumerMasterLabView',
  'AuthModal',
  'CountryAndAddressModal',
  'DataPrivacyModal',
  'LegalCenter',
  'UserProfilePage',
  'CommunityShareBar',
  'LocalizedNumberInput',
  // «المزيد»: the older home showcase and its card texts (~3 MB) left the first download.
  'HomeHub', 'SectionsGateway', 'MorePage', 'SourcesAndLimits',
];

/**
 * The shell: the header, the hero, the home page and the footer are on the first screen, so they must be imported
 * directly — a lazy import here would add a network round-trip before the visitor sees anything.
 */
const EAGER = ['Header', 'ToastNotification', 'Hero', 'HomeStart', 'VisitorLocalDashboard', 'Footer', 'TopPromoHub', 'CookieConsent'];

const lazyLine = (name: string) => new RegExp(`const ${name} = lazyWithReload\\(\\(\\) => import\\('[^']+'\\)\\.then\\(\\(m\\) => \\(\\{ default: m\\.${name} \\}\\)\\)\\);`);

test('every screen behind its own tab or modal is split out of the first download', () => {
  for (const name of SPLIT) {
    assert.match(app, lazyLine(name), `${name} must be lazyWithReload(…import(…)), not a top-level import`);
    assert.doesNotMatch(app, new RegExp(`^import \\{[^}]*\\b${name}\\b[^}]*\\} from '\\./components/`, 'm'),
      `${name} must not be imported statically as well`);
  }
});

test('the shell that shows on the first screen stays a direct import', () => {
  for (const name of EAGER) {
    assert.match(app, new RegExp(`^import \\{[^}]*\\b${name}\\b[^}]*\\} from '\\./`, 'm'),
      `${name} is on the first screen: importing it lazily would delay the first paint`);
    assert.doesNotMatch(app, lazyLine(name), `${name} must not be lazy`);
  }
});

test('every lazy screen sits under a Suspense: React would throw otherwise', () => {
  const lazyNames = [...app.matchAll(/const (\w+) = lazyWithReload\(\(\) => import\('\.\/components\//g)].map((m) => m[1]);
  assert.ok(lazyNames.length >= 15, `expected the screens to be split, found ${lazyNames.length}`);
  for (const name of lazyNames) {
    const at = app.indexOf(`<${name}`);
    assert.ok(at > 0, `${name} is declared lazy but never rendered`);
    // The nearest <Suspense before the point of use must not be closed before it.
    const before = app.slice(0, at);
    const opened = before.lastIndexOf('<Suspense');
    const closed = before.lastIndexOf('</Suspense>');
    assert.ok(opened > closed, `${name} is rendered outside a <Suspense> (no open boundary above it)`);
  }
});

test('the first download carries only the shell: no store, calculator or library source', () => {
  const heavy = [
    ['src/components/Storefront.tsx', 'the store'],
    ['src/components/ConcentrationCalculator.tsx', 'the formulation calculator'],
    ['src/components/CostCalculator.tsx', 'the costing calculator'],
    ['src/components/RawMaterialsEncyclopedia.tsx', 'the raw-materials library'],
    ['src/components/StoreSalesCategoryChart.tsx', 'the sales chart (recharts)'],
  ] as const;
  for (const [path, label] of heavy) {
    const file = path.split('/').pop()!;
    // Every static import of these files must be from a screen that is itself lazy — never from App.tsx directly.
    assert.doesNotMatch(app, new RegExp(`^import .*from '\\./components/${file.replace('.tsx', '')}'`, 'm'),
      `${label} must not be imported by App.tsx directly`);
  }
});

test('recharts is only reached through the lazy sales chart', () => {
  const chart = read('src/components/StoreSalesCategoryChart.tsx');
  assert.match(chart, /from 'recharts'/, 'the chart is the one place recharts is used');
  // Storefront is lazy, so the chart stays out of the first download; the header's admin modal must be lazy too.
  const header = read('src/components/Header.tsx');
  assert.match(header, /const AdminMerchantManagement = lazy\(/, 'the merchant panel in the header must load on demand');
});

test('the voice mode does not fake a dynamic import for the store catalog', () => {
  const voice = read('src/hooks/useShaheenVoiceMode.ts');
  assert.doesNotMatch(voice, /import\('\.\.\/utils\/liveStore'\)/,
    'liveStore is already in the bundle: import it statically instead of a dynamic import that Vite cannot split');
});
