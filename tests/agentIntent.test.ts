import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needsImageEdit, needsImageGeneration, shouldUseAutonomousAgent } from '../src/utils/agentIntent';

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

test('image creation is routed to the real image tool, not just a text answer', () => {
  for (const message of [
    'عايزك تعمل صورة إعلانية احترافية لزجاجة عطر',
    'عايز صورة احترافية لبراند عطور',
    'عايزك تصمم صورة دعائية للمنتج',
    'ارسملي بوستر فاخر للعطور',
    'صمم لي شعار شام للعطور',
    'صمم لي صورة إعلانية لزجاجة عطر',
    'Generate me a cinematic perfume product image',
    'Create an illustration of an oud perfume bottle',
  ]) {
    assert.equal(needsImageGeneration(message), true, message);
    assert.equal(shouldUseAutonomousAgent(message), true, message);
  }
});

test('real photographs stay on the verified media-search path and image edits require an attachment reference', () => {
  assert.equal(needsImageGeneration('عايز صورة حقيقية لبرج القاهرة'), false);
  assert.equal(needsImageGeneration('عايز صورة فوتوغرافية أصلية لبرج القاهرة'), false);
  assert.equal(needsImageGeneration('Find a real photograph of the Eiffel Tower'), false);
  assert.equal(needsImageEdit('عدّل الصورة المرفقة وشيل الخلفية'), true);
  assert.equal(needsImageEdit('Edit this uploaded photo and remove the background'), true);
  assert.equal(needsImageEdit('عدّل النص في التقرير'), false);
});
