import { randomUUID } from 'node:crypto';
import type { Store } from '../core/store';
import { ValidationError } from '../core/repository';
import { addTask, emptyPlan, type GovernancePlan, type GovernanceTask } from '../../src/utils/platformGovernance';
import {
  MAX_ATTEMPTS, WORKER_IDENTITIES, assignSeparation, enqueueExecution, recordExecutionAttempt, stuckAlerts, transitionOpsTask,
  type ExecutionItem, type QueueStatus, type SeparationRecord, type StuckAlert, type WorkerIdentity,
} from '../../src/utils/governanceOps';

export interface GovernanceRevision {
  revision: number;
  plan: GovernancePlan;
  at: string;
  actor: 'owner';
  /** Fixed role-based identities; the server assigns roles, the browser never impersonates one. */
  identities: readonly WorkerIdentity[];
  /** Proposer / reviewer / approver / executor for each task (independent, conflict-free). */
  separation: Record<string, SeparationRecord>;
  /** Execution queue tied to the approval inbox, with idempotency keys and bounded retries. */
  queue: ExecutionItem[];
  /** Stuck-task obstruction alerts (signals for review, never automatic penalties). */
  alerts: StuckAlert[];
}

const blank = (): GovernanceRevision => ({
  revision: 0, plan: emptyPlan(), at: '', actor: 'owner', identities: WORKER_IDENTITIES, separation: {}, queue: [], alerts: [],
});
const withAlerts = (r: GovernanceRevision, now = Date.now()): GovernanceRevision =>
  ({ ...r, alerts: stuckAlerts(r.plan, r.queue, now) });

/** Immutable revisions use Store.create's cross-instance uniqueness (Postgres/Firestore). */
export class GovernanceService {
  constructor(private store: Store) {}
  private available() {
    if (!this.store.persistent || !['postgres', 'firestore'].includes(this.store.kind)) {
      throw new ValidationError('GOVERNANCE_STORAGE_REQUIRED', 'الحوكمة تحتاج تخزيناً مركزياً خاصاً: Postgres أو Firestore. لم يتم حفظ أي بيانات.', 503);
    }
  }
  async read(): Promise<GovernanceRevision> {
    this.available();
    const revisions = await this.store.list('governanceRevisions');
    const latest = revisions.sort((a, b) => b.revision - a.revision)[0] as GovernanceRevision | undefined;
    return withAlerts(latest && latest.plan && Array.isArray(latest.queue) ? latest : blank());
  }
  async command(input: unknown): Promise<GovernanceRevision> {
    this.available();
    const body = input as Record<string, unknown> | null;
    if (!body || !Number.isSafeInteger(body.revision) || Number(body.revision) < 0) throw new ValidationError('INVALID_COMMAND', 'رقم نسخة السجل مطلوب.');
    const current = await this.read();
    if (body.revision !== current.revision) throw new ValidationError('REVISION_CONFLICT', 'السجل اتغير من جلسة أخرى. حدّث البيانات قبل المحاولة.', 409);
    if (current.plan.events.length >= 1000) throw new ValidationError('GOVERNANCE_CAPACITY', 'وصل السجل لحد المرحلة الأولية. يلزم أرشفة مُدارة قبل إضافة تغييرات جديدة.', 409);
    const at = new Date().toISOString();
    let plan: GovernancePlan = current.plan;
    let separation: Record<string, SeparationRecord> = current.separation;
    let queue: ExecutionItem[] = current.queue;
    try {
      if (body.action === 'create') {
        const t = body.task as GovernanceTask | undefined;
        if (!t || typeof t !== 'object') throw new Error('بيانات المهمة مطلوبة.');
        // Whitelist fields: never accept client-provided identity, status, events or timestamps.
        const created = addTask(current.plan, {
          id: randomUUID(), title: t.title, responsible: t.responsible, institution: t.institution, due: t.due,
          acceptance: t.acceptance, resources: t.resources, evidence: '', status: 'draft',
        }, at);
        const chosen = assignSeparation({ institution: t.institution }, String(body.proposalSource || 'shaheen'),
          body.approver === 'owner' ? 'owner' : 'state_council');
        separation = { ...separation, [created.tasks.at(-1)!.id]: chosen };
        plan = created;
      } else if (body.action === 'transition') {
        if (typeof body.id !== 'string' || typeof body.evidence !== 'string') throw new Error('بيانات الانتقال مطلوبة.');
        const task = current.plan.tasks.find((x) => x.id === body.id);
        const sep = separation[body.id];
        if (!task || !sep) throw new Error('المهمة أو توزيع أدوارها غير موجود.');
        // The actor is chosen from the server-assigned separation by the transition's required role —
        // a client-supplied `actor` is never trusted.
        const old = task.status;
        const actor = old === 'draft' || old === 'review' ? sep.approver
          : old === 'blocked' ? sep.reviewer
            : old === 'assigned' ? (body.status === 'blocked' ? sep.reviewer : sep.executor)
              : (body.status === 'blocked' ? sep.reviewer : sep.executor);
        plan = transitionOpsTask(current.plan, body.id, body.status as GovernanceTask['status'], body.evidence, at, actor, sep);
      } else if (body.action === 'enqueue') {
        if (typeof body.taskId !== 'string') throw new Error('معرّف التكليف مطلوب.');
        const task = current.plan.tasks.find((x) => x.id === body.taskId);
        if (!task || !separation[task.id]) throw new Error('التكليف أو توزيع أدواره غير موجود.');
        const ref = body.approvalRef === undefined || body.approvalRef === null || body.approvalRef === ''
          ? undefined : String(body.approvalRef);
        if (ref && !/^[A-Za-z0-9_.:/#-]{1,120}$/.test(ref)) throw new Error('مرجع صندوق الموافقات غير صالح.');
        queue = enqueueExecution(current.queue, task, ref, separation[task.id], at);
      } else if (body.action === 'attempt') {
        if (typeof body.key !== 'string' || typeof body.ok !== 'boolean' || typeof body.evidence !== 'string') {
          throw new Error('بيانات محاولة التنفيذ مطلوبة.');
        }
        queue = recordExecutionAttempt(current.queue, body.key, body.ok, body.evidence, at);
      } else throw new Error('أمر غير مسموح.');
    } catch (e) { throw new ValidationError('INVALID_COMMAND', e instanceof Error ? e.message : 'أمر غير صالح.'); }
    const next: GovernanceRevision = {
      revision: current.revision + 1, plan, at, actor: 'owner', identities: WORKER_IDENTITIES, separation, queue, alerts: [],
    };
    const saved = withAlerts(next);
    if (!await this.store.create('governanceRevisions', String(next.revision), saved)) {
      throw new ValidationError('REVISION_CONFLICT', 'تم حفظ تغيير متزامن. حدّث البيانات قبل المحاولة.', 409);
    }
    return saved;
  }
}

export { MAX_ATTEMPTS };
export type { ExecutionItem, QueueStatus, SeparationRecord, StuckAlert, WorkerIdentity };
