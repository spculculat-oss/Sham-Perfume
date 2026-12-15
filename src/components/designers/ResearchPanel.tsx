/**
 * «مواد مش في بنك المعمل» — the panel under the designer's verdict.
 *
 * A name the bank does not know is never guessed at quietly: the panel shows it, offers what the site's own world
 * library already knows, and — on one press — asks «بوابة الإنترنت» through Shaheen's workspace (researchApi) for
 * the layer, the families, the IFRA Category 4 limit, the allergens and the sources. The designer then adds it to
 * the lab (registered in the bank, so the simulation really uses it) or breaks a finished perfume into the bank
 * materials that carry its scent. The same panel records the formula in the merchant's exact layout.
 *
 * Every word comes from the designers' dictionary (src/لغات/designersL10n.ts), so the page speaks one language.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, BookOpen, Check, Copy, ExternalLink, FlaskConical, Globe, Layers, Loader2, MessageCircle, Plus, Search, ShieldCheck,
} from 'lucide-react';
import type { SupportedLanguage } from '../../types/i18n';
import { fmt, loc } from '../../لغات/localize';
import type { DesignersKey } from '../../لغات/designersL10n';
import {
  IFRA_CERT_CHECKLIST, IFRA_STATUS_LABEL, RESEARCH_FOCUS_LABEL, RESEARCH_KIND_LABEL, latinGuess, localDecomposition,
  materialGaps, mergeResearched, parseResearched, proseResearched, recordReviewPrompt, researchSummary,
  type ResearchFocus, type ResearchSource, type ResearchedMaterial,
} from '../../utils/designers/research';
import { certificateScan, researchOnWeb, type CertificateScan, type ResearchFailure } from '../../utils/designers/researchApi';
import { perfumeMaterial } from '../../utils/designers/perfumeMaterials';

export interface ResearchTarget { name: string; lines: { index: number; pct: number }[] }
type Card =
  | { status: 'loading' }
  | { status: 'done'; material: ResearchedMaterial }
  | { status: 'error'; reason: ResearchFailure; sources?: ResearchSource[]; queries?: string[] };

interface Props {
  lang: SupportedLanguage;
  dt: (k: DesignersKey) => string;
  num: (n: number, d?: number) => string;
  accent: 'amber' | 'rose';
  /** Names in the formula the bank does not know (grouped). */
  missing: ResearchTarget[];
  /** The full record text built by the studio (src/utils/designers/research.ts → formulaRecord). */
  record?: string;
  /** What has already been researched and accepted in this formula. */
  researched?: ResearchedMaterial[];
  /** The formula's material names: the IFRA block can ask the web for their certificates (one search). */
  certificateNames?: string[];
  /** Accepting into the lab: only where the studio can really register the material (perfume). */
  onAccept?: (m: ResearchedMaterial) => void;
  /**
   * The message that hands one material to Shaheen in the chat (src/utils/designers/research.ts → researchHandoff):
   * the formula, its share, what was searched, and the JSON he must end with — so the reply can come back here.
   */
  handoff?: (name: string, extra?: { queries?: string[]; material?: ResearchedMaterial; focus?: ResearchFocus }) => string;
  onDecompose?: (m: ResearchedMaterial, name: string) => void;
  onRecord?: (text: string) => void;
  onAsk: (text: string) => void;
  onOpenWorkspace?: () => void;
}

/** A finding with nothing usable in it: no families, no limit, no arena to map it onto. It is never accepted as is. */
const nothingIn = (m: ResearchedMaterial) => m.kind === 'unknown' && !m.tags.length && !m.ifra && !m.matches.length;

export function ResearchPanel(p: Props) {
  const { lang, dt, num } = p;
  const researched = p.researched || [];
  const [cards, setCards] = useState<Record<string, Card>>({});
  const [cert, setCert] = useState<CertificateScan | 'loading' | undefined>(undefined);
  const [manual, setManual] = useState('');
  const [pasteFor, setPasteFor] = useState('');
  const [paste, setPaste] = useState('');
  const [pasteBad, setPasteBad] = useState(false);
  /** Names handed to the chat this visit: the card then points at the paste box instead of leaving him guessing. */
  const [handed, setHanded] = useState<Record<string, true>>({});
  /** The material waiting for Shaheen's answer: his finished reply fills that card by itself. */
  const pending = useRef('');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [openRecord, setOpenRecord] = useState(false);
  const token = p.missing.map((m) => m.name).join('|');
  const local = useMemo(() => {
    const map = new Map<string, ResearchedMaterial>();
    for (const m of p.missing) { const found = localDecomposition(m.name); if (found) map.set(m.name, found); }
    return map;
  }, [token]);

  const tone = p.accent === 'amber'
    ? { solid: 'bg-amber-700 border-amber-700', soft: 'bg-amber-50 border-amber-200', text: 'text-amber-900', chip: 'bg-amber-100 text-amber-900 border-amber-200' }
    : { solid: 'bg-rose-700 border-rose-700', soft: 'bg-rose-50 border-rose-200', text: 'text-rose-900', chip: 'bg-rose-100 text-rose-900 border-rose-200' };

  /** `key` is the card the answer belongs to: an Arabic name looked up again in Latin stays on the same card. */
  const look = (name: string, key: string = name) => {
    const clean = name.trim();
    if (!clean) return;
    setCards((c) => ({ ...c, [key]: { status: 'loading' } }));
    void researchOnWeb(clean, lang).then((out) => {
      setCards((c) => ({
        ...c,
        [key]: out.ok
          ? { status: 'done', material: out.material }
          : { status: 'error', reason: out.reason, ...(out.sources ? { sources: out.sources } : {}), queries: out.queries },
      }));
    });
  };

  /** «خلّي شاهين يفهمها»: the handoff message when the studio can write one, the short one otherwise. */
  const askMaterial = (name: string, focus?: ResearchFocus) => {
    pending.current = name;
    setHanded((h) => ({ ...h, [name]: true }));
    const card = cards[name];
    const extra = { queries: card?.status === 'error' ? card.queries : undefined, material: card?.status === 'done' ? card.material : undefined, ...(focus ? { focus } : {}) };
    p.onAsk(p.handoff ? p.handoff(name, extra) : fmt(dt('askResearch'), { name }));
  };

  /** «الصق رد شاهين»: the same strict reader as the gateway's answer, so the lab gets the same checks. */
  const applyPaste = () => {
    const target = (pasteFor || p.missing[0]?.name || '').trim();
    const text = paste.trim();
    if (!target || !text) return;
    const at = new Date().toISOString();
    const material = parseResearched(text, target, [], at, 'model') || proseResearched(text, target, [], at, 'model');
    if (!material) { setPasteBad(true); return; }
    setCards((c) => ({ ...c, [target]: { status: 'done', material } }));
    setPasteBad(false);
    setPaste('');
  };

  /**
   * «شاهين رد» (dispatched by the perfumery chat, PerfumerAIChatbot): the answer to a handoff is read with the same
   * strict reader as everything else, and fills the waiting card — no copying, no pasting. A reply with nothing
   * usable in it is left alone (the card keeps its buttons and the paste box stays open).
   */
  useEffect(() => {
    const onAnswer = (event: Event) => {
      const text = (event as CustomEvent<{ text?: unknown }>).detail?.text;
      const target = pending.current;
      if (typeof text !== 'string' || !text.trim() || !target) return;
      const material = parseResearched(text, target, [], new Date().toISOString(), 'model');
      if (!material || (!material.tags.length && !material.ifra && !material.matches.length)) return;
      pending.current = '';
      // «كمّل التحليل»: each answer adds to the analysis, it never wipes what an earlier answer already settled.
      setCards((c) => {
        const before = c[target];
        const merged = before?.status === 'done' ? mergeResearched(before.material, material) : material;
        return { ...c, [target]: { status: 'done', material: merged } };
      });
    };
    window.addEventListener('shaheen-answer', onAnswer);
    return () => window.removeEventListener('shaheen-answer', onAnswer);
  }, []);

  const copyRecord = () => {
    void navigator.clipboard?.writeText(p.record || '').then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }).catch(() => undefined);
  };
  const saveRecord = () => { p.onRecord?.(p.record || ''); setSaved(true); window.setTimeout(() => setSaved(false), 2200); };

  const manualCard = manual.trim() ? cards[manual.trim()] : undefined;
  const reasonText = (reason: ResearchFailure) => dt(reason === 'offline' ? 'researchOffline' : reason === 'rate_limited' ? 'researchRateLimited' : reason === 'empty' ? 'researchNoResult' : 'researchFailed');

  /**
   * «تحليل المادة»: what the analysis has settled and what is still open. Every open piece has its own short question
   * to Shaheen, so the discussion fills the analysis one item at a time and the material ends up standing as an IFRA
   * criterion — layer, families, a usable limit and the allergens with their fractions.
   */
  const analysisFor = (m: ResearchedMaterial, name?: string) => {
    const gaps = materialGaps(m);
    const items: ResearchFocus[] = ['families', 'ifra', 'allergens', 'matches'];
    return (
      <div className="rounded-lg border border-stone-200 bg-stone-50 p-2 space-y-1" data-testid="research-analysis">
        <p className="text-[10px] font-bold text-stone-500">
          {dt('researchAnalysis')} — {num(items.length - gaps.length, 0)}/{num(items.length, 0)}
        </p>
        <div className="flex flex-wrap gap-1">
          {items.map((key) => {
            const open = gaps.includes(key);
            return (
              <span key={key} data-testid={`research-gap-${key}`} className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${open ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                {open ? <AlertTriangle className="w-2.5 h-2.5" /> : <Check className="w-2.5 h-2.5" />} {loc(lang, RESEARCH_FOCUS_LABEL[key])}
              </span>
            );
          })}
        </div>
        {gaps.length > 0 && p.handoff && (
          <div className="flex flex-wrap gap-1">
            {gaps.map((key) => (
              <SmallButton key={key} onClick={() => askMaterial(name || m.name, key)} testId={`research-ask-${key}`}>
                <MessageCircle className="w-3 h-3" /> {dt('researchAskGap')}
              </SmallButton>
            ))}
          </div>
        )}
      </div>
    );
  };

  const result = (m: ResearchedMaterial, name?: string) => (
    <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-2" data-testid="research-result">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-black text-stone-900">{m.nameEn || m.name}{m.nameAr && m.nameAr !== m.name ? ` · ${m.nameAr}` : ''}</p>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${tone.chip}`}>{loc(lang, RESEARCH_KIND_LABEL[m.kind])}</span>
      </div>
      <p className="text-xs font-bold text-stone-700">{researchSummary(m, lang)}</p>
      {m.note && <p className="text-[11px] text-stone-600 leading-relaxed">{m.note}</p>}
      {m.allergens.length > 0 && (
        <p className="text-[11px] text-stone-600"><b>{dt('researchAllergens')}:</b> <span dir="ltr">{m.allergens.map((a) => `${a.inci}${a.fraction !== undefined ? ` ${num(a.fraction * 100, 1)}%` : ''}`).join(' · ')}</span></p>
      )}
      {m.matches.length > 0 && (
        <p className="text-[11px] text-stone-600"><b>{dt('researchMatches')}:</b> {m.matches.map((id) => { const b = perfumeMaterial(id); return b ? loc(lang, b.name) : id; }).join(lang === 'ar' ? '، ' : ', ')}</p>
      )}
      {m.sources.length > 0 && (
        <div className="space-y-0.5">
          <p className="text-[11px] font-bold text-stone-500">{dt('researchSources')}</p>
          {m.sources.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-start gap-1 text-[11px] text-sky-800 underline break-all">
              <ExternalLink className="w-3 h-3 mt-0.5 shrink-0" /> {s.title}
            </a>
          ))}
        </div>
      )}
      {m.via === 'web' && <p className="text-[10px] text-stone-500 flex items-start gap-1"><ShieldCheck className="w-3 h-3 shrink-0 mt-0.5" /> {dt('researchUnconfirmed')}</p>}
      {m.via === 'model' && <p className="text-[10px] text-stone-500 flex items-start gap-1"><ShieldCheck className="w-3 h-3 shrink-0 mt-0.5" /> {dt('researchExpertise')}</p>}
      {analysisFor(m, name)}
      {(p.onAccept || p.onDecompose) && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {/* A card with nothing in it is not added to the lab: that would be the blind guess this whole section ends. */}
          {p.onAccept && !nothingIn(m) && <SmallButton solid={tone.solid} onClick={() => p.onAccept!(m)} testId="research-accept"><Plus className="w-3.5 h-3.5" /> {dt('researchAccept')}</SmallButton>}
          {m.kind === 'unknown' && (
            <SmallButton onClick={() => askMaterial(name || m.name)} testId="research-ask-material"><MessageCircle className="w-3.5 h-3.5" /> {dt('researchAskKnow')}</SmallButton>
          )}
          {handed[name || m.name] && m.kind === 'unknown' && (
            <p className="w-full text-[11px] leading-relaxed text-stone-600">{dt('researchHanded')}</p>
          )}
          {m.kind === 'perfume' && m.matches.length > 1 && p.onDecompose && (
            <SmallButton onClick={() => p.onDecompose!(m, name || m.name)} testId="research-decompose"><Layers className="w-3.5 h-3.5" /> {dt('researchDecompose')}</SmallButton>
          )}
        </div>
      )}
    </div>
  );

  return (
    <section className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3 space-y-3" data-testid="designer-research">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={`text-sm font-black flex items-center gap-1.5 ${tone.text}`}><Globe className="w-4 h-4" /> {dt('researchTitle')}{p.missing.length ? ` (${num(p.missing.length, 0)})` : ''}</h3>
        {p.onOpenWorkspace && (
          <button type="button" onClick={p.onOpenWorkspace} className="text-[11px] font-bold text-stone-600 underline cursor-pointer">{dt('researchWorkspace')}</button>
        )}
      </div>
      <p className="text-[11px] text-stone-600 leading-relaxed">{dt('researchIntro')}</p>
      {p.onAccept && <p className="text-[11px] text-stone-600 leading-relaxed">{dt('researchAddNote')}</p>}

      {!p.missing.length && <p className="text-xs font-bold text-emerald-800" data-testid="research-empty">{dt('researchEmpty')}</p>}

      <ul className="space-y-3">
        {p.missing.map((target) => {
          const card = cards[target.name];
          const suggested = local.get(target.name);
          return (
            <li key={target.name} className="space-y-2" data-testid="research-target">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-black text-stone-900">{target.name} <span className="text-[11px] font-bold text-stone-500">· {target.lines.map((l) => `${num(l.pct)}%`).join(' · ')}</span></p>
                <button type="button" onClick={() => look(target.name)} disabled={card?.status === 'loading'} data-testid="research-lookup"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border text-white cursor-pointer disabled:opacity-60 ${tone.solid}`}>
                  {card?.status === 'loading' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  {card?.status === 'loading' ? dt('researchLooking') : dt('researchLookup')}
                </button>
              </div>

              {suggested && card?.status !== 'done' && (
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-stone-500">{dt('researchLocal')}</p>
                  {result(suggested, target.name)}
                </div>
              )}

              {card?.status === 'done' && result(card.material, target.name)}

              {card?.status === 'error' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 space-y-1.5">
                  <p className="text-xs font-bold text-amber-900 flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {reasonText(card.reason)}</p>
                  {card.queries?.length ? (
                    <p className="text-[10px] text-stone-600 break-words" dir="auto"><b>{dt('researchSearched')}:</b> {card.queries.join(' · ')}</p>
                  ) : null}
                  <div className="flex flex-wrap gap-1.5">
                    <SmallButton onClick={() => askMaterial(target.name)} testId="research-ask-shaheen"><MessageCircle className="w-3.5 h-3.5" /> {dt('askShaheen')}</SmallButton>
                    {latinGuess(target.name) && (
                      <SmallButton onClick={() => look(latinGuess(target.name), target.name)} testId="research-latin">
                        <Search className="w-3.5 h-3.5" /> {dt('researchTryLatin')} <span dir="ltr">{latinGuess(target.name)}</span>
                      </SmallButton>
                    )}
                    <SmallButton onClick={() => look(target.name)}><Search className="w-3.5 h-3.5" /> {dt('researchAgain')}</SmallButton>
                  </div>
                  {handed[target.name] && p.onAccept && <p className="text-[11px] leading-relaxed text-stone-700">{dt('researchHanded')}</p>}
                  {card.sources?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {card.sources.slice(0, 3).map((s) => (
                        <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 underline break-all"><ExternalLink className="w-3 h-3" /> {s.title}</a>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {researched.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="research-added">
          <span className="text-[11px] font-bold text-stone-500">{dt('researchAdded')}:</span>
          {researched.map((r) => <span key={r.id} className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${tone.chip}`}>{r.nameEn || r.name}</span>)}
        </div>
      )}

      {/* «دوّر على مادة مش في القائمة»: any name, registered into the lab without touching the formula's lines. */}
      <form className="flex flex-col sm:flex-row gap-2" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { look(manual); } }}>
        <input value={manual} onChange={(e) => setManual(e.target.value.slice(0, 80))} placeholder={dt('searchPh')} aria-label={dt('researchLookup')} data-testid="research-manual"
          className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm" />
        <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-white text-xs font-bold border cursor-pointer bg-stone-900 border-stone-900">
          <FlaskConical className="w-3.5 h-3.5" /> {dt('researchLookup')}
        </button>
      </form>
      {manualCard?.status === 'done' && result(manualCard.material, manualCard.material.name)}

      {/* «الصق رد شاهين»: he answers in the chat with the JSON the page asks for; it comes back through the same reader. */}
      {p.onAccept && p.missing.length > 0 && (
        <details className="rounded-xl border border-stone-200 bg-white p-3" data-testid="research-paste">
          <summary className="text-xs font-black text-stone-800 cursor-pointer">{dt('researchPasteTitle')}</summary>
          <p className="text-[11px] text-stone-600 mt-1.5 leading-relaxed">{dt('researchPasteNote')}</p>
          <div className="mt-1.5 space-y-1.5">
            {p.missing.length > 1 && (
              <select value={pasteFor || p.missing[0].name} onChange={(e) => setPasteFor(e.target.value)} aria-label={dt('researchPasteTitle')}
                className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs">
                {p.missing.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
              </select>
            )}
            <textarea value={paste} onChange={(e) => { setPaste(e.target.value.slice(0, 4000)); setPasteBad(false); }} rows={4} dir="auto"
              placeholder={dt('researchPastePh')} aria-label={dt('researchPasteTitle')} data-testid="research-paste-text"
              className="w-full rounded-lg border border-stone-200 bg-stone-50 p-2 text-[11px] leading-relaxed" />
            <SmallButton solid={tone.solid} onClick={applyPaste} testId="research-paste-apply"><Check className="w-3.5 h-3.5" /> {dt('researchPasteApply')}</SmallButton>
            {pasteBad && <p className="text-[11px] font-bold text-amber-900">{dt('researchPasteBad')}</p>}
          </div>
        </details>
      )}

      <details className="rounded-xl border border-stone-200 bg-white p-3">
        <summary className="text-xs font-black text-stone-800 cursor-pointer flex items-center gap-1.5"><ShieldCheck className="w-4 h-4" /> {dt('researchIfraTitle')}</summary>
        <p className="text-[11px] text-stone-600 mt-1.5">{dt('researchIfraIntro')}</p>
        {p.certificateNames && p.certificateNames.length > 0 && (
          <div className="space-y-1.5 mt-1.5">
            <SmallButton onClick={() => {
              setCert('loading');
              void certificateScan(p.certificateNames || [], lang).then(setCert);
            }} testId="certificate-scan">
              <Globe className="w-3.5 h-3.5" /> {dt(cert === 'loading' ? 'researchCertScanning' : 'researchCertScan')}
            </SmallButton>
            {cert && cert !== 'loading' && (
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-2 space-y-1" data-testid="certificate-result">
                {cert.ok ? (
                  <>
                    <p className="text-[11px] font-bold text-stone-600">{dt('researchCertFound')}</p>
                    {cert.answer && <p className="text-[11px] text-stone-700 leading-relaxed">{cert.answer}</p>}
                    {cert.sources.map((s) => (
                      <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-start gap-1 text-[11px] text-sky-800 underline break-all">
                        <ExternalLink className="w-3 h-3 mt-0.5 shrink-0" /> {s.title}
                      </a>
                    ))}
                  </>
                ) : <p className="text-[11px] font-bold text-amber-900">{reasonText(cert.reason || 'empty')}</p>}
              </div>
            )}
          </div>
        )}
        <ol className="list-decimal ps-5 mt-1.5 space-y-1 text-[11px] text-stone-700">{IFRA_CERT_CHECKLIST.map((c, i) => <li key={i}>{loc(lang, c)}</li>)}</ol>
        <p className="text-[10px] text-stone-500 mt-2">{dt('researchUnconfirmed')}</p>
      </details>

      {p.record !== undefined && (
        <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-2" data-testid="formula-record">
        <p className="text-xs font-black text-stone-800 flex items-center gap-1.5"><BookOpen className="w-4 h-4" /> {dt('recordTitle')}</p>
        <p className="text-[11px] text-stone-600 leading-relaxed">{dt('recordIntro')}</p>
        <div className="flex flex-wrap gap-1.5">
          <SmallButton solid={tone.solid} onClick={copyRecord} testId="record-copy"><Copy className="w-3.5 h-3.5" /> {dt(copied ? 'recordCopied' : 'recordCopy')}</SmallButton>
          <SmallButton onClick={saveRecord} testId="record-save">{saved ? <Check className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />} {dt(saved ? 'recordSaved' : 'recordSave')}</SmallButton>
          <SmallButton onClick={() => p.onAsk(recordReviewPrompt(p.record || '', lang))} testId="record-ask"><MessageCircle className="w-3.5 h-3.5" /> {dt('recordAsk')}</SmallButton>
          <SmallButton onClick={() => setOpenRecord(!openRecord)}>{dt(openRecord ? 'recordHide' : 'recordShow')}</SmallButton>
        </div>
        {openRecord && <pre dir="auto" className="max-h-72 overflow-auto rounded-lg bg-stone-50 border border-stone-200 p-2 text-[11px] leading-relaxed whitespace-pre-wrap text-stone-800">{p.record}</pre>}
      </div>
      )}
    </section>
  );
}

function SmallButton({ children, onClick, solid, testId }: { children: React.ReactNode; onClick: () => void; solid?: string; testId?: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId}
      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${solid ? `${solid} text-white` : 'bg-white border-stone-300 text-stone-700'}`}>
      {children}
    </button>
  );
}
