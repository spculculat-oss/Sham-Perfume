import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  FlaskConical,
  Layers,
  Newspaper,
  PenLine,
  Radio,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { pickArEn } from '../لغات/localize';

export interface Sham7lolHeroStageProps {
  currentLang: SupportedLanguage;
  isRtl: boolean;
  portalCount: number;
  savedCount: number;
  heroBadge: string;
  heroTitle: string;
  heroSub: string;
  heroP: string;
  openLabCalc: string;
  globalTrends: string;
  consultAi: string;
  liveStatusLbl: string;
  liveStatusVal: string;
  climateLbl: string;
  countryFlag: string;
  countryLabel: string;
  savedLbl: string;
  formulasWord: string;
  userLbl: string;
  userName: string;
  designersBtnLabel: string;
  onNavigate: (tabId: string) => void;
  onOpenEnvironmentModal: () => void;
}

export const Sham7lolHeroStage: React.FC<Sham7lolHeroStageProps> = ({
  currentLang,
  isRtl,
  portalCount,
  savedCount,
  heroBadge,
  heroTitle,
  heroSub,
  heroP,
  openLabCalc,
  globalTrends,
  consultAi,
  liveStatusLbl,
  liveStatusVal,
  climateLbl,
  countryFlag,
  countryLabel,
  savedLbl,
  formulasWord,
  userLbl,
  userName,
  designersBtnLabel,
  onNavigate,
  onOpenEnvironmentModal,
}) => {
  const [stageMode, setStageMode] = useState<'chaos' | 'ordered'>('chaos');
  const [activeChapter, setActiveChapter] = useState<'01' | '02' | '03' | '04' | '05'>('01');
  const [scrollPermille, setScrollPermille] = useState<number>(28);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageMode((prev) => (prev === 'chaos' ? 'ordered' : 'chaos'));
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / max));
      setScrollPermille(Math.max(24, Math.round(ratio * 1000)));
      if (window.scrollY > 110 && window.scrollY < 520) {
        setStageMode('ordered');
      }
      if (ratio < 0.18) setActiveChapter('01');
      else if (ratio < 0.38) setActiveChapter('02');
      else if (ratio < 0.60) setActiveChapter('03');
      else if (ratio < 0.86) setActiveChapter('04');
      else setActiveChapter('05');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const chapters: Array<{ id: '01' | '02' | '03' | '04' | '05'; target: string; label: string }> = [
    { id: '01', target: 'sham-act-chaos', label: pickArEn(currentLang, 'المسرح الحي', 'Live Stage') },
    { id: '02', target: 'sham-act-work', label: pickArEn(currentLang, 'الأبواب الكبرى', 'Core Gateways') },
    { id: '03', target: 'sham-act-stack', label: pickArEn(currentLang, 'العدّة والطبقات', 'Engine Stack') },
    { id: '04', target: 'sham-act-lab', label: pickArEn(currentLang, 'نوافذ المعمل', 'Lab Windows') },
    { id: '05', target: 'sham-act-start', label: pickArEn(currentLang, 'ابدأ تركيبتك', 'Start Now') },
  ];

  const chapterTitle = chapters.find((c) => c.id === activeChapter)?.label || chapters[0].label;

  const jumpToChapter = (targetId: string, ch: '01' | '02' | '03' | '04' | '05') => {
    setActiveChapter(ch);
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const records = [
    {
      id: '#F-1041',
      title: pickArEn(currentLang, 'عود ملكي × باتشولي · EDP 22%', 'Royal Oud × Patchouli · EDP 22%'),
      val: '100 × 50ml',
      status: pickArEn(currentLang, 'في المختبر ✓', 'In Lab ✓'),
      tab: 'concentration',
    },
    {
      id: '#L-0208',
      title: pickArEn(currentLang, 'توازن الكحول والمثبت والزيت الخام', 'Alcohol, Fixative & Oil Balance'),
      val: '100.00%',
      status: pickArEn(currentLang, 'اتوزنت ✓', 'Balanced ✓'),
      tab: 'alcohol',
    },
    {
      id: '#S-0312',
      title: pickArEn(currentLang, 'مراجعة الحدود المرجعية للخامات العطرية', 'Reference Material Limits Review'),
      val: 'Cat 4',
      status: pickArEn(currentLang, 'استرشادي ✓', 'Reference ✓'),
      tab: 'formula_intelligence',
    },
    {
      id: '#P-0773',
      title: pickArEn(currentLang, 'تسعير الدفعة وفاتورة WorldFirst', 'Batch Cost & WorldFirst Order'),
      val: '1,250 USD',
      status: pickArEn(currentLang, 'اتطابق ✓', 'Matched ✓'),
      tab: 'costing',
    },
  ];

  return (
    <>
      {/* 7lol.online Fixed Top 2.5px Ember-Gold Scroll Progress Line (SVG, zero inline style) */}
      <svg
        data-testid="sham-7lol-progress"
        aria-hidden="true"
        className="pointer-events-none fixed top-0 inset-x-0 z-50 h-[2.5px] w-full"
        viewBox="0 0 1000 4"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="shamTopProgressGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ff5a1f" />
            <stop offset="60%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fde68a" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="1000" height="4" fill="#16110d" fillOpacity="0.7" />
        <rect x="0" y="0" width={scrollPermille} height="4" fill="url(#shamTopProgressGrad)" />
      </svg>

      {/* Interactive 7lol-style Bottom Chapter Navigator (01..05) */}
      <nav
        aria-label={pickArEn(currentLang, 'فصول الصفحة الرئيسية', 'Homepage chapters')}
        data-testid="sham-7lol-chapter"
        className="fixed bottom-5 start-4 sm:start-8 z-40 hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#2a211b] bg-[#0b0907]/92 px-3 py-1.5 font-mono text-xs text-[#a39787] backdrop-blur-md shadow-2xl"
      >
        {chapters.map((ch) => {
          const isCurrent = ch.id === activeChapter;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => jumpToChapter(ch.target, ch.id)}
              className={`rounded-full px-2 py-0.5 font-semibold transition cursor-pointer ${
                isCurrent
                  ? 'bg-[#ff5a1f] text-[#0b0907]'
                  : 'text-[#8a7d70] hover:text-[#f4ece2]'
              }`}
              title={ch.label}
            >
              {ch.id}
            </button>
          );
        })}
        <span className="mx-1 h-3 w-px bg-[#2a211b]" />
        <span className="pe-1 font-sans font-bold text-[#f4ece2]">{chapterTitle}</span>
      </nav>

      {/* ===================== ACT 1: 7LOL.ONLINE CHAOS-TO-SYSTEM LIVE STAGE ===================== */}
      <section
        id="sham-act-chaos"
        data-testid="sham-7lol-hero-stage"
        className="relative isolate min-h-[82svh] w-full overflow-hidden rounded-[28px] border border-[#2a211b] bg-[#0b0907] px-5 py-8 sm:px-10 sm:py-12 shadow-[0_30px_90px_rgba(0,0,0,0.85)] flex flex-col justify-between"
      >
        {/* Background SVG Wires & Traveling Signal Packets */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 1200 720"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="shamStageGlow" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#ff5a1f" stopOpacity="0.14" />
              <stop offset="48%" stopColor="#f59e0b" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#0b0907" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="720" fill="url(#shamStageGlow)" />
          {/* Curved telemetry wires routing periphery fragments to central system nodes */}
          <path d="M 90 120 C 310 120, 390 280, 560 330" fill="none" stroke="rgba(255,90,31,0.34)" strokeWidth="1.2" className="sham-wire-dash" />
          <path d="M 1110 130 C 880 140, 810 280, 640 330" fill="none" stroke="rgba(245,158,11,0.34)" strokeWidth="1.2" className="sham-wire-dash" />
          <path d="M 80 560 C 300 540, 400 410, 560 370" fill="none" stroke="rgba(255,90,31,0.3)" strokeWidth="1.2" className="sham-wire-dash" />
          <path d="M 1120 550 C 900 530, 810 410, 640 370" fill="none" stroke="rgba(245,158,11,0.3)" strokeWidth="1.2" className="sham-wire-dash" />
          {/* Glowing light packets */}
          <path d="M 90 120 C 310 120, 390 280, 560 330" fill="none" stroke="#ff5a1f" strokeWidth="2.2" className="sham-7lol-wire-packet" />
          <path d="M 1110 130 C 880 140, 810 280, 640 330" fill="none" stroke="#f59e0b" strokeWidth="2.2" className="sham-7lol-wire-packet" />
        </svg>

        {/* Top Bar: Interactive 7lol Stage Mode Pill + Live Caption */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5 font-mono text-xs text-[#a39787]">
            <span className="h-px w-7 bg-[#ff5a1f]" />
            <Sparkles className="h-3.5 w-3.5 text-[#ff5a1f]" />
            <span className="font-sans font-semibold text-[#d9cfc3]">{heroBadge}</span>
          </div>

          <div data-testid="sham-7lol-order-toggle" className="inline-flex items-center gap-1 rounded-full border border-[#3a2e25] bg-[#14100c]/95 p-1 text-[11px]">
            <button
              type="button"
              onClick={() => setStageMode('chaos')}
              className={`rounded-full px-3 py-1 font-bold transition cursor-pointer ${
                stageMode === 'chaos'
                  ? 'bg-[#ff5a1f] text-[#0b0907]'
                  : 'text-[#a39787] hover:text-[#f4ece2]'
              }`}
            >
              {pickArEn(currentLang, '٠١ قبل السيستم (فوضى الحسابات)', '01 Raw Chaos')}
            </button>
            <button
              type="button"
              onClick={() => setStageMode('ordered')}
              className={`rounded-full px-3 py-1 font-bold transition cursor-pointer ${
                stageMode === 'ordered'
                  ? 'bg-[#f4ece2] text-[#0b0907]'
                  : 'text-[#a39787] hover:text-[#f4ece2]'
              }`}
            >
              {pickArEn(currentLang, '٠٢ بعد سيستم شام (مرتّبة لحظياً)', '02 Ordered in Sham OS')}
            </button>
          </div>
        </div>

        {/* Floating Periphery Fragments on Large Screens (Authentic 7lol.online Visual Signature) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none hidden xl:block transition-opacity duration-500 ${
            stageMode === 'chaos' ? 'opacity-95' : 'opacity-25'
          }`}
        >
          {/* Top-End WhatsApp Client Fragrance Request */}
          <div className="sham-7lol-wa sham-7lol-float-1 absolute top-28 end-8 z-10 max-w-[255px] px-3.5 py-2.5 text-xs leading-relaxed">
            <p className="font-medium">
              {pickArEn(currentLang, 'عايز ١٠٠ زجاجة عود عنبري ٥٠ مل ثبات ٢٤ ساعة.. التكلفة كام؟', 'Need 100 bottles 50ml Amber Oud, 24h longevity — batch quote?')}
            </p>
            <span dir="ltr" className="mt-1 block text-end font-mono text-[10px] text-[#7c6f62]">
              09:13 PM ✓✓
            </span>
          </div>

          {/* Top-Start Broken Excel Formula Sheet */}
          <div dir="ltr" className="sham-7lol-cell sham-7lol-float-2 absolute top-32 start-8 z-10 grid grid-cols-[auto_1fr] rounded-md overflow-hidden font-mono text-xs">
            <span className="bg-[#d5dccf] px-2.5 py-1.5 text-[10px] text-[#55624f] border-e border-[#9aa894]">B14</span>
            <span className="px-3 py-1.5 font-bold text-[#c0392b]">#REF! formula_final_v3.xlsx</span>
          </div>

          {/* Bottom-End Sticky Note */}
          <div className="sham-7lol-note sham-7lol-float-3 absolute bottom-28 end-10 z-10 max-w-[215px] rounded-md px-3.5 py-3 text-xs font-bold leading-snug -rotate-2">
            {pickArEn(currentLang, 'نسبة الكحول والمثبت وحدود الياسمين المرجعية اتراجعت ولا لسه؟؟', 'Did anyone verify alcohol dilution & reference jasmine cap yet?!')}
          </div>

          {/* Bottom-Start Payment / Batch Receipt */}
          <div className="sham-7lol-rcpt sham-7lol-float-2 absolute bottom-28 start-10 z-10 min-w-[205px] px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-3 text-[11px] text-[#a39787]">
              <span>WorldFirst · Sham Bank</span>
              <b className="font-semibold text-[#5fd08a]">{pickArEn(currentLang, 'تم التحويل', 'Settled')}</b>
            </div>
            <div dir="ltr" className="mt-1 font-mono text-lg font-semibold text-[#f4ece2]">
              1,250.00 <small className="text-xs text-[#a39787]">USD</small>
            </div>
          </div>

          {/* Top-Center Missed Call Alert (7lol .call signature) */}
          <div className="sham-7lol-call sham-7lol-float-1 absolute top-20 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-2.5 px-4 py-2 text-xs whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff453a] sham-signal-dot shrink-0" />
            <span className="font-bold text-[#f4ece2]">
              {pickArEn(currentLang, 'مكالمة فائتة (٣) — عميل جملة دبي يسأل عن شهادة التعتيق', 'Missed Call (3) — Dubai wholesale client asking for batch COA')}
            </span>
          </div>
        </div>

        {/* Center Grid: Monumental 7lol Typography + Live Connected System Hub */}
        <div className="relative z-20 my-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-6 xl:pt-14">
          {/* Monumental Display Headline & Actions */}
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-4xl sm:text-6xl lg:text-[68px] font-black tracking-tight text-[#f4ece2] leading-[1.12]">
              <span className="block">{heroTitle}</span>
              <em className="mt-2 block not-italic text-[#ff5a1f] text-2xl sm:text-4xl lg:text-[42px] font-extrabold">
                {heroSub}
              </em>
            </h1>

            <p className="max-w-2xl text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#d9cfc3]">
              {heroP}
            </p>

            {/* Live Pipeline Formula Strip (7lol .cap signature) */}
            <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-[#2a211b] bg-[#120e0b]/90 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#f4ece2]">
              <span>{pickArEn(currentLang, 'فكرة العطر', 'Scent Idea')}</span>
              <span className="text-[#ff5a1f]">←</span>
              <span>{pickArEn(currentLang, 'مختبر النسب والهرم', 'Ratio & Pyramid')}</span>
              <span className="text-[#ff5a1f]">←</span>
              <span>{pickArEn(currentLang, 'مراجعة الحدود والتكلفة', 'Limits & Costing')}</span>
              <span className="text-[#ff5a1f]">←</span>
              <em className="not-italic text-[#ff8a4c]">{pickArEn(currentLang, 'وصفة جاهزة للإنتاج.', 'Production Ready.')}</em>
            </div>

            {/* Primary & Secondary Action Pills */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('concentration')}
                className="sham-bone-pill inline-flex items-center gap-2.5 rounded-full px-6 py-3 text-xs sm:text-sm font-extrabold shadow-xl cursor-pointer"
              >
                <FlaskConical className="h-4 w-4" />
                <span>{openLabCalc}</span>
                {isRtl ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('molecule_studio')}
                className="inline-flex items-center gap-2 rounded-full border border-[#ff5a1f]/50 bg-[#ff5a1f]/10 px-4 py-2.5 text-xs font-bold text-[#f4ece2] transition hover:border-[#ff5a1f] hover:bg-[#ff5a1f]/20 cursor-pointer"
              >
                <Atom className="h-4 w-4 text-[#ff8a4c]" />
                <span>{pickArEn(currentLang, 'افتح مختبر تركيب وتحليل العطور', 'Open the perfume composition studio')}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('perfume_designers')}
                data-testid="home-designers"
                className="inline-flex items-center gap-2 rounded-full border border-[#3a2e25] bg-[#15100c] px-4 py-2.5 text-xs font-bold text-[#d9cfc3] transition hover:border-amber-400 hover:text-[#f4ece2] cursor-pointer"
              >
                <PenLine className="h-3.5 w-3.5 text-amber-400" />
                <span>{designersBtnLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('perfume_news')}
                className="inline-flex items-center gap-2 rounded-full border border-[#3a2e25] bg-[#15100c] px-4 py-2.5 text-xs font-semibold text-[#d9cfc3] transition hover:border-[#ff5a1f] hover:text-[#f4ece2] cursor-pointer"
              >
                <Newspaper className="h-3.5 w-3.5 text-[#ff8a4c]" />
                <span>{globalTrends}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('master_ai')}
                className="inline-flex items-center gap-2 rounded-full border border-[#3a2e25] bg-[#15100c] px-4 py-2.5 text-xs font-semibold text-[#d9cfc3] transition hover:border-emerald-500/60 hover:text-[#f4ece2] cursor-pointer"
              >
                <Bot className="h-3.5 w-3.5 text-emerald-400" />
                <span>{consultAi}</span>
              </button>
            </div>
          </div>

          {/* Right Live Connected System Console (7lol .node + .rec live operating board) */}
          <div className="lg:col-span-5 space-y-3">
            {/* Two Connected 7lol System Nodes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sham-7lol-node relative p-3.5">
                <span className="absolute top-3.5 end-3.5 h-2 w-2 rounded-full bg-[#ff5a1f] sham-signal-dot" />
                <b className="block text-sm font-extrabold text-[#f4ece2]">
                  {pickArEn(currentLang, 'سيستم شام للعطور', 'Sham Perfume OS')}
                </b>
                <small className="mt-0.5 block text-[11px] text-[#a39787]">
                  {pickArEn(currentLang, 'بيستلم الخامات والصيغ · شغال ٢٤ ساعة', 'Ingests oils, ratios & rules · 24/7')}
                </small>
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {[
                    pickArEn(currentLang, 'المختبر', 'Lab'),
                    pickArEn(currentLang, 'الهرم', 'Pyramid'),
                    pickArEn(currentLang, 'التجميل', 'Cosmetics'),
                    pickArEn(currentLang, 'شاهين', 'Shaheen AI'),
                  ].map((chip) => (
                    <span key={chip} className="rounded-full bg-[#f4ece2]/10 px-2 py-0.5 text-[10px] text-[#d9cfc3]">
                      {chip}
                    </span>
                  ))}
                </div>
              </div>

              <div className="sham-7lol-node relative p-3.5">
                <span className="absolute top-3.5 end-3.5 h-2 w-2 rounded-full bg-emerald-400 sham-signal-dot" />
                <b className="block text-sm font-extrabold text-[#f4ece2]">
                  {pickArEn(currentLang, 'لوحة التشغيل الذكية', 'Live Control Board')}
                </b>
                <small className="mt-0.5 block text-[11px] text-[#a39787]">
                  {pickArEn(currentLang, 'التكلفة · الثبات · الحدود المرجعية · التصدير', 'Cost · Longevity · Limits · Export')}
                </small>
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {[
                    pickArEn(currentLang, 'لحظي', 'Real-time'),
                    pickArEn(currentLang, '١٠٠ لغة', '100 Langs'),
                    'WorldFirst',
                  ].map((chip) => (
                    <span key={chip} className="rounded-full bg-[#ff5a1f]/15 px-2 py-0.5 text-[10px] text-[#ff8a4c]">
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Structured Records Ledger (7lol .rec rows) */}
            <div className="rounded-2xl border border-[#2a211b] bg-[#0f0b08]/95 p-3 space-y-2 shadow-inner">
              <div className="flex items-center justify-between border-b border-[#2a211b] pb-2 px-1">
                <span className="text-xs font-extrabold text-[#f4ece2]">
                  {pickArEn(currentLang, 'العمليات المرتّبة تلقائياً في المعمل', 'Live Structured Lab Operations')}
                </span>
                <span dir="ltr" className="rounded-full border border-[#ff5a1f]/50 px-2.5 py-0.5 font-mono text-[11px] text-[#ff5a1f]">
                  {records.length} LIVE
                </span>
              </div>
              {records.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => onNavigate(rec.tab)}
                  className="sham-7lol-rec w-full px-3 py-2 text-xs flex items-center gap-2.5 hover:border-[#ff5a1f]/60 transition cursor-pointer text-start"
                >
                  <span dir="ltr" className="font-mono text-[11px] font-semibold text-[#ff5a1f] shrink-0">
                    {rec.id}
                  </span>
                  <span className="flex-1 truncate font-medium text-[#f4ece2]">{rec.title}</span>
                  <span dir="ltr" className="hidden sm:inline font-mono text-[11px] text-[#a39787] shrink-0">
                    {rec.val}
                  </span>
                  <span className="rounded-full bg-[#ff5a1f]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#ff8a4c] shrink-0">
                    {rec.status}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Telemetry Strip: 7lol Tabular Counter + Live Status + Animated Scroll Cue */}
        <div className="relative z-20 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-t border-[#2a211b]/80 pt-4">
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <b dir="ltr" className="block font-mono text-3xl sm:text-4xl font-semibold tabular-nums leading-none text-[#ff5a1f]">
                {String(portalCount).padStart(4, '0')}
              </b>
              <span className="mt-1 block text-[11px] text-[#a39787]">
                {pickArEn(currentLang, 'نافذة تشغيل حية متصلة', 'Connected live studio windows')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#a39787] pb-0.5">
              <span className="inline-flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
                <span>{liveStatusLbl}</span>
                <strong className="text-[#f4ece2]">{liveStatusVal}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span>{climateLbl}</span>
                <button
                  type="button"
                  onClick={onOpenEnvironmentModal}
                  className="font-bold text-amber-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{countryFlag}</span>
                  <span>{countryLabel}</span>
                </button>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span>{savedLbl}</span>
                <strong className="text-[#f4ece2]">{savedCount} {formulasWord}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span>{userLbl}</span>
                <strong className="text-amber-200">{userName}</strong>
              </span>
            </div>
          </div>

          <div className="hidden md:flex flex-col items-center gap-1.5 text-[11px] text-[#a39787]">
            <span>{pickArEn(currentLang, 'انزل لتحت — وشوف البوابات شغّالة', 'Scroll down — watch every module run')}</span>
            <i className="sham-7lol-cue-line block h-7 w-px" />
          </div>
        </div>
      </section>
    </>
  );
};

export interface Sham7lolEngineStackProps {
  currentLang: SupportedLanguage;
  isRtl: boolean;
  onNavigate: (tabId: string) => void;
}

export const Sham7lolEngineStack: React.FC<Sham7lolEngineStackProps> = ({
  currentLang,
  isRtl,
  onNavigate,
}) => {
  const [activeLayer, setActiveLayer] = useState(0);

  const layers = [
    {
      num: '01',
      name: pickArEn(currentLang, 'التركيب الجزيئي وحساب التراكيز', 'Molecular Compounding & Ratios'),
      desc: pickArEn(
        currentLang,
        'ضبط دقيق للزيت العطري والكحول والمثبت والماء المقطر بالمللي والجرام مع تصحيح الكثافة والمناخ.',
        'Precision oil, alcohol, fixative & water formulation in ml and grams with density and climate adaptation.',
      ),
      chips: [
        { label: pickArEn(currentLang, 'حاسبة التراكيز', 'Concentration'), tab: 'concentration' },
        { label: pickArEn(currentLang, 'مختبر الجزيئات', 'Molecule Studio'), tab: 'molecule_studio' },
        { label: pickArEn(currentLang, 'تخفيف الكحول', 'Alcohol Dilution'), tab: 'alcohol' },
      ],
      Icon: FlaskConical,
    },
    {
      num: '02',
      name: pickArEn(currentLang, 'الهرم العطري ومحاكي التعتيق', 'Olfactory Pyramid & Maceration'),
      desc: pickArEn(
        currentLang,
        'موازنة القمة والقلب والقاعدة، ومحاكاة نضج العطر وثباته وفوحانه عبر الزمن قبل التعبئة.',
        'Top, heart & base architecture with maceration timeline, sillage and longevity forecasting.',
      ),
      chips: [
        { label: pickArEn(currentLang, 'الهرم العطري', 'Fragrance Pyramid'), tab: 'pyramid' },
        { label: pickArEn(currentLang, 'محاكي التعتيق', 'Aging Simulator'), tab: 'maceration_simulator' },
        { label: pickArEn(currentLang, 'موسوعة الخامات', 'Raw Materials'), tab: 'raw_materials' },
      ],
      Icon: Layers,
    },
    {
      num: '03',
      name: pickArEn(currentLang, 'محرك الذكاء والتحسين الرياضي للتركيبات', 'AI Intelligence & Formula Optimizer'),
      desc: pickArEn(
        currentLang,
        'مراجعة الحدود المرجعية للخامات استرشادياً، وتحسين التكلفة بالبرمجة الخطية (Simplex + Branch & Bound) دون مساس بالهوية.',
        'Reference material guidance and Simplex + Branch & Bound cost optimization with full guardrails.',
      ),
      chips: [
        { label: pickArEn(currentLang, 'تحليل الذكاء', 'Formula Analysis'), tab: 'formula_intelligence' },
        { label: pickArEn(currentLang, 'محرك التحسين', 'Optimizer'), tab: 'formula_optimize' },
        { label: pickArEn(currentLang, 'الخبير شاهين', 'Master AI'), tab: 'master_ai' },
      ],
      Icon: ShieldCheck,
    },
    {
      num: '04',
      name: pickArEn(currentLang, 'استوديو مستحضرات التجميل والعناية', 'Cosmetics & Skincare Workbench'),
      desc: pickArEn(
        currentLang,
        'تركيب السيروم والكريمات واللوشن والبدي ميست بحساب HLB والاستحلاب والتسلسل الحراري وقائمة INCI.',
        'Emulsion HLB, preservative safety, thermal phases and descending INCI specs for skincare & mists.',
      ),
      chips: [
        { label: pickArEn(currentLang, 'معمل التجميل', 'Cosmetics Lab'), tab: 'cosmetics' },
        { label: pickArEn(currentLang, 'قسم المصممين', 'Designers Studio'), tab: 'cosmetic_designers' },
      ],
      Icon: Sparkles,
    },
    {
      num: '05',
      name: pickArEn(currentLang, 'التسعير التجاري وبنك شام (WorldFirst)', 'Batch Costing & WorldFirst Treasury'),
      desc: pickArEn(
        currentLang,
        'حساب تكلفة الزجاجة والدفعة وهامش الربح، وإدارة أرصدة الاستوديو والتحصيل الدولي بـ ٨ عملات.',
        'Unit economics, wholesale margins, Sham Bank & multi-currency WorldFirst settlement.',
      ),
      chips: [
        { label: pickArEn(currentLang, 'التكاليف والأرباح', 'Costing & Profit'), tab: 'costing' },
        { label: pickArEn(currentLang, 'متجر شام', 'Sham Store'), tab: 'store' },
      ],
      Icon: Scale,
    },
    {
      num: '06',
      name: pickArEn(currentLang, 'مجتمع العطارين ومدرسة شام وغرفة العمل', 'Community, Academy & Shaheen Workspace'),
      desc: pickArEn(
        currentLang,
        'منهج مهني من ١٠ وحدات، ومكتبة إسلامية وتراثية، ومجتمع حي، وغرفة عمل ذكية برصد نبض ٣٠ يوماً.',
        '10-module perfumery school, Islamic heritage library, live community & Pulse30 workspace.',
      ),
      chips: [
        { label: pickArEn(currentLang, 'مدرسة العطور', 'Perfume School'), tab: 'academy' },
        { label: pickArEn(currentLang, 'مجتمع شام', 'Community'), tab: 'community' },
        { label: pickArEn(currentLang, 'غرفة شاهين', 'Workspace'), tab: 'workspace' },
      ],
      Icon: Users,
    },
  ];

  return (
    <section id="sham-act-stack" data-testid="sham-7lol-stack" className="sham-stage-shell relative overflow-hidden rounded-[28px] p-6 sm:p-8 shadow-2xl">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#2a211b] pb-6">
        <div>
          <p className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#ff5a1f]">
            <span>03 — {pickArEn(currentLang, 'العدّة', 'THE STACK')}</span>
            <span className="h-px w-8 bg-[#3a2e25]" />
          </p>
          <h2 className="mt-2 text-2xl sm:text-4xl font-black text-[#f4ece2] leading-tight">
            {pickArEn(currentLang, 'دي العدّة اللي بنشتغل ', 'Six live layers powering ')}
            <em className="not-italic text-[#ff5a1f]">{pickArEn(currentLang, 'بيها.', 'every bottle.')}</em>
          </h2>
          <p className="mt-2 max-w-2xl text-xs sm:text-sm text-[#a39787]">
            {pickArEn(
              currentLang,
              'ست طبقات هندسية وعطرية متوصّلة ببعضها على بوردة واحدة — اضغط على أي شريحة أو أداة تفتح معاك فوراً.',
              'Six interconnected perfumery and intelligence layers on one board — click any layer or chip to launch.',
            )}
          </p>
        </div>

        <div className="inline-flex items-center gap-3 rounded-2xl border border-[#3a2e25] bg-[#14100c] px-4 py-2.5">
          <Cpu className="h-5 w-5 text-[#ff5a1f]" />
          <div>
            <b dir="ltr" className="block font-mono text-lg font-bold text-[#f4ece2] leading-none">
              06 LAYERS · 36+ TOOLS
            </b>
            <span className="text-[11px] text-[#a39787]">
              {pickArEn(currentLang, 'كلها شغّالة على نفس حالة التركيبة', 'All wired to the same live formula state')}
            </span>
          </div>
        </div>
      </div>

      {/* 6-Layer Interactive Circuit Board */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {layers.map((layer, idx) => {
          const Icon = layer.Icon;
          const active = activeLayer === idx;
          return (
            <div
              key={layer.num}
              onMouseEnter={() => setActiveLayer(idx)}
              className={`sham-stage-card rounded-[20px] p-4 flex flex-col justify-between gap-4 ${
                active ? 'border-[#ff5a1f]/70 ring-1 ring-[#ff5a1f]/25' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="font-mono text-xs font-bold text-[#ff5a1f] flex items-center gap-2">
                    <span>LAYER {layer.num}</span>
                    <span className="h-px w-8 bg-[#3a2e25]" />
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#3a2e25] bg-[#1a1410] text-amber-300">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>

                <h3 className="mt-3 text-base font-extrabold text-[#f4ece2]">{layer.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#a39787]">{layer.desc}</p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-t border-[#2a211b] pt-3">
                {layer.chips.map((chip) => (
                  <button
                    key={chip.tab}
                    type="button"
                    onClick={() => onNavigate(chip.tab)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#3a2e25] bg-[#0b0907] px-2.5 py-1 text-[11px] font-bold text-[#d9cfc3] transition hover:border-[#ff5a1f] hover:bg-[#ff5a1f]/15 hover:text-[#f4ece2] cursor-pointer"
                  >
                    <Database className="h-2.5 w-2.5 text-[#ff5a1f]" />
                    <span>{chip.label}</span>
                    {isRtl ? <ArrowLeft className="h-2.5 w-2.5 opacity-70" /> : <ArrowRight className="h-2.5 w-2.5 opacity-70" />}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
