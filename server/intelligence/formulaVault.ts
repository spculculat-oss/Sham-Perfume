/**
 * SHAM FORMULA INTELLIGENCE — الخزنة السحابية المعزولة للتركيبات وإصداراتها وروابط المشاركة المحكومة.
 *
 * مبادئ الأمان والخصوصية (المرحلة 7 — القرار 2):
 *  1. العزل الصارم بالملكية (`owner_id`): كل استعلام قراءة/نسخ/مشاركة/حذف يقيّد بـ `owner_id = $user`.
 *     محاولة وصول مستخدم آخر تُعيد `404 FORMULA_NOT_FOUND` (منع تعداد المعرّفات عبر الحسابات).
 *  2. عدم القابلية للتعديل التدميري (Immutable Versions): كل حفظ إصدار جديد ينشئ صف `formulas`
 *     جديداً بـ `version = max + 1` و`parent_version_id` مرتبطاً بالجذر `root_formula_id` دون لمس النسخ السابقة.
 *  3. الخصوصية الافتراضية `private`: لا تُتاح أي تركيبة للغير إلا إذا فعّل مالكها صراحةً
 *     رابط مشاركة للقراءة فقط (`privacy = 'shared_link'`) قابل للإلغاء الفوري في أي لحظة،
 *     ومع حجب `owner_id` وأسعار التكلفة الفردية (`unit_cost`) من العرض العام المشترك.
 */
import { randomBytes } from 'node:crypto';
import type { Sql } from '../community/db';

export class FormulaVaultError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = 'FormulaVaultError';
  }
}

export const VAULT_LIMITS = {
  maxLines: 80,
  maxTitleLength: 100,
  maxNotesLength: 2000,
  maxMaterialLength: 100,
  maxFormulasPerOwner: 200,
} as const;

const ALLOWED_ROLES = new Set(['top', 'heart', 'base', 'solvent', 'other']);

export interface CloudFormulaLineInput {
  materialId?: string | null;
  name: string;
  percentage: number;
  costPerGram?: number | null;
  role?: string;
  dilutionFactor?: number | null;
}

const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`;

function sanitizeLines(rawLines: unknown): CloudFormulaLineInput[] {
  if (!Array.isArray(rawLines) || rawLines.length === 0) {
    throw new FormulaVaultError(400, 'EMPTY_FORMULA', 'أضف سطراً واحداً على الأقل لحفظ التركيبة.');
  }
  if (rawLines.length > VAULT_LIMITS.maxLines) {
    throw new FormulaVaultError(400, 'TOO_MANY_LINES', `عدد الأسطر يتجاوز الحد المسموح (${VAULT_LIMITS.maxLines}).`);
  }
  return rawLines.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new FormulaVaultError(400, 'INVALID_LINE', `السطر رقم ${idx + 1} غير صالح.`);
    }
    const r = item as Record<string, unknown>;
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    if (!name || name.length > VAULT_LIMITS.maxMaterialLength) {
      throw new FormulaVaultError(400, 'INVALID_MATERIAL_NAME', `اسم المادة في السطر ${idx + 1} مطلوب ولا يتجاوز ${VAULT_LIMITS.maxMaterialLength} حرفاً.`);
    }
    const pct = Number(r.percentage);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      throw new FormulaVaultError(400, 'INVALID_PERCENTAGE', `النسبة المئوية لـ«${name}» يجب أن تكون بين 0 و100.`);
    }
    const rawCost = r.costPerGram;
    let costPerGram: number | null = null;
    if (rawCost !== undefined && rawCost !== null && rawCost !== '') {
      const c = Number(rawCost);
      if (!Number.isFinite(c) || c < 0 || c > 1_000_000) {
        throw new FormulaVaultError(400, 'INVALID_UNIT_COST', `تكلفة الجرام لـ«${name}» غير صالحة.`);
      }
      costPerGram = c;
    }
    const roleRaw = typeof r.role === 'string' ? r.role.trim().toLowerCase() : 'other';
    const role = ALLOWED_ROLES.has(roleRaw) ? roleRaw : 'other';
    const materialId = typeof r.materialId === 'string' && r.materialId.trim() ? r.materialId.trim().slice(0, 64) : null;
    const dil = r.dilutionFactor !== undefined && r.dilutionFactor !== null ? Number(r.dilutionFactor) : null;
    const dilutionFactor = dil !== null && Number.isFinite(dil) && dil > 0 && dil <= 1 ? dil : null;

    return { materialId, name, percentage: pct, costPerGram, role, dilutionFactor };
  });
}

function sanitizeTitleAndNotes(body: unknown): { title: string; notes: string; lines: CloudFormulaLineInput[] } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const title = typeof b.title === 'string' ? b.title.trim() : '';
  if (!title || title.length > VAULT_LIMITS.maxTitleLength) {
    throw new FormulaVaultError(400, 'INVALID_TITLE', `اسم التركيبة مطلوب (من حرف واحد إلى ${VAULT_LIMITS.maxTitleLength} حرفاً).`);
  }
  const notes = typeof b.notes === 'string' ? b.notes.trim().slice(0, VAULT_LIMITS.maxNotesLength) : '';
  const lines = sanitizeLines(b.lines);
  return { title, notes, lines };
}

function mapLineRow(row: Record<string, any>, includeCost: boolean) {
  return {
    id: String(row.id),
    lineNo: Number(row.line_no),
    materialId: row.material_id ? String(row.material_id) : null,
    name: String(row.material_name_raw),
    percentage: Number(row.percentage),
    role: String(row.note_role || 'other'),
    dilutionFactor: row.dilution_factor !== null && row.dilution_factor !== undefined ? Number(row.dilution_factor) : null,
    ...(includeCost
      ? { costPerGram: row.unit_cost !== null && row.unit_cost !== undefined ? Number(row.unit_cost) : undefined }
      : {}),
  };
}

/** يسرد التركيبات النشطة الخاصة بالمالك فقط (أحدث إصدار لكل سلسلة جذرية + عدد الإصدارات). */
export async function listMyFormulas(sql: Sql, ownerId: string) {
  const rows = await sql.query(
    `SELECT f.id, COALESCE(f.root_formula_id, f.id) AS root_id, f.title, f.privacy,
            f.version, f.parent_version_id, f.share_token, f.notes, f.created_at, f.updated_at,
            (SELECT count(*)::int FROM formula_lines fl WHERE fl.formula_id = f.id) AS line_count
     FROM formulas f
     WHERE f.owner_id = $1 AND f.status = 'active'
     ORDER BY COALESCE(f.root_formula_id, f.id), f.version DESC, f.updated_at DESC`,
    [ownerId],
  );

  // نجمع بحسب root_id لنعرض أحدث إصدار مع عدد الإصدارات الكاملة للمالك
  const grouped = new Map<string, { latest: Record<string, any>; count: number }>();
  for (const r of rows) {
    const rootId = String(r.root_id);
    const existing = grouped.get(rootId);
    if (!existing) grouped.set(rootId, { latest: r, count: 1 });
    else existing.count += 1;
  }

  return [...grouped.values()]
    .sort((a, b) => Date.parse(String(b.latest.updated_at)) - Date.parse(String(a.latest.updated_at)))
    .map(({ latest, count }) => ({
      id: String(latest.id),
      rootFormulaId: String(latest.root_id),
      title: String(latest.title),
      privacy: String(latest.privacy) as 'private' | 'shared_link',
      version: Number(latest.version),
      versionCount: count,
      lineCount: Number(latest.line_count ?? 0),
      shareToken: latest.privacy === 'shared_link' && latest.share_token ? String(latest.share_token) : null,
      notes: String(latest.notes ?? ''),
      createdAt: new Date(latest.created_at).toISOString(),
      updatedAt: new Date(latest.updated_at).toISOString(),
    }));
}

/** يقرأ تركيبة محددة مع أسطرها وسجل إصداراتها وسيناريوهاتها — حصراً لمالكها. */
export async function getMyFormula(sql: Sql, ownerId: string, formulaId: string) {
  const [f] = await sql.query(
    `SELECT * FROM formulas WHERE id = $1 AND owner_id = $2 AND status = 'active'`,
    [formulaId, ownerId],
  );
  if (!f) {
    throw new FormulaVaultError(404, 'FORMULA_NOT_FOUND', 'التركيبة غير موجودة.');
  }

  const rootId = String(f.root_formula_id || f.id);
  const lines = await sql.query(
    `SELECT * FROM formula_lines WHERE formula_id = $1 ORDER BY line_no ASC`,
    [formulaId],
  );
  const versions = await sql.query(
    `SELECT id, title, version, privacy, share_token, created_at
     FROM formulas
     WHERE owner_id = $1 AND COALESCE(root_formula_id, id) = $2 AND status = 'active'
     ORDER BY version DESC`,
    [ownerId, rootId],
  );
  const scenarios = await sql.query(
    `SELECT id, base_version, goal, input_snapshot, result, solver_meta, engine_version, created_at
     FROM formula_scenarios
     WHERE formula_id = $1 AND created_by = $2
     ORDER BY created_at DESC LIMIT 30`,
    [formulaId, ownerId],
  );

  return {
    id: String(f.id),
    rootFormulaId: rootId,
    title: String(f.title),
    privacy: String(f.privacy) as 'private' | 'shared_link',
    version: Number(f.version),
    parentVersionId: f.parent_version_id ? String(f.parent_version_id) : null,
    shareToken: f.privacy === 'shared_link' && f.share_token ? String(f.share_token) : null,
    notes: String(f.notes ?? ''),
    createdAt: new Date(f.created_at).toISOString(),
    updatedAt: new Date(f.updated_at).toISOString(),
    lines: lines.map((l) => mapLineRow(l, true)),
    versions: versions.map((v) => ({
      id: String(v.id),
      title: String(v.title),
      version: Number(v.version),
      privacy: String(v.privacy),
      hasShareLink: v.privacy === 'shared_link' && Boolean(v.share_token),
      createdAt: new Date(v.created_at).toISOString(),
    })),
    scenarios: scenarios.map((s) => ({
      id: String(s.id),
      baseVersion: Number(s.base_version),
      goal: String(s.goal),
      inputSnapshot: s.input_snapshot ?? {},
      result: s.result ?? {},
      solverMeta: s.solver_meta ?? {},
      engineVersion: String(s.engine_version || ''),
      createdAt: new Date(s.created_at).toISOString(),
    })),
  };
}

/** ينشئ تركيبة خاصة جديدة (الإصدار 1، `privacy = 'private'` افتراضياً دائماً). */
export async function createCloudFormula(
  sql: Sql,
  ownerId: string,
  body: unknown,
  nowMs = Date.now(),
) {
  const { title, notes, lines } = sanitizeTitleAndNotes(body);
  const nowIso = new Date(nowMs).toISOString();

  const formulaId = await sql.tx(async (tx) => {
    const [{ n }] = await tx.query<{ n: number }>(
      `SELECT count(DISTINCT COALESCE(root_formula_id, id))::int AS n
       FROM formulas WHERE owner_id = $1 AND status = 'active'`,
      [ownerId],
    );
    if (Number(n) >= VAULT_LIMITS.maxFormulasPerOwner) {
      throw new FormulaVaultError(409, 'VAULT_LIMIT_REACHED', 'وصلت إلى الحد الأقصى لعدد التركيبات النشطة في الخزنة.');
    }

    const id = newId('frm');
    await tx.query(
      `INSERT INTO formulas (
         id, owner_id, title, privacy, version, parent_version_id, root_formula_id, notes, status, created_at, updated_at
       ) VALUES ($1, $2, $3, 'private', 1, NULL, $1, $4, 'active', $5, $5)`,
      [id, ownerId, title, notes, nowIso],
    );

    for (const [idx, line] of lines.entries()) {
      await tx.query(
        `INSERT INTO formula_lines (
           id, formula_id, line_no, material_id, material_name_raw, percentage, note_role, dilution_factor, unit_cost, created_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          newId('fln'),
          id,
          idx + 1,
          line.materialId ?? null,
          line.name,
          line.percentage,
          line.role ?? 'other',
          line.dilutionFactor ?? null,
          line.costPerGram ?? null,
          nowIso,
        ],
      );
    }
    return id;
  });

  return getMyFormula(sql, ownerId, formulaId);
}

/** يحفظ إصداراً جديداً غير قابل للتعديل التدميري (v2, v3...) دون المساس بأي إصدار سابق. */
export async function saveFormulaNewVersion(
  sql: Sql,
  ownerId: string,
  baseFormulaId: string,
  body: unknown,
  nowMs = Date.now(),
) {
  const { title, notes, lines } = sanitizeTitleAndNotes(body);
  const nowIso = new Date(nowMs).toISOString();

  const nextFormulaId = await sql.tx(async (tx) => {
    const [base] = await tx.query(
      `SELECT id, root_formula_id, version FROM formulas WHERE id = $1 AND owner_id = $2 AND status = 'active' FOR UPDATE`,
      [baseFormulaId, ownerId],
    );
    if (!base) {
      throw new FormulaVaultError(404, 'FORMULA_NOT_FOUND', 'التركيبة غير موجودة.');
    }
    const rootId = String(base.root_formula_id || base.id);
    const [{ max_v }] = await tx.query<{ max_v: number }>(
      `SELECT COALESCE(max(version), 1)::int AS max_v
       FROM formulas WHERE owner_id = $1 AND COALESCE(root_formula_id, id) = $2`,
      [ownerId, rootId],
    );
    const nextVersion = Number(max_v) + 1;
    const id = newId('frm');

    await tx.query(
      `INSERT INTO formulas (
         id, owner_id, title, privacy, version, parent_version_id, root_formula_id, notes, status, created_at, updated_at
       ) VALUES ($1, $2, $3, 'private', $4, $5, $6, $7, 'active', $8, $8)`,
      [id, ownerId, title, nextVersion, String(base.id), rootId, notes, nowIso],
    );

    for (const [idx, line] of lines.entries()) {
      await tx.query(
        `INSERT INTO formula_lines (
           id, formula_id, line_no, material_id, material_name_raw, percentage, note_role, dilution_factor, unit_cost, created_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          newId('fln'),
          id,
          idx + 1,
          line.materialId ?? null,
          line.name,
          line.percentage,
          line.role ?? 'other',
          line.dilutionFactor ?? null,
          line.costPerGram ?? null,
          nowIso,
        ],
      );
    }
    return id;
  });

  return getMyFormula(sql, ownerId, nextFormulaId);
}

/** يحفظ لقطة سيناريو تحليل/تحسين مستقلة مرتبطة بتركيبة المالك. */
export async function saveCloudScenario(
  sql: Sql,
  ownerId: string,
  formulaId: string,
  body: unknown,
  nowMs = Date.now(),
) {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const goal = typeof b.goal === 'string' && b.goal.trim() ? b.goal.trim().slice(0, 80) : 'cost';
  const engineVersion = typeof b.engineVersion === 'string' ? b.engineVersion.trim().slice(0, 40) : '';
  const inputSnapshot = b.inputSnapshot && typeof b.inputSnapshot === 'object' ? b.inputSnapshot : {};
  const result = b.result && typeof b.result === 'object' ? b.result : {};
  const solverMeta = b.solverMeta && typeof b.solverMeta === 'object' ? b.solverMeta : {};

  if (JSON.stringify({ inputSnapshot, result, solverMeta }).length > 64_000) {
    throw new FormulaVaultError(400, 'SCENARIO_TOO_LARGE', 'حجم لقطة السيناريو يتجاوز الحد المسموح.');
  }

  const nowIso = new Date(nowMs).toISOString();
  return sql.tx(async (tx) => {
    const [f] = await tx.query(
      `SELECT id, version FROM formulas WHERE id = $1 AND owner_id = $2 AND status = 'active'`,
      [formulaId, ownerId],
    );
    if (!f) {
      throw new FormulaVaultError(404, 'FORMULA_NOT_FOUND', 'التركيبة غير موجودة.');
    }
    const id = newId('scn');
    await tx.query(
      `INSERT INTO formula_scenarios (
         id, formula_id, base_version, goal, input_snapshot, result, solver_meta, engine_version, created_by, created_at
       ) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, $9, $10)`,
      [
        id,
        formulaId,
        Number(f.version),
        goal,
        JSON.stringify(inputSnapshot),
        JSON.stringify(result),
        JSON.stringify(solverMeta),
        engineVersion,
        ownerId,
        nowIso,
      ],
    );
    return {
      id,
      formulaId,
      baseVersion: Number(f.version),
      goal,
      engineVersion,
      createdAt: nowIso,
    };
  });
}

/** تفعيل أو إلغاء فوري لرابط المشاركة للقراءة فقط (بموافقة صريحة من المالك حصراً). */
export async function setFormulaShareLink(
  sql: Sql,
  ownerId: string,
  formulaId: string,
  enabled: boolean,
  nowMs = Date.now(),
) {
  const nowIso = new Date(nowMs).toISOString();
  return sql.tx(async (tx) => {
    const [f] = await tx.query(
      `SELECT id, share_token, privacy FROM formulas WHERE id = $1 AND owner_id = $2 AND status = 'active' FOR UPDATE`,
      [formulaId, ownerId],
    );
    if (!f) {
      throw new FormulaVaultError(404, 'FORMULA_NOT_FOUND', 'التركيبة غير موجودة.');
    }

    if (!enabled) {
      await tx.query(
        `UPDATE formulas SET privacy = 'private', share_token = NULL, updated_at = $2 WHERE id = $1`,
        [formulaId, nowIso],
      );
      return { id: formulaId, privacy: 'private' as const, shareToken: null };
    }

    const token = f.privacy === 'shared_link' && f.share_token
      ? String(f.share_token)
      : randomBytes(24).toString('base64url');
    await tx.query(
      `UPDATE formulas SET privacy = 'shared_link', share_token = $2, updated_at = $3 WHERE id = $1`,
      [formulaId, token, nowIso],
    );
    return { id: formulaId, privacy: 'shared_link' as const, shareToken: token };
  });
}

/** أرشفة تركيبة (تُلغي فوراً أي رابط مشاركة، ومقيّدة بـ owner_id). */
export async function deleteMyFormula(sql: Sql, ownerId: string, formulaId: string, nowMs = Date.now()) {
  const nowIso = new Date(nowMs).toISOString();
  const [f] = await sql.query(
    `SELECT id, root_formula_id FROM formulas WHERE id = $1 AND owner_id = $2 AND status = 'active'`,
    [formulaId, ownerId],
  );
  if (!f) {
    throw new FormulaVaultError(404, 'FORMULA_NOT_FOUND', 'التركيبة غير موجودة.');
  }
  const rootId = String(f.root_formula_id || f.id);
  await sql.query(
    `UPDATE formulas
     SET status = 'archived', privacy = 'private', share_token = NULL, updated_at = $3
     WHERE owner_id = $1 AND COALESCE(root_formula_id, id) = $2`,
    [ownerId, rootId, nowIso],
  );
  return { deleted: true, rootFormulaId: rootId };
}

/** قراءة عامة مقيدة برمز المشاركة الصالح — تحجب هوية المالك وأسعار التكلفة وسائر الإصدارات. */
export async function getSharedFormulaByToken(sql: Sql, token: string) {
  const clean = typeof token === 'string' ? token.trim() : '';
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(clean)) {
    throw new FormulaVaultError(404, 'SHARED_FORMULA_NOT_FOUND', 'رابط المشاركة غير صالح أو تم إلغاؤه.');
  }
  const [f] = await sql.query(
    `SELECT id, title, version, notes, updated_at
     FROM formulas
     WHERE share_token = $1 AND privacy = 'shared_link' AND status = 'active'`,
    [clean],
  );
  if (!f) {
    throw new FormulaVaultError(404, 'SHARED_FORMULA_NOT_FOUND', 'رابط المشاركة غير صالح أو تم إلغاؤه من قِبل المالك.');
  }
  const lines = await sql.query(
    `SELECT id, line_no, material_id, material_name_raw, percentage, note_role, dilution_factor
     FROM formula_lines
     WHERE formula_id = $1
     ORDER BY line_no ASC`,
    [String(f.id)],
  );

  return {
    title: String(f.title),
    version: Number(f.version),
    notes: String(f.notes ?? ''),
    updatedAt: new Date(f.updated_at).toISOString(),
    readOnly: true as const,
    lines: lines.map((l) => mapLineRow(l, false)),
    disclaimerAr: 'عرض للقراءة فقط بموافقة صاحب التركيبة. لا يُعدّ هذا العرض شهادة مطابقة IFRA دون بيانات سلامة موثقة، وتكافؤ النسب/التكلفة لا يعني تكافؤ الرائحة العطرية.',
    disclaimerEn: 'Read-only shared view authorized by the formula owner. Not an IFRA compliance certificate without verified safety data; cost/ratio similarity never implies olfactory equivalence.',
  };
}
