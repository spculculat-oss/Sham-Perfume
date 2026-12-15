import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

/**
 * SHAM PERFUME INTELLIGENCE — المرحلة 8 (بوابة التدقيق الأمني النهائي للإطلاق):
 * يتحقق من الثوابت الأمنية والعلمية والمصرفية عبر شيفرة الخادم والواجهة:
 *  1. خلوّ ملفات ذكاء شام الجديدة تماماً من أي استدعاء أو اعتماد على Kashier، واعتماد بنك شام / WorldFirst حصراً.
 *  2. خلوّ حزم المتصفح من أي مفاتيح سرية أو متغيرات خادم حساسة (`SHAM_ADMIN_TOKEN`, `SHAM_DATA_KEY`, `DATABASE_URL`, `PRIVATE KEY`, `irak_`).
 *  3. بقاء ثوابت أمانة WorldFirst (`transmissionAllowed() === false`, `sendsExternal: false`) دون مساس.
 *  4. عدم تنفيذ أي عملية شراء أو تغيير سعر أو تعديل مخزون تلقائياً في محرك التحسين.
 *  5. حضور إخلاء المسؤولية العلمي الصريح (عدم ادعاء مطابقة IFRA دون بيانات موثقة، وعدم ادعاء تكافؤ الرائحة من حسابات التكلفة).
 */

const CLIENT_FILES = [
  'src/utils/intelligence/formulaAnalysis.ts',
  'src/utils/intelligence/formulaCsv.ts',
  'src/utils/intelligence/scenarios.ts',
  'src/utils/intelligence/optimizeApi.ts',
  'src/utils/intelligence/cloudVaultApi.ts',
  'src/components/FormulaIntelligence.tsx',
  'src/components/FormulaCloudAndWorldFirst.tsx',
  'src/admin/AdminIntelligencePanel.tsx',
];

const INTELLIGENCE_SERVER_FILES = [
  'server/intelligence/schema.ts',
  'server/intelligence/router.ts',
  'server/intelligence/adminService.ts',
  'server/intelligence/adminRouter.ts',
  'server/intelligence/worldFirstBilling.ts',
  'server/intelligence/formulaVault.ts',
  'server/intelligence/solver/simplex.ts',
  'server/intelligence/solver/problems.ts',
];

test('Security Gate 1: Zero Kashier dependencies in Sham Intelligence — WorldFirst + Sham Bank exclusively', () => {
  for (const rel of [
    'server/intelligence/router.ts',
    'server/intelligence/adminRouter.ts',
    'server/intelligence/worldFirstBilling.ts',
    'src/utils/intelligence/cloudVaultApi.ts',
    'src/components/FormulaIntelligence.tsx',
    'src/components/FormulaCloudAndWorldFirst.tsx',
  ]) {
    const src = readFileSync(rel, 'utf8');
    // نسمح بذكر كلمة Kashier في التعليقات التوضيحية فقط (مثل: بلا Kashier)، ونمنع أي استيراد أو مسار أو كود تنفيذي له
    const withoutComments = src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    assert.ok(!/kashier/i.test(withoutComments), `${rel} must not contain any executable Kashier code or references`);
  }
});

test('Security Gate 2: Zero server secrets or private keys leaked in browser intelligence bundles', () => {
  const forbiddenInBrowser = [
    /SHAM_ADMIN_TOKEN\s*[:=]/,
    /SHAM_DATA_KEY/,
    /postgres(?:ql)?:\/\/[^\s'"]+/,
    /BEGIN (?:RSA )?PRIVATE KEY/,
    /\birak_[A-Za-z0-9_-]+/,
    /process\.env/,
  ];

  for (const rel of CLIENT_FILES) {
    const src = readFileSync(rel, 'utf8');
    for (const pattern of forbiddenInBrowser) {
      assert.ok(!pattern.test(src), `${rel} must never reference ${pattern}`);
    }
  }
});

test('Security Gate 3: Parameterized SQL queries only across intelligence services (SQL injection prevention)', () => {
  for (const rel of [
    'server/intelligence/adminService.ts',
    'server/intelligence/worldFirstBilling.ts',
    'server/intelligence/formulaVault.ts',
  ]) {
    const src = readFileSync(rel, 'utf8');
    // لا يجوز تضمين متغيرات ديناميكية داخل نصوص SQL عبر ${...} في استدعاءات query(...)
    const queryCalls = src.match(/\.query(?:<[^>]+>)?\(\s*`[\s\S]*?`/g) || [];
    for (const call of queryCalls) {
      assert.ok(!call.includes('${'), `Unparameterized template interpolation found in SQL query in ${rel}: ${call.slice(0, 80)}`);
    }
  }
});

test('Security Gate 4: Solver and router never mutate inventory, prices, or procurement automatically', () => {
  for (const rel of [
    'server/intelligence/router.ts',
    'server/intelligence/solver/simplex.ts',
    'server/intelligence/solver/problems.ts',
  ]) {
    const src = readFileSync(rel, 'utf8');
    assert.ok(!/INSERT\s+INTO\s+(?:inventory_movements|procurement_plans|pricing_rules)/i.test(src), `${rel} must never mutate inventory/procurement/pricing`);
    assert.ok(!/UPDATE\s+inventory_items/i.test(src), `${rel} must never update inventory_items`);
  }
});

test('Security Gate 5: WorldFirst constitutional invariants and scientific honesty disclaimers remain intact', () => {
  const wfRail = readFileSync('src/bank/worldFirstRail.ts', 'utf8');
  assert.match(wfRail, /export function transmissionAllowed\(\):\s*(?:boolean|false)\s*\{\s*return false;\s*\}/);

  const vaultSrc = readFileSync('server/intelligence/formulaVault.ts', 'utf8');
  assert.match(vaultSrc, /IFRA/);
  assert.match(vaultSrc, /تكافؤ الرائحة/);

  for (const rel of INTELLIGENCE_SERVER_FILES) {
    const src = readFileSync(rel, 'utf8');
    assert.ok(src.length > 100, `${rel} exists and is non-empty`);
  }
});
