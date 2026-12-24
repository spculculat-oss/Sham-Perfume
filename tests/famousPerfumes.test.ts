/**
 * The owner's report of 2026-12-23: «ايه أشهر عطر اتصنع على مر العصور» was «corrected» to «اصنع» and answered with the
 * story of a Mamluk sultan. Shaheen (chat, browser and workspace) answers it, and questions like it, on his own.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { RAW_MATERIALS_DATABASE } from '../src/data/rawMaterials';
import { agentLexicon, runAgent, scienceDesk } from '../src/utils/shaheenAgent';
import { emptyMemory, meaningWords } from '../src/utils/shaheenMemory';
import { understandQuestion } from '../src/utils/shaheenSpelling';
import { askWorkspace } from '../server/workspace';

const lessons = JSON.parse(readFileSync('src/data/live/sham-training.json', 'utf8')).docs;
const sources = { lessons, materials: RAW_MATERIALS_DATABASE, memory: emptyMemory() };
const lexicon = agentLexicon(sources);
const FAMOUS = ['ايه أشهر عطر اتصنع على مر العصور', 'ايه أشهر عطر في العالم', 'ايه احسن عطر في التاريخ', 'اشهر عطور في التاريخ', 'ما هو أشهر عطر على مر الزمان'];
const FIRST = ['مين اخترع العطر', 'ايه اول عطر في التاريخ', 'ايه أقدم عطر في الدنيا', 'ايه تاريخ العطور'];

test('the most famous perfume and who made the first one: answered from the reviewed lessons', async () => {
  for (const [questions, says] of [[FAMOUS, /شانيل نمبر 5.*إرنست بو/s], [FIRST, /تابوتي/]] as const) {
    for (const q of questions) {
      const r = await runAgent(q, 'ar', { sources, lexicon });
      assert.match(r.answer || '', says, q);
      assert.equal(r.understanding.note, '', `${q}: read as typed`);
      assert.match(scienceDesk(q, 'ar')?.answer || '', says, `${q} (fast desk)`);
    }
  }
});

test('words typed right stay as typed, and «على» is never a topic', () => {
  for (const w of ['اتصنع', 'اتعمل', 'اتعملت', 'أغلى', 'أقدم']) assert.equal(understandQuestion(`ايه ${w} عطر`, lexicon).changed, false, w);
  assert.deepEqual(meaningWords('على الى'), []);
});

test('a perfume question is never answered by a cosmetics lesson that only shares a ranking word', async () => {
  for (const q of ['ايه أغلى عطر في العالم', 'ازاي اثبت العطر على الجلد']) {
    const r = await runAgent(q, 'ar', { sources, lexicon });
    assert.doesNotMatch(r.answer || '', /الغاسول المغربي|الطبقة القرنية/, q);
  }
  for (const q of ['مين اخترع الكهربا؟', 'مين اخترع اول زجاجة رش في التاريخ', 'ايه أشهر أكلة في العالم']) {
    assert.doesNotMatch((await runAgent(q, 'ar', { sources, lexicon })).answer || '', /تابوتي|شانيل/, q);
    assert.equal(scienceDesk(q, 'ar'), undefined, q);
  }
  assert.match((await runAgent('ازاي اثبت العطر على الجلد', 'ar', { sources, lexicon })).answer || '', /الثبات/);
  assert.match((await runAgent('ايه أشهر وصفات التجميل حول العالم', 'ar', { sources, lexicon })).answer || '', /الغاسول المغربي/);
});

test('Shaheen’s workspace answers it too: with no platform, and when every platform fails', async () => {
  const body = { messages: [{ role: 'user', text: FAMOUS[0] }], language: 'ar' } as never;
  const closed = (async () => { throw new Error('no network'); }) as unknown as typeof fetch;
  const refused = (async () => new Response('{"error":{"message":"bad key"}}', { status: 401 })) as unknown as typeof fetch;
  assert.match((await askWorkspace(body, { env: {}, fetch: closed })).reply, /شانيل نمبر 5/);
  assert.match((await askWorkspace(body, { env: { GEMINI_API_KEY: 'x' }, fetch: refused, retryDelayMs: 0 })).reply, /شانيل نمبر 5/);
});
