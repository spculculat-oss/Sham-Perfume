import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildEvolutionReport } from '../server/core/evolution';
import { buildSelfStudy, chatReport, knowledgeMap } from '../server/core/selfStudy';
import type { Conversation, KnowledgeGap } from '../server/core/types';

const now = Date.parse('2026-12-18T12:00:00Z');
const gap = (id: string, source: KnowledgeGap['source'], status: KnowledgeGap['status'] = 'open'): KnowledgeGap => ({
  id, key: id, question: 'ما أفضل تركيز للعطر؟', source, count: 3, status,
  firstAt: new Date(now - 1000).toISOString(), lastAt: new Date(now - 1000).toISOString(),
});
const conversation: Conversation = {
  id: 'c1', visitorId: 'visitor-123456', language: 'ar', status: 'closed', messages: [
    { id: 'u1', role: 'user', text: 'ما أفضل تركيز للعطر؟', at: new Date(now - 2000).toISOString() },
    { id: 'a1', role: 'assistant', text: 'لا أعرف', at: new Date(now - 1000).toISOString(), feedback: { rating: 'down', reason: 'إجابة غير مفيدة', at: new Date(now).toISOString() } },
  ], memory: {}, startedAt: new Date(now - 3000).toISOString(), updatedAt: new Date(now).toISOString(),
};

test('Evolution prioritizes real knowledge gaps and negative feedback without modifying knowledge', () => {
  const gaps = [gap('g1', 'negative_feedback')];
  const study = buildSelfStudy(gaps, { now });
  const chat = chatReport([conversation], gaps, { now });
  const shelves = knowledgeMap([], study.fields);
  const report = buildEvolutionReport({ study, chat, shelves, now });
  assert.equal(report.mode, 'observe_and_recommend');
  assert.equal(report.health, 'needs_attention');
  assert.ok(report.actions.some((a) => a.id === 'close-knowledge-gaps'));
  assert.ok(report.actions.some((a) => a.id === 'review-negative-feedback'));
  assert.ok(report.actions.every((a) => a.requiresOwnerApproval));
  assert.equal(report.safety.automaticKnowledgeWrites, false);
  assert.equal(report.safety.automaticCodeChanges, false);
  assert.equal(report.safety.automaticPublishing, false);
});

test('Evolution gives a safe test task when there is no signal yet', () => {
  const study = buildSelfStudy([], { now });
  const chat = chatReport([], [], { now });
  const report = buildEvolutionReport({ study, chat, shelves: knowledgeMap([]), now });
  assert.equal(report.health, 'no_data');
  assert.equal(report.actions[0]?.id, 'expand-regression-suite');
  assert.equal(report.cycle.find((step) => step.step === 'verify')?.completed, false);
});
