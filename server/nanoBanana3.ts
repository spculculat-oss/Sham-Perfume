import { createHash, createSign } from 'node:crypto';
import { platformsOff } from './core/selfReliance';

type Env = Record<string, string | undefined>;
type Resolution = '1K' | '2K' | '4K' | '8K';
type Operation = 'generate' | 'edit' | 'upscale';
type Failure = 'no_engine' | 'quota' | 'refused' | 'rejected' | 'unreachable';
export type NanoBanana3Result =
  | { image: string; model: 'gemini-nano-banana-3' }
  | { failure: Failure; status?: number; detail?: string };

interface Credentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  tokenUri: string;
}
interface NanoOptions {
  env: Env;
  fetch?: typeof fetch;
  signal?: AbortSignal;
  image?: string;
  references?: string[];
  mask?: string;
  aspect?: string;
  resolution?: Resolution;
  transparent?: boolean;
  operation?: Operation;
  thinking?: 'MINIMAL' | 'MEDIUM' | 'HIGH';
}

const TOKEN_SCOPE = 'https://www.googleapis.com/auth/cloud-platform';
const MODEL = 'gemini-nano-banana-3';
const tokenCache = new Map<string, { token: string; expiresAt: number }>();

function credentials(env: Env): Credentials | undefined {
  if (platformsOff(env)) return undefined;
  let service: Record<string, unknown> = {};
  const raw = env.GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON?.trim();
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined;
      service = parsed as Record<string, unknown>;
    } catch { return undefined; }
  }
  const projectId = env.GOOGLE_CLOUD_PROJECT_ID?.trim() || env.FIREBASE_PROJECT_ID?.trim() ||
    (typeof service.project_id === 'string' ? service.project_id.trim() : '');
  const clientEmail = env.GOOGLE_CLOUD_CLIENT_EMAIL?.trim() || env.FIREBASE_CLIENT_EMAIL?.trim() ||
    (typeof service.client_email === 'string' ? service.client_email.trim() : '');
  const privateKey = (env.GOOGLE_CLOUD_PRIVATE_KEY || env.FIREBASE_PRIVATE_KEY ||
    (typeof service.private_key === 'string' ? service.private_key : '')).replace(/\\n/g, '\n').trim();
  const tokenUri = typeof service.token_uri === 'string' && /^https:\/\//.test(service.token_uri)
    ? service.token_uri : 'https://oauth2.googleapis.com/token';
  if (!/^[a-z][a-z0-9-]{4,62}[a-z0-9]$/.test(projectId) || !/^[^\s@]+@[^\s@]+$/.test(clientEmail) ||
      !privateKey.includes('BEGIN PRIVATE KEY')) return undefined;
  return { projectId, clientEmail, privateKey, tokenUri };
}

export function hasNanoBanana3Credentials(env: Env = process.env): boolean {
  return Boolean(credentials(env));
}

function b64url(value: string): string {
  return Buffer.from(value).toString('base64url');
}

async function accessToken(creds: Credentials, request: typeof fetch, signal?: AbortSignal): Promise<string> {
  const key = createHash('sha256').update(creds.clientEmail).update(creds.privateKey).digest('hex');
  const cached = tokenCache.get(key);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;

  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify({
    iss: creds.clientEmail,
    scope: TOKEN_SCOPE,
    aud: creds.tokenUri,
    iat: now,
    exp: now + 3600,
  }))}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const assertion = `${unsigned}.${signer.sign(creds.privateKey).toString('base64url')}`;
  const response = await request(creds.tokenUri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12_000)]) : AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).replace(/\\s+/g, ' ').slice(0, 240);
    throw Object.assign(new Error('Google Cloud authentication failed'), { status: response.status, detail });
  }
  const body = await response.json() as { access_token?: unknown; expires_in?: unknown };
  if (typeof body.access_token !== 'string' || !body.access_token) throw new Error('Google Cloud returned no access token');
  const lifetime = typeof body.expires_in === 'number' ? body.expires_in : 3600;
  tokenCache.set(key, { token: body.access_token, expiresAt: Date.now() + Math.max(60, lifetime) * 1000 });
  return body.access_token;
}

function parseImage(value: string): { mimeType: string; data: string } | undefined {
  const match = value.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  return match ? { mimeType: match[1], data: match[2] } : undefined;
}

/** Production Nano Banana 3 adapter. It uses Vertex/Gemini Platform OAuth, not a Gemini API key. */
export async function drawWithNanoBanana3(prompt: string, options: NanoOptions): Promise<NanoBanana3Result> {
  const creds = credentials(options.env);
  if (!creds) return { failure: 'no_engine' };
  const request = options.fetch || fetch;
  const operation = options.operation || (options.image ? 'edit' : 'generate');
  const image = options.image ? parseImage(options.image) : undefined;
  const refs = (options.references || []).map(parseImage);
  const mask = options.mask ? parseImage(options.mask) : undefined;
  if ((options.image && !image) || refs.some((ref) => !ref) || (options.mask && (!mask || mask.mimeType !== 'image/png'))) {
    return { failure: 'rejected', status: 400, detail: 'Invalid image input' };
  }
  if (operation === 'edit' && !image) return { failure: 'rejected', status: 400, detail: 'Edit requires a base image' };
  if (operation === 'upscale' && !image) return { failure: 'rejected', status: 400, detail: 'Upscale requires a base image' };
  if (refs.length + Number(Boolean(image)) + Number(Boolean(mask)) > 14) {
    return { failure: 'rejected', status: 400, detail: 'At most 14 input images are supported' };
  }
  if (mask && (!image || image.mimeType !== 'image/png' || operation !== 'edit')) {
    return { failure: 'rejected', status: 400, detail: 'Masked edits require an image/png base image and edit mode' };
  }
  try {
    const token = await accessToken(creds, request, options.signal);
    const parts: Record<string, unknown>[] = [];
    if (image) parts.push({
      inlineData: image,
      ...(mask ? { imageMetadata: { referenceType: 'BASE_IMAGE' } } : {}),
    });
    if (mask) parts.push({ inlineData: mask, imageMetadata: { referenceType: 'MASK' } });
    for (const ref of refs) if (ref) parts.push({ inlineData: ref });
    if (operation !== 'upscale') parts.push({ text: prompt.slice(0, 7000) });

    const imageConfig: Record<string, unknown> = {
      imageOutputOptions: { mimeType: options.transparent ? 'image/png' : 'image/png' },
    };
    if (operation === 'upscale') {
      imageConfig.task = 'UPSCALE';
      imageConfig.imageSize = options.resolution && options.resolution !== '1K' ? options.resolution : '2K';
    } else if (mask) {
      // Binary mask editing inherits the exact base-image dimensions; size/aspect are intentionally omitted.
    } else {
      imageConfig.imageSize = options.resolution || '1K';
      if (options.aspect) imageConfig.aspectRatio = options.aspect;
      if (options.transparent) imageConfig.background = 'TRANSPARENT';
    }

    const project = encodeURIComponent(creds.projectId);
    const url = `https://aiplatform.googleapis.com/v1/projects/${project}/locations/global/publishers/google/models/${MODEL}:generateContent`;
    const response = await request(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(90_000)]) : AbortSignal.timeout(90_000),
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE'],
          thinkingConfig: { thinkingLevel: options.thinking || 'MEDIUM', includeThoughts: false },
          imageConfig,
        },
      }),
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).replace(/\\s+/g, ' ').slice(0, 300);
      return {
        failure: response.status === 429 ? 'quota' : response.status >= 500 ? 'unreachable' : 'rejected',
        status: response.status,
        ...(detail ? { detail } : {}),
      };
    }
    const body = await response.json() as {
      promptFeedback?: { blockReason?: string };
      candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string }; thought?: boolean }> } }>;
    };
    const candidate = body.candidates?.[0];
    const output = candidate?.content?.parts?.find((part) => !part.thought && part.inlineData?.data)?.inlineData;
    if (output?.data && /^image\/(?:png|jpeg|webp)$/.test(output.mimeType || 'image/png')) {
      if (output.data.length > 5_500_000) return { failure: 'rejected', status: 413, detail: 'Image output exceeded the safe inline delivery size' };
      return { image: `data:${output.mimeType || 'image/png'};base64,${output.data}`, model: MODEL };
    }
    return { failure: 'refused', status: 200, detail: body.promptFeedback?.blockReason || candidate?.finishReason || 'No inline image returned' };
  } catch (error) {
    const status = error && typeof error === 'object' && 'status' in error && typeof error.status === 'number' ? error.status : undefined;
    const detail = error && typeof error === 'object' && 'detail' in error && typeof error.detail === 'string'
      ? error.detail : error instanceof Error ? error.name : 'Unknown image error';
    return {
      failure: status === 429 ? 'quota' : status && status >= 400 && status < 500 ? 'rejected' : 'unreachable',
      ...(status ? { status } : {}),
      detail,
    };
  }
}
