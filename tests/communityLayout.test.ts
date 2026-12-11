import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const feed = readFileSync(new URL('../src/community/SocialPortal.tsx', import.meta.url), 'utf8');
const communityApp = readFileSync(new URL('../src/community/CommunityApp.tsx', import.meta.url), 'utf8');
const layout = readFileSync(new URL('../src/community/community-layout.css', import.meta.url), 'utf8');

test('community feed keeps its center on page scroll and pins both desktop side rails below the headers', () => {
  assert.match(communityApp, /className="sham-community-app-header sticky/);
  assert.match(layout, /\.sham-community-app-header\s*\{\s*top:\s*var\(--sham-global-header-height/);
  assert.match(layout, /@media\s*\(min-width:\s*64rem\)/);
  assert.match(layout, /\.sham-community-feed-sidebar\s*\{[^}]*position:\s*sticky/);
  assert.match(layout, /top:\s*calc\(var\(--sham-global-header-height,[^)]+\)\s*\+\s*4\.5rem\)/);
  assert.match(layout, /max-height:\s*calc\(100dvh\s*-\s*var\(--sham-global-header-height,[^)]+\)\s*-\s*5\.5rem\)/);

  assert.match(feed, /<aside className="hidden space-y-4 xl:block sham-community-feed-sidebar">/);
  assert.match(feed, /<aside className="space-y-4 sham-community-feed-sidebar">\s*<PeoplePanel/);
  const center = feed.split('/* Center Column: Stories, Composer, Feed Filter, Posts */')[1]?.split('/* Right Column: Online Contacts, Friend Requests, Trending Salon */')[0] || '';
  assert.match(center, /<div className="space-y-4 min-w-0">/);
  assert.doesNotMatch(center, /className="[^"]*(?:h-dvh|overflow-y-auto)[^"]*"/);
});
