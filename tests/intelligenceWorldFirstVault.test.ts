import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import express from 'express';
import { WORLDFIRST_WALLETS } from '../src/bank/worldFirstRail';
import { connectPglite, migrate, type Sql } from '../server/community/db';
import { createCommunity, createCommunityRouter } from '../server/community/router';
import { MemoryStore } from '../server/core/store';
import { FinanceService } from '../server/finance/service';
import { WorldFirstRail } from '../server/finance/worldFirstRail';
import { createAdminIntelligenceRouter } from '../server/intelligence/adminRouter';
import { createIntelligenceRouter } from '../server/intelligence/router';

/**
 * SHAM FORMULA INTELLIGENCE — المرحلة 7:
 *  - أرصدة واشتراكات ذكاء التركيبات عبر «بنك شام» ومسار تسوية WorldFirst (بلا Kashier نهائياً).
 *  - الخزنة السحابية المعزولة بـ `owner_id`، والإصدارات غير القابلة للتعديل، وروابط القراءة القابلة للإلغاء الفوري.
 */

const ADMIN_TOKEN = 'worldfirst-admin-secret-token-2026';
const ADMIN_HEADERS = { Authorization: `Bearer ${ADMIN_TOKEN}`, 'Content-Type': 'application/json' };

let sql: Sql;
let listener: Server;
let apiBase = '';
let financeStore: MemoryStore;
let finance: FinanceService;
let tokenAlpha = '';
let tokenBeta = '';

before(async () => {
  sql = await connectPglite();
  await migrate(sql);
  financeStore = new MemoryStore();
  finance = new FinanceService(financeStore, {});

  const comm = createCommunity({ sql, env: { SHAM_DATA_KEY: 'b'.repeat(64) } });
  const app = express();
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', createCommunityRouter(comm, { env: {} }));
  app.use('/api/intelligence', createIntelligenceRouter({ community: comm, finance, env: {} }));
  app.use('/api', createAdminIntelligenceRouter(comm, { env: { SHAM_ADMIN_TOKEN: ADMIN_TOKEN }, finance }));

  listener = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  apiBase = `http://127.0.0.1:${(listener.address() as AddressInfo).port}/api`;

  const regAlpha = await fetch(`${apiBase}/community/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Perfumer Alpha',
      handle: 'perfumer_alpha',
      email: 'alpha@sham-lab.example',
      password: 'AlphaStrongPassword!2026',
      country: 'EG',
    }),
  });
  assert.equal(regAlpha.status, 200);
  tokenAlpha = ((await regAlpha.json()) as { token: string }).token;

  const regBeta = await fetch(`${apiBase}/community/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Perfumer Beta',
      handle: 'perfumer_beta',
      email: 'beta@sham-lab.example',
      password: 'BetaStrongPassword!2026',
      country: 'EG',
    }),
  });
  assert.equal(regBeta.status, 200);
  tokenBeta = ((await regBeta.json()) as { token: string }).token;
});

after(async () => {
  await new Promise<void>((resolve) => (listener ? listener.close(() => resolve()) : resolve()));
  await sql?.close();
});

const memberHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

const simpleSupplierProblem = {
  problem: 'supplier',
  input: {
    requirements: [{
      material: 'Ambroxan',
      requiredQty: 50,
      options: [{ supplier: 'GivaudanDist', price: 4 }, { supplier: 'SymriseDist', price: 5 }],
    }],
  },
};

test('WorldFirst catalog supports all 10 official currencies and rejects non-WorldFirst currencies', async () => {
  for (const w of WORLDFIRST_WALLETS) {
    const res = await fetch(`${apiBase}/intelligence/billing/plans?currency=${w.currency}`);
    assert.equal(res.status, 200);
    const body = await res.json() as any;
    assert.equal(body.ok, true);
    assert.equal(body.visibleBank, 'sham');
    assert.equal(body.settlementInstitution, 'worldfirst');
    assert.equal(body.sendsExternal, false);
    assert.equal(body.transmission, 'blocked');
    assert.equal(body.currency, w.currency);
    assert.equal(body.plans.length, 4);
    for (const p of body.plans) {
      assert.equal(p.currency, w.currency);
      assert.ok(p.amountMinor > 0);
      if (w.currency === 'JPY') assert.ok(!p.amountMajor.includes('.'), 'JPY has 0 decimals');
      else assert.match(p.amountMajor, /^\d+\.\d{2}$/);
    }
  }

  // رفض عملة خارج محافظ WorldFirst العشر عند فتح طلب
  const bad = await fetch(`${apiBase}/intelligence/billing/orders`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify({ planId: 'starter_15', currency: 'EGP' }),
  });
  assert.equal(bad.status, 400);
  const badBody = await bad.json() as any;
  assert.equal(badBody.code, 'INVALID_WORLDFIRST_CURRENCY');
});

test('WorldFirst secret guard blocks IBANs, raw account numbers, private keys, and sent=true', async () => {
  const forbiddenPayloads = [
    { planId: 'starter_15', currency: 'USD', iban: 'GB29NWBK60161331926819' },
    { planId: 'starter_15', currency: 'USD', sent: true },
    { planId: 'starter_15', currency: 'USD', note: 'DE89370400440532013000' },
    { planId: 'starter_15', currency: 'USD', note: 'irak_secret_api_key_123456' },
    { planId: 'starter_15', currency: 'USD', note: '12345678901234' },
  ];

  for (const payload of forbiddenPayloads) {
    const res = await fetch(`${apiBase}/intelligence/billing/orders`, {
      method: 'POST',
      headers: memberHeaders(tokenAlpha),
      body: JSON.stringify(payload),
    });
    assert.equal(res.status, 400);
    const json = await res.json() as any;
    assert.equal(json.code, 'SECRET');
  }
});

test('Optimize enforces login, gives 3 welcome credits, never charges invalid input, and blocks at 0 under concurrency', async () => {
  // 1) بدون تسجيل دخول -> 401
  const noAuth = await fetch(`${apiBase}/intelligence/optimize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(simpleSupplierProblem),
  });
  assert.equal(noAuth.status, 401);
  assert.equal(((await noAuth.json()) as any).code, 'LOGIN_REQUIRED');

  // 2) رصيد الترحيب الأولي = 3
  const w0 = await (await fetch(`${apiBase}/intelligence/billing/wallet`, { headers: memberHeaders(tokenAlpha) })).json() as any;
  assert.equal(w0.creditsRemaining, 3);

  // 3) مدخل غير صالح لا يخصم رصيداً إطلاقاً
  const badOpt = await fetch(`${apiBase}/intelligence/optimize`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify({ problem: 'supplier', input: { requirements: [] } }),
  });
  assert.equal(badOpt.status, 400);
  const wAfterBad = await (await fetch(`${apiBase}/intelligence/billing/wallet`, { headers: memberHeaders(tokenAlpha) })).json() as any;
  assert.equal(wAfterBad.creditsRemaining, 3);

  // 4) استهلاك عملية واحدة -> يتبقى 2، ثم سباق 6 طلبات متزامنة -> ينجح 2 فقط والباقي 402 والرصيد = 0 تماماً
  const run1 = await fetch(`${apiBase}/intelligence/optimize`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify(simpleSupplierProblem),
  });
  assert.equal(run1.status, 200);
  assert.equal(((await run1.json()) as any).wallet.creditsRemaining, 2);

  const race = await Promise.all(
    Array.from({ length: 6 }, () =>
      fetch(`${apiBase}/intelligence/optimize`, {
        method: 'POST',
        headers: memberHeaders(tokenAlpha),
        body: JSON.stringify(simpleSupplierProblem),
      }),
    ),
  );
  const statuses = race.map((r) => r.status);
  assert.equal(statuses.filter((s) => s === 200).length, 2, 'ينجح طلبان فقط بقدر الرصيد المتبقي');
  assert.equal(statuses.filter((s) => s === 402).length, 4, 'الطلبات الزائدة تُرفض بـ 402 CREDITS_REQUIRED');

  const wZero = await (await fetch(`${apiBase}/intelligence/billing/wallet`, { headers: memberHeaders(tokenAlpha) })).json() as any;
  assert.equal(wZero.creditsRemaining, 0);
});

test('WorldFirst claim never auto-credits; admin confirmation credits once (idempotent), queues WorldFirstRail, and Studio Monthly covers runs', async () => {
  // 1) إنشاء طلب باقة المختبر الشهرية (studio_monthly = $29 -> +50 رصيد دائم + 30 يوماً)
  const createRes = await fetch(`${apiBase}/intelligence/billing/orders`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify({ planId: 'studio_monthly', currency: 'USD', receivingRegion: 'SG' }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json() as any;
  const orderId = created.order.id as string;
  assert.match(orderId, /^WFI-/);
  assert.equal(created.order.amountMajor, '29.00');
  assert.equal(created.order.state, 'awaiting_transfer');

  // 2) مستخدم آخر (Beta) لا يستطيع الإبلاغ على طلب Alpha
  const crossClaim = await fetch(`${apiBase}/intelligence/billing/orders/${orderId}/claim`, {
    method: 'POST',
    headers: memberHeaders(tokenBeta),
    body: JSON.stringify({ payerName: 'Beta', transferRef: 'WF-TX-9988' }),
  });
  assert.equal(crossClaim.status, 404);

  // 3) Alpha يرسل إشعار التحويل -> يتحول إلى claimed ولكن الرصيد يبقى 0 والباقة غير مفعلة!
  const claimRes = await fetch(`${apiBase}/intelligence/billing/orders/${orderId}/claim`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify({ payerName: 'Perfumer Alpha LLC', transferRef: 'WF-SG-2026-7741' }),
  });
  assert.equal(claimRes.status, 200);
  const wBeforeConfirm = await (await fetch(`${apiBase}/intelligence/billing/wallet`, { headers: memberHeaders(tokenAlpha) })).json() as any;
  assert.equal(wBeforeConfirm.creditsRemaining, 0, 'لا يُضاف أي رصيد قبل تأكيد المالك في WorldFirst');
  assert.equal(wBeforeConfirm.monthlyActive, false);

  // 4) محاولة تأكيد بدون seenInWorldFirst=true تُرفض بـ 400
  const unverifiedConfirm = await fetch(`${apiBase}/admin/intelligence/billing/orders/${orderId}/confirm`, {
    method: 'POST',
    headers: ADMIN_HEADERS,
    body: JSON.stringify({ seenInWorldFirst: false, operator: 'Owner Ahmed' }),
  });
  assert.equal(unverifiedConfirm.status, 400);

  // 5) تأكيد المسؤول بعد رؤية المبلغ في WorldFirst (مرتان للتأكد من عدم مضاعفة الرصيد!)
  const confirm1 = await fetch(`${apiBase}/admin/intelligence/billing/orders/${orderId}/confirm`, {
    method: 'POST',
    headers: ADMIN_HEADERS,
    body: JSON.stringify({ seenInWorldFirst: true, operator: 'Owner Ahmed', note: 'Verified in WorldFirst SG USD wallet' }),
  });
  assert.equal(confirm1.status, 200);
  const confirm1Body = await confirm1.json() as any;
  assert.equal(confirm1Body.order.state, 'confirmed');
  assert.equal(confirm1Body.order.worldfirstSettlementId, orderId);

  const confirm2 = await fetch(`${apiBase}/admin/intelligence/billing/orders/${orderId}/confirm`, {
    method: 'POST',
    headers: ADMIN_HEADERS,
    body: JSON.stringify({ seenInWorldFirst: true, operator: 'Owner Ahmed' }),
  });
  assert.equal(confirm2.status, 200);
  assert.equal(((await confirm2.json()) as any).alreadyConfirmed, true);

  // التحقق من الرصيد (50 بالضبط وليس 100!) وتفعيل الباقة الشهرية وتسجيل تسوية WorldFirst غير المرسلة (sent=false)
  const wAfter = await (await fetch(`${apiBase}/intelligence/billing/wallet`, { headers: memberHeaders(tokenAlpha) })).json() as any;
  assert.equal(wAfter.creditsRemaining, 50);
  assert.equal(wAfter.monthlyActive, true);

  const rail = new WorldFirstRail(financeStore, () => new Date().toISOString(), {});
  const snap = await rail.snapshot();
  assert.equal(snap.queued, 1);
  assert.equal(snap.sendsExternal, false);
  assert.equal(snap.items[0]?.id, orderId);
  assert.equal(snap.items[0]?.sent, false);

  // 6) تشغيل التحسين مع وجود الباقة الشهرية يسحب من الحصة الشهرية ويترك الرصيد الدائم (50) كما هو!
  const optWithMonthly = await fetch(`${apiBase}/intelligence/optimize`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify(simpleSupplierProblem),
  });
  assert.equal(optWithMonthly.status, 200);
  const optBody = await optWithMonthly.json() as any;
  assert.equal(optBody.wallet.source, 'monthly_pass');
  assert.equal(optBody.wallet.creditsRemaining, 50);
});

test('Cloud Formula Vault enforces strict owner_id isolation, immutable versions, cost stripping on share, and instant revocation', async () => {
  // 1) Alpha يحفظ تركيبة خاصة v1 مع تكلفة سرية للمورد (costPerGram = 12.5)
  const createRes = await fetch(`${apiBase}/intelligence/formulas`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify({
      title: 'Royal Oud Accord',
      notes: 'Macerate 21 days at 16C',
      lines: [
        { name: 'Assam Oud Oil', percentage: 15, costPerGram: 45, role: 'base' },
        { name: 'Bulgarian Rose Otto', percentage: 10, costPerGram: 38, role: 'heart' },
        { name: 'Perfumers Alcohol', percentage: 75, costPerGram: 0.4, role: 'solvent' },
      ],
    }),
  });
  assert.equal(createRes.status, 201);
  const v1 = ((await createRes.json()) as any).item;
  assert.equal(v1.version, 1);
  assert.equal(v1.privacy, 'private');
  assert.equal(v1.shareToken, null);
  assert.equal(v1.lines[0].costPerGram, 45);

  // 2) Beta لا يرى تركيبة Alpha في قائمته، وكل محاولة قراءة/نسخ/مشاركة/حذف تعود 404 FORMULA_NOT_FOUND
  const betaList = await (await fetch(`${apiBase}/intelligence/formulas`, { headers: memberHeaders(tokenBeta) })).json() as any;
  assert.equal(betaList.items.length, 0);

  for (const [method, path, body] of [
    ['GET', `/intelligence/formulas/${v1.id}`, undefined],
    ['POST', `/intelligence/formulas/${v1.id}/versions`, { title: 'Hijack', lines: [{ name: 'X', percentage: 100 }] }],
    ['POST', `/intelligence/formulas/${v1.id}/scenarios`, { goal: 'cost' }],
    ['POST', `/intelligence/formulas/${v1.id}/share`, { enabled: true }],
    ['DELETE', `/intelligence/formulas/${v1.id}`, undefined],
  ] as const) {
    const r = await fetch(`${apiBase}${path}`, {
      method,
      headers: memberHeaders(tokenBeta),
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    assert.equal(r.status, 404, `Beta ${method} ${path} must return 404`);
  }

  // 3) Alpha يحفظ الإصدار الثاني v2 بنسب معدلة -> v1 يبقى محفوظاً دون أي تعديل!
  const v2Res = await fetch(`${apiBase}/intelligence/formulas/${v1.id}/versions`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify({
      title: 'Royal Oud Accord — Intense',
      lines: [
        { name: 'Assam Oud Oil', percentage: 22, costPerGram: 45, role: 'base' },
        { name: 'Bulgarian Rose Otto', percentage: 8, costPerGram: 38, role: 'heart' },
        { name: 'Perfumers Alcohol', percentage: 70, costPerGram: 0.4, role: 'solvent' },
      ],
    }),
  });
  assert.equal(v2Res.status, 201);
  const v2 = ((await v2Res.json()) as any).item;
  assert.equal(v2.version, 2);
  assert.equal(v2.parentVersionId, v1.id);
  assert.equal(v2.versions.length, 2);

  // نتأكد أن v1 لم يُمس نهائياً (نسبة العود لا تزال 15%)
  const v1Reload = await (await fetch(`${apiBase}/intelligence/formulas/${v1.id}`, { headers: memberHeaders(tokenAlpha) })).json() as any;
  assert.equal(v1Reload.item.lines[0].percentage, 15);

  // 4) تفعيل رابط المشاركة للقراءة فقط على v2 -> متاح عبر الرمز بدون كشف owner_id أو أسعار التكلفة، مع ترويسات الخصوصية
  const shareOn = await fetch(`${apiBase}/intelligence/formulas/${v2.id}/share`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify({ enabled: true }),
  });
  assert.equal(shareOn.status, 200);
  const { shareToken } = await shareOn.json() as { shareToken: string };
  assert.ok(shareToken && shareToken.length >= 24);

  const pubRes = await fetch(`${apiBase}/intelligence/shared/${shareToken}`);
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.headers.get('referrer-policy'), 'no-referrer');
  assert.match(pubRes.headers.get('x-robots-tag') || '', /noindex/);
  const pubJson = await pubRes.json() as any;
  assert.equal(pubJson.shared.title, 'Royal Oud Accord — Intense');
  assert.equal(pubJson.shared.readOnly, true);
  assert.equal('ownerId' in pubJson.shared, false);
  assert.equal('costPerGram' in pubJson.shared.lines[0], false, 'أسعار الموردين محجوبة تماماً عن العرض العام');
  assert.match(pubJson.shared.disclaimerAr, /IFRA/);

  // 5) إلغاء الرابط فوراً -> يصبح الرمز غير صالح فوراً (404)
  const shareOff = await fetch(`${apiBase}/intelligence/formulas/${v2.id}/share`, {
    method: 'POST',
    headers: memberHeaders(tokenAlpha),
    body: JSON.stringify({ enabled: false }),
  });
  assert.equal(shareOff.status, 200);

  const afterRevoke = await fetch(`${apiBase}/intelligence/shared/${shareToken}`);
  assert.equal(afterRevoke.status, 404);
});
