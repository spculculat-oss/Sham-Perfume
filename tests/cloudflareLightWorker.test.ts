import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createLightWorker, type KVStore, type WorkerEnv } from '../scripts/light/cloudflare/worker.ts';
import { JOBS } from '../scripts/light/jobs.ts';

function fakeSiteFetch(): typeof fetch {
  return (async (input: string | URL | Request) => {
    const path = new URL(String(input)).pathname;
    if (path === '/api/health') return new Response('{"status":"ok"}', { status: 200 });
    if (path === '/') return new Response(`<html>${'x'.repeat(2500)}</html>`, { status: 200 });
    if (path === '/api/products') return new Response('{"products":[{"id":"1"}]}', { status: 200 });
    if (path === '/api/store/payments') return new Response('{"enabled":true}', { status: 200 });
    if (path === '/api/community/status') return new Response('{"enabled":true}', { status: 200 });
    if (path === '/api/admin/overview') return new Response('', { status: 401 });
    if (path === '/sitemap.xml') return new Response(`<urlset>${'u'.repeat(10_500)}</urlset>`, { status: 200 });
    return new Response('missing', { status: 404 });
  }) as typeof fetch;
}

function memoryKv(): KVStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    async get<T>(key: string): Promise<T | null> {
      const raw = map.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    },
    async put(key: string, value: string): Promise<void> {
      map.set(key, value);
    },
  };
}

test('Cloudflare light worker answers /health and populates /status on first cold call', async () => {
  let clock = Date.parse('2026-11-13T10:00:00Z');
  const worker = createLightWorker({ fetch: fakeSiteFetch(), now: () => clock });
  const env: WorkerEnv = { LIGHT_SITE_URL: 'https://site.test' };

  const health = await worker.fetch(new Request('https://worker.test/health'), env);
  assert.equal(health.status, 200);
  assert.equal(await health.text(), 'ok');

  const statusRes = await worker.fetch(new Request('https://worker.test/status'), env);
  assert.equal(statusRes.status, 200);
  const body = await statusRes.json() as {
    ok: boolean; persistence: string; runs: { workflow: string; conclusion: string }[];
  };
  assert.equal(body.ok, true);
  assert.equal(body.persistence, 'memory');
  assert.equal(body.runs.length, JOBS.length);
  assert.ok(body.runs.every((r) => r.conclusion === 'success'));

  const htmlRes = await worker.fetch(new Request('https://worker.test/'), env);
  assert.equal(htmlRes.status, 200);
  const html = await htmlRes.text();
  assert.match(html, /الروبوتات الخفيفة/);
  assert.match(html, /تمام/);
  clock += 60_000;
});

test('Cloudflare light worker scheduled() persists runs to KV and respects LIGHT_ENABLED=0', async () => {
  let clock = Date.parse('2026-11-13T10:00:00Z');
  const kv = memoryKv();
  const worker = createLightWorker({ fetch: fakeSiteFetch(), now: () => clock });
  const env: WorkerEnv = { LIGHT_SITE_URL: 'https://site.test', SHAM_LIGHT_KV: kv };

  await worker.scheduled({ scheduledTime: clock, cron: '*/10 * * * *' }, env);
  assert.ok(kv.map.has('state:v1'));

  const freshWorker = createLightWorker({ fetch: fakeSiteFetch(), now: () => clock + 30_000 });
  const statusRes = await freshWorker.fetch(new Request('https://worker.test/status'), env);
  const body = await statusRes.json() as { persistence: string; runs: unknown[] };
  assert.equal(body.persistence, 'kv');
  assert.equal(body.runs.length, JOBS.length);

  const pausedWorker = createLightWorker({ fetch: fakeSiteFetch(), now: () => clock });
  const pausedRes = await pausedWorker.fetch(new Request('https://worker.test/status'), {
    LIGHT_SITE_URL: 'https://site.test',
    LIGHT_ENABLED: '0',
  });
  const paused = await pausedRes.json() as { enabled: boolean; runs: unknown[] };
  assert.equal(paused.enabled, false);
  assert.equal(paused.runs.length, 0);
});

test('wrangler.jsonc configures the Cloudflare Worker without secrets or fake KV IDs', () => {
  const raw = readFileSync(new URL('../scripts/light/cloudflare/wrangler.jsonc', import.meta.url), 'utf8');
  const stripped = raw.replace(/^\s*\/\/.*$/gm, '');
  const parsed = JSON.parse(stripped) as {
    name: string;
    main: string;
    triggers: { crons: string[] };
    vars: { LIGHT_SITE_URL: string };
  };
  assert.equal(parsed.name, 'sham-light-robots');
  assert.equal(parsed.main, 'worker.ts');
  assert.deepEqual(parsed.triggers.crons, ['*/10 * * * *']);
  assert.match(parsed.vars.LIGHT_SITE_URL, /^https:\/\//);
  assert.doesNotMatch(raw, /_KEY=|_TOKEN=/);
});
