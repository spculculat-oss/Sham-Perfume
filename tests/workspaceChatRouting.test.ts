import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { workspaceChatRoute } from '../src/workspace/chatRouting';

test('the workspace web toggle keeps ordinary and single live lookups on the streaming search route', () => {
  assert.deepEqual(workspaceChatRoute('What is the latest fragrance regulation?', { webEnabled: true }), {
    useWeb: true,
    useAgent: false,
  });
  assert.deepEqual(workspaceChatRoute('What is the latest fragrance regulation?'), {
    useWeb: true,
    useAgent: true,
  }, 'without the toggle, existing explicit autonomous research intent is preserved');
  assert.deepEqual(workspaceChatRoute('اخبار حرب روسيا واوكرانيا اية'), {
    useWeb: true,
    useAgent: false,
  }, 'recognized live questions already have a direct streaming-search route');
});

test('the composer toggle is wired to the shared-search stream, not the autonomous agent request', () => {
  const source = readFileSync(new URL('../src/workspace/ChatPanel.tsx', import.meta.url), 'utf8');
  assert.match(source, /workspaceChatRoute\(text, \{ webEnabled: web, forceWeb: opts\?\.forceWeb \}\)/);
  assert.match(source, /if \(route\.useAgent\)/);
  assert.match(source, /askStream\(\{ messages, language: replyLanguage, context: files, \.\.\.\(useWeb \? \{ search: true \} : \{\}\)/);
});
