/**
 * Optional, opt-in smoke evaluation against a running app (`npm run voice:audio-eval`).
 * Uses only these fixed, non-visitor phrases, retains no audio, and reports signal metrics rather than MOS/naturalness.
 */
import { analyzeSpeechText, inspectPcm16Wav } from '../server/voiceSpeak';

const BASE = (process.env.VOICE_TTS_URL || 'http://127.0.0.1:3000/api/voice').replace(/\/$/, '');
const CASES = [
  { id: 'ar-eg-question-calm', body: { text: 'تحب أشرحلك الاختيار ده؟', language: 'ar', dialect: 'egyptian', gender: 'male', mood: 'calm' } },
  { id: 'ar-eg-bright', body: { text: 'مبروك، العطر ده هدية جميلة جدًا!', language: 'ar', dialect: 'egyptian', gender: 'female', mood: 'bright' } },
  { id: 'en-question-bright', body: { text: 'Would you like me to continue?', language: 'en', gender: 'female', mood: 'bright' } },
] as const;

async function main() {
  const status = await fetch(`${BASE}/status`, { signal: AbortSignal.timeout(10_000) });
  if (!status.ok) throw new Error(`TTS status returned HTTP ${status.status}`);
  const readiness = await status.json() as { human?: boolean; reason?: string };
  if (!readiness.human) throw new Error(`TTS is not ready (${readiness.reason || 'unknown'}); no samples were requested.`);

  let checked = 0; let unscored = 0; let failed = 0;
  for (const sample of CASES) {
    const response = await fetch(`${BASE}/speak`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sample.body),
      signal: AbortSignal.timeout(35_000),
    });
    if (!response.ok) throw new Error(`${sample.id}: synthesis returned HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!response.headers.get('content-type')?.toLowerCase().includes('audio/wav')) throw new Error(`${sample.id}: response was not WAV audio`);
    const metrics = inspectPcm16Wav(bytes);
    if (!metrics) {
      unscored += 1;
      console.log(`${sample.id}: received WAV; PCM signal metrics unavailable for this encoding`);
      continue;
    }
    checked += 1;
    const durationOk = metrics.durationMs >= 250 && metrics.durationMs <= 30_000;
    const levelOk = metrics.audible && metrics.clippedRatio <= 0.01;
    const words = analyzeSpeechText(sample.body.text).wordCount;
    const rate = metrics.durationMs ? Math.round(words * 60_000 / metrics.durationMs) : 0;
    const cadenceOk = rate >= 60 && rate <= 600;
    const passed = durationOk && levelOk && cadenceOk;
    if (!passed) failed += 1;
    const db = (value: number) => value > 0 ? `${(20 * Math.log10(value)).toFixed(1)} dBFS` : '-∞ dBFS';
    console.log(`${sample.id}: ${passed ? 'PASS' : 'FAIL'} · ${metrics.durationMs.toFixed(0)} ms · ${rate} units/min · RMS ${db(metrics.rms)} · peak ${db(metrics.peak)} · clipped ${(metrics.clippedRatio * 100).toFixed(2)}% · silence ${(metrics.silenceRatio * 100).toFixed(1)}%`);
  }
  console.log(`Signal check: ${checked - failed}/${checked} scored samples passed; ${unscored} WAV samples could not be scored.`);
  if (checked === 0) throw new Error('No returned WAV used inspectable PCM16; no objective signal check was possible.');
  if (failed) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'TTS audio evaluation failed');
  process.exitCode = 1;
});
