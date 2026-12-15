import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { generateKeyPairSync } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createWorkspaceRouter } from '../server/workspace';
import { issueMediaTicket, mediaWorkerConfig, verifyMediaTicket } from '../media-worker/tickets.mjs';
import { createMediaWorker } from '../media-worker/server.mjs';

const PAIR = generateKeyPairSync('ed25519');
const PRIVATE_KEY_B64 = Buffer.from(PAIR.privateKey.export({ type: 'pkcs8', format: 'pem' })).toString('base64');
const PUBLIC_KEY_B64 = Buffer.from(PAIR.publicKey.export({ type: 'spki', format: 'pem' })).toString('base64');
const OTHER_PUBLIC_KEY_B64 = Buffer.from(generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' })).toString('base64');
const SUBJECT = 'visitor-abcdefgh';
const ORIGIN = 'https://spculculat-oss.github.io';
const ticket = (operation: 'probe' | 'trim' | 'compress' | 'normalize-audio', now = Date.now()) => issueMediaTicket({ signingKey: PRIVATE_KEY_B64, operation, subject: SUBJECT, now });
type ExecuteTool = NonNullable<Parameters<typeof createMediaWorker>[0]>['executeTool'];
type McpSessionFactory = NonNullable<Parameters<typeof createMediaWorker>[0]>['mcpSessionFactory'];

async function withWorker(run: (base: string, tempRoot: string) => Promise<void>, executeTool: ExecuteTool = async () => ({ structuredContent: {} }), mcpSessionFactory?: McpSessionFactory) {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'shaheen-media-test-'));
  const server = createMediaWorker({ env: { NODE_ENV: 'production', SHAM_MEDIA_VERIFY_PUBLIC_KEY_B64: PUBLIC_KEY_B64, SHAM_MEDIA_ALLOWED_ORIGINS: ORIGIN }, executeTool, mcpSessionFactory, tempRoot });
  server.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  try { await run(`http://127.0.0.1:${address.port}`, tempRoot); }
  finally {
    await new Promise<void>((resolve) => { server.close(() => resolve()); server.closeAllConnections(); });
    await rm(tempRoot, { recursive: true, force: true });
  }
}

function upload(base: string, token: string, operation: string, body = 'media sample', options = '{}', extension = 'mp4', origin = ORIGIN) {
  return fetch(`${base}/v1/process`, {
    method: 'POST',
    headers: {
      Origin: origin,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/octet-stream',
      'X-Sham-Visitor': SUBJECT,
      'X-Sham-Media-Operation': operation,
      'X-Sham-Media-Extension': extension,
      'X-Sham-Media-Options': options,
    },
    body,
  });
}

test('media tickets are short-lived, scoped, signed, and worker URLs are fixed to HTTPS origins', () => {
  const now = 1_800_000_000_000;
  const token = issueMediaTicket({ signingKey: PRIVATE_KEY_B64, operation: 'trim', subject: SUBJECT, now, jti: '12345678-1234-1234-1234-123456789abc' });
  assert.deepEqual(verifyMediaTicket(token, { publicKey: PUBLIC_KEY_B64, now }), {
    iss: 'shaheen-workspace', aud: 'shaheen-media-worker', sub: SUBJECT, op: 'trim', iat: 1_800_000_000, exp: 1_800_000_300, jti: '12345678-1234-1234-1234-123456789abc',
  });
  assert.equal(verifyMediaTicket(token, { publicKey: OTHER_PUBLIC_KEY_B64, now }), null);
  assert.equal(verifyMediaTicket(token, { publicKey: PUBLIC_KEY_B64, now: now + 301_000 }), null);
  assert.equal(mediaWorkerConfig({ SHAM_MEDIA_API_URL: 'https://media.example', SHAM_MEDIA_SIGNING_PRIVATE_KEY_B64: PRIVATE_KEY_B64 })?.endpoint, 'https://media.example/v1/process');
  assert.equal(mediaWorkerConfig({ SHAM_MEDIA_API_URL: 'http://media.example', SHAM_MEDIA_SIGNING_PRIVATE_KEY_B64: PRIVATE_KEY_B64, NODE_ENV: 'production' }), null);
  assert.equal(mediaWorkerConfig({ SHAM_MEDIA_API_URL: 'https://media.example/path', SHAM_MEDIA_SIGNING_PRIVATE_KEY_B64: PRIVATE_KEY_B64 }), null);
  assert.equal(mediaWorkerConfig({ SHAM_MEDIA_API_URL: 'https://media.example', SHAM_MEDIA_SIGNING_PRIVATE_KEY_B64: 'short' }), null);
});

test('workspace exposes media only when configured and mints no-store, operation-scoped upload tickets', async () => {
  const app = express();
  app.use('/api/workspace', createWorkspaceRouter({ env: { SHAM_MEDIA_API_URL: 'https://media.example', SHAM_MEDIA_SIGNING_PRIVATE_KEY_B64: PRIVATE_KEY_B64 } }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${address.port}/api/workspace`;
  try {
    const status = await (await fetch(`${base}/status`)).json() as { media: boolean };
    assert.equal(status.media, true);
    const response = await fetch(`${base}/media/ticket`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Sham-Visitor': SUBJECT }, body: JSON.stringify({ operation: 'trim' }),
    });
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const data = await response.json() as { url: string; token: string; operation: string; maxFileBytes: number; expiresIn: number };
    assert.equal(data.url, 'https://media.example/v1/process');
    assert.equal(data.operation, 'trim');
    assert.equal(data.maxFileBytes, 20 * 1024 * 1024);
    assert.equal(data.expiresIn, 300);
    assert.equal(JSON.stringify(data).includes(PRIVATE_KEY_B64), false);
    assert.equal(verifyMediaTicket(data.token, { publicKey: PUBLIC_KEY_B64 })?.op, 'trim');
    assert.equal((await fetch(`${base}/media/ticket`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operation: 'shell' }) })).status, 400);
  } finally {
    await new Promise<void>((resolve) => { server.close(() => resolve()); server.closeAllConnections(); });
  }
});

test('media worker checks CORS, token scope, replay, and rejects malformed options before invoking MCP', async () => {
  const calls: string[] = [];
  await withWorker(async (base) => {
    const preflight = await fetch(`${base}/v1/process`, { method: 'OPTIONS', headers: { Origin: ORIGIN } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), ORIGIN);
    const badOrigin = await upload(base, ticket('probe'), 'probe', 'sample', '{}', 'mp4', 'https://evil.example');
    assert.equal(badOrigin.status, 403);
    const badScope = await upload(base, ticket('probe'), 'trim');
    assert.equal(badScope.status, 403);
    const badOptions = await upload(base, ticket('trim'), 'trim', 'sample', '{"startSeconds":1,"endSeconds":2,"argv":["/tmp/x"]}');
    assert.equal(badOptions.status, 400);
    const badExtension = await upload(base, ticket('probe'), 'probe', 'sample', '{}', 'exe');
    assert.equal(badExtension.status, 415);
    const missing = await fetch(`${base}/v1/process`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/octet-stream' }, body: 'x' });
    assert.equal(missing.status, 401);
  }, async () => { calls.push('unexpected'); return { structuredContent: {} }; });
  assert.deepEqual(calls, []);
});

test('media worker probes first, invokes only the fixed MCP tool, returns output, and deletes its temp job', async () => {
  const seen: Array<{ tool: string; args: Record<string, unknown>; source?: string }> = [];
  await withWorker(async (base, tempRoot) => {
    const response = await upload(base, ticket('trim'), 'trim', 'input bytes', JSON.stringify({ startSeconds: 1.25, endSeconds: 4 }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-sham-media-output-extension'), 'mp4');
    assert.equal(await response.text(), 'processed bytes');
    assert.deepEqual(seen.map((entry) => entry.tool), ['probe', 'cut']);
    assert.equal(seen[0]?.source, 'input bytes');
    assert.equal(seen[1]?.args.start, '1.25');
    assert.equal(seen[1]?.args.end, '4');
    assert.match(String(seen[1]?.args.output), /output\.mp4$/);
    assert.deepEqual(await readdir(tempRoot), []);
  }, async ({ tool, arguments: args }) => {
    seen.push({ tool, args, source: await readFile(String(tool === 'probe' ? (args.inputs as string[])[0] : args.input), 'utf8') });
    if (tool === 'probe') return { structuredContent: { file: 'input.mp4', duration: 12, video: { codec: 'h264', width: 1920, height: 1080 }, audio: { codec: 'aac' } } };
    await writeFile(String(args.output), 'processed bytes');
    return { structuredContent: { status: 'ok' } };
  });
});

test('media processing reuses one job-scoped MCP session for probe and edit, then closes it', async () => {
  let opened = 0;
  let closed = 0;
  const calls: string[] = [];
  await withWorker(async (base, tempRoot) => {
    const response = await upload(base, ticket('trim'), 'trim', 'input bytes', JSON.stringify({ startSeconds: 1, endSeconds: 3 }));
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'reused output');
    assert.deepEqual(calls, ['probe', 'cut']);
    assert.equal(opened, 1);
    assert.equal(closed, 1);
    assert.deepEqual(await readdir(tempRoot), []);
  }, async () => { throw new Error('the session factory should own all tool calls'); }, async () => {
    opened += 1;
    return {
      async call({ tool, arguments: args }) {
        calls.push(tool);
        if (tool === 'probe') return { structuredContent: { duration: 12, video: { codec: 'h264', width: 1280, height: 720 }, audio: { codec: 'aac' } } };
        assert.equal(tool, 'cut');
        await writeFile(String(args.output), 'reused output');
        return { structuredContent: { status: 'ok' } };
      },
      async close() { closed += 1; },
    };
  });
});

test('media worker closes the reused MCP session and removes the job directory after tool failure', async () => {
  let closed = 0;
  await withWorker(async (base, tempRoot) => {
    const response = await upload(base, ticket('trim'), 'trim', 'input bytes', JSON.stringify({ startSeconds: 1, endSeconds: 3 }));
    assert.equal(response.status, 500);
    assert.equal(closed, 1);
    assert.deepEqual(await readdir(tempRoot), []);
  }, async () => { throw new Error('session factory should own tool calls'); }, async () => ({
    async call() { throw new Error('simulated MCP failure'); },
    async close() { closed += 1; },
  }));
});

test('media worker translates the two audio/video presets to fixed MCP arguments', async () => {
  const plans: Array<{ tool: string; args: Record<string, unknown> }> = [];
  await withWorker(async (base) => {
    const compressed = await upload(base, ticket('compress'), 'compress', 'video', JSON.stringify({ preset: 'shorts' }));
    assert.equal(compressed.status, 200);
    assert.equal(compressed.headers.get('x-sham-media-output-extension'), 'mp4');
    assert.equal(await compressed.text(), 'exported');
  }, async ({ tool, arguments: args }) => {
    plans.push({ tool, args });
    if (tool === 'probe') return { structuredContent: { duration: 60, video: { codec: 'h264', width: 1920, height: 1080 }, audio: { codec: 'aac' } } };
    assert.equal(tool, 'export');
    assert.equal(args.preset, 'shorts');
    assert.equal(args.max_mb, 20);
    await writeFile(String(args.output), 'exported');
    return { structuredContent: { status: 'ok' } };
  });
  assert.deepEqual(plans.map((item) => item.tool), ['probe', 'export']);
  let loudnessArgs: Record<string, unknown> | undefined;
  await withWorker(async (base) => {
    const normalized = await upload(base, ticket('normalize-audio'), 'normalize-audio', 'audio', '{}', 'mp3');
    assert.equal(normalized.status, 200);
    assert.equal(normalized.headers.get('x-sham-media-output-extension'), 'mp3');
    assert.equal(await normalized.text(), 'normalized');
  }, async ({ tool, arguments: args }) => {
    if (tool === 'probe') return { structuredContent: { duration: 60, audio: { codec: 'mp3' }, video: null } };
    loudnessArgs = args;
    assert.equal(tool, 'loudness');
    await writeFile(String(args.output), 'normalized');
    return { structuredContent: { status: 'ok' } };
  });
  assert.equal(loudnessArgs?.lufs, -14);
  assert.equal(loudnessArgs?.audio_bitrate, '128k');
});

test('media probe reports technical details without revealing its temporary server path', async () => {
  await withWorker(async (base, tempRoot) => {
    const response = await upload(base, ticket('probe'), 'probe', 'sample');
    assert.equal(response.status, 200);
    const result = await response.json() as { operation: string; data: { file: string; duration: number } };
    assert.equal(result.operation, 'probe');
    assert.equal(result.data.file, 'uploaded media');
    assert.equal(result.data.duration, 12);
    assert.deepEqual(await readdir(tempRoot), []);
  }, async ({ tool, arguments: args }) => ({
    structuredContent: { file: (args.inputs as string[])[0], duration: 12, video: { codec: 'h264' } },
  }));
});

test('media worker refuses too-long media and cleans the temporary upload without launching an edit', async () => {
  let edits = 0;
  await withWorker(async (base, tempRoot) => {
    const response = await upload(base, ticket('compress'), 'compress', 'video bytes', JSON.stringify({ preset: 'reels' }));
    assert.equal(response.status, 413);
    assert.equal((await response.json() as { code: string }).code, 'MEDIA_DURATION_TOO_LONG');
    assert.equal(edits, 0);
    assert.deepEqual(await readdir(tempRoot), []);
  }, async ({ tool }) => {
    if (tool === 'probe') return { structuredContent: { duration: 181, video: { codec: 'h264', width: 1920, height: 1080 }, audio: { codec: 'aac' } } };
    edits += 1;
    return { structuredContent: {} };
  });
});
