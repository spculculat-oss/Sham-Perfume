import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { after, before, test } from 'node:test';
import { createIntelligenceRouter, OPTIMIZE_LIMITS } from '../server/intelligence/router';
import { SOLVER_ENGINE_VERSION } from '../server/intelligence/solver/types';

/**
 * SHAM INTELLIGENCE — اختبارات API التحسين (المرحلة 5): نفس أمثلة المرحلة 3 عبر HTTP،
 * صراحة الحالات (لا إخفاء غير الممكن)، تحقق المدخلات بالعربية، سقفود الحجم، وهامش المعدّل.
 * لا يُختبر هنا أي شراء أو تعديل مخزون — الواجهة حسابية بالكامل.
 */

let base: string;
let listener: import('node:http').Server;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/intelligence', createIntelligenceRouter());
  listener = app.listen(0, '127.0.0.1');
  await new Promise<void>((done) => listener.once('listening', done));
  base = `http://127.0.0.1:${(listener.address() as AddressInfo).port}/api/intelligence`;
});
after(() => { listener?.close(); });

async function post(body: unknown): Promise<{ status: number; json: any }> {
  const res = await fetch(`${base}/optimize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

const supplierAmbroxan = (budget?: number, singleSource?: boolean) => ({
  problem: 'supplier',
  input: {
    requirements: [{
      material: 'Ambroxan', requiredQty: 100,
      options: [{ supplier: 'S1', price: 2 }, { supplier: 'S2', price: 3 }],
    }],
    ...(budget !== undefined ? { budget } : {}),
    ...(singleSource !== undefined ? { singleSource } : {}),
  },
});

const batchFixture = () => ({
  problem: 'batch',
  input: {
    products: [{ name: 'A', profitPerUnit: 5 }, { name: 'B', profitPerUnit: 4 }],
    resources: [
      { name: 'material', perUnitUse: { A: 2, B: 3 }, available: 60 },
      { name: 'machine', perUnitUse: { A: 3, B: 1 }, available: 45 },
    ],
  },
});

test('مشتريات LP عبر HTTP: الأرخص 200 جنيه والقيود المؤثرة ظاهرة في الاستجابة', async () => {
  const { status, json } = await post(supplierAmbroxan());
  assert.equal(status, 200);
  assert.equal(json.ok, true);
  assert.equal(json.engine, SOLVER_ENGINE_VERSION);
  assert.equal(json.problem, 'supplier');
  assert.equal(json.status, 'optimal');
  assert.equal(json.provenOptimal, true);
  assert.equal(json.method, 'two-phase-simplex');
  assert.ok(Math.abs(json.objectiveValue - 200) < 1e-6, `obj=${json.objectiveValue}`);
  assert.ok(Math.abs(json.assignments['qty:Ambroxan:S1'] - 100) < 1e-6);
  assert.ok(json.activeConstraints.includes('demand:Ambroxan'));
  assert.ok(Array.isArray(json.notes) && json.notes.length > 0, 'ملاحظات البناء مُعادَة لقابلية الإنتاج');
  assert.ok(typeof json.messageAr === 'string' && json.messageAr.length > 0);
});

test('ميزانية غير مكافية: حالة infeasible في200 مع رسالة عربية — لا 500 ولا إخفاء', async () => {
  const { status, json } = await post(supplierAmbroxan(150));
  assert.equal(status, 200, 'غير الممكن حالة حل لا عطل خادم');
  assert.equal(json.status, 'infeasible');
  assert.equal(json.objectiveValue, null);
  assert.match(json.messageAr, /لا يوجد حل/);
});

test('مصدر واحد MILP عبر HTTP: 450 مُثبتة بـBranch & Bound', async () => {
  const { status, json } = await post({
    problem: 'supplier',
    input: {
      singleSource: true,
      requirements: [
        { material: 'M1', requiredQty: 100, options: [{ supplier: 'A', price: 2 }, { supplier: 'B', price: 4 }] },
        { material: 'M2', requiredQty: 50, options: [{ supplier: 'C', price: 6 }, { supplier: 'D', price: 5 }] },
      ],
    },
  });
  assert.equal(status, 200);
  assert.equal(json.status, 'optimal');
  assert.equal(json.provenOptimal, true);
  assert.equal(json.method, 'branch-and-bound');
  assert.ok((json.nodes ?? 0) >= 1);
  assert.ok(Math.abs(json.objectiveValue - 450) < 1e-6, `obj=${json.objectiveValue}`);
  assert.equal(json.assignments['src:M1:A'], 1);
  assert.equal(json.assignments['src:M2:D'], 1);
});

test('تخطيط إنتاج عبر HTTP: 105 عند التقاطع وكلا المواردين مؤثران', async () => {
  const { status, json } = await post(batchFixture());
  assert.equal(status, 200);
  assert.equal(json.problem, 'batch');
  assert.equal(json.status, 'optimal');
  assert.ok(Math.abs(json.objectiveValue - 105) < 1e-4, `obj=${json.objectiveValue}`);
  assert.ok(json.activeConstraints.includes('resource:material'));
  assert.ok(json.activeConstraints.includes('resource:machine'));
  assert.ok(Math.abs(json.assignments['qty:A'] - 75 / 7) < 1e-4);
});

test('مدخلات فاسدة تُرفض ب400 ورسالة عربية صريحة', async () => {
  const cases: Array<[unknown, RegExp]> = [
    [{ problem: 'magic', input: {} }, /غير معروف/],
    [{ problem: 'supplier', input: {} }, /input مفقود|متطلبات/],
    [{ problem: 'supplier', input: { requirements: [] } }, /فارغة/],
    [{ problem: 'supplier', input: { requirements: [{ material: 'X', requiredQty: 0, options: [{ supplier: 'S', price: 1 }] }] } }, /موجب/],
    [{ problem: 'supplier', input: { requirements: [{ material: 'X', requiredQty: 10, options: [{ supplier: 'S', price: 'cheap' }] }] } }, /سعر/],
    [{ problem: 'batch', input: { products: [], resources: [] } }, /لا منتجات/],
    [{ problem: 'batch', input: { products: [{ name: 'A', profitPerUnit: 1 }], resources: [{ name: 'r', available: -1, perUnitUse: {} }] } }, /رصيد/],
  ];
  for (const [body, pattern] of cases) {
    const { status, json } = await post(body);
    assert.equal(status, 400, JSON.stringify(body).slice(0, 80));
    assert.equal(json.code, 'INVALID_INPUT');
    assert.match(json.error, pattern);
  }
});

test('سقف الحجم: متطلبات فوق السقف تُرفض TOO_LARGE/INVALID قبل الحل', async () => {
  const requirements = Array.from({ length: OPTIMIZE_LIMITS.requirements + 1 }, (_, i) => ({
    material: `M${i}`, requiredQty: 1,
    options: [{ supplier: 'S', price: 1 }],
  }));
  const { status, json } = await post({ problem: 'supplier', input: { requirements } });
  assert.equal(status, 400);
  assert.match(json.error, /يتجاوز السقف/);

  // مصدر واحد × خيارات كثيرة = متغيرات فوق سقف الحل — TOO_LARGE قبل تشغيل المحلّل.
  const many = Array.from({ length: OPTIMIZE_LIMITS.requirements }, (_, i) => ({
    material: `M${i}`, requiredQty: 1,
    options: Array.from({ length: OPTIMIZE_LIMITS.optionsPerRequirement }, (_, j) => ({ supplier: `S${j}`, price: j })),
  }));
  const heavy = await post({ problem: 'supplier', input: { requirements: many, singleSource: true } });
  assert.equal(heavy.status, 400);
  assert.equal(heavy.json.code, 'TOO_LARGE');
});

test('هامش المعدّل: الطلبات المتتالية تُقابل 429 بعد السقف المعلن', async () => {
  let rateLimited = false;
  // ميزانية السقف المشتركة (نفس IP) — نُرسل حتى نرى 429 بحد أقصى سقف+1 جرّبة بعد ما تبقّى.
  for (let i = 0; i <= OPTIMIZE_LIMITS.perMinute; i += 1) {
    const { status } = await post({ problem: 'nonsense' });
    if (status === 429) { rateLimited = true; break; }
    assert.equal(status, 400, 'قبل حدّ المعدّل تُرفض المدخلات لا الطلب');
  }
  assert.ok(rateLimited, `يجب أن يُقابل طلب الزائد 429 ضمن ${OPTIMIZE_LIMITS.perMinute + 1} محاولة`);
});
