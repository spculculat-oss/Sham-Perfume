/**
 * Shaheen reasoning quality checks: deterministic routing and freshness guards.
 * Offline only: no LLM, paid provider, customer data, or external network.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { routeEnhanced } from '../server/core/router';
import { defaultServices } from '../server/core/seed';
import { asksForNews, newsContext } from '../server/core/liveData';

const services = defaultServices();

test('Shaheen routes English perfumery expertise to the fragrance expert, not the shop', () => {
  const result = routeEnhanced('I love oud; suggest notes for winter and improve longevity', services);
  assert.equal(result.intent, 'perfume_expert');
  assert.notEqual(result.serviceId, 'store');
});

test('Shaheen understands mixed Egyptian Arabic and English fragrance terms', () => {
  const result = routeEnhanced('بحب oud وعايز أعرف ايه notes مناسبة و longevity أعلى', services);
  assert.equal(result.intent, 'perfume_expert');
  assert.notEqual(result.serviceId, 'store');
  assert.match(String(result.entities.notes ?? ''), /عود/);
});

test('Shaheen routes a complete concentration calculation to the calculator path', () => {
  const result = routeEnhanced('احسب تخفيف العطر 50 ml على تركيز 20%', services);
  assert.equal(result.intent, 'calculate');
  assert.equal(result.entities.volumeMl, 50);
  assert.equal(result.entities.percent, 20);
});

test('Shaheen recognizes fresh perfume-news requests in Arabic and English', () => {
  assert.equal(asksForNews('ايه أحدث أخبار العطور والإطلاقات؟'), true);
  assert.equal(asksForNews('What are the latest perfume launches?'), true);
  assert.equal(asksForNews('How do I blend oud with rose?'), false);
});

test('Shaheen fails closed on current-news requests when live data is disabled', async () => {
  let networkCalled = false;
  const answer = await newsContext(
    'What are the latest perfume launches?',
    'en',
    { SHAM_LIVE_DATA: 'off' },
    (async () => {
      networkCalled = true;
      throw new Error('network should not be called');
    }) as typeof fetch,
  );
  assert.equal(answer, '');
  assert.equal(networkCalled, false);
});

test('Shaheen never presents a stale bundled bulletin as current news after a refresh failure', async () => {
  let refreshAttempted = false;
  const answer = await newsContext(
    'What are the latest perfume launches?',
    'en',
    { NODE_ENV: 'production', SHAM_LIVE_DATA_URL: 'https://offline.invalid/' },
    (async () => {
      refreshAttempted = true;
      return new Response('', { status: 503 });
    }) as typeof fetch,
  );
  assert.equal(refreshAttempted, true);
  assert.equal(answer, '', 'stale bundled headlines must not enter the current-news prompt');
});
