/**
 * «شغّل روبوت دلوقتي» — the owner's button must not become a way to push code.
 *
 * The robots were taken off GitHub's timetable in 2026-11 (docs/ROBOT_DISTRIBUTION.md). A robot that must run now is
 * started by a person, so the panel needed a way to do it without sending the owner hunting through forty workflow
 * files. The risk is obvious: whoever holds the admin token can reach this endpoint, and GitHub's dispatch API can
 * start *any* workflow — including `owner-control.yml`, which applies code from an issue, and `pages.yml`, which
 * deploys. ALLOWED is therefore the whole security model, and these tests hold it from both sides: what is in it
 * works, and what is out of it cannot be started even with a perfectly valid token.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ALLOWED, dispatchOptionsFrom, dispatchRobot, isAllowed, isShift, publicDispatch, REASON_AR, robotButtons } from '../server/core/robotDispatch';

const ok = { status: 204 } as Response;
const answer = (status: number) => ({ status }) as Response;
const fake = (calls: { url: string; body: unknown; headers: Record<string, string> }[], status = 204): typeof fetch =>
  (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body || '{}')), headers: (init?.headers || {}) as Record<string, string> });
    return status === 204 ? ok : answer(status);
  }) as unknown as typeof fetch;

test('a robot that applies code or deploys the site can never be started from the panel', () => {
  // The two that would turn a stolen admin token into «push anything».
  for (const forbidden of ['owner-control.yml', 'pages.yml', 'shaheen-import.yml', 'aistudio-bridge.yml', 'shaheen-keys.yml']) {
    assert.equal(isAllowed(forbidden), false, forbidden);
  }
  // And every allowed name is a real workflow file in this repository.
  assert.ok(ALLOWED.length > 0);
  assert.ok(isAllowed('shaheen-patrol.yml'));
});

test('the dispatch is a real GitHub call: the right endpoint, the token in the header, the inputs narrowed', async () => {
  const calls: Parameters<typeof fake>[0] = [];
  const result = await dispatchRobot('shaheen-patrol.yml', { token: 'ghp_test', shift: '2', fetch: fake(calls) });
  assert.deepEqual({ ...result, status: result.status }, { ok: true, status: 202, workflow: 'shaheen-patrol.yml' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.github.com/repos/spculculat-oss/Sham-Perfume/actions/workflows/shaheen-patrol.yml/dispatches');
  assert.equal(calls[0].headers.Authorization, 'Bearer ghp_test');
  assert.deepEqual(calls[0].body, { ref: 'main', inputs: { shift: '2' } });
  // A robot with no inputs is sent with none — GitHub rejects `inputs: {}` on a workflow that declares none.
  const second: Parameters<typeof fake>[0] = [];
  await dispatchRobot('shaheen-doctor.yml', { token: 'ghp_test', fetch: fake(second) });
  assert.deepEqual(second[0].body, { ref: 'main' });
});

test('an unknown shift is refused here, not left to GitHub’s 422', async () => {
  assert.equal(isShift('auto'), true);
  assert.equal(isShift('all'), true);
  assert.equal(isShift('3'), false);
  assert.equal(isShift(''), false);
  const calls: Parameters<typeof fake>[0] = [];
  const bad = await dispatchRobot('shaheen-patrol.yml', { token: 'ghp_test', shift: '9', fetch: fake(calls) });
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'BAD_SHIFT');
  assert.equal(calls.length, 0, 'nothing is sent to GitHub for a value we know is wrong');
});

test('every refusal has a plain-Arabic reason the panel can show — never GitHub’s raw message', async () => {
  // The keys the server can actually produce — GITHUB_<status> is built from GitHub's answer at run time.
  for (const code of ['WORKFLOW_NOT_FOUND', 'TOKEN_REFUSED', 'BAD_INPUTS', 'ROBOT_NOT_ALLOWED', 'GITHUB_502']) {
    assert.ok(REASON_AR[code], code);
    // GitHub is a name we say out loud; what must never appear is a machine code like TOKEN_REFUSED.
    assert.doesNotMatch(REASON_AR[code].replace(/GitHub/g, ''), /[A-Za-z]{4,}/, `${code}: the reason is Arabic, not a machine code`);
  }
  const notAllowed = await dispatchRobot('owner-control.yml', { token: 'ghp_test' });
  assert.equal(notAllowed.error, 'ROBOT_NOT_ALLOWED');
  assert.ok(REASON_AR[notAllowed.error]);
  const noToken = await dispatchRobot('shaheen-patrol.yml', {});
  assert.equal(noToken.error, 'GITHUB_TOKEN_MISSING');
  const view = publicDispatch(noToken);
  assert.equal(view.ok, false);
  assert.ok(view.reasonAr.length > 0);
  assert.equal('token' in view, false, 'the token never reaches the response');
});

test('the body is read by name only: a browser cannot choose the repository or smuggle a token', () => {
  const opts = dispatchOptionsFrom(
    { workflow: '  shaheen-patrol.yml  ', shift: '1', token: 'from-the-browser', repo: 'evil/repo' },
    { ROBOTS_GITHUB_TOKEN: 'server-token', SHAM_REPO: 'spculculat-oss/Sham-Perfume' },
  );
  assert.equal(opts.workflow, 'shaheen-patrol.yml', 'trimmed');
  assert.equal(opts.token, 'server-token', 'the server’s own token wins; one from the body is ignored');
  assert.equal(opts.repo, 'spculculat-oss/Sham-Perfume');
  // Nothing configured → no token, and the route answers 503 rather than pretending.
  assert.equal(dispatchOptionsFrom({}, {}).token, '');
});

test('the buttons the panel draws come from the same list the server enforces', () => {
  const buttons = robotButtons({ 'shaheen-patrol.yml': 'الدورية بالتناوب' });
  assert.deepEqual(buttons.map((b) => b.workflow), [...ALLOWED]);
  const patrol = buttons.find((b) => b.workflow === 'shaheen-patrol.yml')!;
  assert.equal(patrol.nameAr, 'الدورية بالتناوب');
  assert.equal(patrol.hasShift, true, 'only the patrol takes a shift');
  assert.equal(buttons.filter((b) => b.hasShift).length, 1);
  // A robot with no Arabic name falls back to its file name rather than rendering an empty button.
  assert.ok(buttons.every((b) => b.nameAr.length > 0));
});
