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
  certificateQuery, cleanSources, parseResearched, proseResearched, researchPrompt, researchQuery,
  type ResearchSource, type ResearchedMaterial,
} from './research';

export type ResearchFailure = 'offline' | 'failed' | 'empty' | 'rate_limited';
export interface ResearchOk { ok: true; material: ResearchedMaterial }
export interface ResearchNo { ok: false; reason: ResearchFailure; sources?: ResearchSource[] }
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
 * Looks a name up on the web through the gate and reads the answer back as material data.
 * Two bounded requests at most (one search, one answer); nothing is stored here — the panel decides.
 */
export async function researchOnWeb(name: string, lang: SupportedLanguage, signal?: AbortSignal): Promise<ResearchOutcome> {
  const clean = name.trim();
  if (!clean) return { ok: false, reason: 'empty' };
  if (!serverReachable()) return { ok: false, reason: 'offline' };
  let found: { answer?: string; results: WsSource[] };
  try {
    found = await search(researchQuery(clean, lang), lang, signal);
  } catch (error) {
    return { ok: false, reason: failureOf(error) };
  }
  const brief = foundText(found);
  if (!brief) return { ok: false, reason: 'empty' };
  const at = new Date().toISOString();
  try {
    const answer = await ask({
      messages: [{ role: 'user', text: researchPrompt(clean, lang) }],
      language: lang,
      search: false,
      context: [{ name: lang === 'ar' ? 'نتايج بحث بوابة الإنترنت' : 'Internet gateway search results', text: brief }],
    }, signal);
    const parsed = parseResearched(answer.reply, clean, found.results, at)
      || proseResearched(answer.reply, clean, found.results, at);
    if (parsed) return { ok: true, material: parsed };
    return { ok: false, reason: 'empty', sources: sourcesOf(found.results) };
  } catch (error) {
    // The search itself found real pages: show them as an unconfirmed finding instead of losing the work.
    const fallback = proseResearched(brief, clean, found.results, at);
    if (fallback) return { ok: true, material: fallback };
    return { ok: false, reason: failureOf(error), sources: sourcesOf(found.results) };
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
