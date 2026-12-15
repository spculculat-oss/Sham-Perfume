import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { lstat, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { MEDIA_MAX_UPLOAD_BYTES, MEDIA_OPERATIONS, mediaVerifierConfigured, verifyMediaTicket } from './tickets.mjs';

export const MAX_OUTPUT_BYTES = 20 * 1024 * 1024;
export const MAX_TOOL_SECONDS = 240;
const MAX_VIDEO_PIXELS = 3840 * 2160;
const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v']);
const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg', '.opus', '.wma']);
const VIDEO_PRESETS = new Set(['youtube', 'reels', 'shorts', 'tiktok']);
const DEFAULT_ORIGINS = ['https://spculculat-oss.github.io', 'https://sham-perfume-49bf.vercel.app'];
const MCP_PROTOCOL_VERSION = '2024-11-05';

class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

function sendJson(res, status, body) {
  if (res.headersSent || res.destroyed) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function originList(env) {
  const raw = env.SHAM_MEDIA_ALLOWED_ORIGINS?.trim();
  if (raw?.toLowerCase() === 'none') return new Set();
  const entries = raw ? raw.split(',') : DEFAULT_ORIGINS;
  const result = new Set();
  for (const entry of entries) {
    try {
      const url = new URL(entry.trim());
      if (url.protocol === 'https:' || (env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname))) result.add(url.origin);
    } catch { /* ignore an invalid configured origin */ }
  }
  if (env.NODE_ENV !== 'production') {
    result.add('http://localhost:5173');
    result.add('http://127.0.0.1:5173');
  }
  return result;
}

function cors(req, res, origins) {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (!origin) return true;
  if (!origins.has(origin)) return false;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Sham-Visitor, X-Sham-Media-Operation, X-Sham-Media-Extension, X-Sham-Media-Options');
  res.setHeader('Access-Control-Expose-Headers', 'X-Sham-Media-Output-Extension, Retry-After');
  res.setHeader('Access-Control-Max-Age', '600');
  return true;
}

function allowedExtension(raw) {
  if (typeof raw !== 'string' || !/^[a-z0-9]{2,5}$/i.test(raw)) return null;
  const ext = `.${raw.toLowerCase()}`;
  return VIDEO_EXTENSIONS.has(ext) || AUDIO_EXTENSIONS.has(ext) ? ext : null;
}

function validateOptions(operation, raw) {
  let options = {};
  if (raw) {
    try { options = JSON.parse(raw); } catch { throw new HttpError(400, 'BAD_MEDIA_OPTIONS'); }
  }
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new HttpError(400, 'BAD_MEDIA_OPTIONS');
  const keys = Object.keys(options);
  if (operation === 'trim') {
    if (keys.some((key) => !['startSeconds', 'endSeconds'].includes(key))) throw new HttpError(400, 'BAD_MEDIA_OPTIONS');
    const startSeconds = options.startSeconds;
    const endSeconds = options.endSeconds;
    if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || startSeconds < 0 || endSeconds <= startSeconds || endSeconds > 21_600) {
      throw new HttpError(400, 'BAD_MEDIA_OPTIONS');
    }
    return { startSeconds, endSeconds };
  }
  if (operation === 'compress') {
    if (keys.some((key) => key !== 'preset') || !VIDEO_PRESETS.has(options.preset)) throw new HttpError(400, 'BAD_MEDIA_OPTIONS');
    return { preset: options.preset };
  }
  if (keys.length) throw new HttpError(400, 'BAD_MEDIA_OPTIONS');
  return {};
}

function mediaPlan(operation, inputPath, outputPath, options) {
  if (operation === 'trim') return { tool: 'cut', arguments: { input: inputPath, output: outputPath, start: String(options.startSeconds), end: String(options.endSeconds), timeout: MAX_TOOL_SECONDS } };
  if (operation === 'compress') return { tool: 'export', arguments: { input: inputPath, output: outputPath, preset: options.preset, max_mb: 20, timeout: MAX_TOOL_SECONDS } };
  if (operation === 'normalize-audio') return { tool: 'loudness', arguments: { input: inputPath, output: outputPath, lufs: -14, audio_bitrate: '128k', timeout: MAX_TOOL_SECONDS } };
  throw new HttpError(400, 'BAD_MEDIA_OPERATION');
}

function jsonResult(result) {
  if (result?.structuredContent && typeof result.structuredContent === 'object') return result.structuredContent;
  for (const item of result?.content || []) {
    if (item?.type !== 'text' || typeof item.text !== 'string') continue;
    try { return JSON.parse(item.text); } catch { /* try a later text block */ }
  }
  throw new HttpError(502, 'MEDIA_RESULT_INVALID');
}

function safeProbeResult(value) {
  if (Array.isArray(value)) return value.map(safeProbeResult);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, ['file', 'path', 'filename'].includes(key.toLowerCase()) ? 'uploaded media' : safeProbeResult(item)]));
}

function killProcessTree(proc, signal) {
  if (!proc?.pid) return;
  try {
    if (process.platform !== 'win32') process.kill(-proc.pid, signal);
    else proc.kill(signal);
  } catch { /* process already exited */ }
}

/** Start one isolated stdio MCP session for a job; its probe and edit share this process. */
export async function createMcpSession({ jobDir, signal, env = process.env }) {
  const skillRoot = env.FFMPEG_SKILL_ROOT || path.resolve('node_modules/ffmpeg-skill');
  const mcpServer = path.join(skillRoot, 'mcp', 'server.py');
  const childEnv = {
    PATH: env.PATH || '/usr/local/bin:/usr/bin:/bin',
    HOME: jobDir,
    TMPDIR: jobDir,
    TMP: jobDir,
    TEMP: jobDir,
    XDG_CACHE_HOME: jobDir,
    PYTHONUNBUFFERED: '1',
    PYTHONDONTWRITEBYTECODE: '1',
    FFMPEG_SKILL_TIMEOUT: String(MAX_TOOL_SECONDS),
    FFMPEG_SKILL_MCP_TOOLS: 'probe,cut,export,loudness',
  };
  const proc = spawn(env.PYTHON || 'python3', [mcpServer], { cwd: jobDir, env: childEnv, stdio: ['pipe', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
  const lines = createInterface({ input: proc.stdout });
  const pending = new Map();
  let nextId = 0;
  let stderr = '';
  let closed = false;
  let closing = false;
  let activeCallId;
  let abortKillTimer;
  let closePromise;
  let closeResolve;
  const closedPromise = new Promise((resolve) => { closeResolve = resolve; });
  const waitForClose = async (timeoutMs) => {
    if (closed) return true;
    let timer;
    const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve(false), timeoutMs); });
    const exited = closedPromise.then(() => true);
    const result = await Promise.race([exited, timeout]);
    if (timer) clearTimeout(timer);
    return result;
  };

  const rejectPending = (error) => {
    for (const entry of pending.values()) entry.reject(error);
    pending.clear();
  };
  proc.stderr.on('data', (chunk) => { stderr = `${stderr}${chunk}`.slice(-8192); });
  proc.stdin.on('error', rejectPending);
  proc.on('error', rejectPending);
  proc.on('close', (code, terminationSignal) => {
    closed = true;
    closeResolve({ code, terminationSignal });
    for (const entry of pending.values()) entry.reject(new Error(`MCP child exited (${code ?? terminationSignal ?? 'unknown'})`));
    pending.clear();
  });
  lines.on('line', (line) => {
    let message;
    try { message = JSON.parse(line); } catch { return; }
    if (message?.id === undefined) return;
    const entry = pending.get(String(message.id));
    if (!entry) return;
    pending.delete(String(message.id));
    entry.resolve(message);
  });

  const rpc = (method, params) => {
    if (closing || closed || proc.stdin.destroyed) throw new Error('MCP session is closed');
    const id = ++nextId;
    const promise = new Promise((resolve, reject) => pending.set(String(id), { resolve, reject }));
    try {
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`, (error) => {
        if (!error) return;
        const entry = pending.get(String(id));
        if (!entry) return;
        pending.delete(String(id));
        entry.reject(error);
      });
    } catch (error) { pending.delete(String(id)); throw error; }
    return { id, promise };
  };
  const awaitWithAbort = (promise) => new Promise((resolve, reject) => {
    if (!signal) { promise.then(resolve, reject); return; }
    if (signal.aborted) { reject(new HttpError(499, 'MEDIA_CANCELLED')); return; }
    const stopWaiting = () => { signal.removeEventListener('abort', stopWaiting); reject(new HttpError(499, 'MEDIA_CANCELLED')); };
    signal.addEventListener('abort', stopWaiting, { once: true });
    promise.then((value) => { signal.removeEventListener('abort', stopWaiting); resolve(value); }, (error) => { signal.removeEventListener('abort', stopWaiting); reject(error); });
  });
  const onAbort = () => {
    if (activeCallId !== undefined && !proc.stdin.destroyed) {
      try { proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: activeCallId, reason: 'request cancelled' } })}\n`); } catch { /* already closing */ }
    }
    abortKillTimer = setTimeout(() => killProcessTree(proc, 'SIGTERM'), 5000);
    abortKillTimer.unref?.();
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  const close = async () => {
    if (closePromise) return closePromise;
    closing = true;
    signal?.removeEventListener('abort', onAbort);
    if (abortKillTimer) clearTimeout(abortKillTimer);
    if (!proc.stdin.destroyed) proc.stdin.end();
    closePromise = (async () => {
      if (!closed) {
        await waitForClose(1500);
        if (!closed) killProcessTree(proc, 'SIGTERM');
        if (!closed) {
          await waitForClose(500);
          if (!closed) killProcessTree(proc, 'SIGKILL');
          if (!closed) await waitForClose(250);
        }
      }
      lines.close();
    })();
    return closePromise;
  };

  try {
    if (signal?.aborted) throw new HttpError(499, 'MEDIA_CANCELLED');
    const initialized = await awaitWithAbort(rpc('initialize', {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'shaheen-media-worker', version: '1.0.0' },
    }).promise);
    if (initialized.error || !initialized.result?.protocolVersion) throw new Error('MCP initialize failed');
    proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  } catch (error) {
    if (signal?.aborted) {
      await close();
      throw new HttpError(499, 'MEDIA_CANCELLED');
    }
    if (!closed && stderr) console.warn('[media-worker] MCP child failed; stderr captured for diagnosis.');
    await close();
    throw error;
  }

  return {
    async call({ tool, arguments: toolArguments }) {
      if (signal?.aborted) throw new HttpError(499, 'MEDIA_CANCELLED');
      if (closing || closed) throw new Error('MCP session is closed');
      if (activeCallId !== undefined) throw new Error('MCP session is busy');
      const request = rpc('tools/call', { name: tool, arguments: toolArguments });
      activeCallId = request.id;
      try {
        const response = await awaitWithAbort(request.promise);
        if (response.error || response.result?.isError) throw new HttpError(422, 'MEDIA_PROCESSING_FAILED');
        return response.result;
      } catch (error) {
        if (signal?.aborted) throw new HttpError(499, 'MEDIA_CANCELLED');
        if (!closed && stderr) console.warn('[media-worker] MCP child failed; stderr captured for diagnosis.');
        throw error;
      } finally {
        if (activeCallId === request.id) activeCallId = undefined;
      }
    },
    close,
  };
}

/** One-tool convenience wrapper; job processing uses createMcpSession to reuse startup. */
export async function callMcpTool(input) {
  const session = await createMcpSession(input);
  try { return await session.call(input); }
  finally { await session.close(); }
}

function rateLimiter(limit, windowMs) {
  const hits = new Map();
  return (key, now) => {
    const recent = (hits.get(key) || []).filter((at) => now - at < windowMs);
    if (recent.length >= limit) { hits.set(key, recent); return false; }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 2000) for (const [id, times] of hits) if (!times.some((at) => now - at < windowMs)) hits.delete(id);
    return true;
  };
}

async function writeUpload(req, target, maxBytes) {
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > maxBytes) throw new HttpError(413, 'MEDIA_TOO_LARGE');
  let received = 0;
  const limiter = new Transform({
    transform(chunk, _encoding, callback) {
      received += chunk.length;
      if (received > maxBytes) callback(new HttpError(413, 'MEDIA_TOO_LARGE'));
      else callback(null, chunk);
    },
  });
  await pipeline(req, limiter, createWriteStream(target, { flags: 'wx', mode: 0o600 }));
  if (!received) throw new HttpError(400, 'MEDIA_EMPTY');
  return received;
}

export function createMediaWorker({ env = process.env, executeTool = callMcpTool, mcpSessionFactory, tempRoot = os.tmpdir(), now = Date.now } = {}) {
  const openMcpSession = mcpSessionFactory || (executeTool === callMcpTool
    ? createMcpSession
    : async () => ({ call: executeTool, close: async () => undefined }));
  const origins = originList(env);
  const usedTickets = new Map();
  const allowSubject = rateLimiter(4, 10 * 60_000);
  const allowAddress = rateLimiter(12, 60_000);
  let activeJobs = 0;

  const server = createServer((req, res) => {
    let jobAcquired = false;
    void (async () => {
      const url = new URL(req.url || '/', 'http://media-worker.local');
      if (url.pathname === '/health' && req.method === 'GET') {
        const ready = mediaVerifierConfigured(env);
        sendJson(res, ready ? 200 : 503, { service: 'shaheen-media', status: ready ? 'ok' : 'not_configured' });
        return;
      }
      if (!['/v1/process'].includes(url.pathname)) { sendJson(res, 404, { error: 'Not found', code: 'NOT_FOUND' }); return; }
      if (!cors(req, res, origins)) { sendJson(res, 403, { error: 'Origin not allowed', code: 'ORIGIN_DENIED' }); return; }
      if (req.method === 'OPTIONS') { res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); return; }
      if (req.method !== 'POST') { res.setHeader('Allow', 'POST, OPTIONS'); sendJson(res, 405, { error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }); return; }
      if (req.headers['content-type'] !== 'application/octet-stream') throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE');
      const publicKey = env.SHAM_MEDIA_VERIFY_PUBLIC_KEY_B64?.trim();
      const auth = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
      const claims = verifyMediaTicket(token, { publicKey, now: now() });
      if (!claims) throw new HttpError(401, 'MEDIA_TICKET_INVALID');
      if (req.headers['x-sham-media-operation'] !== claims.op || req.headers['x-sham-visitor'] !== claims.sub) throw new HttpError(403, 'MEDIA_TICKET_SCOPE');
      if (!MEDIA_OPERATIONS.includes(claims.op)) throw new HttpError(400, 'BAD_MEDIA_OPERATION');
      const tick = now();
      if (activeJobs >= 1) throw new HttpError(429, 'MEDIA_BUSY');
      for (const [id, expiry] of usedTickets) if (expiry * 1000 <= tick) usedTickets.delete(id);
      if (usedTickets.has(claims.jti)) throw new HttpError(409, 'MEDIA_TICKET_USED');
      if (!allowAddress(req.socket.remoteAddress || 'unknown', tick) || !allowSubject(claims.sub, tick)) throw new HttpError(429, 'MEDIA_RATE_LIMITED');
      usedTickets.set(claims.jti, claims.exp);
      activeJobs += 1;
      jobAcquired = true;
      const extension = allowedExtension(req.headers['x-sham-media-extension']);
      if (!extension) throw new HttpError(415, 'UNSUPPORTED_MEDIA');
      const options = validateOptions(claims.op, req.headers['x-sham-media-options'] || '');
      if (claims.op === 'compress' && !VIDEO_EXTENSIONS.has(extension)) throw new HttpError(415, 'VIDEO_REQUIRED');
      if (claims.op === 'normalize-audio' && !AUDIO_EXTENSIONS.has(extension)) throw new HttpError(415, 'AUDIO_REQUIRED');
      const jobDir = await mkdtemp(path.join(tempRoot, 'shaheen-media-'));
      const inputPath = path.join(jobDir, `input${extension}`);
      const outputExtension = claims.op === 'compress' ? '.mp4' : claims.op === 'normalize-audio' ? '.mp3' : extension;
      const outputPath = claims.op === 'probe' ? '' : path.join(jobDir, `output${outputExtension}`);
      const abort = new AbortController();
      const jobTimer = setTimeout(() => abort.abort(), (MAX_TOOL_SECONDS + 30) * 1000);
      jobTimer.unref?.();
      const cancelUpload = () => { if (!req.complete) req.destroy(); };
      const cancelOnDisconnect = () => { if (!res.writableEnded) abort.abort(); };
      abort.signal.addEventListener('abort', cancelUpload, { once: true });
      res.on('close', cancelOnDisconnect);
      let mcpSession;
      const closeMcpSession = async () => {
        const session = mcpSession;
        mcpSession = undefined;
        if (session) await session.close().catch(() => undefined);
      };
      const runTool = (input) => {
        if (!mcpSession) throw new Error('MCP session is not open');
        return mcpSession.call({ ...input, jobDir, signal: abort.signal, env });
      };
      try {
        await writeUpload(req, inputPath, MEDIA_MAX_UPLOAD_BYTES);
        if (abort.signal.aborted) throw new HttpError(499, 'MEDIA_CANCELLED');
        mcpSession = await openMcpSession({ jobDir, signal: abort.signal, env });
        const probe = await runTool({ tool: 'probe', arguments: { inputs: [inputPath], timeout: MAX_TOOL_SECONDS } });
        if (abort.signal.aborted) throw new HttpError(499, 'MEDIA_CANCELLED');
        if (probe?.isError || probe?.error) throw new HttpError(422, 'MEDIA_PROBE_FAILED');
        const data = jsonResult(probe);
        if (claims.op === 'probe') {
          await closeMcpSession();
          await rm(jobDir, { recursive: true, force: true });
          sendJson(res, 200, { operation: 'probe', data: safeProbeResult(data) });
          return;
        }
        const info = Array.isArray(data) ? data[0] : data;
        const duration = Number(info?.duration);
        if (!Number.isFinite(duration) || duration <= 0) throw new HttpError(422, 'MEDIA_PROBE_FAILED');
        if (info.video) {
          const width = Number(info.video.width);
          const height = Number(info.video.height);
          if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new HttpError(422, 'MEDIA_PROBE_FAILED');
          if (width * height > MAX_VIDEO_PIXELS) throw new HttpError(413, 'MEDIA_RESOLUTION_TOO_HIGH');
        }
        if (claims.op === 'trim' && (options.endSeconds > duration + 0.1 || options.endSeconds - options.startSeconds > 300)) throw new HttpError(400, 'MEDIA_RANGE_INVALID');
        if (claims.op === 'compress' && (!info.video || duration > 180)) throw new HttpError(info.video ? 413 : 415, info.video ? 'MEDIA_DURATION_TOO_LONG' : 'VIDEO_REQUIRED');
        if (claims.op === 'normalize-audio' && (!info.audio || duration > 600)) throw new HttpError(info.audio ? 413 : 415, info.audio ? 'MEDIA_DURATION_TOO_LONG' : 'AUDIO_REQUIRED');
        const plan = mediaPlan(claims.op, inputPath, outputPath, options);
        const result = await runTool(plan);
        if (abort.signal.aborted) throw new HttpError(499, 'MEDIA_CANCELLED');
        if (result?.isError || result?.error) {
          console.warn(`[media-worker] MCP tool failed: ${plan.tool}`);
          throw new HttpError(422, 'MEDIA_PROCESSING_FAILED');
        }
        const stats = await lstat(outputPath).catch(() => null);
        if (!stats?.isFile() || stats.isSymbolicLink() || stats.size < 1) throw new HttpError(502, 'MEDIA_OUTPUT_MISSING');
        if (stats.size > MAX_OUTPUT_BYTES) throw new HttpError(413, 'MEDIA_OUTPUT_TOO_LARGE');
        const output = await readFile(outputPath);
        if (output.byteLength > MAX_OUTPUT_BYTES) throw new HttpError(413, 'MEDIA_OUTPUT_TOO_LARGE');
        await closeMcpSession();
        await rm(jobDir, { recursive: true, force: true });
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Length': String(output.byteLength),
          'Cache-Control': 'no-store',
          'X-Sham-Media-Output-Extension': outputExtension.slice(1),
        });
        res.end(output);
      } finally {
        clearTimeout(jobTimer);
        abort.signal.removeEventListener('abort', cancelUpload);
        res.off('close', cancelOnDisconnect);
        await closeMcpSession();
        await rm(jobDir, { recursive: true, force: true }).catch(() => undefined);
      }
    })().catch((error) => {
      const status = error instanceof HttpError ? error.status : error?.code === 'ERR_STREAM_PREMATURE_CLOSE' ? 499 : 500;
      const code = error instanceof HttpError ? error.code : status === 499 ? 'MEDIA_CANCELLED' : 'MEDIA_FAILED';
      if (status === 429) res.setHeader('Retry-After', '30');
      if (status === 500) console.error('[media-worker] Request failed:', error?.message || 'unknown error');
      sendJson(res, status, { error: status === 500 ? 'Media processing failed' : code, code });
    }).finally(() => {
      if (jobAcquired) activeJobs = Math.max(0, activeJobs - 1);
    });
  });

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createMediaWorker();
  const port = Number(process.env.PORT || 10000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT must be an integer between 0 and 65535');
  server.listen(port, '0.0.0.0', () => console.log(`Shaheen media worker listening on 0.0.0.0:${port}`));
}
