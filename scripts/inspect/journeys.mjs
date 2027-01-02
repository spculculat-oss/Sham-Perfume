/**
 * «رحلات المتصفح الحرجة + الأساسيات البصرية»: opens the site in Chrome like a visitor and drives the
 * journeys a broken deploy would silently kill — store grid → add to cart → cart drawer with checkout
 * steps (and the cart surviving a reload), creating a perfume project in the studio and finding it
 * after a reload (localStorage persistence), and Shaheen's instant reflex answer («الشحن لمصر بكام؟»)
 * with its price and source. On every approved size (390×844, 720×800, 800×900, 1440×900) it also
 * captures home/store/studio/product screenshots and compares them with the baselines in
 * tests/visual-baselines (canvas pixel diff in the browser; INSPECT_UPDATE_BASELINES=1 re-seeds them).
 * Results are GitHub annotations; screenshots are attached to the run. Runs against the live site
 * (INSPECT_SITE), like scripts/inspect/products.mjs. Slice A3 of docs/SHAM_FOUNDATIONS_GAP_AUDIT.md (A).
 * Usage (CI): PUPPETEER_PATH=/tmp/pp/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js node scripts/inspect/journeys.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const { default: puppeteer } = await import(process.env.PUPPETEER_PATH || 'puppeteer-core');
const SITE = (process.env.INSPECT_SITE || 'https://spculculat-oss.github.io/Sham-Perfume/').replace(/\/?$/, '/');
const SHOTS = process.env.INSPECT_SHOTS || '/tmp/shots';
const UPDATE = process.env.INSPECT_UPDATE_BASELINES === '1';
const TOLERANCE_PCT = Number(process.env.VISUAL_TOLERANCE_PCT || 1.5);
const SIZES = [
  { width: 390, height: 844, mobile: true },
  { width: 720, height: 800, mobile: true },
  { width: 800, height: 900, mobile: true },
  { width: 1440, height: 900, mobile: false },
];
const BASELINES = new URL('../../tests/visual-baselines/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
mkdirSync(BASELINES, { recursive: true });

const esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A');
const note = (level, title, body) => console.log(`::${level} title=${esc(title).replace(/[:,]/g, ' ')}::${esc(body)}`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let problems = 0;
const problem = (title, body) => { problems++; note('error', title, body); };

// The product screen's SKU comes from the shipped catalog (first entry whose Arabic name is written).
const productSku = () => {
  try {
    const file = JSON.parse(readFileSync(new URL('../../src/data/live/store-catalog.json', import.meta.url), 'utf8'));
    const hit = Object.entries(file.entries || {}).find(([, e]) => /[\u0600-\u06FF]/.test(e.nameAr || ''));
    if (hit) return hit[0];
  } catch { /* fall through */ }
  return 'LAT-097';
};
const SKU = process.env.INSPECT_PRODUCT_SKU || productSku();
const SCREENS = [
  { id: 'home', hash: '' },
  { id: 'store', hash: '#store' },
  { id: 'studio', hash: '#studio' },
  { id: 'product', hash: `#product=${SKU}` },
];

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--force-device-scale-factor=1', '--hide-scrollbars'],
});

const newPageAt = async (size) => {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  if (size.mobile) {
    await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
    await page.setViewport({ width: size.width, height: size.height, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  } else {
    await page.setViewport({ width: size.width, height: size.height });
  }
  await page.setExtraHTTPHeaders({ 'Accept-Language': 'ar-EG,ar;q=0.9' });
  await page.emulateTimezone('Africa/Cairo');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]).catch(() => {});
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'language', { get: () => 'ar-EG' });
    Object.defineProperty(navigator, 'languages', { get: () => ['ar-EG', 'ar'] });
    try {
      localStorage.setItem('sham_perfume_user_language', 'ar');
      localStorage.setItem('sham_perfume_user_override_lang', 'ar');
      // `at` ≈ now (slightly ahead, so it beats the page-open timestamp): a manual pick made on this visit is
      // protected by followEntryCountry — without it the runner's US geo answer overwrites the EG seed and
      // Shaheen's EGP reflex prices render converted to USD (localizeChatPrices), failing the reflex journey.
      localStorage.setItem('sham-store-country', JSON.stringify({ code: 'EG', manual: true, at: Date.now() + 3600000 }));
    } catch { /* opaque origin before the first page */ }
  });
  return { page, errors };
};

/** Open a hash screen the way products.mjs does: land once so language/country stick, then go and reload. */
const openHash = async (page, hash) => {
  await page.goto(SITE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.evaluate(() => {
    try {
      localStorage.setItem('sham_perfume_user_language', 'ar');
      localStorage.setItem('sham_perfume_user_override_lang', 'ar');
      localStorage.setItem('sham_perfume_user_country_code', 'EG');
      localStorage.setItem('sham-store-country', JSON.stringify({ code: 'EG', manual: true, at: Date.now() + 3600000 }));
    } catch { /* private mode */ }
  });
  await page.goto(`${SITE}${hash}`, { waitUntil: 'networkidle2', timeout: 60_000 });
  await page.reload({ waitUntil: 'networkidle2', timeout: 60_000 });
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), { timeout: 8_000 }).catch(() => {});
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(1200);
};

const overflowOf = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

// Pixel diff inside the browser: fraction of pixels whose channel delta exceeds the threshold.
const diffPage = await browser.newPage();
await diffPage.goto('about:blank');
const diffJpegs = (aB64, bB64) => diffPage.evaluate(async ([a, b]) => {
  const load = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  if (ia.width !== ib.width || ia.height !== ib.height) return { pct: 100, why: `size ${ia.width}x${ia.height} != ${ib.width}x${ib.height}` };
  const cv = document.createElement('canvas'); cv.width = ia.width; cv.height = ia.height;
  const cx = cv.getContext('2d');
  cx.drawImage(ia, 0, 0); const da = cx.getImageData(0, 0, cv.width, cv.height).data;
  cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(ib, 0, 0); const db = cx.getImageData(0, 0, cv.width, cv.height).data;
  let diff = 0;
  for (let i = 0; i < da.length; i += 4) {
    if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 48) diff++;
  }
  return { pct: (diff / (ia.width * ia.height)) * 100 };
}, [`data:image/jpeg;base64,${aB64}`, `data:image/jpeg;base64,${bB64}`]);

// ── 1) Visual screens × approved sizes (screenshots, sideways-scroll, baselines) ──────────────────
// Seeded/missing/OK outcomes are aggregated into one annotation each: sixteen near-identical
// annotations flood the check-run annotation cap and used to push the journey results out (slice A3c).
const seededLabels = [];
const missingLabels = [];
const okLabels = [];
for (const size of SIZES) {
  for (const screen of SCREENS) {
    const label = `${screen.id} ${size.width}x${size.height}`;
    const { page, errors } = await newPageAt(size);
    try {
      await openHash(page, screen.hash);
      const overflow = await overflowOf(page);
      if (overflow > 4) problem(label, `page scrolls sideways by ${overflow}px`);
      if (errors.length) problem(label, `JS errors: ${errors.join(' / ')}`);
      const shot = await page.screenshot({ type: 'jpeg', quality: 85 });
      writeFileSync(`${SHOTS}/${screen.id}-${size.width}x${size.height}.jpg`, shot);
      const baselinePath = `${BASELINES}${screen.id}-${size.width}x${size.height}.jpg`;
      if (UPDATE) {
        writeFileSync(baselinePath, shot);
        seededLabels.push(label);
      } else if (!existsSync(baselinePath)) {
        missingLabels.push(label);
      } else {
        const { pct, why } = await diffJpegs(readFileSync(baselinePath).toString('base64'), shot.toString('base64'));
        if (why) problem(label, why);
        else if (pct > TOLERANCE_PCT) problem(label, `${pct.toFixed(2)}% of pixels differ from baseline (tolerance ${TOLERANCE_PCT}%) — deliberate UI change? re-seed baselines`);
        else okLabels.push(`${label} (${pct.toFixed(2)}%)`);
      }
    } catch (e) {
      problem(label, String(e).slice(0, 300));
    }
    await page.close();
  }
}
if (seededLabels.length) note('notice', 'Visual baselines seeded', `${seededLabels.length} written: ${seededLabels.join(', ')}`);
if (missingLabels.length) problem('Visual baselines missing', `${missingLabels.length} missing — seed with a dispatch run (update_baselines): ${missingLabels.join(', ')}`);
if (okLabels.length) note('notice', 'Visual comparisons OK', `${okLabels.length} within ${TOLERANCE_PCT}% tolerance: ${okLabels.join(', ')}`);

// ── 2) Store journey: grid → add to cart → drawer with checkout steps → survives reload ───────────
try {
  const { page, errors } = await newPageAt(SIZES[0]);
  await openHash(page, '#store');
  await page.waitForSelector('[data-testid="store-grid"]', { timeout: 30_000 });
  await page.waitForSelector('[data-testid="store-add-to-cart"]', { timeout: 30_000 });
  const clicked = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('[data-testid="store-add-to-cart"]')];
    const btn = buttons.find((b) => !b.disabled) || buttons[0];
    if (!btn) return false;
    btn.scrollIntoView({ block: 'center' });
    btn.click();
    return true;
  });
  if (!clicked) throw new Error('no enabled add-to-cart button on the store grid');
  await page.waitForFunction(() => {
    try { return Object.keys(JSON.parse(localStorage.getItem('sham-store-cart') || '{}')).length > 0; } catch { return false; }
  }, { timeout: 15_000 });
  await page.evaluate(() => document.querySelector('[data-testid="store-cart-button"]')?.click());
  await page.waitForSelector('[data-testid="store-cart"]', { timeout: 15_000 });
  const steps = await page.$('[data-testid="checkout-steps"]');
  if (!steps) throw new Error('cart drawer opened without the checkout steps (basket → delivery & payment)');
  await openHash(page, '#store');
  const persisted = await page.evaluate(() => {
    try { return Object.keys(JSON.parse(localStorage.getItem('sham-store-cart') || '{}')).length > 0; } catch { return false; }
  });
  if (!persisted) throw new Error('cart did not survive a reload (sham-store-cart)');
  if (errors.length) throw new Error(`JS errors: ${errors.join(' / ')}`);
  note('notice', 'Journey: store → cart', 'add-to-cart, drawer with checkout steps, cart persisted across reload');
  await page.close();
} catch (e) {
  problem('Journey: store → cart', String(e).slice(0, 300));
}

// ── 3) Project journey: create in the studio → listed → survives reload ───────────────────────────
try {
  const { page, errors } = await newPageAt(SIZES[0]);
  const name = 'مشروع اختبار المتصفح';
  await openHash(page, '#studio');
  await page.waitForSelector('input[aria-label="اسم المشروع الجديد"]', { timeout: 30_000 });
  await page.type('input[aria-label="اسم المشروع الجديد"]', name);
  await page.keyboard.press('Enter');
  await page.waitForFunction((n) => document.body.innerText.includes(n), { timeout: 15_000 }, name);
  const stored = await page.evaluate((n) => (localStorage.getItem('sham_perfume_projects_v1') || '').includes(n), name);
  if (!stored) throw new Error('project name not in sham_perfume_projects_v1 after create');
  await openHash(page, '#studio');
  await page.waitForFunction((n) => document.body.innerText.includes(n), { timeout: 15_000 }, name);
  if (errors.length) throw new Error(`JS errors: ${errors.join(' / ')}`);
  note('notice', 'Journey: project create', 'created in the studio, persisted in localStorage, still listed after reload');
  await page.close();
} catch (e) {
  problem('Journey: project create', String(e).slice(0, 300));
}

// ── 4) Shaheen journey: instant reflex answer with price + source, no waiting on the engine ───────
try {
  const { page, errors } = await newPageAt(SIZES[0]);
  const apiCalls = [];
  page.on('response', async (res) => {
    try {
      const url = new URL(res.url());
      if (!url.pathname.startsWith('/api/')) return;
      let extra = '';
      if (url.pathname.includes('/chat') && res.request().method() === 'POST') {
        extra = (await res.text().catch(() => '')).slice(0, 160).replace(/\s+/g, ' ');
      }
      apiCalls.push(`${res.request().method()} ${url.pathname} -> ${res.status()}${extra ? ` ${extra}` : ''}`);
    } catch { /* ignore */ }
  });
  // Request-side capture: which questions actually POSTed to /api/chat (and the exact text sent).
  const chatReqs = [];
  page.on('request', (req) => {
    try {
      const url = new URL(req.url());
      if (url.pathname.includes('/api/chat') && req.method() === 'POST') {
        let msg = '';
        try { msg = String(JSON.parse(req.postData() || '{}').message || '').slice(0, 50); } catch { /* ignore */ }
        chatReqs.push(msg);
      }
    } catch { /* ignore */ }
  });
  await openHash(page, '');
  // Stage-wise diagnostics file (uploaded with the screenshots artifact): survives annotation caps and crashes.
  const diagLines = [];
  const flushDiag = (stage) => { try { writeFileSync(`${SHOTS}/reflex-diagnostics.txt`, [...diagLines, `[${stage}] api=${JSON.stringify(apiCalls.slice(-8))}`].join('\n')); } catch { /* ignore */ } };
  // Ask a chat surface: click the launcher whose title matches, type the question into that surface's own
  // box (the visitor chat uses a textarea, the lab an input — both maxlength 4000, tagged here by visibility),
  // submit that form, and watch for a bubble holding every expected fragment. The visitor surface is the
  // floating chatbot; the lab nav button (خبير المعمل) opens a different chat sharing the same store — trying
  // both separates a wrong-surface harness mistake from a dead reflex (slice A3c). A greeting probe in the
  // visitor chat then separates "the local path is bypassed entirely" (agent/attached flags) from
  // "the reflex branch specifically does not match in the deployed bundle".
  const askInChat = async (titleRe, question, expectParts, waitMs, alreadyOpen = false) => {
    const found = await page.waitForFunction((src) => [...document.querySelectorAll('button[title]')].some((b) => new RegExp(src, 'i').test(b.title)), { timeout: 30_000 }, titleRe).then(() => true).catch(() => false);
    if (!found) return { clicked: null, panel: '', typed: '', ok: false };
    const clicked = alreadyOpen ? { title: '(already open)' } : await page.evaluate((src) => {
      const b = [...document.querySelectorAll('button[title]')].find((x) => new RegExp(src, 'i').test(x.title));
      const info = b ? { title: b.title, aria: b.getAttribute('aria-label') || '' } : null;
      b?.click();
      return info;
    }, titleRe).catch(() => null);
    const tagged = await page.waitForFunction(() => {
      const boxes = [...document.querySelectorAll('form textarea[maxlength="4000"], form input[maxlength="4000"]')];
      boxes.forEach((e) => e.removeAttribute('data-journey-box'));
      const el = boxes.find((e) => e.getClientRects().length > 0);
      if (!el) return false;
      el.setAttribute('data-journey-box', '1');
      return true;
    }, { timeout: 15_000 }).then(() => true).catch(() => false);
    if (!tagged) return { clicked, panel: '', typed: '', ok: false };
    await wait(900);
    const BOX = '[data-journey-box="1"]';
    const panel = await page.evaluate((sel) => {
      const form = document.querySelector(sel)?.closest('form');
      const box = form?.closest('[class*="fixed"],aside,section') || form?.parentElement;
      return (box?.className || '').toString().slice(0, 100);
    }, BOX).catch(() => '');
    await page.type(BOX, question).catch(() => {});
    const typed = await page.evaluate((sel) => document.querySelector(sel)?.value || '', BOX).catch(() => '');
    const typedCps = [...typed].map((c) => c.codePointAt(0).toString(16)).join(' ');
    await page.evaluate((sel) => {
      const input = document.querySelector(sel);
      const form = input?.closest('form');
      const btn = form?.querySelector('button[type="submit"]');
      if (btn) btn.click();
      else if (input) input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    }, BOX).catch(() => {});
    const ok = await page.waitForFunction((parts) => [...document.querySelectorAll('div.font-sans')].some((el) => { const t = el.textContent || ''; return t.length < 4000 && parts.every((p) => t.includes(p)); }), { timeout: waitMs }, expectParts).then(() => true).catch(() => false);
    return { clicked, panel, typed, typedCps, ok };
  };
  const floating = await askInChat('شات بوت|Master Perfumer|Chatbot', 'الشحن لمصر بكام؟', ['المصدر', 'ج.م'], 30_000);
  diagLines.push(`floating=${JSON.stringify(floating)}`);
  flushDiag('after-floating');
  if (!floating.ok) {
    const anywhere = await page.evaluate(() => document.body.innerText.includes('المصدر')).catch(() => false);
    diagLines.push(`sourceTextAnywhere=${anywhere}`);
    const apiBeforeGreet = apiCalls.length;
    const greeting = await askInChat('شات بوت|Master Perfumer|Chatbot', 'هاي', ['أهلاً وسهلاً'], 20_000, true);
    const greetChatCalls = apiCalls.slice(apiBeforeGreet).filter((c) => c.includes('/chat'));
    const greetingOk = greeting.ok;
    diagLines.push(`greeting=${JSON.stringify(greeting)} chatCallsDuringGreeting=${JSON.stringify(greetChatCalls)}`);
    flushDiag('after-greeting');
    // Alcohol dilution is another quick app (after reflex in quickAnswer): local answer ⇒ quickAnswer runs
    // and only its reflex branch misses; a server answer ⇒ quickAnswer is bypassed wholesale in the bundle.
    const apiBeforeAlcohol = apiCalls.length;
    const alcohol = await askInChat('شات بوت|Master Perfumer|Chatbot', 'عايز أخفف كحول 96% إلى 70%', ['تخفيف الكحول'], 20_000, true);
    const alcoholChatCalls = apiCalls.slice(apiBeforeAlcohol).filter((c) => c.includes('/chat'));
    const alcoholOk = alcohol.ok;
    diagLines.push(`alcohol=${JSON.stringify(alcohol)} chatCallsDuringAlcohol=${JSON.stringify(alcoholChatCalls)}`);
    flushDiag('after-alcohol');
    // The reflex entry's own recorded question, verbatim: separates a matcher nuance from a dead data path.
    const exact = await askInChat('شات بوت|Master Perfumer|Chatbot', 'الشحن لـمصر بكام؟', ['المصدر', 'ج.م'], 20_000, true);
    diagLines.push(`exactQuestion=${JSON.stringify(exact)}`);
    flushDiag('after-exact');
    const apiBeforeCustoms = apiCalls.length;
    const customs = await askInChat('شات بوت|Master Perfumer|Chatbot', 'جمارك مصر كام؟', ['جمارك مصر'], 20_000, true);
    diagLines.push(`customs=${JSON.stringify(customs)} chatCalls=${JSON.stringify(apiCalls.slice(apiBeforeCustoms).filter((c) => c.includes('/chat')))}`);
    const saudi = await askInChat('شات بوت|Master Perfumer|Chatbot', 'الشحن للسعودية بكام؟', ['ج.م'], 20_000, true);
    diagLines.push(`saudi=${JSON.stringify(saudi)}`);
    flushDiag('after-customs-saudi');
    const lab = await askInChat('خبير المعمل|Master AI Lab|Shahin AI|شاهين AI', 'الشحن لمصر بكام؟', ['المصدر', 'ج.م'], 30_000);
    diagLines.push(`lab=${JSON.stringify(lab)}`);
    flushDiag('after-lab');
    const diag = await page.evaluate(async () => {
      // What reflex data + matcher + quickAnswer does the deployed bundle actually carry? (fetch the
      // loaded chunks, run the bundle's own matcher/reflexAnswer in this page, capture quickAnswer's text)
      let bundleSnippet = '';
      let nhWindow = '';
      let pmProbe = '';
      try {
        const urls = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.includes('.js'));
        for (const u of urls) {
          const txt = await (await fetch(u)).text().catch(() => '');
          const i = txt.indexOf('reflex-ship-EG');
          if (i >= 0 && !bundleSnippet) bundleSnippet = `${u.split('/').pop()}: ${txt.slice(i, i + 240)}`;
          const rIdx = txt.indexOf('app:`reflex`');
          if (rIdx >= 0 && !nhWindow) nhWindow = txt.slice(Math.max(0, rIdx - 950), rIdx + 450);
          if (i >= 0 && !pmProbe) {
            try {
              const iOm = txt.indexOf('Om=Dm', i);
              const iDm = txt.lastIndexOf('Dm=', iOm);
              const iFm = txt.indexOf('function Fm(', iOm);
              const iFmEnd = txt.indexOf('var Im=', iFm);
              if (iDm < 0 || iFm < 0 || iFmEnd < 0) pmProbe = 'anchors missing';
              else {
                const win = txt.slice(iDm, iFmEnd);
                const fn = new Function(`${win}; return (Pm('الشحن لمصر بكام؟')?.id || 'NO-MATCH') + '|' + String(Fm('الشحن لمصر بكام؟','ar') || '').slice(0, 45);`);
                pmProbe = String(fn());
              }
            } catch (err) { pmProbe = `eval-error: ${String(err).slice(0, 140)}`; }
          }
          if (bundleSnippet && nhWindow && pmProbe) break;
        }
      } catch (err) { pmProbe = `probe-error: ${String(err).slice(0, 140)}`; }
      const bubbleTexts = [...document.querySelectorAll('div.font-sans[dir="auto"]')].map((el) => (el.textContent || '').trim());
      return {
        htmlLang: document.documentElement.lang || '',
        bubbles: bubbleTexts.map((t) => t.slice(0, 120)),
        lastBubbleFull: bubbleTexts.filter((t) => t.includes('الشحن لأول')).pop()?.slice(0, 420) || '',
        lsLang: Object.keys(localStorage).filter((k) => /lang|locale|country|currency/i.test(k)).map((k) => `${k}=${String(localStorage.getItem(k)).slice(0, 40)}`),
        bundleSnippet,
        nhWindow,
        pmProbe,
      };
    }).catch(() => ({}));
    throw new Error(`PM>>${diag.pmProbe || ''}<<REQS>>${JSON.stringify(chatReqs)}<<NH>>${diag.nhWindow || ''}<<LASTBUBBLE>>${diag.lastBubbleFull || ''}<<REFLEX>> floatingOk=${floating.ok} greeting=${greetingOk} alcohol=${alcoholOk} exactOk=${exact.ok} customsOk=${customs.ok} saudiOk=${saudi.ok} labOk=${lab.ok} anywhere=${anywhere} html=${diag.htmlLang} ls=${JSON.stringify(diag.lsLang || [])}`);
  }
  diagLines.push('answered=true (visitor chat)');
  flushDiag('done');
  if (errors.length) throw new Error(`JS errors: ${errors.join(' / ')}`);
  note('notice', 'Journey: Shaheen reflex', 'shipping answer with EGP price and source in the visitor chat, answered instantly');
  await page.close();
} catch (e) {
  problem('Journey: Shaheen reflex', String(e).slice(0, 3400));
}

await browser.close();
note(problems ? 'error' : 'notice', 'Journeys and visual checks', problems ? `${problems} problem(s) found` : `all journeys pass; ${SCREENS.length * SIZES.length} screens match baselines within ${TOLERANCE_PCT}%`);
process.exit(problems ? 1 : 0);
