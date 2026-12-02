import { newId } from './crypto';
import { clean, fail, type Ctx } from './service';

const iso = (value: unknown) => value ? new Date(value as string).toISOString() : null;

/** Only the signed-in member's own automatic feed-post decisions and appeal state. */
export async function mine(ctx: Ctx, userId: string) {
  const rows = await ctx.sql.query(
    `SELECT c.id, c.post_id, c.category, c.rule_code, c.strike, c.action, c.review_status, c.created_at,
       p.body AS post_body, a.id AS appeal_id, a.reason AS appeal_reason, a.status AS appeal_status,
       a.admin_note AS appeal_note, a.created_at AS appeal_created
     FROM moderation_cases c
     LEFT JOIN posts p ON p.id = c.post_id
     LEFT JOIN moderation_appeals a ON a.case_id = c.id
     WHERE c.user_id = $1 ORDER BY c.created_at DESC LIMIT 50`, [userId]);
  return rows.map((r) => ({
    id: r.id, postId: r.post_id, category: r.category, ruleCode: r.rule_code, strike: Number(r.strike),
    action: r.action, status: r.review_status, createdAt: iso(r.created_at), body: r.post_body || '',
    appeal: r.appeal_id ? { id: r.appeal_id, reason: r.appeal_reason, status: r.appeal_status, note: r.appeal_note || '', createdAt: iso(r.appeal_created) } : null,
  }));
}

/** One reasoned appeal per case. The member cannot appeal somebody else's case or an already-reviewed case. */
export async function submit(ctx: Ctx, userId: string, caseId: string, input: unknown) {
  const reason = clean(input, 2000);
  if (reason.length < 20) fail(400, 'APPEAL_REASON_REQUIRED');
  return ctx.sql.tx(async (tx) => {
    const [caseRow] = await tx.query(`SELECT id, review_status FROM moderation_cases WHERE id = $1 AND user_id = $2 FOR UPDATE`, [caseId, userId]);
    if (!caseRow) fail(404, 'NOT_FOUND');
    if (caseRow.review_status !== 'open') fail(409, 'MODERATION_CASE_REVIEWED');
    const [existing] = await tx.query(`SELECT id FROM moderation_appeals WHERE case_id = $1`, [caseId]);
    if (existing) fail(409, 'APPEAL_ALREADY_SUBMITTED');
    const id = newId('ma');
    await tx.query(`INSERT INTO moderation_appeals (id, case_id, user_id, reason) VALUES ($1,$2,$3,$4)`, [id, caseId, userId, reason]);
    await tx.query(`INSERT INTO audit (actor, action, target, detail) VALUES ($1,'community_appeal_submitted',$2,$3)`, [userId, caseId, reason.slice(0, 500)]);
    return { id, status: 'open' as const };
  });
}

/** The admin queue contains only appeal data plus the post and member context needed for a fair review. */
export async function list(ctx: Ctx, status: unknown = 'open') {
  const params: unknown[] = [];
  const filter = ['open', 'accepted', 'rejected'].includes(String(status)) ? (params.push(status), 'WHERE a.status = $1') : '';
  const rows = await ctx.sql.query(
    `SELECT a.id, a.case_id, a.user_id, a.reason, a.status, a.admin_note, a.created_at,
       c.post_id, c.category, c.rule_code, c.strike, c.review_status,
       u.name AS member_name, u.handle AS member_handle, u.status AS member_status, p.body AS post_body
     FROM moderation_appeals a
     JOIN moderation_cases c ON c.id = a.case_id
     JOIN users u ON u.id = a.user_id
     LEFT JOIN posts p ON p.id = c.post_id
     ${filter} ORDER BY a.created_at ASC LIMIT 100`, params);
  return rows.map((r) => ({
    id: r.id, caseId: r.case_id, userId: r.user_id, reason: r.reason, status: r.status,
    note: r.admin_note, createdAt: iso(r.created_at), postId: r.post_id, category: r.category,
    ruleCode: r.rule_code, strike: Number(r.strike), body: r.post_body || '',
    member: { name: r.member_name, handle: r.member_handle, status: r.member_status },
  }));
}

/** A decision is atomic: accepting reverses the matching strike and restores its post; rejecting confirms the case. */
export async function review(ctx: Ctx, appealId: string, input: { decision?: unknown; note?: unknown }) {
  const decision = String(input.decision || '');
  const note = clean(input.note, 1000);
  if (!['accepted', 'rejected'].includes(decision)) fail(400, 'INVALID_FIELD', 'decision');
  if (note.length < 3) fail(400, 'REASON_REQUIRED');
  await ctx.sql.tx(async (tx) => {
    const [row] = await tx.query(
      `SELECT a.id, a.case_id, a.user_id, a.status AS appeal_status,
         c.post_id, c.strike, c.review_status
       FROM moderation_appeals a JOIN moderation_cases c ON c.id = a.case_id
       WHERE a.id = $1 FOR UPDATE OF a, c`, [appealId]);
    if (!row) fail(404, 'NOT_FOUND');
    if (row.appeal_status !== 'open' || row.review_status !== 'open') fail(409, 'APPEAL_ALREADY_REVIEWED');
    if (decision === 'accepted') {
      const [member] = await tx.query(`SELECT status, moderation_strikes FROM users WHERE id = $1 FOR UPDATE`, [row.user_id]);
      if (!member || Number(member.moderation_strikes) !== Number(row.strike)) fail(409, 'MODERATION_CASE_STALE');
      await tx.query(
        `UPDATE users SET moderation_strikes = GREATEST(0, moderation_strikes - 1),
          post_suspended_until = NULL, status = CASE WHEN status = 'banned' THEN 'active' ELSE status END
         WHERE id = $1`, [row.user_id]);
      if (row.post_id) await tx.query(`UPDATE posts SET status = 'visible' WHERE id = $1 AND status = 'deleted'`, [row.post_id]);
      await tx.query(`UPDATE moderation_cases SET review_status = 'reversed', review_note = $1, reviewed_at = now() WHERE id = $2`, [note, row.case_id]);
    } else {
      await tx.query(`UPDATE moderation_cases SET review_status = 'confirmed', review_note = $1, reviewed_at = now() WHERE id = $2`, [note, row.case_id]);
    }
    await tx.query(`UPDATE moderation_appeals SET status = $1, admin_note = $2, reviewed_at = now() WHERE id = $3`, [decision, note, appealId]);
    await tx.query(`INSERT INTO audit (actor, action, target, detail) VALUES ('admin',$1,$2,$3)`,
      [decision === 'accepted' ? 'community_appeal_accepted' : 'community_appeal_rejected', appealId, note]);
  });
}
