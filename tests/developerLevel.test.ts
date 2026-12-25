import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DeveloperLevel } from '../src/components/DeveloperLevel';
import {
  DEVELOPER_LEARNING_PATHS,
  DEVELOPER_REPOSITORIES,
  DEVELOPER_RESOURCE_GROUPS,
  developerRepositoryUrl,
} from '../src/data/developerRepositories';

const knownIds = new Set(DEVELOPER_REPOSITORIES.map((repository) => repository.id));

test('the developer resource hub preserves all 40 requested repositories in their three source groups', () => {
  assert.equal(DEVELOPER_REPOSITORIES.length, 40);
  assert.equal(new Set(DEVELOPER_REPOSITORIES.map((repository) => repository.id)).size, 40);
  assert.equal(new Set(DEVELOPER_REPOSITORIES.map((repository) => repository.number)).size, 40);
  assert.deepEqual(DEVELOPER_RESOURCE_GROUPS.map((group) => group.id), ['learning', 'ai', 'advanced']);
  assert.deepEqual(DEVELOPER_RESOURCE_GROUPS.map((group) => DEVELOPER_REPOSITORIES.filter((repository) => repository.group === group.id).length), [15, 15, 10]);

  for (const [index, repository] of DEVELOPER_REPOSITORIES.entries()) {
    assert.equal(repository.number, index + 1, `source-list order for ${repository.id}`);
    assert.match(developerRepositoryUrl(repository), /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/);
    assert.ok(repository.descriptionAr.trim() && repository.descriptionEn.trim(), `${repository.id} needs Arabic and English copy`);
    assert.ok(repository.tags.length > 0, `${repository.id} needs searchable tags`);
  }
});

test('all suggested learning paths resolve to real catalog entries and safety-sensitive tools carry notes', () => {
  assert.equal(DEVELOPER_LEARNING_PATHS.length, 4);
  for (const path of DEVELOPER_LEARNING_PATHS) {
    assert.ok(path.resourceIds.length >= 5, `${path.id} is too thin to be a useful path`);
    for (const id of path.resourceIds) assert.ok(knownIds.has(id), `${path.id} references missing repository ${id}`);
  }
  const autogen = DEVELOPER_REPOSITORIES.find((repository) => repository.id === 'autogen');
  assert.equal(autogen?.archived, true);
  assert.match(autogen?.cautionEn || '', /archived/i);
  assert.ok(DEVELOPER_REPOSITORIES.find((repository) => repository.id === 'maigret')?.cautionAr);
  assert.ok(DEVELOPER_REPOSITORIES.find((repository) => repository.id === 'tradingagents')?.cautionEn);
  assert.ok(DEVELOPER_REPOSITORIES.find((repository) => repository.id === 'openclaw')?.cautionEn);
});

test('the interactive developer page server-renders searchable cards in Arabic and English', () => {
  for (const currentLang of ['ar', 'en'] as const) {
    const html = renderToStaticMarkup(React.createElement(DeveloperLevel, { currentLang, onNavigate: () => undefined }));
    assert.match(html, /data-testid="developer-level-page"/);
    assert.match(html, currentLang === 'ar' ? /المستوى الجديد · مكتبة المطور الذكي/ : /NEXT LEVEL · DEVELOPER RESOURCE HUB/);
    assert.equal((html.match(/data-testid="repository-/g) || []).length, 40);
    // Cards open in-site tools instead of navigating out to GitHub.
    const tryToolLabel = currentLang === 'ar' ? 'جرّب الأداة' : 'Try the tool';
    assert.equal(html.split(tryToolLabel).length - 1, 40);
    assert.doesNotMatch(html, /href="https:\/\/github\.com\//);
    assert.match(html, /aria-pressed="false"/);
    assert.match(html, /type="search"/);
  }
});
