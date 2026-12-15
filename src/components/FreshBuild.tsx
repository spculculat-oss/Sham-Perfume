/**
 * «فيه نسخة جديدة من الموقع» — the page a visitor (or the merchant himself) left open keeps running the code it loaded,
 * so a fix that was published five minutes ago is invisible until he reloads. Nothing here is magic and nothing is
 * pushed: the page asks the site for its own index.html now and then, reads the build stamp the build wrote into it
 * (vite.config.ts → freshBuildPlugin), and — only when the two stamps differ — offers one press to reload.
 *
 * It never reloads by itself (that would throw away a half-written formula), and it says nothing while the stamps
 * match, so a visitor whose page is current sees nothing at all.
 */
import { useEffect, useState } from 'react';
import type { SupportedLanguage } from '../types/i18n';
import { getInitialLanguage } from '../لغات/i18n';

const META = 'sham-build';
const TEXT = {
  title: { ar: 'فيه نسخة أحدث من الموقع', en: 'A newer version of the site is ready' },
  note: {
    ar: 'الصفحة اللي مفتوحة عندك شغالة على نسخة قديمة. اضغط لتحديثها — شغلك في الدفتر محفوظ على جهازك.',
    en: 'The page you have open is running an older version. Press to refresh — your saved work stays on your device.',
  },
  action: { ar: 'حدّث الصفحة', en: 'Refresh the page' },
};

/** The stamp inside an index.html the site is serving now (empty when the page has none). */
export function buildFromHtml(html: string): string {
  for (const tag of String(html || '').match(/<meta\b[^>]*>/gi) || []) {
    if (!new RegExp(`name=["']${META}["']`, 'i').test(tag)) continue;
    const content = tag.match(/content=["']([^"']+)["']/i)?.[1];
    if (content) return content;
  }
  return '';
}

/** The stamp of the page actually running (empty on a page that was not built by this pipeline). */
export function ownBuild(): string {
  if (typeof document === 'undefined') return '';
  return document.querySelector(`meta[name="${META}"]`)?.getAttribute('content') || '';
}

export function FreshBuild({ lang = getInitialLanguage() }: { lang?: SupportedLanguage }) {
  const [stale, setStale] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const own = ownBuild();
    if (!own || typeof fetch !== 'function') return;
    let stopped = false;
    const look = async () => {
      try {
        const response = await fetch(`${import.meta.env?.BASE_URL || '/'}index.html?ts=${Date.now()}`, { cache: 'no-store' });
        if (!response.ok) return;
        const served = buildFromHtml(await response.text());
        if (!stopped && served && served !== own) setStale(true);
      } catch { /* a weak line is not a reason to nag: the next look tries again */ }
    };
    const first = window.setTimeout(() => { void look(); }, 20_000);
    const timer = window.setInterval(() => { void look(); }, 5 * 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') void look(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  if (!stale || hidden) return null;
  const say = (key: keyof typeof TEXT) => TEXT[key][String(lang).startsWith('ar') ? 'ar' : 'en'];
  return (
    <div dir="auto" data-testid="fresh-build"
      className="fixed inset-x-3 bottom-3 z-[70] mx-auto flex max-w-xl items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50/98 p-3 shadow-lg backdrop-blur">
      <div className="flex-1 space-y-0.5">
        <p className="text-sm font-black text-amber-900">{say('title')}</p>
        <p className="text-[11px] leading-relaxed text-amber-900/90">{say('note')}</p>
      </div>
      <button type="button" onClick={() => window.location.reload()}
        className="shrink-0 rounded-xl border border-amber-700 bg-amber-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer">
        {say('action')}
      </button>
      <button type="button" onClick={() => setHidden(true)} aria-label={say('title')}
        className="shrink-0 text-lg leading-none text-amber-800/70 cursor-pointer">×</button>
    </div>
  );
}
