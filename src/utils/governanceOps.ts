/**
 * «دولة المنصة — التشغيل المنظّم»: independent worker/agent identities, separation of proposer / reviewer / approver /
 * executor with conflict-of-interest checks, an execution queue tied to the approval inbox (idempotency + bounded
 * retries), and stuck-task alerts that state the obstacle without inferring punishment.
 *
 * Pure (browser-safe and server-safe). Built on top of the immutable governance plan
 * (src/utils/platformGovernance.ts) and the institution map (src/utils/platformGovernance.ts → INSTITUTIONS).
 * It never sends an order to a robot, never changes owner switches and never imposes a penalty: the owner is above
 * every identity, and a stuck task is a signal for review (CHARTER: «التأخير إشارة للمراجعة وليس دليلاً تلقائياً على التقصير»).
 */
import { STATUS, transitionTask, type GovernancePlan, type GovernanceTask, type InstitutionId, type TaskStatus } from './platformGovernance';

export type IdentityRole = 'proposer' | 'reviewer' | 'approver' | 'executor';
export type IdentityKind = 'owner' | 'agent';

export interface WorkerIdentity {
  id: string;
  nameAr: string;
  kind: IdentityKind;
  role: IdentityRole;
  /** The institution this identity works in; used to detect conflicts of interest. */
  scope: InstitutionId | 'owner';
  /** Human-readable boundary of its authority. */
  limitAr: string;
}

/** Fixed, role-based identities — no invented people, no personal names or keys in code. */
export const WORKER_IDENTITIES: readonly WorkerIdentity[] = [
  { id: 'owner', nameAr: 'صاحب الموقع', kind: 'owner', role: 'approver', scope: 'owner', limitAr: 'فوق كل هوية وكل قرار، ويقدر يرجّع أي موافقة أو يوقف التشغيل في أي وقت.' },
  { id: 'shaheen', nameAr: 'الخبير شاهين — مقترح', kind: 'agent', role: 'proposer', scope: 'strategy', limitAr: 'يقترح التكليفات والمواد ولا يراجع أو يعتمد عمله بنفسه.' },
  { id: 'platform_owner', nameAr: 'وكيل ملك المنصة — مقترح ومنفّذ', kind: 'agent', role: 'proposer', scope: 'technology', limitAr: 'يجهّز ويقترح، ولا يصوّت على مقترحه ولا ينفّذ بمفرده.' },
  { id: 'state_council', nameAr: 'دولة المنصة — معتمد', kind: 'agent', role: 'approver', scope: 'strategy', limitAr: 'تعتمد بالتوافق (3 موافقات بلا اعتراض) وبعد فصل المقترح عن المراجع.' },
  { id: 'coding_agent', nameAr: 'وكيل البرمجة — منفّذ', kind: 'agent', role: 'executor', scope: 'technology', limitAr: 'ينفّذ التكليف المعتمد فقط، ولا يقترح ولا يراجع نفس عمله.' },
  { id: 'reviewer_operations', nameAr: 'مراجع التشغيل والخدمات', kind: 'agent', role: 'reviewer', scope: 'operations', limitAr: 'يراجع نطاق التشغيل والخدمات ولا يراجع عمل جهته نفسها.' },
  { id: 'reviewer_technology', nameAr: 'مراجع التقنية والحماية', kind: 'agent', role: 'reviewer', scope: 'technology', limitAr: 'يراجع التقنية والصلاحيات ولا يراجع مقترح وكيل ملك المنصة.' },
  { id: 'reviewer_finance', nameAr: 'مراجع المالية والموارد', kind: 'agent', role: 'reviewer', scope: 'finance', limitAr: 'يراجع الميزانية والمشتريات ولا يراجع جهته نفسها.' },
  { id: 'reviewer_education', nameAr: 'مراجع التعليم والمعرفة', kind: 'agent', role: 'reviewer', scope: 'education', limitAr: 'يراجع الأكاديمية والمكتبة ولا يراجع جهته نفسها.' },
  { id: 'reviewer_audit', nameAr: 'هيئة الرقابة والتدقيق', kind: 'agent', role: 'reviewer', scope: 'audit', limitAr: 'مراجعة مستقلة ترفع للمالك، ولا تجمع بين التحقيق والفصل.' },
] as const;

export const identityOf = (id: string | undefined): WorkerIdentity | undefined => WORKER_IDENTITIES.find((x) => x.id === id);

/** A conflict of interest: same identity, same institution, or a role reviewing its own proposal/execution. */
export function conflictOfInterest(args: {
  actor: string;
  role: IdentityRole;
  proposer?: string;
  reviewer?: string;
  approver?: string;
  executor?: string;
  institution: InstitutionId;
}): string | undefined {
  const actorId = identityOf(args.actor);
  if (!actorId) return 'هوية غير مسجّلة في دولة المنصة.';
  if (args.actor === 'owner') return undefined; // the owner is above every separation rule
  if (actorId.role !== args.role) return 'الهوية مش مسموح لها بالدور ده.';
  if (args.role === 'reviewer') {
    if (args.actor === args.proposer) return 'مفيش مراجعة من نفس جهة الاقتراح (تعارض مصالح).';
    if (args.actor === args.executor) return 'المنفّذ ما يراجعش عمله بنفسه (تعارض مصالح).';
    if (actorId.scope === args.institution) return 'الجهة صاحبة التكليف ما تراجعش نفسها (تعارض مصالح).';
  }
  if (args.role === 'approver') {
    if (args.actor !== 'state_council') return 'الاعتماد لدولة المنصة أو لصاحب الموقع بس.';
    if (args.actor === args.proposer || args.actor === args.executor || args.actor === args.reviewer) {
      return 'المعتمد لازم يكون مستقل عن المقترح والمراجع والمنفّذ.';
    }
  }
  if (args.role === 'executor') {
    if (args.actor === args.proposer) return 'المقترح ما ينفّذش مقترحه بنفسه (تعارض مصالح).';
    if (args.actor === args.reviewer) return 'المراجع ما ينفّذش بعد مراجعته (تعارض مصالح).';
  }
  return undefined;
}

/** Server-side assignment of the four independent roles for a task, refusing any overlap or same-unit review. */
export function assignSeparation(task: Pick<GovernanceTask, 'institution'>, proposalSource: string, approver: 'state_council' | 'owner'): {
  proposer: string; reviewer: string; approver: string; executor: string;
} {
  const proposer = proposalSource === 'platform_owner' ? 'platform_owner' : 'shaheen';
  const executor = 'coding_agent';
  const reviewer = WORKER_IDENTITIES.find((w) => w.role === 'reviewer' && w.scope !== task.institution
    && w.id !== proposer && w.id !== executor)!.id;
  const conflict = conflictOfInterest({ actor: reviewer, role: 'reviewer', proposer, executor, institution: task.institution })
    || conflictOfInterest({ actor: approver, role: 'approver', proposer, reviewer, executor, institution: task.institution })
    || conflictOfInterest({ actor: executor, role: 'executor', proposer, reviewer, institution: task.institution });
  if (conflict) throw new Error(conflict);
  return { proposer, reviewer, approver, executor };
}

/** Roles recorded on a task (server-assigned; the browser never chooses an identity for itself). */
export interface SeparationRecord {
  proposer: string;
  reviewer: string;
  approver: string;
  executor: string;
}

/** Valid status transitions, with the independent actor that must perform each one. */
export const OPS_TRANSITIONS: Record<TaskStatus, { to: TaskStatus; actorRole: IdentityRole }[]> = {
  draft: [{ to: 'assigned', actorRole: 'approver' }],
  assigned: [{ to: 'active', actorRole: 'executor' }, { to: 'blocked', actorRole: 'reviewer' }],
  active: [{ to: 'blocked', actorRole: 'reviewer' }, { to: 'review', actorRole: 'executor' }],
  blocked: [{ to: 'active', actorRole: 'reviewer' }],
  review: [{ to: 'active', actorRole: 'executor' }, { to: 'done', actorRole: 'approver' }],
  done: [],
};

export function transitionOpsTask(plan: GovernancePlan, id: string, status: TaskStatus, evidence: string, at: string,
  actor: string, separation: SeparationRecord | undefined, taskInstitution?: InstitutionId): GovernancePlan {
  const old = plan.tasks.find((t) => t.id === id);
  if (!old) throw new Error('المهمة غير موجودة.');
  const step = OPS_TRANSITIONS[old.status].find((s) => s.to === status);
  if (!step) throw new Error('انتقال غير مسموح في دورة المهمة.');
  if (separation && actor !== 'owner') {
    const conflict = conflictOfInterest({
      actor, role: step.actorRole, proposer: separation.proposer, reviewer: separation.reviewer,
      approver: separation.approver, executor: separation.executor, institution: taskInstitution || old.institution,
    });
    if (conflict) throw new Error(conflict);
  }
  // Reuse the plan's validation (dates, evidence on done/blocked, immutability).
  return transitionTask(plan, id, status, evidence, at);
}

// ── Execution queue tied to the approval inbox ────────────────────────────────────────────────────────────────
export type QueueStatus = 'waiting_approval' | 'approved' | 'queued' | 'running' | 'blocked' | 'done' | 'rejected';

export interface ExecutionItem {
  /** Idempotency key: the same approval inbox item can never be queued twice. */
  key: string;
  taskId: string;
  title: string;
  /** The approval inbox reference (a GitHub approval issue/request id), when linked. */
  approvalRef?: string;
  status: QueueStatus;
  attempts: number;
  maxAttempts: number;
  queuedAt: string;
  updatedAt: string;
  lastErrorAr?: string;
}

export const MAX_ATTEMPTS = 2;

/** Add an approved task to the queue once (idempotent by `task:<id>` / `approval:<ref>`). */
export function enqueueExecution(queue: readonly ExecutionItem[], task: GovernanceTask, approvalRef: string | undefined,
  separation: SeparationRecord | undefined, now: string): ExecutionItem[] {
  if (separation && task.status !== 'assigned' && task.status !== 'active' && task.status !== 'review') {
    throw new Error('المهمة لازم تكون معتمدة قبل ما تدخل طابور التنفيذ.');
  }
  const key = approvalRef ? `approval:${approvalRef}` : `task:${task.id}`;
  if (queue.some((x) => x.key === key || x.taskId === task.id)) throw new Error('التكليف ده موجود في الطابور بالفعل (منع التكرار).');
  const item: ExecutionItem = {
    key, taskId: task.id, title: task.title, ...(approvalRef ? { approvalRef } : {}),
    status: approvalRef ? 'approved' : 'queued', attempts: 0, maxAttempts: MAX_ATTEMPTS, queuedAt: now, updatedAt: now,
  };
  return [...queue, item];
}

/** Oldest queued item first (FIFO); waiting_approval / blocked / done / rejected are never dispatched. */
export function nextExecution(queue: readonly ExecutionItem[]): ExecutionItem | undefined {
  return queue.filter((x) => x.status === 'queued' || x.status === 'approved').sort((a, b) => a.queuedAt.localeCompare(b.queuedAt))[0];
}

/** Record a bounded execution attempt; failure blocks with the real obstacle instead of retrying for ever. */
export function recordExecutionAttempt(queue: readonly ExecutionItem[], key: string, ok: boolean, evidenceAr: string, now: string): ExecutionItem[] {
  const old = queue.find((x) => x.key === key);
  if (!old) throw new Error('العنصر غير موجود في طابور التنفيذ.');
  if (old.status === 'done' || old.status === 'rejected' || old.status === 'blocked') throw new Error('العنصر مقفول أو متعطّل — محتاج مراجعة أولاً.');
  const attempts = old.attempts + 1;
  const status: QueueStatus = ok ? 'done' : attempts >= old.maxAttempts ? 'blocked' : 'queued';
  return queue.map((x) => x.key === key ? {
    ...x, status, attempts, updatedAt: now,
    ...(ok ? { lastErrorAr: undefined } : { lastErrorAr: evidenceAr.slice(0, 500) }),
  } : x);
}

// ── Stuck-task alerts: obstruction signals, never automatic punishment ────────────────────────────────────────
export interface StuckAlert {
  taskId: string;
  title: string;
  status: QueueStatus | TaskStatus;
  reasonAr: string;
  since: string;
  hours: number;
  nextAr: string;
}

/** Tasks that stayed in the same state too long, or ran out of bounded execution retries. */
export function stuckAlerts(plan: GovernancePlan, queue: readonly ExecutionItem[], now: number,
  stuckAfterHours = 48): StuckAlert[] {
  const out: StuckAlert[] = [];
  const hours = (iso: string) => (now - Date.parse(iso)) / 3_600_000;
  for (const t of plan.tasks) {
    if (t.status === 'done' || t.status === 'draft') continue;
    const age = hours(t.due);
    const isLate = t.due < new Date(now).toISOString().slice(0, 10);
    if (isLate && age >= stuckAfterHours) out.push({
      taskId: t.id, title: t.title, status: t.status,
      reasonAr: t.evidence.trim() || `الموعد المحدد (${t.due}) عدّى من غير دليل إنجاز أو سبب تعطّل`,
      since: t.due, hours: Math.round(age),
      nextAr: 'راجع العائق مع المسؤول واكتب سبب التعطّل وخطوة المعالجة — ما فيش محاسبة تلقائية.',
    });
  }
  for (const q of queue) {
    if (q.status === 'done' || q.status === 'rejected') continue;
    const since = q.status === 'blocked' ? q.updatedAt : q.queuedAt;
    const age = hours(since);
    if (q.status === 'blocked' || age >= stuckAfterHours) out.push({
      taskId: q.taskId, title: q.title, status: q.status,
      reasonAr: q.lastErrorAr || `التكليف لسه في حالة «${q.status}» من ${Math.round(age)} ساعة`,
      since, hours: Math.round(age),
      nextAr: q.status === 'blocked'
        ? `استنفد ${q.maxAttempts} محاولات — اعرض العائق على المراجع وصاحب الموقع قبل أي إعادة محاولة.`
        : 'راجع طابور التنفيذ وصندوق الموافقات — التأخير إشارة للمراجعة مش عقوبة.',
    });
  }
  return out.sort((a, b) => b.hours - a.hours).slice(0, 30);
}

/** Plain-Arabic status names for the queue (no invented execution claims). */
export const QUEUE_STATUS_AR: Record<QueueStatus, string> = {
  waiting_approval: 'مستني موافقة صندوق الموافقات',
  approved: 'وافق عليه صندوق الموافقات — مستني دوره',
  queued: 'في طابور التنفيذ',
  running: 'قيد التنفيذ',
  blocked: 'متعطّل بعائق موثّق',
  done: 'اتسجّل إنجازه',
  rejected: 'مرفوض',
};

export const statusAr = (s: TaskStatus | QueueStatus) => (s in STATUS ? STATUS[s as TaskStatus] : QUEUE_STATUS_AR[s as QueueStatus]);
