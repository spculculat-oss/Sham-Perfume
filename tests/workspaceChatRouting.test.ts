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
    useAgent: false,
  }, 'a single latest-fact lookup stays on the streaming web-search route');
  assert.deepEqual(workspaceChatRoute('اخبار حرب روسيا واوكرانيا اية'), {
    useWeb: true,
    useAgent: false,
  }, 'recognized live questions already have a direct streaming-search route');
});

test('local analysis of supplied content stays on the ordinary chat path', () => {
  assert.deepEqual(workspaceChatRoute('Analyze this paragraph for tone.'), {
    useWeb: false,
    useAgent: false,
  });
  assert.deepEqual(workspaceChatRoute('حلل النص ده أسلوبيًا'), {
    useWeb: false,
    useAgent: false,
  });
});

test('explicit topic analysis uses the bounded research agent unless the visitor selected direct web search', () => {
  assert.deepEqual(workspaceChatRoute('Analyze the history of perfume extraction and compare the methods'), {
    useWeb: true,
    useAgent: true,
  });
  assert.deepEqual(workspaceChatRoute('Analyze the history of perfume extraction and compare the methods', { webEnabled: true }), {
    useWeb: true,
    useAgent: false,
  }, 'the explicit web toggle keeps the faster streaming search path');
});

test('contextual live-news analysis follow-ups stay on the workspace gateway route', () => {
  const history = [
    { role: 'user' as const, text: 'ايه آخر اخبار حرب روسيا واوكرانيا النهارده؟' },
    { role: 'assistant' as const, text: 'ظهرت نتائج من بوابة البحث.' },
  ];
  for (const followUp of ['حلللي الخبر ده', 'اديني تحليلك للايجار']) {
    assert.deepEqual(workspaceChatRoute(followUp, { history }), {
      useWeb: true,
      useAgent: false,
    }, `${followUp} must use the context-aware workspace search path, not the autonomous model route`);
  }
  assert.deepEqual(workspaceChatRoute('عايز عطر للشتا', { history }), {
    useWeb: false,
    useAgent: false,
  }, 'a new unrelated topic must not inherit the old news search');
});

test('the composer toggle is wired to the shared-search stream, not the autonomous agent request', () => {
  const source = readFileSync(new URL('../src/workspace/ChatPanel.tsx', import.meta.url), 'utf8');
  assert.match(source, /workspaceChatRoute\(text, \{ webEnabled: web, forceWeb: opts\?\.forceWeb, history \}\)/);
  assert.match(source, /if \(route\.useAgent\)/);
  assert.match(source, /askStream\(\{ messages, language: replyLanguage, context: files, \.\.\.\(useWeb \? \{ search: true \} : \{\}\)/);
});
