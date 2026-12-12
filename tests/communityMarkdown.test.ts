import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CommunityMarkdown } from '../src/community/CommunityMarkdown';

const render = (text: string) => renderToStaticMarkup(React.createElement(CommunityMarkdown, { text }));

test('renders Markdown pipe tables as semantic table markup and keeps surrounding text', () => {
  const html = render('مقارنة\n\n| الخام | النسبة |\n| --- | ---: |\n| ورد | 12% |\n| مسك | 3% |\n\nالخلاصة');
  assert.match(html, /<table/);
  assert.match(html, /<th[^>]*>الخام<\/th>/);
  assert.match(html, /<td[^>]*>12%<\/td>/);
  assert.match(html, /<td[^>]*>مسك<\/td>/);
  assert.match(html, /مقارنة/);
  assert.match(html, /الخلاصة/);
});

test('renders escaped pipes in cells without adding a column and never interprets HTML', () => {
  const html = render('| الاسم | الوصف |\n| --- | --- |\n| عطر | ورد \\| ياسمين |\n| <img src=x onerror=alert(1)> | <script>bad()</script> |');
  assert.match(html, /ورد \| ياسمين/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&lt;script&gt;bad\(\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<img\b|<script\b/i);
});

test('non-table text and safe links keep their original content', () => {
  const html = render('First line\nSecond line https://example.com');
  assert.match(html, /First line\nSecond line/);
  assert.match(html, /href="https:\/\/example\.com\/"/);
});
