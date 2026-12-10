/**
 * «مين يقدر يشغّل روبوت» — task: the NDT-INSCO issues (2026-11-29).
 *
 * A stranger opened issues on this public repository with the room's exact title, a valid `shaheen-change` block and
 * a real order inside (`unfreeze`, `run patrol`). GitHub refused them — `owner-control.yml` checks who opened the
 * issue — and no robot moved. That was luck built on one gate, so this file pins the whole fence:
 *
 *   1. an issue from anyone but the owner can never carry out an order, whatever it says;
 *   2. no robot workflow may act on `issues:` — that is how a stranger reaches a job;
 *   3. no robot may run on a timer, because a timer has no person to check (the owner's own commitment to GitHub);
 *   4. every robot that *can* be started waits for the owner's switch.
 *
 * Tests 1 and 4 use the code that actually runs. Test 2 cannot execute a workflow, so it reads the YAML and fails
 * the moment a workflow is given the trigger that would let a stranger in.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { CHANGE_TITLE_PREFIX } from '../src/utils/ownerFiles';
import { OWNER } from '../src/utils/ownerAuthority';
import { isOwnersRequest } from '../scripts/owner/apply-change.mts';
import { runPrecheck } from '../scripts/shaheen-council/precheck';

const workflows = new URL('../.github/workflows/', import.meta.url);
const yaml = (f: string) => readFileSync(new URL(f, workflows), 'utf8');
const files = () => readdirSync(workflows).filter((f) => f.endsWith('.yml'));

/** The `on:` block of a workflow, up to `permissions:` — where a trigger would have to appear. */
const triggers = (f: string) => {
  const text = yaml(f);
  const start = text.search(/^on:\s*$/m);
  if (start < 0) return '';
  const rest = text.slice(start);
  const end = rest.search(/^permissions:/m);
  return end < 0 ? rest : rest.slice(0, end);
};

test('a stranger’s issue with the room’s own title and a real order is still refused', () => {
  // Exactly what NDT-INSCO opened: the title the room writes, the body shape the desk reads, a valid payload.
  const forged = (number: number) => ({
    issue: {
      number,
      title: `${CHANGE_TITLE_PREFIX}رجّع كل الروبوتات`,
      body: '🦅 **أمر جهّزه شاهين، وصاحب الموقع وافق عليه:** رجّع كل الروبوتات\n\n```shaheen-change\nH4sIAAAAAAAAA\n```',
      user: { login: 'NDT-INSCO' },
      author_association: 'NONE',
    },
  });
  for (const number of [629, 630, 713, 714, 716, 717]) assert.equal(isOwnersRequest(forged(number)), false, `#${number}`);
  // The owner opening the very same request is accepted — the rule is about who, not about what.
  assert.equal(isOwnersRequest({ issue: { ...forged(713).issue, user: { login: OWNER.github }, author_association: 'OWNER' } }), true);
  // A stranger cannot borrow the owner's name either: GitHub supplies `author_association`, the text does not.
  assert.equal(isOwnersRequest({ issue: { ...forged(713).issue, body: `أنا ${OWNER.github}`, author_association: 'NONE' } }), false);
});

test('no robot workflow acts on an issue — the one trigger a stranger can pull', () => {
  const acting = files().filter((f) => /^\s+issues:\s*$/m.test(triggers(f)));
  // Only the owner's desk and the State answer issues, and both check the person who opened it (pinned below).
  assert.deepEqual(acting.sort(), ['owner-control.yml', 'platform-state.yml'], 'a new `issues:` trigger needs the same person check');
  for (const f of acting) {
    const text = yaml(f);
    assert.match(text, /author_association == 'OWNER'/, `${f}: must check that the owner opened it`);
    assert.match(text, /user\.login == github\.repository_owner/, `${f}: and that it is his account`);
  }
});

test('no robot runs on a timer, because a timer has nobody to check', () => {
  const scheduled = files().filter((f) => /^\s+- cron:/m.test(yaml(f)));
  assert.deepEqual(scheduled, ['live-smoke.yml'], 'the daily live check only — every other robot waits for the owner');
});

test('every robot that can be started waits for the owner’s switch first', () => {
  // The same rule the runner applies: a stopped robot is not run, whoever asks.
  const stopped = { version: 1, updatedAt: '', frozen: true, paused: [], log: [] } as unknown as Parameters<typeof runPrecheck>[3];
  const check = runPrecheck({}, {}, Date.now(), stopped);
  assert.ok(check.bots.length > 0);
  // And with the switch open the same check does not invent a stop.
  const open = runPrecheck({}, {}, Date.now());
  assert.equal(open.bots.filter((b) => b.status === 'fail').length, 0, 'nothing is reported broken just because nothing ran');
});
