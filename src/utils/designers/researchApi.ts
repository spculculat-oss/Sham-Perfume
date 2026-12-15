/**
 * «بحث مادة مش في البنك» — the browser side: the designer presses once on a name the lab does not know, and the page
 * asks «بوابة الإنترنت» through Shaheen's own workspace (POST /api/workspace/search, then /api/workspace/ask with
 * what was found as context — the server never lets the page go out to the web itself).
 *
 * Honest by design: no server (the GitHub Pages build with no API) → `offline`, and the panel offers Shaheen's chat
 * instead; a real failure is reported as such; a reply that is not the JSON asked for becomes an unconfirmed finding
 * with its sources, never an invented number.
 */
import type { SupportedLanguage } from '../../types/i18n';
import { ApiError, ApiUnavailableError } from '../api';
import { ask, search, serverReachable, type WsSource } from '../../workspace/workspaceApi';
import {
  certificateQuery, cleanSources, parseResearched, proseResearched, researchPrompt, researchQueries,
  RESEARCH_LIMITS,
  type ResearchSource, type ResearchedMaterial,
} from './research';

export type ResearchFailure = 'offline' | 'failed' | 'empty' | 'rate_limited';
/** `queries`: what was actually searched, so the panel can show it and offer the Latin spelling next. */
export interface ResearchOk { ok: true; material: ResearchedMaterial; queries: string[] }
export interface ResearchNo { ok: false; reason: ResearchFailure; sources?: ResearchSource[]; queries: string[] }
export type ResearchOutcome = ResearchOk | ResearchNo;

/** The readable text of the gate's findings (what the answerer is allowed to use). */
export function foundText(found: { answer?: string; results: readonly WsSource[] }): string {
  const parts: string[] = [];
  if (found.answer?.trim()) parts.push(`ملخص البحث: ${found.answer.trim().slice(0, 2400)}`);
  for (const r of found.results.slice(0, 6)) {
    parts.push(`[${r.title}] ${r.url}${r.snippet ? `\n${r.snippet.slice(0, 500)}` : ''}`);
  }
  return parts.join('\n\n').slice(0, 6000);
}

const sourcesOf = (results: readonly WsSource[]): ResearchSource[] => results.map((r) => ({ title: r.title, url: r.url }));

/**
 * The same page of links the gate returned, from every query tried: one list, no duplicates.
 */
function mergedSources(groups: readonly (readonly WsSource[])[]): WsSource[] {
  const out: WsSource[] = [];
  for (const group of groups) for (const r of group || []) {
    if (!r || !r.url || out.some((x) => x.url === r.url)) continue;
    out.push(r);
  }
  return out.slice(0, RESEARCH_LIMITS.sources + 2);
}

/**
 * Looks a name up through the gate and reads the answer back as material data.
 *
 * Three bounded requests at most: up to two searches (the name as typed, then its Latin spelling — an Arabic trade
 * name nothing indexes still answers to «Yara Candy») and one answer. When the gate brings no page at all, the answer
 * step is asked to search for itself instead of being refused: a name is never left with «not found» just because the
 * free encyclopedia has no article about it. Nothing is stored here — the panel decides, and an answer with no page
 * behind it comes back `via: 'model'` so the page can say it is expertise, not proof.
 */
export async function researchOnWeb(name: string, lang: SupportedLanguage, signal?: AbortSignal): Promise<ResearchOutcome> {
  const clean = name.trim();
  if (!clean) return { ok: false, reason: 'empty', queries: [] };
  if (!serverReachable()) return { ok: false, reason: 'offline', queries: [] };
  const queries = researchQueries(clean, lang);
  const groups: WsSource[][] = [];
  const answers: string[] = [];
  let failure: ResearchFailure = 'empty';
  for (const query of queries) {
    signal?.throwIfAborted();
    try {
      const found = await search(query, lang, signal);
      groups.push(found.results || []);
      if (found.answer?.trim()) answers.push(found.answer.trim());
    } catch (error) {
      failure = failureOf(error);
      if (failure === 'rate_limited') break; // no point asking again: the gate is refusing requests right now
    }
    if (groups.some((g) => g.length)) break; // real pages: the other spellings are not needed
  }
  const results = mergedSources(groups);
  const at = new Date().toISOString();
  const deep = results.length === 0 && answers.length === 0;
  const brief = foundText({ answer: answers.join('\n').slice(0, 2400), results });
  try {
    const answer = await ask({
      messages: [{ role: 'user', text: researchPrompt(clean, lang, { deep }) }],
      language: lang,
      search: deep,
      ...(brief ? { context: [{ name: lang === 'ar' ? 'نتايج بحث بوابة الإنترنت' : 'Internet gateway search results', text: brief }] } : {}),
    }, signal);
    const all = [...results, ...(answer.sources || [])];
    const via = cleanSources(all).length ? 'web' : 'model';
    const parsed = parseResearched(answer.reply, clean, all, at, via)
      || proseResearched(answer.reply, clean, all, at, via);
    if (parsed) return { ok: true, material: parsed, queries };
    return { ok: false, reason: failure === 'empty' ? 'empty' : failure, sources: sourcesOf(all), queries };
  } catch (error) {
    // The search itself found real pages: show them as an unconfirmed finding instead of losing the work.
    const fallback = proseResearched(brief, clean, results, at, 'web');
    if (fallback) return { ok: true, material: fallback, queries };
    return { ok: false, reason: failureOf(error), sources: sourcesOf(results), queries };
  }
}

function failureOf(error: unknown): ResearchFailure {
  if (error instanceof ApiUnavailableError) return 'offline';
  if (error instanceof ApiError && error.status === 429) return 'rate_limited';
  return 'failed';
}

export interface CertificateScan { ok: boolean; answer?: string; sources: ResearchSource[]; reason?: ResearchFailure }

/**
 * «شهادة IFRA للمواد دي»: one gate search for the formula's materials (Category 4). It brings real supplier and IFRA
 * pages to the designer — the certificate itself is still the supplier's, per lot.
 */
export async function certificateScan(names: readonly string[], lang: SupportedLanguage, signal?: AbortSignal): Promise<CertificateScan> {
  const q = certificateQuery(names, lang);
  if (!q) return { ok: false, sources: [], reason: 'empty' };
  if (!serverReachable()) return { ok: false, sources: [], reason: 'offline' };
  try {
    const found = await search(q, lang, signal);
    const sources = cleanSources(found.results);
    if (!found.answer && !sources.length) return { ok: false, sources, reason: 'empty' };
    return { ok: true, ...(found.answer ? { answer: found.answer.slice(0, 1200) } : {}), sources };
  } catch (error) {
    return { ok: false, sources: [], reason: failureOf(error) };
  }
}
