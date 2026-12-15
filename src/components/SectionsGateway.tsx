import React, { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, Code2, LibraryBig, Radio } from 'lucide-react';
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
 * Styled as 7lol-inspired dark obsidian stage windows with live luxury amber-gold signal viewports.
 */
export function SectionsGateway({ currentLang, onNavigate }: Props) {
  const ct = (k: CosmeticsUiKey) => cosmeticsText(currentLang, k);
  const Arrow = SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.dir === 'rtl' ? ArrowLeft : ArrowRight;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const width = 960;
    const height = 420;
    canvas.width = width;
    canvas.height = height;

    const nodes = Array.from({ length: 22 }, (_, i) => ({
      x: ((i * 137) % (width - 80)) + 40,
      y: ((i * 89) % (height - 60)) + 30,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.22 + (i % 5) * 0.06)),
      vy: ((i % 3 === 0 ? 1 : -1) * (0.18 + (i % 4) * 0.05)),
      ember: i % 3 === 0,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 18 || a.x > width - 18) a.vx *= -1;
        if (a.y < 18 || a.y > height - 18) a.vy *= -1;

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 145) {
            const alpha = (1 - dist / 145) * 0.22;
            ctx.strokeStyle = a.ember ? `rgba(255, 90, 31, ${alpha})` : `rgba(245, 158, 11, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      for (const n of nodes) {
        ctx.fillStyle = n.ember ? 'rgba(255, 90, 31, 0.72)' : 'rgba(251, 191, 36, 0.62)';
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.ember ? 2.4 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const card = (
    tab: string, title: string, text: string, tone: 'amber' | 'rose', emoji: string, id: string,
  ) => {
    const idx = tone === 'amber' ? '01' : '02';
    const sysTag = tone === 'amber' ? 'PERFUME · ATELIER OS' : 'COSMETICS · LAB OS';
    const problemLine =
      tone === 'amber'
        ? pickArEn(currentLang, 'حسابات أوزان وكحول وIFRA متفرقة بين دفاتر وإكسل.', 'Scattered oil weights, alcohol ratios & IFRA notes in sheets.')
        : pickArEn(currentLang, 'تركيبات كريمات وسيرومات تحتاج HLB وpH بميزان واحد.', 'Creams & serums need exact HLB, pH & batch stability in one lab.');
    const solutionLine =
      tone === 'amber'
        ? pickArEn(currentLang, '١٢ نافذة معمل حية بميزان 0.01g وذكاء تركيبات فوري.', '12 live lab windows with 0.01g scale & instant formula audit.')
        : pickArEn(currentLang, 'استوديو مستحضرات متكامل من الخامة حتى بطاقة التشغيل.', 'End-to-end cosmetics formulator from phase balance to spec sheet.');
    return (
      <article
        data-testid={`gateway-${id}`}
        onClick={() => onNavigate(tab)}
        className="sham-stage-card group relative overflow-hidden rounded-[22px] p-4 sm:p-5 flex flex-col gap-4 cursor-pointer"
      >
        {/* Live Mini Stage Viewport */}
        <div className="sham-stage-vis relative h-[112px] rounded-[14px] p-3 flex flex-col justify-between overflow-hidden">
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-65" viewBox="0 0 360 112" aria-hidden="true">
            <path
              d="M24 84 C 110 84, 130 34, 210 46 S 295 76, 338 28"
              fill="none"
              stroke={tone === 'amber' ? '#f59e0b' : '#fb7185'}
              strokeWidth="1.3"
              className="sham-wire-dash"
            />
            <circle cx="96" cy="66" r="3" fill={tone === 'amber' ? '#fbbf24' : '#fda4af'} className="sham-signal-dot" />
            <circle cx="210" cy="46" r="3.5" fill={tone === 'amber' ? '#ff6a2b' : '#f43f5e'} className="sham-signal-dot" />
            <circle cx="338" cy="28" r="3" fill={tone === 'amber' ? '#f59e0b' : '#fb7185'} />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-2 text-[11px]">
            <span dir="ltr" className="font-mono font-bold text-amber-400">
              {idx} — {sysTag}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#3a2e25] bg-[#15100c]/90 px-2.5 py-0.5 text-[10px] font-mono text-[#d9cfc3]">
              <Radio className="w-2.5 h-2.5 text-emerald-400" />
              <span>LIVE</span>
            </span>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid place-items-center w-11 h-11 rounded-xl border border-amber-500/35 bg-[#17110c] text-2xl shadow-md shrink-0" aria-hidden>
                {emoji}
              </span>
              <h2 className="text-lg sm:text-xl font-black text-[#f4ece2] group-hover:text-amber-300 transition-colors truncate">
                {title}
              </h2>
            </div>
            <div dir="ltr" className="hidden sm:flex items-end gap-1 h-7 px-1 border-b border-[#3a2e25] shrink-0">
              <span className="w-1.5 h-4 rounded-t bg-amber-500/80 sham-spec-bar-1" />
              <span className="w-1.5 h-6 rounded-t bg-amber-400 sham-spec-bar-2" />
              <span className="w-1.5 h-3.5 rounded-t bg-orange-500/80 sham-spec-bar-3" />
              <span className="w-1.5 h-5 rounded-t bg-amber-300 sham-spec-bar-4" />
            </div>
          </div>
        </div>

        <p className="text-sm text-[#b7aa99] leading-relaxed px-1">{text}</p>

        {/* 7lol.online .panel Problem / Solution structured ledger */}
        <dl className="grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-2 rounded-xl border border-[#261d17] bg-[#0f0b08]/85 p-3 text-xs">
          <dt className="font-mono text-[11px] font-bold text-[#7c6f62]">
            {pickArEn(currentLang, 'المشكلة', 'Problem')}
          </dt>
          <dd className="text-[#a39787] leading-relaxed">{problemLine}</dd>
          <dt className="font-mono text-[11px] font-bold text-[#ff5a1f]">
            {pickArEn(currentLang, 'الحل', 'Solution')}
          </dt>
          <dd className="font-semibold text-[#f4ece2] leading-relaxed">{solutionLine}</dd>
        </dl>

        <div className="mt-auto pt-2 border-t border-[#261d17] flex items-center justify-between gap-3 px-1">
          <span dir="ltr" className="font-mono text-[11px] text-[#7c6f62]">
            {idx} / 04 · #{id.toUpperCase()}
          </span>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onNavigate(tab); }}
            className="sham-bone-pill inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-black cursor-pointer shadow-sm"
          >
            <span>{ct('enter')}</span>
            <Arrow className="w-4 h-4" />
          </button>
        </div>
      </article>
    );
  };

  return (
    <section id="sham-act-work" className="sham-stage-shell relative overflow-hidden rounded-[28px] p-5 sm:p-7 space-y-6 shadow-2xl" data-testid="sections-gateway">
      {/* 7lol.online Act 2 Live Interactive Node-Link Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="sham-7lol-work-canvas"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
      />
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
        viewBox="0 0 1100 420"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line x1="120" y1="68" x2="310" y2="124" stroke="#ff5a1f" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="310" y1="124" x2="540" y2="76" stroke="#f59e0b" strokeOpacity="0.32" strokeWidth="1" />
        <line x1="540" y1="76" x2="820" y2="138" stroke="#ff5a1f" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="820" y1="138" x2="990" y2="64" stroke="#f59e0b" strokeOpacity="0.3" strokeWidth="1" />
        <circle cx="120" cy="68" r="3.5" fill="#ff5a1f" className="sham-signal-dot" />
        <circle cx="310" cy="124" r="3" fill="#fbbf24" />
        <circle cx="540" cy="76" r="4" fill="#ff5a1f" className="sham-signal-dot" />
        <circle cx="820" cy="138" r="3" fill="#fbbf24" />
        <circle cx="990" cy="64" r="3.5" fill="#ff5a1f" className="sham-signal-dot" />
      </svg>

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#2a211b] pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#ff5a1f]">
            <span className="h-2 w-2 rounded-full bg-[#ff5a1f] sham-signal-dot" />
            <span>02 — {pickArEn(currentLang, 'الأبواب الكبرى وخريطة المحرك', 'CORE GATEWAYS & LIVE CODE MAP')}</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-[#f4ece2]">{ct('homeTitle')}</h2>
          <p className="text-xs sm:text-sm text-[#a39787] max-w-2xl">{ct('homeSubtitle')}</p>
        </div>

        {/* 7lol.online .codemap tabular readout */}
        <div className="rounded-2xl border border-[#2a211b] bg-[#120e0b]/95 px-4 py-3 flex items-center gap-5">
          <div>
            <b dir="ltr" className="block font-mono text-xl font-semibold tabular-nums text-[#f4ece2] leading-none">04</b>
            <span className="mt-1 block text-[11px] text-[#a39787]">{pickArEn(currentLang, 'قطاعات رئيسية', 'Core Sectors')}</span>
          </div>
          <span className="h-8 w-px bg-[#2a211b]" />
          <div>
            <b dir="ltr" className="block font-mono text-xl font-semibold tabular-nums text-[#ff5a1f] leading-none">36+</b>
            <span className="mt-1 block text-[11px] text-[#a39787]">{pickArEn(currentLang, 'مسار تشغيل حي', 'Live Flows')}</span>
          </div>
          <span className="h-8 w-px bg-[#2a211b]" />
          <div>
            <b dir="ltr" className="block font-mono text-xl font-semibold tabular-nums text-amber-400 leading-none">100</b>
            <span className="mt-1 block text-[11px] text-[#a39787]">{pickArEn(currentLang, 'لغة مدعومة', 'Languages')}</span>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {card('perfumes', ct('navPerfumes'), ct('perfumeCardText'), 'amber', '🌹', 'perfumes')}
        {card('cosmetics', ct('sectionCosmetics'), ct('cosmeticCardText'), 'rose', '🧴', 'cosmetics')}
      </div>

      <button
        type="button"
        onClick={() => onNavigate('developer_level')}
        data-testid="gateway-developer-level"
        className="sham-stage-card group flex w-full items-center gap-3.5 sm:gap-4 rounded-[20px] p-4 sm:p-5 text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-500"
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-amber-400/40 bg-[#17110c] text-amber-300 shadow-md">
          <Code2 className="h-6 w-6" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span dir="ltr" className="block font-mono text-[10px] text-[#ff5a1f] mb-0.5">03 — DEVELOPER RESOURCE HUB · 40 REPOS</span>
          <span className="block text-base sm:text-lg font-black text-[#f4ece2] group-hover:text-amber-300 transition-colors">
            {pickArEn(currentLang, 'المستوى الجديد: المطور الذكي', 'Next level: the smart developer')}
          </span>
          <span className="block text-xs leading-relaxed text-[#a39787] mt-0.5">
            {pickArEn(currentLang, '٤٠ مستودع GitHub في مسارات تعلّم وبناء وأدوات ذكاء اصطناعي — مع روابط للمصادر الأصلية.', '40 GitHub repositories arranged into learning, building, and AI-tool paths—with links to the original sources.')}
          </span>
        </span>
        <span dir="ltr" className="hidden rounded-full border border-[#3a2e25] bg-[#14100c] px-3 py-1 font-mono text-xs font-black text-amber-300 sm:inline-flex">40</span>
        <span className="sham-bone-pill shrink-0 w-9 h-9 rounded-full grid place-items-center">
          <Arrow className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>

      <div className="grid md:grid-cols-2 gap-4">
        <a
          href={ISLAMIC_LIBRARY_HASH}
          data-testid="gateway-islamic-library"
          onClick={(event) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
            event.preventDefault();
            onNavigate(ISLAMIC_LIBRARY_HASH.slice(1));
          }}
          className="sham-stage-card group flex items-center gap-3.5 sm:gap-4 rounded-[20px] p-4 sm:p-5 text-start focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-500"
        >
          <span className="grid place-items-center w-12 h-12 shrink-0 rounded-2xl border border-amber-400/40 bg-[#17110c] text-amber-300 shadow-md">
            <LibraryBig className="w-6 h-6" aria-hidden="true" />
          </span>
          <span className="flex-1 min-w-0">
            <span dir="ltr" className="block font-mono text-[10px] text-amber-400 mb-0.5">04 — HERITAGE &amp; BOOKS</span>
            <span className="block text-base sm:text-lg font-black text-[#f4ece2] group-hover:text-amber-300 transition-colors">
              {pickArEn(currentLang, ISLAMIC_LIBRARY_TITLE.ar, ISLAMIC_LIBRARY_TITLE.en)}
            </span>
            <span className="block text-xs text-[#a39787] leading-relaxed line-clamp-2 mt-0.5">
              {pickArEn(currentLang, 'افتح المصحف، أو اختر كتابًا من أرفف التفسير والحديث والفقه والسيرة.', 'Open the Quran or choose a book from the tafsir, hadith, fiqh and seerah shelves.')}
            </span>
          </span>
          <span className="sham-bone-pill shrink-0 w-9 h-9 rounded-full grid place-items-center">
            <Arrow className="w-4 h-4" aria-hidden="true" />
          </span>
        </a>

        {/* «مساحة شاهين»: the general assistant — open to any subject, not only perfume and cosmetics. */}
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          data-testid="gateway-workspace"
          className="sham-stage-card group flex items-center gap-3.5 sm:gap-4 rounded-[20px] p-4 sm:p-5 text-start cursor-pointer"
        >
          <span className="grid place-items-center w-12 h-12 shrink-0 rounded-2xl border border-amber-400/40 bg-[#17110c] text-2xl shadow-md" aria-hidden>
            🦅
          </span>
          <span className="flex-1 min-w-0">
            <span dir="ltr" className="block font-mono text-[10px] text-amber-400 mb-0.5">05 — SHAHEEN WORKSPACE · PULSE30</span>
            <span className="block text-base sm:text-lg font-black text-[#f4ece2] group-hover:text-amber-300 transition-colors">
              {wsText(currentLang, 'title')}
            </span>
            <span className="block text-xs text-[#a39787] leading-relaxed line-clamp-2 mt-0.5">
              {wsText(currentLang, 'subtitle')}
            </span>
          </span>
          <span className="sham-bone-pill shrink-0 w-9 h-9 rounded-full grid place-items-center">
            <Arrow className="w-4 h-4" aria-hidden="true" />
          </span>
        </button>
      </div>
    </section>
  );
}
