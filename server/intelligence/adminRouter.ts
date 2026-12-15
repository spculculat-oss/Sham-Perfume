/**
 * SHAM ADMIN INTELLIGENCE — موجّه HTTP الإداري (`/api/admin/intelligence/*`).
 *
 * محمي برمز الإدارة الخادمي (`Bearer SHAM_ADMIN_TOKEN`, مقارنة ثابتة الزمن)،
 * لا يُفهرس ولا يُخزَّن مؤقتًا، ويتطلب قاعدة البيانات العلائقية الدائمة (لا يخترع بيانات وهمية عند غيابها).
 */
import express from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Community } from '../community/router';
import type { FinanceService } from '../finance/service';
import { adminSecret } from '../core/adminSecret';
import { RateLimiter, clientKey } from '../core/rateLimit';
import {
  AdminIntelligenceError,
  createDecisionProposal,
  decideProposal,
  generateReorderProposals,
  getAdminIntelligenceDashboard,
  recordInventoryMovement,
  upsertInventoryItem,
} from './adminService';
import {
  IntelligenceBillingError,
  confirmWorldFirstOrder,
  listAdminWorldFirstOrders,
  rejectWorldFirstOrder,
} from './worldFirstBilling';

type Env = Record<string, string | undefined>;
type Handler = (req: express.Request, res: express.Response) => Promise<void>;

const digest = (v: string) => createHash('sha256').update(v).digest();
const bearer = (req: express.Request) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();

export interface AdminIntelligenceRouterOptions {
  env?: Env;
  finance?: FinanceService;
  now?: () => number;
  authFailPer15Min?: number;
  requestsPerMinute?: number;
}

export function createAdminIntelligenceRouter(
  community: Community,
  options: AdminIntelligenceRouterOptions = {},
): express.Router {
  const env = options.env || process.env;
  const router = express.Router();
  const authFailures = new RateLimiter(options.authFailPer15Min ?? 20, 15 * 60_000);
  const reqLimiter = new RateLimiter(options.requestsPerMinute ?? 60, 60_000);

  const sendError = (res: express.Response, err: unknown) => {
    if (res.headersSent) return;
    if (err instanceof AdminIntelligenceError || err instanceof IntelligenceBillingError) {
      res.status(err.status).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    console.error('[admin-intelligence]', err);
    res.status(500).json({ ok: false, code: 'INTERNAL_ERROR', error: 'تعذّر إتمام عملية ذكاء الإدارة — حاول مرة أخرى.' });
  };

  const guard = (
    handler: (sql: NonNullable<Awaited<ReturnType<Community['ready']>>>['sql'], req: express.Request, res: express.Response) => Promise<unknown>,
  ): Handler => async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Referrer-Policy', 'no-referrer');

    const token = adminSecret(env);
    if (token.length < 12) {
      res.status(503).json({
        ok: false,
        code: 'ADMIN_NOT_CONFIGURED',
        error: 'لوحة الإدارة غير مفعّلة — اضبط SHAM_ADMIN_TOKEN (12 حرفًا فأكثر) على الخادم.',
      });
      return;
    }

    const ipKey = clientKey(req);
    const provided = bearer(req);
    if (!provided || !timingSafeEqual(digest(provided), digest(token))) {
      if (!authFailures.allow(ipKey)) {
        res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'محاولات مصادقة فاشلة كثيرة — انتظر قليلًا.' });
        return;
      }
      res.status(401).json({ ok: false, code: 'UNAUTHORIZED', error: 'رمز الإدارة غير صالح.' });
      return;
    }

    if (!reqLimiter.allow(ipKey)) {
      res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: 'طلبات كثيرة خلال الدقيقة — انتظر لحظات.' });
      return;
    }

    try {
      const ctx = await community.ready();
      if (!ctx) {
        res.status(503).json({
          ok: false,
          code: 'INTELLIGENCE_DB_NOT_CONFIGURED',
          error: 'قاعدة البيانات الدائمة (PostgreSQL) غير مضبوطة على الخادم بعد — ذكاء الإدارة لا يعرض بيانات افتراضية.',
        });
        return;
      }
      const out = await handler(ctx.sql, req, res);
      if (!res.headersSent) res.json(out ?? { ok: true });
    } catch (err) {
      sendError(res, err);
    }
  };

  const withOperator = (req: express.Request): Record<string, unknown> => {
    const b = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? (req.body as Record<string, unknown>)
      : {};
    const headerOp = req.headers['x-sham-operator'];
    const fallbackOp = typeof headerOp === 'string' ? headerOp : '';
    return { ...b, operator: b.operator ?? fallbackOp };
  };

  /* قراءة اللوحة الكاملة (مبيعات مؤكدة + مخزون + تنبؤ مشروط بالعينة + قرارات + تدقيق) */
  router.get('/admin/intelligence/dashboard', guard(async (sql) => {
    const dashboard = await getAdminIntelligenceDashboard(sql, { finance: options.finance, now: options.now });
    return { ok: true, ...dashboard };
  }));

  /* إضافة أو تحديث صنف مخزون (يتطلب هوية المسئول + يسجل في audit) */
  router.post('/admin/intelligence/inventory/items', guard(async (sql, req) => {
    const result = await upsertInventoryItem(sql, withOperator(req));
    return { ok: true, ...result };
  }));

  /* تسجيل حركة مخزون يدوية فعلية (استلام شراء / استهلاك إنتاج / تسوية / فاقد) */
  router.post('/admin/intelligence/inventory/movements', guard(async (sql, req) => {
    const result = await recordInventoryMovement(sql, withOperator(req));
    return { ok: true, ...result };
  }));

  /* إنشاء مقترح قرار يدوي (شراء / تسعير / إداري) — يبدأ pending دائمًا */
  router.post('/admin/intelligence/decisions', guard(async (sql, req) => {
    const result = await createDecisionProposal(sql, withOperator(req));
    return { ok: true, ...result };
  }));

  /* مسح الأصناف الحرجة وتوليد مقترحات إعادة طلب pending (بلا تكرار وبلا شراء تلقائي) */
  router.post('/admin/intelligence/decisions/generate', guard(async (sql, req) => {
    const result = await generateReorderProposals(sql, withOperator(req), { now: options.now });
    return { ok: true, ...result };
  }));

  /* البتّ البشري في قرار مقترح (موافقة أو رفض) بهوية وسبب مكتوب غير قابل للتعديل لاحقًا */
  router.post('/admin/intelligence/decisions/:id/decide', guard(async (sql, req) => {
    const id = String(req.params.id || '');
    const result = await decideProposal(sql, id, withOperator(req));
    return { ok: true, ...result };
  }));

  /* ─── مراجعة واعتماد تحويلات WorldFirst لأرصدة واشتراكات ذكاء التركيبات ─── */
  router.get('/admin/intelligence/billing/orders', guard(async (sql, req) => {
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const items = await listAdminWorldFirstOrders(sql, state);
    return { ok: true, visibleBank: 'sham', settlementInstitution: 'worldfirst', items };
  }));

  router.post('/admin/intelligence/billing/orders/:id/confirm', guard(async (sql, req) => {
    const id = String(req.params.id || '');
    const result = await confirmWorldFirstOrder(sql, id, withOperator(req), {
      finance: options.finance,
      env,
      now: options.now,
    });
    return { ok: true, ...result };
  }));

  router.post('/admin/intelligence/billing/orders/:id/reject', guard(async (sql, req) => {
    const id = String(req.params.id || '');
    const result = await rejectWorldFirstOrder(sql, id, withOperator(req), { now: options.now });
    return { ok: true, ...result };
  }));

  return router;
}
