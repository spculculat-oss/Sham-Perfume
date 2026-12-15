import assert from 'node:assert/strict';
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
      }),
    );
    assert.match(html, /SHAM · LIVE PORTAL STAGE/);
    assert.match(html, /sham-stage-vis/);
    assert.match(html, /sham-wire-dash/);
    assert.match(html, /sham-bone-pill/);
    assert.match(html, /data-portal-id="portal_concentration"/);
    assert.match(html, /data-testid="home-journey-01"/);
    assert.match(html, /data-testid="home-journey-04"/);
  } finally {
    console.error = originalConsoleError;
  }
});
