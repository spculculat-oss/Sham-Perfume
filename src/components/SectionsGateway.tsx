import React from 'react';
import { ArrowLeft, ArrowRight, Code2, LibraryBig } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../types/i18n';
import { cosmeticsText, type CosmeticsUiKey } from '../لغات/cosmeticsL10n';
import { pickArEn } from '../لغات/localize';
import { wsText } from '../workspace/strings';
import { ISLAMIC_LIBRARY_HASH, ISLAMIC_LIBRARY_TITLE } from '../library/islamic/entry';

interface Props {
  currentLang: SupportedLanguage;
  onNavigate: (tab: string) => void;
}

/**
 * The top-level home gateway only chooses a destination. Detailed tool discovery lives in the relevant hub below,
 * so the visitor does not see the same shortcuts in two consecutive navigation blocks.
 */
export function SectionsGateway({ currentLang, onNavigate }: Props) {
  const ct = (k: CosmeticsUiKey) => cosmeticsText(currentLang, k);
  const Arrow = SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.dir === 'rtl' ? ArrowLeft : ArrowRight;
  const card = (
    tab: string, title: string, text: string, tone: 'amber' | 'rose', emoji: string, id: string,
  ) => (
    <article data-testid={`gateway-${id}`} className={`relative overflow-hidden rounded-3xl border p-6 sm:p-7 shadow-xs flex flex-col gap-4 ${
      tone === 'amber' ? 'border-amber-200 bg-gradient-to-br from-amber-50 via-white to-stone-50' : 'border-rose-200 bg-gradient-to-br from-rose-50 via-white to-pink-50'}`}>
      <div className="flex items-center gap-3">
        <span className="text-4xl" aria-hidden>{emoji}</span>
        <h2 className="text-xl sm:text-2xl font-black text-stone-900">{title}</h2>
      </div>
      <p className="text-sm text-stone-600 leading-relaxed">{text}</p>
      <button type="button" onClick={() => onNavigate(tab)}
        className={`mt-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-white text-sm font-black cursor-pointer shadow-xs ${
          tone === 'amber' ? 'bg-amber-800 hover:bg-amber-900' : 'bg-rose-700 hover:bg-rose-800'}`}>
        {ct('enter')} <Arrow className="w-4 h-4" />
      </button>
    </article>
  );
  return (
    <section className="mb-8 space-y-5" data-testid="sections-gateway">
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-black text-stone-900">{ct('homeTitle')}</h1>
        <p className="text-sm text-stone-600 max-w-2xl mx-auto">{ct('homeSubtitle')}</p>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {card('perfumes', ct('navPerfumes'), ct('perfumeCardText'), 'amber', '🌹', 'perfumes')}
        {card('cosmetics', ct('sectionCosmetics'), ct('cosmeticCardText'), 'rose', '🧴', 'cosmetics')}
      </div>
      <button type="button" onClick={() => onNavigate('developer_level')} data-testid="gateway-developer-level"
        className="group flex w-full items-center gap-3 rounded-3xl border border-indigo-800 bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 p-5 text-start text-white shadow-xs transition hover:border-cyan-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-700">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-cyan-200/30 bg-white/5 text-cyan-200"><Code2 className="h-6 w-6" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-black">{pickArEn(currentLang, 'المستوى الجديد: المطور الذكي', 'Next level: the smart developer')}</span>
          <span className="block text-xs leading-5 text-indigo-100/85 sm:text-sm">{pickArEn(currentLang, '٤٠ مستودع GitHub في مسارات تعلّم وبناء وأدوات ذكاء اصطناعي — مع روابط للمصادر الأصلية.', '40 GitHub repositories arranged into learning, building, and AI-tool paths—with links to the original sources.')}</span>
        </span>
        <span className="hidden rounded-full border border-cyan-200/30 bg-cyan-100/10 px-3 py-1 text-xs font-black text-cyan-100 sm:inline-flex">40</span>
        <Arrow className="h-5 w-5 shrink-0 text-cyan-200 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
      <a href={ISLAMIC_LIBRARY_HASH} data-testid="gateway-islamic-library"
        onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
          event.preventDefault();
          onNavigate(ISLAMIC_LIBRARY_HASH.slice(1));
        }}
        className="w-full flex items-center gap-3 sm:gap-4 rounded-3xl border border-emerald-900 bg-gradient-to-br from-emerald-950 via-teal-950 to-emerald-900 p-5 text-start text-amber-50 shadow-xs hover:border-amber-500 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">
        <span className="grid place-items-center w-12 h-12 shrink-0 rounded-xl border border-amber-300/45 bg-amber-100/10 text-amber-200"><LibraryBig className="w-6 h-6" aria-hidden="true" /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-lg sm:text-xl font-black">{pickArEn(currentLang, ISLAMIC_LIBRARY_TITLE.ar, ISLAMIC_LIBRARY_TITLE.en)}</span>
          <span className="block text-xs sm:text-sm text-amber-50/85 leading-relaxed">{pickArEn(currentLang, 'افتح المصحف، أو اختر كتابًا من أرفف التفسير والحديث والفقه والسيرة.', 'Open the Quran or choose a book from the tafsir, hadith, fiqh and seerah shelves.')}</span>
        </span>
        <Arrow className="w-5 h-5 shrink-0 text-amber-200" aria-hidden="true" />
      </a>
      {/* «مساحة شاهين»: the general assistant — open to any subject, not only perfume and cosmetics. */}
      <button type="button" onClick={() => onNavigate('workspace')} data-testid="gateway-workspace"
        className="w-full flex items-center gap-4 rounded-3xl border border-violet-200 bg-gradient-to-br from-stone-900 via-stone-800 to-violet-900 p-5 text-start text-white shadow-xs hover:shadow-md cursor-pointer">
        <span className="text-4xl" aria-hidden>🦅</span>
        <span className="flex-1 min-w-0">
          <span className="block text-lg sm:text-xl font-black">{wsText(currentLang, 'title')}</span>
          <span className="block text-xs sm:text-sm text-violet-100/90 leading-relaxed">{wsText(currentLang, 'subtitle')}</span>
        </span>
        <Arrow className="w-5 h-5 shrink-0" />
      </button>
    </section>
  );
}
