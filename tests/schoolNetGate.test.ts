import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GATHER_QUESTIONS, gatherViaGate, type SchoolGate } from '../scripts/shaheen-school/gather';
import { isSchoolFile, emptySchool } from '../scripts/shaheen-school/school';
import { isGateClient, type GateAnswer } from '../src/utils/netGate';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test("Shaheen's school gathers information through the site's Internet gateway, never directly", () => {
  const run = read('scripts/shaheen-school/run.mts');
  assert.match(run, /import \{ netGate \} from '\.\.\/net-gate\.mts'/, 'uses the gateway client');
  assert.match(run, /netGate\('school', \{ env \}\)/, 'asks as the school robot');
  assert.match(run, /gatherViaGate\(/);
  assert.match(run, /school\.gateGathering = \{ \.\.\.gathering, live: Boolean\(env\.SHAM_ADMIN_TOKEN\?\.trim\(\)\) \}/, 'reports live connection to the site gate');
  assert.doesNotMatch(run, /webResearch|research\(/, 'no direct web research outside the gate');
  assert.match(run, /مرشّحات غير مراجَعة للعرض فقط/, 'unreviewed findings never become lessons or memory');
  assert.ok(isGateClient('school'), 'the school is a registered gateway client');
  assert.match(read('scripts/shaheen-school/school.ts'), /gateGathering\?: import\('\.\/gather'\)\.GateGathering/);
  assert.equal(isSchoolFile({ ...emptySchool(), gateGathering: { at: 'now', via: 'net_gate', live: true, items: [], errors: 0 } }), true);
});

test('gatherViaGate records sources and briefs as unreviewed candidates and survives gate refusals', async () => {
  const answers: GateAnswer[] = [
    { kind: 'ask', answer: 'ملخص موثق', sources: Array.from({ length: 9 }, (_, i) => ({ title: `مصدر ${i}`, url: `https://example.com/${i}`, snippet: '' })), via: 'web', cached: false, at: 'now' },
    { kind: 'ask', sources: [], via: 'encyclopedia', cached: true, at: 'now' },
  ];
  let n = 0;
  const gate: SchoolGate = { ask: async () => {
    if (n === 2) throw new Error('خلصت الحصة');
    return answers[n++]!;
  } };
  const notes: string[] = [];
  const gathering = await gatherViaGate(gate, [...GATHER_QUESTIONS.slice(0, 2), ['سؤال تالت', 'ar']], { now: '2026-12-27T00:00:00Z', onNote: (line) => notes.push(line) });
  assert.equal(gathering.via, 'net_gate');
  assert.equal(gathering.at, '2026-12-27T00:00:00Z');
  assert.equal(gathering.items.length, 2);
  assert.equal(gathering.errors, 1);
  assert.equal(gathering.items[0]!.sources.length, 6, 'sources capped');
  assert.match(gathering.items[0]!.brief, /ملخص موثق/);
  assert.equal(gathering.items[0]!.q, GATHER_QUESTIONS[0]![0]);
  assert.equal(gathering.items[0]!.lang, 'ar');
  assert.equal(gathering.items[1]!.cached, true);
  assert.equal(notes.length, 3);
  assert.match(notes[2]!, /فشل/);
});
