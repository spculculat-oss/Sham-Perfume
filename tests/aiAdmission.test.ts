import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import { AiAdmissionBusyError, AiAdmissionGate, aiAdmissionConfig, createAiAdmissionMiddleware, isAiAdmissionRequest } from '../server/core/aiAdmission';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test('AI admission configuration inherits the provider cap and bounds every setting', () => {
  assert.deepEqual(aiAdmissionConfig({}), {
    maxConcurrent: 300, maxQueued: 500, queueWaitMs: 8000, retryAfterMs: 5000, maxQueueBodyBytes: 64 * 1024,
  });
  assert.equal(aiAdmissionConfig({ SHAM_PROVIDER_MAX_CONCURRENT: '700' }).maxConcurrent, 700);
  assert.deepEqual(aiAdmissionConfig({ SHAM_AI_MAX_CONCURRENT: '9999', SHAM_AI_MAX_QUEUE: '-1', SHAM_AI_QUEUE_WAIT_SECONDS: '90' }), {
    maxConcurrent: 900, maxQueued: 0, queueWaitMs: 50_000, retryAfterMs: 5000, maxQueueBodyBytes: 64 * 1024,
  });
});

test('the gate admits up to its cap, queues FIFO, and rejects instead of growing without bound', async () => {
  const gate = new AiAdmissionGate({ maxConcurrent: 1, maxQueued: 1, queueWaitMs: 1000, retryAfterMs: 2000, maxQueueBodyBytes: 64 });
  const releaseFirst = await gate.acquire();
  const secondPromise = gate.acquire();
  await Promise.resolve();
  assert.deepEqual({ active: gate.active, waiting: gate.waiting }, { active: 1, waiting: 1 });
  await assert.rejects(gate.acquire(), (error: unknown) => error instanceof AiAdmissionBusyError && error.reason === 'queue_full');
  releaseFirst();
  const releaseSecond = await secondPromise;
  assert.equal(gate.active, 1, 'the queued request receives the released slot');
  releaseSecond();
  releaseSecond();
  assert.deepEqual({ active: gate.active, waiting: gate.waiting }, { active: 0, waiting: 0 });
  assert.equal(gate.snapshot().rejected, 1);
});

test('timed-out and aborted waiters are removed and never consume a slot later', async () => {
  const gate = new AiAdmissionGate({ maxConcurrent: 1, maxQueued: 2, queueWaitMs: 20, retryAfterMs: 1000, maxQueueBodyBytes: 64 });
  const releaseFirst = await gate.acquire();
  await assert.rejects(gate.acquire(), (error: unknown) => error instanceof AiAdmissionBusyError && error.reason === 'wait_timeout');
  const controller = new AbortController();
  const aborted = gate.acquire(controller.signal);
  controller.abort(new Error('left page'));
  await assert.rejects(aborted, /left page/);
  assert.equal(gate.waiting, 0);
  releaseFirst();
  await sleep(30);
  assert.equal(gate.active, 0);
});

test('only public AI POST routes enter admission; read-only and ordinary writes pass through', () => {
  assert.equal(isAiAdmissionRequest('POST', '/api/chat'), true);
  assert.equal(isAiAdmissionRequest('POST', '/api/ai/music'), true);
  assert.equal(isAiAdmissionRequest('POST', '/api/chat/'), true);
  assert.equal(isAiAdmissionRequest('GET', '/api/chat'), false);
  assert.equal(isAiAdmissionRequest('POST', '/api/assistant/feedback'), false);
  assert.equal(isAiAdmissionRequest('POST', '/api/checkout'), false);
});

test('middleware returns retryable busy for chat, passes non-AI routes, and does not queue large uploads', async () => {
  const gate = new AiAdmissionGate({ maxConcurrent: 1, maxQueued: 2, queueWaitMs: 1000, retryAfterMs: 3000, maxQueueBodyBytes: 16 });
  const app = express();
  app.use(createAiAdmissionMiddleware(gate)); // intentionally before parsing, as in server/app.ts
  app.use(express.json());
  let unblock!: () => void;
  let started!: () => void;
  const blocked = new Promise<void>((resolve) => { unblock = resolve; });
  const routeStarted = new Promise<void>((resolve) => { started = resolve; });
  app.post('/api/chat', async (_req, res) => { started(); await blocked; res.json({ reply: 'ok' }); });
  app.post('/api/not-ai', (_req, res) => res.json({ ok: true }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const first = fetch(`${url}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'hello' }) });
    await routeStarted;
    const ordinary = await fetch(`${url}/api/not-ai`, { method: 'POST', body: '{}' });
    assert.equal(ordinary.status, 200, 'non-AI routes are unaffected by a full AI slot');
    const busy = await fetch(`${url}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'again' }) });
    assert.equal(busy.status, 503);
    assert.equal(busy.headers.get('retry-after'), '3');
    assert.equal((await busy.json() as { code: string }).code, 'SHAHEEN_BUSY');
    assert.equal(gate.waiting, 0, 'the second body is over the configured queue size, so it fails fast');
    unblock();
    assert.equal((await (await first).json() as { reply: string }).reply, 'ok');
    assert.equal(gate.active, 0, 'the slot is released when the response finishes');
  } finally {
    unblock();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
