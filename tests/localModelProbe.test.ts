import assert from 'node:assert/strict';
import { test } from 'node:test';
import { probeLocalModel } from '../server/core/engines';

test('local model probe reports unconfigured when no self-hosted model exists', async () => {
  assert.deepEqual(await probeLocalModel({ env: { SHAM_AI_PLATFORMS: 'off' } }), { status: 'not_configured' });
});

test('local model probe never contacts a remote model endpoint', async () => {
  let calls = 0;
  const fetcher = (async () => { calls++; throw new Error('remote request must not happen'); }) as unknown as typeof fetch;
  const result = await probeLocalModel({
    env: { SHAM_AI_PLATFORMS: 'off', SHAM_LLM_BASE_URL: 'https://example.invalid/v1' },
    fetch: fetcher,
  });
  assert.deepEqual(result, { status: 'blocked_remote' });
  assert.equal(calls, 0);
});

test('local model probe checks the local OpenAI-compatible models endpoint without requiring an API key', async () => {
  let requestedUrl = '';
  let authorization: string | null = null;
  let redirectMode: RequestRedirect | undefined;
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    redirectMode = init?.redirect;
    requestedUrl = String(input);
    authorization = new Headers(init?.headers).get('authorization');
    return new Response(JSON.stringify({ data: [{ id: 'qwen-local' }] }), {
      status: 200, headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  const result = await probeLocalModel({
    env: { SHAM_AI_PLATFORMS: 'off', SHAM_LLM_BASE_URL: 'http://127.0.0.1:11434/v1', SHAM_LLM_MODEL: 'qwen-local' },
    fetch: fetcher,
  });
  assert.equal(result.status, 'ready');
  assert.equal(result.model, 'qwen-local');
  assert.match(requestedUrl, /^http:\/\/127\.0\.0\.1:11434\/v1\/models$/);
  assert.equal(authorization, null);
  assert.equal(redirectMode, 'manual');
});

test('local model probe reports unreachable without leaking transport errors', async () => {
  const fetcher = (async () => { throw new Error('sensitive local transport detail'); }) as unknown as typeof fetch;
  const result = await probeLocalModel({
    env: { SHAM_AI_PLATFORMS: 'off', SHAM_LLM_BASE_URL: 'http://localhost:11434/v1' },
    fetch: fetcher,
  });
  assert.equal(result.status, 'unreachable');
  assert.equal(JSON.stringify(result).includes('sensitive'), false);
});

test('local model probe refuses to follow a local server redirect', async () => {
  let redirectMode: RequestRedirect | undefined;
  const fetcher = (async (_input: string | URL | Request, init?: RequestInit) => {
    redirectMode = init?.redirect;
    return new Response(null, { status: 302, headers: { location: 'https://example.invalid/models' } });
  }) as typeof fetch;
  const result = await probeLocalModel({
    env: { SHAM_AI_PLATFORMS: 'off', SHAM_LLM_BASE_URL: 'http://127.0.0.1:11434/v1' },
    fetch: fetcher,
  });
  assert.equal(redirectMode, 'manual');
  assert.equal(result.status, 'unexpected_response');
});
