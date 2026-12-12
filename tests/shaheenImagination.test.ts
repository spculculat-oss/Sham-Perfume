import assert from 'node:assert/strict';
import test from 'node:test';
import {
  composeImaginationPrompt, isImaginationProject, loadImaginationProjects, saveImaginationProject,
  IMAGINATION_PROJECT_KEY, MAX_REFERENCE_BYTES, readImageFile,
} from '../src/utils/shaheenImagination';

function storage() {
  const data = new Map<string, string>();
  return {
    getItem(key: string) { return data.get(key) || null; },
    setItem(key: string, value: string) { data.set(key, value); },
  };
}
const project = {
  id: 'project_1', name: 'The Amber City', idea: 'An ancient amber city above the clouds',
  visualBible: 'The heroine has copper hair and wears an emerald coat. Palette: amber and teal.',
  style: 'fantasy' as const, aspect: '16:9' as const, resolution: '2K' as const,
  transparent: false, updatedAt: 100,
};

test('visual brief combines the idea, character bible, style and frame without losing user details', () => {
  const brief = composeImaginationPrompt({
    idea: project.idea, visualBible: project.visualBible, style: project.style, aspect: project.aspect,
  });
  for (const item of [project.idea, project.visualBible, 'ART DIRECTION: fantasy', 'FRAME: 16:9', 'foreground/midground/background']) {
    assert.ok(brief.includes(item), item);
  }
});

test('edit brief preserves the identity and all image regions except the requested change', () => {
  const brief = composeImaginationPrompt({
    idea: 'Change only the heroine\'s coat from emerald to crimson.',
    visualBible: project.visualBible, style: project.style, aspect: project.aspect, operation: 'edit',
  });
  assert.match(brief, /EDIT MODE/);
  assert.match(brief, /Preserve all unrelated objects, identity, face, pose, clothing, camera, layout/);
});

test('visual projects validate and persist only the text-based visual bible, not generated images', () => {
  assert.equal(isImaginationProject(project), true);
  assert.equal(isImaginationProject({ ...project, image: 'data:image/png;base64,aGVsbG8=' }), true);
  const store = storage();
  const first = saveImaginationProject(project, store);
  assert.equal(first.length, 1);
  assert.equal(loadImaginationProjects(store)[0].name, 'The Amber City');
  const raw = store.getItem(IMAGINATION_PROJECT_KEY) || '';
  assert.equal(raw.includes('data:image/'), false);
  assert.equal(saveImaginationProject({ ...project, id: 'bad', resolution: '8K' as never }, store).length, 0);
});

test('reference image uploads are bounded to a safe request size and reject unsupported media', async () => {
  assert.equal(MAX_REFERENCE_BYTES, 900_000);
  const fake = (type: string, size: number) => ({ type, size } as File);
  await assert.rejects(readImageFile(fake('image/svg+xml', 100)));
  await assert.rejects(readImageFile(fake('image/png', MAX_REFERENCE_BYTES + 1)));
});
