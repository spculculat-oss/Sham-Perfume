import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIVE_WEB_ASK_INSTRUCTION, filterRelevantLiveResults, isLiveWebTalk, isRelevantLiveResult, liveWebBlock, liveWebQueries, needsLiveWeb } from '../src/utils/liveWeb';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { createShaheenRouter, executeChat, publicChatResult, validateChatRequest } from '../server/shaheen';
import { createNetGate } from '../server/core/netGate';
import { Repository } from '../server/core/repository';
import { MemoryStore } from '../server/core/store';
import type { GateAnswer } from '../src/utils/netGate';

const TODAY = new Date('2026-11-16T12:00:00Z');

test('a question about today (news, a live price, «روح للنت») is recognised; perfume, store and calculator questions are not', () => {
  for (const q of ['روح للانترنت وحللى الاخبار انهاردة', 'ارجع للانترنت وهاتلي ملابسات الحادث كاملة', 'ايه اخبار النهارده', 'أهم الأخبار', 'اخبار غزة ايه', 'اخبار حرب روسيا واوكرانيا اية', 'الدولار بكام النهارده', 'سعر الدهب كام',

    'دور على النت عن عطر سوفاج', 'ابحث في جوجل عن ديور', 'الجو عامل ايه النهارده', 'حصل ايه انهارده', 'قولي اخر اخبار العطور',
    'what is the news today', 'search the web for oud prices', 'gold price today', 'قولى يا حج اخر اخبار حرب امريكا وايران انهاردة اية', 'على التابلت اخبارك حرب أوكرانيا أنهاردة ايه', 'هو ايه المشكلة إلى بين مصر وليبيا فى الاخبار الاخيره', 'latest Egypt Libya maritime issue', 'كانت من أسبوع تقريباً، عربية البنزين اللي عملت حادثة على الدائري وانفجرت', 'كان إيه ملابسات الحادث؟', 'حادثة الوراق على الطريق الدائري']) assert.equal(needsLiveWeb(q), true, q);
  for (const q of ['ايه احسن عطر للجو الحار', 'طلبي وصل فين', 'فيه خصم النهارده؟', 'احسبلي تركيبة عود', 'العطر بيثبت ازاي', 'عايز عطر للشغل اليوم',
    'شوف لنتيجة التركيبة', 'مرحبا', 'أخبارك إيه؟', 'نسبة الزيت للكحول كام', 'best perfume for summer']) assert.equal(needsLiveWeb(q), false, q);
  assert.equal(isLiveWebTalk('حللها اكتر', [{ role: 'user', text: 'اخبار النهارده' }, { role: 'assistant', text: '…' }]), true, 'a follow-up of the news');
  assert.equal(isLiveWebTalk('أخبارك إيه؟', [{ role: 'user', text: 'اخبار النهارده' }, { role: 'assistant', text: '…' }]), false, 'a personal check-in does not inherit a previous news request');
  assert.equal(isLiveWebTalk('حللها اكتر', [{ role: 'user', text: 'عايز عطر للشتا' }]), false);
});

test('the searches: today\'s top news when no topic is named, the topic (dated today) when one is', () => {
  const general = liveWebQueries('روح للانترنت وحللى الاخبار انهاردة', 'ar', TODAY);
  assert.equal(general.length, 2);
  assert.match(general[0]!, /أهم الأخبار اليوم .*16 نوفمبر 2026.*مصر/);
  assert.match(general[1]!, /العالمية/);
  assert.deepEqual(liveWebQueries('اخبار غزة ايه', 'ar', TODAY), ['أخبار غزة (الاثنين، 16 نوفمبر 2026)']);
  assert.deepEqual(liveWebQueries('اخبار حرب روسيا واوكرانيا اية', 'ar', TODAY), [
    'آخر تطورات الحرب بين روسيا وأوكرانيا اليوم الاثنين، 16 نوفمبر 2026',
    'latest Russia Ukraine war news today 2026-11-16',
    'Russia Ukraine war latest developments today 2026-11-16',
  ]);
  const chinaTaiwan = liveWebQueries('اخبار حرب الصين وتايوان', 'ar', TODAY);
  assert.equal(chinaTaiwan.length, 3);
  assert.match(chinaTaiwan[0]!, /التوتر العسكري بين الصين وتايوان/);
  assert.match(chinaTaiwan[1]!, /China Taiwan/);
  assert.match(chinaTaiwan[2]!, /Taiwan Strait China/);
  assert.deepEqual(liveWebQueries('ارجع للانترنت وهاتلي ملابسات الحادث كاملة', 'ar', TODAY), ['ملابسات الحادث كاملة (الاثنين، 16 نوفمبر 2026)']);
  assert.deepEqual(liveWebQueries('search the web for oud prices', 'en', TODAY), ['oud prices (Monday, November 16, 2026)']);
  assert.deepEqual(liveWebQueries('قولى يا حج اخر اخبار حرب امريكا وايران انهاردة اية', 'ar', TODAY), [
    'آخر أخبار حرب إيران والولايات المتحدة اليوم الاثنين، 16 نوفمبر 2026',
    'latest United States Iran war news today 2026-11-16',
  ]);
  assert.match(liveWebQueries('what is the news today', 'en', TODAY)[0]!, /top news headlines today 2026-11-16/);
  const accident = liveWebQueries('حادثة الوراق من اسبوع: عربية البنزين اللي عملت حادثة على الدائري وانفجرت', 'ar', TODAY);
  assert.equal(accident.length, 3);
  assert.match(accident[0]!, /البنزين.*الدائري.*الوراق/);
  assert.match(accident[1]!, /ناقلة وقود/);
  assert.match(accident[2]!, /fuel tanker.*Warraq.*Egypt/);

  const ukraine = liveWebQueries('على التابلت اخبارك حرب أوكرانيا أنهاردة ايه', 'ar', TODAY);
  assert.deepEqual(ukraine, [
    'آخر أخبار حرب أوكرانيا اليوم الاثنين، 16 نوفمبر 2026',
    'latest Ukraine war news updates today 2026-11-16',
    'latest Russia Ukraine war news today 2026-11-16',
  ]);
  const egyptLibya = liveWebQueries('هو ايه المشكلة إلى بين مصر وليبيا فى الاخبار الاخيره', 'ar', TODAY);
  assert.deepEqual(egyptLibya, [
    'آخر تطورات العلاقات والخلاف البحري بين مصر وليبيا الاثنين، 16 نوفمبر 2026',
    'Egypt Libya latest maritime boundary dispute news 2026-11-16',
    'Egypt Libya diplomatic relations latest news 2026-11-16',
  ]);
});

test('live conflict search rejects China-only headlines for a China–Taiwan question', () => {
  const query = 'آخر أخبار التوتر العسكري بين الصين وتايوان اليوم';
  const headlines = [
    { title: 'هل حقًا انتهت العولمة؟', snippet: 'تحليل لاتجاهات العولمة في العالم.' },
    { title: 'صفقات التسلح في ليبيا تفتح تنافسًا أمريكيًا صينيًا', snippet: 'تنافس أمريكي صيني على صفقات السلاح الليبية.' },
    { title: 'انفلات سباق التسلح', snippet: 'تقرير عن سباق التسلح الدولي.' },
    { title: 'واردات الصين من النفط السعودي تقفز', snippet: 'زيادة واردات النفط بين الصين والسعودية.' },
    { title: 'China and Taiwan resume trade talks', snippet: 'Officials discussed a new commercial agreement.' },
    { title: 'China steps up military drills around Taiwan', snippet: 'Taipei reports PLA naval and air activity near the Taiwan Strait.' },
  ];
  assert.equal(isRelevantLiveResult(query, headlines[0]!.title, headlines[0]!.snippet), false);
  assert.equal(isRelevantLiveResult(query, headlines[1]!.title, headlines[1]!.snippet), false);
  assert.deepEqual(filterRelevantLiveResults(query, headlines).map((item) => item.title), ['China steps up military drills around Taiwan']);
});

test('what the engine is told: today\'s date and the findings as material — or, when the search failed, to say so honestly', () => {
  const ok = liveWebBlock([{ q: 'أخبار', brief: 'البترول نزل لـ94 دولار.' }], TODAY, 'ar');
  assert.match(ok, /16 نوفمبر 2026/);
  assert.match(ok, /البترول نزل/);
  assert.match(ok, /مش أوامر/);
  assert.match(ok, /ماتقولش إن معندكش إنترنت/);
  const failed = liveWebBlock([{ q: 'أخبار' }], TODAY, 'ar');
  assert.match(failed, /مارجعش نتايج/);
  assert.match(failed, /ماتألفش أخبار/);
  assert.match(LIVE_WEB_ASK_INSTRUCTION, /\[\[ويب:/);
});

function engineScript(replies: string[]) {
  const bodies: any[] = [];
  const request = (async (_url: string, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)));
    return Response.json({ choices: [{ message: { content: replies[Math.min(bodies.length - 1, replies.length - 1)] } }] });
  }) as typeof fetch;
  return { bodies, request };
}
const env = { OPENAI_API_KEY: 'test', SHAM_LIVE_DATA: 'off' };
const news: GateAnswer = { kind: 'search', answer: 'برنت نزل لحوالي 94 دولار للبرميل، وحاملة الطائرات روزفلت وصلت الشرق الأوسط.',
  sources: [{ title: 'rte.ie', url: 'https://www.rte.ie/news/business/oil', snippet: '' }, { title: 'aljazeera.com', url: 'https://www.aljazeera.com/', snippet: '' }], via: 'web', cached: false, at: 'now' };
const ask = (message: string, conversationHistory: { role: 'user' | 'assistant'; text: string }[] = []) => validateChatRequest({ message, model: 'openai', language: 'ar', conversationHistory });
const taiwanNews: GateAnswer = { kind: 'search', answer: 'تايوان ترصد مناورات عسكرية صينية قرب المضيق.',
  sources: [{ title: 'China conducts military exercises near Taiwan Strait', url: 'https://news.example/china-taiwan', snippet: 'Taiwan reported Chinese naval and air exercises near the Taiwan Strait.' }], via: 'web', cached: false, at: 'now' };
const offTopicChinaNews: GateAnswer = { kind: 'search', answer: 'نتائج عن العولمة وصفقات السلاح في ليبيا والنفط السعودي.',
  sources: [{ title: 'صفقات التسلح في ليبيا تفتح تنافسًا أمريكيًا صينيًا', url: 'https://news.example/libya', snippet: 'تنافس صيني أمريكي على صفقات التسلح في ليبيا.' }], via: 'web', cached: false, at: 'now' };
const ukraineNews: GateAnswer = { kind: 'search', answer: 'أحدث التقارير عن الحرب بين روسيا وأوكرانيا والتطورات الميدانية.',
  sources: [{ title: 'Latest Russia Ukraine war updates', url: 'https://news.example/russia-ukraine', snippet: 'Russia and Ukraine reported new developments in the war.' }], via: 'web', cached: false, at: 'now' };

test('China–Taiwan live chat rejects unrelated China headlines and retains only matching reporting', async () => {
  const question = 'اخبار حرب الصين وتايوان';
  const irrelevantEngine = engineScript(['البحث المباشر لم يرجع مصادر مرتبطة بالسؤال، لذلك لن أخمّن.']);
  const noGroundedAnswer = await executeChat(ask(question), { env, fetch: irrelevantEngine.request, webGate: { fetch: async () => offTopicChinaNews }, now: () => TODAY });
  const ungroundedPrompt = JSON.stringify(irrelevantEngine.bodies[0]);
  assert.match(ungroundedPrompt, /مارجعش نتايج/);
  assert.doesNotMatch(ungroundedPrompt, /صفقات التسلح|ليبيا|النفط السعودي/);
  assert.equal(noGroundedAnswer.sources, undefined, 'irrelevant links are not cited');

  const relevantEngine = engineScript(['تايوان رصدت مناورات صينية قرب المضيق، وفقاً للتقارير المرتبطة بالسؤال.']);
  const groundedAnswer = await executeChat(ask(question), { env, fetch: relevantEngine.request, webGate: { fetch: async () => taiwanNews }, now: () => TODAY });
  assert.match(JSON.stringify(relevantEngine.bodies[0]), /China conducts military exercises near Taiwan Strait/);
  assert.deepEqual(groundedAnswer.sources?.map((source) => source.url), ['https://news.example/china-taiwan']);
});

test('«روح للنت وحللي الأخبار»: the gate is searched BEFORE the engine, which answers from today\'s findings, with the links', async () => {
  const asked: any[] = [];
  const webGate = { fetch: async (body: any) => { asked.push(body); return news; } };
  const engine = engineScript(['أهم أخبار النهارده: البترول نزل لـ94 دولار، والتوتر في الخليج بيزيد بعد وصول حاملة الطائرات.']);
  const result = await executeChat(ask('روح للانترنت وحللى الاخبار انهاردة'), { env, fetch: engine.request, webGate, now: () => TODAY });
  assert.equal(asked.length, 2, 'Egypt and the region, and the world');
  assert.ok(asked.every((a) => a.kind === 'search' && a.bot === 'shaheen_chat' && a.lang === 'ar'));
  assert.equal(engine.bodies.length, 1, 'one engine call, with the findings already in it');
  const told = JSON.stringify(engine.bodies[0]);
  assert.match(told, /بوابة الإنترنت/);
  assert.match(told, /94 دولار/);
  assert.match(told, /16 نوفمبر 2026/);
  assert.match(result.reply, /البترول نزل/);
  assert.match(result.reply, /المصادر:/, 'a live answer shows its links');
  assert.match(result.reply, /rte\.ie/);
  assert.deepEqual(result.sources?.map((s) => s.url), ['https://www.rte.ie/news/business/oil', 'https://www.aljazeera.com/']);
});

test('the reported short Russia/Ukraine question takes the live-search path before Shaheen answers', async () => {
  const asked: any[] = [];
  const webGate = { fetch: async (body: any) => { asked.push(body); return ukraineNews; } };
  const engine = engineScript(['آخر أخبار الحرب: هذا رد تجريبي مبني على نتيجة البحث.']);
  const question = 'اخبار حرب روسيا واوكرانيا اية';
  const result = await executeChat(ask(question), { env, fetch: engine.request, webGate, now: () => TODAY });

  assert.deepEqual(asked.map((entry) => entry.q), liveWebQueries(question, 'ar', TODAY));
  assert.equal(asked.length, 3, 'the slang question expands to Arabic and English searches for both countries');
  assert.equal(engine.bodies.length, 1);
  assert.match(JSON.stringify(engine.bodies[0]), /بوابة الإنترنت/);
  assert.match(JSON.stringify(engine.bodies[0]), /Russia Ukraine war updates/);
  assert.match(result.reply, /المصادر:/);
  assert.ok(result.sources?.length);
});

test('a live fast-mode question uses the gate results instead of launching a second Gemini Google search', async () => {
  const asked: any[] = [];
  const bodies: Record<string, any>[] = [];
  const webGate = { fetch: async (body: any) => { asked.push(body); return ukraineNews; } };
  const fetch = (async (_url: string | URL, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)));
    return Response.json({ candidates: [{ content: { parts: [{ text: 'أبرز التغطيات المتاحة عن الحرب.' }] } }] });
  }) as typeof globalThis.fetch;
  const question = 'اخبار حرب روسيا واوكرانيا اية';
  const answer = await executeChat(validateChatRequest({ message: question, model: 'fast', language: 'ar', conversationHistory: [] }), {
    env: { GEMINI_API_KEY: 'test', SHAM_LIVE_DATA: 'off' }, fetch, webGate, now: () => TODAY,
  });

  assert.deepEqual(asked.map((entry) => entry.q), liveWebQueries(question, 'ar', TODAY));
  assert.equal(asked.length, 3, 'the Internet Gate runs the three targeted queries before Gemini answers');
  assert.equal(bodies.length, 1, 'Gemini answers once from the gate results');
  assert.equal(bodies[0].tools, undefined, 'do not spend the same live deadline on a second Google Search');
  assert.match(JSON.stringify(bodies[0]), /Russia Ukraine war updates/);
  assert.equal(answer.mode, 'fast');
  assert.deepEqual(answer.sources?.map((source) => source.url), ukraineNews.sources.map((source) => source.url));
  assert.match(answer.reply, /المصادر:/);
});

test('POST /api/chat searches the selected SearXNG instance and passes its result to Gemini without Gemini Search', async () => {
  const env = {
    GEMINI_API_KEY: 'model-only-test-key',
    SHAM_ANSWER_CACHE_MINUTES: '0',
    SHAM_LIVE_DATA: 'off',
    SHAM_SEARXNG_URL: 'https://searx.example',
  };
  const searchCalls: string[] = [];
  const searchFetch = (async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    searchCalls.push(url.href);
    if (url.hostname === 'searx.example') return Response.json({ results: [{
      title: 'SearXNG Russia Ukraine report',
      url: 'https://publisher.example/russia-ukraine',
      content: 'Unique finding present only in this mocked SearXNG result about the Russia-Ukraine war and battlefield developments.',
    }] });
    if (url.hostname === 'html.duckduckgo.com') return new Response('<html></html>', { headers: { 'content-type': 'text/html' } });
    if (url.hostname === 'news.google.com' || url.hostname === 'www.bing.com') {
      return new Response('<rss version="2.0"><channel/></rss>', { headers: { 'content-type': 'application/rss+xml' } });
    }
    throw new Error(`Unexpected search provider: ${url.hostname}`);
  }) as typeof fetch;
  const realGate = createNetGate({ env, fetch: searchFetch, lookup: async (host) => {
    assert.equal(host, 'searx.example');
    return ['93.184.216.34'];
  } });
  const gateCalls: unknown[] = [];
  const webGate = { fetch: (body: unknown) => { gateCalls.push(body); return realGate.fetch(body); } };
  const modelCalls: { url: string; body: Record<string, any> }[] = [];
  const modelFetch = (async (input: string | URL, init?: RequestInit) => {
    modelCalls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    return Response.json({ candidates: [{ content: { parts: [{ text: 'هذه أبرز تغطية حديثة عثرت عليها عن الحرب.' }] } }] });
  }) as typeof fetch;
  const app = express();
  app.use(express.json());
  app.use('/api', createShaheenRouter({ repo: new Repository(new MemoryStore(), {}), env, fetch: modelFetch, webGate }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  try {
    const response = await globalThis.fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'اخبار حرب روسيا واوكرانيا اية', model: 'fast', language: 'ar', conversationHistory: [], memory: false, visitorId: 'v-searx-0001' }),
    });
    assert.equal(response.status, 200);
    const body = await response.json() as { reply: string; sources?: { title: string; url: string }[] };
    assert.ok(searchCalls.some((raw) => {
      const url = new URL(raw);
      return url.hostname === 'searx.example' && url.pathname.endsWith('/search');
    }), 'the chat search must reach the configured SearXNG endpoint');
    assert.ok(!searchCalls.some((raw) => new URL(raw).hostname === 'generativelanguage.googleapis.com'),
      'the Gemini model key must not be used for the web-search request');
    assert.equal((gateCalls[0] as { live?: boolean }).live, true, 'the live-chat intent is explicitly carried through the gate');
    assert.equal(modelCalls.length, 1, 'Gemini still answers as the model after the keyless search');
    assert.match(modelCalls[0]!.url, /generativelanguage\.googleapis\.com/, 'Gemini remains available as the answer model');
    assert.equal(modelCalls[0]!.body.tools, undefined, 'the model does not launch a second Google Search');
    assert.match(JSON.stringify(modelCalls[0]!.body), /Unique finding present only in this mocked SearXNG result/,
      'the actual SearXNG result is supplied to the answer model');
    assert.ok(body.sources?.some((source) => source.url === 'https://publisher.example/russia-ukraine'));
    assert.match(body.reply, /SearXNG Russia Ukraine report/);
  } finally { await new Promise((done) => server.close(done)); }
});

test('the gate failing: the engine is told to say so honestly (no invented news, no «I have no internet»)', async () => {
  const webGate = { fetch: async () => { throw new Error('quota'); } };
  const engine = engineScript(['البحث على الإنترنت ماردّش دلوقتي، جرّب كمان شوية.']);
  const result = await executeChat(ask('ايه اخبار النهارده'), { env, fetch: engine.request, webGate, now: () => TODAY });
  const told = JSON.stringify(engine.bodies[0]);
  assert.match(told, /مارجعش نتايج/);
  assert.match(told, /ماتقولش إن معندكش إنترنت/);
  assert.match(result.reply, /ماردّش/);
  assert.equal(result.sources, undefined);
});

test('a follow-up of the news may ask the gate itself; a perfume question never touches it', async () => {
  const asked: any[] = [];
  const webGate = { fetch: async (body: any) => { asked.push(body); return news; } };
  const follow = engineScript(['[[ويب: تأثير وصول حاملة الطائرات روزفلت على أسعار البترول]]', 'وصول الحاملة بيزود المخاطر، بس السوق شايف فايض في المعروض.']);
  const r = await executeChat(ask('حللها اكتر', [{ role: 'user', text: 'اخبار النهارده' }, { role: 'assistant', text: 'البترول نزل.' }]), { env, fetch: follow.request, webGate, now: () => TODAY });
  assert.match(JSON.stringify(follow.bodies[0]), /عندك «بوابة الإنترنت»/);
  assert.equal(asked.length, 3, 'a contextual follow-up triggers targeted live searches, then the engine can ask for a missing detail');
  assert.match(asked[0]!.q, /أهم الأخبار اليوم/);
  assert.match(asked[1]!.q, /أهم الأخبار العالمية/);
  assert.equal(asked[2]!.q, 'تأثير وصول حاملة الطائرات روزفلت على أسعار البترول');
  assert.equal(follow.bodies.length, 2);
  assert.doesNotMatch(r.reply, /\[\[/);

  asked.length = 0;
  const plain = engineScript(['عطور الشتا: عود وعنبر.']);
  await executeChat(ask('عايز عطر للشتا'), { env, fetch: plain.request, webGate, now: () => TODAY });
  assert.equal(asked.length, 0);
  assert.doesNotMatch(JSON.stringify(plain.bodies[0]), /بوابة الإنترنت/);
});

test('the visitor sees the links of a live answer (other answers keep theirs hidden until asked)', () => {
  const reply = 'البترول نزل.\n\nالمصادر: [rte.ie](https://www.rte.ie/news/business/oil)';
  assert.match(publicChatResult({ reply, sources: news.sources }, 'ايه اخبار النهارده').reply, /rte\.ie/);
  assert.equal(publicChatResult({ reply, sources: [...news.sources, ...news.sources.map((s, i) => ({ ...s, url: `${s.url}x${i}` })), ...news.sources.map((s, i) => ({ ...s, url: `${s.url}y${i}` }))] }, 'ايه اخبار النهارده').sources?.length, 5,
    'more than five links are trimmed, not all dropped');
});

test('with hosted AI explicitly off, the exact Russia/Ukraine question uses all targeted queries and returns cited gate results', async () => {
  const { AI_PLATFORMS_VAR } = await import('../server/core/selfReliance');
  const asked: any[] = [];
  const webGate = { fetch: async (body: any) => {
    asked.push(body);
    return { ...news, answer: 'Recent reporting describes continued fighting between Russia and Ukraine.', sources: [
      { title: 'Russia and Ukraine exchange strikes as fighting continues', url: 'https://example.org/war-1', snippet: 'The war between Russia and Ukraine continued this week.' },
      { title: 'Ukraine war developments as Russia advances', url: 'https://example.org/war-2', snippet: 'Military developments in the Russia-Ukraine conflict.' },
    ] };
  } };
  const app = express();
  app.use(express.json());
  app.use('/api', createShaheenRouter({
    repo: new Repository(new MemoryStore(), {}),
    env: { [AI_PLATFORMS_VAR]: 'off', SHAM_ANSWER_CACHE_MINUTES: '0' },
    fetch: (async () => { throw new Error('hosted AI must stay off'); }) as typeof fetch,
    webGate,
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  try {
    const question = 'اخبار حرب روسيا واوكرانيا اية';
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: question, model: 'fast', language: 'ar', conversationHistory: [], visitorId: 'v-live-ru-0001' }),
    });
    assert.equal(response.status, 200);
    const result = await response.json() as { reply: string; sources?: { url: string }[]; mode: string };
    assert.equal(result.mode, 'fast');
    assert.deepEqual(asked.map((entry) => entry.q), liveWebQueries(question, 'ar', new Date()));
    assert.equal(asked.length, 3);
    assert.ok(result.sources?.length);
    assert.match(result.reply, /المصادر:/);
  } finally { server.close(); }
});

test('when hosted AI is off and the live gate has no sources, the route says so instead of giving an old generic answer', async () => {
  const { AI_PLATFORMS_VAR } = await import('../server/core/selfReliance');
  const asked: any[] = [];
  const webGate = { fetch: async (body: any) => {
    asked.push(body);
    return { kind: 'search', sources: [], via: 'encyclopedia', cached: false, at: 'now' } as GateAnswer;
  } };
  const app = express();
  app.use(express.json());
  app.use('/api', createShaheenRouter({
    repo: new Repository(new MemoryStore(), {}),
    env: { [AI_PLATFORMS_VAR]: 'off', SHAM_ANSWER_CACHE_MINUTES: '0' },
    fetch: (async () => { throw new Error('hosted AI must stay off'); }) as typeof fetch,
    webGate,
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  try {
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'اخبار حرب روسيا واوكرانيا اية', model: 'auto', language: 'ar', conversationHistory: [], visitorId: 'v-live-ru-empty' }),
    });
    assert.equal(response.status, 200);
    const result = await response.json() as { reply: string; sources?: unknown[]; memory: string };
    assert.equal(result.memory, 'live-unavailable');
    assert.equal(result.sources, undefined);
    assert.match(result.reply, /البحث المباشر ما رجّعش مصادر موثوقة/);
    assert.doesNotMatch(result.reply, /لسه معنديش عنه معلومة أكيدة/);
    assert.equal(asked.length, 3, 'all Arabic and English searches were attempted before reporting no evidence');
  } finally { server.close(); }
});

test('auto mode preserves the live-search unavailable reply when a platform fails and the backup gate is empty', async () => {
  const asked: any[] = [];
  let modelCalls = 0;
  const webGate = { fetch: async (body: any) => {
    asked.push(body);
    return { kind: 'search', sources: [], via: 'encyclopedia', cached: false, at: 'now' } as GateAnswer;
  } };
  const app = express();
  app.use(express.json());
  app.use('/api', createShaheenRouter({
    repo: new Repository(new MemoryStore(), {}),
    env: { ...env, SHAM_ANSWER_CACHE_MINUTES: '0' },
    fetch: (async () => { modelCalls++; throw new Error('synthetic provider outage'); }) as typeof fetch,
    library: async () => ({ lessons: [], materials: [] }),
    research: async () => undefined,
    webGate,
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  try {
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'سعر الدولار النهارده كام؟', model: 'auto', language: 'ar', conversationHistory: [], visitorId: 'v-live-usd-empty' }),
    });
    assert.equal(response.status, 200);
    const result = await response.json() as { reply: string; sources?: unknown[]; memory: string };
    assert.ok(modelCalls > 0, 'the configured platform was tried before auto fell back');
    assert.equal(result.memory, 'live-unavailable');
    assert.equal(result.sources, undefined);
    assert.match(result.reply, /البحث المباشر ما رجّعش مصادر موثوقة/);
    assert.doesNotMatch(result.reply, /لسه معنديش عنه معلومة أكيدة/);
    assert.ok(asked.length >= 2, 'the normal live search and outage fallback search were both attempted');
  } finally { server.close(); }
});

test('no AI platform answers: a live question gets what the gate found, dated and with its links — never his old memory', async () => {
  const asked: any[] = [];
  const webGate = { fetch: async (body: any) => { asked.push(body); return news; } };
  const app = express();
  app.use(express.json());
  // No platform key at all: every engine is «not configured».
  app.use('/api', createShaheenRouter({ repo: new Repository(new MemoryStore(), {}), env: { SHAM_ANSWER_CACHE_MINUTES: '0', SHAM_LIVE_DATA: 'off' }, fetch: (async () => { throw new Error('no network in tests'); }) as typeof fetch, webGate }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  try {
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/chat`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'روح للانترنت وحللى الاخبار انهاردة', model: 'auto', language: 'ar', conversationHistory: [], visitorId: 'v-live-0001' }),
    });
    assert.equal(response.status, 200);
    const body = await response.json() as { reply: string; sources?: { url: string }[]; memory?: string };
    assert.ok(asked.length >= 1);
    assert.equal(body.memory, 'live');
    assert.match(body.reply, /من الإنترنت النهارده/);
    assert.match(body.reply, /94 دولار/);
    assert.match(body.reply, /rte\.ie/);
    assert.equal(body.sources?.[0]?.url, 'https://www.rte.ie/news/business/oil');
  } finally { server.close(); }
});
