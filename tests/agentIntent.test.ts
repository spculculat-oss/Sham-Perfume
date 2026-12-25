import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isLocalContentTask, needsImageEdit, needsImageGeneration, needsWebResearch, shouldUseAutonomousAgent } from '../src/utils/agentIntent';
import { needsLiveWeb } from '../src/utils/liveWeb';

test('simple conversational turns stay on the fast chat path', () => {
  for (const message of ['السلام عليكم', 'شكراً يا شاهين', 'اشرح لي معنى الهرم العطري', 'ما هو المسك؟']) {
    assert.equal(shouldUseAutonomousAgent(message), false, message);
  }
});

test('analysis and research intent are detected separately from routine reports', () => {
  for (const message of [
    'عايز تحليل للموضوع ده من مصادر موثوقة',
    'حلل الموضوع وقارن بين الآراء',
    'Analyze this topic and cite your sources',
    'Research the latest fragrance regulations',
  ]) {
    assert.equal(needsWebResearch(message), true, message);
    assert.equal(shouldUseAutonomousAgent(message), true, message);
  }
  assert.equal(needsWebResearch('احسب ثم جهز تقريراً بالكميات'), false,
    'a calculation report is an agent task, but does not inherently require internet research');
  assert.equal(shouldUseAutonomousAgent('احسب ثم جهز تقريراً بالكميات'), true);
  assert.equal(needsWebResearch('هل النسبة دي آمنة؟\n\n[صورة أرفقها الزائر — النص المكتوب في الصورة تحلله وتجاوب منه.]'), false,
    'system-added OCR instructions must not create a false research intent');
});

test('local analysis of supplied content does not become mandatory web research', () => {
  for (const message of [
    'Analyze this paragraph for tone.',
    'Review this paragraph for tone: “The sources of the aroma are flowers.”',
    'حلل النص ده أسلوبيًا',
    'Review the attached document for clarity',
    'لخص الملف المرفق في نقاط',
  ]) {
    assert.equal(isLocalContentTask(message), true, message);
    assert.equal(needsWebResearch(message), false, message);
    assert.equal(shouldUseAutonomousAgent(message), false, message);
  }
  for (const message of [
    'Analyze this paragraph and cite sources',
    'Compare current perfume regulations using official references',
  ]) {
    assert.equal(isLocalContentTask(message), false, message);
    assert.equal(needsWebResearch(message), true, message);
    assert.equal(shouldUseAutonomousAgent(message), true, message);
  }
});

test('simple current-fact questions use the chat live-search route, while explicit research uses the agent', () => {
  for (const message of [
    'اخبار حرب روسيا واوكرانيا اية',
    'ما آخر تطورات الحرب بين روسيا وأوكرانيا؟',
    'سعر الذهب النهارده كام؟',
  ]) {
    assert.equal(needsLiveWeb(message), true, message);
    assert.equal(shouldUseAutonomousAgent(message), false, message);
  }

  assert.equal(shouldUseAutonomousAgent('What are the latest fragrance regulations?'), true,
    'a generic live fact not covered by the chat news detector keeps its live-search route');

  for (const message of [
    'ابحث على الإنترنت عن أحدث أخبار العطور اليوم',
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
