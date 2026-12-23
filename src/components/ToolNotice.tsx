import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { pickArEn } from '../لغات/localize';

/** One line above every formulation tool; the full text is on the sources page. */
export const ToolNotice: React.FC<{ currentLang: SupportedLanguage; onOpenSources: () => void }> = ({ currentLang, onOpenSources }) => (
  <p data-testid="tool-notice" className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-300/35 bg-[#1b150d] px-4 py-3 text-[13px] leading-relaxed text-[#e2d6c6] print:hidden">
    <ShieldAlert className="mt-1 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
    <span>
      {pickArEn(currentLang,
        'النتائج للاسترشاد. راجع بيانات المورّد وصحيفة بيانات السلامة (SDS) وحدود الاستخدام قبل التصنيع أو الاستخدام.',
        'Results are guidance. Check the supplier’s data, the safety data sheet (SDS) and usage limits before making or using anything.')}{' '}
      <button type="button" onClick={onOpenSources} className="font-bold text-amber-200 underline underline-offset-4 hover:text-amber-100 cursor-pointer">
        {pickArEn(currentLang, 'المصادر وحدود الأدوات', 'Sources and limits')}
      </button>
    </span>
  </p>
);
