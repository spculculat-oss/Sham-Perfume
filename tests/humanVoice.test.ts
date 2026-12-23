import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import type { AddressInfo } from 'node:net';
import {
  analyzeSpeechText, audioFromReply, cleanSpeechRequest, createVoiceRouter, dailyVoiceLimit, inspectPcm16Wav, pcmToWav, speechBody, voiceModels, retryAfterMs, ModelRest, speechPrompt, speechStyle, speechText, VoiceBudget, voiceEnabled, voiceModel, speechAttemptTimeoutMs, VOICE_MODEL_TIMEOUT_MS, VOICE_TOTAL_BUDGET_MS,
} from '../server/voiceSpeak';
import { ShaheenMemory } from '../server/core/memory';
import { MemoryStore } from '../server/core/store';
import { emptyMemory } from '../src/utils/shaheenMemory';
import { anchorPair, applySayWords, cleanSayPair, learnedLine, mergeSayWords, teachingPair } from '../src/utils/sayWords';
import { speechGroups } from '../src/utils/humanVoice';
import { arabicSpeechText } from '../src/utils/latinToArabic';
import { SUPPORTED_LANGUAGES } from '../src/types/i18n';

const VENDOR = /gemini|google|openai|chatgpt|claude|anthropic|deepseek/i;
// A minimal 16 kHz WAV (44-byte header + a few samples), as the engine returns it.
const WAV = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(40), Buffer.alloc(320, 1)]);
const engineReply = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: WAV.toString('base64') } }] } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });

async function withServer(env: Record<string, string>, fetcher: typeof fetch, run: (base: string) => Promise<void>, memory?: ShaheenMemory) {
  const app = express();
  app.use(express.json());
  app.use('/api/voice', createVoiceRouter({ env, fetch: fetcher, ...(memory ? { memory } : {}) }));
  const server = app.listen(0);
  try { await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/voice`); } finally { server.close(); }
}
const post = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('human voice: on with the server key, off on request; a conversational model, a man or a woman, Egyptian by default', () => {
  assert.equal(voiceEnabled({}), false);
  assert.equal(voiceEnabled({ GEMINI_API_KEY: 'k' }), true);
  assert.equal(voiceEnabled({ GEMINI_API_KEY: 'k', SHAM_VOICE_ENGINE: 'off' }), false);
  assert.match(voiceModel({}), /tts/);
  assert.equal(dailyVoiceLimit({}), 400);
  assert.equal(dailyVoiceLimit({ SHAM_VOICE_DAILY_LIMIT: '99999' }), 5000);
  assert.match(speechStyle('ar'), /Egyptian/);
  assert.match(speechStyle('ar', 'gulf'), /Gulf/);
  assert.match(speechStyle('ar', 'egyptian', 'calm'), /calm/);
  assert.match(speechStyle('en', undefined, 'quick'), /brisk/);
  assert.match(speechStyle('en', undefined, 'bright'), /brighter in pitch/);
  const male = speechBody({}, { text: 'أهلاً بيك', language: 'ar', gender: 'male' });
  const female = speechBody({}, { text: 'أهلاً بيك', language: 'ar', gender: 'female' });
  const voice = (b: typeof male) => b.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName;
  assert.notEqual(voice(male), voice(female));
  assert.deepEqual(male.generationConfig.responseModalities, ['AUDIO']);
  assert.ok(male.contents[0]!.parts[0]!.text.endsWith('«أهلاً بيك»'), 'Arabic instructions are Arabic-only and the exact visitor-facing words are delimited');
  assert.doesNotMatch(male.contents[0]!.parts[0]!.text, /[A-Za-z]/);
  assert.equal(voiceModels({})[0], voiceModel({}));
  assert.equal(voiceModels({ SHAM_VOICE_MODEL: 'x-tts' }).length, 4, 'the chosen model plus backups');
  assert.equal(voiceModels({}).length, 4, 'four free quotas used in turn');
});


test('human voice: a stalled provider cannot consume the entire reply budget', () => {
  assert.equal(VOICE_TOTAL_BUDGET_MS, 7_000);
  assert.equal(VOICE_MODEL_TIMEOUT_MS, 2_500);
  assert.equal(speechAttemptTimeoutMs(20_000), 2_500);
  assert.equal(speechAttemptTimeoutMs(2_500), 2_500);
  assert.equal(speechAttemptTimeoutMs(0), 1);
});

test('human voice: only clean visitor text reaches the engine (no tags, bounded length)', () => {
  assert.equal(speechText('مرحبا <laugh> يا <b>صديقي</b>'), 'مرحبا laugh يا b صديقي /b');
  assert.equal(speechText('x'.repeat(900)).length, 500);
  assert.equal(cleanSpeechRequest({ text: '   ' }), undefined);
  assert.equal(cleanSpeechRequest({ text: '1234' }), undefined);
  assert.deepEqual(cleanSpeechRequest({ text: 'Hi', language: 'zz', gender: 'x', dialect: 'nope', mood: 'angry' }), { text: 'Hi', language: 'ar', gender: 'male' });
  assert.deepEqual(cleanSpeechRequest({ text: 'Hi', language: 'en', gender: 'female', mood: 'calm' }), { text: 'Hi', language: 'en', gender: 'female', mood: 'calm' });
  assert.deepEqual(cleanSpeechRequest({ text: 'Hi', language: 'en', gender: 'female', mood: 'bright' }), { text: 'Hi', language: 'en', gender: 'female', mood: 'bright' });
  assert.equal(audioFromReply({ steps: [] }), undefined);
  assert.equal(audioFromReply(null), undefined);
  const pcm = Buffer.alloc(4800, 1);
  const wav = audioFromReply({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: pcm.toString('base64') } }] } }] })!;
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF', 'raw speech is wrapped so every browser can play it');
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.length, 44 + pcm.length);
});

test('human voice: quiet PCM and standard PCM16 WAV speech are boosted safely, while silence is unchanged', () => {
  const quiet = Buffer.alloc(480);
  for (let i = 0; i < quiet.length; i += 2) quiet.writeInt16LE(i % 4 === 0 ? 100 : -100, i);
  const wrapped = audioFromReply({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: quiet.toString('base64') } }] } }] })!;
  assert.equal(wrapped.readInt16LE(44), 800, 'quiet PCM receives the capped 18 dB gain');
  assert.equal(wrapped.readInt16LE(46), -800, 'signed samples keep their polarity');

  const wav = Buffer.alloc(44 + quiet.length);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVE', 8);
  wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(24000, 24); wav.writeUInt32LE(48000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(quiet.length, 40); quiet.copy(wav, 44);
  const normalizedWav = audioFromReply({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: wav.toString('base64') } }] } }] })!;
  assert.equal(normalizedWav.readInt16LE(44), 800, 'already-WAV PCM is normalized as well');
  assert.equal(normalizedWav.readUInt32LE(24), 24000, 'WAV metadata is preserved');

  const silence = Buffer.alloc(480);
  const silentWav = audioFromReply({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: silence.toString('base64') } }] } }] })!;
  assert.equal(silentWav.readInt16LE(44), 0, 'digital silence is never amplified');
});

test('human voice: text analysis extracts question contours, pauses, emphasis and clause length', () => {
  const features = analyzeSpeechText('هل يناسبك؟ مناسب جدًا، وخفيف!');
  assert.equal(features.sentenceCount, 2);
  assert.equal(features.clauseCount, 2);
  assert.equal(features.questionCount, 1);
  assert.equal(features.exclamationCount, 1);
  assert.equal(features.pauseCount, 1);
  assert.equal(features.longClause, false);
  const long = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen';
  assert.equal(analyzeSpeechText(long).longClause, true);
  assert.match(speechPrompt({ text: long, language: 'en', gender: 'male' }), /pace long phrases clearly/);
  const chinese = analyzeSpeechText('这是一段用于测试中文韵律的较长文本其中包括清晰的停顿节奏情绪表达和自然的语速变化。');
  assert.equal(chinese.longClause, true, 'unspaced CJK text is measured by script units too');
  assert.equal(analyzeSpeechText('这款香水适合你吗？').questionCount, 1, 'full-width question punctuation is recognized');
  assert.equal(analyzeSpeechText(' ').wordCount, 0);
});

test('human voice: PCM waveform evaluation reports duration, level, clipping and silence objectively', () => {
  const pcm = Buffer.alloc(4800);
  for (let i = 0; i < pcm.length; i += 2) pcm.writeInt16LE(i % 4 === 0 ? 10_000 : -10_000, i);
  const metrics = inspectPcm16Wav(pcmToWav(pcm))!;
  assert.equal(metrics.sampleRate, 24_000);
  assert.equal(metrics.channels, 1);
  assert.equal(metrics.durationMs, 100);
  assert.ok(metrics.peak > 0.8 && metrics.peak < 0.9, 'quiet input is normalized without clipping');
  assert.ok(metrics.rms > 0.5);
  assert.equal(metrics.clippedRatio, 0);
  assert.equal(metrics.audible, true);
  const silence = inspectPcm16Wav(pcmToWav(Buffer.alloc(960)))!;
  assert.equal(silence.audible, false, 'digital silence is detected rather than counted as a successful utterance');
  assert.equal(silence.silenceRatio, 1);
  const hotPcm = Buffer.alloc(960);
  for (let i = 0; i < hotPcm.length; i += 2) hotPcm.writeInt16LE(i % 4 === 0 ? 32_767 : -32_768, i);
  const hot = inspectPcm16Wav(pcmToWav(hotPcm))!;
  assert.ok(hot.peak > 0.8 && hot.peak < 0.9, 'overly hot output is attenuated to leave headroom');
  assert.equal(hot.clippedRatio, 0);
  assert.equal(inspectPcm16Wav(WAV), undefined, 'unrecognized WAV data is not falsely scored');
});

test('human voice: a silent but valid PCM result is rejected and the next synthesis model gets a chance', async () => {
  const pcm = Buffer.alloc(4800);
  for (let i = 0; i < pcm.length; i += 2) pcm.writeInt16LE(i % 4 === 0 ? 10_000 : -10_000, i);
  const audio = (wav: Buffer) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: wav.toString('base64') } }] } }] }), { status: 200 });
  let calls = 0;
  const engine = (async () => audio(calls++ === 0 ? pcmToWav(Buffer.alloc(4800)) : pcmToWav(pcm))) as typeof fetch;
  await withServer({ GEMINI_API_KEY: 'k' }, engine, async (base) => {
    const response = await post(`${base}/speak`, { text: 'أهلاً بيك', language: 'ar' });
    assert.equal(response.status, 200);
    assert.equal(calls, 2, 'the silent result was skipped');
    const metrics = inspectPcm16Wav(Buffer.from(await response.arrayBuffer()))!;
    assert.equal(metrics.audible, true);
  });
});

test('human voice: a model that refuses or is busy hands the line to the next one', async () => {
  const urls: string[] = [];
  const flaky = (async (url: string) => {
    urls.push(String(url));
    return urls.length === 1 ? new Response('{"error":{}}', { status: 400 }) : engineReply();
  }) as unknown as typeof fetch;
  await withServer({ GEMINI_API_KEY: 'k' }, flaky, async (base) => {
    const res = await post(`${base}/speak`, { text: 'أهلاً بيك', language: 'ar' });
    assert.equal(res.status, 200);
    assert.equal(urls.length, 2);
    assert.match(urls[0]!, /models\/gemini-[^/]+-tts:generateContent$/);
    assert.notEqual(urls[0], urls[1]);
  });
});

test('human voice: the day budget runs out and an engine «quota» pauses it', () => {
  const budget = new VoiceBudget(2);
  const now = Date.parse('2026-11-14T10:00:00Z');
  assert.equal(budget.take(now), true);
  assert.equal(budget.take(now), true);
  assert.equal(budget.take(now), false);
  assert.equal(budget.take(now + 24 * 3600_000), true, 'a new day');
  budget.pause(60_000, now + 24 * 3600_000);
  assert.equal(budget.available(now + 24 * 3600_000 + 1000), false);
});

test('human voice: the server returns audio, caches a repeated line, and says «busy» honestly (device voice takes over)', async () => {
  let calls = 0;
  const ok = (async () => { calls += 1; return engineReply(); }) as typeof fetch;
  await withServer({ GEMINI_API_KEY: 'k' }, ok, async (base) => {
    assert.deepEqual(await (await fetch(`${base}/status`)).json(), { human: true, reason: 'ready' });
    const first = await post(`${base}/speak`, { text: 'خلصت ولا لسه؟', language: 'ar', gender: 'female' });
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('content-type'), 'audio/wav');
    assert.equal(Buffer.from(await first.arrayBuffer()).length, WAV.length);
    await post(`${base}/speak`, { text: 'خلصت ولا لسه؟', language: 'ar', gender: 'female' });
    assert.equal(calls, 1, 'the same line is said from memory');
    assert.equal((await post(`${base}/speak`, { text: '' })).status, 400);
  });
  const quota = (async () => new Response('{"error":{"message":"Resource exhausted for gemini"}}', { status: 429 })) as typeof fetch;
  await withServer({ GEMINI_API_KEY: 'k' }, quota, async (base) => {
    const busy = await post(`${base}/speak`, { text: 'أهلاً', language: 'ar' });
    assert.equal(busy.status, 503);
    const body = await busy.text();
    assert.doesNotMatch(body, VENDOR, 'no vendor name or upstream text reaches a visitor');
    assert.deepEqual(JSON.parse(body), { code: 'voice_busy' });
    const status = await (await fetch(`${base}/status`)).json() as { human: boolean; reason: string; retryAfterMs?: number };
    assert.equal(status.human, false);
    assert.equal(status.reason, 'provider_cooldown');
    assert.ok((status.retryAfterMs || 0) > 59_000 && (status.retryAfterMs || 0) <= 60_000);
  });
  await withServer({}, ok, async (base) => {
    assert.equal((await post(`${base}/speak`, { text: 'أهلاً' })).status, 503);
    assert.deepEqual(await (await fetch(`${base}/status`)).json(), { human: false, reason: 'missing_key' });
  });
});

test('pronunciation: visitors teach how a word is said, in Arabic and other languages — never a different word', () => {
  assert.deepEqual(teachingPair('لا، اسمها شانيل مش تشانيل'), { from: 'تشانيل', to: 'شانيل' });
  assert.deepEqual(teachingPair('مش تشانيل، اسمها شانيل'), { from: 'تشانيل', to: 'شانيل' });
  assert.deepEqual(teachingPair('كركدجيان بتتنطق كوركجان'), { from: 'كركدجيان', to: 'كوركجان' });
  assert.deepEqual(teachingPair('Kurkdjian is pronounced Kurkjan'), { from: 'Kurkdjian', to: 'Kurkjan' });
  assert.deepEqual(teachingPair('Guerlain se prononce Guerlan'), { from: 'Guerlain', to: 'Guerlan' });
  assert.equal(teachingPair('اسمه عود مش مسك'), undefined, 'a different perfume, not a pronunciation');
  assert.equal(teachingPair('عايز عطر خشبي مش زهري'), undefined);
  assert.equal(teachingPair('قوله عطر مش غالي'), undefined);
  assert.equal(cleanSayPair('Dior', 'https://x'), undefined);
  assert.equal(cleanSayPair('a', 'b'), undefined);
  assert.deepEqual(cleanSayPair('Dior', 'ديور'), { from: 'Dior', to: 'ديور' }, 'a Latin name with how it sounds');
  assert.equal(applySayWords('عطر تشانيل من Maison Kurkdjian.', { 'تشانيل': 'شانيل', kurkdjian: 'كوركجان' }), 'عطر شانيل من Maison كوركجان.');
  assert.equal(applySayWords('عطر تشانيلات', { 'تشانيل': 'شانيل' }), 'عطر تشانيلات', 'whole words only');
  assert.deepEqual(mergeSayWords({ dior: 'ديور' }, { dior: 'ديوغ' }), { dior: 'ديوغ' }, 'his own lesson wins');
  assert.deepEqual(anchorPair({ from: 'كركجيان', to: 'كوركجان' }, 'جرب ميزون فرانسيس كركدجيان باكارات روج.'), { from: 'كركدجيان', to: 'كوركجان' });
  assert.match(learnedLine('ar', 'egyptian', 'شانيل'), /هقولها «شانيل»/);
  assert.match(learnedLine('ja', undefined, 'x'), /from now on/);
});

test('pronunciation: shared with everyone only after several different people taught it', async () => {
  const memory = new ShaheenMemory(new MemoryStore(), {}, fetch, emptyMemory());
  await withServer({}, fetch, async (base) => {
    assert.equal((await post(`${base}/say-words`, { from: 'مسك', to: 'عود' })).status, 400);
    for (let i = 0; i < 5; i += 1) assert.equal((await post(`${base}/say-words`, { from: 'تشانيل', to: 'شانيل' })).status, 200);
    assert.deepEqual((await (await fetch(`${base}/say-words`)).json()).words, {}, 'one visitor repeating it is one lesson');
  }, memory);
  await memory.learnSayWord('تشانيل', 'شانيل');
  await memory.learnSayWord('تشانيل', 'شانيل');
  assert.deepEqual(await memory.sayWords(), { 'تشانيل': 'شانيل' });
});

test('human voice: a short first group (he starts sooner), then longer ones', () => {
  const groups = speechGroups(['أهلاً بيك.', 'أنا شاهين.', 'x'.repeat(170), 'y'.repeat(200), 'z'.repeat(200)]);
  assert.equal(groups[0], 'أهلاً بيك. أنا شاهين.');
  assert.ok(groups[0]!.length <= 130);
  assert.equal(groups[1], `${'x'.repeat(170)} ${'y'.repeat(200)}`);
  assert.equal(groups[2], 'z'.repeat(200));
  assert.equal(groups.length, 3);
});

test('human voice: a long first sentence is split at word boundaries so speech starts sooner', () => {
  const sentence = Array.from({ length: 48 }, (_, i) => `كلمة${i + 1}`).join(' ') + '.';
  const groups = speechGroups([sentence], 130, 480);
  assert.ok(groups.length > 1);
  assert.ok(groups[0]!.length <= 130);
  assert.ok(groups.slice(1).every((group) => group.length <= 480));
  assert.equal(groups.join(' '), sentence, 'splitting preserves all words and punctuation');
  assert.deepEqual(speechGroups(['x'.repeat(170)], 130, 480), ['x'.repeat(170)], 'a single unbroken token is not corrupted');
});

test('human voice: server speech accepts every site language and names its target language in the TTS prompt', () => {
  for (const { code, name } of SUPPORTED_LANGUAGES) {
    const request = cleanSpeechRequest({ text: 'A short test sentence.', language: code });
    assert.equal(request?.language, code, `${name} request accepted`);
    const prompt = speechPrompt(request!);
    if (code === 'ar') assert.doesNotMatch(prompt, /[A-Za-z]/, 'Arabic prompt contains no English instruction or Latin text');
    else assert.ok(prompt.startsWith(`Speak this in ${name} with a `), `${name} is explicit in the prompt`);
  }
});

test('human voice: prompts retain clean speech text and condition voice style, rhythm, emotion and questions', () => {
  const raw = 'الـ top notes فيها bergamot، جرب Ombre Nomade. SKU: LAT-095';
  const prompt = speechPrompt({ text: raw, language: 'ar', gender: 'male', mood: 'calm' });
  assert.doesNotMatch(prompt, /[A-Za-z]/, prompt);
  assert.match(prompt, /النوتات العليا/);
  assert.match(prompt, /برغموت/);
  assert.match(prompt, /باللهجة المصرية/);
  assert.match(prompt, /هادئة ولطيفة ومطمئنة/);
  assert.doesNotMatch(prompt, /095/, 'a product code is for the screen');
  assert.ok(prompt.endsWith(`«${arabicSpeechText(raw, 'egyptian')}»`), 'the exact normalized speech is clearly delimited');
  const question = speechPrompt({ text: 'Would you like me to continue?', language: 'en', gender: 'male', mood: 'bright' });
  assert.ok(question.startsWith('Speak this in English with a '), 'the target language stays explicit');
  assert.match(question, /rising intonation for questions/);
  assert.match(question, /brighter in pitch/);
  assert.match(question, /Read only the quoted text/);
  const arabicQuestion = speechPrompt({ text: 'تحب أكمّلك؟', language: 'ar', gender: 'female', mood: 'bright' });
  assert.doesNotMatch(arabicQuestion, /[A-Za-z]/);
  assert.match(arabicQuestion, /ارفع النبرة برفق/);
  assert.match(arabicQuestion, /مبتهجة بخفة/);
});

test('human voice: a model that says «quota» rests until the time it gave; the next one speaks; all resting → busy with Retry-After', async () => {
  assert.equal(retryAfterMs({ error: { details: [{ '@type': 'x.RetryInfo', retryDelay: '37s' }] } }), 37_000);
  assert.equal(retryAfterMs({ error: { details: [{ retryDelay: '62180s' }] } }), 62_180_000);
  assert.equal(retryAfterMs(undefined), 60_000);
  const rest = new ModelRest();
  rest.rest('a', 5000, 0);
  assert.equal(rest.ready('a', 1000), false);
  assert.equal(rest.wait(['a', 'b'], 1000), 0, 'another model is ready');
  assert.equal(rest.wait(['a'], 1000), 4000);
  const asked: string[] = [];
  const quota = (url: string) => new Response(JSON.stringify({ error: { details: [{ retryDelay: url.includes('lite') ? '62000s' : '20s' }] } }), { status: 429 });
  let n = 0;
  const engine = (async (url: string) => {
    asked.push(String(url));
    n += 1;
    return n < 3 ? quota(String(url)) : engineReply();
  }) as unknown as typeof fetch;
  await withServer({ GEMINI_API_KEY: 'k' }, engine, async (base) => {
    assert.equal((await post(`${base}/speak`, { text: 'أهلاً بيك', language: 'ar' })).status, 200, 'the third model spoke');
    asked.length = 0;
    assert.equal((await post(`${base}/speak`, { text: 'تاني', language: 'ar' })).status, 200);
    assert.equal(asked.length >= 1 && !asked[0]!.includes('3.8-flash-lite'), true, 'a resting model is not asked again');
  });
  const allBusy = (async (url: string) => quota(String(url))) as unknown as typeof fetch;
  await withServer({ GEMINI_API_KEY: 'k' }, allBusy, async (base) => {
    const res = await post(`${base}/speak`, { text: 'أهلاً', language: 'ar' });
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { code: 'voice_busy' });
    assert.equal(res.headers.get('retry-after'), '20', 'the page is told how long');
    const status = await (await fetch(`${base}/status`)).json() as { human: boolean; reason: string; retryAfterMs?: number };
    assert.equal(status.human, false);
    assert.equal(status.reason, 'provider_cooldown');
    assert.ok((status.retryAfterMs || 0) > 19_000 && (status.retryAfterMs || 0) <= 20_000);
  });
});
