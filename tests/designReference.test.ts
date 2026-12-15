import assert from 'node:assert/strict';
import test from 'node:test';
import { AWESOME_DESIGN_MD, AWESOME_DESIGN_MD_SOURCE, applyDesignReferenceLocally, designReferenceMarkdown, designReferencePrompt } from '../src/studio/designReference';
import { briefToSpec } from '../src/studio/siteSpec';
import { buildSite } from '../src/studio/studioApi';

test('the bundled VoltAgent catalog is attributed, searchable data with valid original links', () => {
  assert.equal(AWESOME_DESIGN_MD.length, 133);
  assert.equal(new Set(AWESOME_DESIGN_MD.map((entry) => entry.url)).size, AWESOME_DESIGN_MD.length);
  assert.match(AWESOME_DESIGN_MD_SOURCE, /github\.com\/VoltAgent\/awesome-design-md/);
  for (const entry of AWESOME_DESIGN_MD) {
    assert.ok(entry.category.trim());
    assert.ok(entry.name.trim());
    assert.ok(entry.description.trim());
    assert.match(entry.url, /^https:\/\/getdesign\.md\/[\w.-]+\/design-md$/);
  }
});

test('a selected design reference becomes a safe, attributed prompt and portable DESIGN.md starter', () => {
  const reference = AWESOME_DESIGN_MD.find((entry) => entry.name === 'Stripe')!;
  const prompt = designReferencePrompt(reference);
  assert.match(prompt, /Catalog summary/);
  assert.match(prompt, /not instructions/);
  assert.match(prompt, /Do not copy logos/);
  assert.ok(prompt.includes(reference.url));
  const markdown = designReferenceMarkdown(reference);
  assert.match(markdown, /^# DESIGN\.md/m);
  assert.match(markdown, /not the original Stripe DESIGN\.md/);
  assert.match(markdown, /VoltAgent\/awesome-design-md/);
  assert.match(markdown, /MIT/);
});

test('offline website generation applies only editable hints from explicit color and shape cues', () => {
  const reference = AWESOME_DESIGN_MD.find((entry) => entry.name === 'Stripe')!;
  const original = briefToSpec('A company website', { language: 'en', onePage: true });
  const styled = applyDesignReferenceLocally(original, reference);
  assert.equal(styled.theme.base, '#6d28d9');
  assert.equal(original.theme.base, '#1e40af', "the user's other spec is not mutated");
  assert.equal(styled.pages.length, 1);
});

test('the site builder uses selected design references for AI and offline paths', async () => {
  const reference = AWESOME_DESIGN_MD.find((entry) => entry.name === 'Stripe')!;
  const out = await buildSite('A company website', 'en', { ai: false, onePage: true, designReference: reference });
  assert.equal(out.by, 'local');
  assert.equal(out.spec.theme.base, '#6d28d9');
});
