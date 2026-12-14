import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import express from 'express';
import { connectPglite, migrate, type Sql } from '../server/community/db';
import { createCommunity } from '../server/community/router';
import { createAdminIntelligenceRouter } from '../server/intelligence/adminRouter';
import { MIN_SAMPLE_EVENTS } from '../server/intelligence/adminService';

const ADMIN_TOKEN = 'test-admin-secret-token-2026';
const AUTH = { Authorization: `Bearer ${ADMIN_TOKEN}`, 'Content-Type': 'application/json' };

let sql: Sql;
let listener: Server;
let baseUrl = '';

async function startTestApp(customCommunity?: ReturnType<typeof createCommunity>, envOverride?: Record<string, string | undefined>) {
  const app = express();
  app.use(express.json({ limit: '32kb' }));
  const comm = customCommunity ?? createCommunity({ sql, env: { SHAM_DATA_KEY: 'a'.repeat(64) } });
  app.use('/api', createAdminIntelligenceRouter(comm, {
    env: envOverride ?? { SHAM_ADMIN_TOKEN: ADMIN_TOKEN },
    authFailPer15Min: 4,
  }));
  const srv = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const url = `http://127.0.0.1:${(srv.address() as AddressInfo).port}/api/admin/intelligence`;
  return { srv, url };
}

before(async () => {
  sql = await connectPglite();
  await migrate(sql);
  const started = await startTestApp();
  listener = started.srv;
  baseUrl = started.url;
});

after(async () => {
  await new Promise<void>((resolve) => (listener ? listener.close(() => resolve()) : resolve()));
  await sql?.close();
});

test('auth & configuration gates: 503 unset token, 401/429 bad token, 503 unconfigured DB', async () => {
  // 1) رمز إدارة قصير أو غير مضبوط -> 503
  const unset = await startTestApp(undefined, { SHAM_ADMIN_TOKEN: 'short' });
  try {
    const r = await fetch(`${unset.url}/dashboard`);
    assert.equal(r.status, 503);
    const body = await r.json() as { code: string };
    assert.equal(body.code, 'ADMIN_NOT_CONFIGURED');
  } finally {
    await new Promise<void>((r) => unset.srv.close(() => r()));
  }

  // 2) قاعدة بيانات غير مضبوطة -> 503 صريحة بدون أرقام وهمية
  const noDbComm = createCommunity({ env: {} });
  const noDb = await startTestApp(noDbComm, { SHAM_ADMIN_TOKEN: ADMIN_TOKEN });
  try {
    const r = await fetch(`${noDb.url}/dashboard`, { headers: AUTH });
    assert.equal(r.status, 503);
    const body = await r.json() as { code: string };
    assert.equal(body.code, 'INTELLIGENCE_DB_NOT_CONFIGURED');
  } finally {
    await new Promise<void>((r) => noDb.srv.close(() => r()));
  }

  // 3) مصادقة خاطئة -> 401 ثم 429 بعد استنفاد السقف
  const rateApp = await startTestApp(undefined, { SHAM_ADMIN_TOKEN: ADMIN_TOKEN });
  try {
    for (let i = 0; i < 4; i++) {
      const r = await fetch(`${rateApp.url}/dashboard`, { headers: { Authorization: 'Bearer wrong-token-value' } });
      assert.equal(r.status, 401);
    }
    const limited = await fetch(`${rateApp.url}/dashboard`, { headers: { Authorization: 'Bearer wrong-token-value' } });
    assert.equal(limited.status, 429);
  } finally {
    await new Promise<void>((r) => rateApp.srv.close(() => r()));
  }
});

test('sales honesty & sample-size gate (>= 20 paid orders required for forecast)', async () => {
  // طلبان مدفوعان وطلب محجوز غير مدفوع
  await sql.query(
    `INSERT INTO orders (id, number, items, total_charged, margin_egp, charge_currency, status)
     VALUES
       ('ord_p1', 'SH-1001', $1::jsonb, 1200, 300, 'EGP', 'paid'),
       ('ord_p2', 'SH-1002', $2::jsonb, 800, 200, 'EGP', 'paid'),
       ('ord_u1', 'SH-1003', $3::jsonb, 5000, 1500, 'EGP', 'awaiting_payment')`,
    [
      JSON.stringify([{ sku: 'oud-royal', title: 'Oud Royal', qty: 2, price: 600 }]),
      JSON.stringify([{ sku: 'oud-royal', title: 'Oud Royal', qty: 1, price: 600 }, { sku: 'amber-noir', title: 'Amber Noir', qty: 1, price: 200 }]),
      JSON.stringify([{ sku: 'unpaid-ghost', title: 'Ghost Reservation', qty: 10, price: 500 }]),
    ],
  );

  const res1 = await fetch(`${baseUrl}/dashboard`, { headers: AUTH });
  assert.equal(res1.status, 200);
  const d1 = await res1.json() as any;

  assert.equal(d1.sales.totalPaidOrders, 2);
  assert.equal(d1.sales.totalUnconfirmedOrders, 1);
  const egp = d1.sales.byCurrency.find((c: any) => c.currency === 'EGP');
  assert.equal(egp.confirmedRevenue, 2000, 'الإيراد المؤكد يشمل المدفوع فقط');
  assert.equal(egp.confirmedMarginEgp, 500, 'الهامش المؤكد يشمل المدفوع فقط');
  assert.equal(egp.unconfirmedTotal, 5000);
  assert.ok(!d1.sales.topSkus.some((s: any) => s.sku === 'unpaid-ghost'), 'الحجز غير المدفوع لا يدخل في أعلى المبيعات');
  assert.equal(d1.sales.topSkus[0].sku, 'oud-royal');
  assert.equal(d1.sales.topSkus[0].paidUnits, 3);

  // أقل من 20 طلبًا مدفوعًا -> لا تنبؤ كمي
  assert.equal(d1.sales.forecast.status, 'insufficient_sample');
  assert.equal(d1.sales.forecast.dailyPaidOrderRate, null);
  assert.equal(d1.sales.forecast.projectedOrders14d, null);

  // استكمال العينة إلى 20 طلبًا مدفوعًا -> يُفعَّل التنبؤ الحتمي
  for (let i = 3; i <= MIN_SAMPLE_EVENTS; i++) {
    await sql.query(
      `INSERT INTO orders (id, number, items, total_charged, margin_egp, charge_currency, status)
       VALUES ($1, $2, '[]'::jsonb, 100, 25, 'EGP', 'paid')`,
      [`ord_p${i}`, `SH-10${i}`],
    );
  }
  const d2 = await (await fetch(`${baseUrl}/dashboard`, { headers: AUTH })).json() as any;
  assert.equal(d2.sales.forecast.status, 'ready');
  assert.equal(d2.sales.forecast.sampleEvents, 20);
  assert.ok(d2.sales.forecast.dailyPaidOrderRate > 0);
  assert.ok(d2.sales.forecast.projectedOrders14d > 0);
});

test('inventory ledger, negative-stock guard, and >= 20 movement forecast gate', async () => {
  // رفض بدون هوية مسئول
  const noOp = await fetch(`${baseUrl}/inventory/items`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify({ name: 'Ambroxan Pure', unit: 'g', initialQty: 500 }),
  });
  assert.equal(noOp.status, 400);
  assert.equal(((await noOp.json()) as any).code, 'OPERATOR_REQUIRED');

  // إنشاء صنف برصيد 500g وحد أدنى 200g وأمان 100g (عتبة الطلب = 300g)
  const created = await fetch(`${baseUrl}/inventory/items`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify({
      operator: 'أحمد — مدير المعمل',
      id: 'inv_ambroxan',
      name: 'Ambroxan Pure',
      unit: 'g',
      initialQty: 500,
      minLevel: 200,
      safetyStock: 100,
    }),
  });
  assert.equal(created.status, 200);

  // منع السحب بالسالب
  const overDraw = await fetch(`${baseUrl}/inventory/movements`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify({ operator: 'أحمد — مدير المعمل', itemId: 'inv_ambroxan', reason: 'production', delta: -600 }),
  });
  assert.equal(overDraw.status, 400);
  assert.equal(((await overDraw.json()) as any).code, 'NEGATIVE_STOCK');

  // 5 حركات استهلاك (< 20) -> لا تنبؤ نفاد بعد
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`${baseUrl}/inventory/movements`, {
      method: 'POST',
      headers: AUTH,
      body: JSON.stringify({ operator: 'أحمد — مدير المعمل', itemId: 'inv_ambroxan', reason: 'production', delta: -10, ref: `B-${i}` }),
    });
    assert.equal(r.status, 200);
  }
  let dash = await (await fetch(`${baseUrl}/dashboard`, { headers: AUTH })).json() as any;
  let item = dash.inventory.items.find((x: any) => x.id === 'inv_ambroxan');
  assert.equal(item.qtyOnHand, 450);
  assert.equal(item.forecastStatus, 'insufficient_sample');
  assert.equal(item.daysToStockout, null);

  // استكمال 20 حركة استهلاك (إجمالي مستهلك = 200g -> الرصيد يتبقى 300g = تحت الأمان)
  for (let i = 5; i < MIN_SAMPLE_EVENTS; i++) {
    const r = await fetch(`${baseUrl}/inventory/movements`, {
      method: 'POST',
      headers: AUTH,
      body: JSON.stringify({ operator: 'أحمد — مدير المعمل', itemId: 'inv_ambroxan', reason: 'production', delta: -10, ref: `B-${i}` }),
    });
    assert.equal(r.status, 200);
  }
  dash = await (await fetch(`${baseUrl}/dashboard`, { headers: AUTH })).json() as any;
  item = dash.inventory.items.find((x: any) => x.id === 'inv_ambroxan');
  assert.equal(item.qtyOnHand, 300);
  assert.equal(item.health, 'below_safety');
  assert.equal(item.forecastStatus, 'ready');
  assert.ok(item.daysToStockout > 0);
});

test('decision center: idempotent pending generation, human approval with identity+reason, zero auto-execution, immutable after decision', async () => {
  await sql.query(
    `INSERT INTO users (id, handle, name, email_idx, email_enc, pass_hash)
     VALUES ('u_owner', 'owner', 'Owner Account', 'owner@example.com', 'enc', 'scrypt$x')`,
  );

  // 1) مسح المخزون يولّد مقترح توريد pending دون المساس بـ qty_on_hand، وتشغيله ثانيةً لا يكرر المقترح
  const gen1 = await (await fetch(`${baseUrl}/decisions/generate`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify({ operator: 'أحمد — المالك' }),
  })).json() as any;
  assert.equal(gen1.createdCount, 1);

  const gen2 = await (await fetch(`${baseUrl}/decisions/generate`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify({ operator: 'أحمد — المالك' }),
  })).json() as any;
  assert.equal(gen2.createdCount, 0);
  assert.equal(gen2.skippedExistingCount, 1);

  const proposalId = gen1.proposalIds[0] as string;

  // 2) إنشاء مقترح تسعير يدوي يبدأ pending
  const pricingRes = await fetch(`${baseUrl}/decisions`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify({
      operator: 'أحمد — المالك',
      kind: 'pricing',
      productRef: 'oud-royal',
      proposedPrice: 690,
      currency: 'EGP',
      reason: 'ارتفاع تكلفة دهن العود الخام بنسبة ١٢٪ في الفاتورة الأخيرة',
    }),
  });
  assert.equal(pricingRes.status, 200);
  const pricingBody = await pricingRes.json() as any;
  assert.equal(pricingBody.status, 'pending');

  // 3) رفض الاعتماد بدون سبب أو بدون اسم مسئول
  const noReason = await fetch(`${baseUrl}/decisions/${proposalId}/decide`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify({ decision: 'approved', operator: 'أحمد — المالك', reason: '' }),
  });
  assert.equal(noReason.status, 400);
  assert.equal(((await noReason.json()) as any).code, 'REASON_REQUIRED');

  // 4) اعتماد بشري مكتمل: يحدّث القرار وخطة الشراء ويسجل في audit ولا يغيّر رصيد المخزون تلقائيًا
  const approved = await fetch(`${baseUrl}/decisions/${proposalId}/decide`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify({
      decision: 'approved',
      operator: 'أحمد — المالك',
      userId: 'u_owner',
      reason: 'تمت مراجعة عرض سعر المورد واعتماد طلب الشراء للتنفيذ اليدوي',
    }),
  });
  assert.equal(approved.status, 200);
  const approvedBody = await approved.json() as any;
  assert.equal(approvedBody.status, 'approved');
  assert.equal(approvedBody.executionMode, 'manual_after_approval');

  // تحقق حاسم: رصيد المخزون لم يتغير تلقائيًا بمجرد الموافقة!
  const [invAfter] = await sql.query<{ qty_on_hand: string }>(`SELECT qty_on_hand FROM inventory_items WHERE id = 'inv_ambroxan'`);
  assert.equal(Number(invAfter.qty_on_hand), 300, 'اعتماد الشراء لا يضيف مخزونًا وهميًا قبل الاستلام الفعلي');

  const [planAfter] = await sql.query<{ status: string; decided_by: string }>(`SELECT status, decided_by FROM procurement_plans LIMIT 1`);
  assert.equal(planAfter.status, 'approved');
  assert.equal(planAfter.decided_by, 'u_owner');

  // 5) منع تعديل القرار بعد حسمه (409 ALREADY_DECIDED)
  const twice = await fetch(`${baseUrl}/decisions/${proposalId}/decide`, {
    method: 'POST',
    headers: AUTH,
    body: JSON.stringify({
      decision: 'rejected',
      operator: 'أحمد — المالك',
      reason: 'محاولة تغيير قرار بعد اعتماده',
    }),
  });
  assert.equal(twice.status, 409);
  assert.equal(((await twice.json()) as any).code, 'ALREADY_DECIDED');

  // 6) التحقق من سجل التدقيق
  const dash = await (await fetch(`${baseUrl}/dashboard`, { headers: AUTH })).json() as any;
  assert.ok(dash.audit.some((a: any) => a.action === 'intelligence.decision.approved' && a.target === proposalId));
  assert.equal(dash.decisions.approvedCount, 1);
  assert.equal(dash.decisions.pendingCount, 1); // مقترح التسعير ما يزال pending
});
