import React, { useEffect, useState } from 'react';
import { ArrowLeft, Clock3, FlaskConical, Gift, Sparkles, X } from 'lucide-react';
import './WinterCelebration.css';
import './WinterCelebrationExtras.css';

type WinterCelebrationProps = {
  activeTab: string;
  currentLang: string;
  onNavigate: (tab: string) => void;
};

// Fixed expiry: 3 Jan 2027, 03:15 Africa/Cairo (72 hours after the expected production activation window).
// Later deployments do not restart or extend the celebration.
const CELEBRATION_END_AT = Date.parse('2027-01-03T01:15:00.000Z');

const SNOWFLAKES = Array.from({ length: 16 }, (_, index) => ({
  left: `${(index * 37 + 7) % 100}%`,
  delay: `${(index % 8) * -1.7}s`,
  duration: `${10 + (index % 6) * 2}s`,
  size: `${3 + (index % 4)}px`,
}));

function formatRemaining(milliseconds: number, isArabic: boolean) {
  const totalMinutes = Math.max(0, Math.floor(milliseconds / 60_000));
  const days = Math.floor(totalMinutes / 1_440);
  const hours = Math.floor((totalMinutes % 1_440) / 60);
  const minutes = totalMinutes % 60;

  return isArabic
    ? `${days} يوم · ${hours} ساعة · ${minutes} دقيقة`
    : `${days}d · ${hours}h · ${minutes}m`;
}

export function WinterCelebration({ activeTab, currentLang, onNavigate }: WinterCelebrationProps) {
  const isArabic = currentLang === 'ar';
  const isHome = activeTab === 'home';
  const [now, setNow] = useState(() => Date.now());
  const [giftOpen, setGiftOpen] = useState(false);
  const [santaVisible, setSantaVisible] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= CELEBRATION_END_AT) window.clearInterval(timer);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let hideTimer: number | undefined;
    const showSanta = () => {
      setSantaVisible(true);
      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setSantaVisible(false), 7_200);
    };
    const firstDrop = window.setTimeout(showSanta, 3_500);
    const drops = window.setInterval(showSanta, 46_000);
    return () => {
      window.clearTimeout(firstDrop);
      window.clearInterval(drops);
      if (hideTimer) window.clearTimeout(hideTimer);
    };
  }, []);

  useEffect(() => {
    if (!giftOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGiftOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [giftOpen]);

  const remaining = CELEBRATION_END_AT - now;
  if (remaining <= 0) return null;

  const navigate = (tab: string) => {
    setGiftOpen(false);
    onNavigate(tab);
  };

  return (
    <section className="sham-winter-celebration" aria-label={isArabic ? 'احتفالية شام الشتوية' : 'Sham winter celebration'} dir={isArabic ? 'rtl' : 'ltr'}>
      {santaVisible && <div className="sham-winter-santa-drop" aria-hidden="true"><span className="sham-winter-santa-rope" /><span className="sham-winter-santa">🎅</span><span className="sham-winter-santa-spark">✦</span></div>}

      <div className="sham-winter-ribbon">
        <div className="sham-winter-ribbon-inner">
          <span className="sham-winter-ribbon-mark" aria-hidden="true"><Sparkles size={15} /></span>
          <span className="sham-winter-ribbon-copy">
            {isArabic ? 'احتفالية شام الشتوية · عطر جديد لبداية أجمل' : 'SHAM WINTER CELEBRATION · A NEW SCENT FOR A BRIGHTER BEGINNING'}
          </span>
          <span className="sham-winter-ribbon-time" aria-live="off">
            <Clock3 size={13} />
            <span>{formatRemaining(remaining, isArabic)}</span>
          </span>
          {!isHome && (
            <button className="sham-winter-ribbon-link" type="button" onClick={() => navigate('home')}>
              {isArabic ? 'اكتشف الاحتفالية' : 'Explore'}
              <ArrowLeft size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {isHome && (
        <div className="sham-winter-hero-wrap">
          <div className="sham-winter-hero">
            <div className="sham-winter-glow sham-winter-glow-one" aria-hidden="true" />
            <div className="sham-winter-glow sham-winter-glow-two" aria-hidden="true" />
            <div className="sham-winter-snow" aria-hidden="true">
              {SNOWFLAKES.map((flake, index) => (
                <span
                  key={index}
                  className="sham-winter-flake"
                  style={{
                    left: flake.left,
                    animationDelay: flake.delay,
                    animationDuration: flake.duration,
                    width: flake.size,
                    height: flake.size,
                  }}
                />
              ))}
            </div>

            <div className="sham-winter-copy">
              <div className="sham-winter-kicker">
                <span className="sham-winter-kicker-line" />
                <span>SHAM PERFUME · SEASONAL EDITION</span>
                <Sparkles size={14} aria-hidden="true" />
              </div>
              <h2>
                {isArabic ? (
                  <>شتاء من الحكايات…<br /><span>وعطر لبداية جديدة</span></>
                ) : (
                  <>A season of stories…<br /><span>a scent for new beginnings</span></>
                )}
              </h2>
              <p>
                {isArabic
                  ? 'احتفل بنهاية العام مع شام، واكتشف عالماً من الروائح الدافئة والتفاصيل التي تصنع الذكريات.'
                  : 'Celebrate the season with Sham and discover warm notes, thoughtful details and fragrances worth remembering.'}
              </p>

              <div className="sham-winter-actions">
                <button className="sham-winter-primary" type="button" onClick={() => navigate('world_perfumes')}>
                  {isArabic ? 'اكتشف عالم العطور' : 'Explore fragrances'}
                  <ArrowLeft size={16} aria-hidden="true" />
                </button>
                <button className="sham-winter-secondary" type="button" onClick={() => setGiftOpen(true)}>
                  <Gift size={16} aria-hidden="true" />
                  {isArabic ? 'افتح هدية شام' : 'Open Sham gift'}
                </button>
              </div>

              <div className="sham-winter-footnote">
                <span className="sham-winter-live-dot" />
                {isArabic ? 'احتفالية مؤقتة لمدة 72 ساعة' : 'A limited 72-hour celebration'}
                <span className="sham-winter-footnote-separator">·</span>
                <span>{formatRemaining(remaining, isArabic)}</span>
              </div>
            </div>

            <div className="sham-winter-art">
              <button className="sham-winter-tree" type="button" aria-label={isArabic ? 'افتح مفاجأة شجرة شام' : 'Open the Sham tree surprise'} onClick={() => setGiftOpen(true)}>
                <span className="sham-winter-tree-star">✦</span><span className="sham-winter-tree-layer tree-layer-one" /><span className="sham-winter-tree-layer tree-layer-two" /><span className="sham-winter-tree-layer tree-layer-three" /><span className="sham-winter-tree-trunk" />
                <span className="sham-winter-tree-bauble bauble-one" /><span className="sham-winter-tree-bauble bauble-two" /><span className="sham-winter-tree-bauble bauble-three" /><span className="sham-winter-tree-bauble bauble-four" />
                <span className="sham-winter-tree-gift tree-gift-one" /><span className="sham-winter-tree-gift tree-gift-two" /><span className="sham-winter-tree-label">{isArabic ? 'مفاجأة شام' : 'SHAM SURPRISE'}</span>
              </button>
              <div className="sham-winter-orbit sham-winter-orbit-one" />
              <div className="sham-winter-orbit sham-winter-orbit-two" />
              <div className="sham-winter-star sham-winter-star-one">✦</div>
              <div className="sham-winter-star sham-winter-star-two">✧</div>
              <svg className="sham-winter-still-life" viewBox="0 0 520 360" role="img" aria-label="">
                <defs>
                  <linearGradient id="shamBottleGlass" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f8e6b7" stopOpacity=".96" />
                    <stop offset=".34" stopColor="#b28b45" stopOpacity=".95" />
                    <stop offset=".72" stopColor="#5e4322" stopOpacity=".98" />
                    <stop offset="1" stopColor="#f2d99b" stopOpacity=".9" />
                  </linearGradient>
                  <linearGradient id="shamBottleLabel" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f9efd8" />
                    <stop offset="1" stopColor="#d6bd86" />
                  </linearGradient>
                  <linearGradient id="shamGift" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#315d48" />
                    <stop offset="1" stopColor="#102e25" />
                  </linearGradient>
                  <filter id="shamBottleShadow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="13" />
                  </filter>
                </defs>
                <ellipse cx="264" cy="316" rx="168" ry="21" fill="#020d09" opacity=".55" filter="url(#shamBottleShadow)" />
                <path d="M92 248 C48 205 65 151 112 126 C91 172 105 202 132 218 C118 229 106 239 92 248Z" fill="#426c50" opacity=".85" />
                <path d="M110 259 C66 255 39 224 42 190 C72 212 98 211 126 202 C122 224 117 244 110 259Z" fill="#234b39" />
                <path d="M392 239 C447 207 457 160 426 124 C430 174 403 199 368 211 C376 224 384 233 392 239Z" fill="#426c50" opacity=".85" />
                <path d="M398 258 C451 256 477 226 474 191 C447 214 418 215 382 205 C387 225 392 244 398 258Z" fill="#234b39" />
                <g transform="translate(0 4)">
                  <rect x="227" y="55" width="76" height="36" rx="7" fill="#b9954c" stroke="#f7df9d" strokeWidth="2" />
                  <path d="M236 54V39 Q236 31 244 31H286Q294 31 294 39V54" fill="#d9c08a" stroke="#f7df9d" strokeWidth="2" />
                  <path d="M209 91 Q209 78 223 78H307Q321 78 321 91L338 276Q339 296 319 296H211Q191 296 192 276Z" fill="url(#shamBottleGlass)" stroke="#f5dfae" strokeWidth="3" />
                  <path d="M219 101H311" stroke="#fff1cb" strokeWidth="2" opacity=".6" />
                  <path d="M207 124 Q264 111 322 124L333 257 Q264 268 197 257Z" fill="#7b542c" opacity=".28" />
                  <rect x="212" y="169" width="106" height="74" rx="3" fill="url(#shamBottleLabel)" stroke="#f9edcf" strokeWidth="1.5" />
                  <text x="265" y="198" textAnchor="middle" fill="#27392c" fontSize="15" fontFamily="Georgia,serif" letterSpacing="2">SHAM</text>
                  <path d="M238 208H292" stroke="#9b7c45" strokeWidth="1" />
                  <text x="265" y="226" textAnchor="middle" fill="#5c4a2b" fontSize="8" letterSpacing="2">WINTER EDITION</text>
                  <path d="M224 100Q214 181 220 258" stroke="#fff7e3" strokeWidth="4" opacity=".28" fill="none" />
                </g>
                <g transform="translate(346 224)">
                  <path d="M0 27H91V105H0Z" fill="url(#shamGift)" stroke="#cda85c" strokeWidth="2" />
                  <path d="M-5 17H96V35H-5Z" fill="#d6b66a" stroke="#f3dda5" strokeWidth="1.5" />
                  <path d="M39 18V105" stroke="#d6b66a" strokeWidth="12" />
                  <path d="M43 18C5 4 8-16 28-13C42-11 45 4 43 18Z" fill="none" stroke="#ead49d" strokeWidth="5" />
                  <path d="M45 18C83 4 80-16 60-13C46-11 43 4 45 18Z" fill="none" stroke="#ead49d" strokeWidth="5" />
                </g>
                <g fill="#d9bd78">
                  <circle cx="155" cy="91" r="4" /><circle cx="383" cy="93" r="3" />
                  <circle cx="133" cy="285" r="3" /><circle cx="428" cy="291" r="4" />
                </g>
                <g stroke="#e4cc91" strokeWidth="1.5" opacity=".75">
                  <path d="M162 54V70M154 62H170M374 50V66M366 58H382M116 112V124M110 118H122" />
                </g>
              </svg>
              <div className="sham-winter-art-caption">
                <span>{isArabic ? 'اصنع لحظتك العطرية' : 'MAKE IT A FRAGRANT MOMENT'}</span>
                <Sparkles size={13} />
              </div>
            </div>
            <div className="sham-winter-bottom-line" />
          </div>
        </div>
      )}

      {giftOpen && (
        <div className="sham-winter-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setGiftOpen(false);
        }}>
          <div className="sham-winter-modal" role="dialog" aria-modal="true" aria-labelledby="sham-winter-gift-title" dir={isArabic ? 'rtl' : 'ltr'}>
            <button className="sham-winter-modal-close" type="button" onClick={() => setGiftOpen(false)} aria-label={isArabic ? 'إغلاق' : 'Close'}>
              <X size={18} />
            </button>
            <div className="sham-winter-modal-icon"><Gift size={32} /></div>
            <span className="sham-winter-modal-eyebrow">{isArabic ? 'هدية صغيرة من شام' : 'A little gift from Sham'}</span>
            <h3 id="sham-winter-gift-title">{isArabic ? 'هدية شام لك' : 'A gift from Sham'}</h3>
            <p>
              {isArabic
                ? 'هدية شام هي مساحة تكتشف فيها عطرك القادم. ابدأ من النوتات التي تحبها، أو افتح المعمل وصمّم طابعك العطري الخاص.'
                : 'Your Sham gift is a moment to discover your next fragrance. Explore the notes you love or create your own scent in the lab.'}
            </p>
            <div className="sham-winter-modal-actions">
              <button className="sham-winter-primary" type="button" onClick={() => navigate('world_perfumes')}>
                {isArabic ? 'اكتشف العطور' : 'Discover fragrances'}
                <ArrowLeft size={15} aria-hidden="true" />
              </button>
              <button className="sham-winter-secondary" type="button" onClick={() => navigate('concentration')}>
                <FlaskConical size={15} aria-hidden="true" />
                {isArabic ? 'ادخل معمل شام' : 'Open the lab'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
