# Text-to-speech quality path

## What the application does

1. Cleans the spoken line and, for Arabic, converts Latin perfume terms to Arabic-script pronunciations while removing SKU-like codes.
2. Extracts deterministic text features in `server/voiceSpeak.ts`: sentence and clause counts, word count, question/exclamation marks, punctuation pauses, and unusually long clauses.
3. Combines those cues with the selected language/dialect, voice, and conversation mood to prompt natural pauses, question intonation, restrained emphasis, and an appropriate pace. Happy turns get a lightly brighter delivery; upset or low turns stay calm; hurried turns are brisk. The wording to speak is explicitly delimited.
4. Sends the conditioned request to the existing server TTS model. The model returns rendered audio; the server wraps or normalizes PCM16 WAV and skips a valid-but-silent waveform in favor of the next configured model.

`inspectPcm16Wav()` reports duration, peak, RMS, clipped-sample ratio, and near-silence ratio for regression tests. These are signal checks, not a naturalness score.

## Vocoder boundary

The current Gemini TTS API returns the finished waveform. This application does not receive a separate acoustic representation or expose a model-level pitch curve, so it cannot pass that representation into a separately selected Vocoder. The API's synthesis stack remains responsible for waveform generation. No external Vocoder, new service, or model dependency was added; selecting a self-hosted Vocoder requires a separate decision about model/language coverage, licensing, hosting resources, latency, and deployment.

## Evaluation and limits

The normal test suite checks feature extraction, localized prosody instructions, language preservation, WAV metrics, and silence rejection/fallback. Run `npm test` for those regression checks. For an opt-in smoke check against a running, configured server, run `npm run voice:audio-eval` (or set `VOICE_TTS_URL`); it makes three fixed sample requests, writes no audio files, and reports PCM signal metrics. Do not read a passing signal check as proof of naturalness, correct pronunciation, or native-speaker quality: those require listening tests with representative Arabic dialects and other supported languages. The application does not retain visitor recordings for evaluation.
