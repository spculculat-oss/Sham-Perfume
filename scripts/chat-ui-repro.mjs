#!/usr/bin/env node
/**
 * A minimal production-browser reproduction for the question a visitor says failed in Shaheen's chat.
 * Unlike live-smoke.mjs, this drives the actual floating chat UI, records the endpoint selected by the
 * browser (/api/chat for simple live-news questions, /api/agent/chat for explicit research), and compares the API result with the
 * message that is visibly rendered. Run only from the manual `shaheen-inspect` workflow.
 */
const { default: puppeteer } = await import(process.env.PUPPETEER_PATH || 'puppeteer-core');

const QUESTION = (process.env.CHAT_UI_QUESTION || 'اخبار حرب روسيا واوكرانيا اية').trim();
const rawModes = (process.env.CHAT_UI_MODE || 'all').trim().toLowerCase();
const rawSites = (process.env.CHAT_UI_SITE || 'both').trim().toLowerCase();
const MAX_WAIT_MS = 90_000;
const SITES = {
  pages: { label: 'GitHub Pages', url: 'https://spculculat-oss.github.io/Sham-Perfume/' },
  vercel: { label: 'Vercel', url: 'https://sham-perfume-49bf.vercel.app/' },
  branch: { label: 'Branch build + production API', url: process.env.CHAT_UI_BRANCH_URL || 'http://127.0.0.1:4179/' },
};
const MODES = ['auto', 'fast', 'deep'];
const esc = (value) => String(value).replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (!QUESTION || QUESTION.length > 4000) throw new Error('CHAT_UI_QUESTION must be 1–4000 characters.');
if (!['all', ...MODES].includes(rawModes)) throw new Error('CHAT_UI_MODE must be auto, fast, deep, or all.');
if (!['both', ...Object.keys(SITES)].includes(rawSites)) throw new Error('CHAT_UI_SITE must be pages, vercel, branch, or both.');
const sites = rawSites === 'both' ? Object.values(SITES).filter((site) => site.label !== 'Branch build + production API') : [SITES[rawSites]];
const modes = rawModes === 'all' ? MODES : [rawModes];
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar'] });
let failures = 0;

try {
  for (const site of sites) {
    for (const mode of modes) {
      const page = await browser.newPage();
      const apiCalls = [];
      const consoleErrors = [];
      const pageErrors = [];
      let submitStartedAt = 0;
      let firstVisibleAt = 0;
      let pageStatus = 0;
      page.on('pageerror', (error) => pageErrors.push(String(error).slice(0, 240)));
      page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(String(message.text()).slice(0, 240)); });
      page.on('request', (request) => {
        if (request.method() !== 'POST') return;
        let url;
        try { url = new URL(request.url()); } catch { return; }
        if (!/^\/api\/(?:agent\/)?chat\/?$/.test(url.pathname)) return;
        let body = {};
        try { body = JSON.parse(request.postData() || '{}'); } catch { /* report the route even if the payload is malformed */ }
        apiCalls.push({
          route: url.pathname,
          startedAt: Date.now(),
          model: typeof body.model === 'string' ? body.model : undefined,
          language: typeof body.language === 'string' ? body.language : undefined,
          webSearch: body.webSearch === true,
          historyTurns: Array.isArray(body.conversationHistory) ? body.conversationHistory.length : undefined,
          messageMatches: body.message === QUESTION,
        });
      });
      page.on('response', async (response) => {
        const request = response.request();
        if (request.method() !== 'POST') return;
        const call = apiCalls.findLast((item) => !item.finishedAt && item.route === (() => {
          try { return new URL(request.url()).pathname; } catch { return ''; }
        })());
        if (!call) return;
        let raw = '';
        try { raw = await response.text(); } catch { /* the browser may have cancelled the body */ }
        let data = {};
        try { data = JSON.parse(raw); } catch { /* keep the status and body excerpt */ }
        call.finishedAt = Date.now();
        call.status = response.status();
        call.apiMs = call.finishedAt - call.startedAt;
        call.code = typeof data.code === 'string' ? data.code : undefined;
        call.error = typeof data.error === 'string' ? data.error.slice(0, 400) : undefined;
        call.reply = typeof data.reply === 'string' ? data.reply : '';
        call.sources = Array.isArray(data.sources) ? data.sources.length : 0;
        call.toolSteps = Array.isArray(data.toolReport?.steps) ? data.toolReport.steps.map((step) => `${step.tool}:${step.status}`).slice(0, 8) : [];
        call.bodyExcerpt = raw && !call.reply ? raw.slice(0, 500) : undefined;
      });
      page.on('requestfailed', (request) => {
        if (request.method() !== 'POST') return;
        let path = '';
        try { path = new URL(request.url()).pathname; } catch { return; }
        const call = apiCalls.findLast((item) => !item.finishedAt && item.route === path);
        if (call) call.networkError = request.failure()?.errorText || 'request failed';
      });

      const startedAt = Date.now();
      let visible = { text: '', errorBubble: false, messageCount: 0 };
      let modeControl;
      let failure;
      try {
        await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1 ShamChatRepro');
        await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        await page.setExtraHTTPHeaders({ 'Accept-Language': 'ar-EG,ar;q=0.9' });
        await page.evaluateOnNewDocument(() => {
          Object.defineProperty(navigator, 'language', { get: () => 'ar-EG' });
          Object.defineProperty(navigator, 'languages', { get: () => ['ar-EG', 'ar'] });
        });
        const navigation = await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
        pageStatus = navigation?.status() || 0;
        await page.evaluate(() => {
          localStorage.clear();
          localStorage.setItem('sham_perfume_user_language', 'ar');
          localStorage.setItem('sham_perfume_user_override_lang', 'ar');
        });
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 45_000 });
        await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="floating-chat-root"] button')]
          .some((button) => /شاهين|Shahin|Perfumer/i.test(`${button.title} ${button.getAttribute('aria-label') || ''}`) && button.getClientRects().length > 0), { timeout: 30_000 });
        await page.evaluate(() => {
          const button = [...document.querySelectorAll('[data-testid="floating-chat-root"] button')]
            .find((candidate) => /شاهين|Shahin|Perfumer/i.test(`${candidate.title} ${candidate.getAttribute('aria-label') || ''}`));
          button?.click();
        });
        const textareaSelector = 'form textarea[maxlength="4000"]';
        await page.waitForSelector(textareaSelector, { visible: true, timeout: 20_000 });
        await page.waitForFunction(() => document.querySelectorAll('button[aria-pressed]').length > 0, { timeout: 15_000 });
        modeControl = await page.evaluate((selectedMode) => {
          const match = {
            auto: /\bauto\b|تلقائي/i,
            fast: /رد\s*سريع|quick\s*reply/i,
            deep: /تحليل.*معم|in.?depth/i,
          }[selectedMode];
          const candidates = [...document.querySelectorAll('button[aria-pressed]')];
          const button = candidates.find((candidate) => match.test(`${candidate.innerText} ${candidate.title}`));
          if (!button) return { found: false, labels: candidates.map((candidate) => candidate.innerText.trim()).slice(0, 12) };
          const label = button.innerText.trim();
          if (button.disabled) return { found: true, disabled: true, label };
          button.click();
          return { found: true, disabled: false, label };
        }, mode);
        if (!modeControl.found) throw new Error(`Mode chip not found: ${JSON.stringify(modeControl.labels || [])}`);
        if (modeControl.disabled) throw new Error(`Mode ${mode} is disabled on ${site.label}: ${modeControl.label}`);
        await page.waitForFunction((selectedMode) => {
          const match = { auto: /\bauto\b|تلقائي/i, fast: /رد\s*سريع|quick\s*reply/i, deep: /تحليل.*معم|in.?depth/i }[selectedMode];
          return [...document.querySelectorAll('button[aria-pressed]')]
            .some((button) => match.test(`${button.innerText} ${button.title}`) && button.getAttribute('aria-pressed') === 'true');
        }, { timeout: 5_000 }, mode);
        const before = await page.$$eval('.font-sans[dir="auto"]', (nodes) => nodes.length);
        await page.type(textareaSelector, QUESTION, { delay: 0 });
        const submit = await page.$eval(textareaSelector, (textarea) => {
          const button = textarea.closest('form')?.querySelector('button[type="submit"]');
          return button ? { found: true, disabled: button.disabled } : { found: false, disabled: true };
        });
        if (!submit.found) throw new Error('The chat form send button was not found.');
        if (submit.disabled) throw new Error('Chat send button stayed disabled after entering the question.');
        submitStartedAt = Date.now();
        await page.$eval(textareaSelector, (textarea) => textarea.closest('form')?.querySelector('button[type="submit"]')?.click());
        try {
          await page.waitForFunction((count) => {
            const nodes = [...document.querySelectorAll('.font-sans[dir="auto"]')];
            return nodes.length >= count + 2 && Boolean(nodes.at(-1)?.innerText.trim());
          }, { timeout: MAX_WAIT_MS }, before);
          firstVisibleAt = Date.now();
        } catch (error) {
          failure = `No finished chat bubble within ${MAX_WAIT_MS / 1000}s: ${String(error).slice(0, 180)}`;
        }
        await wait(1_800);
        visible = await page.evaluate(() => {
          const nodes = [...document.querySelectorAll('.font-sans[dir="auto"]')];
          const last = nodes.at(-1);
          return {
            text: (last?.innerText || '').trim().slice(0, 2200),
            errorBubble: Boolean(last?.closest('[class*="bg-rose-50"]')),
            messageCount: nodes.length,
          };
        });
      } catch (error) {
        failure ||= String(error).slice(0, 500);
      }

      await wait(350);
      const lastCall = apiCalls.at(-1);
      const completedCalls = apiCalls.map(({ startedAt: requestStarted, finishedAt, reply, bodyExcerpt, ...call }) => ({
        ...call,
        ...(call.apiMs === undefined && requestStarted ? { waitingMs: Date.now() - requestStarted } : {}),
        ...(call.status && call.status >= 400 && bodyExcerpt ? { bodyExcerpt } : {}),
      }));
      const uiMs = submitStartedAt && firstVisibleAt ? firstVisibleAt - submitStartedAt : undefined;
      const answerText = String(lastCall?.reply || visible.text || '').trim();
      const ok = !failure && Boolean(lastCall?.status === 200 && answerText && !visible.errorBubble);
      if (!ok) failures++;
      const result = {
        site: site.label,
        url: site.url,
        pageHttp: pageStatus,
        mode,
        question: QUESTION,
        modeChip: modeControl,
        apiCalls: completedCalls.map(({ reply, bodyExcerpt, ...summary }) => summary),
        uiMs,
        visible: { ...visible, text: visible.text.slice(0, 1600) },
        answerExcerpt: answerText.slice(0, 1600),
        browserErrors: { page: pageErrors.slice(0, 5), console: consoleErrors.slice(-5) },
        failure,
        ok,
      };
      const text = JSON.stringify(result);
      console.log(text);
      console.log(`::${ok ? 'notice' : 'warning'} title=Live chat UI · ${esc(site.label)} · ${mode}::${esc(text.slice(0, 8000))}`);
      await page.close().catch(() => undefined);
      await wait(2_000);
    }
  }
} finally {
  await browser.close().catch(() => undefined);
}

if (failures) process.exitCode = 1;
