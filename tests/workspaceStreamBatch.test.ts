import assert from 'node:assert/strict';
import test from 'node:test';
import { createStreamBatch } from '../src/workspace/streamBatch';

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

test('workspace stream batching coalesces token bursts and can cancel a stale partial render', async () => {
  let calls = 0;
  const batch = createStreamBatch(() => { calls += 1; }, 20);

  for (let i = 0; i < 20; i += 1) batch.schedule();
  assert.equal(calls, 0, 'stream events should not synchronously trigger repeated renders');
  await pause(35);
  assert.equal(calls, 1, 'one burst becomes one UI update');

  batch.schedule();
  batch.cancel();
  await pause(35);
  assert.equal(calls, 1, 'reset/completion cancels a queued stale update');
});
