import test from 'node:test';
import assert from 'node:assert/strict';
import { GITHUB_TOOL_PROJECTS, githubToolProjectMarkdown } from '../src/data/githubToolProjects';

test('the GitHub tools research covers every supplied repository and fixes the verified last30days slug', () => {
  const names = GITHUB_TOOL_PROJECTS.map((project) => project.name);
  assert.equal(GITHUB_TOOL_PROJECTS.length, 10);
  assert.equal(new Set(names).size, 10);
  for (const repo of [
    'VoltAgent/awesome-design-md', 'kajisho5/ffmpeg-skill', 'arjun988/blender-skills',
    'mvanhorn/last30days-skill', 'obra/superpowers', 'backnotprop/Plannotator',
    'mksglu/context-mode', 'HKUDS/CLI-Anything', 'stablyai/orca', 'pingdotgg/t3code',
  ]) assert.ok(GITHUB_TOOL_PROJECTS.some((project) => project.repo.toLowerCase() === repo.toLowerCase()), repo);
});

test('only the existing design catalog is labeled integrated; other projects are not represented as installed', () => {
  assert.deepEqual(GITHUB_TOOL_PROJECTS.filter((project) => project.status === 'integrated').map((project) => project.repo), ['VoltAgent/awesome-design-md']);
  assert.equal(GITHUB_TOOL_PROJECTS.filter((project) => project.status === 'external').length, 9);
  for (const project of GITHUB_TOOL_PROJECTS.filter((item) => item.status === 'external')) {
    assert.ok(project.integration.en.toLowerCase().includes('not integrated'), project.name);
  }
});

test('research attachments credit the original repository and do not claim that a tool is running', () => {
  const tool = GITHUB_TOOL_PROJECTS.find((project) => project.id === 'ffmpeg-skill')!;
  const note = githubToolProjectMarkdown(tool);
  assert.match(note, /https:\/\/github\.com\/kajisho5\/ffmpeg-skill/);
  assert.match(note, /npx ffmpeg-skill setup/);
  assert.match(note, /not executable access/i);
});

test('projects without a verified universal CLI install command say so instead of inventing one', () => {
  for (const id of ['awesome-design-md', 'orca']) {
    const project = GITHUB_TOOL_PROJECTS.find((item) => item.id === id)!;
    assert.equal(project.install, '');
    assert.match(githubToolProjectMarkdown(project), /No universal install command/);
  }
});
