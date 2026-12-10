import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const game = readFileSync(new URL('../src/components/PerfumerAtelierGame.tsx', import.meta.url), 'utf8');

test('blending-game points are clearly training-only, not an IFRA safety assessment', () => {
  assert.match(game, /challengePoints/);
  assert.match(game, /challengeCeiling/);
  assert.match(game, /نقاط التحدي التدريبية/);
  assert.match(game, /ليست تقييماً لسلامة الخامات أو حدود استخدام IFRA المعتمدة/);
  assert.equal((game.match(/IFRA/gi) || []).length, 1, 'IFRA may appear only in the explicit disclaimer');
  assert.doesNotMatch(game, /مطابق لمعايير IFRA|IFRA Compliant|IFRA Safety Load|مؤشر أمان IFRA/i);
});
