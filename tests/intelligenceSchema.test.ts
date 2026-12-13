import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { SCHEMA_VERSION, connectPglite, migrate, type Sql } from '../server/community/db';

/**
 * SHAM INTELLIGENCE — المرحلة 2: مخطط v18 يُنشئ جداول الطبقة الذكية، يعادل تشغيله،
 * ويفرض ملكية الصفوف (owner) + حالات الموافقة (pending) + سلامة الرصيد — شروط البريف.
 */

let sql: Sql;
const TABLES = [
  'materials', 'suppliers', 'supplier_prices', 'formulas', 'formula_lines',
  'formula_scenarios', 'formula_analysis_runs', 'formula_subscriptions',
  'inventory_items', 'inventory_movements', 'procurement_plans', 'pricing_rules',
  'decision_proposals',
];

const user = async (id: string) => {
  await sql.query(
    `INSERT INTO users (id, handle, name, email_idx, email_enc, pass_hash) VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, `h-${id}`, `Member ${id}`, `e-${id}@example.com`, 'enc', 'scrypt$x'],
  );
  return id;
};

before(async () => {
  sql = await connectPglite();
  await migrate(sql);
  await migrate(sql); // idempotent
});
after(async () => { await sql?.close(); });

test('v18 creates every intelligence table and stays idempotent', async () => {
  const [meta] = await sql.query(`SELECT value FROM community_meta WHERE key = 'schema'`);
  assert.equal(Number(meta.value), SCHEMA_VERSION);
  for (const table of TABLES) {
    const [row] = await sql.query(`SELECT to_regclass($1) AS t`, [table]);
    assert.ok(row?.t, `table ${table} exists after migrate`);
  }
  await migrate(sql); // third run — still idempotent
  const [count] = await sql.query(`SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'`);
  assert.ok(Number(count.n) >= TABLES.length);
});

test('a formula belongs to its owner: another account reads nothing (tenant isolation)', async () => {
  await user('u_alpha');
  await user('u_beta');

  await sql.query(
    `INSERT INTO formulas (id, owner_id, title) VALUES ('f_alpha', 'u_alpha', 'سرّي')`,
  );
  await sql.query(
    `INSERT INTO formula_lines (id, formula_id, line_no, material_name_raw, percentage)
     VALUES ('l1', 'f_alpha', 1, 'Ambroxan', 20)`,
  );
  await sql.query(
    `INSERT INTO formula_scenarios (id, formula_id, goal, created_by)
     VALUES ('s1', 'f_alpha', 'cost', 'u_alpha')`,
  );
  await sql.query(
    `INSERT INTO formula_analysis_runs (id, scenario_id, formula_id, analysis_type, ran_by)
     VALUES ('a1', 's1', 'f_alpha', 'cost', 'u_alpha')`,
  );

  const mine = await sql.query(`SELECT id FROM formulas WHERE owner_id = $1`, ['u_alpha']);
  assert.deepEqual(mine.map((r) => r.id), ['f_alpha']);
  const theirs = await sql.query(`SELECT id FROM formulas WHERE owner_id = $1`, ['u_beta']);
  assert.equal(theirs.length, 0, 'لا يرى مستخدم تركيبة غيره');

  // مشاركة مستقبلية تتطلب موافقة منفصلة: الافتراضي private (القرار2)
  const [row] = await sql.query(`SELECT privacy FROM formulas WHERE id = 'f_alpha'`);
  assert.equal(row.privacy, 'private');
});

test('procurement/pricing/decisions start pending — nothing executes automatically', async () => {
  await sql.query(`INSERT INTO inventory_items (id, name, qty_on_hand) VALUES ('inv1', 'Ambroxan', 2000)`);
  await sql.query(`INSERT INTO procurement_plans (id, item_id, proposed_qty) VALUES ('p1', 'inv1', 3000)`);
  await sql.query(`INSERT INTO pricing_rules (id, product_ref, proposed_price) VALUES ('pr1', 'product-x', 450)`);
  await sql.query(`INSERT INTO decision_proposals (id, domain, kind, payload) VALUES ('d1', 'admin', 'reorder', '{"item":"inv1"}')`);

  for (const [table, id] of [['procurement_plans', 'p1'], ['pricing_rules', 'pr1'], ['decision_proposals', 'd1']] as const) {
    const [row] = await sql.query(`SELECT status FROM ${table} WHERE id = $1`, [id]);
    assert.equal(row.status, 'pending', `${table} يبدأ بحالة موافقة`);
    const [decided] = await sql.query(`SELECT decided_by FROM ${table} WHERE id = $1`, [id]);
    assert.equal(decided.decided_by, null, 'لا تنفيذ دون هوية معتمِد');
  }
});

test('credits can never go negative (رصيد per-تحليل — القرار3)', async () => {
  await assert.rejects(
    () => sql.query(`INSERT INTO formula_subscriptions (user_id, credits_remaining) VALUES ('u_alpha', -1)`),
    /credits_remaining|check/i,
  );
  await sql.query(`INSERT INTO formula_subscriptions (user_id, credits_remaining) VALUES ('u_alpha', 5)`);
  await assert.rejects(
    () => sql.query(`UPDATE formula_subscriptions SET credits_remaining = credits_remaining - 10 WHERE user_id = 'u_alpha'`),
    /credits_remaining|check/i,
  );
});
