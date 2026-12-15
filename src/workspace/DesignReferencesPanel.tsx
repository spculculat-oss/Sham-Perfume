import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, Palette, Search, Send } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { safeFileName } from './officeWriters';
import { wsText } from './strings';
import type { WsContextFile } from './workspaceApi';
import { AWESOME_DESIGN_MD, AWESOME_DESIGN_MD_SOURCE, designReferenceMarkdown } from '../studio/designReference';
import { dsText } from '../studio/designStrings';

type DesignEntry = (typeof AWESOME_DESIGN_MD)[number];

function downloadMarkdown(reference: DesignEntry) {
  const blob = new Blob([designReferenceMarkdown(reference)], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeFileName(`DESIGN-${reference.name}`, 'md');
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Browse the upstream design catalog, download an attributed DESIGN.md starter, or attach it to Shaheen chat. */
export function DesignReferencesPanel({ lang, onUseInChat }: { lang: SupportedLanguage; onUseInChat: (file: WsContextFile) => void }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [selectedUrl, setSelectedUrl] = useState<string>(AWESOME_DESIGN_MD[0]?.url || '');
  const categories = useMemo(() => [...new Set(AWESOME_DESIGN_MD.map((entry) => entry.category))], []);
  const visible = useMemo(() => AWESOME_DESIGN_MD.filter((entry) =>
    (!category || entry.category === category)
    && (!query.trim() || `${entry.name} ${entry.category} ${entry.description}`.toLowerCase().includes(query.trim().toLowerCase())),
  ), [category, query]);
  const selected = AWESOME_DESIGN_MD.find((entry) => entry.url === selectedUrl);
  const useReference = () => {
    if (!selected) return;
    onUseInChat({ name: `DESIGN-${selected.name}.md`, text: designReferenceMarkdown(selected) });
  };
  const input = 'w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-[13px] focus:border-violet-500 focus:outline-none';
  const button = 'inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-[12px] font-bold text-stone-700 hover:border-violet-400 cursor-pointer';

  return (
    <section className="space-y-4" data-testid="ws-design-references">
      <header className="rounded-2xl bg-gradient-to-br from-violet-950 to-stone-900 p-5 text-white">
        <div className="flex items-start gap-3">
          <Palette className="mt-1 h-6 w-6 shrink-0 text-violet-300" />
          <div>
            <h2 className="text-lg font-black">{dsText(lang, 'site_ref_title')}</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-violet-100">{dsText(lang, 'site_ref_help')}</p>
            <a href={AWESOME_DESIGN_MD_SOURCE} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-white underline decoration-violet-300 underline-offset-2">
              VoltAgent/awesome-design-md <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </header>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(220px,0.7fr)]">
        <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
          <label className="block space-y-1 text-[11px] font-bold text-stone-600">
            <span>{dsText(lang, 'site_ref_search')}</span>
            <span className="flex items-center gap-2 rounded-xl border border-stone-200 px-3">
              <Search className="h-4 w-4 shrink-0 text-stone-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 py-2 text-[13px] font-normal outline-none" maxLength={100} />
            </span>
          </label>
          <label className="block space-y-1 text-[11px] font-bold text-stone-600">
            <span>{dsText(lang, 'site_ref_category')}</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)} className={input}>
              <option value="">{dsText(lang, 'site_ref_category')}</option>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-[11px] font-bold text-stone-600">
            <span>{dsText(lang, 'site_ref_title')} · {visible.length}</span>
            <select value={selectedUrl} onChange={(event) => setSelectedUrl(event.target.value)} className={input} size={Math.min(8, Math.max(4, visible.length))}>
              {visible.map((entry) => <option key={entry.url} value={entry.url}>{entry.category} · {entry.name}</option>)}
              {!visible.length && <option value="">{dsText(lang, 'site_ref_choose')}</option>}
            </select>
          </label>
        </div>

        {selected ? <article className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-violet-700">{selected.category}</p>
            <h3 className="mt-1 text-lg font-black text-stone-900">{selected.name}</h3>
          </div>
          <p className="text-[13px] leading-relaxed text-stone-700">{selected.description}</p>
          <p className="text-[10px] leading-relaxed text-stone-500">{dsText(lang, 'site_ref_credit')}</p>
          <div className="mt-auto flex flex-wrap gap-2">
            <a href={selected.url} target="_blank" rel="noopener noreferrer" className={button}><ExternalLink className="h-4 w-4" />{dsText(lang, 'site_ref_open')}</a>
            <button type="button" onClick={() => downloadMarkdown(selected)} className={button}><Download className="h-4 w-4" />{dsText(lang, 'site_ref_download')}</button>
            <button type="button" onClick={useReference} className="inline-flex items-center gap-1.5 rounded-xl bg-violet-800 px-3 py-2 text-[12px] font-bold text-white hover:bg-violet-900 cursor-pointer"><Send className="h-4 w-4" />{wsText(lang, 'use_in_chat')}</button>
          </div>
        </article> : <div className="grid min-h-44 place-items-center rounded-2xl border border-dashed border-stone-300 p-4 text-center text-sm text-stone-500">{wsText(lang, 'no_results')}</div>}
      </div>
      <p className="text-[11px] leading-relaxed text-stone-500">{dsText(lang, 'site_ref_credit')}</p>
    </section>
  );
}
