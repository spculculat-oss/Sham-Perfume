import { createHash } from 'node:crypto';
import { dropReason, hasPrice, questionKey, type BrainExample, type BrainLang, type BrainSource } from './dataset';

const MAX_EXAMPLES = 40;
const MAX_VARIANTS = 2;
const MAX_QUESTION_LENGTH = 400;
const REQUEST_TIMEOUT_MS = 30_000;
const PRICE_QUESTION = /(?:\b(?:price|prices|cost|costs|how much)\b|بكام|سعر|أسعار|السعر|تكلفة|تكلفه)/iu;
const hasPriceIntent = (text: string) => hasPrice(text) || PRICE_QUESTION.test(text);

type Env = Record<string, string | undefined>;

type AugmentSource = Extract<BrainSource, 'lessons' | 'lab'>;

export interface OmniAugmentConfig {
  endpoint: string;
  apiKey: string;
  model: string;
  maxExamples: number;
}

export interface OmniCandidate {
  id: string;
  status: 'needs_owner_review';
  source: AugmentSource;
  lang: BrainLang;
  originalId: string;
  originalQuestion: string;
  question: string;
  /** The original, already-reviewed answer; OmniRoute never writes or edits answers. */
  approvedAnswer: string;
}

export interface OmniAugmentResult {
  considered: number;
  candidates: OmniCandidate[];
}

interface AugmentInput {
  id: string;
  source: AugmentSource;
  lang: BrainLang;
  question: string;
  answer: string;
}

const isConfirmed = (value: string | undefined) => /^(?:1|true|yes)$/i.test(value?.trim() || '');
const isLoopback = (hostname: string) => hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';

/** Build a safe OpenAI-compatible endpoint from a self-hosted OmniRoute base URL. */
export function omniChatCompletionsUrl(base: string): string {
  let url: URL;
  try { url = new URL(base.trim()); } catch { throw new Error('OmniRoute base URL is missing or invalid'); }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback(url.hostname))) {
    throw new Error('OmniRoute must use HTTPS, except for loopback development');
  }
  if (url.username || url.password || url.search || url.hash) throw new Error('OmniRoute base URL must not contain credentials or query data');
  const path = url.pathname.replace(/\/+$/, '');
  if (path.endsWith('/chat/completions')) throw new Error('Provide the OmniRoute base URL, not a completion endpoint');
  url.pathname = `${path.endsWith('/v1') ? path : `${path}/v1`}/chat/completions`;
  return url.toString();
}

function boundedCount(raw: string | undefined): number {
  if (!raw?.trim()) return 12;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > MAX_EXAMPLES) {
    throw new Error(`OmniRoute example count must be an integer from 1 to ${MAX_EXAMPLES}`);
  }
  return n;
}

/** No default endpoint, key, or model: the owner must explicitly configure a self-hosted, free route. */
export function omniAugmentConfig(env: Env): OmniAugmentConfig {
  const base = env.SHAHEEN_OMNIROUTE_BASE_URL?.trim() || '';
  const apiKey = env.SHAHEEN_OMNIROUTE_API_KEY?.trim() || '';
  const model = env.SHAHEEN_OMNIROUTE_MODEL?.trim() || '';
  if (!base || !apiKey || !model) {
    throw new Error('Set the self-hosted OmniRoute URL, its API key in a secret, and one explicit model before augmentation');
  }
  if (!isConfirmed(env.SHAHEEN_OMNIROUTE_FREE_MODEL_CONFIRMED)) {
    throw new Error('Confirm that this self-hosted endpoint and explicit model have an active free quota');
  }
  if (model.length > 200 || /[\u0000-\u0020]/.test(model) || /^(?:auto|default|cheapest|free)(?:$|[-/:])/i.test(model)) {
    throw new Error('Choose an explicit model ID; automatic or cost-based routing is disabled for training augmentation');
  }
  return { endpoint: omniChatCompletionsUrl(base), apiKey, model, maxExamples: boundedCount(env.SHAHEEN_OMNIROUTE_MAX_EXAMPLES) };
}

function firstMessage(example: BrainExample, role: 'user' | 'assistant'): string {
  return example.messages.find((message) => message.role === role)?.content.trim() || '';
}

/** Only curated lesson/lab examples are eligible. Memory, visitor turns and exam rows are excluded. */
export function selectOmniAugmentInputs(examples: readonly BrainExample[], maxExamples: number): AugmentInput[] {
  const seen = new Set<string>();
  const selected: AugmentInput[] = [];
  for (const example of examples) {
    if (example.source !== 'lessons' && example.source !== 'lab') continue;
    const question = firstMessage(example, 'user');
    const answer = firstMessage(example, 'assistant');
    const key = questionKey(question);
    if (!question || !answer || !key || seen.has(key) || hasPriceIntent(question) || dropReason(question, answer)) continue;
    seen.add(key);
    selected.push({ id: example.id, source: example.source, lang: example.lang, question, answer });
    if (selected.length >= maxExamples) break;
  }
  return selected;
}

function parseQuestionList(content: string): string[] {
  let parsed: unknown;
  try {
    const json = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    parsed = JSON.parse(json);
  } catch { return []; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
  const questions = (parsed as { questions?: unknown }).questions;
  return Array.isArray(questions) ? questions.filter((q): q is string => typeof q === 'string').slice(0, MAX_VARIANTS) : [];
}

function languagePrompt(lang: BrainLang): string {
  return lang === 'ar'
    ? 'أنت مساعد لإعداد أمثلة تدريبية. أعد صياغة سؤال المستخدم إلى صياغتين قصيرتين بنفس المعنى وبعربية مصرية واضحة. لا تجب عن السؤال، ولا تضف أسماء أشخاص أو بيانات شخصية أو أسعار أو أسماء شركات أو نماذج. أخرج JSON صالحًا فقط بالشكل: {"questions":["...","..."]}.'
    : 'You prepare training examples. Rewrite the user question as two short, natural English paraphrases with exactly the same meaning. Do not answer it or add names, personal data, prices, companies, or model names. Return only valid JSON in this shape: {"questions":["...","..."]}.';
}

function responseContent(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== 'object') return undefined;
  const message = (choices[0] as { message?: unknown }).message;
  if (!message || typeof message !== 'object') return undefined;
  const content = (message as { content?: unknown }).content;
  return typeof content === 'string' ? content : undefined;
}

/**
 * Ask the explicitly selected free model for question paraphrases only. The approved answer stays byte-for-byte
 * unchanged and is never sent to OmniRoute. Returned rows are review candidates, not training data.
 */
export async function generateOmniCandidates(
  examples: readonly BrainExample[],
  config: OmniAugmentConfig,
  request: typeof fetch = fetch,
): Promise<OmniAugmentResult> {
  const inputs = selectOmniAugmentInputs(examples, config.maxExamples);
  const candidates: OmniCandidate[] = [];
  const seen = new Set(inputs.map((input) => questionKey(input.question)));

  for (const input of inputs) {
    let response: Response;
    try {
      response = await request(config.endpoint, {
        method: 'POST',
        headers: { authorization: `Bearer ${config.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: 'system', content: languagePrompt(input.lang) },
            { role: 'user', content: input.question },
          ],
          temperature: 0.2,
          max_tokens: 220,
          stream: false,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new Error('OmniRoute request failed; no provider response or prompt was written to logs');
    }
    if (!response.ok) throw new Error(`OmniRoute returned HTTP ${response.status}; response details were not logged`);

    let payload: unknown;
    try { payload = await response.json(); } catch { throw new Error('OmniRoute response was not valid JSON'); }
    const content = responseContent(payload);
    if (!content) continue;

    for (const raw of parseQuestionList(content)) {
      const question = raw.trim();
      const key = questionKey(question);
      if (!question || question.length > MAX_QUESTION_LENGTH || !key || seen.has(key) || hasPriceIntent(question)) continue;
      if (dropReason(question, input.answer)) continue;
      seen.add(key);
      const id = createHash('sha256').update(`${input.id}|${key}`).digest('hex').slice(0, 16);
      candidates.push({
        id,
        status: 'needs_owner_review',
        source: input.source,
        lang: input.lang,
        originalId: input.id,
        originalQuestion: input.question,
        question,
        approvedAnswer: input.answer,
      });
    }
  }

  return { considered: inputs.length, candidates };
}
