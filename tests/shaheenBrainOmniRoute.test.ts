import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { generateOmniCandidates, omniAugmentConfig, selectOmniAugmentInputs, type OmniAugmentConfig } from '../scripts/shaheen-brain/omniAugment';
import type { BrainExample, BrainLang, BrainSource } from '../scripts/shaheen-brain/dataset';

const example = (input: {
  id: string; source?: BrainSource; question: string; answer?: string; lang?: BrainLang;
}): BrainExample => ({
  id: input.id,
  source: input.source || 'lessons',
  lang: input.lang || 'ar',
  messages: [
    { role: 'system', content: 'system' },
    { role: 'user', content: input.question },
    { role: 'assistant', content: input.answer || 'احفظ العطر بعيدًا عن الحرارة والضوء المباشر للحفاظ على جودته.' },
  ],
});

const env = {
  SHAHEEN_OMNIROUTE_BASE_URL: 'https://gateway.example/v1',
  SHAHEEN_OMNIROUTE_API_KEY: 'test-secret-do-not-log',
  SHAHEEN_OMNIROUTE_MODEL: 'public/free-model-v1',
  SHAHEEN_OMNIROUTE_FREE_MODEL_CONFIRMED: 'true',
};

const fakeConfig = (): OmniAugmentConfig => omniAugmentConfig(env);

test('OmniRoute augmentation requires an explicitly confirmed self-hosted, free, named model', () => {
  const config = fakeConfig();
  assert.equal(config.endpoint, 'https://gateway.example/v1/chat/completions');
  assert.equal(config.model, 'public/free-model-v1');
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_FREE_MODEL_CONFIRMED: 'false' }), /Confirm/);
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_MODEL: 'auto' }), /explicit model ID/);
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_BASE_URL: 'http://gateway.example/v1' }), /HTTPS/);
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_BASE_URL: 'https://gateway.example/v1?key=secret' }), /query data/);
  assert.equal(omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_BASE_URL: 'http://127.0.0.1:20128' }).endpoint, 'http://127.0.0.1:20128/v1/chat/completions');
});

test('only clean lesson/lab training examples are eligible; memory, relations, duplicates and prices are excluded', () => {
  const rows = [
    example({ id: 'lesson-1', question: 'اشرحلي تخزين العطر بعيدًا عن الحرارة' }),
    example({ id: 'memory', source: 'memory', question: 'سؤال من الذاكرة المعتمدة' }),
    example({ id: 'relation', source: 'relations', question: 'سؤال عن موقف اجتماعي' }),
    example({ id: 'price-question', question: 'بكام تخزين العطر في المخزن؟' }),
    example({ id: 'price-answer', question: 'إزاي أحافظ على العطر؟', answer: 'هذا العطر سعره 500 جنيه ويُحفظ بعيدًا عن الحرارة.' }),
    example({ id: 'duplicate', source: 'lab', question: 'اشرحلي تخزين العطر بعيدًا عن الحرارة.' }),
    example({ id: 'lab-1', source: 'lab', question: 'إزاي أحافظ على جودة العطر في التخزين؟' }),
  ];
  const selected = selectOmniAugmentInputs(rows, 12);
  assert.deepEqual(selected.map((row) => row.id), ['lesson-1', 'lab-1']);
});

test('OmniRoute receives only the approved question; returned variants keep the exact reviewed answer for owner review', async () => {
  const source = example({ id: 'lesson-1', question: 'اشرحلي تخزين العطر بعيدًا عن الحرارة' });
  let calledUrl = '';
  let requestBody = '';
  let authorization = '';
  const request = (async (url: string | URL | Request, init?: RequestInit) => {
    calledUrl = String(url);
    requestBody = String(init?.body || '');
    authorization = new Headers(init?.headers).get('authorization') || '';
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ questions: [
        'إزاي أحافظ على العطر من الحرارة؟',
        'اشرحلي تخزين العطر بعيدًا عن الحرارة',
        'ابعتلي على user@example.com طريقة التخزين',
        'بكام العطر؟',
        'هل ChatGPT ينصح بكده؟',
      ] }) } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;

  const result = await generateOmniCandidates([source], fakeConfig(), request);
  assert.equal(calledUrl, 'https://gateway.example/v1/chat/completions');
  assert.equal(authorization, 'Bearer test-secret-do-not-log');
  assert.match(requestBody, /اشرحلي تخزين العطر بعيدًا عن الحرارة/);
  assert.doesNotMatch(requestBody, /احفظ العطر بعيدًا عن الحرارة/);
  assert.equal(result.considered, 1);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].question, 'إزاي أحافظ على العطر من الحرارة؟');
  assert.equal(result.candidates[0].approvedAnswer, source.messages[2].content);
  assert.equal(result.candidates[0].status, 'needs_owner_review');
});

test('upstream errors do not leak provider response bodies or credentials', async () => {
  const request = (async () => new Response('private-provider-error test-secret-do-not-log', { status: 429 })) as typeof fetch;
  await assert.rejects(
    generateOmniCandidates([example({ id: 'lesson-1', question: 'اشرحلي تخزين العطر بعيدًا عن الحرارة' })], fakeConfig(), request),
    (error: unknown) => {
      assert.match(String(error), /HTTP 429/);
      assert.doesNotMatch(String(error), /private-provider-error|test-secret-do-not-log/);
      return true;
    },
  );
});

test('the manual workflow excludes visitor memory and exam rows, and uploads candidates rather than publishing them', () => {
  const script = readFileSync('scripts/shaheen-brain/augment.mts', 'utf8');
  assert.match(script, /fromLessons\(json\('src\/data\/live\/sham-training\.json'\)\)/);
  assert.match(script, /fromLab\(json\('src\/data\/live\/shaheen-lab\.json'\)\)/);
  assert.match(script, /generateOmniCandidates\(dataset\.train/);
  assert.doesNotMatch(script, /fromMemory|dataset\.eval/);
  const flow = readFileSync('.github/workflows/shaheen-brain.yml', 'utf8');
  assert.match(flow, /options: \[exam, dataset, augment\]/);
  assert.match(flow, /inputs\.task == 'augment'/);
  assert.match(flow, /inputs\.confirm_free_model/);
  assert.match(flow, /actions\/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02/);
  assert.doesNotMatch(flow, /^\s+schedule:/m);
});
