/**
 * «فيه نسخة جديدة من الموقع»: the stamp the build writes into index.html, read back by a page that is already open.
 * The point is narrow and worth a test of its own: a merchant who keeps a tab open for an hour must still be told that
 * the site moved on — and a page whose stamp matches must stay completely silent.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildFromHtml, ownBuild } from '../src/components/FreshBuild';

const page = (content: string) => `<!doctype html><html><head><meta charset="utf-8"><meta name="sham-build" content="${content}"><title>x</title></head><body></body></html>`;

test('the build stamp is read from the page the site serves now', () => {
  assert.equal(buildFromHtml(page('2026-12-11T23:40:00.000Z')), '2026-12-11T23:40:00.000Z');
  assert.equal(buildFromHtml('<meta  name="sham-build"  content="v-2">'), 'v-2');
  assert.equal(buildFromHtml('<meta content="v-3" name="sham-build">'), 'v-3', 'the attributes may come in any order');
  assert.equal(buildFromHtml('<html></html>'), '', 'an unbuilt page has no stamp');
  assert.equal(buildFromHtml(''), '');
  assert.equal(buildFromHtml('<meta name="sham-other" content="x">'), '', 'a different meta is never mistaken for it');
});

test('a page that is not the built site knows no stamp, and the notice renders nothing then', async () => {
  assert.equal(ownBuild(), '', 'no document in the test, no stamp — never a crash');
  const React = (await import('react')).default;
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { FreshBuild } = await import('../src/components/FreshBuild');
  assert.equal(renderToStaticMarkup(React.createElement(FreshBuild, { lang: 'ar' })), '', 'a current page shows nothing at all');
});
