import React, { useState, useEffect } from 'react';
import { Cookie, ShieldCheck, X, Settings } from 'lucide-react';
import { SupportedLanguage } from '../types/i18n';
import { isRTL } from '../لغات/localizedContent';
import { LText, makeT } from '../لغات/localize';
import { INSIGHTS_CONSENT_VERSION } from '../utils/visitorInsights';

const S: Record<string, LText> = {
  banner_title: {
    ar: 'نحن نحترم خصوصيتك 🍪',
    en: 'We respect your privacy 🍪',
    fr: 'Nous respectons votre vie privée 🍪',
    es: 'Respetamos tu privacidad 🍪',
    de: 'Wir respektieren Ihre Privatsphäre 🍪',
  },
  // The short text names both choices; the full text is one tap away and always open under «تخصيص».
  banner_short: {
    ar: 'الضروري شغّال دايمًا. «قبول الكل» يسمح لنا كمان نسجّل تفاعلك ونحلّله عشان نرشّحلك عطور على ذوقك.',
    en: 'Essentials are always on. “Accept All” also lets us record and analyse how you use Sham, to suggest perfumes for your taste.',
    fr: 'L’essentiel est toujours actif. « Tout accepter » nous permet aussi d’enregistrer et d’analyser votre utilisation pour vous suggérer des parfums.',
    es: 'Lo esencial siempre está activo. «Aceptar todo» también nos permite registrar y analizar tu uso para sugerirte perfumes.',
    de: 'Notwendiges ist immer aktiv. „Alle akzeptieren“ erlaubt uns auch, Ihre Nutzung zu erfassen und zu analysieren, um Düfte vorzuschlagen.',
  },
  details: { ar: 'اقرأ التفاصيل', en: 'Read the details', fr: 'Lire les détails', es: 'Leer los detalles', de: 'Details lesen' },
  close: { ar: 'إغلاق', en: 'Close', fr: 'Fermer', es: 'Cerrar', de: 'Schließen' },
  banner_msg: {
    ar: 'نستخدم الضروري بس لتشغيل المنصة. ولو وافقت على «التحليل»، بنسجّل تفاعلك مع المنصة (الأقسام والمنتجات اللي بتشوفها، بحثك، أسئلتك لشاهين، السلة والطلب) ونحلّله عشان نفهم ذوقك وذوق كل بلد — وفي المقابل بنرشّحلك عطور على ذوقك من اللي شفته. البيانات دي ملك إدارة شام وحدها: مابنبيعهاش ولا بنشاركها، ومافيهاش مفاتيح ولا كلمات سر ولا أرقام بطاقات، وتقدر تسحب موافقتك وتتمسح في أي وقت.',
    en: 'We use only what is essential to run the platform. If you accept “Analytics”, we record how you use the platform (sections and products you view, your searches, your questions to Shaheen, cart and orders) and analyse it to understand your taste and each country’s — and in return we suggest perfumes for your taste from what you viewed. This data belongs to Sham’s administration alone: never sold or shared, never containing keys, passwords or card numbers, and you can withdraw and have it erased at any time.',
    fr: 'Essentiels uniquement. Si vous acceptez « Analyse », nous enregistrons et analysons votre utilisation de la plateforme (pages, produits, recherches, questions, panier) pour comprendre vos goûts — et vous suggérer des parfums à votre goût. Données réservées à l’administration de Sham, jamais vendues ; retrait et effacement à tout moment.',
    es: 'Solo lo esencial. Si aceptas «Análisis», registramos y analizamos tu uso de la plataforma (secciones, productos, búsquedas, preguntas, carrito) para entender tus gustos — y sugerirte perfumes a tu gusto. Datos solo para la administración de Sham, nunca vendidos; puedes retirarlo y borrarlo cuando quieras.',
    de: 'Nur das Notwendige. Wenn Sie „Analyse“ zustimmen, erfassen und analysieren wir Ihre Nutzung (Bereiche, Produkte, Suchen, Fragen, Warenkorb), um Ihren Geschmack zu verstehen — und Ihnen passende Düfte vorzuschlagen. Nur für die Sham-Verwaltung, nie verkauft; Widerruf und Löschung jederzeit.',
  },
  accept_all: { ar: 'قبول الكل', en: 'Accept All', fr: 'Tout accepter', es: 'Aceptar todo', de: 'Alle akzeptieren' },
  reject_all: { ar: 'رفض غير الضروري', en: 'Reject Non-Essential', fr: 'Refuser', es: 'Rechazar', de: 'Ablehnen' },
  // #410: the footer used to mix Arabic and English in every language.
  record_note: { ar: 'اختيارك محفوظ في متصفحك بتاريخه ووقته', en: 'Your choice is saved in your browser with its date and time', fr: 'Votre choix est enregistré dans votre navigateur avec sa date et son heure', es: 'Tu elección se guarda en tu navegador con fecha y hora', de: 'Ihre Wahl wird mit Datum und Uhrzeit in Ihrem Browser gespeichert' },
  no_trackers: { ar: 'بدون أي تتبع خارجي', en: 'Zero third-party trackers', fr: 'Aucun traceur tiers', es: 'Sin rastreadores de terceros', de: 'Keine Tracker von Dritten' },
  customize: { ar: 'تخصيص', en: 'Customize', fr: 'Personnaliser', es: 'Personalizar', de: 'Anpassen' },
  save: { ar: 'حفظ اختياري', en: 'Save Preferences', fr: 'Enregistrer', es: 'Guardar', de: 'Speichern' },
  essential: { ar: 'ضروري (دائمًا نشط)', en: 'Essential (always on)', fr: 'Essentiel', es: 'Esencial', de: 'Essentiell' },
  analytics: { ar: 'التحليل (فهم ذوقك وتحسين المنصة)', en: 'Analytics (understanding your taste)', fr: 'Analyse', es: 'Análisis', de: 'Analyse' },
  marketing: { ar: 'تسويقي (لا نستخدمه حاليًا)', en: 'Marketing (not used)', fr: 'Marketing', es: 'Marketing', de: 'Marketing' },
  policy_link: { ar: 'سياسة الكوكيز', en: 'Cookie Policy', fr: 'Politique cookies', es: 'Política cookies', de: 'Cookie-Richtlinie' },
};

export type ConsentChoice = {
  essential: true;
  analytics: boolean;
  marketing: boolean;
  timestamp: string;
  version: string;
};

const CONSENT_KEY = 'sham_cookie_consent_v1';
// 1.1: «التحليل» now studies how each visitor uses the platform (src/utils/visitorInsights.ts) — asked again.
const CONSENT_VERSION = INSIGHTS_CONSENT_VERSION;

export function getConsent(): ConsentChoice | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.version !== CONSENT_VERSION) return null;
    return parsed;
  } catch { return null; }
}

export function saveConsent(choice: Omit<ConsentChoice, 'timestamp' | 'version' | 'essential'> & Partial<Pick<ConsentChoice,'essential'>>) {
  const full: ConsentChoice = { essential: true, analytics: !!choice.analytics, marketing: !!choice.marketing, timestamp: new Date().toISOString(), version: CONSENT_VERSION };
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify(full)); } catch {}
  window.dispatchEvent(new CustomEvent('cookie-consent-updated', { detail: full }));
  return full;
}

export const CookieConsent: React.FC<{ currentLang?: SupportedLanguage; onOpenPolicy?: () => void }> = ({ currentLang = 'ar', onOpenPolicy }) => {
  const rtl = isRTL(currentLang);
  const L = makeT(currentLang, S);
  const [visible, setVisible] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const existing = getConsent();
    if (!existing) {
      const t = setTimeout(() => setVisible(true), 1200);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    const handler = () => setVisible(false);
    window.addEventListener('cookie-consent-updated', handler);
    window.addEventListener('open-cookie-settings', () => { setVisible(true); setShowCustomize(true); });
    return () => { window.removeEventListener('cookie-consent-updated', handler); };
  }, []);

  // P0.1: mark the page while the bar is open so index.css can lift the floating launchers above it
  // (the bar spans the bottom edge on small/medium screens and would cover them).
  useEffect(() => {
    document.documentElement.classList.toggle('cookie-consent-open', visible);
    return () => { document.documentElement.classList.remove('cookie-consent-open'); };
  }, [visible]);

  if (!visible) return null;

  const handleAcceptAll = () => { saveConsent({ analytics: true, marketing: true }); setVisible(false); };
  const handleRejectAll = () => { saveConsent({ analytics: false, marketing: false }); setVisible(false); };
  const handleSaveCustom = () => { saveConsent({ analytics, marketing }); setVisible(false); };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[90] p-2.5 sm:p-3.5 flex justify-center pointer-events-none" dir={rtl ? 'rtl' : 'ltr'}>
      <div className="pointer-events-auto w-full max-w-3xl bg-[#120e0b]/95 text-[#f4ece2] backdrop-blur-md rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.85)] border border-[#2a211b] overflow-hidden animate-in slide-in-from-bottom-2">
        <div className="p-3 sm:p-4 flex gap-3">
          <div className="shrink-0 w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center hidden sm:flex">
            <Cookie className="w-4 h-4 text-amber-400" />
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-bold text-[#f4ece2] text-xs sm:text-sm flex items-center gap-2">
                <Cookie className="w-4 h-4 sm:hidden text-amber-400" />
                {L('banner_title')}
              </h3>
              <button onClick={() => setVisible(false)} aria-label={L('close')} className="-m-2 flex h-10 w-10 items-center justify-center text-[#a39787] hover:text-[#f4ece2] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-[#c8bcb0] leading-relaxed">
              {showDetails || showCustomize ? L('banner_msg') : L('banner_short')}{' '}
              {!showDetails && !showCustomize && (
                <button type="button" onClick={() => setShowDetails(true)} className="me-2 text-amber-400 hover:text-amber-300 underline font-semibold cursor-pointer">{L('details')}</button>
              )}
              {onOpenPolicy && (
                <button onClick={onOpenPolicy} className="text-amber-400 hover:text-amber-300 underline font-semibold cursor-pointer">{L('policy_link')}</button>
              )}
            </p>

            {showCustomize && (
              <div className="pt-2 space-y-2 bg-[#1a1410] rounded-xl p-3 border border-[#2a211b] text-[#e7ddd1]">
                <label className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2"><ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />{L('essential')}</span>
                  <input type="checkbox" checked disabled className="rounded" />
                </label>
                <label className="flex items-center justify-between text-xs">
                  <span>{L('analytics')}</span>
                  <input type="checkbox" checked={analytics} onChange={e => setAnalytics(e.target.checked)} className="rounded text-amber-500" />
                </label>
                <label className="flex items-center justify-between text-xs">
                  <span>{L('marketing')}</span>
                  <input type="checkbox" checked={marketing} onChange={e => setMarketing(e.target.checked)} className="rounded text-amber-500" />
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button onClick={handleAcceptAll} className="sham-bone-pill min-h-10 px-4 rounded-full text-xs font-extrabold transition cursor-pointer">
                {L('accept_all')}
              </button>
              <button onClick={handleRejectAll} className="min-h-10 px-4 bg-[#1b1510] hover:bg-[#241c15] text-[#e7ddd1] border border-[#3a2e25] rounded-full text-xs font-semibold transition cursor-pointer">
                {L('reject_all')}
              </button>
              {!showCustomize ? (
                <button onClick={() => setShowCustomize(true)} className="min-h-10 px-3 text-xs text-[#c8bcb0] hover:text-[#f4ece2] flex items-center gap-1 cursor-pointer">
                  <Settings className="w-3.5 h-3.5" /> {L('customize')}
                </button>
              ) : (
                <button onClick={handleSaveCustom} className="min-h-10 px-4 bg-[#ff5a1f] hover:bg-amber-500 text-[#0b0907] rounded-full text-xs font-extrabold transition cursor-pointer">
                  {L('save')}
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="hidden sm:flex px-4 py-1.5 bg-[#0b0907]/90 border-t border-[#2a211b] text-[10px] text-[#a39787] items-center justify-between">
          <span>{L('record_note')}</span>
          <span className="text-emerald-400/90">{L('no_trackers')}</span>
        </div>
      </div>
    </div>
  );
};

export default CookieConsent;
