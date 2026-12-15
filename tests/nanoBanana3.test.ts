import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import test from 'node:test';
import { drawWithNanoBanana3, hasNanoBanana3Credentials } from '../server/nanoBanana3';

const image = 'data:image/png;base64,aGVsbG8=';
const png = { mimeType: 'image/png', data: 'aGVsbG8=' };
function credentials() {
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    GOOGLE_CLOUD_PROJECT_ID: 'sham-imagination-project',
    GOOGLE_CLOUD_CLIENT_EMAIL: `shaheen-${Math.random().toString(36).slice(2)}@sham-imagination-project.iam.gserviceaccount.com`,
    GOOGLE_CLOUD_PRIVATE_KEY: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  };
}
function mockFetch(calls: Array<{ url: string; init?: RequestInit }>) {
  return (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url === 'https://oauth2.googleapis.com/token') {
      assert.equal(init?.method, 'POST');
      const form = new URLSearchParams(String(init?.body || ''));
      assert.equal(form.get('grant_type'), 'urn:ietf:params:oauth:grant-type:jwt-bearer');
      assert.ok(form.get('assertion')?.split('.').length === 3, 'service-account JWT assertion is signed');
      return Response.json({ access_token: 'test-google-cloud-access-token', expires_in: 3600 });
    }
    assert.match(url, /aiplatform\.googleapis\.com\/v1\/projects\/sham-imagination-project\/locations\/global\/publishers\/google\/models\/gemini-nano-banana-3:generateContent/);
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer test-google-cloud-access-token');
    return Response.json({ candidates: [{ content: { parts: [{ inlineData: png }] }, finishReason: 'STOP' }] });
  }) as typeof fetch;
}

test('Nano Banana 3 requires Google Cloud service-account credentials, not a Gemini API key', async () => {
  assert.equal(hasNanoBanana3Credentials({ GEMINI_API_KEY: 'gemini-api-key-only' }), false);
  const result = await drawWithNanoBanana3('A scene', { env: { GEMINI_API_KEY: 'gemini-api-key-only' }, fetch: fetch });
  assert.deepEqual(result, { failure: 'no_engine' });
});

test('Nano Banana 3 generates with Vertex global endpoint, OAuth, image size and thinking controls', async () => {
  const env = credentials();
  assert.equal(hasNanoBanana3Credentials(env), true);
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const result = await drawWithNanoBanana3('A cinematic oud perfume bottle', {
    env, fetch: mockFetch(calls), resolution: '2K', aspect: '16:9', operation: 'generate',
  });
  assert.deepEqual(result, { image, model: 'gemini-nano-banana-3' });
  assert.equal(calls.length, 2);
  const request = JSON.parse(String(calls[1].init?.body));
  assert.deepEqual(request.generationConfig.responseModalities, ['TEXT', 'IMAGE']);
  assert.equal(request.generationConfig.thinkingConfig.thinkingLevel, 'MEDIUM');
  assert.equal(request.generationConfig.imageConfig.imageSize, '2K');
  assert.equal(request.generationConfig.imageConfig.aspectRatio, '16:9');
  assert.equal(request.generationConfig.imageConfig.imageOutputOptions.mimeType, 'image/png');
});

test('Nano Banana 3 sends a binary base image and matching PNG mask as typed image parts', async () => {
  const env = credentials();
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const result = await drawWithNanoBanana3('Change only the masked region', {
    env, fetch: mockFetch(calls), image, mask: image, operation: 'edit',
  });
  assert.equal('image' in result, true);
  const request = JSON.parse(String(calls[1].init?.body));
  const parts = request.contents[0].parts;
  assert.deepEqual(parts[0].imageMetadata, { referenceType: 'BASE_IMAGE' });
  assert.deepEqual(parts[1].imageMetadata, { referenceType: 'MASK' });
  assert.equal(request.generationConfig.imageConfig.imageSize, undefined, 'masked edits inherit base dimensions');
  assert.equal(parts.at(-1).text, 'Change only the masked region');
});

test('Nano Banana 3 direct upscale uses the UPSCALE task and does not redraw the scene from text', async () => {
  const env = credentials();
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const result = await drawWithNanoBanana3('Upscale', { env, fetch: mockFetch(calls), image, operation: 'upscale', resolution: '2K' });
  assert.equal('image' in result, true);
  const request = JSON.parse(String(calls[1].init?.body));
  assert.equal(request.generationConfig.imageConfig.task, 'UPSCALE');
  assert.equal(request.generationConfig.imageConfig.imageSize, '2K');
  assert.equal(request.contents[0].parts.length, 1);
  assert.equal(request.contents[0].parts[0].inlineData.data, 'aGVsbG8=');
});
