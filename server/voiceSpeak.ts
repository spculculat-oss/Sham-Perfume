/**
 * «صوت شاهين البشري» — the owner's request (2026-11-14): Shaheen's replies said in a professional human voice
 * (a man's or a woman's, Egyptian Arabic for Arabic visitors), not the device's robotic voice.
 *
 *   GET  /api/voice/status                                           →  { human, reason, retryAfterMs? }
 *   POST /api/voice/speak  { text, language, dialect?, gender, mood? }  →  audio/wav (24 kHz mono)
 *   GET  /api/voice/say-words                                        →  { words: { written: said } }
 *   POST /api/voice/say-words  { from, to }                           →  { ok }   (src/utils/sayWords.ts)
 *
 * «صوت مرن»: the same voice, its delivery following the conversation — calmer and gentler for someone upset,
 * brisker for someone in a hurry (the mood src/utils/voiceChoice.ts already reads from his words).
 *
 * The owner's rule (2026-10-22): use the AI platforms while they work, otherwise rely on ourselves. So the speech
 * engine's free tier is used through the key already on the server (GEMINI_API_KEY); when it is busy or its daily
 * quota is used up, this answers 503 and the chat shows the words (the owner removed the device voices on
 * 2026-11-14) — never a paid fallback. Visitors never see a vendor's name.
 *
 * Environment (Vercel):
 *   SHAM_VOICE_ENGINE        'off' turns it off (default: on whenever GEMINI_API_KEY exists)
 *   SHAM_VOICE_MODEL         default gemini-3.8-flash-lite-tts (made for conversational voice agents); two others back it up
 *   SHAM_VOICE_DAILY_LIMIT   default 400 speech requests a day per server instance (max 5000)
 *   SHAM_VOICE_MALE / SHAM_VOICE_FEMALE   prebuilt voice names (default Achird «friendly» / Sulafat «warm»)
 */
import express from 'express';
import { createHash } from 'node:crypto';
import { RateLimiter, clientKey } from './core/rateLimit';
import { platformsOff } from './core/selfReliance';
import type { ShaheenMemory } from './core/memory';
import { cleanSayPair, sayKey } from '../src/utils/sayWords';
import { arabicSpeechText } from '../src/utils/latinToArabic';
import type { Dialect } from '../src/utils/arabicDialect';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../src/types/i18n';

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;
export type SpeechGender = 'male' | 'female';
export type SpeechMood = 'calm' | 'quick' | 'warm' | 'bright';
const MOOD_STYLE: Record<SpeechMood, string> = {
  calm: 'a calm, gentle and reassuring delivery, slightly slower with a steady lower pitch',
  quick: 'a brisk and clear delivery, slightly faster and to the point',
  warm: 'a warm, friendly and relaxed delivery',
  bright: 'a lightly upbeat delivery, slightly brighter in pitch, without exaggeration',
};
const ARABIC_MOOD_STYLE: Record<SpeechMood, string> = {
  calm: 'هادئة ولطيفة ومطمئنة، أبطأ قليلًا وبنبرة منخفضة مستقرة',
  quick: 'واضحة وحيوية وأسرع قليلًا من غير تسرّع',
  warm: 'دافئة وودودة بإيقاع محادثة طبيعي',
  bright: 'مبتهجة بخفة ونبرة أعلى قليلًا من غير مبالغة',
};
const ARABIC_DIALECT_STYLE: Record<string, string> = {
  egyptian: 'باللهجة المصرية', gulf: 'باللهجة الخليجية', levantine: 'باللهجة الشامية', iraqi: 'باللهجة العراقية',
  maghrebi: 'باللهجة المغربية', sudanese: 'باللهجة السودانية', yemeni: 'باللهجة اليمنية', msa: 'بالعربية الفصحى الواضحة',
};

// 2026-11-14 live probe: the Interactions endpoint answered 400 «invalid argument» to every TTS model while
// `models/<m>:generateContent` returned audio for all of them on the same key — so speech goes through generateContent.
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
/** Keep voice requests bounded so one stalled provider cannot hold Shaheen's reply indefinitely. */
export const VOICE_TOTAL_BUDGET_MS = 7_000;
export const VOICE_MODEL_TIMEOUT_MS = 2_500;
export function speechAttemptTimeoutMs(remainingMs: number): number {
  return Math.max(1, Math.min(VOICE_MODEL_TIMEOUT_MS, Math.floor(remainingMs)));
}
/**
 * When the chosen model is busy or refuses, the next one says the line. 2026-11-14 live probe: on the free tier each
 * of these allows only about 10 requests a DAY for the whole site (the 3.1 preview: 3 a minute) — each has its own
 * quota, so all four are used in turn, and one that said «quota» is skipped until the time the engine gave.
 */
const BACKUP_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts'];
export const voiceModels = (env: Env) => [...new Set([voiceModel(env), ...BACKUP_MODELS])].slice(0, 4);

/** «Try again in …» from the engine's quota answer (RetryInfo.retryDelay, e.g. "37s"), in ms; a minute when not said. */
export function retryAfterMs(body: unknown): number {
  const details = (body as { error?: { details?: unknown[] } })?.error?.details;
  if (Array.isArray(details)) {
    for (const d of details) {
      const delay = (d as { retryDelay?: unknown })?.retryDelay;
      const m = typeof delay === 'string' ? /^(\d+(?:\.\d+)?)s$/.exec(delay.trim()) : null;
      if (m) return Math.min(24 * 3600_000, Math.max(1000, Math.ceil(Number(m[1]) * 1000)));
    }
  }
  return 60_000;
}

/** Which models are resting after a «quota» answer, and until when (per server instance). */
export class ModelRest {
  private until = new Map<string, number>();
  rest(model: string, ms: number, now = Date.now()) { this.until.set(model, Math.max(this.until.get(model) || 0, now + ms)); }
  ready(model: string, now = Date.now()) { return (this.until.get(model) || 0) <= now; }
  /** ms until the first of these models can be asked again (0 = one is ready now). */
  wait(models: readonly string[], now = Date.now()) { return Math.max(0, Math.min(...models.map((m) => (this.until.get(m) || 0) - now))); }
}
const LANGS = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));
export const MAX_SPEECH_CHARS = 500;
const DIALECT_STYLE: Record<string, string> = {
  egyptian: 'Egyptian Arabic accent', gulf: 'Gulf Arabic accent', levantine: 'Levantine Arabic accent', iraqi: 'Iraqi Arabic accent',
  maghrebi: 'Moroccan Arabic accent', sudanese: 'Sudanese Arabic accent', yemeni: 'Yemeni Arabic accent', msa: 'clear Modern Standard Arabic',
};

export const voiceEnabled = (env: Env) => !platformsOff(env) && Boolean(env.GEMINI_API_KEY?.trim()) && (env.SHAM_VOICE_ENGINE || '').trim().toLowerCase() !== 'off';
export const voiceModel = (env: Env) => (env.SHAM_VOICE_MODEL || '').trim() || 'gemini-3.8-flash-lite-tts';
export const dailyVoiceLimit = (env: Env) => { const n = Math.floor(Number(env.SHAM_VOICE_DAILY_LIMIT)); return n > 0 ? Math.min(5000, n) : 400; };
const voiceName = (env: Env, gender: SpeechGender) => (gender === 'female' ? env.SHAM_VOICE_FEMALE : env.SHAM_VOICE_MALE)?.trim() || (gender === 'female' ? 'Sulafat' : 'Achird');

/** One short, constant delivery note per accent (the engine's own advice: no long persona on every turn). */
export function speechStyle(language: SupportedLanguage, dialect?: string, mood: SpeechMood = 'warm'): string {
  const delivery = `${MOOD_STYLE[mood] || MOOD_STYLE.warm}, at a natural conversational pace`;
  return language === 'ar' ? `${DIALECT_STYLE[dialect || 'egyptian'] || DIALECT_STYLE.egyptian}, ${delivery}` : delivery;
}

/** The visitor-facing text as a plain transcript: angle brackets would be read as vocal tags, so they go. */
export function speechText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[<>]/g, ' ').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_SPEECH_CHARS);
}

export interface SpeechRequest { text: string; language: SupportedLanguage; dialect?: string; gender: SpeechGender; mood?: SpeechMood }

/** Small, deterministic prosody features; this guides delivery without changing the words being spoken. */
export interface SpeechFeatures {
  sentenceCount: number;
  clauseCount: number;
  wordCount: number;
  questionCount: number;
  exclamationCount: number;
  pauseCount: number;
  longClause: boolean;
}

const speechTokens = (text: string) => text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]|[\p{L}\p{M}\p{N}]+/gu) || [];

export function analyzeSpeechText(raw: unknown): SpeechFeatures {
  const text = speechText(raw);
  const sentences = text ? text.split(/(?<=[.!?؟。！？…])\s+/u).filter(Boolean) : [];
  const clauses = text ? text.split(/[،,，;；؛:：、—–]+/u).map((part) => part.trim()).filter(Boolean) : [];
  const wordCount = speechTokens(text).length;
  const longestClause = clauses.reduce((longest, clause) => Math.max(longest, speechTokens(clause).length), 0);
  return {
    sentenceCount: sentences.length,
    clauseCount: clauses.length,
    wordCount,
    questionCount: (text.match(/[?؟？]/gu) || []).length,
    exclamationCount: (text.match(/[!！]/gu) || []).length,
    pauseCount: (text.match(/[,،，;；؛:：、—–…]/gu) || []).length,
    longClause: longestClause >= 14 || wordCount >= 28,
  };
}

export function cleanSpeechRequest(body: unknown): SpeechRequest | undefined {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const text = speechText(b.text);
  if (!text || !/\p{L}/u.test(text)) return undefined;
  const language = typeof b.language === 'string' && LANGS.has(b.language) ? b.language as SupportedLanguage : 'ar';
  const dialect = typeof b.dialect === 'string' && DIALECT_STYLE[b.dialect] ? b.dialect : undefined;
  const mood = b.mood === 'calm' || b.mood === 'quick' || b.mood === 'warm' || b.mood === 'bright' ? b.mood : undefined;
  return { text, language, ...(dialect ? { dialect } : {}), gender: b.gender === 'female' ? 'female' : 'male', ...(mood ? { mood } : {}) };
}

function englishProsody(features: SpeechFeatures): string[] {
  const cues = ['keep the wording exactly as supplied; do not add or omit words'];
  if (features.questionCount) cues.push('use a gentle rising intonation for questions');
  if (features.pauseCount || features.sentenceCount > 1) cues.push('leave brief natural pauses at the punctuation');
  if (features.exclamationCount) cues.push('use restrained emphasis, never a shout');
  if (features.longClause) cues.push('pace long phrases clearly instead of rushing');
  return cues;
}

function arabicProsody(req: SpeechRequest, features: SpeechFeatures): string[] {
  const dialect = ARABIC_DIALECT_STYLE[req.dialect || 'egyptian'] || ARABIC_DIALECT_STYLE.egyptian;
  const mood = ARABIC_MOOD_STYLE[req.mood || 'warm'];
  const cues = [`اقرأ النص المقتبس فقط ${dialect} وبنبرة ${mood}`, 'لا تضف كلمات ولا تحذفها'];
  if (features.questionCount) cues.push('ارفع النبرة برفق في نهاية السؤال');
  if (features.pauseCount || features.sentenceCount > 1) cues.push('اترك وقفات طبيعية قصيرة عند علامات الترقيم');
  if (features.exclamationCount) cues.push('أظهر التأكيد باعتدال من غير صراخ');
  if (features.longClause) cues.push('أدّ العبارات الطويلة بوضوح ومن غير استعجال');
  return cues;
}

/** Prompt-based prosody cues guide the provider's acoustic model; Arabic instructions stay Arabic-only. */
export function speechPrompt(req: SpeechRequest): string {
  const text = req.language === 'ar' ? arabicSpeechText(req.text, (req.dialect || 'egyptian') as Dialect) : req.text;
  const features = analyzeSpeechText(text);
  if (req.language === 'ar') return `${arabicProsody(req, features).join('، ')}: «${text}»`;
  const style = speechStyle(req.language, req.dialect, req.mood);
  const languageName = SUPPORTED_LANGUAGES.find(({ code }) => code === req.language)?.name || req.language;
  return `Speak this in ${languageName} with ${style}; ${englishProsody(features).join('; ')}. Read only the quoted text: “${text}”`;
}

export function speechBody(env: Env, req: SpeechRequest) {
  return {
    contents: [{ role: 'user', parts: [{ text: speechPrompt(req) }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName(env, req.gender) } } },
    },
  };
}

/**
 * TTS engines sometimes return quiet or overly hot PCM. Normalize toward a predictable peak, cap boosts at 18 dB,
 * and attenuate hot input to leave headroom. Amplitude changes cannot repair distortion already present in the source.
 */
function normalizePcm16(pcm: Buffer): Buffer {
  let peak = 0;
  for (let i = 0; i + 1 < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
  if (peak === 0) return pcm;
  const gain = Math.min(8, 28_000 / peak);
  if (gain >= 0.99 && gain <= 1.01) return pcm;
  const out = Buffer.from(pcm);
  for (let i = 0; i + 1 < out.length; i += 2) {
    const sample = Math.round(pcm.readInt16LE(i) * gain);
    out.writeInt16LE(Math.max(-32_768, Math.min(32_767, sample)), i);
  }
  return out;
}

/** Normalize standard PCM16 WAV files too; leave compressed or unrecognized WAV formats byte-for-byte intact. */
function normalizePcmWav(wav: Buffer): Buffer {
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') return wav;
  let offset = 12;
  let pcm16 = false;
  let dataOffset = -1;
  let dataLength = 0;
  while (offset + 8 <= wav.length) {
    const id = wav.toString('ascii', offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + size > wav.length) return wav;
    if (id === 'fmt ' && size >= 16) pcm16 = wav.readUInt16LE(start) === 1 && wav.readUInt16LE(start + 14) === 16;
    if (id === 'data') { dataOffset = start; dataLength = size; break; }
    offset = start + size + (size % 2);
  }
  if (!pcm16 || dataOffset < 0) return wav;
  const samples = wav.subarray(dataOffset, dataOffset + dataLength);
  const pcm = normalizePcm16(samples);
  if (pcm === samples) return wav;
  const out = Buffer.from(wav);
  pcm.copy(out, dataOffset);
  return out;
}

export interface PcmWavMetrics {
  sampleRate: number;
  channels: number;
  durationMs: number;
  peak: number;
  rms: number;
  clippedRatio: number;
  silenceRatio: number;
  audible: boolean;
}

/** Objective signal checks for PCM16 WAV: useful for regression detection, not a score of human naturalness. */
export function inspectPcm16Wav(wav: Buffer): PcmWavMetrics | undefined {
  if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') return undefined;
  const riffEnd = Math.min(wav.length, wav.readUInt32LE(4) + 8);
  let format = 0; let channels = 0; let sampleRate = 0; let bits = 0;
  let dataOffset = -1; let dataLength = 0;
  for (let offset = 12; offset + 8 <= riffEnd;) {
    const id = wav.toString('ascii', offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + size > riffEnd) return undefined;
    if (id === 'fmt ' && size >= 16) {
      format = wav.readUInt16LE(start);
      channels = wav.readUInt16LE(start + 2);
      sampleRate = wav.readUInt32LE(start + 4);
      bits = wav.readUInt16LE(start + 14);
    }
    if (id === 'data') { dataOffset = start; dataLength = size; break; }
    offset = start + size + (size % 2);
  }
  if (format !== 1 || bits !== 16 || channels < 1 || channels > 8 || sampleRate < 8000 || sampleRate > 192000 || dataOffset < 0) return undefined;
  const sampleCount = Math.floor(dataLength / 2);
  let peak = 0; let squareSum = 0; let clipped = 0; let silent = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    const value = Math.abs(wav.readInt16LE(dataOffset + i * 2));
    peak = Math.max(peak, value);
    squareSum += value * value;
    if (value >= 32_760) clipped += 1;
    if (value <= 64) silent += 1;
  }
  const rms = sampleCount ? Math.sqrt(squareSum / sampleCount) / 32_768 : 0;
  const durationMs = (sampleCount / channels / sampleRate) * 1000;
  return {
    sampleRate, channels, durationMs, peak: peak / 32_768, rms,
    clippedRatio: sampleCount ? clipped / sampleCount : 0,
    silenceRatio: sampleCount ? silent / sampleCount : 1,
    audible: durationMs >= 20 && peak > 64,
  };
}

/** Raw 16-bit mono PCM («audio/L16; rate=24000») wrapped so every browser can play it at a useful level. */
export function pcmToWav(pcm: Buffer, rate = 24000): Buffer {
  const audiblePcm = normalizePcm16(pcm);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + audiblePcm.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(audiblePcm.length, 40);
  return Buffer.concat([header, audiblePcm]);
}

/** The audio in the engine's reply (`candidates[].content.parts[].inlineData`, or the older `steps[].content[]`), as WAV bytes. */
export function audioFromReply(data: unknown): Buffer | undefined {
  const blocks: Array<{ mime: string; data: string }> = [];
  const candidates = (data as { candidates?: unknown[] })?.candidates;
  if (Array.isArray(candidates)) {
    for (const c of candidates) {
      const parts = (c as { content?: { parts?: unknown[] } })?.content?.parts;
      if (!Array.isArray(parts)) continue;
      for (const part of parts) {
        const inline = (part as { inlineData?: { mimeType?: unknown; data?: unknown } })?.inlineData;
        if (inline && typeof inline.data === 'string' && inline.data) blocks.push({ mime: String(inline.mimeType || ''), data: inline.data });
      }
    }
  }
  const steps = (data as { steps?: unknown[] })?.steps;
  if (Array.isArray(steps)) {
    for (const step of steps) {
      const content = (step as { content?: unknown[] })?.content;
      if (!Array.isArray(content)) continue;
      for (const c of content) {
        const item = c as { type?: string; data?: unknown; mime_type?: unknown };
        if (item?.type === 'audio' && typeof item.data === 'string' && item.data) blocks.push({ mime: String(item.mime_type || 'audio/wav'), data: item.data });
      }
    }
  }
  const pcmParts: Buffer[] = [];
  let rate = 24000;
  for (const block of blocks) {
    const bytes = Buffer.from(block.data, 'base64');
    if (bytes.length > 44 && bytes.toString('ascii', 0, 4) === 'RIFF') return normalizePcmWav(bytes);
    if (/l16|pcm/i.test(block.mime)) {
      const m = /rate=(\d{4,6})/i.exec(block.mime);
      if (m) rate = Number(m[1]);
      pcmParts.push(bytes);
    }
  }
  const pcm = Buffer.concat(pcmParts);
  return pcm.length > 0 ? pcmToWav(pcm, rate) : undefined;
}

export class SpeechError extends Error {
  constructor(public status: number, public code: 'voice_off' | 'voice_busy' | 'voice_failed', public retryMs = 0) { super(code); }
}

/** Per-instance day budget (resets with the UTC date) and a pause after the engine says «quota». */
export class VoiceBudget {
  private day = '';
  private used = 0;
  pausedUntil = 0;
  constructor(private limit: number) {}
  take(now = Date.now()): boolean {
    const day = new Date(now).toISOString().slice(0, 10);
    if (day !== this.day) { this.day = day; this.used = 0; }
    if (now < this.pausedUntil || this.used >= this.limit) return false;
    this.used += 1;
    return true;
  }
  pause(ms: number, now = Date.now()) { this.pausedUntil = Math.max(this.pausedUntil, now + ms); }
  available(now = Date.now()) { return now >= this.pausedUntil && (new Date(now).toISOString().slice(0, 10) !== this.day || this.used < this.limit); }
}

/** A small memory of recent lines («خلصت ولا لسه؟» said a hundred times costs one request). */
class AudioCache {
  private map = new Map<string, Buffer>();
  private bytes = 0;
  constructor(private maxBytes = 24 * 1024 * 1024) {}
  get(key: string) { const v = this.map.get(key); if (v) { this.map.delete(key); this.map.set(key, v); } return v; }
  set(key: string, value: Buffer) {
    if (value.length > this.maxBytes / 4) return;
    if (this.map.has(key)) return;
    this.map.set(key, value); this.bytes += value.length;
    for (const [k, v] of this.map) { if (this.bytes <= this.maxBytes) break; this.map.delete(k); this.bytes -= v.length; }
  }
}

export async function synthesize(env: Env, req: SpeechRequest, budget: VoiceBudget, fetcher: Fetch = fetch, rest: ModelRest = new ModelRest()): Promise<Buffer> {
  if (!voiceEnabled(env)) throw new SpeechError(503, 'voice_off');
  const models = voiceModels(env);
  if (rest.wait(models) > 0) throw new SpeechError(503, 'voice_busy', rest.wait(models));
  if (!budget.take()) throw new SpeechError(503, 'voice_busy');
  const body = JSON.stringify(speechBody(env, req));
  const deadline = Date.now() + VOICE_TOTAL_BUDGET_MS;
  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    if (!rest.ready(model)) continue;
    let response: Response;
    try {
      response = await fetcher(`${API}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(speechAttemptTimeoutMs(remaining)),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY!.trim() },
        body,
      });
    } catch { continue; }
    if (response.status === 401 || response.status === 403) { budget.pause(6 * 3600_000); throw new SpeechError(503, 'voice_off'); }
    if (response.status === 429) { rest.rest(model, retryAfterMs(await response.json().catch(() => undefined))); continue; }
    if (!response.ok) continue;
    const audio = audioFromReply(await response.json().catch(() => undefined));
    const metrics = audio ? inspectPcm16Wav(audio) : undefined;
    // A structurally valid but silent PCM reply is a failed synthesis; give the next configured model a chance.
    if (audio && metrics?.audible !== false) return audio;
  }
  const wait = rest.wait(models);
  if (wait > 0) throw new SpeechError(503, 'voice_busy', wait);
  throw new SpeechError(503, 'voice_failed');
}

export function createVoiceRouter(deps: { env?: Env; fetch?: Fetch; memory?: ShaheenMemory } = {}) {
  const env = deps.env || process.env;
  const router = express.Router();
  const limiter = new RateLimiter(40, 60_000);
  const budget = new VoiceBudget(dailyVoiceLimit(env));
  const rest = new ModelRest();
  const cache = new AudioCache();
  const pending = new Map<string, Promise<Buffer>>();

  router.get('/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const modelsWait = rest.wait(voiceModels(env));
    const enabled = voiceEnabled(env);
    const available = budget.available();
    const human = enabled && available && modelsWait === 0;
    // Safe, non-secret diagnostics: distinguish missing/disabled configuration from quota pauses.
    const reason = human ? 'ready'
      : !env.GEMINI_API_KEY?.trim() ? 'missing_key'
      : (env.SHAM_VOICE_ENGINE || '').trim().toLowerCase() === 'off' ? 'disabled'
      : !available ? 'budget_or_auth_pause'
      : modelsWait > 0 ? 'provider_cooldown' : 'unavailable';
    res.json({ human, reason, ...(modelsWait > 0 ? { retryAfterMs: modelsWait } : {}) });
  });

  // «شاهين بيتعلم النطق من الناس»: what visitors taught often enough (text only, no visitor data).
  const teachLimiter = new RateLimiter(10, 60 * 60_000);
  const taught = new Set<string>();
  router.get('/say-words', async (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.json({ words: deps.memory ? await deps.memory.sayWords().catch(() => ({})) : {} });
  });
  router.post('/say-words', async (req, res) => {
    const pair = cleanSayPair(req.body?.from, req.body?.to);
    if (!pair) { res.status(400).json({ code: 'bad_request' }); return; }
    const who = clientKey(req);
    if (!teachLimiter.allow(who)) { res.status(429).setHeader('Retry-After', '600').json({ code: 'rate_limited' }); return; }
    // One visitor teaching the same thing many times counts once (only distinct people make it shared).
    const once = createHash('sha256').update(`${who}|${sayKey(pair.from)}|${sayKey(pair.to)}`).digest('base64url');
    if (taught.size > 20_000) taught.clear();
    if (!taught.has(once)) { taught.add(once); await deps.memory?.learnSayWord(pair.from, pair.to).catch(() => false); }
    res.json({ ok: true });
  });

  router.post('/speak', async (req, res) => {
    // The body is checked before the visitor's quota is touched (a bad request costs him nothing).
    const speech = cleanSpeechRequest(req.body);
    if (!speech) { res.status(400).json({ code: 'bad_request' }); return; }
    if (!limiter.allow(clientKey(req))) { res.status(429).setHeader('Retry-After', '20').json({ code: 'rate_limited' }); return; }
    const key = createHash('sha256').update(JSON.stringify([voiceModel(env), voiceName(env, speech.gender), speechStyle(speech.language, speech.dialect, speech.mood), speech.text])).digest('hex');
    try {
      let audio = cache.get(key);
      if (!audio) {
        let job = pending.get(key);
        if (!job) { job = synthesize(env, speech, budget, deps.fetch, rest); pending.set(key, job); }
        try { audio = await job; } finally { pending.delete(key); }
        cache.set(key, audio);
      }
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(audio);
    } catch (error) {
      const e = error instanceof SpeechError ? error : new SpeechError(503, 'voice_failed');
      // How long until a voice can speak again (seconds), so the page waits that long instead of guessing.
      if (e.retryMs > 0) res.setHeader('Retry-After', String(Math.ceil(e.retryMs / 1000)));
      res.status(e.status).json({ code: e.code });
    }
  });
  return router;
}
