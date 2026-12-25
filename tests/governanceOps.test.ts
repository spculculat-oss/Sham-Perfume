import assert from 'node:assert/strict';
import test from 'node:test';
import { addTask, emptyPlan, transitionTask, type GovernanceTask } from '../src/utils/platformGovernance';
import {
  WORKER_IDENTITIES, assignSeparation, conflictOfInterest, enqueueExecution, nextExecution, recordExecutionAttempt,
  stuckAlerts, transitionOpsTask,
} from '../src/utils/governanceOps';
import { GovernanceService } from '../server/governance/service';
import { connectPglite } from '../server/community/db';
import { PostgresStore } from '../server/core/pgStore';

const at = '2026-12-01T10:00:00Z';
const task = (): GovernanceTask => ({
  id: 'ops-1', title: 'مراجعة صلاحيات', institution: 'technology', responsible: 'مسؤول التقنية',
  due: '2026-12-05', acceptance: 'قائمة مراجعة معتمدة', resources: 'قراءة سجل الصلاحيات', status: 'draft', evidence: '',
});

test('independent worker/agent identities and conflict-of-interest separation', () => {
  assert.equal(new Set(WORKER_IDENTITIES.map((i) => i.id)).size, WORKER_IDENTITIES.length);
  assert.equal(identityRole('owner'), 'approver');
  const sep = assignSeparation({ institution: 'technology' }, 'platform_owner', 'state_council');
  assert.equal(new Set([sep.proposer, sep.reviewer, sep.approver, sep.executor]).size, 4, 'four distinct identities');
  assert.equal(sep.proposer, 'platform_owner');
  assert.equal(sep.executor, 'coding_agent');
  assert.notEqual(sep.reviewer, 'reviewer_technology', 'a technology task cannot be reviewed by the technology unit');
  assert.equal(conflictOfInterest({ actor: sep.reviewer, role: 'reviewer', proposer: sep.proposer, executor: sep.executor, institution: 'technology' }), undefined);
  assert.match(conflictOfInterest({ actor: sep.proposer, role: 'reviewer', proposer: sep.proposer, executor: sep.executor, institution: 'strategy' }) || '', /مسموح|تعارض/);
  assert.match(conflictOfInterest({ actor: 'reviewer_technology', role: 'reviewer', proposer: 'shaheen', executor: sep.executor, institution: 'technology' }) || '', /نفسها/);
  assert.match(conflictOfInterest({ actor: 'state_council', role: 'approver', proposer: 'state_council', reviewer: sep.reviewer, executor: 'coding_agent', institution: 'operations' }) || '', /المعتمد/);
  assert.equal(conflictOfInterest({ actor: 'owner', role: 'approver', proposer: 'shaheen', reviewer: sep.reviewer, executor: 'coding_agent', institution: 'technology' }), undefined, 'the owner is above every rule');
  assert.throws(() => assignSeparation({ institution: 'audit' }, 'shaheen', 'shaheen' as never), /مسموح|الاعتماد/);
});

function identityRole(id: string) { return WORKER_IDENTITIES.find((x) => x.id === id)?.role; }

test('task transitions enforce the independent actor for every step', () => {
  let plan = addTask(emptyPlan(), task(), at);
  const sep = assignSeparation({ institution: 'technology' }, 'shaheen', 'state_council');
  assert.throws(() => transitionOpsTask(plan, 'ops-1', 'review', '', at, sep.executor, sep), /انتقال/);
  assert.throws(() => transitionOpsTask(plan, 'ops-1', 'assigned', '', at, sep.proposer, sep), /مسموح|الاعتماد/);
  plan = transitionOpsTask(plan, 'ops-1', 'assigned', '', at, sep.approver, sep);
  assert.throws(() => transitionOpsTask(plan, 'ops-1', 'active', '', at, sep.proposer, sep), /مسموح|تعارض/);
  plan = transitionOpsTask(plan, 'ops-1', 'active', '', at, sep.executor, sep);
  plan = transitionOpsTask(plan, 'ops-1', 'review', '', at, sep.executor, sep);
  assert.throws(() => transitionOpsTask(plan, 'ops-1', 'done', 'دليل', at, sep.reviewer, sep), /مسموح|الاعتماد/);
  plan = transitionOpsTask(plan, 'ops-1', 'done', 'دليل الإنجاز', at, sep.approver, sep);
  assert.equal(plan.tasks[0].status, 'done');
  // Blocked requires a reviewer's obstacle note, and done requires evidence.
  assert.throws(() => transitionTask(addTask(emptyPlan(), task(), at), 'ops-1', 'done', '', at));
});

test('execution queue tied to approval inbox: idempotency, FIFO and bounded retries', () => {
  let plan = addTask(emptyPlan(), task(), at);
  const sep = assignSeparation({ institution: 'technology' }, 'shaheen', 'state_council');
  plan = transitionTask(plan, 'ops-1', 'assigned', '', at);
  let queue = enqueueExecution([], plan.tasks[0], 'owner-room#42', sep, at);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].key, 'approval:owner-room#42');
  assert.equal(queue[0].status, 'approved');
  assert.deepEqual(nextExecution(queue)?.key, queue[0].key);
  assert.throws(() => enqueueExecution(queue, plan.tasks[0], 'owner-room#42', sep, at), /منع التكرار/);

  queue = recordExecutionAttempt(queue, queue[0].key, false, 'الخدمة مش متاحة', at);
  assert.equal(queue[0].attempts, 1);
  assert.equal(queue[0].status, 'queued', 'one retry allowed');
  queue = recordExecutionAttempt(queue, queue[0].key, false, 'الخدمة لسه مش متاحة', at);
  assert.equal(queue[0].attempts, 2);
  assert.equal(queue[0].status, 'blocked', 'bounded retries then blocked with the real obstacle');
  assert.equal(queue[0].lastErrorAr, 'الخدمة لسه مش متاحة');
  assert.equal(nextExecution(queue), undefined, 'blocked items are never dispatched again');
  assert.throws(() => recordExecutionAttempt(queue, queue[0].key, true, 'متأخر', at), /متعطّل/);
  assert.ok(stuckAlerts(plan, queue, Date.parse('2026-12-02T10:00:00Z')).some((a) => /لسه مش متاحة/.test(a.reasonAr)));
});

test('stuck alerts are obstruction signals without automatic punishment', () => {
  const plan = transitionTask(addTask(emptyPlan(), { ...task(), due: '2026-11-01' }, at), 'ops-1', 'assigned', '', at);
  const before = plan.tasks[0].status;
  const alerts = stuckAlerts(plan, [], Date.parse('2026-12-01T10:00:00Z'));
  assert.equal(alerts.length, 1);
  assert.match(alerts[0].nextAr, /محاسبة تلقائية|المراجعة/);
  assert.equal(plan.tasks[0].status, before, 'an alert never mutates the plan');
});

test('server assigns identities and separation, enforces queue and reports alerts atomically', async () => {
  const sql = await connectPglite();
  try {
    const service = new GovernanceService(new PostgresStore(async () => sql));
    const first = await service.command({ revision: 0, action: 'create', task: task(), proposalSource: 'platform_owner', approver: 'state_council' });
    assert.equal(first.revision, 1);
    assert.equal(first.identities.length, WORKER_IDENTITIES.length);
    const id = first.plan.tasks[0].id;
    assert.equal(first.separation[id].proposer, 'platform_owner');
    assert.equal(new Set(Object.values(first.separation[id])).size, 4);
    // A forged identity in the request is ignored: the server picks the actor from its own separation record.
    await assert.rejects(service.command({ revision: 1, action: 'transition', id, status: 'done', evidence: 'forged', actor: 'owner', forged: true }), (e: any) => e.status === 400);
    const assigned = await service.command({ revision: 1, action: 'transition', id, status: 'assigned', evidence: '', actor: 'forged' });
    assert.equal(assigned.plan.tasks[0].status, 'assigned');
    const queued = await service.command({ revision: assigned.revision, action: 'enqueue', taskId: id, approvalRef: 'issue/77' });
    assert.equal(queued.queue.length, 1);
    assert.equal(queued.queue[0].key, 'approval:issue/77');
    await assert.rejects(service.command({ revision: queued.revision, action: 'enqueue', taskId: id, approvalRef: 'issue/77' }), (e: any) => e.status === 400);
    const firstTry = await service.command({ revision: queued.revision, action: 'attempt', key: 'approval:issue/77', ok: false, evidence: 'العائق موثّق' });
    assert.equal(firstTry.queue[0].status, 'queued');
    const failed = await service.command({ revision: firstTry.revision, action: 'attempt', key: 'approval:issue/77', ok: false, evidence: 'العائق موثّق' });
    assert.equal(failed.queue[0].status, 'blocked');
    assert.equal(failed.queue[0].lastErrorAr, 'العائق موثّق');
    assert.ok(failed.alerts.some((a) => a.reasonAr === 'العائق موثّق'));
    assert.equal((await new GovernanceService(new PostgresStore(async () => sql)).read()).revision, failed.revision);
  } finally { await sql.close(); }
});
