import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLiveSystemInstruction } from '../server/liveVoice';

test('live voice keeps the perfumer persona as the backwards-compatible default', () => {
  const instruction = buildLiveSystemInstruction('ar');
  assert.match(instruction, /شيخ العطارين/);
  assert.match(instruction, /تركيب العطور/);
});

test('workspace live voice uses a general Shaheen assistant persona in Arabic', () => {
  const instruction = buildLiveSystemInstruction('ar', 'workspace');
  assert.match(instruction, /مساعد ذكي عام/);
  assert.match(instruction, /مختلف المجالات/);
  assert.doesNotMatch(instruction, /شيخ العطارين/);
});

test('workspace live voice uses a general assistant persona in other languages', () => {
  const instruction = buildLiveSystemInstruction('en', 'workspace');
  assert.match(instruction, /general-purpose conversational assistant/);
  assert.match(instruction, /across topics, not only perfumery/);
});
