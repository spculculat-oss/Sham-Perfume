import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Radio,
} from 'lucide-react';

export interface StagePortalNews {
  id: string;
  badge: string;
  title: string;
  description: string;
  metric: string;
  timestamp: string;
  actionHint: string;
}

export interface PortalLiveStageWindowProps {
  portalId: string;
  indexNumber: number;
  category: 'lab' | 'knowledge' | 'business' | 'ai_news';
  title: string;
  subtitle: string;
  statsBadge: string;
  currentNews: StagePortalNews;
  currentNewsIdx: number;
  totalNews: number;
  ActiveIcon: React.ComponentType<{ className?: string }>;
  isAnimating: boolean;
  isRtl: boolean;
  liveSyncLabel: string;
  prevLabel: string;
  nextLabel: string;
  previewLabel: string;
  enterLabel: string;
  onEnter: () => void;
  onPreview: (e: React.MouseEvent) => void;
  onStepNews: (dir: 'prev' | 'next', e: React.MouseEvent) => void;
}

export const PortalLiveStageWindow: React.FC<PortalLiveStageWindowProps> = ({
  portalId,
  indexNumber,
  category,
  title,
  subtitle,
  statsBadge,
  currentNews,
  currentNewsIdx,
  totalNews,
  ActiveIcon,
  isAnimating,
  isRtl,
  liveSyncLabel,
  prevLabel,
  nextLabel,
  previewLabel,
  enterLabel,
  onEnter,
  onPreview,
  onStepNews,
}) => {
  const paddedIndex = String(indexNumber).padStart(2, '0');
  const activeSlot = currentNewsIdx % 3;

  return (
    <article
      data-portal-id={portalId}
      onClick={onEnter}
      className={`sham-stage-card group relative flex flex-col justify-between rounded-[20px] p-3.5 sm:p-4 cursor-pointer overflow-hidden ${
        isAnimating ? 'ring-1 ring-amber-400/70' : ''
      }`}
    >
      {/* 1. LIVE MINI-SCREEN VIEWPORT (.vis inspired by 7lol.online) */}
      <div className="sham-stage-vis relative h-[178px] rounded-[14px] p-3 flex flex-col justify-between overflow-hidden">
        {/* Top Viewport Chrome: Numbered Chapter + Live Signal + Stats Pill */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span dir="ltr" className="font-mono text-[11px] font-bold text-amber-400 tracking-wider">
              {paddedIndex}
            </span>
            <span className="h-3 w-px bg-[#3a2e25]" />
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#d9cfc3] truncate">
              <span className="w-2 h-2 rounded-full bg-amber-400 sham-signal-dot shrink-0" />
              <span className="truncate">{currentNews.badge}</span>
            </span>
          </div>
          <span className="shrink-0 rounded-full border border-[#3a2e25] bg-[#15100c]/90 px-2.5 py-0.5 text-[10px] font-mono text-[#d9cfc3]">
            {statsBadge}
          </span>
        </div>

        {/* Center Live Operating Scene by Domain */}
        {category === 'lab' && (
          <div className="relative z-10 grid grid-cols-[1fr_auto] items-end gap-3 my-auto py-1">
            <div className="space-y-1.5 min-w-0">
              {[0, 1, 2].map((slot) => {
                const isLit = slot === activeSlot;
                return (
                  <div
                    key={slot}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-[10px] transition-colors ${
                      isLit
                        ? 'border-amber-500/60 bg-amber-500/15 text-[#f4ece2]'
                        : 'border-[#2a211b] bg-[#120e0b]/90 text-[#a39787]'
                    }`}
                  >
                    <span dir="ltr" className="font-mono text-amber-400 shrink-0">
                      #L-{indexNumber}{slot + 1}
                    </span>
                    <span className="truncate flex-1">
                      {isLit ? currentNews.metric : statsBadge}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
                        isLit ? 'bg-amber-400/25 text-amber-300' : 'bg-[#1e1712] text-[#7c6f62]'
                      }`}
                    >
                      {isLit ? 'LIVE' : 'SYNC'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Animated Spectrum + Icon Node */}
            <div className="flex flex-col items-center gap-2">
              <div
                className={`w-10 h-10 rounded-xl border border-amber-500/40 bg-[#17110b] flex items-center justify-center text-amber-300 shadow-md transition-transform duration-500 ${
                  isAnimating ? 'scale-110 rotate-6 border-amber-400' : 'group-hover:scale-105'
                }`}
              >
                <ActiveIcon className="w-5 h-5" />
              </div>
              <div dir="ltr" className="flex items-end gap-1 h-8 px-1 border-b border-[#3a2e25]">
                <span className="w-1.5 h-5 rounded-t bg-gradient-to-t from-amber-600 to-amber-300 sham-spec-bar-1" />
                <span className="w-1.5 h-7 rounded-t bg-gradient-to-t from-orange-600 to-amber-300 sham-spec-bar-2" />
                <span className="w-1.5 h-4 rounded-t bg-gradient-to-t from-amber-600 to-amber-300 sham-spec-bar-3" />
                <span className="w-1.5 h-6 rounded-t bg-gradient-to-t from-orange-500 to-amber-200 sham-spec-bar-4" />
              </div>
            </div>
          </div>
        )}

        {category === 'business' && (
          <div className="relative z-10 flex-1 my-1 flex items-center justify-center">
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 280 96" aria-hidden="true">
              <line x1="42" y1="22" x2="140" y2="48" stroke="#f59e0b" strokeOpacity="0.5" strokeWidth="1.2" className="sham-wire-dash" />
              <line x1="42" y1="74" x2="140" y2="48" stroke="#ff6a2b" strokeOpacity="0.45" strokeWidth="1.2" className="sham-wire-dash" />
              <line x1="238" y1="30" x2="140" y2="48" stroke="#f59e0b" strokeOpacity="0.5" strokeWidth="1.2" className="sham-wire-dash" />
              <line x1="238" y1="72" x2="140" y2="48" stroke="#fbbf24" strokeOpacity="0.4" strokeWidth="1.2" className="sham-wire-dash" />
              <circle cx="91" cy="35" r="3" fill="#fbbf24" className="sham-signal-dot" />
              <circle cx="189" cy="39" r="3" fill="#ff6a2b" className="sham-signal-dot" />
            </svg>
            <div className="relative z-10 flex items-center justify-between w-full px-1">
              <div className="space-y-2">
                <div className="rounded-lg border border-[#3a2e25] bg-[#120e0b] px-2 py-1 text-[10px] font-mono text-[#d9cfc3]">
                  #{paddedIndex}A · OK
                </div>
                <div className="rounded-lg border border-[#3a2e25] bg-[#120e0b] px-2 py-1 text-[10px] font-mono text-amber-300">
                  #{paddedIndex}B · LIVE
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl border border-amber-400/60 bg-gradient-to-b from-[#241910] to-[#120d09] flex items-center justify-center text-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.28)]">
                <ActiveIcon className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" />
              </div>
              <div className="rounded-xl border border-amber-500/40 bg-[#14100c] px-2.5 py-1.5 text-end max-w-[104px]">
                <span className="block font-mono text-[11px] font-bold text-[#f4ece2] truncate">
                  {currentNews.metric}
                </span>
                <span className="block text-[9px] text-[#a39787] truncate">{currentNews.timestamp}</span>
              </div>
            </div>
          </div>
        )}

        {category === 'ai_news' && (
          <div className="relative z-10 flex-1 my-1 flex flex-col justify-between py-0.5">
            <div className="flex items-center gap-2 rounded-full border border-[#3a2e25] bg-[#120e0b] px-3 py-1 text-[10px] text-[#f4ece2]">
              <Flame className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="truncate flex-1">{currentNews.title}</span>
              <span className="font-mono text-[9px] text-amber-400 shrink-0">{currentNews.timestamp}</span>
            </div>
            <div className="flex items-center justify-between gap-2 ps-2">
              <div className="flex-1 rounded-xl border border-amber-500/40 bg-[#14100c]/95 px-2.5 py-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-mono text-amber-400">SHAM · AI</span>
                  <span className="rounded-full bg-amber-400 text-[#0b0907] px-2 py-0.2 text-[9px] font-extrabold">
                    {currentNews.metric}
                  </span>
                </div>
                <p className="text-[10px] text-[#d9cfc3] truncate mt-0.5">{currentNews.actionHint}</p>
              </div>
              <div className="w-11 h-11 rounded-xl border border-amber-500/40 bg-[#17110b] flex items-center justify-center text-amber-300 shrink-0">
                <ActiveIcon className="w-5 h-5 group-hover:scale-110 transition-transform" />
              </div>
            </div>
          </div>
        )}

        {category === 'knowledge' && (
          <div className="relative z-10 flex-1 my-1 grid grid-cols-[1fr_auto] items-center gap-3">
            <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-45" viewBox="0 0 280 96" aria-hidden="true">
              <path d="M24 72 L92 28 L168 58 L244 22" fill="none" stroke="#f59e0b" strokeWidth="1" className="sham-wire-dash" />
              <circle cx="24" cy="72" r="2.5" fill="#fbbf24" />
              <circle cx="92" cy="28" r="3" fill="#ff6a2b" className="sham-signal-dot" />
              <circle cx="168" cy="58" r="2.5" fill="#fbbf24" />
              <circle cx="244" cy="22" r="3" fill="#f59e0b" />
            </svg>
            <div className="relative z-10 space-y-1.5 min-w-0">
              {[0, 1, 2].map((slot) => {
                const on = slot === activeSlot;
                return (
                  <div
                    key={slot}
                    className={`flex items-center gap-2 rounded-md border px-2 py-1 text-[10px] ${
                      on
                        ? 'border-amber-500/70 bg-amber-500/15 text-amber-200'
                        : 'border-[#2a211b] bg-[#120e0b]/85 text-[#8d8072]'
                    }`}
                  >
                    <span dir="ltr" className="font-mono text-[9px]">0{slot + 1}</span>
                    <span className="truncate flex-1">{on ? currentNews.metric : statsBadge}</span>
                    <span className={`h-1 w-6 rounded-full ${on ? 'bg-amber-400' : 'bg-[#2e241c]'}`} />
                  </div>
                );
              })}
            </div>
            <div className="relative z-10 flex flex-col items-center gap-1.5">
              <div className="w-11 h-11 rounded-2xl border border-amber-500/45 bg-[#17110c] flex items-center justify-center text-amber-300 shadow-md">
                <ActiveIcon className="w-5 h-5 group-hover:scale-110 transition-transform" />
              </div>
              <span className="font-mono text-[9px] text-[#a39787]">{currentNews.timestamp}</span>
            </div>
          </div>
        )}

        {/* Bottom Viewport Status Bar */}
        <div className="relative z-10 flex items-center justify-between gap-2 pt-1.5 border-t border-[#261d17] text-[10px]">
          <span className="inline-flex items-center gap-1.5 text-amber-300/90 font-semibold">
            <Radio className="w-3 h-3 text-emerald-400" />
            <span>{liveSyncLabel}</span>
          </span>

          {/* Manual Prev / Next news switcher inside window */}
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={(e) => onStepNews('prev', e)}
              title={prevLabel}
              className="w-5 h-5 rounded-md border border-[#3a2e25] bg-[#16110c] hover:border-amber-400 text-[#d9cfc3] flex items-center justify-center transition-colors cursor-pointer"
            >
              {isRtl ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
            </button>
            <span dir="ltr" className="text-[10px] text-[#a39787] font-mono px-1">
              {currentNewsIdx + 1}/{totalNews}
            </span>
            <button
              type="button"
              onClick={(e) => onStepNews('next', e)}
              title={nextLabel}
              className="w-5 h-5 rounded-md border border-[#3a2e25] bg-[#16110c] hover:border-amber-400 text-[#d9cfc3] flex items-center justify-center transition-colors cursor-pointer"
            >
              {isRtl ? <ChevronLeft className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </div>

      {/* 2. WINDOW TITLE & LIVE DISPATCH BODY */}
      <div className="pt-3.5 pb-3 px-1 space-y-2.5 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="text-base sm:text-[17px] font-extrabold font-serif-luxury text-[#f4ece2] group-hover:text-amber-300 transition-colors leading-snug">
            {title}
          </h3>
          <p className="text-[11px] text-[#a39787] line-clamp-1 mt-0.5">
            {subtitle}
          </p>
        </div>

        <div className="rounded-xl border border-[#2a211b] bg-[#120e0b] p-3 space-y-1 min-h-[74px]">
          <h4 className="text-xs font-bold text-[#f4ece2] leading-snug line-clamp-2">
            {currentNews.title}
          </h4>
          <p className="text-[11px] text-[#a39787] leading-relaxed line-clamp-2">
            {currentNews.description}
          </p>
        </div>
      </div>

      {/* 3. BOTTOM ACTION BAR (7lol-style Bone-to-Gold Pill CTA + Quick Preview) */}
      <div className="pt-2.5 px-1 border-t border-[#261d17] flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#a39787] group-hover:text-amber-200 transition-colors truncate">
          {currentNews.actionHint}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onPreview}
            title={previewLabel}
            className="inline-flex items-center gap-1 rounded-full border border-[#3a2e25] bg-[#18120d] hover:border-amber-400/80 text-[#d9cfc3] hover:text-amber-300 px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden min-[1700px]:inline">{previewLabel}</span>
          </button>

          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onEnter(); }}
            className="sham-bone-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold cursor-pointer shadow-sm"
          >
            <span>{enterLabel}</span>
            {isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </article>
  );
};
