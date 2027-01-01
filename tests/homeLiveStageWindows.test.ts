import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HomeHub } from '../src/components/HomeHub';
import { SectionsGateway } from '../src/components/SectionsGateway';
import type { FormulationState } from '../src/types/perfume';
import type { UserDetailedAddress } from '../src/types/address';
import { REGIONAL_ENVIRONMENTS } from '../src/utils/environmentAdapter';

const formulation: FormulationState = {
  bottleVolumeMl: 50,
  batchCount: 1,
  concentrationPercent: 20,
  concentrationType: 'edp',
  alcoholPercentage: 80,
  waterPercent: 0,
  fixativePercent: 2,
  oilDensity: 0.9,
  alcoholDensity: 0.79,
  unitMode: 'ml',
};

const detailedAddress: UserDetailedAddress = {
  facilityName: '',
  facilityType: 'home_studio',
  countryCode: 'EG',
  cityName: '',
  districtName: '',
  streetAddress: '',
  postalCode: '',
  taxOrCommercialId: '',
  phone: '',
  email: '',
};

test('SectionsGateway renders 7lol-inspired obsidian stage windows for all 4 destinations in AR and EN', () => {
  for (const lang of ['ar', 'en'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(SectionsGateway, { currentLang: lang, onNavigate: () => {} }),
    );
    assert.match(html, /sham-stage-shell/);
    assert.match(html, /sham-stage-card/);
    assert.match(html, /sham-stage-vis/);
    assert.match(html, /sham-bone-pill/);
    assert.match(html, /data-testid="gateway-perfumes"/);
    assert.match(html, /data-testid="gateway-cosmetics"/);
    assert.match(html, /data-testid="gateway-islamic-library"/);
    assert.match(html, /data-testid="gateway-workspace"/);
  }
});

test('HomeHub renders numbered 7lol-style live stage windows (.sham-stage-vis) across lab, business, knowledge, and AI categories', () => {
  const originalConsoleError = console.error;
  console.error = (...args: Parameters<typeof console.error>) => {
    if (String(args[0]).startsWith('An empty string (')) return;
    originalConsoleError(...args);
  };
  try {
    const html = renderToStaticMarkup(
      React.createElement(HomeHub, {
        onNavigate: () => {},
        currentLang: 'ar',
        formulation,
        pyramidNotes: [],
        savedFormulas: [],
        currentEnvironment: REGIONAL_ENVIRONMENTS.egypt,
        detailedAddress,
        currentUser: null,
        onOpenEnvironmentModal: () => {},
        onOpenPrivacyModal: () => {},
        onOpenAuthModal: () => {},
        onOpenSpecModal: () => {},
        gatewaySlot: React.createElement(SectionsGateway, { currentLang: 'ar', onNavigate: () => {} }),
      }),
    );
    // Act 1: 7lol.online full-viewport chaos-to-order stage + floating fragments + live SVG wires + ledger
    assert.match(html, /data-testid="sham-7lol-progress"/);
    assert.match(html, /data-testid="sham-7lol-hero-stage"/);
    assert.match(html, /data-testid="sham-7lol-chapter"/);
    assert.match(html, /data-testid="sham-7lol-order-toggle"/);
    assert.match(html, /sham-7lol-wa/);
    assert.match(html, /sham-7lol-cell/);
    assert.match(html, /sham-7lol-note/);
    assert.match(html, /sham-7lol-rcpt/);
    assert.match(html, /sham-7lol-call/);
    assert.match(html, /sham-7lol-node/);
    assert.match(html, /sham-7lol-rec/);
    // Act 2: Gateway slot rendered right after Act 1 with live canvas & Problem/Solution ledger
    assert.match(html, /id="sham-act-work"/);
    assert.match(html, /data-testid="sham-7lol-work-canvas"/);
    assert.match(html, /data-testid="sections-gateway"/);
    // Act 3, Act 4 & Act 5 anchors
    assert.match(html, /id="sham-act-stack"/);
    assert.match(html, /data-testid="sham-7lol-stack"/);
    assert.match(html, /id="sham-act-lab"/);
    assert.match(html, /id="sham-act-start"/);
    // Act 4: Live portal stage windows
    assert.match(html, /SHAM · LIVE PORTAL STAGE/);
    assert.match(html, /sham-stage-vis/);
    assert.match(html, /sham-wire-dash/);
    assert.match(html, /sham-bone-pill/);
    assert.match(html, /data-portal-id="portal_concentration"/);
    assert.match(html, /data-testid="home-journey-01"/);
    assert.match(html, /data-testid="home-journey-04"/);

    const appSource = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
    assert.match(appSource, /sham-7lol-home-root bg-\[#0b0907\]/);
    assert.match(appSource, /sham-7lol-canvas/);
    assert.match(appSource, /startCollapsed=\{activeTab !== 'store'\}/);
  } finally {
    console.error = originalConsoleError;
  }
});

test('SectionStageHeader and static SEO/product generators apply the 7lol obsidian-amber (#0b0907) stage across all inner sections and static pages', async () => {
  const { SectionStageHeader } = await import('../src/components/SectionStageHeader');
  const { renderToolsIndex } = await import('../src/seo/artifacts');
  const productRenderSource = fs.readFileSync(new URL('../scripts/product-pages/render.ts', import.meta.url), 'utf8');

  for (const tab of ['studio', 'formula_intelligence', 'pyramid', 'costing', 'cosmetics', 'academy', 'developer_level', 'store', 'community', 'islamic_library']) {
    const arHtml = renderToStaticMarkup(
      React.createElement(SectionStageHeader, {
        activeTab: tab,
        currentLang: 'ar',
        bottleVolumeMl: 50,
        concentrationPercent: 20,
        currencyCode: 'USD',
        savedCount: 4,
        activeProjectName: 'Oud Royal',
        onNavigate: () => {},
      }),
    );
    assert.match(arHtml, /data-testid="section-stage-header"/);

    const enHtml = renderToStaticMarkup(
      React.createElement(SectionStageHeader, {
        activeTab: tab,
        currentLang: 'en',
        bottleVolumeMl: 50,
        concentrationPercent: 20,
        currencyCode: 'USD',
        savedCount: 4,
        onNavigate: () => {},
      }),
    );
    assert.match(enHtml, /data-testid="section-stage-header"/);
    assert.doesNotMatch(enHtml, /[\u0600-\u06FF]/, `English SectionStageHeader for ${tab} must not leak Arabic script`);
  }

  // Roadmap P0.2: compact stage keeps every badge/title/link but tightens the block and clamps
  // the description to two lines (full text stays in the DOM and in the tooltip).
  for (const lang of ['ar', 'en'] as const) {
    const compactHtml = renderToStaticMarkup(
      React.createElement(SectionStageHeader, {
        activeTab: 'store',
        currentLang: lang,
        bottleVolumeMl: 50,
        concentrationPercent: 20,
        currencyCode: 'USD',
        savedCount: 4,
        onNavigate: () => {},
        compact: true,
      }),
    );
    assert.match(compactHtml, /data-testid="section-stage-header" data-compact="true"/, `compact stage renders for ${lang}`);
    assert.match(compactHtml, /line-clamp-2/, 'compact description is clamped to two lines');
    if (lang === 'en') assert.doesNotMatch(compactHtml, /[\u0600-\u06FF]/, 'compact English stage must not leak Arabic script');
  }

  const toolsIndexHtml = renderToolsIndex([], { siteUrl: 'https://spculculat-oss.github.io/Sham-Perfume/' });
  assert.match(toolsIndexHtml, /background:#0b0907;color:#f4ece2/);
  assert.match(productRenderSource, /background:#0b0907;color:#f4ece2/);
});

