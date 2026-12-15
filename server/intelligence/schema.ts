/**
 * SHAM INTELLIGENCE — مخطط بيانات الطبقة الذكية (v18).
 *
 * جداول Formula Intelligence (التركيبة، السيناريوهات، التحليلات، الاشتراكات بالرصيد)
 * وAdmin Intelligence (المخزون، التوريد، التسعير، مركز القرارات) — كلها:
 *  - مملوكة لكل صف عبر owner/created_by مع FK إلى users؛ العزل يُفرض في طبقة الخدمة، لا في المتصفح.
 *  - لا عملية شراء/سعر/مخزون تلقائية: procurement_plans وpricing_rules وdecision_proposals
 *    تبدأ دائمًا pending ولا تُنفذ إلا بموافقة صريحة بهوية معتمِد (شرط البريف).
 *  - إنشاء idempotent فقط (IF NOT EXISTS) — يُشغَّل ضمن migrate() في server/community/db.ts.
 *
 * هذا الملف نصوص SQL صرفة بلا استيراد — لا ي_cycle مع طبقة الاتصال.
 */
export const INTELLIGENCE_SCHEMA: string[] = [
  /* ─── Formula Intelligence ─── */
  /* سجل المواد المرجعي بترتيب الثقة: verified_source > supplier_doc > model_unverified */
  `CREATE TABLE IF NOT EXISTS materials (
    id text PRIMARY KEY,
    canonical_name text NOT NULL,
    inci_name text,
    cas_number text,
    aliases jsonb NOT NULL DEFAULT '[]',
    category text NOT NULL DEFAULT '',
    density_g_ml numeric,
    density_confidence text NOT NULL DEFAULT 'unverified',
    density_source text,
    ifra_category_limits jsonb NOT NULL DEFAULT '{}',
    allergen_profile jsonb NOT NULL DEFAULT '{}',
    data_state text NOT NULL DEFAULT 'model_unverified',
    source_refs jsonb NOT NULL DEFAULT '[]',
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `CREATE INDEX IF NOT EXISTS materials_name ON materials (lower(canonical_name))`,
  `CREATE INDEX IF NOT EXISTS materials_cas ON materials (cas_number)`,

  `CREATE TABLE IF NOT EXISTS suppliers (
    id text PRIMARY KEY,
    name text NOT NULL,
    country text NOT NULL DEFAULT '',
    lead_time_days integer,
    notes text NOT NULL DEFAULT '',
    created_by text REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,

  /* أسعار الموردين بتاريخ سريان — مصدر تحسين المشتريات، لا أمر شراء */
  `CREATE TABLE IF NOT EXISTS supplier_prices (
    id text PRIMARY KEY,
    supplier_id text NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    material_id text REFERENCES materials(id) ON DELETE SET NULL,
    material_name text NOT NULL DEFAULT '',
    price_amount numeric NOT NULL CHECK (price_amount >= 0),
    currency text NOT NULL DEFAULT 'EGP',
    unit text NOT NULL DEFAULT 'kg',
    effective_from date NOT NULL DEFAULT CURRENT_DATE,
    effective_to date,
    source text NOT NULL DEFAULT 'manual',
    created_by text REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `CREATE INDEX IF NOT EXISTS supplier_prices_lookup ON supplier_prices (material_id, supplier_id, effective_from DESC)`,

  /* مصدر حقيقة التركيبة: نسخ immutable، خصوصية private افتراضية (القرار2 — المشاركة مستقبلية بموافقة منفصلة) */
  `CREATE TABLE IF NOT EXISTS formulas (
    id text PRIMARY KEY,
    owner_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title text NOT NULL DEFAULT '',
    privacy text NOT NULL DEFAULT 'private',
    version integer NOT NULL DEFAULT 1,
    parent_version_id text REFERENCES formulas(id) ON DELETE SET NULL,
    root_formula_id text,
    share_token text UNIQUE,
    notes text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'active',
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `ALTER TABLE formulas ADD COLUMN IF NOT EXISTS root_formula_id text`,
  `ALTER TABLE formulas ADD COLUMN IF NOT EXISTS share_token text UNIQUE`,
  `ALTER TABLE formulas ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT ''`,
  `CREATE INDEX IF NOT EXISTS formulas_owner ON formulas (owner_id, updated_at DESC)`,
  `CREATE INDEX IF NOT EXISTS formulas_root_owner ON formulas (owner_id, root_formula_id, version DESC)`,

  `CREATE TABLE IF NOT EXISTS formula_lines (
    id text PRIMARY KEY,
    formula_id text NOT NULL REFERENCES formulas(id) ON DELETE CASCADE,
    line_no integer NOT NULL DEFAULT 0,
    material_id text REFERENCES materials(id) ON DELETE SET NULL,
    material_name_raw text NOT NULL DEFAULT '',
    percentage numeric NOT NULL DEFAULT 0 CHECK (percentage >= 0 AND percentage <= 100),
    weight_g numeric,
    unit text NOT NULL DEFAULT 'g',
    note_role text NOT NULL DEFAULT 'other',
    dilution_factor numeric,
    unit_cost numeric CHECK (unit_cost IS NULL OR unit_cost >= 0),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `ALTER TABLE formula_lines ADD COLUMN IF NOT EXISTS unit_cost numeric CHECK (unit_cost IS NULL OR unit_cost >= 0)`,
  `CREATE INDEX IF NOT EXISTS formula_lines_formula ON formula_lines (formula_id, line_no)`,

  /* كل سيناريو نسخة مستقلة — لا يُعدَّل عليه أبدًا (شرط البريف) */
  `CREATE TABLE IF NOT EXISTS formula_scenarios (
    id text PRIMARY KEY,
    formula_id text NOT NULL REFERENCES formulas(id) ON DELETE CASCADE,
    base_version integer NOT NULL DEFAULT 1,
    goal text NOT NULL DEFAULT '',
    input_snapshot jsonb NOT NULL DEFAULT '{}',
    result jsonb NOT NULL DEFAULT '{}',
    solver_meta jsonb NOT NULL DEFAULT '{}',
    engine_version text NOT NULL DEFAULT '',
    created_by text REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `CREATE INDEX IF NOT EXISTS formula_scenarios_formula ON formula_scenarios (formula_id, created_at DESC)`,

  /* نتيجة تحليل قابلة لإعادة الإنتاج: نسخة التركيبة + نسخة المحرك + مجموعة القواعد + التحذيرات */
  `CREATE TABLE IF NOT EXISTS formula_analysis_runs (
    id text PRIMARY KEY,
    scenario_id text REFERENCES formula_scenarios(id) ON DELETE CASCADE,
    formula_id text NOT NULL REFERENCES formulas(id) ON DELETE CASCADE,
    analysis_type text NOT NULL,
    inputs jsonb NOT NULL DEFAULT '{}',
    outputs jsonb NOT NULL DEFAULT '{}',
    warnings jsonb NOT NULL DEFAULT '[]',
    ruleset_version text NOT NULL DEFAULT '',
    ran_by text REFERENCES users(id) ON DELETE SET NULL,
    ran_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `CREATE INDEX IF NOT EXISTS analysis_runs_formula ON formula_analysis_runs (formula_id, ran_at DESC)`,

  /* الاشتراك والرصيد عبر بنك شام / WorldFirst (المرحلة 7): باقات رصيد دائمة + باقة المختبر الشهرية */
  `CREATE TABLE IF NOT EXISTS formula_subscriptions (
    user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    plan text NOT NULL DEFAULT 'free',
    credits_remaining integer NOT NULL DEFAULT 0 CHECK (credits_remaining >= 0),
    credits_total_purchased integer NOT NULL DEFAULT 0 CHECK (credits_total_purchased >= 0),
    monthly_optimizations_used integer NOT NULL DEFAULT 0 CHECK (monthly_optimizations_used >= 0),
    last_worldfirst_ref text,
    period_start timestamptz,
    period_end timestamptz,
    status text NOT NULL DEFAULT 'active',
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `ALTER TABLE formula_subscriptions ADD COLUMN IF NOT EXISTS credits_total_purchased integer NOT NULL DEFAULT 0 CHECK (credits_total_purchased >= 0)`,
  `ALTER TABLE formula_subscriptions ADD COLUMN IF NOT EXISTS monthly_optimizations_used integer NOT NULL DEFAULT 0 CHECK (monthly_optimizations_used >= 0)`,
  `ALTER TABLE formula_subscriptions ADD COLUMN IF NOT EXISTS last_worldfirst_ref text`,

  /* طلبات شحن الرصيد والاشتراك عبر بنك شام ومسار تسوية WorldFirst (بلا Kashier نهائياً) */
  `CREATE TABLE IF NOT EXISTS formula_worldfirst_orders (
    id text PRIMARY KEY,
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id text NOT NULL,
    plan_kind text NOT NULL DEFAULT 'credits',
    credits_granted integer NOT NULL DEFAULT 0 CHECK (credits_granted >= 0),
    duration_days integer NOT NULL DEFAULT 0 CHECK (duration_days >= 0),
    currency text NOT NULL,
    amount_minor bigint NOT NULL CHECK (amount_minor > 0),
    amount_major text NOT NULL,
    visible_bank text NOT NULL DEFAULT 'sham',
    settlement_institution text NOT NULL DEFAULT 'worldfirst',
    receiving_region text NOT NULL DEFAULT 'SG',
    state text NOT NULL DEFAULT 'awaiting_transfer',
    payer_name text,
    transfer_ref text,
    paid_at timestamptz,
    claimed_at timestamptz,
    decided_by text,
    decided_at timestamptz,
    decision_note text NOT NULL DEFAULT '',
    worldfirst_settlement_id text,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    expires_at timestamptz NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS formula_wf_orders_user ON formula_worldfirst_orders (user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS formula_wf_orders_state ON formula_worldfirst_orders (state, created_at DESC)`,

  /* دفتر حركات الرصيد غير القابل للتعديل — يمنع التكرار المزدوج عبر فهرس عدم التكرار الجزئي */
  `CREATE TABLE IF NOT EXISTS formula_credit_ledger (
    id text PRIMARY KEY,
    user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    delta integer NOT NULL,
    balance_after integer NOT NULL CHECK (balance_after >= 0),
    reason text NOT NULL,
    ref_id text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `CREATE INDEX IF NOT EXISTS formula_credit_ledger_user ON formula_credit_ledger (user_id, created_at DESC)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS formula_credit_ledger_idem ON formula_credit_ledger (user_id, reason, ref_id) WHERE ref_id <> ''`,

  /* ─── Admin Intelligence ─── */
  `CREATE TABLE IF NOT EXISTS inventory_items (
    id text PRIMARY KEY,
    material_id text REFERENCES materials(id) ON DELETE SET NULL,
    name text NOT NULL,
    unit text NOT NULL DEFAULT 'g',
    qty_on_hand numeric NOT NULL DEFAULT 0,
    min_level numeric NOT NULL DEFAULT 0,
    safety_stock numeric NOT NULL DEFAULT 0,
    updated_by text REFERENCES users(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,

  `CREATE TABLE IF NOT EXISTS inventory_movements (
    id text PRIMARY KEY,
    item_id text NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    delta numeric NOT NULL,
    reason text NOT NULL DEFAULT 'adjust',
    ref text NOT NULL DEFAULT '',
    created_by text REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `CREATE INDEX IF NOT EXISTS inventory_movements_item ON inventory_movements (item_id, created_at DESC)`,

  /* مقترح شراء بحالة موافقة — لا يُنفَّذ تلقائيًا أبدًا */
  `CREATE TABLE IF NOT EXISTS procurement_plans (
    id text PRIMARY KEY,
    item_id text NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    proposed_qty numeric NOT NULL,
    reason jsonb NOT NULL DEFAULT '{}',
    status text NOT NULL DEFAULT 'pending',
    decided_by text REFERENCES users(id) ON DELETE SET NULL,
    decided_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `CREATE INDEX IF NOT EXISTS procurement_plans_status ON procurement_plans (status, created_at DESC)`,

  /* أي تغيير سعر = قرار موثّق بموافقة — لا تعديل تلقائي */
  `CREATE TABLE IF NOT EXISTS pricing_rules (
    id text PRIMARY KEY,
    product_ref text NOT NULL,
    proposed_price numeric NOT NULL,
    currency text NOT NULL DEFAULT 'EGP',
    status text NOT NULL DEFAULT 'pending',
    decided_by text REFERENCES users(id) ON DELETE SET NULL,
    decided_at timestamptz,
    audit_note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,

  /* مركز القرارات الموحّد: مقترحات قابلة للموافقة/الرفض بهوية ووقت وسبب */
  `CREATE TABLE IF NOT EXISTS decision_proposals (
    id text PRIMARY KEY,
    domain text NOT NULL DEFAULT 'admin',
    kind text NOT NULL,
    payload jsonb NOT NULL DEFAULT '{}',
    expected_impact jsonb NOT NULL DEFAULT '{}',
    status text NOT NULL DEFAULT 'pending',
    decided_by text REFERENCES users(id) ON DELETE SET NULL,
    decided_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  `CREATE INDEX IF NOT EXISTS decision_proposals_status ON decision_proposals (status, created_at DESC)`,
];
