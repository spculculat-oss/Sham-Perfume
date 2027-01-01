import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { registerDock } from '../src/utils/floatingDocks';

// Roadmap P0.1: the floating helpers keep their own drag/hide/remembered spots, and the side tab is
// the single Sham Quick Access door: always present while a launcher is on the page, listing every
// mounted icon, with page-aware quick links (store hides while shopping; support is the site mailto).

const dockSrc = () => readFileSync(new URL('../src/components/FloatingDock.tsx', import.meta.url), 'utf8');

test('the quick-access tab is present whenever a launcher is mounted, even with nothing hidden or moved', async () => {
  const { FloatingDockManager } = await import('../src/components/FloatingDock');
  const off1 = registerDock('shaheen');
  const off2 = registerDock('messenger');
  try {
    const html = renderToStaticMarkup(
      React.createElement(FloatingDockManager, { lang: 'ar', onNavigate: () => {}, activeTab: 'home' }),
    );
    assert.match(html, /data-testid="floating-dock-manager"/, 'tab renders with pristine dock states');
    assert.match(html, /الوصول السريع لشام/, 'tab is labelled as Sham Quick Access');
    const adminHtml = renderToStaticMarkup(React.createElement(FloatingDockManager, { lang: 'ar' }));
    assert.match(adminHtml, /data-testid="floating-dock-manager"/, 'admin usage without navigation props still renders the tab');
  } finally {
    off1();
    off2();
  }
  const empty = renderToStaticMarkup(React.createElement(FloatingDockManager, { lang: 'ar' }));
  assert.equal(empty, '', 'with no launcher on the page the tab stays away');
});

test('the panel lists every mounted icon on the dark identity, with page-aware quick links', () => {
  const src = dockSrc();
  assert.doesNotMatch(src, /\{listed\.map/, 'the panel is no longer limited to hidden/moved icons');
  assert.doesNotMatch(src, /if \(!listed\.length\) return null/, 'no hidden/moved gate on the tab anymore');
  assert.match(src, /\{onPage\.map/, 'every mounted dock is listed');
  assert.match(src, /onNavigate\('store'\)/, 'the store quick link navigates in-site');
  assert.match(src, /activeTab !== 'store' && activeTab !== 'productDetail'/, 'the store link hides while already shopping');
  assert.match(src, /contactMailto\('support', lang\)/, 'support uses the site’s one configured mailto');
  assert.match(src, /bg-gradient-to-br from-\[#16110d\] via-\[#110d0a\] to-\[#0c0907\]/, 'panel carries the obsidian identity');
});
