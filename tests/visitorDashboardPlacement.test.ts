import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('the visitor clock lives in one optional space under the page on every route (roadmap P0.2)', () => {
  // The dashboard used to sit above the content on regular routes; the roadmap moved the local
  // clock/weather info under the page everywhere so the page itself is read first.
  const header = app.indexOf('<Header');
  const firstTabContent = app.indexOf("{activeTab === 'studio' && (");
  const clock = app.indexOf('{clockDashboard}');
  const footer = app.indexOf('<Footer');
  assert.ok(header >= 0 && firstTabContent > header && clock > firstTabContent && footer > clock, 'the shared clock sits under the page content, above the footer, on every route');
  assert.doesNotMatch(app, /\{!clockBelow && clockDashboard\}/, 'no clock slot above the page anymore');
  assert.doesNotMatch(app, /const clockBelow/, 'the per-route clock placement switch is gone');
  assert.equal(app.match(/\{clockDashboard\}/g)?.length, 1, 'exactly one shared clock instance');
  assert.match(app, /const clockDashboard = <VisitorLocalDashboard currentLang=\{currentLang\} showHomeDetails=\{activeTab === 'home'\}/);
});

test('Home has one top headline strip directly above its clock, not other routes’ compact tools', () => {
  const dashboard = readFileSync(new URL('../src/components/VisitorLocalDashboard.tsx', import.meta.url), 'utf8');
  const compact = dashboard.indexOf('data-clock-layout="compact"');
  const home = dashboard.indexOf('data-clock-layout="home"');
  const strip = dashboard.indexOf('<HomeHeadlineBriefing');
  const clock = dashboard.indexOf('className="clock-glass', home);
  assert.ok(compact >= 0 && home > compact && strip > home && clock > strip);
  assert.equal(dashboard.match(/<HomeHeadlineBriefing\b/g)?.length, 1);
});
