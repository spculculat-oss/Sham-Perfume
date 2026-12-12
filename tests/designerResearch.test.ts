/**
 * «بحث المواد» و«تدوين التركيبة» — the designer's link to «بوابة الإنترنت» and to Shaheen:
 *  1. A name the bank does not know is detected (and grouped), the site's own world library can explain it without
 *     any internet, and a finished perfume is broken onto the bank's materials.
 *  2. The answer Shaheen's workspace returns is read back as strict JSON: sane numbers only, whitelisted layer and
 *     families, and only the sources the gate really returned (a link the model wrote itself is never shown).
 *  3. An accepted material is registered in the lab's bank, so the simulation stops treating it as a guess.
 *  4. The record («تدوين التركيبة») holds the merchant's exact fields, the researched materials with their sources and
 *     the supplier IFRA checklist.
 *  5. The accepted materials survive a reload on the designer's device (and a corrupt store never breaks the page).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  IFRA_CERT_CHECKLIST, formulaRecord, localDecomposition, nameKey, parseResearched, proseResearched, researchPrompt,
  researchQuery, researchedMaterial, unknownNames, type ResearchedMaterial,
} from '../src/utils/designers/research';
import {
  PERFUME_MATERIALS, findPerfumeMaterial, perfumeMaterial, registerPerfumeMaterials,
} from '../src/utils/designers/perfumeMaterials';
import { emptyPerfumeDesign, lineFor, simulatePerfume, type PerfumeDesign } from '../src/utils/designers/perfumeLab';
import { readResearched, removeResearched, restoreResearched, saveResearched } from '../src/utils/designers/researchedBank';

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const jsonBlock = (o: unknown) => '```json\n' + JSON.stringify(o) + '\n```';

test('unknown names are found and grouped, and a known material is never «missing»', () => {
  const design: PerfumeDesign = { ...emptyPerfumeDesign(), lines: [
    lineFor('مسك أبيض', 70), { label: 'ياراكاندي', pct: 20 }, { label: 'يارا كاندي', pct: 10 },
  ] };
  const missing = unknownNames(design);
  assert.equal(missing.length, 1, 'both spellings are one material');
  assert.ok(['ياراكاندي', 'يارا كاندي'].includes(missing[0].name));
  assert.equal(missing[0].lines.length, 2);
  assert.equal(nameKey('يارا كاندي'), nameKey('ياراكاندي'));

  // A material the bank knows is never «missing» once it carries its id (a typed name resolves on its own).
  assert.equal(unknownNames({ ...emptyPerfumeDesign(), lines: [lineFor('مسك أبيض', 100)] }).length, 0);
  assert.ok(findPerfumeMaterial('مسك أبيض'));
});

test('a finished perfume the site library knows is explained with the bank materials it maps onto', () => {
  const rouge = localDecomposition('روج');
  assert.ok(rouge, 'Baccarat Rouge is in the world library');
  assert.equal(rouge!.kind, 'perfume');
  assert.equal(rouge!.via, 'bank');
  assert.ok(rouge!.matches.length >= 2, 'it maps onto more than one bank material');
  for (const id of rouge!.matches) assert.ok(perfumeMaterial(id), `${id} really exists`);
  assert.ok(rouge!.tags.length > 0 && rouge!.layer);
  assert.equal(localDecomposition('مادة-غير-موجودة-إطلاقاً'), undefined);
});

test('the answer is read as strict JSON: sane values only, and only the gate’s own sources', () => {
  const reply = jsonBlock({
    kind: 'material', name: 'Yara Candy', nameEn: 'Yara Candy', nameAr: 'يارا كاندي',
    layer: 'BASE', families: ['gourmand', 'sweet', 'nonsense-tag'], 
    ifra: { status: 'restricted', limitPct: 420, why: 'x'.repeat(900) },
    allergens: [{ inci: 'Limonene', fraction: 35 }, { inci: 'Coumarin', fraction: 0.4 }],
    lifeHours: 900, strength: 3, matches: ['vanilla', 'not-a-material'], note: 'n'.repeat(900),
  });
  const sources = [{ title: 'IFRA Standards', url: 'https://ifraorg.org/en-us/standards' }, { title: 'bad', url: 'javascript:alert(1)' }];
  const r = parseResearched(reply, 'ياراكاندي', sources, '2026-01-01T00:00:00.000Z');
  assert.ok(r);
  assert.equal(r!.kind, 'material');
  assert.equal(r!.layer, 'base', 'the layer is normalised');
  assert.deepEqual(r!.tags, ['gourmand', 'sweet'], 'unknown families are dropped');
  assert.equal(r!.ifra?.status, 'restricted');
  assert.equal(r!.ifra?.limitPct, undefined, 'an impossible limit is never shown as fact');
  assert.ok((r!.ifra?.why.length || 0) <= 400);
  assert.deepEqual(r!.allergens, [{ inci: 'Limonene' }, { inci: 'Coumarin', fraction: 0.4 }], 'a fraction above 1 is dropped');
  assert.equal(r!.life, undefined, 'an impossible life is dropped');
  assert.deepEqual(r!.matches, ['vanilla'], 'only real bank ids survive');
  assert.deepEqual(r!.sources.map((s) => s.url), ['https://ifraorg.org/en-us/standards'], 'no invented or unsafe links');
  assert.equal(r!.via, 'web');

  // The model may put links of its own in the JSON: they are never used.
  const invented = parseResearched(jsonBlock({ kind: 'material', layer: 'heart', sources: [{ title: 'x', url: 'https://made-up.example' }] }), 'x', []);
  assert.deepEqual(invented?.sources, []);

  assert.equal(parseResearched('مفيش نتايج خالص', 'x', []), undefined);
  assert.ok(proseResearched('المادة مش معروفة، وأقرب حاجة ليها المسك الأبيض', 'x', sources));
});

test('an accepted material is registered in the lab and the simulation uses its real layer', () => {
  const r: ResearchedMaterial = {
    id: 'research:yara-candy-test', name: 'Yara Candy', nameEn: 'Yara Candy', nameAr: 'يارا كاندي',
    kind: 'perfume', layer: 'base', tags: ['gourmand', 'sweet'],
    ifra: { status: 'restricted', limitPct: 4, why: 'a reference limit' },
    allergens: [], matches: ['vanilla', 'musk'], life: 10, strength: 4, density: 1.02,
    note: 'candy-sweet', sources: [{ title: 'IFRA', url: 'https://ifraorg.org/' }], via: 'web', at: '2026-01-01T00:00:00.000Z',
  };
  registerPerfumeMaterials([researchedMaterial(r)]);
  assert.equal(perfumeMaterial(r.id)?.layer, 'base');
  assert.equal(perfumeMaterial(r.id)?.ifra?.conservative, true, 'a researched limit is always marked conservative');
  assert.equal(perfumeMaterial(r.id)?.name.ar, 'يارا كاندي');
  assert.equal(findPerfumeMaterial('Yara Candy')?.id, r.id);

  const design: PerfumeDesign = { ...emptyPerfumeDesign(), lines: [{ materialId: r.id, label: 'Yara Candy', pct: 30 }, { materialId: 'musk', label: 'White musk', pct: 70 }] };
  const sim = simulatePerfume(design);
  assert.equal(unknownNames(design).length, 0, 'the material is no longer a guess');
  assert.ok(sim.layers.base > 90, `the base layer uses the researched layer: ${sim.layers.base}`);
  assert.ok(Math.abs(sim.total - 100) < 0.01);
});

test('the record holds the merchant’s fields, the researched evidence and the supplier checklist', () => {
  const design: PerfumeDesign = {
    ...emptyPerfumeDesign(), title: 'ليل القاهرة', type: 'extrait', concentration: 30, water: 2, fixative: 3, bottleMl: 50, bottles: 3,
    lines: [...lineFor('مسك أبيض', 65).materialId ? [{ ...lineFor('مسك أبيض', 65), dilution: 50 }] : [], { label: 'ياراكاندي', pct: 35 }],
  };
  const sim = simulatePerfume(design);
  const researched: ResearchedMaterial[] = [{
    id: 'research:yara', name: 'ياراكاندي', nameEn: 'Yara Candy', kind: 'material', layer: 'heart', tags: ['sweet'],
    ifra: { status: 'restricted', limitPct: 4, why: 'reference' }, allergens: [], matches: [],
    sources: [{ title: 'IFRA Standards', url: 'https://ifraorg.org/en-us/standards' }], via: 'web', at: '2026-01-01T00:00:00.000Z',
  }];
  const en = formulaRecord({ design, lang: 'en', sim, researched, missing: ['ياراكاندي'] });
  for (const must of ['Formula record', 'ليل القاهرة', 'Extrait de parfum', 'Oil concentration %', 'Water %', 'Fixative %', 'Bottle size (ml)', 'Bottles', 'Total: 100%', 'White musk', 'Heart', 'Dilution %']) {
    assert.ok(en.includes(must), `the record is missing «${must}»`);
  }
  assert.ok(en.includes('Yara Candy') && en.includes('https://ifraorg.org/en-us/standards'), 'the researched material keeps its source');
  assert.ok(en.includes('Supplier IFRA certificate check') && en.includes(IFRA_CERT_CHECKLIST[0].en), 'the checklist is in the record');
  assert.ok(en.includes('Still missing from the lab bank'), 'what is still missing is stated');

  const ar = formulaRecord({ design, lang: 'ar', sim });
  for (const must of ['تدوين التركيبة', 'اسم التركيبة', 'النوع', 'تركيز الزيت', 'ماء', 'مثبت', 'حجم الزجاجة', 'عدد الزجاجات', 'الإجمالي', 'الطبقات', 'التحقق من شهادة IFRA للمورد']) {
    assert.ok(ar.includes(must), `the Arabic record is missing «${must}»`);
  }
  assert.ok(!ar.includes('Formula record') && !ar.includes('Total:'), 'the Arabic record is not the English one');
});

test('the question sent to Shaheen names the material, the bank and the JSON it must return', () => {
  const prompt = researchPrompt('ياراكاندي', 'ar');
  assert.ok(prompt.includes('ياراكاندي'));
  assert.ok(prompt.includes('بوابة الإنترنت'));
  assert.ok(prompt.includes('"kind"') && prompt.includes('"layer"') && prompt.includes('"matches"'));
  assert.ok(prompt.includes(PERFUME_MATERIALS[0].id), 'the bank is listed so a finished perfume maps onto it');
  assert.ok(researchPrompt('Yara Candy', 'en').includes('JSON only'));
  assert.notEqual(researchQuery('ياراكاندي', 'ar'), researchQuery('Yara Candy', 'en'));
  assert.ok(researchQuery('Yara Candy', 'en').includes('IFRA'));
});

test('accepted materials are kept on the designer’s device and come back into the bank; a corrupt store is ignored', () => {
  const store = memory();
  const r: ResearchedMaterial = {
    id: 'research:saved-one', name: 'Saved One', nameEn: 'Saved One', kind: 'material', layer: 'top', tags: ['citrus'],
    allergens: [{ inci: 'Limonene', fraction: 0.2 }], matches: [], sources: [{ title: 'IFRA', url: 'https://ifraorg.org/' }],
    via: 'web', at: '2026-01-01T00:00:00.000Z',
  };
  assert.equal(saveResearched(r, store), true);
  assert.equal(saveResearched({ ...r, layer: 'base' }, store), true, 'the same id is replaced, not duplicated');
  const list = readResearched(store);
  assert.equal(list.length, 1);
  assert.equal(list[0].layer, 'base');
  assert.equal(list[0].allergens.length, 1);

  restoreResearched(store);
  assert.equal(perfumeMaterial(r.id)?.layer, 'base', 'restored into the lab’s bank');
  removeResearched(r.id, store);
  assert.equal(readResearched(store).length, 0);
  assert.equal(perfumeMaterial(r.id), undefined, 'forgotten from the bank too');

  const broken = memory();
  broken.setItem('sham_designer_research_v1_perfume', '{not json');
  assert.deepEqual(readResearched(broken), []);
  broken.setItem('sham_designer_research_v1_perfume', JSON.stringify([{ id: 'nope' }, { id: 'research:ok', name: 'X', layer: 'sideways' }]));
  const kept = readResearched(broken);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].layer, 'heart', 'an unknown layer falls back safely');
});

test('the panel shows the missing material and the record buttons in the page’s language', async () => {
  const React = (await import('react')).default;
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ResearchPanel } = await import('../src/components/designers/ResearchPanel');
  const { designersText } = await import('../src/لغات/designersL10n');
  const props = {
    lang: 'en' as const, dt: (k: Parameters<typeof designersText>[1]) => designersText('en', k),
    num: (n: number) => String(n), accent: 'amber' as const,
    missing: [{ name: 'Zzz Unknown Material', lines: [{ index: 0, pct: 20 }] }],
    record: 'Formula record — test', researched: [], certificateNames: ['White musk'],
    onAccept: () => {}, onDecompose: () => {}, onRecord: () => {}, onAsk: () => {},
  };
  const html = renderToStaticMarkup(React.createElement(ResearchPanel, props));
  assert.match(html, /data-testid="designer-research"/, 'the panel is on the page');
  assert.match(html, /Zzz Unknown Material/, 'the unknown name is shown');
  assert.match(html, /data-testid="research-lookup"/, 'the lookup button is there');
  assert.match(html, /data-testid="formula-record"/, 'the record block follows');
  assert.match(html, /data-testid="record-copy"/);
  assert.match(html, /data-testid="certificate-scan"/, 'the IFRA certificate search is offered');
  assert.match(html, /data-testid="research-paste"/, 'Shaheen’s reply can be pasted back into the lab');
  assert.match(html, /data-testid="research-paste-apply"/);
  const shown = html.replace(/<[^>]+>/g, ' ');
  assert.ok(!/[\u0600-\u06FF]/.test(shown), `English page shows Arabic: ${shown.match(/[^ ]*[\u0600-\u06FF][^ ]*/)?.[0]}`);

  const ar = renderToStaticMarkup(React.createElement(ResearchPanel, { ...props, lang: 'ar' as const, dt: (k: Parameters<typeof designersText>[1]) => designersText('ar', k) }));
  assert.match(ar, /تدوين التركيبة/);
  assert.match(ar, /مواد مش في بنك المعمل/);
});

test('the lookup asks the workspace: one gate search, then the answer with what was found as context', async () => {
  const real = globalThis.fetch;
  const calls: { url: string; body?: string }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, body: typeof init?.body === 'string' ? init.body : undefined });
    const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
    if (url.includes('/api/workspace/search')) {
      return json({ answer: 'IFRA Category 4 limit for the material is 4 %.', results: [{ title: 'IFRA Standards', url: 'https://ifraorg.org/en-us/standards', snippet: 'Category 4: 4 %' }], kind: 'web' });
    }
    return json({ reply: '```json\n{"kind":"material","nameEn":"Yara Candy","layer":"base","families":["gourmand","sweet"],"ifra":{"status":"restricted","limitPct":4,"why":"Category 4 limit"},"matches":["vanilla"]}\n```', sources: [] });
  }) as typeof fetch;
  try {
    const { researchOnWeb } = await import('../src/utils/designers/researchApi');
    const out = await researchOnWeb('Yara Candy', 'en');
    assert.equal(out.ok, true, JSON.stringify(out));
    if (!out.ok) return;
    assert.equal(out.material.layer, 'base');
    assert.equal(out.material.ifra?.limitPct, 4);
    assert.deepEqual(out.material.matches, ['vanilla']);
    assert.deepEqual(out.material.sources.map((s) => s.url), ['https://ifraorg.org/en-us/standards'], 'the gate’s own source');
    assert.equal(calls.length, 2, 'one search and one answer');
    assert.ok(calls[0].url.includes('/api/workspace/search'));
    assert.ok(calls[1].url.includes('/api/workspace/ask'));
    const askBody = JSON.parse(calls[1].body || '{}');
    assert.equal(askBody.search, false, 'the answer must not search the web again');
    assert.ok(String(askBody.context?.[0]?.text).includes('ifraorg.org'), 'what the gate found travels as context');
  } finally { globalThis.fetch = real; }
});

test('the IFRA certificate scan is one gate search with the formula’s materials, and keeps its pages', async () => {
  const { certificateQuery } = await import('../src/utils/designers/research');
  const q = certificateQuery(['White musk', 'Yara Candy', 'White musk'], 'en');
  assert.ok(q.includes('Category 4') && q.includes('White musk') && q.includes('Yara Candy'));
  assert.equal(q.match(/White musk/g)?.length, 1, 'the same material is asked once');
  assert.ok(certificateQuery([], 'ar') === '');

  const real = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    return new Response(JSON.stringify({ answer: 'Category 4 limit: see the certificate table.', results: [{ title: 'IFRA certificate', url: 'https://ifraorg.org/cert', snippet: 'Category 4' }], kind: 'web' }),
      { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  try {
    const { certificateScan } = await import('../src/utils/designers/researchApi');
    const out = await certificateScan(['White musk'], 'en');
    assert.equal(out.ok, true);
    assert.equal(urls.length, 1, 'one search, no second model call');
    assert.ok(urls[0].includes('/api/workspace/search'));
    assert.deepEqual(out.sources.map((s) => s.url), ['https://ifraorg.org/cert']);
  } finally { globalThis.fetch = real; }
});

test('an Arabic trade name is also searched in Latin, so a name the encyclopedia does not index still answers', async () => {
  const { latinGuess, researchQueries, RESEARCH_LIMITS } = await import('../src/utils/designers/research');
  assert.equal(latinGuess('Yara Candy'), '', 'a Latin name needs no transliteration');
  const latin = latinGuess('ياراكاندى');
  assert.ok(/^[A-Za-z ]+$/.test(latin) && latin.length >= 5, `the Latin spelling is usable: ${latin}`);
  assert.ok(latin.toLowerCase().startsWith('yara'), latin);
  assert.ok(latinGuess('مسك أبيض').split(' ').length === 2, 'two Arabic words stay two Latin words');

  const queries = researchQueries('ياراكاندى', 'ar');
  assert.ok(queries.length >= 2 && queries.length <= RESEARCH_LIMITS.searches, 'a lookup spends at most two searches');
  assert.ok(queries[0].includes('ياراكاندى'), 'the name as typed is asked first');
  assert.ok(queries.some((q) => q.includes(latin)), 'then its Latin spelling');
  assert.equal(researchQueries('Yara Candy', 'ar').length, 2, 'a Latin name is not transliterated again');
  assert.deepEqual(researchQueries('   ', 'ar'), []);
});

test('when the gateway finds no page, Shaheen is asked to search himself and the answer is marked as expertise', async () => {
  const real = globalThis.fetch;
  const calls: { url: string; body?: string }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, body: typeof init?.body === 'string' ? init.body : undefined });
    const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
    if (url.includes('/api/workspace/search')) return json({ results: [], kind: 'encyclopedia' });
    return json({ reply: '```json\n{"kind":"material","nameEn":"Yara Kandy","layer":"heart","families":["gourmand","sweet"],"note":"accord حلو فاكهي","confidence":"low"}\n```', sources: [] });
  }) as typeof fetch;
  try {
    const { researchOnWeb } = await import('../src/utils/designers/researchApi');
    const out = await researchOnWeb('ياراكاندى', 'ar');
    assert.equal(out.ok, true, JSON.stringify(out));
    if (!out.ok) return;
    assert.equal(out.material.layer, 'heart');
    assert.equal(out.material.via, 'model', 'no page behind it: expertise, not proof');
    assert.deepEqual(out.material.sources, []);
    assert.equal(out.material.ifra, undefined, 'a limit is never invented when nothing was found');
    assert.ok(out.queries.length >= 2, 'both spellings were tried');
    const searchCalls = calls.filter((c) => c.url.includes('/api/workspace/search'));
    assert.equal(searchCalls.length, 2, 'the two queries, then it stops');
    const askCall = calls[calls.length - 1];
    assert.ok(askCall.url.includes('/api/workspace/ask'));
    const askBody = JSON.parse(askCall.body || '{}');
    assert.equal(askBody.search, true, 'Shaheen searches for himself instead of being refused');
    assert.equal(askBody.context, undefined, 'there was nothing to carry as context');
    assert.ok(String(askBody.messages[0].text).includes('دوّر إنت'), 'the prompt tells him to search');
  } finally { globalThis.fetch = real; }

  // With real pages the answer keeps them too, and the material is a web finding.
  const withPages = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
    if (url.includes('/api/workspace/search')) return json({ results: [{ title: 'Yara Candy notes', url: 'https://example.org/yara', snippet: 'sweet' }], kind: 'web' });
    return json({ reply: '{"kind":"perfume","nameEn":"Yara Candy","layer":"heart","families":["gourmand"],"confidence":"high"}', sources: [{ title: 'Yara Candy', url: 'https://example.org/yara', snippet: '' }] });
  }) as typeof fetch;
  try {
    const { researchOnWeb } = await import('../src/utils/designers/researchApi');
    const out = await researchOnWeb('ياراكاندى', 'ar');
    assert.equal(out.ok, true);
    if (!out.ok) return;
    assert.equal(out.material.via, 'web');
    assert.deepEqual(out.material.sources.map((s) => s.url), ['https://example.org/yara']);
  } finally { globalThis.fetch = withPages; }
});

test('handing the material to Shaheen carries the formula, the share, what was searched and the JSON to answer with', async () => {
  const { researchHandoff, latinGuess } = await import('../src/utils/designers/research');
  const design: PerfumeDesign = {
    ...emptyPerfumeDesign(), title: 'ليل القاهرة', type: 'extrait', concentration: 30, water: 2, fixative: 3, bottleMl: 50, bottles: 3,
    lines: [{ label: 'مسك أبيض', pct: 57 }, { label: 'ياراكاندى', pct: 43 }],
  };
  const message = researchHandoff({
    design, name: 'ياراكاندى', lang: 'ar', lines: ['مسك أبيض', 'ياراكاندى'],
    queries: ['«ياراكاندى» عطر أو مادة عطرية', 'Yara Kandy fragrance accord or material IFRA'],
    material: { id: 'research:yara', name: 'ياراكاندى', kind: 'unknown', layer: 'heart', tags: [], allergens: [], matches: [], sources: [], via: 'model', at: '2026-01-01T00:00:00.000Z', note: 'أقرب تقدير: أكورد حلو' },
  });
  // The Arabic page writes its own numerals: 43% is «٤٣%» there.
  for (const must of ['ياراكاندى', latinGuess('ياراكاندى'), '٤٣%', 'مسك أبيض', 'ليل القاهرة', '"kind"', 'ماتخترعش', 'بنك المعمل', 'شاهين']) {
    assert.ok(message.includes(must), `the handoff is missing «${must}»`);
  }
  assert.ok(message.includes('«ياراكاندى عطر أو مادة عطرية»'), 'the dead-end searches are named, so he does not repeat them');
  assert.ok(message.includes('أقرب تقدير'), 'the unconfirmed finding travels with it');
  assert.ok(message.includes(PERFUME_MATERIALS[0].id), 'the bank is listed so a finished perfume can be mapped');

  // The chat box refuses a message longer than 4000 characters (silently), so the handoff cuts itself to fit — and the
  // JSON the page reads back is the last thing it would ever drop.
  const { RESEARCH_LIMITS } = await import('../src/utils/designers/research');
  const huge: PerfumeDesign = { ...design, lines: Array.from({ length: 40 }, (_, i) => ({ label: `مادة طويلة ${i}`, pct: 2 })) };
  const wide = researchHandoff({ design: huge, name: 'مادة طويلة 5', lang: 'ar' });
  assert.ok(wide.length <= RESEARCH_LIMITS.handoff, `a huge formula still fits: ${wide.length}`);
  assert.ok(wide.includes('"kind"'), 'the JSON survives the trim');

  const english = researchHandoff({ design, name: 'Yara Candy', lang: 'en' });
  assert.ok(english.includes('Yara Candy') && english.includes('"kind"') && english.includes('never invent'));
  assert.ok(!/تركيبتي|بنك المعمل/.test(english), 'the English handoff is not the Arabic one');

  // What Shaheen writes back is read by the same strict reader, and marked as expertise (no gate sources behind it).
  const pasted = parseResearched(jsonBlock({
    kind: 'material', nameEn: 'Yara Candy', nameAr: 'يارا كاندي', layer: 'heart', families: ['gourmand', 'sweet'],
    ifra: { status: 'restricted', limitPct: 4, why: 'Category 4' }, note: 'أكورد حلو فاكهي', confidence: 'low',
  }), 'ياراكاندى', [], '2026-01-01T00:00:00.000Z', 'model');
  assert.equal(pasted?.layer, 'heart');
  assert.deepEqual(pasted?.tags, ['gourmand', 'sweet']);
  assert.equal(pasted?.ifra?.limitPct, 4);
  assert.equal(pasted?.via, 'model');
  assert.deepEqual(pasted?.sources, [], 'a pasted reply never carries links of its own');
});

test('a researched material carries its constituents, so the IFRA and allergen maths really sees them', async () => {
  const { researchedMaterial } = await import('../src/utils/designers/research');
  const { ALLERGEN_INCI } = await import('../src/utils/designers/perfumeMaterials');
  const researched: ResearchedMaterial = {
    id: 'research:yara-candy-ifra', name: 'Yara Candy', nameEn: 'Yara Candy', kind: 'perfume', layer: 'heart', tags: ['sweet', 'gourmand'],
    // A restriction with no number must not become a zero limit; the allergens with fractions must be carried.
    ifra: { status: 'restricted', why: 'limited by its citral content' },
    allergens: [{ inci: 'Limonene', fraction: 0.35 }, { inci: 'limited', fraction: 0.4 }, { inci: 'Coumarin' }, { inci: ALLERGEN_INCI.citral, fraction: 0.02 }],
    matches: [], sources: [], via: 'model', at: '2026-01-01T00:00:00.000Z',
  };
  const bank = researchedMaterial(researched);
  assert.deepEqual(bank.has, { limonene: 0.35, citral: 0.02 }, 'only real allergens with a real fraction are carried');
  assert.equal(bank.ifra, undefined, 'a restriction with no number is never turned into a 0 % limit');

  const banned = researchedMaterial({ ...researched, ifra: { status: 'prohibited', why: 'not allowed' } });
  assert.equal(banned.ifra?.limit, 0, 'a prohibited material is a 0 % limit');
  const limited = researchedMaterial({ ...researched, ifra: { status: 'restricted', limitPct: 4, why: 'Category 4' } });
  assert.equal(limited.ifra?.limit, 4);
  assert.equal(limited.ifra?.conservative, true);

  registerPerfumeMaterials([bank]);
  const design: PerfumeDesign = { ...emptyPerfumeDesign(), concentration: 20, lines: [{ materialId: researched.id, label: 'Yara Candy', pct: 50 }, { materialId: 'musk', label: 'White musk', pct: 50 }] };
  const sim = simulatePerfume(design);
  const citral = sim.allergens.find((a) => a.inci === ALLERGEN_INCI.citral);
  assert.ok(citral, `the constituent reaches the finished product: ${JSON.stringify(sim.allergens)}`);
  assert.ok(citral!.pct > 0, 'and it is counted, not dropped');
  assert.equal(citral!.label, true, 'above the labelling threshold, so the label check sees it');
});

test('a designer’s question goes to the master perfumer (Shaheen), not to the services assistant', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const source = readFileSync(fileURLToPath(new URL('../src/components/DesignersStudio.tsx', import.meta.url)), 'utf8');
  assert.ok(source.includes("CustomEvent('open-ai-chat-with-prompt'"), 'the perfumery chat is the one that opens');
  assert.ok(!source.includes("CustomEvent('open-sham-assistant'"), 'the store/services assistant is never the one asked');
  // A question, not a task: otherwise the agent loop runs and answers «الوكيل لم يكمل المهمة».
  assert.ok(source.includes('{ text, plain: true }'), 'the handoff is marked as a plain question');
});

test('the analysis of a material is a discussion: gaps are named, each has its own question, and answers merge', async () => {
  const { materialGaps, mergeResearched, researchHandoff, RESEARCH_LIMITS } = await import('../src/utils/designers/research');
  const empty: ResearchedMaterial = {
    id: 'research:yara', name: 'ياراكاندى', kind: 'unknown', layer: 'heart', tags: [], allergens: [], matches: [],
    sources: [], via: 'model', at: '2026-01-01T00:00:00.000Z',
  };
  assert.deepEqual(materialGaps(empty), ['families', 'ifra', 'allergens'], 'nothing settled yet — a raw material needs no breakdown');

  const complete: ResearchedMaterial = { ...empty, kind: 'material', tags: ['sweet'], ifra: { status: 'restricted', limitPct: 4, why: 'x' }, allergens: [{ inci: 'Limonene', fraction: 0.3 }] };
  assert.deepEqual(materialGaps(complete), [], 'a material with a real limit and a real fraction has no gaps');
  assert.deepEqual(materialGaps({ ...empty, ifra: { status: 'restricted', why: 'no number' } }).includes('ifra'), true, 'a restriction with no number is still a gap');
  assert.deepEqual(materialGaps({ ...empty, kind: 'perfume' }), ['families', 'ifra', 'allergens', 'matches'], 'a finished perfume also needs its bank materials');

  // The follow-up asks one thing only, stays short, and still ends with the JSON the page reads.
  const design: PerfumeDesign = { ...emptyPerfumeDesign(), lines: [{ label: 'ياراكاندى', pct: 43 }, { label: 'مسك أبيض', pct: 57 }] };
  for (const focus of ['ifra', 'allergens', 'families', 'matches'] as const) {
    const question = researchHandoff({ design, name: 'ياراكاندى', lang: 'ar', material: empty, focus });
    assert.ok(question.includes('ياراكاندى'), `${focus}: names the material`);
    assert.ok(question.includes('"kind"'), `${focus}: still asks for the JSON`);
    assert.ok(question.length <= RESEARCH_LIMITS.handoff, `${focus}: fits the chat box`);
    assert.ok(!question.includes('بنك المعمل (id'), `${focus}: a follow-up does not repeat the whole bank`);
  }
  assert.ok(researchHandoff({ design, name: 'x', lang: 'ar', focus: 'ifra' }).includes('IFRA'));

  // Merging: the newer answer fills what was missing, the older one keeps what it had.
  const merged = mergeResearched(
    { ...empty, layer: 'base', tags: ['gourmand'], allergens: [{ inci: 'Limonene', fraction: 0.35 }], note: 'أول تحليل' },
    { ...empty, kind: 'material', layer: 'heart', tags: [], ifra: { status: 'restricted', limitPct: 4, why: 'Category 4' }, allergens: [{ inci: 'Coumarin', fraction: 0.1 }], note: 'تحليل تاني', sources: [{ title: 'IFRA', url: 'https://ifraorg.org/' }] },
  );
  assert.equal(merged.layer, 'base', 'a follow-up with no layer never throws the known layer away');
  assert.deepEqual(merged.tags, ['gourmand']);
  assert.equal(merged.ifra?.limitPct, 4, 'the limit the follow-up brought is kept');
  assert.deepEqual(merged.allergens.map((a) => a.inci), ['Limonene', 'Coumarin'], 'allergens from both answers are kept');
  assert.equal(merged.via, 'web', 'one real page behind it makes it a web finding');
  assert.ok(merged.note?.includes('أول تحليل') && merged.note?.includes('تحليل تاني'));
});
