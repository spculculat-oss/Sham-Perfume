#!/usr/bin/env node
/**
 * A minimal production-browser reproduction for the question a visitor says failed in Shaheen's chat.
 * Unlike live-smoke.mjs, this drives the actual floating chat UI, records the endpoint selected by the
 * browser (/api/chat for simple live-news questions, /api/agent/chat for explicit research), and compares the API result with the
 * message that is visibly rendered. Run only from the manual `shaheen-inspect` workflow.
 */
const { default: puppeteer } = await import(process.env.PUPPETEER_PATH || 'puppeteer-core');

const QUESTION_INPUT = (process.env.CHAT_UI_QUESTION || 'اخبار حرب روسيا واوكرانيا اية').trim();
const QUESTIONS = QUESTION_INPUT.split(/\r?\n[ \t]*---[ \t]*\r?\n/).map((question) => question.trim()).filter(Boolean);
const rawModes = (process.env.CHAT_UI_MODE || 'all').trim().toLowerCase();
const rawSites = (process.env.CHAT_UI_SITE || 'both').trim().toLowerCase();
const CHAT_ROOT = '[data-testid="floating-chat-root"]';
const foldCheckIn = (text) => text.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/gu, '')
  .replace(/[إأآٱ]/gu, 'ا').replace(/ى/gu, 'ي').replace(/ة/gu, 'ه').replace(/[’]/gu, "'")
  .replace(/[؟?!.,،؛:…]/gu, ' ').replace(/\s+/gu, ' ').trim();
const SOCIAL_CHECK_IN_AR = /^(?:(?:طب|طيب|قولي|قوللي|قول لي|بقولك) )*(?:(?:يا )?شاهين )?(?:اخبارك(?:م)?(?: (?:ايه|اي))?(?: (?:النهارده|النهاردة|اليوم))?|(?:ايه|اي) اخبارك(?:م)?(?: (?:النهارده|النهاردة|اليوم))?|ازيك(?:م|وا)?|عامل(?:ه|ين)? (?:ايه|ازاي)|كيف(?:ك(?:م)?| حال(?:ك|كم))|شو اخبارك(?:م)?|شلون(?:ك|كم)|كيف امورك|احوالك(?:م)?(?: ايه)?|طمني(?: عليك)?|طمنيني(?: عليكي)?)(?: (?:النهارده|النهاردة|اليوم))?(?: (?:يا )?شاهين)?$/u;
const SOCIAL_CHECK_IN_EN = /^(?:(?:hey|so|and) )*(?:how are you(?: doing)?|how(?:'s| is) it going|how have you been|how are things(?: going)?|what(?:'s| is) up|how(?:'s| is) your day|how do you do|how are you feeling)(?: (?:today|these days))?$/i;
function isSocialCheckIn(text) {
  const normalized = foldCheckIn(text);
  return normalized.length > 0 && normalized.length <= 120 && (SOCIAL_CHECK_IN_AR.test(normalized) || SOCIAL_CHECK_IN_EN.test(normalized));
}
function isExpectedLocalSocialReply(question, answer) {
  if (!isSocialCheckIn(question)) return false;
  const normalized = foldCheckIn(answer);
  return /انا تمام.*(?:جاهز|اساعدك)/u.test(normalized) || /i(?:'m| am) doing well.*ready to help/i.test(normalized);
}
const isLiveGateCandidate = (question) => !isSocialCheckIn(question) && (
  /اخبار|أخبار|تطورات|حرب|اليوم|النهارده|النهاردة|دلوقتي|الآن|ابحث|مصادر|\b(?:news|war|latest|today|search|weather|exchange\s+rate|dollar\s+rate|gold\s+price)\b/iu.test(question)
  || /(?:سعر|price|rate).{0,36}(?:الدولار|الذهب|الدهب|اليورو|الريال|البورصة|بيتكوين|dollar|gold|bitcoin)/iu.test(question)
  || /(?:الدولار|الذهب|الدهب|اليورو|الريال|البورصة|بيتكوين|dollar|gold|bitcoin).{0,36}(?:كام|بكام|سعر|how\s+much|price|rate)/iu.test(question)
);
const proposedGateQuery = (process.env.CHAT_UI_GATE_QUERY || [...QUESTIONS].reverse().find(isLiveGateCandidate) || '').trim();
const GATE_QUERY = isSocialCheckIn(proposedGateQuery) ? '' : proposedGateQuery;
const API_SITE = 'https://sham-perfume-49bf.vercel.app';
const MAX_WAIT_MS = 90_000;
const SITES = {
  pages: { label: 'GitHub Pages', url: 'https://spculculat-oss.github.io/Sham-Perfume/' },
  vercel: { label: 'Vercel', url: 'https://sham-perfume-49bf.vercel.app/' },
  branch: { label: 'Branch build + production API', url: process.env.CHAT_UI_BRANCH_URL || 'http://127.0.0.1:4179/' },
};
const MODES = ['auto', 'fast', 'deep'];
const esc = (value) => String(value).replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const summarizeCalls = (calls) => calls.map(({ startedAt: requestStarted, reply, bodyExcerpt, ...call }) => ({
  ...call,
  ...(call.apiMs === undefined && requestStarted ? { waitingMs: Date.now() - requestStarted } : {}),
  ...(call.status && call.status >= 400 && bodyExcerpt ? { bodyExcerpt } : {}),
}));

if (!QUESTIONS.length || QUESTIONS.length > 8 || QUESTIONS.some((question) => question.length > 4000)) {
  throw new Error('CHAT_UI_QUESTION must contain 1–8 turns, each 1–4000 characters; separate turns with a line containing --- .');
}
if (!['all', ...MODES].includes(rawModes)) throw new Error('CHAT_UI_MODE must be auto, fast, deep, or all.');
if (!['both', ...Object.keys(SITES)].includes(rawSites)) throw new Error('CHAT_UI_SITE must be pages, vercel, branch, or both.');
const sites = rawSites === 'both' ? Object.values(SITES).filter((site) => site.label !== 'Branch build + production API') : [SITES[rawSites]];
const modes = rawModes === 'all' ? MODES : [rawModes];
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar'] });
let failures = 0;
const allTurnResults = [];

async function probeLiveSearch(query) {
  if (!query) return;
  const started = Date.now();
  let detail;
  try {
    const response = await fetch(`${API_SITE}/api/workspace/search`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: new URL(API_SITE).origin },
      body: JSON.stringify({ q: query, language: /[\u0600-\u06FF]/.test(query) ? 'ar' : 'en' }),
      signal: AbortSignal.timeout(35_000),
    });
    const raw = await response.text();
    let data = {};
    try { data = JSON.parse(raw); } catch { data = { raw: raw.slice(0, 500) }; }
    const results = Array.isArray(data.results) ? data.results : [];
    const sources = results.slice(0, 5).map((source) => {
      let host = '';
      try { host = new URL(source.url).hostname; } catch { host = 'invalid-url'; }
      return { title: source.title, host, url: source.url, snippet: String(source.snippet || '').slice(0, 220) };
    });
    const live = response.status === 200 && data.kind === 'web' && results.length > 0;
    detail = { route: `${API_SITE}/api/workspace/search`, query, http: response.status, ms: Date.now() - started,
      kind: data.kind, resultCount: results.length, liveResults: live, sources,
      answer: typeof data.answer === 'string' ? data.answer.slice(0, 1200) : undefined,
      code: data.code, error: data.error, raw: data.raw };
    if (!live) failures++;
  } catch (error) {
    detail = { route: `${API_SITE}/api/workspace/search`, query, http: 0, ms: Date.now() - started,
      liveResults: false, error: String(error).slice(0, 500) };
    failures++;
  }
  const text = JSON.stringify(detail);
  console.log(text);
  console.log(`::${detail.liveResults ? 'notice' : 'warning'} title=Internet gate direct search · Vercel::${esc(text.slice(0, 6000))}`);
  return detail;
}

try {
  for (const site of sites) {
    for (const mode of modes) {
      const page = await browser.newPage();
      const apiCalls = [];
      let activeTurn;
      const consoleErrors = [];
      const pageErrors = [];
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
        const lastMessage = Array.isArray(body.messages) ? body.messages.at(-1) : undefined;
        const requestMessage = typeof body.message === 'string' ? body.message
          : typeof lastMessage?.text === 'string' ? lastMessage.text
            : typeof lastMessage?.content === 'string' ? lastMessage.content : undefined;
        const exactMatchIndex = QUESTIONS.findIndex((question) => question === requestMessage);
        const historyTurns = Array.isArray(body.conversationHistory) ? body.conversationHistory.length
          : Array.isArray(body.messages) ? Math.max(0, body.messages.length - 1) : undefined;
        apiCalls.push({
          route: url.pathname,
          startedAt: Date.now(),
          model: typeof body.model === 'string' ? body.model : undefined,
          language: typeof body.language === 'string' ? body.language : undefined,
          webSearch: typeof body.webSearch === 'boolean' ? body.webSearch : undefined,
          webSearchMeaning: url.pathname === '/api/chat' ? 'server-managed chat search' : 'explicit agent-tool search consent',
          historyTurns,
          requestText: typeof requestMessage === 'string' ? requestMessage.slice(0, 600) : undefined,
          matchedTurn: activeTurn ?? (exactMatchIndex >= 0 ? exactMatchIndex + 1 : undefined),
          messageMatchesExact: exactMatchIndex >= 0,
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
        call.memory = typeof data.memory === 'string' ? data.memory : undefined;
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

      let modeControl;
      let failure;
      const turnResults = [];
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
        const textareaSelector = `${CHAT_ROOT} form textarea[maxlength="4000"]`;
        await page.waitForSelector(textareaSelector, { visible: true, timeout: 20_000 });
        await page.waitForFunction(() => document.querySelectorAll('[data-testid="floating-chat-root"] button[aria-pressed]').length > 0, { timeout: 15_000 });
        modeControl = await page.evaluate((selectedMode) => {
          const match = {
            auto: /\bauto\b|تلقائي/i,
            fast: /رد\s*سريع|quick\s*reply/i,
            deep: /تحليل.*معم|in.?depth/i,
          }[selectedMode];
          const root = document.querySelector('[data-testid="floating-chat-root"]');
          const candidates = [...(root?.querySelectorAll('button[aria-pressed]') || [])];
          const modes = {
            auto: /\bauto\b|تلقائي/i,
            fast: /رد\s*سريع|quick\s*reply/i,
            deep: /تحليل.*معم|in.?depth/i,
          };
          const availableModes = Object.entries(modes).filter(([, pattern]) => candidates.some((candidate) => pattern.test(`${candidate.innerText} ${candidate.title}`))).map(([id]) => id);
          const button = candidates.find((candidate) => match.test(`${candidate.innerText} ${candidate.title}`));
          if (!button) return { found: false, availableModes, labels: candidates.map((candidate) => candidate.innerText.trim()).slice(0, 12) };
          const label = button.innerText.trim();
          if (button.disabled) return { found: true, disabled: true, label };
          button.click();
          return { found: true, disabled: false, label };
        }, mode);
        if (!modeControl.found) {
          if (mode !== 'auto' && modeControl.availableModes?.length && !modeControl.availableModes.includes(mode)) {
            const skipped = {
              site: site.label,
              url: site.url,
              pageHttp: pageStatus,
              mode,
              modeChip: { ...modeControl, skipped: true },
              skipped: `This mode is not exposed by the site's configured modes (${modeControl.availableModes.join(', ')}).`,
              ok: true,
            };
            const detail = JSON.stringify(skipped);
            console.log(detail);
            console.log(`::notice title=Live chat mode skipped · ${esc(site.label)} · ${mode}::${esc(detail)}`);
            await page.close().catch(() => undefined);
            await wait(2_000);
            continue;
          }
          throw new Error(`Mode chip not found: ${JSON.stringify(modeControl.labels || [])}`);
        }
        if (modeControl.disabled) throw new Error(`Mode ${mode} is disabled on ${site.label}: ${modeControl.label}`);
        await page.waitForFunction((selectedMode) => {
          const match = { auto: /\bauto\b|تلقائي/i, fast: /رد\s*سريع|quick\s*reply/i, deep: /تحليل.*معم|in.?depth/i }[selectedMode];
          const root = document.querySelector('[data-testid="floating-chat-root"]');
          return [...(root?.querySelectorAll('button[aria-pressed]') || [])]
            .some((button) => match.test(`${button.innerText} ${button.title}`) && button.getAttribute('aria-pressed') === 'true');
        }, { timeout: 5_000 }, mode);
        for (const [turnIndex, question] of QUESTIONS.entries()) {
          let turnFailure;
          activeTurn = turnIndex + 1;
          const callStart = apiCalls.length;
          const beforeTexts = await page.$$eval(`${CHAT_ROOT} .font-sans[dir="auto"]`, (nodes) => nodes.map((node) => node.innerText.trim()));
          await page.type(textareaSelector, question, { delay: 0 });
          const submit = await page.$eval(textareaSelector, (textarea) => {
            const button = textarea.closest('form')?.querySelector('button[type="submit"]');
            return button ? { found: true, disabled: button.disabled } : { found: false, disabled: true };
          });
          if (!submit.found) throw new Error(`Turn ${turnIndex + 1}: the chat form send button was not found.`);
          if (submit.disabled) throw new Error(`Turn ${turnIndex + 1}: chat send button stayed disabled after entering the question.`);
          const submittedAt = Date.now();
          await page.$eval(textareaSelector, (textarea) => textarea.closest('form')?.querySelector('button[type="submit"]')?.click());
          let firstVisibleAt = 0;
          try {
            await page.waitForFunction(({ text, previousCount }) => {
              const root = document.querySelector('[data-testid="floating-chat-root"]');
              const nodes = [...(root?.querySelectorAll('.font-sans[dir="auto"]') || [])];
              const userIndex = nodes.findIndex((node, index) => index >= previousCount && node.innerText.includes(text));
              return userIndex >= 0 && nodes.slice(userIndex + 1).some((node) => Boolean(node.innerText.trim()));
            }, { timeout: MAX_WAIT_MS }, { text: question, previousCount: beforeTexts.length });
            firstVisibleAt = Date.now();
          } catch (error) {
            turnFailure = `No new answer bubble after the submitted question within ${MAX_WAIT_MS / 1000}s: ${String(error).slice(0, 180)}`;
          }
          await wait(1_800);
          const visible = await page.evaluate(({ text, previousCount }) => {
            const root = document.querySelector('[data-testid="floating-chat-root"]');
            const nodes = [...(root?.querySelectorAll('.font-sans[dir="auto"]') || [])];
            const userIndex = nodes.findIndex((node, index) => index >= previousCount && node.innerText.includes(text));
            const user = userIndex >= 0 ? nodes[userIndex] : undefined;
            const answer = userIndex >= 0 ? nodes.slice(userIndex + 1).find((node) => Boolean(node.innerText.trim())) : undefined;
            return {
              userSeen: Boolean(user),
              text: (answer?.innerText || '').trim().slice(0, 2200),
              errorBubble: Boolean(answer?.closest('[class*="bg-rose-50"]')),
              messageCount: nodes.length,
            };
          }, { text: question, previousCount: beforeTexts.length });
          const turnCalls = apiCalls.slice(callStart);
          const lastCall = turnCalls.at(-1);
          const answerText = String(lastCall?.reply || visible.text || '').trim();
          const localAnswer = !lastCall && isExpectedLocalSocialReply(question, visible.text);
          const turnOk = !turnFailure && visible.userSeen && Boolean(answerText && !visible.errorBubble)
            && (lastCall ? lastCall.status === 200 : localAnswer);
          turnResults.push({
            turn: turnIndex + 1,
            question,
            responseKind: lastCall ? 'chat-api' : 'no-observed-chat-api',
            apiCalls: summarizeCalls(turnCalls),
            uiMs: submittedAt && firstVisibleAt ? firstVisibleAt - submittedAt : undefined,
            visible,
            answerExcerpt: answerText.slice(0, 1200),
            failure: turnFailure,
            ok: turnOk,
          });
        }
      } catch (error) {
        failure ||= String(error).slice(0, 500);
      }

      allTurnResults.push(...turnResults.map((turn) => ({ site: site.label, mode, ...turn })));
      await wait(350);
      const completedCalls = summarizeCalls(apiCalls);
      const ok = !failure && turnResults.length === QUESTIONS.length && turnResults.every((turn) => turn.ok);
      if (!ok) failures++;
      const lastTurn = turnResults.at(-1);
      const result = {
        site: site.label,
        url: site.url,
        pageHttp: pageStatus,
        mode,
        ...(QUESTIONS.length === 1 ? { question: QUESTIONS[0] } : { questions: QUESTIONS }),
        modeChip: modeControl,
        apiCalls: completedCalls,
        turns: turnResults,
        uiMs: lastTurn?.uiMs,
        visible: lastTurn?.visible,
        answerExcerpt: lastTurn?.answerExcerpt,
        browserErrors: { page: pageErrors.slice(0, 5), console: consoleErrors.slice(-5) },
        failure,
        ok,
      };
      console.log(JSON.stringify(result));
      for (const turn of turnResults) {
        const detail = JSON.stringify({
          turn: turn.turn,
          question: turn.question,
          responseKind: turn.responseKind,
          apiCalls: turn.apiCalls,
          uiMs: turn.uiMs,
          visible: { ...turn.visible, text: turn.visible.text.slice(0, 1200) },
          answerExcerpt: turn.answerExcerpt,
          failure: turn.failure,
          ok: turn.ok,
        });
        console.log(`::${turn.ok ? 'notice' : 'warning'} title=Live chat turn ${turn.turn} · ${esc(site.label)} · ${mode}::${esc(detail)}`);
      }
      const sequence = JSON.stringify({
        site: site.label,
        mode,
        turnCount: turnResults.length,
        turns: turnResults.map((turn) => ({
          turn: turn.turn,
          responseKind: turn.responseKind,
          route: turn.apiCalls.map((call) => call.route).join(','),
          status: turn.apiCalls.map((call) => call.status).filter((status) => status !== undefined),
          historyTurns: turn.apiCalls.map((call) => call.historyTurns),
          matchedTurn: turn.apiCalls.map((call) => call.matchedTurn),
          ok: turn.ok,
        })),
        failure,
        ok,
      });
      console.log(`::${ok ? 'notice' : 'warning'} title=Live chat sequence · ${esc(site.label)} · ${mode}::${esc(sequence)}`);
      await page.close().catch(() => undefined);
      await wait(2_000);
    }
  }
  const gateProbe = await probeLiveSearch(GATE_QUERY);
  if (gateProbe?.liveResults) {
    const matchedTurns = allTurnResults.filter((turn) => turn.question === gateProbe.query && turn.responseKind === 'chat-api');
    const missingEvidence = matchedTurns.filter((turn) => !turn.apiCalls.some((call) => call.status === 200 && call.sources > 0));
    if (missingEvidence.length) {
      failures++;
      const detail = JSON.stringify({
        query: gateProbe.query,
        directSearchResults: gateProbe.resultCount,
        affectedTurns: missingEvidence.map((turn) => ({ site: turn.site, mode: turn.mode, route: turn.apiCalls.map((call) => call.route), apiSources: turn.apiCalls.map((call) => call.sources), answer: turn.answerExcerpt })),
        finding: 'The public search endpoint returned live web results, but the visitor chat API did not attach any sources for the same current-fact question.',
      });
      console.log(`::warning title=Live search source handoff mismatch · Shaheen::${esc(detail.slice(0, 6000))}`);
    }
  }
} finally {
  await browser.close().catch(() => undefined);
}

if (failures) process.exitCode = 1;
