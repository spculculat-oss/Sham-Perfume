import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import express from 'express';
import { createWorkspaceRouter } from '../server/workspace';
import {
  extractQuotableLine,
  parseArxivAtom,
  scorePulseItems,
  type RawPulseItem,
} from '../server/workspace/last30days';
import { detectPulseMode, parsePulse30Command } from '../src/utils/pulse30Command';

test('pulse30 command parser supports English and Arabic slash aliases and window flags', () => {
  assert.deepEqual(parsePulse30Command('/last30days Oud & Ambroxan'), { topic: 'Oud & Ambroxan', days: 30 });
  assert.deepEqual(parsePulse30Command('/last30days "Apple vs Google" --days 14'), { topic: 'Apple vs Google', days: 14 });
  assert.deepEqual(parsePulse30Command('/نبض30 اتجاهات عطور النيش 7d'), { topic: 'اتجاهات عطور النيش', days: 7 });
  assert.deepEqual(parsePulse30Command('/30 Bergamot pricing'), { topic: 'Bergamot pricing', days: 30 });
  assert.equal(parsePulse30Command('سؤال عادي بدون أمر'), null);
  assert.equal(parsePulse30Command('/last30days   '), null);
});

test('pulse30 mode detector classifies compare, discover, howto, and general topics', () => {
  assert.deepEqual(detectPulseMode('Ambroxan vs Iso E Super'), { mode: 'compare', sides: ['Ambroxan', 'Iso E Super'] });
  assert.deepEqual(detectPulseMode('مقارنة بين العود الهندي و العود الكمبودي'), { mode: 'compare', sides: ['العود الهندي', 'العود الكمبودي'] });
  assert.equal(detectPulseMode("What's exploding in perfumery molecules?").mode, 'discover');
  assert.equal(detectPulseMode('أحدث اتجاهات العطور الصيفية').mode, 'discover');
  assert.equal(detectPulseMode('Image prompting best practices').mode, 'howto');
  assert.equal(detectPulseMode('Givaudan raw materials').mode, 'general');
});

test('scorePulseItems drops stale >30d items, deduplicates URLs, and ranks real engagement higher', () => {
  const nowMs = Date.parse('2026-12-13T12:00:00Z');
  const raw: RawPulseItem[] = [
    {
      source: 'web',
      title: 'Ambroxan overview blog',
      url: 'https://example.com/blog?utm_source=x',
      snippet: 'General blog post with no engagement metrics.',
      publishedAt: '2026-12-10T12:00:00Z',
      metrics: {},
    },
    {
      source: 'web',
      title: 'Ambroxan overview blog duplicate',
      url: 'https://example.com/blog',
      snippet: 'Duplicate URL after stripping tracking query.',
      publishedAt: '2026-12-10T12:00:00Z',
      metrics: {},
    },
    {
      source: 'reddit',
      title: 'Ambroxan batch comparison by perfumers',
      url: 'https://www.reddit.com/r/DIYfragrance/comments/abc/ambroxan',
      snippet: 'Tested three suppliers side by side; purity made a dramatic difference in drydown.',
      quote: extractQuotableLine('Tested three suppliers side by side; purity made a dramatic difference in drydown.'),
      community: 'r/DIYfragrance',
      publishedAt: '2026-12-11T10:00:00Z',
      metrics: { upvotes: 950, comments: 140 },
    },
    {
      source: 'reddit',
      title: 'Old stale thread from 2024',
      url: 'https://www.reddit.com/r/DIYfragrance/comments/old/ambroxan',
      snippet: 'Outdated thread outside 30-day window.',
      publishedAt: '2024-05-01T00:00:00Z',
      metrics: { upvotes: 5000, comments: 800 },
    },
  ];

  const ranked = scorePulseItems(raw, 'Ambroxan suppliers', 30, nowMs);
  assert.equal(ranked.length, 2, 'stale item dropped and duplicate URL merged');
  assert.equal(ranked[0]!.source, 'reddit', 'high-engagement community post ranks #1');
  assert.ok(ranked[0]!.score > ranked[1]!.score);
  assert.match(ranked[0]!.metricLabel, /950/);
});

test('parseArxivAtom extracts papers cleanly from Atom XML', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <feed xmlns="http://www.w3.org/2005/Atom">
    <entry>
      <id>http://arxiv.org/abs/2612.01234v1</id>
      <published>2026-12-08T09:00:00Z</published>
      <title>Molecular Olfactory Prediction with Graph Networks</title>
      <summary>We evaluate odorant receptor binding across 420 aroma molecules with calibrated uncertainty.</summary>
      <author><name>Layla Hassan</name></author>
    </entry>
  </feed>`;
  const parsed = parseArxivAtom(xml);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0]!.url, 'https://arxiv.org/abs/2612.01234v1');
  assert.equal(parsed[0]!.author, 'Layla Hassan');
  assert.match(parsed[0]!.title, /Molecular Olfactory/);
});

test('POST /api/workspace/last30days aggregates parallel sources, tolerates partial failure, and builds cited brief', async () => {
  const nowIso = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const nowSec = Math.floor((Date.now() - 2 * 86_400_000) / 1000);

  const mockFetch = (async (input: string | URL) => {
    const u = String(input);
    if (u.includes('reddit.com/search.json')) {
      return new Response(JSON.stringify({
        data: {
          children: [{
            data: {
              title: 'Oud & Ambroxan layering results after 3 weeks maceration',
              permalink: '/r/Perfumes/comments/xyz/oud_ambroxan/',
              selftext: 'After 21 days of maceration at 18% concentration, the harsh top edge smoothed completely.',
              ups: 420,
              num_comments: 67,
              subreddit_name_prefixed: 'r/Perfumes',
              author: 'perfumer_cairo',
              created_utc: nowSec,
            },
          }],
        },
      }), { status: 200 });
    }
    if (u.includes('hn.algolia.com')) {
      return new Response(JSON.stringify({
        hits: [{
          objectID: '991122',
          title: 'Open-source GC-MS spectral library for aroma compounds',
          url: 'https://example.org/gcms-aroma',
          points: 310,
          num_comments: 88,
          author: 'chem_dev',
          created_at: nowIso,
        }],
      }), { status: 200 });
    }
    if (u.includes('gamma-api.polymarket.com')) {
      return new Response(JSON.stringify({
        events: [{
          title: 'Luxury fragrance index Q4 growth above 8%?',
          slug: 'luxury-fragrance-q4',
          volume: 84000,
          updatedAt: nowIso,
          markets: [{ outcomePrices: '["0.76","0.24"]' }],
        }],
      }), { status: 200 });
    }
    if (u.includes('api.github.com')) {
      // محاكاة فشل مصدر واحد للتحقق من العزل وعدم سقوط الطلب الكلي
      return new Response('rate limit', { status: 403 });
    }
    return new Response('[]', { status: 200 });
  }) as typeof fetch;

  const app = express();
  app.use('/api/workspace', createWorkspaceRouter({
    env: { SHAM_WORKSPACE_WEB_SEARCH: 'off' },
    fetch: mockFetch,
    lookup: async () => ['93.184.216.34'],
  }));

  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/workspace`;

  try {
    // موضوع فارغ -> 400
    const bad = await fetch(`${base}/last30days`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: '   ' }),
    });
    assert.equal(bad.status, 400);

    // تشغيل كامل بدون مفاتيح نماذج خارجية -> 200 بإحاطة موثقة وإشارات مرتبة
    const ok = await fetch(`${base}/last30days`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: 'Oud Ambroxan', language: 'ar', days: 30 }),
    });
    assert.equal(ok.status, 200);
    const report = await ok.json() as any;

    assert.equal(report.window.days, 30);
    assert.equal(report.synthesizedBy, 'deterministic');
    assert.ok(report.items.length >= 3, 'collected Reddit + HN + Polymarket signals despite GitHub 403');
    const ghStat = report.sourceStats.find((s: any) => s.source === 'github');
    assert.equal(ghStat.status, 'unavailable');
    assert.match(report.briefMarkdown, /\[1\]/);
    assert.match(report.briefMarkdown, /76%/);
    assert.ok(report.copyPrompt.length > 20);
    assert.ok(Array.isArray(report.followUps) && report.followUps.length >= 2);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
});
