/**
 * «بحث المواد» في قسم المصممين: the designer writes a material the lab's bank does not know («ياراكاندي», «روج»,
 * a supplier's trade name…). Instead of guessing silently, the page asks «بوابة الإنترنت» through Shaheen's own
 * workspace (server/workspace.ts — the one door to the web, src/utils/netGate.ts), reads the answer back as strict
 * JSON, and registers the material in the lab so the simulation runs on real data — with its sources, and with the
 * honest rule that the binding numbers are always the supplier's IFRA certificate for the exact lot.
 *
 * The same layer records the formula («تدوين التركيبة») as the merchant asked for it: name, type, oil %, water %,
 * fixative %, bottle size, bottles, every material with its layer, % of oil and dilution, the total, the researched
 * materials with their evidence, and the IFRA certificate checklist to take to the supplier.
 *
 * Pure and deterministic (no network here): the browser part is src/utils/designers/researchApi.ts, the storage is
 * src/utils/designers/researchedBank.ts and the panel is src/components/designers/ResearchPanel.tsx.
 */
import type { SupportedLanguage } from '../../types/i18n';
import { loc, type LText } from '../../لغات/localize';
import { formatLocalizedNumber } from '../../لغات/numerals';
import { WORLD_PERFUMES } from '../../data/worldPerfumes';
import {
  ALLERGEN_INCI, LAYER_LABEL, PERFUME_MATERIALS, TAG_LABEL, findPerfumeMaterial, perfumeMaterial,
  type Allergen, type Layer, type PerfumeMaterial, type ScentTag,
} from './perfumeMaterials';
import { TYPE_LABEL, type DesignLine, type PerfumeDesign, type PerfumeSimulation } from './perfumeLab';

export const RESEARCH_LIMITS = {
  nameChars: 80,
  noteChars: 600,
  whyChars: 400,
  sources: 6,
  sourceTitle: 160,
  lifeMin: 0.1, lifeMax: 96,
  strengthMin: 1, strengthMax: 50,
  densityMin: 0.5, densityMax: 1.6,
  limitMin: 0, limitMax: 100,
  matches: 8,
  allergens: 12,
  /** The most web queries one lookup may spend before it stops (each one can take seconds). */
  searches: 2,
  /** The longest handoff message the chat box accepts (it refuses anything longer, silently). */
  handoff: 3900,
} as const;

const LAYERS: Layer[] = ['top', 'heart', 'base'];
const TAGS = Object.keys(TAG_LABEL) as ScentTag[];
export type IfraStatus = 'none' | 'restricted' | 'phototoxic' | 'prohibited';
const IFRA_STATUSES: IfraStatus[] = ['none', 'restricted', 'phototoxic', 'prohibited'];
export type ResearchKind = 'material' | 'perfume' | 'unknown';
/**
 * `web`: found on «بوابة الإنترنت» with real pages; `bank`: a finished perfume the site's own library already knows;
 * `model`: no page was found and Shaheen answered from his perfumery expertise — always shown as unconfirmed.
 */
export type ResearchVia = 'web' | 'bank' | 'model';

export interface ResearchSource { title: string; url: string }
export interface ResearchedMaterial {
  /** `research:<slug>` — what a design line stores as its materialId once the designer accepts it. */
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  kind: ResearchKind;
  layer: Layer;
  tags: ScentTag[];
  ifra?: { status: IfraStatus; limitPct?: number; why: string };
  allergens: { inci: string; fraction?: number }[];
  life?: number;
  strength?: number;
  density?: number;
  /** Bank ids the typed name decomposes into (a finished perfume, or an accord sold under a trade name). */
  matches: string[];
  note?: string;
  sources: ResearchSource[];
  via: ResearchVia;
  at: string;
}

export const RESEARCH_KIND_LABEL: Record<ResearchKind, LText> = {
  material: { ar: 'مادة خام', en: 'Raw material' },
  perfume: { ar: 'عطر جاهز (تفكيك لمواد)', en: 'Finished perfume (broken into materials)' },
  unknown: { ar: 'مش متأكد — محتاج تأكيد', en: 'Not certain — needs confirmation' },
};
export const IFRA_STATUS_LABEL: Record<IfraStatus, LText> = {
  none: { ar: 'مفيش تقييد معروف', en: 'No known restriction' },
  restricted: { ar: 'مقيّدة في IFRA', en: 'Restricted by IFRA' },
  phototoxic: { ar: 'حساسة للشمس (phototoxic)', en: 'Phototoxic (sun-sensitising)' },
  prohibited: { ar: 'ممنوعة', en: 'Prohibited' },
};

/** The IFRA certificate checklist the designer takes to his supplier (the binding numbers are theirs). */
export const IFRA_CERT_CHECKLIST: LText[] = [
  { ar: 'اسم المادة التجاري ورقم الوت (Lot) ورقم CAS — لازم يطابقوا اللي في إيدك بالظبط.', en: 'The trade name, the lot number and the CAS number — they must match exactly what you hold.' },
  { ar: 'إصدار IFRA اللي الشهادة مبنية عليه (الإصدار 51 أو أحدث) وفئة الاستخدام (Category 4 للعطور).', en: 'The IFRA amendment the certificate follows (51st or newer) and the use category (Category 4 for fine fragrance).' },
  { ar: 'الحد الأقصى % من المنتج النهائي للمادة نفسها، ولاي مادة مقيدة جواها (مثلاً الكومارين أو الأوجينول).', en: 'The maximum % of the finished product for the material itself, and for any restricted constituent it carries (e.g. coumarin, eugenol).' },
  { ar: 'هل المادة حساسة للشمس (phototoxic) أو ممنوعة في استخدام معين (بخاخ، منتج للأطفال)؟', en: 'Whether it is phototoxic, or prohibited in a particular use (spray, children’s product).' },
  { ar: 'مسببات الحساسية اللي لازم تتكتب على الملصق ونسبها في المادة (ألرجنات الاتحاد الأوروبي).', en: 'The allergens that must be declared on the label and their share of the material (EU allergens).' },
  { ar: 'تاريخ الإصدار وصلاحية الشهادة، وهل المورد بيجددها مع كل وت جديد.', en: 'The issue date and validity, and whether the supplier renews it with every new lot.' },
];

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────
const clip = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const num = (v: unknown, min: number, max: number): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(/,/g, '.').replace(/[^\d.-]/g, '')) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 1000) / 1000 : undefined;
};
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const researchSlug = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'material';
export const researchId = (name: string) => `research:${researchSlug(name)}`;

/** Arabic-tolerant comparison: «يارا كاندي» and «ياراكاندي» are the same name. */
export const normalizeName = (text: string): string => text
  .toLowerCase()
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/^(?:مستوحي من|مستوحى من|inspire[ds]? ?by|:|-|\s)+/i, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

/** The key two spellings of one name share («يارا كاندي» = «ياراكاندي»): used to regroup and to replace the lines. */
export const nameKey = (text: string): string => normalizeName(text).replace(/\s+/g, '');

/**
 * The Latin spelling of an Arabic name, best effort: «ياراكاندى» → «Yarakandy», «مسك أبيض» → «Misk Abyad».
 * A supplier writes his material in Latin on the certificate, and the web answers far better to that spelling than to
 * an Arabic trade name nothing indexes. Pure and deterministic — no model, no request.
 */
const AR_LATIN: Record<string, string> = {
  ا: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh',
  ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h',
  و: 'w', ي: 'y', ء: '',
};

export function latinGuess(text: string): string {
  const clean = normalizeName(text);
  if (!/[\p{Script=Arabic}]/u.test(clean)) return '';
  const chars = [...clean];
  let out = '';
  chars.forEach((ch, i) => {
    if (/\s/.test(ch)) { out += ' '; return; }
    if (/[\p{Script=Latin}\p{N}]/u.test(ch)) { out += ch; return; }
    // و inside a word is the long «ou» («روج» → «Rouj»), at its start it is a «w» («ورد» → «Ward»).
    const medial = ch === 'و' && i > 0 && i + 1 < chars.length && !/\s/.test(chars[i - 1]) && !/\s/.test(chars[i + 1]) && !/[اويى]/.test(chars[i + 1]);
    out += medial ? 'ou' : AR_LATIN[ch] ?? '';
  });
  const words = out.split(/\s+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  // «ياراكاندى» is two words written together: a split after a long vowel («Yara|Kandy») is what the product is
  // actually called, and the web answers to it. Only when both halves are real words' length, never for a short name.
  if (words.length === 1) {
    const word = words[0];
    const at = [...word].findIndex((ch, i) => i >= 3 && word.length - i >= 3 && /[aeiouy]/i.test(word[i - 1]));
    if (at > 0) words.splice(0, 1, word.slice(0, at), word.slice(at).charAt(0).toUpperCase() + word.slice(at).slice(1));
  }
  return words.join(' ').slice(0, 60);
}

const httpUrl = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string') return undefined;
  try {
    const url = new URL(raw.trim());
    return /^https?:$/.test(url.protocol) ? url.href : undefined;
  } catch { return undefined; }
};

/** The links a research card may show: the pages the gate really returned, never a link the model wrote itself. */
export function cleanSources(list: readonly { title?: unknown; url?: unknown }[] | undefined): ResearchSource[] {
  const out: ResearchSource[] = [];
  for (const s of (list || []).slice(0, RESEARCH_LIMITS.sources * 2)) {
    const url = httpUrl(s?.url);
    if (!url || out.some((x) => x.url === url)) continue;
    out.push({ url, title: clip(s?.title, RESEARCH_LIMITS.sourceTitle) || new URL(url).hostname });
    if (out.length >= RESEARCH_LIMITS.sources) break;
  }
  return out;
}

// ── What is missing from the lab ─────────────────────────────────────────────────────────────────────────────
export interface UnknownLine { index: number; name: string; pct: number }

/** The design's lines whose material is not in the bank (a typed name, or a researched id that is no longer registered). */
export function unknownLines(design: PerfumeDesign): UnknownLine[] {
  return design.lines.flatMap((line, index) => {
    // Exactly what the simulation calls unknown (a line with no id, or with an id the bank no longer holds), so the
    // panel and the result never disagree about which materials are a guess.
    const known = line.materialId ? Boolean(perfumeMaterial(line.materialId)) : false;
    return known || !line.label.trim() ? [] : [{ index, name: line.label.trim(), pct: line.pct }];
  });
}

/** The same unknown names once, with their lines grouped (two lines of «روج» are one research card). */
export function unknownNames(design: PerfumeDesign): { name: string; lines: UnknownLine[] }[] {
  const groups = new Map<string, { name: string; lines: UnknownLine[] }>();
  for (const line of unknownLines(design)) {
    const key = nameKey(line.name) || line.name;
    const found = groups.get(key);
    if (found) found.lines.push(line); else groups.set(key, { name: line.name, lines: [line] });
  }
  return [...groups.values()];
}

// ── What the site already knows, without any internet ────────────────────────────────────────────────────────
/**
 * A finished perfume the site's own library knows («عطور العالم»): its notes are mapped onto the lab's materials,
 * so «روج» becomes the materials that carry Baccarat Rouge's scent. A resemblance, never a copy of the formula.
 */
export function localDecomposition(name: string, at: string = new Date().toISOString()): ResearchedMaterial | undefined {
  const wanted = normalizeName(name);
  if (wanted.length < 3) return undefined;
  const hit = WORLD_PERFUMES.find((w) => {
    const ar = normalizeName(w.nameAr), en = normalizeName(w.nameEn);
    return ar === wanted || en === wanted || ar.includes(wanted) || en.includes(wanted);
  });
  if (!hit) return undefined;
  const matches: string[] = [];
  const tags = new Map<ScentTag, number>();
  const layers: Record<Layer, number> = { top: 0, heart: 0, base: 0 };
  for (const note of hit.pyramidNotes) {
    const m = findPerfumeMaterial(`${note.nameEn} ${note.nameAr}`);
    if (!m || matches.includes(m.id)) continue;
    matches.push(m.id);
    layers[m.layer] += note.percentageOfOil || 1;
    for (const t of m.tags.slice(0, 2)) tags.set(t, (tags.get(t) || 0) + (note.percentageOfOil || 1));
  }
  if (!matches.length) return undefined;
  const layer = (Object.keys(layers) as Layer[]).sort((a, b) => layers[b] - layers[a])[0] || 'heart';
  return {
    id: researchId(name), name: clip(name, RESEARCH_LIMITS.nameChars), nameAr: hit.nameAr, nameEn: hit.nameEn,
    kind: 'perfume', layer, tags: [...tags].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t]) => t),
    allergens: [], matches: matches.slice(0, RESEARCH_LIMITS.matches),
    note: `${hit.brand} · ${hit.year} — ${hit.categoryAr}. ${hit.descriptionAr}`.slice(0, RESEARCH_LIMITS.noteChars),
    sources: [], via: 'bank', at,
  };
}

// ── The question asked through the gate (and the answer read back) ──────────────────────────────────────────
/** One focused web query (the workspace search turns it into gate sources). */
export function researchQuery(name: string, lang: SupportedLanguage): string {
  const clean = clip(name, RESEARCH_LIMITS.nameChars);
  return lang === 'ar'
    ? `شهادة IFRA والمواد العطرية: «${clean}» — نسبة الاستخدام في العطور، ومسببات الحساسية`
    : `IFRA certificate fragrance material «${clean}» — use level in fine fragrance and allergens`;
}

/**
 * The queries tried, short first: an Arabic trade name nothing indexes needs its Latin spelling («Yarakandy»), and a
 * finished perfume needs the plain name far more than the long IFRA phrasing. The browser stops at the first query
 * that really brings pages, so a name that is found costs one search.
 */
export function researchQueries(name: string, lang: SupportedLanguage): string[] {
  const clean = clip(name, RESEARCH_LIMITS.nameChars);
  if (!clean) return [];
  const latin = latinGuess(clean);
  const plain = lang === 'ar' ? `«${clean}» عطر أو مادة عطرية` : `"${clean}" perfume or fragrance material`;
  const latinQ = latin && latin.toLowerCase() !== clean.toLowerCase() ? `${latin} fragrance accord or material IFRA` : '';
  return [...new Set([plain, latinQ, researchQuery(clean, lang)].filter(Boolean))].slice(0, RESEARCH_LIMITS.searches);
}

/** The compact bank list the asker must map a finished perfume onto. */
export function bankCatalogue(): string {
  return PERFUME_MATERIALS.map((m) => `${m.id} — ${m.name.en} — ${m.layer}`).join('\n');
}

/**
 * The instruction Shaheen's workspace receives: use only what the gate found, answer in strict JSON, never invent a
 * number. The page parses it with parseResearched() below.
 */
/** The exact JSON the page reads back — one shape, whether it comes from the gateway or from Shaheen in the chat. */
export function researchedShape(): string {
  return [
    '{',
    '  "kind": "material | perfume | unknown",',
    '  "name": "…", "nameEn": "…", "nameAr": "…",',
    '  "layer": "top | heart | base",',
    `  "families": [${TAGS.slice(0, 6).map((t) => `"${t}"`).join(', ')}…],`,
    '  "ifra": { "status": "none | restricted | phototoxic | prohibited", "limitPct": 0, "why": "…" },',
    '  "allergens": [{ "inci": "Limonene", "fraction": 0.35 }],',
    '  "lifeHours": 8, "strength": 3,',
    '  "matches": ["bank-id"], "note": "…", "confidence": "high | low"',
    '}',
  ].join('\n');
}

export function researchPrompt(name: string, lang: SupportedLanguage, opts: { deep?: boolean } = {}): string {
  const clean = clip(name, RESEARCH_LIMITS.nameChars);
  const deep = opts.deep === true;
  const tags = TAGS.join(', ');
  const shape = researchedShape();
  if (lang === 'ar') {
    return [
      `إنت شاهين، خبير العطور في شام بيرفيوم. مصمم كتب في معمل المصممين مادة اسمها «${clean}» وهي مش في بنك المعمل.`,
      deep
        ? 'البحث على «بوابة الإنترنت» مارجعش صفحات للاسم ده، فدوّر إنت عليه دلوقتي (بحثك على الإنترنت شغال) قبل ما ترد.'
        : 'تحت في المرفقات نتايج «بوابة الإنترنت». استخدمها هي بس. ماتخترعش رقم ولا اسم ولا رابط مش موجود فيها.',
      deep ? 'لو دوّرت ولسه مش لاقي تفاصيل موثوقة: اكتب في note اللي تعرفه من خبرتك العطرية (الطبقة والعائلات) وصيت إنها غير مؤكدة، حط confidence = low، وسيب limitPct فاضي، وماتكتبش أي رابط من عندك.' : '',
      '- لو الاسم مادة خام (زيت، مطلق، جزيء، أكورد أو اسم تجاري لمادة) → kind = material.',
      '- لو الاسم عطر جاهز أو ماركة → kind = perfume، وفي matches حط ids المواد من بنك المعمل اللي بتشيل ريحته.',
      '- لكل مسبب حساسية حطه بالكسر اللي جوه المادة (fraction 0.35 = 35%) — الكسر ده هو اللي بيدخل حسابات IFRA والملصق.',
      '- لو البحث مارجعش تفاصيل موثوقة → kind = unknown واكتب في note إن البحث مارجعش تفاصيل، وخلّي الأرقام فاضية.',
      'ردك يبقى JSON لوحده، بدون أي كلام قبله أو بعده، بالشكل ده:',
      shape,
      `قيم families من دول بس: ${tags}.`,
      'layer: top خفيف وسريع، heart متوسط، base ثقيل بيثبت. limitPct = أقصى % من المنتج النهائي للفئة 4 (لو مش معروف سيبها). fraction = نسبة المادة المسببة للحساسية جوه المادة (0.35 يعني 35%). lifeHours = ساعات على الجلد. strength من 1 (خفيف) لـ 50 (قوي جداً).',
      'بنك المعمل (id — الاسم — الطبقة):',
      bankCatalogue(),
    ].filter(Boolean).join('\n');
  }
  return [
    `You are Shaheen, Sham Perfume's perfumery expert. A designer typed a material called «${clean}» in the designer lab and it is not in the lab's bank.`,
    deep
      ? 'The platform internet gateway returned no pages for this name, so search for it yourself now (your own web search is on) before answering.'
      : 'Attached below are the results from the platform internet gateway. Use only those. Never invent a number, a name or a link that is not there.',
    deep ? 'If you searched and still found nothing trustworthy: say in note what your perfumery knowledge says (the layer and the families) and that it is unconfirmed, set confidence = low, leave limitPct empty, and never write a link of your own.' : '',
    '- A raw material (oil, absolute, molecule, accord or a trade name for one) → kind = material.',
    '- A finished perfume or a brand → kind = perfume, and put in matches the bank material ids that carry its scent.',
    '- Give every allergen with its fraction inside the material (fraction 0.35 = 35 %) — that fraction is what the IFRA and label maths uses.',
    '- No trustworthy detail in the results → kind = unknown, say so in note, and leave the numbers empty.',
    'Answer with JSON only, with nothing before or after it, in this shape:',
    shape,
    `families must be from: ${tags}.`,
    'layer: top is light and fleeting, heart is the middle, base is heavy and lasting. limitPct = the maximum % of the finished Category 4 product (omit when unknown). fraction = the share of the allergen inside the material (0.35 = 35%). lifeHours = hours on skin. strength from 1 (faint) to 50 (very strong).',
    'The lab bank (id — name — layer):',
    bankCatalogue(),
  ].filter(Boolean).join('\n');
}

/**
 * «خلّي شاهين يفهم المادة دي» — when the web cannot place a name, the merchant goes to the chat, and the message he
 * sends must carry everything Shaheen needs to answer properly the first time: what the material is in his formula,
 * how much of it, what the rest of the formula looks like, what the page already searched, and exactly what must come
 * back. The last part is the same JSON the page reads, so the reply can be pasted straight back into the lab.
 */
export interface HandoffInput {
  name: string;
  lang: SupportedLanguage;
  design: PerfumeDesign;
  /** The merged names of the formula (typed name, or the bank's own name) — Shaheen sees the whole recipe. */
  lines?: readonly string[];
  /** What the page already searched, so he does not spend his turn repeating a dead end. */
  queries?: readonly string[];
  /** The unconfirmed finding, if the page got one: he is asked to confirm or correct it. */
  material?: ResearchedMaterial;
  /** A follow-up on one missing piece of the analysis instead of the whole question («حد IFRA كام؟»). */
  focus?: ResearchFocus;
}

/** The pieces an analysis has to have before the material can stand as an IFRA criterion. */
export type ResearchFocus = 'families' | 'ifra' | 'allergens' | 'matches';
export const RESEARCH_FOCUS_LABEL: Record<ResearchFocus, LText> = {
  families: { ar: 'العائلات العطرية', en: 'Scent families' },
  ifra: { ar: 'حد IFRA للفئة 4', en: 'IFRA Category 4 limit' },
  allergens: { ar: 'مسببات الحساسية ونسبها', en: 'Allergens and their fractions' },
  matches: { ar: 'مكوناته من بنك المعمل', en: 'Its bank materials' },
};

/**
 * What is still missing from the analysis of one material — the gap the next question to Shaheen fills. A material
 * whose limit is a restriction with no number still has an `ifra` record but no usable limit, so that counts as a gap.
 */
export function materialGaps(m: ResearchedMaterial): ResearchFocus[] {
  const gaps: ResearchFocus[] = [];
  if (!m.tags.length) gaps.push('families');
  if (!(m.ifra && (m.ifra.status === 'prohibited' || (m.ifra.status !== 'none' && m.ifra.limitPct !== undefined)))) gaps.push('ifra');
  if (!m.allergens.some((a) => a.fraction !== undefined)) gaps.push('allergens');
  // Only a finished perfume or an accord needs breaking down onto the bank; a raw material does not.
  if (m.kind === 'perfume' && !m.matches.length) gaps.push('matches');
  return gaps;
}

/**
 * Two answers about the same material, put together: the newer one wins where it says something, and nothing already
 * known is thrown away. This is what makes a discussion with Shaheen accumulate an analysis instead of overwriting it.
 */
export function mergeResearched(older: ResearchedMaterial, newer: ResearchedMaterial): ResearchedMaterial {
  const pick = <T,>(a: T | undefined, b: T | undefined): T | undefined => (b !== undefined && b !== '' ? b : a);
  const allergens = new Map<string, { inci: string; fraction?: number }>();
  for (const a of [...older.allergens, ...newer.allergens]) {
    const key = a.inci.trim().toLowerCase();
    const kept = allergens.get(key);
    const fraction = a.fraction ?? kept?.fraction;
    allergens.set(key, { inci: kept?.inci || a.inci, ...(fraction !== undefined ? { fraction } : {}) });
  }
  const sources = [...older.sources, ...newer.sources].filter((s, i, all) => all.findIndex((x) => x.url === s.url) === i).slice(0, RESEARCH_LIMITS.sources);
  const notes = [older.note, newer.note].filter((n): n is string => Boolean(n)).filter((n, i, all) => all.indexOf(n) === i);
  const note = notes.join(' — ').slice(0, RESEARCH_LIMITS.noteChars);
  const ifraStatus = newer.ifra?.status && newer.ifra.status !== 'none' ? newer.ifra.status : older.ifra?.status;
  const limitPct = newer.ifra?.limitPct ?? older.ifra?.limitPct;
  const why = newer.ifra?.why || older.ifra?.why;
  return {
    id: newer.id || older.id,
    name: newer.name || older.name,
    ...(older.nameAr || newer.nameAr ? { nameAr: newer.nameAr || older.nameAr } : {}),
    ...(older.nameEn || newer.nameEn ? { nameEn: newer.nameEn || older.nameEn } : {}),
    kind: newer.kind !== 'unknown' ? newer.kind : older.kind,
    // The parser defaults a missing layer to «heart», so a follow-up that says nothing about the layer never
    // overwrites a layer an earlier answer actually named.
    layer: newer.tags.length ? newer.layer : older.layer,
    tags: newer.tags.length ? newer.tags : older.tags,
    ...(ifraStatus && ifraStatus !== 'none' ? { ifra: { status: ifraStatus, ...(limitPct !== undefined ? { limitPct } : {}), why: why || '' } } : {}),
    allergens: [...allergens.values()].slice(0, RESEARCH_LIMITS.allergens),
    life: pick(older.life, newer.life),
    strength: pick(older.strength, newer.strength),
    density: pick(older.density, newer.density),
    matches: [...new Set([...newer.matches, ...older.matches])].slice(0, RESEARCH_LIMITS.matches),
    ...(note ? { note } : {}),
    sources,
    via: sources.length ? 'web' : 'model',
    at: newer.at || older.at,
  };
}

export function researchHandoff({ name, lang, design, lines = [], queries = [], material, focus }: HandoffInput): string {
  const clean = clip(name, RESEARCH_LIMITS.nameChars);
  const latin = latinGuess(clean);
  if (focus) return researchFollowUp({ name: clean, latin, lang, focus, material, share: design.lines.filter((l) => nameKey(l.label) === nameKey(clean)).map((l) => l.pct) });
  /** A query already carries «» around the name: it is quoted again in the message, so the inner ones go. */
  const asked = queries.map((q) => clip(q, 90).replace(/[«»"]/g, '').trim()).filter(Boolean).slice(0, 3);
  const recipe = design.lines.slice(0, 12)
    .map((l) => `${clip(l.label, 40)} ${formatLocalizedNumber(lang, l.pct)}%`.trim());
  const total = design.lines.reduce((sum, l) => sum + (Number.isFinite(l.pct) ? l.pct : 0), 0);
  const share = design.lines.filter((l) => nameKey(l.label) === nameKey(clean)).map((l) => l.pct);
  const others = lines.slice(0, 8);

  /**
   * The message is assembled in layers and cut to fit the chat's own limit (`RESEARCH_LIMITS.handoff`): a longer one
   * is silently refused by the box, so the bank catalogue and the long lists go first, and the JSON at the end — the
   * part the page reads back — is never the part that gets dropped.
   */
  const build = (withCatalogue: boolean, withLists: boolean): string => {
    const common: string[] = [
      design.title.trim() ? (lang === 'ar' ? `- اسم التركيبة: «${clip(design.title, 60)}».` : `- Formula: «${clip(design.title, 60)}».`) : '',
      lang === 'ar'
        ? `- النوع: ${loc(lang, TYPE_LABEL[design.type])} · تركيز الزيت ${formatLocalizedNumber(lang, design.concentration)}% · ماء ${formatLocalizedNumber(lang, design.water)}% · مثبت ${formatLocalizedNumber(lang, design.fixative)}% · زجاجة ${formatLocalizedNumber(lang, design.bottleMl)} مل · ${formatLocalizedNumber(lang, design.bottles)} زجاجة.`
        : `- Type: ${loc(lang, TYPE_LABEL[design.type])} · oil ${formatLocalizedNumber(lang, design.concentration)}% · water ${formatLocalizedNumber(lang, design.water)}% · fixative ${formatLocalizedNumber(lang, design.fixative)}% · bottle ${formatLocalizedNumber(lang, design.bottleMl)} ml · ${formatLocalizedNumber(lang, design.bottles)} bottles.`,
      recipe.length ? (lang === 'ar' ? `- السطور: ${recipe.join('، ')} — الإجمالي ${formatLocalizedNumber(lang, Math.round(total * 10) / 10)}%.` : `- Lines: ${recipe.join(', ')} — total ${formatLocalizedNumber(lang, Math.round(total * 10) / 10)}%.`) : '',
      share.length
        ? (lang === 'ar' ? `- «${clean}» واخد ${share.map((p) => `${formatLocalizedNumber(lang, p)}%`).join(' + ')} من التركيبة.` : `- «${clean}» takes ${share.map((p) => `${formatLocalizedNumber(lang, p)}%`).join(' + ')} of the formula.`)
        : '',
      withLists && others.length ? (lang === 'ar' ? `- المواد التانية: ${others.join('، ')}.` : `- The other materials: ${others.join(', ')}.`) : '',
      withLists && asked.length ? (lang === 'ar' ? `- اللي جربناه في البحث ومارجعش صفحات: ${asked.map((q) => `«${q}»`).join(' · ')}.` : `- Already searched, with no pages: ${asked.map((q) => `«${q}»`).join(' · ')}.`) : '',
      withLists && material?.note ? (lang === 'ar' ? `- أقرب اللي وصلناه: ${clip(material.note, 200)}` : `- The closest we got: ${clip(material.note, 200)}`) : '',
    ];
    const asks: string[] = lang === 'ar'
      ? [
        '1) المادة دي عبارة عن إيه بالظبط: زيت أو مطلق أو جزيء أو أكورد (اسمها العلمي/INCI)، ولا اسم تجاري لمادة، ولا عطر جاهز أو ماركة؟',
        '2) طبقتها في الهرم: قمة ولا قلب ولا قاعدة؟ وعائلاتها العطرية.',
        '3) حد IFRA للفئة 4 بالـ % لو معروف، ومسببات الحساسية اللي جوه المادة **وكسر كل واحد فيها** (Limonene 0.35 = 35%) — الأرقام دي هي اللي بتدخل حسابات IFRA والملصق.',
        '4) لو هي عطر جاهز أو أكورد تجاري: قولّي مواد بنك المعمل اللي بتشيل ريحته (بالـ id) علشان أفكّكها.',
        '5) مش متأكد من رقم؟ اكتب «مش متأكد» وسيبه فاضي — ماتخترعش أرقام ولا لينكات.',
        '',
        'وفي آخر ردك اكتب بلوك JSON لوحده بالشكل ده علشان ألزقه في الصفحة وأضيف المادة للمعمل بضغطة:',
        researchedShape(),
        `قيم families من دول بس: ${TAGS.join(', ')}.`,
      ]
      : [
        '1) What is this material exactly: an oil, an absolute, a molecule or an accord (its scientific/INCI name), a trade name for one, or a finished perfume or brand?',
        '2) Its layer in the pyramid (top/heart/base) and its scent families.',
        '3) The IFRA Category 4 limit in % when known, and the allergens inside the material **with each one’s fraction** (Limonene 0.35 = 35 %) — those numbers are what the IFRA and label maths uses.',
        '4) If it is a finished perfume or a trade accord: the lab-bank materials that carry its scent (by id), so I can break it down.',
        '5) Not sure of a number? Write “not sure” and leave it empty — never invent a number or a link.',
        '',
        'End your reply with one JSON block in this shape, so I can paste it back and add the material in one press:',
        researchedShape(),
        `families must be from: ${TAGS.join(', ')}.`,
      ];
    const head: string[] = lang === 'ar'
      ? [
        `شاهين، أنا في قسم المصممين وبشتغل على تركيبة عطر، وفيها مادة اسمها «${clean}»${latin ? ` (${latin})` : ''} مش في بنك المعمل.`,
        'سؤال عطر، مش مهمة: عايزك تفهمها لي صح علشان أدخّلها في حسابات التركيبة.',
        '',
        '**تركيبتي دلوقتي**',
      ]
      : [
        `Shaheen, I am in the designers’ section working on a perfume formula, and it holds a material called «${clean}»${latin ? ` (${latin})` : ''} that the lab bank does not know.`,
        'A perfumery question, not a task: I need you to understand it so it goes into the formula’s numbers correctly.',
        '',
        '**My formula now**',
      ];
    const needs: string[] = lang === 'ar' ? ['', '**محتاج منك بالترتيب**', ...asks] : ['', '**What I need, in order**', ...asks];
    const catalogue: string[] = withCatalogue ? (lang === 'ar' ? ['', 'بنك المعمل (id — الاسم — الطبقة):', bankCatalogue()] : ['', 'The lab bank (id — name — layer):', bankCatalogue()]) : [];
    return [...head, ...common, ...needs, ...catalogue].filter(Boolean).join('\n');
  };

  let text = build(true, true);
  if (text.length > RESEARCH_LIMITS.handoff) text = build(true, false); // the long lists go first, the bank stays
  if (text.length > RESEARCH_LIMITS.handoff) text = build(false, false); // then the bank, never the JSON at the end
  return text.slice(0, RESEARCH_LIMITS.handoff);
}

/**
 * «كمّل التحليل»: one short question about the single piece still missing (the limit, the allergens, the families, the
 * bank materials). Short on purpose — the chat box drops anything long — and it still ends with the JSON shape so the
 * answer merges into the same card instead of starting over.
 */
function researchFollowUp({ name, latin, lang, focus, material, share }: {
  name: string; latin: string; lang: SupportedLanguage; focus: ResearchFocus; material?: ResearchedMaterial; share: number[];
}): string {
  const known = [
    material?.layer ? (lang === 'ar' ? `الطبقة: ${loc(lang, LAYER_LABEL[material.layer])}` : `Layer: ${loc(lang, LAYER_LABEL[material.layer])}`) : '',
    material?.tags.length ? (lang === 'ar' ? `العائلات: ${material.tags.map((t) => loc(lang, TAG_LABEL[t])).join('، ')}` : `Families: ${material.tags.map((t) => loc(lang, TAG_LABEL[t])).join(', ')}`) : '',
    material?.ifra ? (lang === 'ar' ? `IFRA: ${loc(lang, IFRA_STATUS_LABEL[material.ifra.status])}${material.ifra.limitPct !== undefined ? ` ${formatLocalizedNumber(lang, material.ifra.limitPct)}%` : ''}` : `IFRA: ${loc(lang, IFRA_STATUS_LABEL[material.ifra.status])}${material.ifra.limitPct !== undefined ? ` ${formatLocalizedNumber(lang, material.ifra.limitPct)}%` : ''}`) : '',
    material?.allergens.length ? (lang === 'ar' ? `مسببات الحساسية: ${material.allergens.map((a) => a.inci).join('، ')}` : `Allergens: ${material.allergens.map((a) => a.inci).join(', ')}`) : '',
  ].filter(Boolean);
  const asks: Record<ResearchFocus, { ar: string; en: string }> = {
    ifra: {
      ar: `هي مادة مقيدة في IFRA (الفئة 4)؟ لو آه: الحد الأقصى كام % من المنتج النهائي؟ ولو ممنوعة قول كده صريح. ولو مش مقيدة اكتب status = none.`,
      en: `Is it restricted by IFRA (Category 4)? If so, what is the maximum % of the finished product? If it is prohibited, say so plainly. If it is not restricted, write status = none.`,
    },
    allergens: {
      ar: `إيه مسببات الحساسية اللي جوه المادة دي نفسها، **ونسبة كل واحد فيها** (Limonene 0.35 = 35%)؟ دي اللي بتدخل حسابات IFRA والملصق.`,
      en: `Which allergens does the material itself carry, **and each one’s fraction** (Limonene 0.35 = 35 %)? Those are what the IFRA and label maths uses.`,
    },
    families: {
      ar: `إيه عائلاتها العطرية، وطبقتها في الهرم (قمة/قلب/قاعدة)؟`,
      en: `What are its scent families, and its layer in the pyramid (top/heart/base)?`,
    },
    matches: {
      ar: `لو هي عطر جاهز أو أكورد: إيه مواد بنك المعمل اللي بتشيل ريحتها؟ اكتبها بالـ id علشان أفكّكها عليها.`,
      en: `If it is a finished perfume or an accord: which lab-bank materials carry its scent? Give their ids so I can break it down.`,
    },
  };
  const head = lang === 'ar'
    ? [
      `شاهين، كمّل تحليل المادة «${name}»${latin ? ` (${latin})` : ''} — سؤال عطر، مش مهمة.${share.length ? ` نسبتها في التركيبة ${share.map((p) => `${formatLocalizedNumber(lang, p)}%`).join(' + ')}.` : ''}`,
      known.length ? `اللي عارفينه لحد دلوقتي: ${known.join(' · ')}.` : '',
      `المطلوب دلوقتي: ${asks[focus].ar}`,
      'وفي آخر ردك اكتب بلوك JSON لوحده بالشكل ده، وحط فيه اللي انت متأكد منه بس:',
    ]
    : [
      `Shaheen, complete the analysis of «${name}»${latin ? ` (${latin})` : ''} — a perfumery question, not a task.${share.length ? ` Its share in the formula is ${share.map((p) => `${formatLocalizedNumber(lang, p)}%`).join(' + ')}.` : ''}`,
      known.length ? `What we know so far: ${known.join(' · ')}.` : '',
      `What I need now: ${asks[focus].en}`,
      'End your reply with one JSON block in this shape, and put in it only what you are sure about:',
    ];
  const text = [...head, researchedShape()].filter(Boolean).join('\n');
  return text.slice(0, RESEARCH_LIMITS.handoff);
}

/** Reads the JSON out of the workspace reply (a fenced block, or bare JSON between the first and last braces). */
function extractJson(reply: string): unknown {
  const text = String(reply || '').replace(/\u200f|\u200e/g, '');
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : text).trim();
  const start = candidate.indexOf('{'), end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  const body = candidate.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1');
  try { return JSON.parse(body); } catch { return undefined; }
}

const strArray = (v: unknown, max: number): string[] => Array.isArray(v) ? v.map((x) => clip(x, 40)).filter(Boolean).slice(0, max) : [];

/**
 * The parsed, sanitised research of one name. Numbers outside sane ranges are dropped (never shown as fact), text is
 * clipped, unknown families/layers fall back to safe values, and only the gate's own sources survive.
 */
export function parseResearched(reply: string, name: string, sources: readonly { title?: unknown; url?: unknown }[] = [], at: string = new Date().toISOString(), via: ResearchVia = 'web'): ResearchedMaterial | undefined {
  const raw = extractJson(reply);
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const kindRaw = clip(r.kind, 12).toLowerCase();
  const kind: ResearchKind = kindRaw === 'perfume' || kindRaw === 'material' ? kindRaw : 'unknown';
  const layerRaw = clip(r.layer, 8).toLowerCase();
  const layer: Layer = LAYERS.includes(layerRaw as Layer) ? layerRaw as Layer : 'heart';
  const families = strArray(r.families ?? r.tags, 6).map((t) => t.toLowerCase()).filter((t): t is ScentTag => TAGS.includes(t as ScentTag));
  const ifraRaw = (r.ifra && typeof r.ifra === 'object' ? r.ifra : {}) as Record<string, unknown>;
  const statusRaw = clip(ifraRaw.status, 12).toLowerCase();
  const status: IfraStatus = IFRA_STATUSES.includes(statusRaw as IfraStatus) ? statusRaw as IfraStatus : 'none';
  const limitPct = num(ifraRaw.limitPct ?? ifraRaw.limit, RESEARCH_LIMITS.limitMin, RESEARCH_LIMITS.limitMax);
  const why = clip(ifraRaw.why ?? ifraRaw.reason, RESEARCH_LIMITS.whyChars);
  const ifra = status === 'none' && limitPct === undefined && !why ? undefined : { status, ...(limitPct !== undefined ? { limitPct } : {}), why };
  const allergens = (Array.isArray(r.allergens) ? r.allergens : []).flatMap((a) => {
    const o = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
    const inci = clip(o.inci ?? o.name, 60);
    if (!inci) return [];
    const fraction = num(o.fraction ?? o.share, 0, 1);
    return [{ inci, ...(fraction !== undefined ? { fraction } : {}) }];
  }).slice(0, RESEARCH_LIMITS.allergens);
  const matches = strArray(r.matches, RESEARCH_LIMITS.matches).filter((id) => Boolean(findPerfumeMaterial(id)));
  const note = clip(r.note, RESEARCH_LIMITS.noteChars);
  const nameEn = clip(r.nameEn, RESEARCH_LIMITS.nameChars);
  const nameAr = clip(r.nameAr, RESEARCH_LIMITS.nameChars);
  if (kind === 'unknown' && !note && !matches.length) return undefined;
  return {
    id: researchId(name), name: clip(r.name, RESEARCH_LIMITS.nameChars) || clip(name, RESEARCH_LIMITS.nameChars),
    ...(nameAr ? { nameAr } : {}), ...(nameEn ? { nameEn } : {}),
    kind, layer, tags: families, ...(ifra ? { ifra } : {}), allergens,
    life: num(r.lifeHours ?? r.life, RESEARCH_LIMITS.lifeMin, RESEARCH_LIMITS.lifeMax),
    strength: num(r.strength, RESEARCH_LIMITS.strengthMin, RESEARCH_LIMITS.strengthMax),
    density: num(r.density, RESEARCH_LIMITS.densityMin, RESEARCH_LIMITS.densityMax),
    matches, ...(note ? { note } : {}),
    sources: cleanSources(sources), via, at,
  };
}

/**
 * The researched material as the lab's own: so the simulation shows its layer, families, IFRA limit and staying
 * power instead of treating it as an average heart note. Every researched limit is marked conservative — it is a
 * guide found on the web, and the supplier's certificate for the lot is what binds.
 */
/** The bank's own allergen keys, so the researched fractions land in the IFRA and labelling maths. */
const ALLERGEN_BY_INCI = new Map<string, Allergen>(
  (Object.entries(ALLERGEN_INCI) as [Allergen, string][]).map(([key, inci]) => [inci.toLowerCase(), key]),
);

export function researchedMaterial(r: ResearchedMaterial): PerfumeMaterial {
  const en = r.nameEn || r.name;
  const ar = r.nameAr || r.name;
  const patterns = [...new Set([en, ar, r.name].map((s) => s.trim()).filter(Boolean))].slice(0, 3).map(escRe).join('|');
  // The constituents he told us about, as fractions of the material — without them the lab cannot add up the
  // allergens of the finished product nor apply the IFRA limit of a restricted constituent inside it.
  const has: Partial<Record<Allergen, number>> = {};
  for (const a of r.allergens) {
    const key = ALLERGEN_BY_INCI.get(a.inci.trim().toLowerCase());
    if (key && a.fraction !== undefined && a.fraction > 0 && a.fraction <= 1) has[key] = a.fraction;
  }
  // A restriction with no number is kept as a reason, never as a zero limit: 0 % would fail every formula silently.
  const banned = r.ifra?.status === 'prohibited';
  const limited = r.ifra && (banned || (r.ifra.status !== 'none' && r.ifra.limitPct !== undefined));
  return {
    id: r.id,
    name: { ar, en },
    names: new RegExp(patterns || escRe(r.name), 'i'),
    layer: r.layer,
    tags: r.tags.length ? r.tags : ['oriental'],
    life: r.life ?? 4,
    strength: r.strength ?? 3,
    density: r.density ?? 0.95,
    ...(Object.keys(has).length ? { has } : {}),
    ifra: limited
      ? { kind: banned ? 'prohibited' : (r.ifra!.status as 'restricted' | 'phototoxic'), limit: banned ? 0 : r.ifra!.limitPct!, conservative: true, why: { ar: r.ifra!.why || 'من بحث شاهين — راجع شهادة المورد', en: r.ifra!.why || 'Researched by Shaheen — check the supplier certificate' } }
      : undefined,
    note: {
      ar: r.via === 'model'
        ? `من خبرة شاهين العطرية، من غير صفحة مؤكدة على الإنترنت — إرشادي، والحد النهائي شهادة المورد للوت.${r.ifra && !limited && r.ifra.status !== 'none' ? ' فيه تقييد مذكور من غير رقم، فاسأل المورد عن الحد بالظبط.' : ''}${Object.keys(has).length ? ' المكونات اللي بتتحدد قياساً (مسببات الحساسية) داخلة في حسابات IFRA.' : ''}${r.note ? ` ${r.note}` : ''}`
        : `بحث شاهين على الإنترنت${r.sources.length ? ` (${r.sources.length} مصدر)` : ''} — الحد النهائي هو شهادة المورد للوت.${Object.keys(has).length ? ' المكونات اللي بتتحدد قياساً (مسببات الحساسية) داخلة في حسابات IFRA.' : ''}${r.note ? ` ${r.note}` : ''}`,
      en: r.via === 'model'
        ? `From Shaheen's perfumery expertise, with no confirmed page online — a guide; the supplier's certificate for the lot binds.${r.ifra && !limited && r.ifra.status !== 'none' ? ' A restriction is named without a number, so ask the supplier for the exact limit.' : ''}${Object.keys(has).length ? ' The measured constituents (allergens) feed the IFRA maths.' : ''}${r.note ? ` ${r.note}` : ''}`
        : `Researched by Shaheen on the web${r.sources.length ? ` (${r.sources.length} sources)` : ''} — the supplier's certificate for the lot is what binds.${Object.keys(has).length ? ' The measured constituents (allergens) feed the IFRA maths.' : ''}${r.note ? ` ${r.note}` : ''}`,
    },
  };
}

/** One line for a card: «قلب · خشبي، عنبري · IFRA 21.4%». */
export function researchSummary(r: ResearchedMaterial, lang: SupportedLanguage): string {
  const parts: string[] = [`${loc(lang, LAYER_LABEL[r.layer])}`];
  if (r.tags.length) parts.push(r.tags.map((t) => loc(lang, TAG_LABEL[t])).join('، '));
  if (r.ifra) {
    const label = loc(lang, IFRA_STATUS_LABEL[r.ifra.status]);
    parts.push(r.ifra.status === 'none' || r.ifra.limitPct === undefined ? label : `${label} ${formatLocalizedNumber(lang, r.ifra.limitPct)}%`);
  }
  return parts.join(' · ');
}

// ── «تدوين التركيبة» ─────────────────────────────────────────────────────────────────────────────────────────
export interface FormulaRecordInput {
  design: PerfumeDesign;
  lang: SupportedLanguage;
  sim?: PerfumeSimulation;
  researched?: readonly ResearchedMaterial[];
  /** The names of the lines still missing from the bank (what the record asks the designer to finish). */
  missing?: readonly string[];
}

/**
 * The formula as a record the merchant can keep, print or hand to a supplier — the exact layout he asked for:
 * the name, the type, the oil/water/fixative %, the bottle size and count, every material with its layer, its % of
 * the oil and its dilution, the total, the researched materials with where they came from, and the IFRA checklist.
 */
export function formulaRecord({ design, lang, sim, researched = [], missing = [] }: FormulaRecordInput): string {
  const n = (v: number, d = 2) => formatLocalizedNumber(lang, v, { maximumFractionDigits: d });
  const title = design.title.trim() || loc(lang, TYPE_LABEL[design.type]);
  const total = design.lines.reduce((s, l) => s + (Number.isFinite(l.pct) ? l.pct : 0), 0);
  const row = (line: DesignLine) => {
    const m = line.materialId ? perfumeMaterial(line.materialId) : undefined;
    const name = m ? loc(lang, m.name) : line.label;
    const layer = loc(lang, LAYER_LABEL[m?.layer || 'heart']);
    return [name, layer, `${n(line.pct)}%`, `${n(line.dilution ?? 100)}%`];
  };
  const L = lang === 'ar' ? {
    head: 'تدوين التركيبة', name: 'اسم التركيبة', type: 'النوع', oil: 'تركيز الزيت %', water: 'ماء %', fix: 'مثبت %',
    bottle: 'حجم الزجاجة (مل)', bottles: 'عدد الزجاجات', table: ['المادة', 'الطبقة', '% من الزيت', 'تخفيف %'],
    total: 'الإجمالي', layers: 'الطبقات', batch: 'التشغيلة', research: 'مواد بحثها شاهين على الإنترنت',
    missing: 'لسه مش في بنك المعمل (دوّر عليها فوق)', ifra: 'التحقق من شهادة IFRA للمورد',
    sources: 'المصادر', none: 'مفيش', note: 'محاكاة إرشادية — الحد النهائي هو شهادة المورد لكل مادة.',
  } : {
    head: 'Formula record', name: 'Formula name', type: 'Type', oil: 'Oil concentration %', water: 'Water %', fix: 'Fixative %',
    bottle: 'Bottle size (ml)', bottles: 'Bottles', table: ['Material', 'Layer', '% of oil', 'Dilution %'],
    total: 'Total', layers: 'Layers', batch: 'Batch', research: 'Materials researched by Shaheen on the web',
    missing: 'Still missing from the lab bank (research above)', ifra: 'Supplier IFRA certificate check',
    sources: 'Sources', none: 'None', note: 'A guiding simulation — the supplier certificate is what binds.',
  };
  const sep = '────────────────────────────';
  const out: string[] = [
    `${L.head} — ${title}`,
    `${L.name}: ${title}`,
    `${L.type}: ${loc(lang, TYPE_LABEL[design.type])}`,
    `${L.oil}: ${n(design.concentration)}% · ${L.water}: ${n(design.water)}% · ${L.fix}: ${n(design.fixative)}%`,
    `${L.bottle}: ${n(design.bottleMl, 0)} · ${L.bottles}: ${n(design.bottles, 0)}`,
    sep,
    L.table.join(' | '),
    ...design.lines.map((l) => row(l).join(' | ')),
    `${L.total}: ${n(total)}%`,
  ];
  if (sim) {
    out.push(sep, `${L.layers}: ${(['top', 'heart', 'base'] as Layer[]).map((k) => `${loc(lang, LAYER_LABEL[k])} ${n(sim.layers[k], 1)}%`).join(' · ')}`);
    out.push(`${L.batch}: ${n(sim.carrier.totalMl, 1)} ${lang === 'ar' ? 'مل' : 'ml'}`);
  }
  if (researched.length) {
    out.push(sep, `${L.research}:`);
    for (const r of researched) {
      const label = loc(lang, RESEARCH_KIND_LABEL[r.kind]);
      const shown = lang === 'ar' ? (r.nameAr || r.name) : (r.nameEn || r.name);
      const ifra = r.ifra ? ` · ${loc(lang, IFRA_STATUS_LABEL[r.ifra.status])}${r.ifra.limitPct !== undefined ? ` ${n(r.ifra.limitPct)}%` : ''}${r.ifra.why ? ` — ${r.ifra.why}` : ''}` : '';
      const src = r.sources.length ? ` · ${L.sources}: ${r.sources.map((s) => s.url).join(' , ')}` : '';
      const match = r.matches.length ? ` · ${r.matches.map((id) => { const m = perfumeMaterial(id); return m ? loc(lang, m.name) : id; }).join(lang === 'ar' ? '، ' : ', ')}` : '';
      out.push(`- ${shown} (${label}): ${researchSummary(r, lang)}${ifra}${match}${src}`);
    }
  }
  if (missing.length) out.push(sep, `${L.missing}: ${missing.join(lang === 'ar' ? '، ' : ', ')}`);
  out.push(sep, `${L.ifra}:`, ...IFRA_CERT_CHECKLIST.map((c, i) => `${n(i + 1, 0)}. ${loc(lang, c)}`));
  out.push(sep, L.note);
  return out.join('\n');
}

/** The formula as one short line (what the assistant receives when the designer asks him to review the record). */
export function formulaLine(design: PerfumeDesign, lang: SupportedLanguage): string {
  const n = (v: number) => formatLocalizedNumber(lang, v, { maximumFractionDigits: 2 });
  const lines = design.lines.map((l) => {
    const m = l.materialId ? perfumeMaterial(l.materialId) : undefined;
    return `${m ? loc(lang, m.name) : l.label} ${n(l.pct)}%`;
  });
  return `${loc(lang, TYPE_LABEL[design.type])} ${n(design.concentration)}% — ${lines.join(lang === 'ar' ? '، ' : ', ') || '—'}`;
}

/** The question the designer sends Shaheen with his record (he then reads it in his own space). */
export function recordReviewPrompt(record: string, lang: SupportedLanguage): string {
  return lang === 'ar'
    ? `دي تركيبة دوّنتها في قسم المصممين. راجعها بالتفصيل: هل المواد والطبقات متوازنة؟ هل فيه مادة ممنوعة أو حد IFRA اتعدى؟ ولو فيه مادة مش في بنك المعمل دوّر عليها على الإنترنت واكتب لي حدها ومصدره. دي التركيبة:\n\n${record}`
    : `This is a formula I recorded in the designers’ section. Review it in detail: are the materials and layers balanced, is anything prohibited or over an IFRA limit, and research any material missing from the lab bank and give me its limit with a source. The formula:\n\n${record}`;
}

/**
 * When the assistant answered in prose instead of the JSON asked for: what he said is still kept, with the gate's
 * own sources, as an unconfirmed finding — never dressed up as a number or a limit.
 */
export function proseResearched(reply: string, name: string, sources: readonly { title?: unknown; url?: unknown }[] = [], at: string = new Date().toISOString(), via: ResearchVia = 'web'): ResearchedMaterial | undefined {
  const note = clip(String(reply || '').replace(/```[\s\S]*?```/g, ' ').replace(/[{}"]/g, ' '), RESEARCH_LIMITS.noteChars);
  if (note.length < 12) return undefined;
  return {
    id: researchId(name), name: clip(name, RESEARCH_LIMITS.nameChars), kind: 'unknown', layer: 'heart', tags: [],
    allergens: [], matches: [], note, sources: cleanSources(sources), via, at,
  };
}

/** The one query that asks the web for the IFRA certificate of the formula's materials (Category 4). */
export function certificateQuery(names: readonly string[], lang: SupportedLanguage): string {
  const list = [...new Set(names.map((n) => clip(n, 60)).filter(Boolean))].slice(0, 5);
  if (!list.length) return '';
  return lang === 'ar'
    ? `شهادة IFRA الإصدار 51 الفئة 4 للمواد: ${list.join('، ')} — الحد الأقصى % لكل مادة والمورد`
    : `IFRA 51 Category 4 certificate and maximum use level for: ${list.join(', ')}`;
}
