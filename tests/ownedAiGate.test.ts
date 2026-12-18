import assert from 'node:assert/strict';
import { test } from 'node:test';
import { voiceEnabled } from '../server/voiceSpeak';
import { videoAccess } from '../server/videoEngine';
import { hasNanoBanana3Credentials } from '../server/nanoBanana3';
import { readImage, ImageReadError } from '../server/imageReader';
import { drawImage } from '../server/workspace';
import { createAgentAiClient } from '../server/shaheenAgent';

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
