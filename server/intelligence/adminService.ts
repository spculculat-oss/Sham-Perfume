/**
 * SHAM ADMIN INTELLIGENCE — طبقة الخدمة الحتمية (المرحلة 6).
 *
 * مبادئ حاكمة من البريف ووثيقة المرحلة 0:
 *  1. القراءة صادقة: الطلبات غير المدفوعة ليست إيرادًا مؤكدًا أبدًا.
 *  2. عتبة العينة الإحصائية: لا يُنتَج أي تنبؤ كمي (مبيعات أو نفاد مخزون) بأقل من 20 حدثًا مؤكدًا.
 *  3. لا تنفيذ تلقائي إطلاقًا: مقترحات الشراء وتعديل الأسعار وقرارات الإدارة تبدأ `pending`،
 *     وحتى بعد اعتمادها بشريًا توثَّق كقرار معتمَد للتنفيذ اليدوي دون تحريك مخزون أو تغيير سعر أو إرسال أمر شراء.
 *  4. هوية المعتمِد والسبب وسجل التدقيق (`audit`) إجبارية لكل كتابة أو قرار.
 */
import { randomUUID } from 'node:crypto';
import type { Sql } from '../community/db';
import type { FinanceService } from '../finance/service';
import { COST_KINDS } from '../finance/report';

export const MIN_SAMPLE_EVENTS = 20;
export const REORDER_HORIZON_DAYS = 14;
export const FORECAST_WINDOW_DAYS = 30;

export type InventoryHealth = 'healthy' | 'below_safety' | 'below_min' | 'out_of_stock';
export type ForecastStatus = 'ready' | 'insufficient_sample';
export type MovementReason = 'purchase' | 'production' | 'adjust' | 'loss';
export type ProposalKind = 'procurement' | 'pricing' | 'reorder' | 'batch' | 'custom';
export type ProposalStatus = 'pending' | 'approved' | 'rejected';

const ALLOWED_UNITS = new Set(['g', 'kg', 'ml', 'L', 'pcs']);
const ALLOWED_MOVEMENT_REASONS = new Set<MovementReason>(['purchase', 'production', 'adjust', 'loss']);
const ALLOWED_PROPOSAL_KINDS = new Set<ProposalKind>(['procurement', 'pricing', 'reorder', 'batch', 'custom']);
const SECRET_OR_CARD_RE = /\d{13,}|sk_(live|test)_|-----BEGIN|\bBearer\s|password\s*[:=]|secret\s*[:=]/i;
const EMAIL_RE = /[\w.+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/;

export class AdminIntelligenceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AdminIntelligenceError';
  }
}

const bad = (code: string, message: string, status = 400): never => {
  throw new AdminIntelligenceError(status, code, message);
};

/** يتحقق من هوية المشغّل/المعتمِد البشري (إجبارية — تعالج فجوة R3 في رمز الإدارة المشترك). */
export function requireOperator(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f]/g, ' ').trim() : '';
  if (s.length < 2 || s.length > 80) {
    bad('OPERATOR_REQUIRED', 'اكتب اسم المسئول أو المشغّل المعتمِد (حرفان إلى 80 حرفًا) لتوثيق العملية في سجل التدقيق.');
  }
  if (SECRET_OR_CARD_RE.test(s) || EMAIL_RE.test(s)) {
    bad('INVALID_OPERATOR', 'اكتب اسم المسئول أو لقبه الوظيفي فقط — بدون بريد إلكتروني أو مفاتيح سرية.');
  }
  return s;
}

/** يتحقق من سبب القرار البشري قبل الموافقة أو الرفض. */
export function requireReason(raw: unknown, label = 'سبب القرار'): string {
  const s = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f]/g, ' ').trim() : '';
  if (s.length < 3 || s.length > 240) {
    bad('REASON_REQUIRED', `${label} إجباري (3 إلى 240 حرفًا) لتوثيق المبرر في سجل التدقيق.`);
  }
  if (SECRET_OR_CARD_RE.test(s)) {
    bad('INVALID_REASON', `${label} لا يجوز أن يحتوي على مفاتيح أو أرقام بطاقات.`);
  }
  return s;
}

function cleanLabel(raw: unknown, field: string, max = 100): string {
  const s = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f]/g, ' ').trim() : '';
  if (!s || s.length > max) bad('INVALID_INPUT', `حقل «${field}» مطلوب وبحد أقصى ${max} حرفًا.`);
  if (SECRET_OR_CARD_RE.test(s)) bad('INVALID_INPUT', `حقل «${field}» يحتوي على نص غير مسموح.`);
  return s;
}

function cleanNonNegNumber(raw: unknown, field: string, max = 1e9): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > max) {
    bad('INVALID_INPUT', `حقل «${field}» يجب أن يكون رقمًا غير سالب (0 إلى ${max}).`);
  }
  return n;
}

function cleanPositiveNumber(raw: unknown, field: string, max = 1e9): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > max) {
    bad('INVALID_INPUT', `حقل «${field}» يجب أن يكون رقمًا أكبر من صفر.`);
  }
  return n;
}

async function resolveVerifiedUserId(sql: Sql, candidate: unknown): Promise<string | null> {
  const id = typeof candidate === 'string' ? candidate.trim() : '';
  if (!id || id.length > 80) return null;
  const rows = await sql.query<{ id: string }>(`SELECT id FROM users WHERE id = $1 LIMIT 1`, [id]);
  return rows[0]?.id ?? null;
}

async function writeAudit(sql: Sql, actor: string, action: string, target: string, detail: Record<string, unknown>): Promise<void> {
  await sql.query(
    `INSERT INTO audit (actor, action, target, detail) VALUES ($1, $2, $3, $4)`,
    [actor.slice(0, 120), action, target.slice(0, 120), JSON.stringify(detail).slice(0, 1000)],
  );
}

export function classifyInventoryHealth(qtyOnHand: number, minLevel: number, safetyStock: number): InventoryHealth {
  if (qtyOnHand <= 0) return 'out_of_stock';
  if (qtyOnHand <= minLevel) return 'below_min';
  if (qtyOnHand <= minLevel + safetyStock) return 'below_safety';
  return 'healthy';
}

/* ─────────────────────────────── واجهات القراءة ─────────────────────────────── */

export interface CurrencySalesRow {
  currency: string;
  paidOrders: number;
  confirmedRevenue: number;
  confirmedMarginEgp: number;
  unconfirmedOrders: number;
  unconfirmedTotal: number;
}

export interface TopSkuRow {
  sku: string;
  title: string;
  paidUnits: number;
  confirmedRevenue: number;
}

export interface SalesForecastSummary {
  status: ForecastStatus;
  sampleEvents: number;
  minRequired: number;
  windowDays: number;
  dailyPaidOrderRate: number | null;
  projectedOrders14d: number | null;
  messageAr: string;
}

export interface FinanceLedgerSummary {
  available: boolean;
  persistent: boolean;
  storageKind: string;
  liveSaleEntries: number;
  liveCostEntries: number;
}

export interface InventoryItemView {
  id: string;
  materialId: string | null;
  name: string;
  unit: string;
  qtyOnHand: number;
  minLevel: number;
  safetyStock: number;
  reorderThreshold: number;
  health: InventoryHealth;
  consumptionEvents30d: number;
  consumedQty30d: number;
  forecastStatus: ForecastStatus;
  avgDailyUse: number | null;
  daysToStockout: number | null;
  daysToMinLevel: number | null;
  needsReorder: boolean;
  updatedAt: string;
}

export interface DecisionProposalView {
  id: string;
  domain: string;
  kind: string;
  status: ProposalStatus;
  payload: Record<string, unknown>;
  expectedImpact: Record<string, unknown>;
  decidedByUserId: string | null;
  operator: string | null;
  decisionReason: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface AuditEntryView {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: Record<string, unknown> | string;
  createdAt: string;
}

export interface AdminIntelligenceDashboard {
  generatedAt: string;
  minSampleEvents: number;
  reorderHorizonDays: number;
  advisoryNoticeAr: string;
  sales: {
    totalPaidOrders: number;
    totalUnconfirmedOrders: number;
    byCurrency: CurrencySalesRow[];
    topSkus: TopSkuRow[];
    forecast: SalesForecastSummary;
    financeLedger: FinanceLedgerSummary;
  };
  inventory: {
    totalItems: number;
    outOfStockCount: number;
    belowMinCount: number;
    belowSafetyCount: number;
    items: InventoryItemView[];
  };
  decisions: {
    pendingCount: number;
    approvedCount: number;
    rejectedCount: number;
    proposals: DecisionProposalView[];
  };
  audit: AuditEntryView[];
}

function parseJsonObject(v: unknown): Record<string, unknown> {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
  if (typeof v === 'string') {
    try {
      const parsed = JSON.parse(v);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch { /* ignore */ }
  }
  return {};
}

/** قراءة لوحة ذكاء الإدارة الكاملة — قراءة فقط، لا تكتب أي صف. */
export async function getAdminIntelligenceDashboard(
  sql: Sql,
  options: { finance?: FinanceService; now?: () => number } = {},
): Promise<AdminIntelligenceDashboard> {
  const nowMs = options.now ? options.now() : Date.now();
  const windowSinceIso = new Date(nowMs - FORECAST_WINDOW_DAYS * 86_400_000).toISOString();

  // 1) المبيعات والربحية من جدول orders (فصل صارم بين المدفوع وغير المؤكد)
  const currencyRows = await sql.query<{
    currency: string;
    paid_orders: number | string;
    confirmed_revenue: number | string;
    confirmed_margin_egp: number | string;
    unconfirmed_orders: number | string;
    unconfirmed_total: number | string;
  }>(
    `SELECT
       charge_currency AS currency,
       COUNT(*) FILTER (WHERE status = 'paid')::int AS paid_orders,
       COALESCE(SUM(total_charged) FILTER (WHERE status = 'paid'), 0) AS confirmed_revenue,
       COALESCE(SUM(margin_egp) FILTER (WHERE status = 'paid'), 0) AS confirmed_margin_egp,
       COUNT(*) FILTER (WHERE status <> 'paid')::int AS unconfirmed_orders,
       COALESCE(SUM(total_charged) FILTER (WHERE status <> 'paid'), 0) AS unconfirmed_total
     FROM orders
     GROUP BY charge_currency
     ORDER BY confirmed_revenue DESC, currency ASC`,
  );

  const byCurrency: CurrencySalesRow[] = currencyRows.map((r) => ({
    currency: String(r.currency || 'EGP'),
    paidOrders: Number(r.paid_orders || 0),
    confirmedRevenue: Number(Number(r.confirmed_revenue || 0).toFixed(2)),
    confirmedMarginEgp: Number(Number(r.confirmed_margin_egp || 0).toFixed(2)),
    unconfirmedOrders: Number(r.unconfirmed_orders || 0),
    unconfirmedTotal: Number(Number(r.unconfirmed_total || 0).toFixed(2)),
  }));

  const totalPaidOrders = byCurrency.reduce((s, r) => s + r.paidOrders, 0);
  const totalUnconfirmedOrders = byCurrency.reduce((s, r) => s + r.unconfirmedOrders, 0);

  // نافذة الـ30 يومًا للطلبات المدفوعة + استخراج أعلى الأصناف من الطلبات المدفوعة فقط
  const paidRecentRows = await sql.query<{ items: unknown; created_at: string }>(
    `SELECT items, created_at FROM orders WHERE status = 'paid' ORDER BY created_at DESC LIMIT 500`,
  );
  const skuMap = new Map<string, TopSkuRow>();
  let paidInWindow = 0;
  const windowSinceMs = Date.parse(windowSinceIso);
  for (const row of paidRecentRows) {
    const createdMs = Date.parse(String(row.created_at || ''));
    if (Number.isFinite(createdMs) && createdMs >= windowSinceMs) paidInWindow++;
    const items = Array.isArray(row.items)
      ? row.items
      : typeof row.items === 'string'
        ? (() => { try { const p = JSON.parse(row.items); return Array.isArray(p) ? p : []; } catch { return []; } })()
        : [];
    for (const rawItem of items) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const it = rawItem as Record<string, unknown>;
      const sku = String(it.sku || it.id || '').trim();
      if (!sku) continue;
      const qty = Math.max(0, Number(it.qty ?? it.quantity ?? 1) || 0);
      const unitPrice = Math.max(0, Number(it.price ?? it.unitPrice ?? 0) || 0);
      const lineTotal = Math.max(0, Number(it.lineTotal ?? unitPrice * qty) || 0);
      const prev = skuMap.get(sku) || { sku, title: String(it.title || it.name || sku), paidUnits: 0, confirmedRevenue: 0 };
      prev.paidUnits += qty;
      prev.confirmedRevenue = Number((prev.confirmedRevenue + lineTotal).toFixed(2));
      skuMap.set(sku, prev);
    }
  }
  const topSkus = [...skuMap.values()]
    .sort((a, b) => b.paidUnits - a.paidUnits || b.confirmedRevenue - a.confirmedRevenue)
    .slice(0, 10);

  // عتبة العينة ≥ 20 حدثًا مؤكدًا للتنبؤ بالمبيعات
  let salesForecast: SalesForecastSummary;
  if (paidInWindow >= MIN_SAMPLE_EVENTS) {
    const dailyRate = paidInWindow / FORECAST_WINDOW_DAYS;
    salesForecast = {
      status: 'ready',
      sampleEvents: paidInWindow,
      minRequired: MIN_SAMPLE_EVENTS,
      windowDays: FORECAST_WINDOW_DAYS,
      dailyPaidOrderRate: Number(dailyRate.toFixed(3)),
      projectedOrders14d: Number((dailyRate * REORDER_HORIZON_DAYS).toFixed(1)),
      messageAr: `تنبؤ مبني على ${paidInWindow} طلبًا مدفوعًا خلال آخر ${FORECAST_WINDOW_DAYS} يومًا (معدل خطي بسيط قابل للمراجعة).`,
    };
  } else {
    salesForecast = {
      status: 'insufficient_sample',
      sampleEvents: paidInWindow,
      minRequired: MIN_SAMPLE_EVENTS,
      windowDays: FORECAST_WINDOW_DAYS,
      dailyPaidOrderRate: null,
      projectedOrders14d: null,
      messageAr: `العينة غير كافية للتنبؤ الكمي بالمبيعات (${paidInWindow} من أصل ${MIN_SAMPLE_EVENTS} طلبًا مدفوعًا مطلوبًا خلال ${FORECAST_WINDOW_DAYS} يومًا).`,
    };
  }

  // ملخص الدفتر المالي الاختياري (أمين شاهين) مع أمانة حالة الديمومة (يعالج R6)
  let financeLedger: FinanceLedgerSummary = {
    available: false,
    persistent: false,
    storageKind: 'none',
    liveSaleEntries: 0,
    liveCostEntries: 0,
  };
  if (options.finance) {
    const entries = await options.finance.store.list('financeEntries');
    const live = entries.filter((e) => e.mode === 'live');
    financeLedger = {
      available: true,
      persistent: options.finance.persistent,
      storageKind: options.finance.store.kind,
      liveSaleEntries: live.filter((e) => e.kind === 'sale').length,
      liveCostEntries: live.filter((e) => COST_KINDS.includes(e.kind)).length,
    };
  }

  // 2) المخزون وحركات الاستهلاك خلال 30 يومًا
  const itemRows = await sql.query<{
    id: string;
    material_id: string | null;
    name: string;
    unit: string;
    qty_on_hand: number | string;
    min_level: number | string;
    safety_stock: number | string;
    updated_at: string;
    consumption_events: number | string;
    consumed_qty: number | string;
  }>(
    `SELECT
       i.id,
       i.material_id,
       i.name,
       i.unit,
       i.qty_on_hand,
       i.min_level,
       i.safety_stock,
       i.updated_at,
       COUNT(m.id) FILTER (WHERE m.delta < 0 AND m.created_at >= $1)::int AS consumption_events,
       COALESCE(SUM(ABS(m.delta)) FILTER (WHERE m.delta < 0 AND m.created_at >= $1), 0) AS consumed_qty
     FROM inventory_items i
     LEFT JOIN inventory_movements m ON m.item_id = i.id
     GROUP BY i.id
     ORDER BY i.name ASC`,
    [windowSinceIso],
  );

  let outOfStockCount = 0;
  let belowMinCount = 0;
  let belowSafetyCount = 0;

  const items: InventoryItemView[] = itemRows.map((r) => {
    const qtyOnHand = Number(r.qty_on_hand || 0);
    const minLevel = Number(r.min_level || 0);
    const safetyStock = Number(r.safety_stock || 0);
    const reorderThreshold = Number((minLevel + safetyStock).toFixed(4));
    const health = classifyInventoryHealth(qtyOnHand, minLevel, safetyStock);
    if (health === 'out_of_stock') outOfStockCount++;
    else if (health === 'below_min') belowMinCount++;
    else if (health === 'below_safety') belowSafetyCount++;

    const consumptionEvents30d = Number(r.consumption_events || 0);
    const consumedQty30d = Number(Number(r.consumed_qty || 0).toFixed(4));
    const forecastReady = consumptionEvents30d >= MIN_SAMPLE_EVENTS && consumedQty30d > 0;
    const avgDailyUse = forecastReady ? Number((consumedQty30d / FORECAST_WINDOW_DAYS).toFixed(4)) : null;
    const daysToStockout = avgDailyUse && avgDailyUse > 0
      ? Number(Math.max(0, qtyOnHand / avgDailyUse).toFixed(1))
      : null;
    const daysToMinLevel = avgDailyUse && avgDailyUse > 0
      ? Number(Math.max(0, (qtyOnHand - minLevel) / avgDailyUse).toFixed(1))
      : null;
    const needsReorder = health !== 'healthy' || (daysToMinLevel !== null && daysToMinLevel <= REORDER_HORIZON_DAYS);

    return {
      id: r.id,
      materialId: r.material_id,
      name: r.name,
      unit: r.unit,
      qtyOnHand,
      minLevel,
      safetyStock,
      reorderThreshold,
      health,
      consumptionEvents30d,
      consumedQty30d,
      forecastStatus: forecastReady ? 'ready' : 'insufficient_sample',
      avgDailyUse,
      daysToStockout,
      daysToMinLevel,
      needsReorder,
      updatedAt: String(r.updated_at || ''),
    };
  });

  // 3) مركز القرارات الموحّد
  const decisionCounts = await sql.query<{ status: string; n: number | string }>(
    `SELECT status, COUNT(*)::int AS n FROM decision_proposals GROUP BY status`,
  );
  const countByStatus = new Map(decisionCounts.map((r) => [String(r.status), Number(r.n || 0)]));

  const proposalRows = await sql.query<{
    id: string;
    domain: string;
    kind: string;
    status: string;
    payload: unknown;
    expected_impact: unknown;
    decided_by: string | null;
    decided_at: string | null;
    created_at: string;
  }>(
    `SELECT id, domain, kind, status, payload, expected_impact, decided_by, decided_at, created_at
     FROM decision_proposals
     ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END ASC, created_at DESC
     LIMIT 100`,
  );

  const proposals: DecisionProposalView[] = proposalRows.map((r) => {
    const payload = parseJsonObject(r.payload);
    const decisionMeta = parseJsonObject(payload.decisionMeta);
    const status = (r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending') as ProposalStatus;
    return {
      id: r.id,
      domain: r.domain,
      kind: r.kind,
      status,
      payload,
      expectedImpact: parseJsonObject(r.expected_impact),
      decidedByUserId: r.decided_by,
      operator: typeof decisionMeta.operator === 'string'
        ? decisionMeta.operator
        : typeof payload.proposedBy === 'string' && status === 'pending'
          ? null
          : null,
      decisionReason: typeof decisionMeta.reason === 'string' ? decisionMeta.reason : null,
      decidedAt: r.decided_at ? String(r.decided_at) : null,
      createdAt: String(r.created_at || ''),
    };
  });

  // 4) سجل التدقيق الخاص بذكاء الإدارة
  const auditRows = await sql.query<{
    id: string | number;
    actor: string;
    action: string;
    target: string;
    detail: string;
    created_at: string;
  }>(
    `SELECT id, actor, action, target, detail, created_at
     FROM audit
     WHERE action LIKE 'intelligence.%'
     ORDER BY id DESC
     LIMIT 50`,
  );

  const audit: AuditEntryView[] = auditRows.map((r) => {
    let detail: Record<string, unknown> | string = r.detail || '';
    try {
      const parsed = JSON.parse(r.detail);
      if (parsed && typeof parsed === 'object') detail = parsed as Record<string, unknown>;
    } catch { /* keep string */ }
    return {
      id: String(r.id),
      actor: r.actor,
      action: r.action,
      target: r.target,
      detail,
      createdAt: String(r.created_at || ''),
    };
  });

  return {
    generatedAt: new Date(nowMs).toISOString(),
    minSampleEvents: MIN_SAMPLE_EVENTS,
    reorderHorizonDays: REORDER_HORIZON_DAYS,
    advisoryNoticeAr:
      'مركز القرارات استشاري وموثَّق: اعتماد أي مقترح يوثّق الموافقة البشرية في سجل التدقيق فقط، ولا يُنفّذ أمر شراء أو تعديل سعر أو حركة مخزون تلقائيًا.',
    sales: {
      totalPaidOrders,
      totalUnconfirmedOrders,
      byCurrency,
      topSkus,
      forecast: salesForecast,
      financeLedger,
    },
    inventory: {
      totalItems: items.length,
      outOfStockCount,
      belowMinCount,
      belowSafetyCount,
      items,
    },
    decisions: {
      pendingCount: countByStatus.get('pending') || 0,
      approvedCount: countByStatus.get('approved') || 0,
      rejectedCount: countByStatus.get('rejected') || 0,
      proposals,
    },
    audit,
  };
}

/* ─────────────────────────────── عمليات المخزون المضبوطة ─────────────────────────────── */

export async function upsertInventoryItem(sql: Sql, raw: unknown): Promise<{ itemId: string; created: boolean }> {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const operator = requireOperator(b.operator);
  const name = cleanLabel(b.name, 'اسم الخامة/الصنف', 80);
  const unit = String(b.unit || 'g').trim();
  if (!ALLOWED_UNITS.has(unit)) {
    bad('INVALID_INPUT', 'الوحدة يجب أن تكون إحدى القيم: g, kg, ml, L, pcs.');
  }
  const minLevel = cleanNonNegNumber(b.minLevel ?? 0, 'الحد الأدنى');
  const safetyStock = cleanNonNegNumber(b.safetyStock ?? 0, 'مخزون الأمان');
  const initialQty = b.initialQty !== undefined && b.initialQty !== '' ? cleanNonNegNumber(b.initialQty, 'الرصيد الافتتاحي') : 0;
  const requestedId = typeof b.id === 'string' && b.id.trim() ? b.id.trim() : '';
  if (requestedId && !/^[\w.-]{2,64}$/.test(requestedId)) {
    bad('INVALID_INPUT', 'معرّف الصنف يحتوي على رموز غير صالحة.');
  }

  return sql.tx(async (tx) => {
    const userId = await resolveVerifiedUserId(tx, b.userId);
    const actor = userId ? `${operator} (${userId})` : operator;

    if (requestedId) {
      const existing = await tx.query<{ id: string }>(`SELECT id FROM inventory_items WHERE id = $1 FOR UPDATE`, [requestedId]);
      if (existing.length > 0) {
        await tx.query(
          `UPDATE inventory_items
             SET name = $2, unit = $3, min_level = $4, safety_stock = $5, updated_by = $6, updated_at = clock_timestamp()
           WHERE id = $1`,
          [requestedId, name, unit, minLevel, safetyStock, userId],
        );
        await writeAudit(tx, actor, 'intelligence.inventory.item_updated', requestedId, { name, unit, minLevel, safetyStock });
        return { itemId: requestedId, created: false };
      }
    }

    const itemId = requestedId || `inv_${randomUUID().slice(0, 12)}`;
    await tx.query(
      `INSERT INTO inventory_items (id, name, unit, qty_on_hand, min_level, safety_stock, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [itemId, name, unit, initialQty, minLevel, safetyStock, userId],
    );
    if (initialQty > 0) {
      await tx.query(
        `INSERT INTO inventory_movements (id, item_id, delta, reason, ref, created_by)
         VALUES ($1, $2, $3, 'adjust', 'opening_balance', $4)`,
        [`mov_${randomUUID().slice(0, 12)}`, itemId, initialQty, userId],
      );
    }
    await writeAudit(tx, actor, 'intelligence.inventory.item_created', itemId, { name, unit, initialQty, minLevel, safetyStock });
    return { itemId, created: true };
  });
}

export async function recordInventoryMovement(
  sql: Sql,
  raw: unknown,
): Promise<{ movementId: string; itemId: string; newQtyOnHand: number }> {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const operator = requireOperator(b.operator);
  const itemId = cleanLabel(b.itemId, 'معرّف الصنف', 64);
  const reason = String(b.reason || '').trim() as MovementReason;
  if (!ALLOWED_MOVEMENT_REASONS.has(reason)) {
    bad('INVALID_INPUT', 'نوع الحركة يجب أن يكون: purchase أو production أو adjust أو loss.');
  }
  const delta = Number(b.delta);
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 1e9) {
    bad('INVALID_INPUT', 'قيمة التغيّر في الكمية (delta) يجب أن تكون رقمًا غير صفري.');
  }
  if ((reason === 'production' || reason === 'loss') && delta > 0) {
    bad('INVALID_INPUT', 'حركات الاستهلاك للإنتاج أو الفاقد يجب أن تكون سالبة (خصم من الرصيد).');
  }
  if (reason === 'purchase' && delta < 0) {
    bad('INVALID_INPUT', 'حركة استلام الشراء الفعلي يجب أن تكون موجبة (إضافة للرصيد).');
  }
  const ref = typeof b.ref === 'string' ? b.ref.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80) : '';

  return sql.tx(async (tx) => {
    const userId = await resolveVerifiedUserId(tx, b.userId);
    const actor = userId ? `${operator} (${userId})` : operator;

    const rows = await tx.query<{ id: string; name: string; qty_on_hand: number | string }>(
      `SELECT id, name, qty_on_hand FROM inventory_items WHERE id = $1 FOR UPDATE`,
      [itemId],
    );
    const item = rows[0];
    if (!item) bad('NOT_FOUND', 'الصنف المطلوب غير موجود في دفتر المخزون.', 404);

    const currentQty = Number(item.qty_on_hand || 0);
    const newQty = Number((currentQty + delta).toFixed(6));
    if (newQty < 0) {
      bad('NEGATIVE_STOCK', `لا يمكن خصم ${Math.abs(delta)} من «${item.name}» لأن الرصيد المتاح هو ${currentQty} فقط.`);
    }

    const movementId = `mov_${randomUUID().slice(0, 12)}`;
    await tx.query(
      `UPDATE inventory_items SET qty_on_hand = $2, updated_by = $3, updated_at = clock_timestamp() WHERE id = $1`,
      [itemId, newQty, userId],
    );
    await tx.query(
      `INSERT INTO inventory_movements (id, item_id, delta, reason, ref, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [movementId, itemId, delta, reason, ref, userId],
    );
    await writeAudit(tx, actor, 'intelligence.inventory.movement', itemId, {
      movementId, itemName: item.name, delta, previousQty: currentQty, newQty, reason, ref,
    });
    return { movementId, itemId, newQtyOnHand: newQty };
  });
}

/* ─────────────────────────────── مركز القرارات (بلا تنفيذ تلقائي) ─────────────────────────────── */

export async function createDecisionProposal(sql: Sql, raw: unknown): Promise<{ proposalId: string; status: 'pending' }> {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const operator = requireOperator(b.operator);
  const kind = String(b.kind || '').trim() as ProposalKind;
  if (!ALLOWED_PROPOSAL_KINDS.has(kind)) {
    bad('INVALID_INPUT', 'نوع المقترح يجب أن يكون: procurement أو pricing أو reorder أو batch أو custom.');
  }
  const reasonText = requireReason(b.reason, 'سبب المقترح');

  return sql.tx(async (tx) => {
    const userId = await resolveVerifiedUserId(tx, b.userId);
    const actor = userId ? `${operator} (${userId})` : operator;
    const proposalId = `dec_${randomUUID().slice(0, 12)}`;

    if (kind === 'procurement') {
      const itemId = cleanLabel(b.itemId, 'الصنف', 64);
      const proposedQty = cleanPositiveNumber(b.proposedQty, 'الكمية المقترح شراؤها');
      const items = await tx.query<{ id: string; name: string; unit: string; qty_on_hand: number | string }>(
        `SELECT id, name, unit, qty_on_hand FROM inventory_items WHERE id = $1`,
        [itemId],
      );
      const item = items[0];
      if (!item) bad('NOT_FOUND', 'الصنف المرتبط بمقترح الشراء غير موجود.', 404);

      const planId = `proc_${randomUUID().slice(0, 12)}`;
      const reasonJson = { reasonText, proposedBy: operator };
      await tx.query(
        `INSERT INTO procurement_plans (id, item_id, proposed_qty, reason, status)
         VALUES ($1, $2, $3, $4::jsonb, 'pending')`,
        [planId, itemId, proposedQty, JSON.stringify(reasonJson)],
      );
      const payload = {
        procurementPlanId: planId,
        itemId,
        itemName: item.name,
        unit: item.unit,
        currentQty: Number(item.qty_on_hand || 0),
        proposedQty,
        proposedBy: operator,
        reasonText,
      };
      const impact = {
        summaryAr: `شراء مقترح بمقدار ${proposedQty} ${item.unit} من «${item.name}» — ينتظر الموافقة ولا يُنفَّذ تلقائيًا.`,
        qtyAfterManualReceipt: Number((Number(item.qty_on_hand || 0) + proposedQty).toFixed(4)),
      };
      await tx.query(
        `INSERT INTO decision_proposals (id, domain, kind, payload, expected_impact, status)
         VALUES ($1, 'admin', 'procurement', $2::jsonb, $3::jsonb, 'pending')`,
        [proposalId, JSON.stringify(payload), JSON.stringify(impact)],
      );
      await writeAudit(tx, actor, 'intelligence.decision.proposed', proposalId, { kind, planId, itemId, proposedQty });
      return { proposalId, status: 'pending' as const };
    }

    if (kind === 'pricing') {
      const productRef = cleanLabel(b.productRef, 'مرجع المنتج', 80);
      const proposedPrice = cleanPositiveNumber(b.proposedPrice, 'السعر المقترح');
      const currency = String(b.currency || 'EGP').trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) bad('INVALID_INPUT', 'رمز العملة يجب أن يتكون من 3 أحرف لاتينية (مثل EGP أو USD).');

      const ruleId = `prc_${randomUUID().slice(0, 12)}`;
      await tx.query(
        `INSERT INTO pricing_rules (id, product_ref, proposed_price, currency, status, audit_note)
         VALUES ($1, $2, $3, $4, 'pending', $5)`,
        [ruleId, productRef, proposedPrice, currency, reasonText],
      );
      const payload = {
        pricingRuleId: ruleId,
        productRef,
        proposedPrice,
        currency,
        proposedBy: operator,
        reasonText,
      };
      const impact = {
        summaryAr: `تعديل سعر مقترح للمنتج «${productRef}» إلى ${proposedPrice} ${currency} — لا يُغيّر الكتالوج تلقائيًا.`,
      };
      await tx.query(
        `INSERT INTO decision_proposals (id, domain, kind, payload, expected_impact, status)
         VALUES ($1, 'admin', 'pricing', $2::jsonb, $3::jsonb, 'pending')`,
        [proposalId, JSON.stringify(payload), JSON.stringify(impact)],
      );
      await writeAudit(tx, actor, 'intelligence.decision.proposed', proposalId, { kind, ruleId, productRef, proposedPrice, currency });
      return { proposalId, status: 'pending' as const };
    }

    const title = cleanLabel(b.title ?? reasonText, 'عنوان القرار', 120);
    const payload = { title, proposedBy: operator, reasonText };
    const impact = {
      summaryAr: typeof b.expectedImpactAr === 'string' && b.expectedImpactAr.trim()
        ? b.expectedImpactAr.trim().slice(0, 240)
        : `مقترح إداري (${kind}) بانتظار المراجعة البشرية.`,
    };
    await tx.query(
      `INSERT INTO decision_proposals (id, domain, kind, payload, expected_impact, status)
       VALUES ($1, 'admin', $2, $3::jsonb, $4::jsonb, 'pending')`,
      [proposalId, kind, JSON.stringify(payload), JSON.stringify(impact)],
    );
    await writeAudit(tx, actor, 'intelligence.decision.proposed', proposalId, { kind, title });
    return { proposalId, status: 'pending' as const };
  });
}

/**
 * يمسح المخزون ويولّد مقترحات إعادة طلب `pending` للأصناف الحرجة دون تكرار المقترحات المفتوحة،
 * ودون أي شراء تلقائي أو تعديل في `qty_on_hand`.
 */
export async function generateReorderProposals(
  sql: Sql,
  raw: unknown,
  options: { now?: () => number } = {},
): Promise<{ createdCount: number; skippedExistingCount: number; proposalIds: string[] }> {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const operator = requireOperator(b.operator);
  const dashboard = await getAdminIntelligenceDashboard(sql, { now: options.now });
  const candidates = dashboard.inventory.items.filter((it) => it.needsReorder);

  return sql.tx(async (tx) => {
    const userId = await resolveVerifiedUserId(tx, b.userId);
    const actor = userId ? `${operator} (${userId})` : operator;

    const pendingRows = await tx.query<{ payload: unknown }>(
      `SELECT payload FROM decision_proposals WHERE status = 'pending' AND kind IN ('procurement', 'reorder')`,
    );
    const openItemIds = new Set<string>();
    for (const row of pendingRows) {
      const p = parseJsonObject(row.payload);
      if (typeof p.itemId === 'string') openItemIds.add(p.itemId);
    }

    const proposalIds: string[] = [];
    let skippedExistingCount = 0;

    for (const item of candidates) {
      if (openItemIds.has(item.id)) {
        skippedExistingCount++;
        continue;
      }
      const targetLevel = item.minLevel + item.safetyStock * 2;
      const deficit = Math.max(1, Number((targetLevel - item.qtyOnHand).toFixed(4)));
      const proposedQty = item.minLevel === 0 && item.safetyStock === 0 && item.avgDailyUse
        ? Number(Math.max(1, item.avgDailyUse * REORDER_HORIZON_DAYS).toFixed(4))
        : deficit;

      const triggerReason = item.health !== 'healthy'
        ? `الرصيد الحالي (${item.qtyOnHand} ${item.unit}) وصل أو هبط دون عتبة الطلب (${item.reorderThreshold} ${item.unit}).`
        : `توقّع وصول الرصيد إلى الحد الأدنى خلال ${item.daysToMinLevel} يومًا (بناءً على ${item.consumptionEvents30d} حركة استهلاك مؤكدة).`;

      const planId = `proc_${randomUUID().slice(0, 12)}`;
      const proposalId = `dec_${randomUUID().slice(0, 12)}`;

      await tx.query(
        `INSERT INTO procurement_plans (id, item_id, proposed_qty, reason, status)
         VALUES ($1, $2, $3, $4::jsonb, 'pending')`,
        [planId, item.id, proposedQty, JSON.stringify({ triggerReason, generatedBy: operator, forecastStatus: item.forecastStatus })],
      );
      await tx.query(
        `INSERT INTO decision_proposals (id, domain, kind, payload, expected_impact, status)
         VALUES ($1, 'admin', 'procurement', $2::jsonb, $3::jsonb, 'pending')`,
        [
          proposalId,
          JSON.stringify({
            procurementPlanId: planId,
            itemId: item.id,
            itemName: item.name,
            unit: item.unit,
            currentQty: item.qtyOnHand,
            proposedQty,
            proposedBy: operator,
            reasonText: triggerReason,
            autoGeneratedSignal: true,
          }),
          JSON.stringify({
            summaryAr: `مقترح شراء ${proposedQty} ${item.unit} من «${item.name}» — في انتظار الموافقة البشرية.`,
            healthBefore: item.health,
            daysToStockout: item.daysToStockout,
            forecastStatus: item.forecastStatus,
          }),
        ],
      );
      proposalIds.push(proposalId);
      openItemIds.add(item.id);
    }

    await writeAudit(tx, actor, 'intelligence.decision.generated', 'reorder_scan', {
      createdCount: proposalIds.length,
      skippedExistingCount,
      proposalIds,
    });
    return { createdCount: proposalIds.length, skippedExistingCount, proposalIds };
  });
}

/**
 * البتّ البشري في قرار مقترح (`approved` أو `rejected`):
 *  - يتطلب هوية المسئول (`operator`) + سبب مكتوب (`reason`).
 *  - القرارات المعتمدة أو المرفوضة غير قابلة للتعديل لاحقًا (`409 ALREADY_DECIDED`).
 *  - لا يُنفّذ شراءً ولا يُغيّر رصيد المخزون ولا يُعدّل أسعار المتجر تلقائيًا.
 */
export async function decideProposal(
  sql: Sql,
  proposalIdRaw: string,
  raw: unknown,
): Promise<{
  proposalId: string;
  status: 'approved' | 'rejected';
  executionMode: 'manual_after_approval' | 'none';
  messageAr: string;
}> {
  const proposalId = cleanLabel(proposalIdRaw, 'معرّف القرار', 64);
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawDecision = String(b.decision || '').trim();
  const decision: 'approved' | 'rejected' =
    rawDecision === 'approved'
      ? 'approved'
      : rawDecision === 'rejected'
        ? 'rejected'
        : bad('INVALID_DECISION', 'حالة البتّ يجب أن تكون approved (موافقة) أو rejected (رفض).');
  const operator = requireOperator(b.operator);
  const reason = requireReason(b.reason, 'سبب الموافقة أو الرفض');

  return sql.tx(async (tx) => {
    const userId = await resolveVerifiedUserId(tx, b.userId);
    const actor = userId ? `${operator} (${userId})` : operator;

    const rows = await tx.query<{
      id: string;
      kind: string;
      status: string;
      payload: unknown;
    }>(
      `SELECT id, kind, status, payload FROM decision_proposals WHERE id = $1 FOR UPDATE`,
      [proposalId],
    );
    const existing = rows[0];
    if (!existing) bad('NOT_FOUND', 'المقترح المطلوب غير موجود في مركز القرارات.', 404);
    if (existing.status !== 'pending') {
      bad('ALREADY_DECIDED', `تم البتّ في هذا المقترح مسبقًا بحالة (${existing.status}) ولا يمكن تعديل سجل القرار.`, 409);
    }

    const payload = parseJsonObject(existing.payload);
    const decidedAtIso = new Date().toISOString();
    const updatedPayload = {
      ...payload,
      decisionMeta: {
        operator,
        reason,
        userId,
        decidedAt: decidedAtIso,
      },
    };

    await tx.query(
      `UPDATE decision_proposals
         SET status = $2, decided_by = $3, decided_at = clock_timestamp(), payload = $4::jsonb
       WHERE id = $1`,
      [proposalId, decision, userId, JSON.stringify(updatedPayload)],
    );

    if (typeof payload.procurementPlanId === 'string' && payload.procurementPlanId) {
      await tx.query(
        `UPDATE procurement_plans
           SET status = $2, decided_by = $3, decided_at = clock_timestamp()
         WHERE id = $1`,
        [payload.procurementPlanId, decision, userId],
      );
    }
    if (typeof payload.pricingRuleId === 'string' && payload.pricingRuleId) {
      await tx.query(
        `UPDATE pricing_rules
           SET status = $2, decided_by = $3, decided_at = clock_timestamp(),
               audit_note = audit_note || ' | قرار (' || $2 || ' - ' || $4 || '): ' || $5
         WHERE id = $1`,
        [payload.pricingRuleId, decision, userId, operator, reason],
      );
    }

    await writeAudit(
      tx,
      actor,
      decision === 'approved' ? 'intelligence.decision.approved' : 'intelligence.decision.rejected',
      proposalId,
      { kind: existing.kind, reason, procurementPlanId: payload.procurementPlanId ?? null, pricingRuleId: payload.pricingRuleId ?? null },
    );

    return {
      proposalId,
      status: decision,
      executionMode: decision === 'approved' ? 'manual_after_approval' : 'none',
      messageAr:
        decision === 'approved'
          ? 'تم اعتماد القرار وتوثيقه باسم المسئول في سجل التدقيق. التنفيذ الفعلي (أمر الشراء أو استلام البضاعة أو تحديث السعر) يتم يدويًا وفق هذا الاعتماد.'
          : 'تم رفض المقترح وتوثيق السبب في سجل التدقيق دون أي تغيير تشغيلي.',
    };
  });
}
