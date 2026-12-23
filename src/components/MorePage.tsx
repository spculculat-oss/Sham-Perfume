import React from 'react';
import type { SupportedLanguage } from '../types/i18n';
import { pickArEn } from '../لغات/localize';
import { MORE_TOOLS } from '../data/homeTools';
import { ToolRows } from './ToolRows';

/** «المزيد»: the sections that are not what a first visitor came for, then the older showcase (children), kept whole. */
export const MorePage: React.FC<{ currentLang: SupportedLanguage; onNavigate: (tab: string) => void; children: React.ReactNode }> = ({ currentLang, onNavigate, children }) => {
  const t = (ar: string, en: string) => pickArEn(currentLang, ar, en);
  return (
    <div data-testid="more-page" className="space-y-14">
      <header>
        <h1 className="text-3xl font-extrabold leading-snug text-[#f4ece2] sm:text-4xl">{t('المزيد في شام', 'More in Sham')}</h1>
        <p className="mt-3 max-w-2xl text-base leading-loose text-[#d6c9b8]">{t('أقسام مفيدة خارج التركيب والحساب.', 'Useful sections beyond formulation.')}</p>
        <div className="mt-5 max-w-3xl"><ToolRows tools={MORE_TOOLS} currentLang={currentLang} onNavigate={onNavigate} /></div>
      </header>
      <section aria-labelledby="more-showcase">
        <h2 id="more-showcase" className="mb-5 border-b-2 border-[#ff5a1f] pb-2 text-xl font-extrabold text-amber-100">{t('جولة مصوّرة في الأقسام', 'An illustrated tour of the sections')}</h2>
        {children}
      </section>
    </div>
  );
};
