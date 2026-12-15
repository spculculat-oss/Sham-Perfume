import { createPrivateKey, createPublicKey, randomUUID, sign, verify } from 'node:crypto';

export const MEDIA_TICKET_TTL_SECONDS = 5 * 60;
export const MEDIA_MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const MEDIA_OPERATIONS = Object.freeze(['probe', 'trim', 'compress', 'normalize-audio']);
const ISSUER = 'shaheen-workspace';
const AUDIENCE = 'shaheen-media-worker';
const SUBJECT_RE = /^[A-Za-z0-9_-]{8,64}$/;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

export function isMediaOperation(value) {
  return typeof value === 'string' && MEDIA_OPERATIONS.includes(value);
}

function decodeKey(value) {
  if (typeof value !== 'string') return null;
  const encoded = value.trim();
  if (!encoded || !BASE64_RE.test(encoded) || encoded.length % 4 === 1) return null;
  try { return Buffer.from(encoded, 'base64'); } catch { return null; }
}

function privateKey(value) {
  try {
    const key = value && typeof value === 'object' && value.type === 'private' ? value : createPrivateKey(decodeKey(value));
    return key.asymmetricKeyType === 'ed25519' ? key : null;
  } catch { return null; }
}

function publicKey(value) {
  try {
    const key = value && typeof value === 'object' && value.type === 'public' ? value : createPublicKey(decodeKey(value));
    return key.asymmetricKeyType === 'ed25519' ? key : null;
  } catch { return null; }
}

/** Convert the owner-configured worker origin into one fixed endpoint; never accept a request URL. */
export function mediaWorkerConfig(env = process.env) {
  const raw = env.SHAM_MEDIA_API_URL?.trim();
  const signingKey = privateKey(env.SHAM_MEDIA_SIGNING_PRIVATE_KEY_B64);
  if (!raw || !signingKey) return null;
  try {
    const url = new URL(raw);
    const local = env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return null;
    return { endpoint: new URL('/v1/process', url.origin).toString(), signingKey };
  } catch {
    return null;
  }
}

function validSubject(subject) {
  return typeof subject === 'string' && SUBJECT_RE.test(subject);
}

/** Short-lived capability signed by the Vercel API; the worker receives only the public key. */
export function mediaVerifierConfigured(env = process.env) {
  return Boolean(publicKey(env.SHAM_MEDIA_VERIFY_PUBLIC_KEY_B64));
}

export function issueMediaTicket({ signingKey, operation, subject, now = Date.now(), jti = randomUUID() }) {
  const key = privateKey(signingKey);
  if (!key) throw new TypeError('invalid media signing key');
  if (!isMediaOperation(operation) || !validSubject(subject)) throw new TypeError('invalid media ticket claims');
  const iat = Math.floor(now / 1000);
  const claims = { iss: ISSUER, aud: AUDIENCE, sub: subject, op: operation, iat, exp: iat + MEDIA_TICKET_TTL_SECONDS, jti };
  const encoded = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signature = sign(null, Buffer.from(encoded), key).toString('base64url');
  return `${encoded}.${signature}`;
}

/** Validate a signed worker capability without accepting unsigned operation or visitor metadata. */
export function verifyMediaTicket(token, { publicKey: rawKey, now = Date.now() } = {}) {
  const key = publicKey(rawKey);
  if (typeof token !== 'string' || token.length > 2048 || !key) return null;
  const pieces = token.split('.');
  if (pieces.length !== 2 || !pieces.every((part) => /^[A-Za-z0-9_-]+$/.test(part))) return null;
  const [encoded, supplied] = pieces;
  try {
    const valid = verify(null, Buffer.from(encoded), key, Buffer.from(supplied, 'base64url'));
    if (!valid) return null;
    const claims = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    const nowS = Math.floor(now / 1000);
    if (!claims || claims.iss !== ISSUER || claims.aud !== AUDIENCE || !validSubject(claims.sub) || !isMediaOperation(claims.op)) return null;
    if (!Number.isInteger(claims.iat) || !Number.isInteger(claims.exp) || claims.iat > nowS + 30 || claims.exp <= nowS || claims.exp - claims.iat !== MEDIA_TICKET_TTL_SECONDS) return null;
    if (typeof claims.jti !== 'string' || !/^[0-9a-f-]{36}$/i.test(claims.jti)) return null;
    return claims;
  } catch {
    return null;
  }
}
