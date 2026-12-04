import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fromApprovedOmni, type BrainExample, type BrainLang, type BrainSource } from '../scripts/shaheen-brain/dataset';
import { generateOmniCandidates, omniAugmentConfig, prepareOmniReviewFile, selectOmniAugmentInputs, type OmniAugmentConfig } from '../scripts/shaheen-brain/omniAugment';

const answer = 'احفظ العطر بعيدًا عن الحرارة والضوء المباشر للحفاظ على جودته.';
const example = (input: {
  id: string; source?: BrainSource; question: string; answer?: string; lang?: BrainLang;
}): BrainExample => ({
  id: input.id,
  source: input.source || 'lessons',
  lang: input.lang || 'ar',
  messages: [
    { role: 'system', content: 'system' },
    { role: 'user', content: input.question },
    { role: 'assistant', content: input.answer || answer },
  ],
});

const env = {
  SHAHEEN_OMNIROUTE_BASE_URL: 'http://127.0.0.1:20128/v1',
  SHAHEEN_OMNIROUTE_API_KEY: 'ephemeral-test-key-do-not-log',
  SHAHEEN_OMNIROUTE_MODEL: 'shaheen-local/qwen2.5-7b-instruct',
};

const fakeConfig = (): OmniAugmentConfig => omniAugmentConfig(env);

test('OmniRoute augmentation is restricted to the ephemeral local gateway and its explicit local teacher', () => {
  const config = fakeConfig();
  assert.equal(config.endpoint, 'http://127.0.0.1:20128/v1/chat/completions');
  assert.equal(config.model, 'shaheen-local/qwen2.5-7b-instruct');
  assert.equal(config.maxExamples, 3, 'the job has a small, fixed request cap');
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_BASE_URL: 'https://gateway.example/v1' }), /loopback/);
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_BASE_URL: 'http://192.168.1.4:20128/v1' }), /loopback/);
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_BASE_URL: 'http://127.0.0.1:20128/v1?key=private' }), /query data/);
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_MODEL: 'provider/paid-model' }), /shaheen-local/);
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_MODEL: 'shaheen-local/auto' }), /explicit/);
  assert.throws(() => omniAugmentConfig({ ...env, SHAHEEN_OMNIROUTE_API_KEY: '' }), /not ready/);
});

test('only clean lesson/lab training examples are eligible; memory, relations, duplicates and price intent are excluded', () => {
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

test('only the approved question is sent locally; model answers are ignored and candidates keep reviewed answers unchanged', async () => {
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
  assert.equal(calledUrl, 'http://127.0.0.1:20128/v1/chat/completions');
  assert.equal(authorization, 'Bearer ephemeral-test-key-do-not-log');
  assert.match(requestBody, /اشرحلي تخزين العطر بعيدًا عن الحرارة/);
  assert.doesNotMatch(requestBody, /احفظ العطر بعيدًا عن الحرارة/);
  assert.equal(result.considered, 1);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].question, 'إزاي أحافظ على العطر من الحرارة؟');
  assert.equal(result.candidates[0].approvedAnswer, source.messages[2].content);
  assert.equal(result.candidates[0].status, 'needs_owner_review');
});

test('owner-review candidates are still excluded from training until copied into the approved file', async () => {
  const source = example({ id: 'lesson-abcdef1234567890', question: 'اشرحلي تخزين العطر بعيدًا عن الحرارة' });
  const request = (async () => new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify({ questions: ['إزاي أحافظ على العطر من الحرارة؟'] }) } }],
  }), { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch;
  const result = await generateOmniCandidates([source], fakeConfig(), request);
  const packet = prepareOmniReviewFile({ version: 1, entries: [] }, result.candidates);
  assert.equal(packet.added, 1);
  assert.equal(packet.file.entries[0].answer, source.messages[2].content);
  assert.equal(packet.file.entries[0].question, result.candidates[0].question);
  assert.equal(fromApprovedOmni({ version: 1, entries: [] }).length, 0, 'a generated suggestion is not auto-loaded');
  assert.equal(fromApprovedOmni(packet.file).length, 1, "the owner's later-approved file can be used by the dataset builder");
  const datasetBuilder = readFileSync('scripts/shaheen-brain/dataset.mts', 'utf8');
  assert.match(datasetBuilder, /fromApprovedOmni\(json\('src\/data\/live\/shaheen-brain-omni-approved\.json'\)\)/);
  assert.equal(fromApprovedOmni({ version: 1, entries: [{ ...packet.file.entries[0], question: 'بكام العطر؟' }] }).length, 0, 'price questions are blocked even after review');
  assert.equal(prepareOmniReviewFile(packet.file, result.candidates).added, 0, 're-running does not duplicate a suggestion');
});

test('upstream errors do not leak local provider response bodies or ephemeral credentials', async () => {
  const request = (async () => new Response('private-provider-error ephemeral-test-key-do-not-log', { status: 429 })) as typeof fetch;
  await assert.rejects(
    generateOmniCandidates([example({ id: 'lesson-1', question: 'اشرحلي تخزين العطر بعيدًا عن الحرارة' })], fakeConfig(), request),
    (error: unknown) => {
      assert.match(String(error), /HTTP 429/);
      assert.doesNotMatch(String(error), /private-provider-error|ephemeral-test-key-do-not-log/);
      return true;
    },
  );
});

test('manual local-only workflow opens a review issue but makes no robot commit or scheduled call', () => {
  const script = readFileSync('scripts/shaheen-brain/augment.mts', 'utf8');
  assert.match(script, /fromLessons\(json\('src\/data\/live\/sham-training\.json'\)\)/);
  assert.match(script, /fromLab\(json\('src\/data\/live\/shaheen-lab\.json'\)\)/);
  assert.match(script, /generateOmniCandidates\(dataset\.train/);
  assert.doesNotMatch(script, /fromMemory|dataset\.eval/);
  const flow = readFileSync('.github/workflows/shaheen-brain.yml', 'utf8');
  assert.match(flow, /options: \[exam, dataset, augment\]/);
  assert.match(flow, /inputs\.task == 'augment'/);
  assert.match(flow, /docker build --tag shaheen-llama-runtime:b11790/);
  assert.match(flow, /docker network create --driver bridge --internal shaheen-augmentation/);
  const llamaRuntime = readFileSync('scripts/shaheen-school/llama-runtime.Dockerfile', 'utf8');
  assert.match(llamaRuntime, /libgomp1 curl ffmpeg/);
  assert.match(flow, /OMNIROUTE_SELF_HOSTED_PROVIDERS=/);
  assert.match(flow, /ghcr\.io\/cheaper-inference\/omniroute:3\.8\.54@sha256:2c4c755a54f8ce5341bc1856580b71f47a0f16a9afab4a55f84d540810631f68/);
  assert.match(flow, /gh issue create/);
  const teacher = readFileSync('scripts/shaheen-school/teacher.sh', 'utf8');
  assert.match(teacher, /if \[ -n "\$\{TEACHER_DOCKER_NETWORK:-\}" \]; then[\s\S]*?exit 1/);
  assert.doesNotMatch(flow, /SHAHEEN_OMNIROUTE_API_KEY:\s*\$\{\{\s*secrets\./);
  assert.doesNotMatch(flow, /gh pr create|git push|git commit|pull-requests: write/);
  assert.doesNotMatch(flow, /^\s+schedule:/m);
});
