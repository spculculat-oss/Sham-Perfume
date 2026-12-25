import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('the visitor clock stays in the shared shell, under the page on the light home pages, the tools and the news route', () => {
  const header = app.indexOf('<Header');
  const clock = app.indexOf('{!clockBelow && clockDashboard}');
  const firstTabContent = app.indexOf("{activeTab === 'studio' && (");
  assert.ok(header >= 0 && clock > header && firstTabContent > clock, 'regular routes still have the clock just below the header');
  assert.match(app, /const inNews = activeTab === 'perfume_news';/);
  assert.match(app, /const isHomeStage = \['home', 'perfumes', 'more', 'sources'\]\.includes\(activeTab\);/);
  assert.match(app, /const clockBelow = inNews \|\| isHomeStage \|\| isToolPage;/);
  assert.match(app, /const clockDashboard = <VisitorLocalDashboard currentLang=\{currentLang\} showHomeDetails=\{activeTab === 'home'\}/);
  const news = app.indexOf('<WorldPerfumeNews');
  const clockBelow = app.indexOf('{clockBelow && clockDashboard}');
  assert.ok(news >= 0 && clockBelow > news, 'the same shared clock remains available underneath the news desk');
  assert.match(app.slice(clockBelow), /<Footer\b/, 'the clock remains above the shared footer');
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
