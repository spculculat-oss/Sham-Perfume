import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldUseAutonomousAgent } from '../src/utils/agentIntent';

test('simple conversational turns stay on the fast chat path', () => {
  for (const message of ['السلام عليكم', 'شكراً يا شاهين', 'اشرح لي معنى الهرم العطري', 'ما هو المسك؟']) {
    assert.equal(shouldUseAutonomousAgent(message), false, message);
  }
});

test('live facts, explicit web research and multi-step analysis use the autonomous agent', () => {
  for (const message of [
    'ابحث على الإنترنت عن أحدث أخبار العطور اليوم',
    'سعر الذهب النهارده كام؟',
    'قارن بين ثلاثة موردين واكتب تقريراً بالمصادر',
    'راجع الموضوع وتحقق من المصادر',
    'Research the latest fragrance regulations and compare official sources',
    'Search online for current versions and cite your references',
  ]) {
    assert.equal(shouldUseAutonomousAgent(message), true, message);
  }
});
