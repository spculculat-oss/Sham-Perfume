/**
 * «مدرسة شام للعطور» — حراسة المنهج.
 *
 * الاختبارات دي بتحمي أربع حاجات:
 *  1. المنهج كامل ومترابط: كل وحدة فيها دروس، وكل درس فيه شرح وسؤال فحص، والإجابات صح.
 *  2. كل تدريب بيفتح أداة موجودة فعلاً في `src/App.tsx` (مش تبويب متخيّل).
 *  3. المراجع الداخلية متسقة: العائلات والواصفات وحقول البطاقة والمشروع.
 *  4. المنهج أصلي ومستقل: مفيش أسماء مواقع ولا روابط خارجية ولا نقل حرفي من مرجع.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  ACADEMY_DRILL_COUNT,
  ACADEMY_LESSON_COUNT,
  ACADEMY_MINUTES,
  ACADEMY_MODULES,
  ACADEMY_QUIZ_COUNT,
  DILUTION_TABLE,
  DOSSIER_FIELDS,
  EVALUATION_SHEET,
  FINAL_EXAM,
  ODOR_STRENGTH_BANDS,
  PROJECT_STEPS,
  SAMPLE_CARDS,
  SCENT_DESCRIPTORS,
  SCENT_FAMILIES,
  SUPPLIER_QUESTIONS,
  findAcademyLesson,
} from '../src/academy';

test('the curriculum is complete: modules, lessons, drills and self-checks', () => {
  assert.equal(ACADEMY_MODULES.length, 6, 'six modules ship together');
  assert.ok(ACADEMY_LESSON_COUNT >= 30, `${ACADEMY_LESSON_COUNT} lessons`);
  assert.ok(ACADEMY_DRILL_COUNT >= 25, `${ACADEMY_DRILL_COUNT} hands-on drills`);
  assert.ok(ACADEMY_QUIZ_COUNT >= ACADEMY_LESSON_COUNT, 'every lesson carries at least one question');
  assert.ok(ACADEMY_MINUTES >= 400, 'the curriculum is a real course, not a note');

  const moduleIds = new Set<string>();
  const lessonIds = new Set<string>();
  for (const module of ACADEMY_MODULES) {
    assert.ok(!moduleIds.has(module.id), `duplicate module id ${module.id}`);
    moduleIds.add(module.id);
    assert.ok(module.title.length > 8 && module.outcome.length > 20, `${module.id} explains itself`);
    assert.ok(module.lessons.length >= 5, `${module.id} has real lessons`);
    for (const lesson of module.lessons) {
      assert.ok(!lessonIds.has(lesson.id), `duplicate lesson id ${lesson.id}`);
      lessonIds.add(lesson.id);
      assert.ok(lesson.goal.length > 20, `${lesson.id} states a goal`);
      assert.ok(lesson.body.length >= 3, `${lesson.id} explains the idea`);
      assert.ok(lesson.minutes >= 5 && lesson.minutes <= 40, `${lesson.id} has a sane duration`);
      assert.ok(lesson.quiz.length >= 1, `${lesson.id} has a self-check`);
      for (const quiz of lesson.quiz) {
        assert.ok(quiz.options.length >= 2, `${lesson.id}: options`);
        assert.ok(quiz.answer >= 0 && quiz.answer < quiz.options.length, `${lesson.id}: answer index in range`);
        assert.ok(quiz.why.length > 20, `${lesson.id}: the answer is explained`);
      }
      if (lesson.drill) {
        assert.ok(lesson.drill.steps.length >= 3, `${lesson.id}: the drill has steps`);
        assert.ok(lesson.drill.output.length > 10, `${lesson.id}: the drill has an output`);
      }
    }
  }
  assert.equal(findAcademyLesson('les-1-1')?.module.id, 'mod-1');
  assert.equal(findAcademyLesson('missing-lesson'), undefined);
});

test('every drill opens a tab that really exists in the app shell', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const tabs = new Set([...app.matchAll(/activeTab === '([a-zA-Z_]+)'/g)].map((match) => match[1]));
  assert.ok(tabs.has('raw_materials') && tabs.has('concentration'), 'the shell keeps its tool tabs');
  for (const module of ACADEMY_MODULES) {
    for (const lesson of module.lessons) {
      const tab = lesson.drill?.tool?.tab;
      if (!tab) continue;
      assert.ok(tabs.has(tab), `${lesson.id} opens “${tab}”, which is not a route in src/App.tsx`);
      assert.ok((lesson.drill?.tool?.why.length ?? 0) > 15, `${lesson.id}: the tool link says why`);
    }
  }
  const noDrill = ACADEMY_MODULES.flatMap((module) => module.lessons).filter((lesson) => !lesson.drill);
  assert.ok(noDrill.length <= 8, 'most lessons end with hands-on work');
});

test('families, descriptors and the material sheet agree with each other', () => {
  assert.equal(SCENT_FAMILIES.length, 17, 'seventeen scent families');
  const familyIds = new Set(SCENT_FAMILIES.map((family) => family.id));
  assert.equal(familyIds.size, SCENT_FAMILIES.length, 'family ids are unique');
  for (const family of SCENT_FAMILIES) {
    assert.ok(family.descriptors.length >= 3, `${family.id}: descriptors`);
    assert.ok(family.materials.length >= 2, `${family.id}: examples`);
    assert.ok(family.caution.length > 20, `${family.id}: a real caution`);
  }
  assert.ok(SCENT_DESCRIPTORS.length >= 40, 'a usable descriptor dictionary');
  for (const descriptor of SCENT_DESCRIPTORS) {
    assert.ok(familyIds.has(descriptor.familyId), `${descriptor.name}: unknown family ${descriptor.familyId}`);
    assert.ok(descriptor.meaning.length > 8, `${descriptor.name}: a meaning`);
  }
  assert.equal(DOSSIER_FIELDS.length, 14, 'fourteen fields on a material sheet');
  assert.equal(new Set(DOSSIER_FIELDS.map((field) => field.key)).size, DOSSIER_FIELDS.length, 'unique field keys');
  for (const field of DOSSIER_FIELDS) {
    assert.ok(field.why.length > 10 && field.howToRead.length > 10 && field.trap.length > 10, `${field.key}: complete`);
  }
  assert.equal(SAMPLE_CARDS.length, 3, 'three practise sheets');
  for (const card of SAMPLE_CARDS) {
    assert.ok(card.rows.length >= 8, `${card.id}: enough rows to read`);
    assert.ok(card.reading.length > 30 && card.exercise.length > 20, `${card.id}: reading and exercise`);
  }
});

test('the practice material is usable: dilution, strength, evaluation, suppliers, project and exam', () => {
  assert.equal(DILUTION_TABLE.length, 3, '10% → 1% → 0.1%');
  assert.equal(DILUTION_TABLE[0].material + DILUTION_TABLE[0].solvent, 10, 'each step is one part in ten');
  assert.ok(ODOR_STRENGTH_BANDS.length >= 4, 'a usable strength scale');
  assert.equal(EVALUATION_SHEET.length, 12, 'twelve evaluation points');
  assert.ok(SUPPLIER_QUESTIONS.length >= 8, 'supplier questions');
  assert.equal(PROJECT_STEPS.length, 8, 'an eight-step final project');
  assert.ok(new Set(PROJECT_STEPS.map((step) => step.id)).size === PROJECT_STEPS.length, 'unique project steps');
  assert.equal(FINAL_EXAM.length, 10, 'ten revision questions');
  for (const item of FINAL_EXAM) {
    assert.ok(item.answer >= 0 && item.answer < item.options.length, `${item.q}: answer in range`);
    assert.ok(item.why.length > 15, `${item.q}: explained`);
  }
  for (const step of PROJECT_STEPS) {
    if (!step.toolTab) continue;
    assert.ok(step.toolLabel, `${step.id}: a tool needs a label`);
  }
});

test('the curriculum is original: no external site name, link or copied reference wording', async () => {
  const files = ['index.ts', 'reference.ts', 'modulesFoundation.ts', 'modulesMaterials.ts', 'modulesCraft.ts', 'PerfumeAcademy.tsx'];
  const sources = await Promise.all(
    files.map((file) => readFile(new URL(`../src/academy/${file}`, import.meta.url), 'utf8')),
  );
  const all = sources.join('\n');
  for (const banned of ['goodscents', 'fraterworks', 'scentree', 'http://', 'https://', 'www.']) {
    assert.ok(!all.toLowerCase().includes(banned), `the curriculum must not name or link “${banned}”`);
  }
  // المنهج تعليمي، فبيقول بصراحة إن المرجع الرسمي للحدود هو شهادة المورّد.
  assert.match(all, /شهادة المورّد|شهادة تحليل|CoA/);
  assert.match(all, /أمثلة|تقريبي/);
});
