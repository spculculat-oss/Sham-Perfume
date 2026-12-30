import { createToolAgentRouter } from './agentRouter';
import express from 'express';
import dotenv from 'dotenv';
import { createShaheenRouter } from './shaheen';
import { createSpecialistsRouter } from './specialists/router';
import { createMediaRouter } from './media';
import { createStoreRouter } from './store';
import { createCheckoutRouter } from './checkout';
import { createShamCore } from './core/http';
import { sharedNetGate } from './core/netGate';
import { createSeoRootRouter, createSeoRouter } from './seo/router';
import { callEngine, engineStatuses } from './core/engines';
import { liveNews, supervisorGuidance } from './core/liveData';
import { articlesFromCollected } from './newsFallback';
import { RateLimiter, clientKey } from './core/rateLimit';
import { AiAdmissionGate, aiAdmissionConfig, createAiAdmissionMiddleware } from './core/aiAdmission';
import { createWorkspaceRouter } from './workspace';
import { createCalculatorTutorRouter } from './calculatorTutor';
import { createIntelligenceRouter } from './intelligence/router';
import { createAdminIntelligenceRouter } from './intelligence/adminRouter';
import { createNewsRouter } from './newsExplain';
import { createVoiceRouter } from './voiceSpeak';
import { createLiveVoiceSessionRouter } from './liveVoiceSession';
import { createStudioVoiceRouter } from './studioVoice';
// «جديد من جوجل استوديو»: أدوات الذكاء الاصطناعي (التوافق، تصميم الملصقات، الصوت)، وكيل شاهين الذكي
// متعدد الخطوات، وخرائط جوجل الملموسة — كلها إضافات بجانب أدوات الخادم الموجودة.
import { createAiToolsRouter } from './aiTools';
import { createShaheenAgentRouter } from './shaheenAgent';
import { createMapsRouter } from './maps';
import { corsMiddleware } from './cors';
import { createCommunity, createCommunityRouter } from './community/router';
import { createContractsRouter } from './contracts/router';
import { productsForCheckout, recordCheckout, markPaid } from './community/service';
import { liveFxRates } from './core/liveFx';
import { createHomeHeadlines, headlineEntry } from './homeHeadlines';

dotenv.config();

const app = express();
const aiAdmissionSettings = aiAdmissionConfig(process.env);
const aiAdmission = new AiAdmissionGate(aiAdmissionSettings);

// Rate limits use the client IP; trust exactly the configured number of proxy hops (Vercel = 1).
const trustProxy = process.env.SHAM_TRUST_PROXY ?? (process.env.VERCEL || process.env.SHAM_SERVERLESS ? '1' : '');
if (trustProxy) app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);

// The GitHub Pages build calls this API cross-origin (see server/cors.ts). Must run before body parsing.
app.use('/api', corsMiddleware(process.env.SHAM_CORS_ORIGINS));
// Bound expensive AI traffic before JSON parsing so queued requests do not retain parsed image/audio payloads.
// The gate is per function instance; it is not a shared provider quota or a million-request queue.
app.use(createAiAdmissionMiddleware(aiAdmission, aiAdmissionSettings.maxQueueBodyBytes));
// «مجتمع شام» carries pictures and voice notes: a larger body limit only on its routes (parsed once).
app.use(['/api/community', '/api/admin/community'], express.json({ limit: '3mb' }));
// «وكيل شاهين»: one compressed image can accompany an autonomous image-editing request.
app.use('/api/agent', express.json({ limit: '4mb' }));
// «جديد من جوجل استوديو»: وكيل شاهين الذكي يستقبل صورًا ومرفقات مع السؤال (server/shaheenAgent.ts).
app.use('/api/shaheen/agent', express.json({ limit: '5mb' }));
// «مساحة شاهين»: the visitor's files and pages travel with his question (an image to edit too).
app.use('/api/workspace', express.json({ limit: '8mb' })); // up to four validated visual references can accompany a studio request
app.use('/api/admin/owner-room', express.json({ limit: '512kb' })); // the files Shaheen reads in the owner's room
app.use('/api/calculator', express.json({ limit: '6kb' }));
// «ذكاء التركيبات والإدارة»: مدخلات المسائل والقرارات صغيرة — حدّ صارم قبل المحلّل العام (128kb).
app.use(['/api/intelligence', '/api/admin/intelligence'], express.json({ limit: '32kb' }));
// «أدوات الاستوديو الصوتية»: a visitor's recording travels as base64 with the request (server/studioVoice.ts).
app.use('/api/ai', express.json({ limit: '8mb' }));
app.use(express.json({ limit: '128kb' }));
app.use((error: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (error?.type === 'entity.parse.failed' || error?.type === 'entity.too.large') {
    res.status(error.status || 400).json({ error: 'Invalid JSON request body', code: 'INVALID_REQUEST' });
    return;
  }
  next(error);
});

// Sham Core (services assistant + admin) and the shared settings store used by Shaheen as well.
const shamCore = createShamCore();
// One Internet Gateway instance shared by the regular chat, autonomous agent and workspace.
const internetGate = sharedNetGate(process.env);

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  // `version` = deployed commit: the maintenance agent compares it with main to spot a stale deploy.
  const { active, queued, maxConcurrent, maxQueued } = aiAdmission.snapshot();
  res.json({ service: 'sham-perfume', status: 'ok', version: shamCore.runtime.version, uptimeS: Math.round((Date.now() - shamCore.runtime.startedAt) / 1000),
    aiCapacity: { scope: 'instance', active, queued, maxConcurrent, maxQueued } });
});

// «أسعار الصرف الحية»: the server's newest rates (server/core/liveFx.ts) for the storefront, which keeps them for
// the next visit so the prices a visitor sees match the checkout without a GitHub robot committing them.
app.get('/api/fx', async (_req, res) => {
  const table = await liveFxRates();
  res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600');
  res.json({ base: table.base, source: table.source, updatedAt: table.updatedAt, rates: table.rates });
});

// The home clock's general-news briefing. It is separate from Shaheen's perfume newsletter.
const homeHeadlines = createHomeHeadlines();
app.get('/api/home-headlines', async (req, res) => {
  // This URL depends on the requesting visitor's entry network. Only publisher fetches are cached.
  res.setHeader('Cache-Control', 'private, no-store');
  const enabled = process.env.SHAM_HOME_NEWS?.trim().toLowerCase() !== 'off' && process.env.SHAM_LIVE_DATA?.trim().toLowerCase() !== 'off';
  res.json(await homeHeadlines(headlineEntry(req.headers), enabled));
});

// «الخبير شاهين»: GET /api/models + POST /api/chat. Settings come from server/config/shaheen.ts and the
// admin dashboard, so both sites (Vercel and GitHub Pages, which calls this API) behave the same.
app.use('/api/agent', createToolAgentRouter({ repo: shamCore.repo, runtime: shamCore.runtime, webGate: internetGate }));
app.use('/api', createShaheenRouter({ repo: shamCore.repo, runtime: shamCore.runtime, memory: shamCore.memory, webGate: internetGate }));
// «مجلس المتخصصين»: وكيل الاستشارة الذكي بأدواته (مدرسة شاهين وعلومها، الذاكرة، المكتبة، المواد،
// حاسبات المعمل، المتجر، النشرة، الملجأ، المصادر المفتوحة) — POST /api/specialists/consult.
app.use('/api/specialists', createSpecialistsRouter({ repo: shamCore.repo, runtime: shamCore.runtime, memory: shamCore.memory }));
app.use('/api', createMediaRouter());
// «مساحة شاهين»: Shaheen as a general assistant (any subject) — search, reading pages and PDFs, images, the owner's Notion/Slack.
app.use('/api/workspace', createWorkspaceRouter({ health: shamCore.runtime.health, webGate: internetGate }));
app.use('/api/calculator', createCalculatorTutorRouter({ health: shamCore.runtime.health }));
// «نشرة شاهين — شاهين يشرحلك الخبر»: POST /api/news/explain (server/newsExplain.ts).
app.use('/api/news', createNewsRouter());
// «صوت شاهين البشري»: replies in a human man's or woman's voice — POST /api/voice/speak (server/voiceSpeak.ts).
app.use('/api/voice', createVoiceRouter({ memory: shamCore.memory }));
app.use('/api/ai', createStudioVoiceRouter());
// «جديد من جوجل استوديو» — الوكيل الذكي شاهين (SSE متعدد الخطوات) + أدوات الذكاء (التوافق، الملصقات،
// التفريغ الصوتي، الموسيقى، مشورة التجميل) + خرائط جوجل الملموسة. إضافات مستقلة بجانب الموجود.
app.use('/api', createShaheenAgentRouter({ repo: shamCore.repo }));
app.use('/api', createAiToolsRouter());
app.use('/api', createMapsRouter());
// «منارة شاهين»: the live SEO files and the public status snapshot. The static build also ships copies of
// robots/sitemap/llms/feed, so crawlers are served even on GitHub Pages.
app.use('/api', createSeoRouter(shamCore.seo));
app.use(createSeoRootRouter(shamCore.seo));
// «اسأل شاهين» in «متجر شام»: POST /api/store/advise (server/store.ts).
app.use('/api', createStoreRouter({ repo: shamCore.repo, health: shamCore.runtime.health }));
// «الدفع في متجر شام»: country, Kashier payment sessions and their verified results (server/checkout.ts).
// «مجتمع شام»: accounts, merchants' and users' portals, «بوابة السوشيال» and the messenger (server/community).
// Exported for server.ts, which attaches the live-voice and messenger-call WebSocket servers to it.
export const community = createCommunity();
app.use('/api', createCommunityRouter(community));
// Member-only realtime voice session bootstrap. The provider credential is returned only as an ephemeral client secret.
app.use('/api/voice', createLiveVoiceSessionRouter({ community }));
// «مسؤول التعاقدات»: supplier agreements with electronic consent (decision L-40, server/contracts) — same database.
app.use('/api', createContractsRouter(community, { env: process.env, finance: shamCore.finance }));
// «ذكاء التركيبات والخزنة السحابية وأرصدة WorldFirst»: محرك التحسين LP/MILP + الخزنة المعزولة + تسوية WorldFirst.
app.use('/api/intelligence', createIntelligenceRouter({ community, finance: shamCore.finance, env: process.env }));
// «ذكاء الإدارة والقرارات»: قراءة مبيعات/مخزون + مركز قرارات بموافقة بشرية وسجل تدقيق — بلا شراء أو تعديل سعر تلقائي.
app.use('/api', createAdminIntelligenceRouter(community, { env: process.env, finance: shamCore.finance }));
app.use('/api', createCheckoutRouter({
  finance: shamCore.finance,
  bank: shamCore.bank,
  // No payment without a real account: the session is checked against the community database (owner's rule).
  customer: async (req) => community.userFrom(req),
  merchantProducts: async (skus) => { const ctx = await community.ready(); return ctx ? productsForCheckout(ctx, skus) : []; },
  onCheckout: async ({ ref, req, input, shippingUsd, total, currency, catalogLines }) => {
    const hasMerchantItems = input.items.some((i) => i.sku.startsWith('mp_'));
    if (!hasMerchantItems && !req.headers.authorization) return; // a visitor without an account buying the site's own products
    const ctx = await community.ready();
    if (!ctx) return;
    const buyer = await community.userFrom(req);
    if (!hasMerchantItems && !buyer) return;
    await recordCheckout(ctx, { ref, buyerId: buyer?.id, country: input.country, items: input.items, catalog: buyer ? catalogLines : [], shippingUsd, total, currency,
      address: { name: input.contact.name, email: input.contact.email, phone: input.contact.phone, city: input.address.city, line: input.address.line } });
  },
  onPaid: async (ref) => { const ctx = await community.ready(); if (ctx) await markPaid(ctx, ref); },
}));

// ============================================================================
// DAILY PERFUME NEWS ENGINE (MASTER SHAHEEN AI CURATION & REFRESH)
// ============================================================================

const EDITORIAL_NEWS_IMAGES = [
  '/src/assets/images/niche_perfume_reveal_1791968798991.jpg',
  '/src/assets/images/fragrance_summit_expo_1791968814926.jpg',
  '/src/assets/images/botanical_harvest_raw_1791968832488.jpg',
  '/src/assets/images/perfume_news_global_trends_1791696027070.jpg',
  '/src/assets/images/grasse_rose_harvest_1791696039244.jpg',
  '/src/assets/images/luxury_perfume_exhibition_1791696134494.jpg',
  '/src/assets/images/perfume_lab_compounding_1791692420116.jpg',
  '/src/assets/images/perfume_ingredients_pyramid_1791692429360.jpg',
];

interface GeneratedNewsItem {
  id: string;
  badge?: string;
  titleAr: string;
  titleEn: string;
  category: 'trends' | 'exhibitions' | 'harvests' | 'ifra' | 'niche';
  categoryLabelAr: string;
  isHot?: boolean;
  isDailyRefreshed?: boolean;
  summaryAr: string;
  contentAr: string;
  date: string;
  readTime: string;
  source: string;
  imageUrl: string;
  tags: string[];
  keyNotes?: { nameAr: string; nameEn?: string; type?: string; percentageHint?: number }[];
  marketImpact?: string;
  expertVerdict?: string;
  author: string;
  location?: string;
}

let activeDailyNewsList: GeneratedNewsItem[] = [];
let lastNewsRefreshDate = '';

function getTodayArabicDateString(): string {
  const now = new Date();
  return now.toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const NEWS_CATEGORIES = ['trends', 'exhibitions', 'harvests', 'ifra', 'niche'] as const;
/** The whole daily bulletin has one time budget: no stack of slow engines may hold the response. */
const NEWS_ENGINE_BUDGET_MS = 14_000;
/** How long the first visitor of the day waits for the bulletin before the collected headlines answer. */
const NEWS_FIRST_WAIT_MS = 7_000;
const text = (value: unknown, max: number, fallback = '') => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback);

/**
 * Daily bulletin written by the same engines Shaheen uses (order/models from its settings). These are
 * AI-written editorial explainers, not verified news: the prompt forbids invented deals, figures,
 * lab results or quotes, and the site labels them as AI-generated.
 */
async function generateFreshDailyNewsWithShaheen(): Promise<GeneratedNewsItem[]> {
  const shaheen = (await shamCore.repo.settings()).shaheen;
  const configured = new Set(engineStatuses(process.env).filter((s) => s.configured).map((s) => s.id));
  const engines = shaheen.enabled ? shaheen.engines.filter((id) => configured.has(id)) : [];
  if (!engines.length) throw new Error('News refresh requires a configured AI engine.');
  const todayArabic = getTodayArabicDateString();
  const deadline = Date.now() + NEWS_ENGINE_BUDGET_MS;

  const system = 'أنت الخبير شاهين، محرر تحريري تثقيفي في عالم العطور. أخرج فقط مصفوفة JSON صالحة دون أي شرح أو Markdown.'
    + await supervisorGuidance('news_articles', process.env).catch(() => '');
  const prompt = `تاريخ اليوم: ${todayArabic}.
اكتب 3 مقالات تحريرية تثقيفية قصيرة لقسم «مرصد العطور» في منصة شام:
1. اتجاه عام في تصميم العطور أو الكيمياء الخضراء أو العطور النيش.
2. معلومة عن المعارض والفعاليات الدولية للعطور بشكل عام (دون ادعاء صفقات أو أرقام).
3. معلومة عن مواسم المواد الخام (الورد، اللبان، العود، الزعفران، الحمضيات) وكيف تُفحص جودتها عادةً.
قواعد صارمة: هذه ليست أخباراً عاجلة ولا تقارير موثقة. لا تختلق أرقاماً أو صفقات أو أسعاراً أو نتائج فحوص أو تصريحات أو أسماء جزيئات أو شركات أو أحداثاً بتواريخ محددة. استخدم صياغة عامة مثل «يتجه كثير من المصممين…». لا تذكر مصدراً غير حقيقي.
الشكل المطلوب (مصفوفة فقط):
[{"id":"slug-id","titleAr":"عنوان","titleEn":"English title","category":"niche|exhibitions|harvests|trends|ifra","categoryLabelAr":"تصنيف","summaryAr":"ملخص في سطرين","contentAr":"فقرتان","readTime":"3 دقائق","marketImpact":"أثر عام متوقع","expertVerdict":"نصيحة عملية قصيرة","tags":["وسم"],"keyNotes":[{"nameAr":"نوتة","nameEn":"Note","type":"top|heart|base","percentageHint":30}]}]`;

  for (const id of engines) {
    try {
      // One shared budget for the whole loop: a slow engine must not eat the visitor's patience.
      const left = deadline - Date.now();
      if (left < 3000) break;
      const raw = await callEngine(id, system, [{ role: 'user', text: prompt }], {
        signal: AbortSignal.timeout(left), temperature: 0.6, model: shaheen.models[id], maxTokens: 4096, maxChars: 40000,
      });
      if (!raw) continue;
      const json = raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1);
      const parsed = JSON.parse(json);
      if (!Array.isArray(parsed) || !parsed.length) continue;
      const items = parsed.slice(0, 6).filter((item) => item && typeof item === 'object' && text(item.titleAr, 200) && text(item.summaryAr, 600));
      if (!items.length) continue;
      return items.map((item: any, index: number): GeneratedNewsItem => {
        const category = NEWS_CATEGORIES.includes(item.category) ? item.category : 'trends';
        const verdict = text(item.expertVerdict, 300);
        return {
          id: `shaheen-${new Date().toISOString().slice(0, 10)}-${index}-${text(item.id, 60, 'note').replace(/[^a-z0-9-]/gi, '').slice(0, 40)}`,
          badge: '✨ مقال تحريري مولّد بالذكاء الاصطناعي',
          titleAr: text(item.titleAr, 200),
          titleEn: text(item.titleEn, 200, 'Shaheen editorial note'),
          category,
          categoryLabelAr: text(item.categoryLabelAr, 60, 'اتجاهات'),
          isHot: index === 0,
          isDailyRefreshed: true,
          summaryAr: text(item.summaryAr, 600),
          contentAr: text(item.contentAr, 4000, text(item.summaryAr, 600)),
          date: `اليوم · ${todayArabic}`,
          readTime: text(item.readTime, 30, '3 دقائق'),
          source: 'محتوى تحريري مولّد بالذكاء الاصطناعي — للتثقيف وليس خبراً موثقاً',
          imageUrl: EDITORIAL_NEWS_IMAGES[index % EDITORIAL_NEWS_IMAGES.length],
          tags: Array.isArray(item.tags) ? item.tags.map((t: unknown) => text(t, 40)).filter(Boolean).slice(0, 6) : ['عطور'],
          keyNotes: Array.isArray(item.keyNotes) ? item.keyNotes.slice(0, 6).filter((n: any) => n && text(n.nameAr, 60)).map((n: any) => ({
            nameAr: text(n.nameAr, 60), nameEn: text(n.nameEn, 60) || undefined,
            type: ['top', 'heart', 'base'].includes(n.type) ? n.type : undefined,
            percentageHint: Number.isFinite(Number(n.percentageHint)) ? Math.min(100, Math.max(0, Number(n.percentageHint))) : undefined,
          })) : undefined,
          marketImpact: text(item.marketImpact, 400) || undefined,
          expertVerdict: verdict ? `«${verdict.replace(/^«|»$/g, '')}» — الخبير شاهين` : undefined,
          author: 'الخبير شاهين (محتوى مولّد بالذكاء الاصطناعي)',
          location: 'منصة شام',
        };
      });
    } catch (err: any) {
      console.warn(`[News Refresh] engine ${id} failed:`, String(err?.message || err).slice(0, 80));
    }
  }
  throw new Error('No news provider returned valid articles.');
}

// Each generation is a paid model call: one at a time, at most once per cooldown for everyone,
// and a per-visitor cap on manual refreshes.
let newsInFlight: Promise<GeneratedNewsItem[]> | null = null;
let lastNewsGeneratedAt = 0;
let lastNewsAttemptAt = 0;
const NEWS_COOLDOWN_MS = 10 * 60_000;
const newsRefreshLimiter = new RateLimiter(3, 60 * 60_000);
const generateNewsOnce = () => {
  lastNewsAttemptAt = Date.now();
  newsInFlight ||= generateFreshDailyNewsWithShaheen()
    .then((articles) => {
      activeDailyNewsList = articles;
      lastNewsRefreshDate = new Date().toISOString().split('T')[0];
      lastNewsGeneratedAt = Date.now();
      return articles;
    })
    .finally(() => { newsInFlight = null; });
  return newsInFlight;
};
const newsPayload = (extra: Record<string, unknown> = {}) => ({
  success: true,
  lastRefreshedAt: new Date(lastNewsGeneratedAt || Date.now()).toISOString(),
  dateString: getTodayArabicDateString(),
  curator: 'الخبير شاهين (محتوى مولّد بالذكاء الاصطناعي)',
  aiGenerated: true,
  count: activeDailyNewsList.length,
  articles: activeDailyNewsList,
  ...extra,
});

/** The real headlines «الخبير شاهين» collected from the web — the honest answer whenever no engine wrote today. */
const collectedArticles = async (): Promise<{ id: string }[]> => {
  const news = await liveNews().catch(() => undefined);
  return news?.items?.length ? articlesFromCollected(news.items, EDITORIAL_NEWS_IMAGES, getTodayArabicDateString()) : [];
};
const collectedPayload = (articles: { id: string }[]) => ({
  success: true, lastRefreshedAt: new Date().toISOString(), dateString: getTodayArabicDateString(),
  curator: 'نشرة شاهين (أخبار من الويب بمصادرها)', aiGenerated: false, collected: true, count: articles.length, articles,
});
/** One generation at a time, off the visitor's clock: the request answers from what is already ready. */
const newsRefreshInBackground = () => {
  // A failing engine is not retried on every visit: at most one attempt per cooldown, and never twice at once.
  if (newsInFlight || Date.now() - lastNewsAttemptAt < NEWS_COOLDOWN_MS) return;
  void generateNewsOnce().catch(() => undefined);
};

// GET /api/news - Get active daily news feed
app.get('/api/news', async (_req, res) => {
  const unavailable = { success: false, error: 'News service is unavailable. Existing articles have not been changed.' };
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    // Nothing today? Answer at once and let the bulletin refresh behind the scenes, so no visitor (or live
    // test) ever waits for a model: yesterday's notes first, then the collected headlines with their sources.
    if (activeDailyNewsList.length === 0 || lastNewsRefreshDate !== todayStr) {
      if (activeDailyNewsList.length) { newsRefreshInBackground(); res.json(newsPayload({ stale: true })); return; }
      const ready = await collectedArticles();
      if (ready.length) { newsRefreshInBackground(); res.json(collectedPayload(ready)); return; }
      // Nothing at all yet: give the first generation a short, bounded chance — never the whole request.
      await Promise.race([generateNewsOnce().catch(() => []), new Promise((done) => setTimeout(done, NEWS_FIRST_WAIT_MS))]);
    }
    if (activeDailyNewsList.length) { res.json(newsPayload()); return; }
    const collected = await collectedArticles();
    if (collected.length) { res.json(collectedPayload(collected)); return; }
    res.status(503).json(unavailable);
  } catch (error: any) {
    console.error('Error fetching news:', error?.message || error);
    // Yesterday's notes are still worth reading; with none, the real headlines Shaheen collected (with sources).
    if (activeDailyNewsList.length) { res.json(newsPayload({ stale: true })); return; }
    const collected = await collectedArticles();
    if (collected.length) { res.json(collectedPayload(collected)); return; }
    res.status(503).json(unavailable);
  }
});

// POST /api/news/refresh - Explicit refresh (cooldown + per-visitor limit)
app.post('/api/news/refresh', async (req, res) => {
  try {
    if (activeDailyNewsList.length && Date.now() - lastNewsGeneratedAt < NEWS_COOLDOWN_MS) {
      res.json(newsPayload({ refreshedAt: new Date(lastNewsGeneratedAt).toISOString(), cached: true,
        message: 'النشرة محدّثة منذ دقائق، وهذه أحدث نسخة.' }));
      return;
    }
    if (!newsRefreshLimiter.allow(clientKey(req))) {
      res.status(429).json({ success: false, code: 'RATE_LIMITED', error: 'Too many refreshes, please try again later.' });
      return;
    }
    const articles = await generateNewsOnce();
    res.json(newsPayload({ refreshedAt: new Date().toISOString(), count: articles.length, articles,
      message: 'تم تحديث النشرة اليومية عبر الخبير شاهين (محتوى مولّد بالذكاء الاصطناعي).' }));
  } catch (error: any) {
    console.error('Error refreshing news:', error?.message || error);
    res.status(503).json({ success: false, error: 'News refresh failed. Existing articles have not been changed.' });
  }
});

// Sham Core: provider-independent services assistant + management API.
app.use('/api/assistant', shamCore.assistant);
app.use('/api/admin', shamCore.admin);
app.use('/api/census', shamCore.censusRouter);
// «إشارات المعمل»: the anonymous, opt-in design counters (no personal data, see server/labSignals.ts).
if (shamCore.labSignalsRouter) app.use('/api/lab', shamCore.labSignalsRouter);
app.use('/api/insights', shamCore.insightsRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// Importing this app never binds a port or starts the Vite development server.
export default app;
