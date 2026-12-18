import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import WebSocket from 'ws';
import { voiceEnabled } from '../server/voiceSpeak';
import { videoAccess } from '../server/videoEngine';
import { hasNanoBanana3Credentials } from '../server/nanoBanana3';
import { readImage, ImageReadError } from '../server/imageReader';
import { drawImage } from '../server/workspace';
import { createAgentAiClient } from '../server/shaheenAgent';
import { createMapsRouter } from '../server/maps';
import { attachLiveVoiceServer } from '../server/liveVoice';

const OFF = {
  SHAM_AI_PLATFORMS: 'off',
  GEMINI_API_KEY: 'configured-but-must-not-be-used',
  SHAM_VOICE_ENGINE: 'on',
  SHAM_VIDEO_ENGINE: 'everyone',
  GOOGLE_CLOUD_PROJECT_ID: 'sham-project',
  GOOGLE_CLOUD_CLIENT_EMAIL: 'robot@sham-project.iam.gserviceaccount.com',
  GOOGLE_CLOUD_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nnot-a-real-key\n-----END PRIVATE KEY-----',
};

test('owner self-owned mode disables every direct hosted AI engine even when credentials remain', () => {
  assert.equal(voiceEnabled(OFF), false);
  assert.equal(videoAccess(OFF), 'off');
  assert.equal(hasNanoBanana3Credentials(OFF), false);
  assert.throws(() => createAgentAiClient(OFF), /محركات الذكاء الخارجية مغلقة/);
});

test('vision and image generation do not make an outbound request while hosted AI is disabled', async () => {
  let calls = 0;
  const fetcher = (async () => { calls++; throw new Error('outbound request must not happen'); }) as unknown as typeof fetch;
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/1f8AAAAASUVORK5CYII=';
  await assert.rejects(readImage(png, 'ar', { env: OFF, fetch: fetcher }), (error: unknown) =>
    error instanceof ImageReadError && error.code === 'NO_VISION_ENGINE');
  const image = await drawImage('A perfume bottle on a studio table', undefined, { env: OFF, fetch: fetcher });
  assert.ok('failure' in image && image.failure === 'no_engine');
  assert.equal(calls, 0);
});

test('live voice refuses to connect to Gemini when the owner has closed hosted AI', async () => {
  const server = createServer();
  attachLiveVoiceServer(server, OFF);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const client = new WebSocket(`ws://127.0.0.1:${port}/ws/live`);
  try {
    const payload = await new Promise<Record<string, unknown>>((resolve, reject) => {
      client.once('message', (raw) => resolve(JSON.parse(raw.toString()) as Record<string, unknown>));
      client.once('error', reject);
      client.once('unexpected-response', (_req, res) => reject(new Error(`Unexpected HTTP response ${res.statusCode}`)));
    });
    assert.equal(payload.code, 'AI_PLATFORMS_DISABLED');
  } finally {
    client.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('maps grounding is blocked before it can call Gemini', async () => {
  const app = express();
  app.use(express.json());
  app.use(createMapsRouter(OFF));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const port = (server.address() as AddressInfo).port;
  try {
    const response = await fetch(`http://127.0.0.1:${port}/maps/grounding`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: 'مواد عطرية في جراس' }),
    });
    const data = await response.json() as { code?: string };
    assert.equal(response.status, 503);
    assert.equal(data.code, 'AI_PLATFORMS_DISABLED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
