import React from 'react';
import { ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import type { ToolLine } from '../data/homeTools';
import { pickArEn } from '../لغات/localize';
import { isRTL } from '../لغات/localizedContent';

/** A tool as one row: its name, and one line on who it is for and what it does. A real link, so it opens in a new tab too. */
export const ToolRows: React.FC<{ tools: ToolLine[]; currentLang: SupportedLanguage; onNavigate: (tab: string) => void }> = ({ tools, currentLang, onNavigate }) => {
  const Arrow = isRTL(currentLang) ? ArrowUpLeft : ArrowUpRight;
  return (
    <ul className="divide-y divide-[#2a211b]">
      {tools.map((tool) => (
        <li key={tool.tab}>
          <a
            href={`#${tool.tab}`}
            data-tool={tool.tab}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onNavigate(tool.tab);
            }}
            className="group -mx-2 flex min-h-12 items-start justify-between gap-3 rounded-lg px-2 py-3.5 transition hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-bold text-[#f4ece2] group-hover:text-amber-200">{pickArEn(currentLang, tool.name.ar, tool.name.en)}</span>
              <span className="mt-1 block text-sm leading-relaxed text-[#bcae9c]">{pickArEn(currentLang, tool.line.ar, tool.line.en)}</span>
            </span>
            <Arrow className="mt-1 h-4 w-4 shrink-0 text-[#8f8072] group-hover:text-amber-300" aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
};
