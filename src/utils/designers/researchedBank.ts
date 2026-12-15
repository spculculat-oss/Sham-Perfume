/**
 * «مواد بحثها شاهين»: the materials a designer researched on «بوابة الإنترنت» and accepted into his own lab.
 * They live on his device only (localStorage, like his journal) and are registered into the lab's bank on load, so
 * the simulation keeps treating them properly after a reload. Nothing is sent anywhere by this module.
 */
import { forgetPerfumeMaterial, registerPerfumeMaterials } from './perfumeMaterials';
import { TAG_LABEL, type Layer, type ScentTag } from './perfumeMaterials';
import { researchedMaterial, type IfraStatus, type ResearchKind, type ResearchSource, type ResearchedMaterial } from './research';

const KEY = 'sham_designer_research_v1_perfume';
const MAX = 40;

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const storage = (): Store | undefined => { try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; } };

const LAYERS: Layer[] = ['top', 'heart', 'base'];
const STATUSES: IfraStatus[] = ['none', 'restricted', 'phototoxic', 'prohibited'];
const KINDS: ResearchKind[] = ['material', 'perfume', 'unknown'];

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
const url = (v: unknown) => { try { const u = new URL(String(v)); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };

/** Only known fields with sane values come back from storage (an old or edited entry never breaks the page). */
function sanitizeStored(raw: unknown): ResearchedMaterial | undefined {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const id = text(r.id, 80), name = text(r.name, 80);
  if (!id.startsWith('research:') || !name) return undefined;
  const layer = LAYERS.includes(r.layer as Layer) ? r.layer as Layer : 'heart';
  const kind = KINDS.includes(r.kind as ResearchKind) ? r.kind as ResearchKind : 'unknown';
  const ifraRaw = (r.ifra && typeof r.ifra === 'object' ? r.ifra : undefined) as Record<string, unknown> | undefined;
  const status = ifraRaw && STATUSES.includes(ifraRaw.status as IfraStatus) ? ifraRaw.status as IfraStatus : undefined;
  const limit = typeof ifraRaw?.limitPct === 'number' && Number.isFinite(ifraRaw.limitPct) && ifraRaw.limitPct >= 0 && ifraRaw.limitPct <= 100 ? ifraRaw.limitPct : undefined;
  const sources: ResearchSource[] = Array.isArray(r.sources) ? r.sources.flatMap((s) => {
    const o = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    const u = url(o.url);
    return u ? [{ url: u, title: text(o.title, 160) || new URL(u).hostname }] : [];
  }).slice(0, 6) : [];
  return {
    id, name,
    ...(text(r.nameAr, 80) ? { nameAr: text(r.nameAr, 80) } : {}),
    ...(text(r.nameEn, 80) ? { nameEn: text(r.nameEn, 80) } : {}),
    kind, layer,
    tags: Array.isArray(r.tags) ? r.tags.filter((t): t is ScentTag => typeof t === 'string' && t in TAG_LABEL).slice(0, 6) : [],
    ...(status ? { ifra: { status, ...(limit !== undefined ? { limitPct: limit } : {}), why: text(ifraRaw?.why, 400) } } : {}),
    allergens: Array.isArray(r.allergens) ? r.allergens.flatMap((a) => {
      const o = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
      const inci = text(o.inci, 60);
      const fraction = typeof o.fraction === 'number' && o.fraction >= 0 && o.fraction <= 1 ? o.fraction : undefined;
      return inci ? [{ inci, ...(fraction !== undefined ? { fraction } : {}) }] : [];
    }).slice(0, 12) : [],
    ...(typeof r.life === 'number' && r.life > 0 ? { life: r.life } : {}),
    ...(typeof r.strength === 'number' && r.strength > 0 ? { strength: r.strength } : {}),
    ...(typeof r.density === 'number' && r.density > 0 ? { density: r.density } : {}),
    matches: Array.isArray(r.matches) ? r.matches.filter((m): m is string => typeof m === 'string').slice(0, 8) : [],
    ...(text(r.note, 600) ? { note: text(r.note, 600) } : {}),
    sources, via: r.via === 'bank' ? 'bank' : 'web',
    at: text(r.at, 40) || new Date(0).toISOString(),
  };
}

export function readResearched(store: Store | undefined = storage()): ResearchedMaterial[] {
  try {
    const raw = store?.getItem(KEY);
    const data: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data.map(sanitizeStored).filter((r): r is ResearchedMaterial => Boolean(r)).slice(0, MAX) : [];
  } catch { return []; }
}

function write(list: ResearchedMaterial[], store: Store | undefined): boolean {
  try { store?.setItem(KEY, JSON.stringify(list.slice(0, MAX))); return Boolean(store); } catch { return false; }
}

/** Adds or replaces one researched material (newest first). */
export function saveResearched(r: ResearchedMaterial, store: Store | undefined = storage()): boolean {
  const list = readResearched(store).filter((x) => x.id !== r.id);
  return write([r, ...list], store);
}

export function removeResearched(id: string, store: Store | undefined = storage()): boolean {
  forgetPerfumeMaterial(id);
  return write(readResearched(store).filter((r) => r.id !== id), store);
}

/** The materials registered into the lab's bank: called once when the designers' page opens. */
export function restoreResearched(store: Store | undefined = storage()): ResearchedMaterial[] {
  const list = readResearched(store);
  registerPerfumeMaterials(list.map(researchedMaterial));
  return list;
}
