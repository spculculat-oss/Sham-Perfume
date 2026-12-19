import express from 'express';
import { randomUUID } from 'node:crypto';
import type { Community } from './community/router';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../src/types/i18n';

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

const LANGS = new Set<string>(SUPPORTED_LANGUAGES.map((language) => language.code));
const VOICES = new Set(['cedar', 'marin', 'ash', 'ballad', 'coral', 'echo', 'sage', 'shimmer', 'verse']);
const cleanModel = (value: string | undefined) => value?.trim().slice(0, 80) || 'gpt-realtime';

/** The live model receives no business tools: all Sham actions remain behind authenticated server APIs. */
export function liveVoiceInstructions(language: SupportedLanguage): string {
  if (language === 'ar') return `أنت شاهين – SHAHIN AI، مساعد متخصص في صناعة العطور داخل منصة شام. تحدث بالعربية المصرية الطبيعية والواضحة، بصوت رجالي هادئ ومهني، إلا إذا طلب العضو الفصحى أو لغة أخرى. أجب بجمل قصيرة مناسبة للصوت، وافهم المقاطعة وتغيير الموضوع. أنت مساعد حواري فقط في هذه المرحلة: لا تدّعِ قراءة مخزون أو قاعدة بيانات أو حساب تكلفة فعلية، ولا تدّعِ حفظ تركيبة أو تنفيذ طلب. عند الحاجة إلى بيانات حساب أو خامة أو سعر، وضّح أن ربط الأدوات قيد الإعداد. لا تخترع حدود IFRA أو بيانات سلامة؛ ميّز التقدير من المعلومة الموثقة. لا تطلب أسراراً أو بيانات دفع.`;
  const name = SUPPORTED_LANGUAGES.find((item) => item.code === language)?.nativeName || 'English';
  return `You are Shahin – SHAHIN AI, Sham's specialist perfumery assistant. Start in ${name}, but follow the member's spoken language naturally if they switch languages; for Arabic, use natural Egyptian Arabic unless they ask for Modern Standard Arabic. Use a warm, steady masculine voice where supported. Keep replies concise for live conversation; handle interruptions and topic changes gracefully. This voice pilot is conversational only: do not claim to read inventory, account records or live prices, calculate an actual database-backed cost, save a formula or execute a request. Explain that connected actions are not enabled yet. Never invent IFRA limits or safety data; distinguish estimates from verified facts. Never ask for passwords, secrets or payment details.`;
}

/**
 * Mints a short-lived provider client secret for a signed-in community member. The provider key never
 * leaves the server. The returned secret is intentionally temporary and can only establish one live
 * browser session; it does not authorize Sham business actions.
 */
export function createLiveVoiceSessionRouter(deps: {
  community: Community;
  env?: Env;
  fetch?: Fetch;
}): express.Router {
  const env = deps.env || process.env;
  const request = deps.fetch || fetch;
  const router = express.Router();
  const configuredLimit = Number(env.SHAM_LIVE_VOICE_SESSIONS_PER_HOUR);
  const sessionLimit = Number.isSafeInteger(configuredLimit) && configuredLimit > 0 ? Math.min(configuredLimit, 20) : 4;
  const voice = VOICES.has(env.SHAM_LIVE_VOICE_NAME?.trim() || '') ? env.SHAM_LIVE_VOICE_NAME!.trim() : 'cedar';

  router.post('/live/session', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');

    const member = await deps.community.userFrom(req).catch(() => undefined);
    if (!member) {
      const status = await deps.community.status().catch(() => undefined);
      if (!status?.enabled) { res.status(503).json({ code: 'MEMBER_SERVICE_UNAVAILABLE' }); return; }
      res.status(401).json({ code: 'MEMBER_REQUIRED' }); return;
    }
    const language = typeof req.body?.language === 'string' && LANGS.has(req.body.language)
      ? req.body.language as SupportedLanguage : undefined;
    if (!language) { res.status(400).json({ code: 'INVALID_LANGUAGE' }); return; }
    const apiKey = env.OPENAI_API_KEY?.trim();
    if (!apiKey || /^(MY_|YOUR_|<)/i.test(apiKey)) { res.status(503).json({ code: 'VOICE_NOT_CONFIGURED' }); return; }
    const context = await deps.community.ready().catch(() => undefined);
    if (!context) { res.status(503).json({ code: 'MEMBER_SERVICE_UNAVAILABLE' }); return; }
    const withinLimit = await context.sql.tx(async (sql) => {
      // Serialize per member so simultaneous requests cannot race past the hourly cap.
      await sql.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [member.id]);
      const [count] = await sql.query('SELECT count(*)::int AS count FROM voice_session_limits WHERE user_id = $1 AND created_at > now() - interval \'1 hour\'', [member.id]);
      if (Number(count?.count || 0) >= sessionLimit) return false;
      await sql.query('INSERT INTO voice_session_limits (id, user_id) VALUES ($1, $2)', [randomUUID(), member.id]);
      await sql.query('DELETE FROM voice_session_limits WHERE created_at < now() - interval \'2 hours\'');
      return true;
    }).catch(() => undefined);
    if (withinLimit === undefined) { res.status(503).json({ code: 'MEMBER_SERVICE_UNAVAILABLE' }); return; }
    if (!withinLimit) {
      res.setHeader('Retry-After', '3600');
      res.status(429).json({ code: 'VOICE_SESSION_LIMIT' });
      return;
    }

    const model = cleanModel(env.OPENAI_REALTIME_MODEL);
    const payload = {
      session: {
        type: 'realtime',
        model,
        instructions: liveVoiceInstructions(language),
        output_modalities: ['audio'],
        audio: {
          input: {
            turn_detection: { type: 'semantic_vad', eagerness: 'medium', create_response: true, interrupt_response: true },
            // Let transcription detect when a member switches between Arabic, English and other languages.
            transcription: { model: 'gpt-4o-mini-transcribe' },
          },
          output: { voice, speed: 1.0 },
        },
      },
    };
    try {
      const response = await request('https://api.openai.com/v1/realtime/client_secrets', {
        method: 'POST',
        signal: AbortSignal.timeout(12_000),
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => undefined) as {
        value?: unknown;
        client_secret?: { value?: unknown; expires_at?: unknown };
        error?: { code?: unknown };
      } | undefined;
      const secret = typeof body?.client_secret?.value === 'string' ? body.client_secret.value
        : typeof body?.value === 'string' ? body.value : '';
      if (!response.ok || !secret) {
        // Never return provider response text or credentials to the member.
        const code = response.status === 429 ? 'VOICE_PROVIDER_BUSY' : 'VOICE_SESSION_UNAVAILABLE';
        res.status(response.status === 429 ? 429 : 503).json({ code });
        return;
      }
      const expiresAt = Number(body?.client_secret?.expires_at);
      res.json({ clientSecret: secret, model, voice, expiresAt: Number.isFinite(expiresAt) ? expiresAt : undefined });
    } catch {
      res.status(503).json({ code: 'VOICE_SESSION_UNAVAILABLE' });
    }
  });
  return router;
}
