import { popBelongsToCheckout } from './utils/checkoutHistory';
import { initialHistoryStack, pushHistoryTab, syncHistoryStackOnPop } from './utils/navHistoryStack';
import { appHashRoute } from './utils/appHashRoute';
import { setInsightsContext, trackInsight } from './utils/insightsTracker';
import { isVerifiedCustomer } from './utils/paymentAccess';
import { BookLibrary } from './library/BookLibrary';
import React, { useState, useEffect, Suspense, useCallback, useRef, lazy } from 'react';
import { Header } from './components/Header';
import { ToastNotification } from './components/ToastNotification';
import { Hero } from './components/Hero';
import { HomeStart, PerfumePath } from './components/HomeStart';
import { ToolNotice } from './components/ToolNotice';
import { FORMULATION_TABS, isKnownTab } from './utils/siteTabs';
import { VisitorLocalDashboard } from './components/VisitorLocalDashboard';
import { WorldPerfumesLibrary, worldPerfumeStudyDisclaimer, worldPerfumeStudyTitle } from './components/WorldPerfumesLibrary';
import { PerfumerAIChatbot } from './components/PerfumerAIChatbot';
import { FloatingDockManager } from './components/FloatingDock';
import { Footer } from './components/Footer';
import { TopPromoHub } from './components/TopPromoHub';
import { WinterCelebration } from './components/WinterCelebration';
import { CookieConsent } from './components/CookieConsent';
import { ClockToolsProvider } from './components/clock/ClockTools';
import { NavigationBreadcrumbs } from './components/NavigationBreadcrumbs';
// «جديد من جوجل استوديو»: the designer lab, its AR/3D simulators and the crystal flacon studio.
// Loaded on their own (three.js is heavy) so the rest of the site is not slowed down.
const PerfumerDesignerLab = lazy(() => import('./components/PerfumerDesignerLab').then((m) => ({ default: m.PerfumerDesignerLab })));
const PerfumerAnalytics = lazy(() => import('./components/PerfumerAnalytics').then((m) => ({ default: m.PerfumerAnalytics })));
const PerfumeAtlasMap = lazy(() => import('./components/PerfumeAtlasMap').then((m) => ({ default: m.PerfumeAtlasMap })));
const PerfumerAtelierGame = lazy(() => import('./components/PerfumerAtelierGame').then((m) => ({ default: m.PerfumerAtelierGame })));
const StudioVoiceHub = lazy(() => import('./components/StudioVoiceHub').then((m) => ({ default: m.StudioVoiceHub })));
const ThreePerfumeStudio = lazy(() => import('./components/ThreePerfumeStudio').then((m) => ({ default: m.ThreePerfumeStudio })));
const WorldPerfumeNews = lazy(() => import('./components/WorldPerfumeNews').then((m) => ({ default: m.WorldPerfumeNews })));
import { ShamAssistant } from './assistant/ShamAssistant';
import SpecialistsHub from './components/SpecialistsHub';
import { trackPlatformVisit } from './utils/visitTracker';
import { useSeo } from './hooks/useSeo';
import {
  FormulationState,
  CostingState,
  PyramidNote,
  SavedFormula,
} from './types/perfume';
import { UserDetailedAddress } from './types/address';
import {
  CURATED_FORMULA_PRESETS,
} from './data/presets';
import { WorldPerfumeRecipe } from './data/worldPerfumes';
import { calculatePerfumeFormulation } from './utils/calculations';
import { loadSavedFormulas, persistSavedFormulas, restoreSavedFormula, SAVED_FORMULAS_STORAGE_KEY, snapshotSavedFormula } from './utils/formulaPersistence';
import type { AlcoholDilutionSettings, FragranceProject, MacerationVessel, ProjectIngredient } from './types/fragranceProject';
import {
  ACTIVE_PROJECT_STORAGE_KEY,
  PROJECTS_STORAGE_KEY,
  addProjectIngredient,
  archiveProject,
  createFragranceProject,
  deleteArchivedProject,
  duplicateProject,
  importLegacyFormulas,
  loadProjects,
  mergeImportedProjects,
  persistProjects,
  restoreArchivedProject,
  restoreProjectVersion,
  snapshotProject,
  toggleProjectFavoriteMaterial,
  updateProjectCosting,
  updateProjectWorkbench,
} from './utils/fragranceProjects';
import {
  DEFAULT_ALCOHOL_DILUTION_SETTINGS,
  isValidAlcoholDilutionSettings,
  isValidCostingState,
  loadStandaloneAlcoholDilution,
  loadStandaloneCosting,
  persistStandaloneAlcoholDilution,
  persistStandaloneCosting,
} from './utils/labSettings';
import { ExtractedAIPerfume } from './utils/aiFormulaExtractor';
import type { ShaheenTool, ToolLink } from './utils/shaheenTools';
import { SupportedLanguage, SUPPORTED_LANGUAGES } from './types/i18n';
import { getInitialLanguage, saveLanguage } from './لغات/i18n';
import { loadAiPack } from './لغات/aiPackLoader';
import { LanguageProvider } from './context/LanguageContext';
import { LText, makeT, fmt, pickArEn } from './لغات/localize';
import {
  UserEnvironmentProfile,
  getInitialUserEnvironment,
  alignEnvironmentToCountry,
} from './utils/environmentAdapter';
import { followEntryCountry, setStoreCountry, useStoreCountry } from './utils/storeCheckout';
import { loadDetailedAddress } from './utils/addressStorage';
import {
  detectEntryLanguageAsync,
  watchEntryCountry,
  forceRedetectLocation,
  USER_LANGUAGE_MANUAL_OVERRIDE_KEY,
  LANGUAGE_PICKED_AT_KEY,
  saveUserCountryCode,
} from './utils/geoDetector';
import { UserProfile } from './types/auth';
import { getCurrentUserSession, logoutUser } from './utils/authStorage';
import { decodeFormulaPayload } from './utils/formulaShare';
import { Check, X, BookmarkPlus, Loader2 } from 'lucide-react';
import { LOAD_FORMULA_EVENT, syncRecipeToAccount, trackLearning, type SharedFormula } from './community/sync';
import { getSessionToken } from './community/api';
import { profileFromMember, saveCurrentUserProfile } from './utils/authStorage';
import { useSessionPick } from './community/session';
import { ErrorBoundary, lazyWithReload } from './utils/lazyRetry';
import { formulaDraft, SHARE_SECTIONS } from './community/share';
import { ClockCalculatorLoading, ENGINEERING_WINDOW_ID, type ClockCalculatorState } from './components/clock/ClockCalculatorLauncher';

// «مجتمع شام» (social, messenger, member and merchant portals): its own bundle, loaded on the first #community visit.
// Screens that open on their own tab: split out of the first download, so the home page a visitor lands on does
// not carry the calculators, the libraries, the store and the studio. `lazyWithReload` retries a failed chunk the
// same way the admin screens do (src/utils/lazyRetry.ts).
const UserProfilePage = lazyWithReload(() => import('./components/UserProfilePage').then((m) => ({ default: m.UserProfilePage })));
const Storefront = lazyWithReload(() => import('./components/Storefront').then((m) => ({ default: m.Storefront })));
const ProductDetail = lazyWithReload(() => import('./components/ProductDetail').then((m) => ({ default: m.ProductDetail })));
const ConcentrationCalculator = lazyWithReload(() => import('./components/ConcentrationCalculator').then((m) => ({ default: m.ConcentrationCalculator })));
const PyramidCalculator = lazyWithReload(() => import('./components/PyramidCalculator').then((m) => ({ default: m.PyramidCalculator })));
const AlcoholDilutionCalculator = lazyWithReload(() => import('./components/AlcoholDilutionCalculator').then((m) => ({ default: m.AlcoholDilutionCalculator })));
const CostCalculator = lazyWithReload(() => import('./components/CostCalculator').then((m) => ({ default: m.CostCalculator })));
const FormulaLibrary = lazyWithReload(() => import('./components/FormulaLibrary').then((m) => ({ default: m.FormulaLibrary })));
const ProjectStudio = lazyWithReload(() => import('./components/ProjectStudio').then((m) => ({ default: m.ProjectStudio })));
const MoleculeStudio = lazyWithReload(() => import('./components/MoleculeStudio').then((m) => ({ default: m.MoleculeStudio })));
const RawMaterialsEncyclopedia = lazyWithReload(() => import('./components/RawMaterialsEncyclopedia').then((m) => ({ default: m.RawMaterialsEncyclopedia })));
const AgingAndFixativesGuide = lazyWithReload(() => import('./components/AgingAndFixativesGuide').then((m) => ({ default: m.AgingAndFixativesGuide })));
// «مدرسة شام للعطور»: منهج تعليمي وتدريبي كامل، بيتحمّل لوحده عشان ميأثرش على أول تحميل للموقع.
const PerfumeAcademy = lazyWithReload(() => import('./academy/PerfumeAcademy').then((m) => ({ default: m.PerfumeAcademy })));
const MacerationTimeSimulator = lazyWithReload(() => import('./components/MacerationTimeSimulator').then((m) => ({ default: m.MacerationTimeSimulator })));
const ManufacturingSpecSheet = lazyWithReload(() => import('./components/ManufacturingSpecSheet').then((m) => ({ default: m.ManufacturingSpecSheet })));
const PerfumerMasterLabView = lazyWithReload(() => import('./components/PerfumerMasterLabView').then((m) => ({ default: m.PerfumerMasterLabView })));
const LocalizedNumberInput = lazyWithReload(() => import('./components/LocalizedNumberInput').then((m) => ({ default: m.LocalizedNumberInput })));
const CountryAndAddressModal = lazyWithReload(() => import('./components/CountryAndAddressModal').then((m) => ({ default: m.CountryAndAddressModal })));
const AuthModal = lazyWithReload(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const DataPrivacyModal = lazyWithReload(() => import('./components/DataPrivacyModal').then((m) => ({ default: m.DataPrivacyModal })));
const LegalCenter = lazyWithReload(() => import('./components/LegalCenter').then((m) => ({ default: m.LegalCenter })));
const CommunityShareBar = lazyWithReload(() => import('./components/CommunityShareBar').then((m) => ({ default: m.CommunityShareBar })));
const CommunityApp = lazyWithReload(() => import('./community/CommunityApp'));
/** Sections whose result is the site's current perfume formula (the share bar offers it as a recipe card). */
const FORMULA_SHARE_TABS = new Set(['concentration', 'pyramid', 'molecule_studio', 'maceration_simulator']);
const CosmeticsHub = lazyWithReload(() => import('./components/CosmeticsHub'));
// «جديد من جوجل استوديو»: استوديو التجميل المتقدم — وضع إضافي جنب المصنع الموجود، بيفضل الاثنان متاحين.
const CosmeticsStudio = lazyWithReload(() => import('./components/CosmeticsStudio').then((m) => ({ default: m.CosmeticsStudio })));
const DesignersStudio = lazyWithReload(() => import('./components/DesignersStudio'));
const IslamicLibrary = lazyWithReload(() => import('./library/islamic/IslamicLibrary'));
// «ذكاء التركيبات» (المرحلة4): تدقيق التركيبة وتكلفتها وتخطيط الدفعة — شاشة مستقلة تتحمّل وحدها.
const FormulaIntelligence = lazyWithReload(() => import('./components/FormulaIntelligence').then((m) => ({ default: m.FormulaIntelligence })));
// «مساحة شاهين»: the general assistant (loaded only when opened — its document and code tools are heavy).
const ShaheenWorkspace = lazyWithReload(() => import('./workspace/ShaheenWorkspace'));
const EngineeringCalculator = lazyWithReload(() => import('./components/EngineeringCalculator'));
const DeveloperLevel = lazyWithReload(() => import('./components/DeveloperLevel').then((m) => ({ default: m.DeveloperLevel })));
// «المزيد» carries the older home showcase and its ~3 MB of card texts, so none of it is in the first download.
const HomeHub = lazyWithReload(() => import('./components/HomeHub').then((m) => ({ default: m.HomeHub })));
const SectionsGateway = lazyWithReload(() => import('./components/SectionsGateway').then((m) => ({ default: m.SectionsGateway })));
const MorePage = lazyWithReload(() => import('./components/MorePage').then((m) => ({ default: m.MorePage })));
const SourcesAndLimits = lazyWithReload(() => import('./components/SourcesAndLimits').then((m) => ({ default: m.SourcesAndLimits })));
const SectionStageHeader = lazyWithReload(() => import('./components/SectionStageHeader').then((m) => ({ default: m.SectionStageHeader })));

const LOCAL_STORAGE_KEY = SAVED_FORMULAS_STORAGE_KEY;

const makeDefaultStandaloneCosting = (currency: string): CostingState => ({
  oilCostPerKg: 650,
  alcoholCostPerLiter: 35,
  bottleUnitCost: 18,
  packagingUnitCost: 12,
  laborAndOverheadPerUnit: 6,
  batchSize: 50,
  targetMarginPercent: 80,
  currency: /^[A-Z]{3}$/.test(currency) ? currency : 'EGP',
});
const normalizeMacerationDuration = (days: number | undefined): number => {
  const safeDays = typeof days === 'number' && Number.isFinite(days) ? Math.round(days) : 30;
  return Math.max(1, Math.min(365, safeDays));
};

const S = {
  toast_shared_loaded: {
    ar: '✨ تم فتح تركيبة العطر المشاركة: «{title}» في حاسبة المعمل وبطاقة المواصفات!',
    en: '✨ Shared fragrance formula loaded: «{title}» into lab calculator & spec sheet!',
    fr: '✨ Formule partagée chargée : « {title} » dans le calculateur et la fiche !',
    es: '✨ ¡Fórmula compartida cargada: «{title}» en la calculadora y ficha técnica!',
    it: '✨ Formula condivisa caricata: «{title}» nel calcolatore e nella scheda!',
    de: '✨ Geteilte Formel geladen: „{title}“ im Rechner & Datenblatt!',
    ru: '✨ Загружена полученная формула: «{title}» в калькулятор и техкарту!',
    zh: '✨ 已加载共享香水配方：「{title}」至实验室计算器与规格单！',
    tr: '✨ Paylaşılan formül yüklendi: «{title}» hesaplayıcıya ve teknik karta!',
    fa: '✨ فرمول اشتراک‌گذاری شده «{title}» در ماشین‌حساب و کارت مشخصات بارگذاری شد!',
  },
  toast_home_back: { ar: 'أنت الآن في الصفحة الرئيسية. اضغط زر الرجوع مجدداً لمغادرة المنصة.', en: 'You are on the home page. Press back again to leave the platform.', fr: 'Vous êtes sur l’accueil. Appuyez à nouveau sur retour pour quitter.', es: 'Estás en el inicio. Pulsa atrás de nuevo para salir.', it: 'Sei nella home. Premi di nuovo indietro per uscire.', de: 'Sie sind auf der Startseite. Drücken Sie erneut „Zurück“, um zu verlassen.', ru: 'Вы на главной странице. Нажмите «Назад» ещё раз, чтобы выйти.', zh: '您正在首页。再次点击返回即可离开平台。', tr: 'Ana sayfadasınız. Ayrılmak için geriye tekrar basın.', fa: 'شما در صفحه اصلی هستید. برای خروج دوباره دکمه بازگشت را بزنید.' },
  toast_lang_tpl: { ar: '🌐 تم تغيير لغة المنصة بنجاح إلى: {flag} «{native}» ({dir})', en: '🌐 Platform language changed to: {flag} «{native}» ({dir})', fr: '🌐 Langue changée : {flag} « {native} » ({dir})', es: '🌐 Idioma cambiado a: {flag} «{native}» ({dir})', it: '🌐 Lingua cambiata: {flag} «{native}» ({dir})', de: '🌐 Sprache geändert: {flag} „{native}“ ({dir})', ru: '🌐 Язык платформы изменён: {flag} «{native}» ({dir})', zh: '🌐 平台语言已切换为：{flag}「{native}」（{dir}）', tr: '🌐 Dil değiştirildi: {flag} «{native}» ({dir})', fa: '🌐 زبان پلتفرم به {flag} «{native}» ({dir}) تغییر کرد', is: '🌐 Tungumáli vettvangsins var breytt í: {flag} „{native}“ ({dir})', sq: '🌐 Gjuha e platformës u ndryshua në: {flag} «{native}» ({dir})', ps: '🌐 د پلیټفارم ژبه بدله شوه: {flag} «{native}» ({dir})' },
  toast_geo_tpl: { ar: '📍 تم تحديد موقعك: {flag} {country} — لغة المنصة: {lang}', en: '📍 Location detected: {flag} {country} — Platform language: {lang}', fr: '📍 Position détectée : {flag} {country} — Langue : {lang}', es: '📍 Ubicación detectada: {flag} {country} — Idioma: {lang}', it: '📍 Posizione rilevata: {flag} {country} — Lingua: {lang}', de: '📍 Standort erkannt: {flag} {country} — Sprache: {lang}', ru: '📍 Ваше местоположение: {flag} {country} — Язык: {lang}', zh: '📍 已检测到您的位置：{flag} {country} — 平台语言：{lang}', tr: '📍 Konum algılandı: {flag} {country} — Dil: {lang}', fa: '📍 موقعیت شما شناسایی شد: {flag} {country} — زبان پلتفرم: {lang}', is: '📍 Staðsetning greind: {flag} {country} — tungumál vettvangs: {lang}', sq: '📍 Vendndodhja u zbulua: {flag} {country} — gjuha e platformës: {lang}', ps: '📍 ځای وپېژندل شو: {flag} {country} — د پلیټفارم ژبه: {lang}' },
  toast_env_tpl: { ar: '🌍 تم ضبط بلد المعمل: {flag} «{country}» وعملة {currency}!', en: '🌍 Lab country set: {flag} «{country}» with currency {currency}!', fr: '🌍 Pays du laboratoire : {flag} « {country} », devise {currency} !', es: '🌍 País del laboratorio: {flag} «{country}», moneda {currency}!', it: '🌍 Paese del laboratorio: {flag} «{country}», valuta {currency}!', de: '🌍 Laberland festgelegt: {flag} „{country}“, Währung {currency}!', ru: '🌍 Страна лаборатории: {flag} «{country}», валюта {currency}!', zh: '🌍 实验室国家已设置：{flag}「{country}」，货币 {currency}！', tr: '🌍 Laboratuvar ülkesi: {flag} «{country}», para birimi {currency}!', fa: '🌍 کشور آزمایشگاه تنظیم شد: {flag} «{country}» با ارز {currency}!' },
  toast_welcome_tpl: { ar: '👤 مرحباً بك يا {name} في معملك الخاص!', en: '👤 Welcome {name} to your private lab!', fr: '👤 Bienvenue {name} dans votre laboratoire !', es: '👤 ¡Bienvenido {name} a tu laboratorio!', it: '👤 Benvenuto {name} nel tuo laboratorio!', de: '👤 Willkommen {name} in Ihrem Labor!', ru: '👤 Добро пожаловать, {name}, в вашу лабораторию!', zh: '👤 欢迎 {name} 来到您的私人实验室！', tr: '👤 {name}, özel laboratuvarınıza hoş geldiniz!', fa: '👤 {name} عزیز، به آزمایشگاه شخصی‌تان خوش آمدید!' },
  toast_logout: { ar: '👋 تم تسجيل الخروج بنجاح', en: '👋 Logged out successfully', fr: '👋 Déconnecté avec succès', es: '👋 Sesión cerrada con éxito', it: '👋 Disconnesso con successo', de: '👋 Erfolgreich abgemeldet', ru: '👋 Вы вышли из аккаунта', zh: '👋 已成功退出登录', tr: '👋 Başarıyla çıkış yapıldı', fa: '👋 با موفقیت از حساب خارج شدید' },
  toast_wiped: { ar: '🛡️ تم مسح كافة بياناتك وسجلاتك الشخصية نهائياً بنجاح (GDPR Cleared)', en: '🛡️ All your personal data and records permanently wiped (GDPR Cleared)', fr: '🛡️ Toutes vos données ont été effacées (RGPD)', es: '🛡️ Todos tus datos han sido borrados (GDPR)', it: '🛡️ Tutti i tuoi dati sono stati cancellati (GDPR)', de: '🛡️ Alle Ihre Daten wurden endgültig gelöscht (DSGVO)', ru: '🛡️ Все ваши данные окончательно удалены (GDPR)', zh: '🛡️ 您的所有个人数据已彻底清除（GDPR）', tr: '🛡️ Tüm verileriniz kalıcı olarak silindi (GDPR)', fa: '🛡️ همه داده‌های شخصی شما برای همیشه پاک شد (GDPR)' },
  toast_apply_lab_tpl: { ar: '🧪 تم تطبيق تركيبة «{title}» في حاسبة التركيب والمعمل بنجاح!', en: '🧪 Formula «{title}» applied to the compounding calculator!', fr: '🧪 Formule « {title} » appliquée au calculateur !', es: '🧪 ¡Fórmula «{title}» aplicada a la calculadora!', it: '🧪 Formula «{title}» applicata al calcolatore!', de: '🧪 Formel „{title}“ in den Rechner übernommen!', ru: '🧪 Формула «{title}» применена в калькуляторе!', zh: '🧪 配方「{title}」已成功应用到调配计算器！', tr: '🧪 «{title}» formülü hesaplayıcıya uygulandı!', fa: '🧪 فرمول «{title}» با موفقیت در ماشین‌حساب اعمال شد!' },
  toast_apply_pyramid_tpl: { ar: '🔺 تم نقل نوتات «{title}» إلى حاسبة الهرم العطري بنجاح!', en: '🔺 Notes of «{title}» transferred to the pyramid calculator!', fr: '🔺 Notes de « {title} » transférées au calculateur de pyramide !', es: '🔺 ¡Notas de «{title}» transferidas a la pirámide olfativa!', it: '🔺 Note di «{title}» trasferite al calcolatore della piramide!', de: '🔺 Noten von „{title}“ in den Pyramidenrechner übertragen!', ru: '🔺 Ноты «{title}» перенесены в калькулятор пирамиды!', zh: '🔺 「{title}」的香材已成功转移到金字塔计算器！', tr: '🔺 «{title}» notaları piramit hesaplayıcısına aktarıldı!', fa: '🔺 نت‌های «{title}» به ماشین‌حساب هرم منتقل شد!' },
  toast_saved_lib_tpl: { ar: '📝 تم تدوين وحفظ «{title}» في دفتر الوصفات تلقائياً!', en: '📝 «{title}» recorded into the recipe library automatically!', fr: '📝 « {title} » enregistrée dans le carnet de recettes !', es: '📝 ¡«{title}» guardada en la libreta de recetas!', it: '📝 «{title}» salvata nella libreria delle ricette!', de: '📝 „{title}“ automatisch im Rezeptbuch gespeichert!', ru: '📝 «{title}» автоматически сохранена в книге рецептов!', zh: '📝 「{title}」已自动记入配方库！', tr: '📝 «{title}» tarif defterine kaydedildi!', fa: '📝 «{title}» به‌طور خودکار در دفتر فرمول‌ها ثبت شد!' },
  toast_tool_tpl: { ar: '🧪 فتحت «{tool}» بقيم سؤالك — راجعها قبل التنفيذ', en: '🧪 Opened «{tool}» with the values from your question — review them before use', fr: '🧪 « {tool} » ouvert avec les valeurs de votre question — vérifiez-les', es: '🧪 «{tool}» abierto con los valores de tu pregunta — revísalos', de: '🧪 „{tool}“ mit den Werten deiner Frage geöffnet — bitte prüfen', tr: '🧪 «{tool}» sorunuzdaki değerlerle açıldı — kontrol edin', fa: '🧪 «{tool}» با مقادیر سؤال شما باز شد — قبل از اجرا بررسی کنید' },
  tool_concentration: { ar: 'حاسبة التركيب', en: 'Compounding calculator' },
  tool_pyramid: { ar: 'الهرم العطري', en: 'Fragrance pyramid' },
  tool_maceration: { ar: 'محاكي التعتيق', en: 'Maceration simulator' },
  tool_alcohol: { ar: 'تخفيف الكحول', en: 'Alcohol dilution' },
  tool_costing: { ar: 'التكاليف والأرباح', en: 'Cost & profit' },
  tool_raw_materials: { ar: 'موسوعة الخامات', en: 'Raw materials' },
  tool_guide: { ar: 'دليل المثبتات والتعتيق', en: 'Fixatives & aging guide' },
  tool_store: { ar: 'ترشيحات من متجر شام', en: 'Picks from Sham store' },
  toast_store: { ar: '🛍️ شاهين بيختار لك من متجر شام حسب طلبك', en: '🛍️ Shaheen is picking from Sham store for you' },
  toast_costing_tpl: { ar: '💰 تم الانتقال لحاسبة التكاليف والأرباح لتسعير تركيبة «{title}»!', en: '💰 Moved to the costing calculator to price «{title}»!', fr: '💰 Passage au calculateur de coûts pour tarifer « {title} » !', es: '💰 ¡Ve a la calculadora de costes para tarificar «{title}»!', it: '💰 Passato al calcolatore dei costi per prezzi «{title}»!', de: '💰 Zum Kostenrechner gewechselt, um „{title}“ zu bepreisen!', ru: '💰 Переход к калькулятору себестоимости для «{title}»!', zh: '💰 已转到成本计算器为「{title}」定价！', tr: '💰 «{title}» için maliyet hesaplayıcısına geçildi!', fa: '💰 برای قیمت‌گذاری «{title}» به ماشین‌حساب هزینه منتقل شدید!' },
  toast_loaded_lab_tpl: { ar: 'تم تحميل التركيبة "{title}" بنجاح في المعمل', en: 'Formula "{title}" loaded into the lab', fr: 'Formule « {title} » chargée dans le laboratoire', es: 'Fórmula "{title}" cargada en el laboratorio', it: 'Formula "{title}" caricata nel laboratorio', de: 'Formel „{title}“ ins Labor geladen', ru: 'Формула «{title}» загружена в лабораторию', zh: '配方“{title}”已成功载入实验室', tr: '"{title}" formülü laboratuvara yüklendi', fa: 'فرمول «{title}» با موفقیت در آزمایشگاه بارگذاری شد' },
  toast_loaded_world_tpl: { ar: 'تم تحميل النموذج التعليمي المستوحى «{title}» في حاسبة المعمل!', en: 'Inspired study «{title}» loaded into the lab calculator!', fr: 'Étude inspirée « {title} » chargée dans le calculateur !', es: 'Estudio inspirado «{title}» cargado en la calculadora.', it: 'Studio ispirato «{title}» caricato nel calcolatore!', de: 'Inspirationsstudie „{title}“ in den Rechner geladen!', ru: 'Учебный пример «{title}» загружен в калькулятор!', zh: '灵感示例「{title}」已载入实验室计算器！', tr: 'İlham çalışması «{title}» hesaplayıcıya yüklendi!', fa: 'نمونه الهام‌گرفته «{title}» در ماشین‌حساب بارگذاری شد!' },
  toast_note_added_tpl: { ar: 'تمت إضافة «{name}» إلى الهرم العطري بنجاح', en: '«{name}» added to the fragrance pyramid', fr: '« {name} » ajoutée à la pyramide olfactive', es: '«{name}» añadida a la pirámide olfativa', it: '«{name}» aggiunta alla piramide olfattiva', de: '„{name}“ zur Duftpyramide hinzugefügt', ru: '«{name}» добавлена в пирамиду', zh: '「{name}」已成功加入香调金字塔', tr: '«{name}» koku piramidine eklendi', fa: '«{name}» با موفقیت به هرم عطری اضافه شد' },
  toast_formula_saved_tpl: { ar: 'تم حفظ التركيبة "{title}" في مكتبة الوصفات!', en: 'Formula "{title}" saved to the library!', fr: 'Formule « {title} » enregistrée !', es: '¡Fórmula "{title}" guardada en la biblioteca!', it: 'Formula "{title}" salvata nella libreria!', de: 'Formel „{title}“ in der Bibliothek gespeichert!', ru: 'Формула «{title}» сохранена в библиотеке!', zh: '配方“{title}”已保存到配方库！', tr: '"{title}" formülü kütüphaneye kaydedildi!', fa: 'فرمول «{title}» در کتابخانه ذخیره شد!' },
  toast_formula_deleted: { ar: 'تم حذف التركيبة من المكتبة', en: 'Formula deleted from the library', fr: 'Formule supprimée de la bibliothèque', es: 'Fórmula eliminada de la biblioteca', it: 'Formula eliminata dalla libreria', de: 'Formel aus der Bibliothek gelöscht', ru: 'Формула удалена из библиотеки', zh: '配方已从库中删除', tr: 'Formül kütüphaneden silindi', fa: 'فرمول از کتابخانه حذف شد' },
  toast_addr_saved_tpl: { ar: '📍 تم حفظ وتحديث مقر المعمل: {name}', en: '📍 Lab facility saved & updated: {name}', fr: '📍 Établissement enregistré : {name}', es: '📍 Instalación guardada y actualizada: {name}', it: '📍 Struttura salvata e aggiornata: {name}', de: '📍 Standort gespeichert & aktualisiert: {name}', ru: '📍 Лаборатория сохранена: {name}', zh: '📍 实验室信息已保存并更新：{name}', tr: '📍 Tesis kaydedildi ve güncellendi: {name}', fa: '📍 مقر آزمایشگاه ذخیره و به‌روزرسانی شد: {name}' },
  expert_tip_lbl: { ar: 'نصيحة الخبير:', en: 'Expert tip:', fr: 'Conseil d’expert :', es: 'Consejo del experto:', it: 'Consiglio dell’esperto:', de: 'Expertentipp:', ru: 'Совет эксперта:', zh: '专家提示：', tr: 'Uzman tavsiyesi:', fa: 'توصیه متخصص:' },
  default_title: { ar: 'عطر مخصص جديد', en: 'New Custom Perfume', fr: 'Nouveau parfum personnalisé', es: 'Nuevo perfume personalizado', it: 'Nuovo profumo personalizzato', de: 'Neues Eigenparfüm', ru: 'Новый авторский аромат', zh: '新自定义香水', tr: 'Yeni Özel Parfüm', fa: 'عطر سفارشی جدید' },
  default_author: { ar: 'مصمم العطور', en: 'Perfume Designer', fr: 'Parfumeur créateur', es: 'Diseñador de perfumes', it: 'Profumiere', de: 'Parfümdesigner', ru: 'Парфюмер', zh: '调香师', tr: 'Parfüm Tasarımcısı', fa: 'طراح عطر' },
  save_modal_title: { ar: 'حفظ التركيبة في مكتبة الوصفات', en: 'Save formula to the recipe library', fr: 'Enregistrer la formule dans la bibliothèque', es: 'Guardar fórmula en la biblioteca', it: 'Salva la formula nella libreria', de: 'Formel in der Bibliothek speichern', ru: 'Сохранить формулу в библиотеку', zh: '将配方保存到配方库', tr: 'Formülü kütüphaneye kaydet', fa: 'ذخیره فرمول در کتابخانه دستورها' },
  lbl_name: { ar: 'اسم العطر / التركيبة', en: 'Perfume / formula name', fr: 'Nom du parfum', es: 'Nombre del perfume', it: 'Nome del profumo', de: 'Parfümname', ru: 'Название аромата', zh: '香水/配方名称', tr: 'Parfüm adı', fa: 'نام عطر / فرمول' },
  lbl_author: { ar: 'المصمم / الدار', en: 'Designer / house', fr: 'Créateur / maison', es: 'Diseñador / casa', it: 'Creatore / maison', de: 'Designer / Haus', ru: 'Автор / дом', zh: '设计师/品牌', tr: 'Tasarımcı / marka', fa: 'طراح / برند' },
  lbl_batch: { ar: 'كود التشغيلة (Batch ID)', en: 'Batch ID', fr: 'N° de lot', es: 'ID de lote', it: 'ID lotto', de: 'Chargen-ID', ru: 'Код партии', zh: '批次编号（Batch ID）', tr: 'Parti kodu', fa: 'کد بچ (Batch ID)' },
  lbl_maceration: { ar: 'فترة التعتيق المقترحة (بالأيام)', en: 'Recommended maceration period (days)', fr: 'Maturation conseillée (jours)', es: 'Maceración recomendada (días)', it: 'Maturazione consigliata (giorni)', de: 'Empfohlene Mazeration (Tage)', ru: 'Рекомендуемое настаивание (дней)', zh: '建议熟成期（天）', tr: 'Önerilen maserasyon süresi (gün)', fa: 'دوره تعریف پیشنهادی (روز)' },
  lbl_notes: { ar: 'ملاحظات التركيبة والشعور العطري', en: 'Formula notes & olfactory feel', fr: 'Notes de formule et ressenti', es: 'Notas de fórmula y sensación', it: 'Note della formula e sensazione', de: 'Formelnotizen & Duftgefühl', ru: 'Заметки о формуле и характере', zh: '配方与香气感受备注', tr: 'Formül notları ve koku hissi', fa: 'یادداشت فرمول و حس بویایی' },
  cancel: { ar: 'إلغاء', en: 'Cancel', fr: 'Annuler', es: 'Cancelar', it: 'Annulla', de: 'Abbrechen', ru: 'Отмена', zh: '取消', tr: 'Vazgeç', fa: 'انصراف' },
  confirm_save: { ar: 'تأكيد الحفظ', en: 'Confirm Save', fr: 'Confirmer', es: 'Confirmar guardado', it: 'Conferma salvataggio', de: 'Speichern bestätigen', ru: 'Сохранить', zh: '确认保存', tr: 'Kaydet', fa: 'تأیید ذخیره' },
} satisfies Record<string, LText>;


export default function App() {
  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      if (new URLSearchParams(window.location.search).has('checkout')) return 'store';
      const clean = appHashRoute(window.location.hash);
      if (clean === 'formula' || clean === 'spec') return 'concentration';
      // Check for product detail page
      const productMatch = clean.match(/^product=(\d+)$/);
      if (productMatch) {
        const productId = parseInt(productMatch[1]);
        if (!isNaN(productId)) {
          return 'productDetail';
        }
      }
      return clean || 'home';
    } catch {
      return 'home';
    }
  });
  // «قسم التجميل» له وضعان: المصنع الموجود (الافتراضي) والاستوديو المتقدم من جوجل استوديو.
  const [cosmeticsView, setCosmeticsView] = useState<'hub' | 'studio'>('hub');
  // A product link opened directly (a product page's «اطلب من المتجر» button, a shared link) must show that
  // product at once — not an empty detail page until the hash changes.
  const [productId, setProductId] = useState<number | null>(() => {
    try {
      const m = appHashRoute(window.location.hash).match(/^product=(\d+)$/);
      return m ? parseInt(m[1], 10) : null;
    } catch {
      return null;
    }
  });
  useSeo(activeTab);
  // The clock launches a non-modal tool; owning it here keeps calculations open across visitor tabs.
  const [calculator, setCalculator] = useState<ClockCalculatorState>('closed');
  const calculatorLauncher = useRef<HTMLButtonElement | null>(null);
  const openCalculator = useCallback((launcher: HTMLButtonElement) => {
    calculatorLauncher.current = launcher;
    setCalculator('open');
    document.getElementById(ENGINEERING_WINDOW_ID)?.focus({ preventScroll: true });
  }, []);
  const closeCalculator = useCallback(() => {
    setCalculator('closed');
    const launcher = calculatorLauncher.current?.isConnected ? calculatorLauncher.current : document.querySelector<HTMLButtonElement>('.clock-calculator-launcher');
    launcher?.focus({ preventScroll: true });
  }, []);
  const [historyStack, setHistoryStack] = useState<string[]>(() => {
    // Mirror the activeTab initializer above: a deep link must start its stack at the tab it opens on,
    // so the back button exists and labels the right previous page (was always ['home'] before).
    try {
      if (new URLSearchParams(window.location.search).has('checkout')) return initialHistoryStack('store');
      const clean = appHashRoute(window.location.hash);
      if (clean === 'formula' || clean === 'spec') return initialHistoryStack('concentration');
      if (clean.match(/^product=(\d+)$/)) return initialHistoryStack('productDetail');
      return initialHistoryStack(clean || 'home');
    } catch {
      return ['home'];
    }
  });

  // Modals & toast state
  const [isSpecModalOpen, setIsSpecModalOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isEnvironmentModalOpen, setIsEnvironmentModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isLegalCenterOpen, setIsLegalCenterOpen] = useState(false);
  const [legalInitialTab, setLegalInitialTab] = useState<string>('overview');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
  }, []);

  // Synchronous modal tracker ref for browser popstate
  const activeModalsRef = React.useRef({
    spec: false,
    save: false,
    auth: false,
    env: false,
    privacy: false,
    legal: false,
  });
  // Listen for Footer legal center open (L-08..L-20 Fix)
  React.useEffect(() => {
    const onOpenLegal = (e: Event) => {
      const tab = (e as CustomEvent).detail || 'overview';
      setLegalInitialTab(tab);
      setIsLegalCenterOpen(true);
      activeModalsRef.current.legal = true;
    };
    window.addEventListener('open-legal-center', onOpenLegal);
    return () => window.removeEventListener('open-legal-center', onOpenLegal);
  }, []);

  const showToast = (msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, 3500);
  };

  const closeAllModalsDirectly = () => {
    activeModalsRef.current = { spec: false, save: false, auth: false, env: false, privacy: false, legal: false };
    setIsSpecModalOpen(false);
    setIsSaveModalOpen(false);
    setIsAuthModalOpen(false);
    setIsEnvironmentModalOpen(false);
    setIsPrivacyModalOpen(false);
    setIsLegalCenterOpen(false);
  };

  const handleOpenSpecModal = () => {
    activeModalsRef.current.spec = true;
    setIsSpecModalOpen(true);
    try {
      window.history.pushState({ tab: activeTab, modal: 'spec' }, '', window.location.hash || `#${activeTab}`);
    } catch {}
  };

  const handleCloseSpecModal = () => {
    activeModalsRef.current.spec = false;
    setIsSpecModalOpen(false);
    if (window.history.state?.modal === 'spec') {
      window.history.back();
    }
  };

  const handleOpenSaveModal = () => {
    activeModalsRef.current.save = true;
    setIsSaveModalOpen(true);
    try {
      window.history.pushState({ tab: activeTab, modal: 'save' }, '', window.location.hash || `#${activeTab}`);
    } catch {}
  };

  const handleCloseSaveModal = () => {
    activeModalsRef.current.save = false;
    setIsSaveModalOpen(false);
    if (window.history.state?.modal === 'save') {
      window.history.back();
    }
  };

  useEffect(() => {
    const open = () => setIsAuthModalOpen(true);
    window.addEventListener('sham-require-auth', open);
    return () => window.removeEventListener('sham-require-auth', open);
  }, []);

  const handleOpenAuthModal = () => {
    activeModalsRef.current.auth = true;
    setIsAuthModalOpen(true);
    try {
      window.history.pushState({ tab: activeTab, modal: 'auth' }, '', window.location.hash || `#${activeTab}`);
    } catch {}
  };

  const handleCloseAuthModal = () => {
    activeModalsRef.current.auth = false;
    setIsAuthModalOpen(false);
    if (window.history.state?.modal === 'auth') {
      window.history.back();
    }
  };

  const handleOpenEnvironmentModal = () => {
    activeModalsRef.current.env = true;
    setIsEnvironmentModalOpen(true);
    try {
      window.history.pushState({ tab: activeTab, modal: 'env' }, '', window.location.hash || `#${activeTab}`);
    } catch {}
  };

  const handleCloseEnvironmentModal = () => {
    activeModalsRef.current.env = false;
    setIsEnvironmentModalOpen(false);
    if (window.history.state?.modal === 'env') {
      window.history.back();
    }
  };

  const handleOpenPrivacyModal = () => {
    activeModalsRef.current.privacy = true;
    setIsPrivacyModalOpen(true);
    try {
      window.history.pushState({ tab: activeTab, modal: 'privacy' }, '', window.location.hash || `#${activeTab}`);
    } catch {}
  };

  const handleClosePrivacyModal = () => {
    activeModalsRef.current.privacy = false;
    setIsPrivacyModalOpen(false);
    if (window.history.state?.modal === 'privacy') {
      window.history.back();
    }
  };

  const navigateToTab = (target: string, pushHistory = true) => {
    // «store?section=cosmetics»: the tab is the part before «?», the rest stays in the address for the page to read.
    const tab = target.split('?')[0] || 'home';
    if (tab === activeTab && tab === target) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    closeAllModalsDirectly();

    if (pushHistory) {
      setHistoryStack((prev) => pushHistoryTab(prev, tab));
      try {
        window.history.pushState({ tab, isAppNav: true }, '', `#${target}`);
      } catch (e) {
        window.location.hash = `#${target}`;
      }
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoBack = () => {
    const hasOpenModal =
      activeModalsRef.current.spec ||
      activeModalsRef.current.save ||
      activeModalsRef.current.auth ||
      activeModalsRef.current.env ||
      activeModalsRef.current.privacy;

    if (hasOpenModal) {
      closeAllModalsDirectly();
      if (window.history.state?.modal) {
        window.history.back();
      }
      return;
    }

    if (historyStack.length > 1 && window.history.state?.isAppNav) {
      // An entry we pushed ourselves is behind us: walk back through it (popstate syncs the stack).
      window.history.back();
      return;
    }
    // No earlier in-app entry (deep link, reload): go home by REPLACING the current entry.
    // The old fallback pushed a new #home entry, so the browser back button bounced the visitor
    // straight back to the page they had just left — the back button looked broken.
    closeAllModalsDirectly();
    try {
      window.history.replaceState({ tab: 'home', isAppNav: true }, '', '#home');
    } catch { /* the tab state below still moves home */ }
    setHistoryStack(['home']);
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Exit guard ref to prevent accidental tab closing when clicking back on Home
  const lastExitAttemptRef = React.useRef<number>(0);

  // Sync with browser popstate (back/forward button)
  useEffect(() => {
    const initialHash = appHashRoute(window.location.hash) || 'home';

    // Ensure initial entry has registered history state
    try {
      if (!window.history.state || !window.history.state.tab) {
        window.history.replaceState({ tab: initialHash, isInitial: true }, '', `#${initialHash}`);
      }
    } catch {}

    const handlePopState = (event: PopStateEvent) => {
      // 0. The store's order window took or gave back its own history entry: nothing to navigate.
      if (popBelongsToCheckout()) return;
      // 1. If any modal was open and user pressed browser Back, close the modal safely
      const hasOpenModal =
        activeModalsRef.current.spec ||
        activeModalsRef.current.save ||
        activeModalsRef.current.auth ||
        activeModalsRef.current.env ||
        activeModalsRef.current.privacy;

      if (hasOpenModal && !event.state?.modal) {
        closeAllModalsDirectly();
        // If we closed a modal while on the current tab, keep user on this tab
        if (event.state?.tab === activeTab) {
          return;
        }
      }

      // 2. Identify target tab
      const hash = appHashRoute(window.location.hash);
      const rawTarget = event.state?.tab || hash || 'home';
      const cleanRaw = rawTarget.split('?')[0];
      const targetTab = cleanRaw === 'formula' || cleanRaw === 'spec' ? 'concentration' : 
                        cleanRaw === 'store' ? 'store' : cleanRaw;

      // 3. Double-back safety net on Home to prevent accidental browser tab close
      if (targetTab === 'home' && (!event.state || event.state.isInitial)) {
        const now = Date.now();
        if (now - lastExitAttemptRef.current > 2500) {
          lastExitAttemptRef.current = now;
          showToast(L('toast_home_back'));
          try {
            window.history.pushState({ tab: 'home', isInitial: false }, '', '#home');
          } catch {}
          setActiveTab('home');
          return;
        }
      }

      // Readers own their in-tab history. Closing a book or report must not jump back to the masthead.
      if ((targetTab === 'islamic_library' || targetTab === 'perfume_news') && activeTab === targetTab) return;

      // 4. Update tab & synchronize historyStack
      setActiveTab(targetTab);
      setHistoryStack((prev) => syncHistoryStackOnPop(prev, targetTab));

      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleHashChange = () => {
      const hash = appHashRoute(window.location.hash);
      // Check for product detail page
      const productMatch = hash.match(/^product=(\d+)$/);
      if (productMatch) {
        const productId = parseInt(productMatch[1]);
        if (!isNaN(productId)) {
          setActiveTab('productDetail');
          setProductId(productId);
          return;
        }
      }
      const target = hash === 'formula' || hash === 'spec' ? 'concentration' : 
                    hash === 'store' ? 'store' : (hash || 'home');
      setActiveTab(target);
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [activeTab]);

  // Both new Studio sections work on the same formulation state the rest of the site uses.
  const [isStaticHosting, setIsStaticHosting] = useState(false);
  useEffect(() => {
    let live = true;
    import('./utils/api').then((m) => { if (live) setIsStaticHosting(Boolean(m.isStaticHosting)); }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  // Core formulation state
  const [formulation, setFormulation] = useState<FormulationState>({
    bottleVolumeMl: 50,
    batchCount: 1,
    concentrationPercent: 20,
    concentrationType: 'edp',
    alcoholPercentage: 96,
    waterPercent: 0,
    fixativePercent: 1.0,
    oilDensity: 0.92,
    alcoholDensity: 0.80,
    unitMode: 'grams',
  });

  // Current formula metadata
  const [formulaTitle, setFormulaTitle] = useState('خلطة شام الفاخرة'); // default shown until user edits; localized label below
  const [formulaAuthor, setFormulaAuthor] = useState('مصمم عطور شام'); // default; localized label below
  const [batchCode, setBatchCode] = useState('MYR-B01');
  const [formulaNotes, setFormulaNotes] = useState('تركيبة متوازنة شرقية غربية معتقة.');
  const [macerationDays, setMacerationDays] = useState(30);
  const [macerationStorageType, setMacerationStorageType] = useState<MacerationVessel>('amber_glass');
  // Values Shaheen read from a question, for calculators that keep their own inputs (remount on each link).
  const [alcoholPreset, setAlcoholPreset] = useState<{ from?: number; to?: number; volume?: number; at: number } | null>(null);
  const [materialSearch, setMaterialSearch] = useState<{ text: string; at: number } | null>(null);
  // «ترشيحات من متجر شام» from Shaheen's chat: the visitor's wish, asked again in the store's «اسأل شاهين».
  const [storeQuery, setStoreQuery] = useState<{ text: string; at: number } | null>(null);
  const [macerationStartDate, setMacerationStartDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

  // Fragrance pyramid notes
  const [pyramidNotes, setPyramidNotes] = useState<PyramidNote[]>(
    CURATED_FORMULA_PRESETS[0].pyramidNotes
  );

  // Saved formulas in LocalStorage
  const [savedFormulas, setSavedFormulas] = useState<SavedFormula[]>(() =>
    loadSavedFormulas({ getItem: (key) => localStorage.getItem(key) }, CURATED_FORMULA_PRESETS, LOCAL_STORAGE_KEY)
  );

  // Guest-first project store: no cloud sync or client-asserted account ownership in this phase.
  const [projects, setProjects] = useState<FragranceProject[]>(() =>
    loadProjects({ getItem: (key) => localStorage.getItem(key) }, PROJECTS_STORAGE_KEY)
  );
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => {
    try {
      const storedId = localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY);
      const storedProjects = loadProjects({ getItem: (key) => localStorage.getItem(key) }, PROJECTS_STORAGE_KEY);
      return storedId && storedProjects.some((project) => project.id === storedId && project.status === 'active') ? storedId : null;
    } catch { return null; }
  });
  const hydratedProjectId = useRef<string | null>(null);

  // Global Language & Internationalization State
  const [currentLang, setCurrentLang] = useState<SupportedLanguage>(() => getInitialLanguage());
  const L = makeT(currentLang, S);

  // Regional Environment & Climate Adaptation State
  // One visitor country for the whole site (#169): the store's country (their choice → edge → time zone)
  // drives the lab environment too, so the header, calculators, store, product page and cart share a currency.
  const [storeCountry] = useStoreCountry();
  const [currentEnvironment, setCurrentEnvironment] = useState<UserEnvironmentProfile>(() =>
    alignEnvironmentToCountry(getInitialUserEnvironment(), storeCountry)
  );
  const hasStandaloneCostingDraft = useRef(false);
  const [standaloneCosting, setStandaloneCosting] = useState<CostingState>(() => {
    let saved: CostingState | null = null;
    try { saved = loadStandaloneCosting(localStorage); } catch { /* Storage can be unavailable in private contexts. */ }
    hasStandaloneCostingDraft.current = Boolean(saved);
    return saved ?? makeDefaultStandaloneCosting(currentEnvironment.currencyCode);
  });
  const [standaloneAlcoholDilution, setStandaloneAlcoholDilution] = useState<AlcoholDilutionSettings>(() => {
    let saved: AlcoholDilutionSettings | null = null;
    try { saved = loadStandaloneAlcoholDilution(localStorage); } catch { /* Keep an in-memory default when storage is unavailable. */ }
    return saved ?? { ...DEFAULT_ALCOHOL_DILUTION_SETTINGS };
  });

  // User Profile & Authentication State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() =>
    getCurrentUserSession().user
  );
  const [showProfilePage, setShowProfilePage] = useState(false);
  const [profileUser, setProfileUser] = useState<UserProfile | null>(null);

  // User Detailed Facility & Shipping Address State
  const [detailedAddress, setDetailedAddress] = useState<UserDetailedAddress>(() =>
    loadDetailedAddress()
  );

  useEffect(() => {
    setCurrentEnvironment((prev) => alignEnvironmentToCountry(prev, storeCountry));
  }, [storeCountry]);

  useEffect(() => {
    if (activeProjectId || hasStandaloneCostingDraft.current) return;
    setStandaloneCosting((previous) => previous.currency === currentEnvironment.currencyCode
      ? previous
      : { ...previous, currency: currentEnvironment.currencyCode });
  }, [activeProjectId, currentEnvironment.currencyCode]);

  useEffect(() => {
    if (activeProjectId || !hasStandaloneCostingDraft.current) return;
    try { persistStandaloneCosting(localStorage, standaloneCosting); } catch { /* The calculator remains usable in memory. */ }
  }, [activeProjectId, standaloneCosting]);

  useEffect(() => {
    if (activeProjectId) return;
    try { persistStandaloneAlcoholDilution(localStorage, standaloneAlcoholDilution); } catch { /* The dilution helper remains usable in memory. */ }
  }, [activeProjectId, standaloneAlcoholDilution]);

  useEffect(() => {
    trackPlatformVisit({ section: activeTab, country: storeCountry, lang: currentLang });
    // «خزنة فهم الزوار» (only with the visitor's consent to «التحليل»): the section he opened, his country and language.
    setInsightsContext({ country: storeCountry, language: currentLang });
    trackInsight('section', { section: activeTab });
  }, [activeTab, storeCountry, currentLang]);

  // Check and load shared formula from URL hash or query params
  useEffect(() => {
    const handleUrlFormula = () => {
      try {
        const hash = window.location.hash || '';
        const search = window.location.search || '';
        if (
          hash.includes('d=') ||
          hash.includes('formula=') ||
          search.includes('formula=') ||
          search.includes('d=')
        ) {
          const raw = hash.includes('d=') || hash.includes('formula=') ? hash : search;
          const payload = decodeFormulaPayload(raw);
          if (payload && payload.title) {
            setFormulaTitle(payload.title);
            if (payload.author) setFormulaAuthor(payload.author);
            if (payload.batchCode) setBatchCode(payload.batchCode);
            if (payload.notes) setFormulaNotes(payload.notes);
            if (payload.macerationDays !== undefined) setMacerationDays(normalizeMacerationDuration(payload.macerationDays));
            if (payload.formulation) setFormulation(payload.formulation);
            if (payload.pyramidNotes && payload.pyramidNotes.length > 0) {
              setPyramidNotes(payload.pyramidNotes);
            }
            setActiveTab('concentration');
            setIsSpecModalOpen(true);
            showToast(fmt(L('toast_shared_loaded'), { title: payload.title }));
          }
        }
      } catch (err) {
        console.error('Error loading shared formula from URL:', err);
      }
    };

    handleUrlFormula();
    window.addEventListener('hashchange', handleUrlFormula);
    return () => {
      window.removeEventListener('hashchange', handleUrlFormula);
    };
  }, []);

  // The opening language comes from the device (getInitialLanguage -> detectEntryLanguage: time zone, browser).
  // The network then says where the visit really comes from (a VPN changes that, never the clock): asked on entry,
  // and again when he comes back to the tab or the network changes — so no refresh is needed. A language he picked
  // himself always stays.
  const langRef = React.useRef(currentLang);
  langRef.current = currentLang;
  useEffect(() => {
    let live = true;
    const refine = () => {
      void detectEntryLanguageAsync().then((hit) => {
        if (!hit || !live) return;
        saveUserCountryCode(hit.countryCode);
        followEntryCountry(hit.countryCode); // prices follow the country he is entering from now
        let hasOverride = false;
        try {
          hasOverride = !!localStorage.getItem(USER_LANGUAGE_MANUAL_OVERRIDE_KEY);
        } catch (e) {}
        if (!hasOverride && hit.language !== langRef.current) {
          setCurrentLang(hit.language);
          saveLanguage(hit.language);
        }
      }).catch(() => {});
    };
    refine();
    const stop = watchEntryCountry(refine);
    return () => { live = false; stop(); };
  }, []);

  // Sync document direction and language code whenever language changes
  useEffect(() => {
    saveLanguage(currentLang);
  }, [currentLang]);

  // «المترجم الذكي»: the language agent's translations for this language load on demand, then one re-render.
  const [, setAiPackTick] = useState(0);
  useEffect(() => {
    let live = true;
    void loadAiPack(currentLang).then((fresh) => { if (fresh && live) setAiPackTick((n) => n + 1); });
    return () => { live = false; };
  }, [currentLang]);

  // Client manually requested a specific language
  const handleSelectLanguage = (lang: SupportedLanguage) => {
    try {
      localStorage.setItem(USER_LANGUAGE_MANUAL_OVERRIDE_KEY, 'true');
      localStorage.setItem(LANGUAGE_PICKED_AT_KEY, String(Date.now())); // the newest choice sets the currency
    } catch (e) {}
    setCurrentLang(lang);
    saveLanguage(lang);
    const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === lang);
    showToast(fmt(makeT(lang, S)('toast_lang_tpl'), { flag: langInfo?.flag || '', native: langInfo?.nativeName || lang, dir: (langInfo?.dir || 'rtl').toUpperCase() }));
  };

  // Re-run location detection by client request
  const handleAutoDetectLanguage = async () => {
    const geo = await forceRedetectLocation();
    setCurrentLang(geo.detectedLanguage);
    saveLanguage(geo.detectedLanguage);
    showToast(fmt(makeT(geo.detectedLanguage, S)('toast_geo_tpl'), { flag: geo.detectedCountry.flag, country: pickArEn(geo.detectedLanguage, geo.detectedCountry.nameAr, geo.detectedCountry.nameEn).split('(')[0], lang: geo.detectedLanguage.toUpperCase() }));
  };

  const handleUpdateEnvironment = (profile: UserEnvironmentProfile) => {
    setCurrentEnvironment(profile);
    if (profile.countryCode !== storeCountry) setStoreCountry(profile.countryCode, true); // the store follows the visitor's pick
    setFormulation((prev) => ({
      ...prev,
      concentrationPercent: profile.recommendedConcentrationPercent,
      concentrationType: profile.recommendedConcentrationType,
      fixativePercent: profile.recommendedFixativePercent,
    }));
    setDetailedAddress((prev) => ({
      ...prev,
      countryCode: profile.countryCode,
      countryNameAr: profile.countryNameAr,
      countryNameEn: profile.countryNameEn,
    }));
    showToast(fmt(L('toast_env_tpl'), { flag: profile.countryFlag || '', country: pickArEn(currentLang, profile.countryNameAr, profile.countryNameEn).split('(')[0], currency: profile.currencyCode }));
  };

  const handleAuthSuccess = (user: UserProfile) => {
    setCurrentUser(user);
    if (user.regionId && user.regionId !== currentEnvironment.regionId) {
      handleUpdateEnvironment(alignEnvironmentToCountry(getInitialUserEnvironment(), storeCountry));
    }
    showToast(fmt(L('toast_welcome_tpl'), { name: user.name }));
  };

  const handleOpenProfilePage = (user: UserProfile) => {
    setProfileUser(user);
    setShowProfilePage(true);
  };

  const handleCloseProfilePage = () => {
    setShowProfilePage(false);
    setProfileUser(null);
  };

  // A community account (signed in from «مجتمع شام») is also the site's account, and signing out there signs out here.
  const communitySession = { me: useSessionPick((x) => x.me), status: useSessionPick((x) => x.status) };
  const syncCommunityUser = useCallback(() => {
    const me = communitySession.me;
    if (!me) return;
    setCurrentUser((prev) => (prev?.id === me.id && prev.name === me.name && prev.avatar === (me.avatar || undefined) ? prev : saveCurrentUserProfile(profileFromMember(me))));
  }, [communitySession.me]);
  useEffect(() => { syncCommunityUser(); }, [syncCommunityUser]);
  useEffect(() => {
    if (communitySession.status === 'guest' && String(currentUser?.id || '').startsWith('u_') && !getSessionToken()) { logoutUser(); setCurrentUser(null); }
  }, [communitySession.status, currentUser?.id]);
  // Learning progress in «بوابتي»: sections the member opens on the site.
  useEffect(() => trackLearning(activeTab, currentLang), [activeTab, currentLang, communitySession.status]);

  const handleLogout = () => {
    logoutUser();
    setCurrentUser(null);
    showToast(L('toast_logout'));
  };

  const handleUserDataWiped = () => {
    setCurrentUser(null);
    setSavedFormulas(CURATED_FORMULA_PRESETS);
    showToast(L('toast_wiped'));
  };

  // Keep the existing localStorage schema; failures never clear or rewrite the visitor's previous data.
  useEffect(() => {
    if (!persistSavedFormulas({
      getItem: (key) => localStorage.getItem(key),
      setItem: (key, value) => localStorage.setItem(key, value),
    }, savedFormulas, LOCAL_STORAGE_KEY)) {
      console.error('Failed to save to local storage formulas');
    }
  }, [savedFormulas]);

  useEffect(() => {
    if (!persistProjects({ getItem: (key) => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) }, projects, PROJECTS_STORAGE_KEY)) {
      console.error('Failed to safely save local fragrance projects');
    }
  }, [projects]);
  useEffect(() => {
    try {
      if (activeProjectId) localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, activeProjectId);
      else localStorage.removeItem(ACTIVE_PROJECT_STORAGE_KEY);
    } catch { /* Project selection remains in memory for this session. */ }
  }, [activeProjectId]);
  useEffect(() => {
    if (!activeProjectId) {
      hydratedProjectId.current = null;
      return;
    }
    const project = projects.find((item) => item.id === activeProjectId);
    if (!project || project.status !== 'active') {
      setActiveProjectId(null);
      return;
    }
    if (hydratedProjectId.current !== activeProjectId) {
      hydratedProjectId.current = activeProjectId;
      setFormulation({ ...project.formula.formulation });
      setPyramidNotes(structuredClone(project.pyramid));
      setFormulaTitle(project.name);
      setFormulaNotes(project.description);
      setMacerationDays(normalizeMacerationDuration(project.macerationPlan?.durationDays ?? project.legacyFormula?.macerationDays));
      setMacerationStartDate(project.macerationPlan?.startDate ?? new Date().toISOString().split('T')[0]);
      setMacerationStorageType(project.macerationPlan?.vessel ?? 'amber_glass');
      return;
    }
    setProjects((previous) => previous.map((item) => item.id === activeProjectId
      ? updateProjectWorkbench(item, {
        formulation, pyramid: pyramidNotes, name: formulaTitle, description: formulaNotes,
        macerationPlan: { startDate: macerationStartDate, durationDays: normalizeMacerationDuration(macerationDays), vessel: macerationStorageType },
      })
      : item));
  }, [activeProjectId, formulation, pyramidNotes, formulaTitle, formulaNotes, macerationDays, macerationStartDate, macerationStorageType]);

  // Perform core formulation calculation
  const calculationResult = calculatePerfumeFormulation(formulation);
  /** The project open in «استوديو المشاريع» (its formula is what the studio shares to the community). */
  const activeProject = projects.find((project) => project.id === activeProjectId);
  const alcoholDilutionForCurrentWorkbench = activeProjectId
    ? activeProject?.alcoholDilution ?? DEFAULT_ALCOHOL_DILUTION_SETTINGS
    : standaloneAlcoholDilution;

  // ===================== INTERACTIVE CHATBOT BRIDGE HANDLERS =====================

  // 1. Transfer chat formula directly to Concentration Calculator
  const handleApplyToConcentrationCalculator = (formula: ExtractedAIPerfume) => {
    setFormulation((prev) => ({
      ...prev,
      bottleVolumeMl: formula.bottleVolumeMl || 50,
      concentrationPercent: formula.concentrationPercent,
      concentrationType: formula.concentrationType,
      // The whole recipe, not only the oil share: alcohol strength, water and fixative too.
      alcoholPercentage: formula.alcoholPercentage || prev.alcoholPercentage,
      waterPercent: formula.waterPercent ?? prev.waterPercent,
      fixativePercent: formula.fixativePercent ?? prev.fixativePercent,
    }));
    setFormulaTitle(formula.title);
    setFormulaAuthor(formula.author);
    setFormulaNotes(formula.summary);
    setMacerationDays(normalizeMacerationDuration(formula.macerationDays));
    if (formula.pyramidNotes && formula.pyramidNotes.length > 0) {
      setPyramidNotes(formula.pyramidNotes);
    }
    navigateToTab('concentration');
    showToast(fmt(L('toast_apply_lab_tpl'), { title: formula.title }));
  };

  // 2. Transfer chat formula directly to Pyramid Calculator
  const handleApplyToPyramidCalculator = (formula: ExtractedAIPerfume) => {
    setFormulation((prev) => ({
      ...prev,
      bottleVolumeMl: formula.bottleVolumeMl || 50,
      concentrationPercent: formula.concentrationPercent,
      concentrationType: formula.concentrationType,
    }));
    setFormulaTitle(formula.title);
    if (formula.pyramidNotes && formula.pyramidNotes.length > 0) {
      setPyramidNotes(formula.pyramidNotes);
    }
    navigateToTab('pyramid');
    showToast(fmt(L('toast_apply_pyramid_tpl'), { title: formula.title }));
  };

  // 3. Record & Save chat formula directly into Recipe Library Notebook
  const handleRecordToRecipeLibrary = (formula: ExtractedAIPerfume) => {
    const newEntry: SavedFormula = {
      id: 'ai-recipe-' + Date.now(),
      title: formula.title,
      author: formula.author || pickArEn(currentLang, 'الخبير شاهين (معمل عطور شام)', 'Master Shahin (Sham Perfume Lab)'),
      dateCreated: new Date().toISOString().split('T')[0],
      batchCode: 'REC-' + Math.floor(Math.random() * 900 + 100),
      notes: formula.summary,
      macerationDays: formula.macerationDays || 35,
      formulation: {
        ...formulation,
        bottleVolumeMl: formula.bottleVolumeMl || 50,
        concentrationPercent: formula.concentrationPercent,
        concentrationType: formula.concentrationType,
      },
      pyramidNotes: formula.pyramidNotes || [...pyramidNotes],
    };

    setSavedFormulas((prev) => [newEntry, ...prev]);
    syncRecipeToAccount(newEntry);
    showToast(fmt(L('toast_saved_lib_tpl'), { title: formula.title }));
  };

  // 4. Transfer to Costing Calculator
  const handleCalculateCosting = (formula: ExtractedAIPerfume) => {
    setFormulation((prev) => ({
      ...prev,
      bottleVolumeMl: formula.bottleVolumeMl || 50,
      concentrationPercent: formula.concentrationPercent,
      concentrationType: formula.concentrationType,
    }));
    setFormulaTitle(formula.title);
    navigateToTab('costing');
    showToast(fmt(L('toast_costing_tpl'), { title: formula.title }));
  };

  // 5. Open Spec Sheet for Chat Formula
  const handlePrintSpecSheetForFormula = (formula: ExtractedAIPerfume) => {
    setFormulation((prev) => ({
      ...prev,
      bottleVolumeMl: formula.bottleVolumeMl || 50,
      concentrationPercent: formula.concentrationPercent,
      concentrationType: formula.concentrationType,
    }));
    setFormulaTitle(formula.title);
    setFormulaAuthor(formula.author);
    setFormulaNotes(formula.summary);
    setMacerationDays(normalizeMacerationDuration(formula.macerationDays));
    if (formula.pyramidNotes && formula.pyramidNotes.length > 0) {
      setPyramidNotes(formula.pyramidNotes);
    }
    handleOpenSpecModal();
  };

  // 6. Any calculator Shaheen linked to his answer, opened with the values from the conversation.
  const TOOL_TABS: Record<ShaheenTool, string> = {
    concentration: 'concentration', pyramid: 'pyramid', maceration: 'maceration_simulator', alcohol: 'alcohol',
    costing: 'costing', raw_materials: 'raw_materials', guide: 'guide', store: 'store',
  };
  const handleOpenShaheenTool = (link: ToolLink) => {
    if (link.tool === 'concentration' || link.tool === 'costing' || link.tool === 'pyramid') {
      setFormulation((prev) => ({
        ...prev,
        ...(link.bottleVolumeMl !== undefined && { bottleVolumeMl: link.bottleVolumeMl }),
        ...(link.concentrationPercent !== undefined && { concentrationPercent: link.concentrationPercent }),
        ...(link.concentrationType && { concentrationType: link.concentrationType }),
        ...(link.alcoholPercentage !== undefined && { alcoholPercentage: link.alcoholPercentage }),
        ...(link.waterPercent !== undefined && { waterPercent: link.waterPercent }),
        ...(link.fixativePercent !== undefined && { fixativePercent: link.fixativePercent }),
      }));
    }
    if (link.macerationDays !== undefined) setMacerationDays(normalizeMacerationDuration(link.macerationDays));
    if (link.tool === 'alcohol') setAlcoholPreset({ from: link.alcoholFrom, to: link.alcoholTo, volume: link.finalVolumeMl, at: Date.now() });
    if (link.tool === 'raw_materials') setMaterialSearch({ text: link.search || '', at: Date.now() });
    if (link.tool === 'store') setStoreQuery(link.search ? { text: link.search, at: Date.now() } : null);
    navigateToTab(TOOL_TABS[link.tool]);
    showToast(link.tool === 'store' ? L('toast_store') : fmt(L('toast_tool_tpl'), { tool: L(`tool_${link.tool}` as 'tool_concentration') }));
  };

  // ===================== LIBRARY & WORLD RECIPES HANDLERS =====================

  const handleLoadFormula = (formula: SavedFormula) => {
    if (activeProjectId) {
      const currentProject = projects.find((project) => project.id === activeProjectId);
      if (currentProject) {
        const currentWorkbench = updateProjectWorkbench(currentProject, {
          formulation, pyramid: pyramidNotes, name: formulaTitle, description: formulaNotes,
          macerationPlan: { startDate: macerationStartDate, durationDays: normalizeMacerationDuration(macerationDays), vessel: macerationStorageType },
          ...(currentProject.alcoholDilution ? { alcoholDilution: currentProject.alcoholDilution } : {}),
        });
        setProjects((previous) => previous.map((project) => project.id === activeProjectId
          ? snapshotProject(currentWorkbench, `Before loading legacy formula: ${formula.title}`)
          : project));
      }
    }
    const restored = restoreSavedFormula(formula);
    setFormulation(restored.formulation);
    setFormulaTitle(restored.title);
    setFormulaAuthor(restored.author);
    setBatchCode(restored.batchCode);
    setFormulaNotes(restored.notes);
    setMacerationDays(normalizeMacerationDuration(restored.macerationDays));
    setPyramidNotes(restored.pyramidNotes);
    navigateToTab('concentration');
    showToast(fmt(L('toast_loaded_lab_tpl'), { title: restored.title }));
  };

  // «استخدم التركيبة دي» from «مجتمع شام» (a recipe card in a post or a profile): sanitised in community/sync.ts.
  const loadSharedRef = React.useRef<(f: SharedFormula) => void>(() => {});
  loadSharedRef.current = (f: SharedFormula) => {
    setFormulation((prev) => ({ ...prev, ...f.formulation }));
    setFormulaTitle(f.title);
    setFormulaNotes(f.notes);
    if (f.macerationDays !== undefined) setMacerationDays(normalizeMacerationDuration(f.macerationDays));
    // A shared card replaces the current recipe; an empty pyramid must not leave the previous recipe's notes behind.
    setPyramidNotes(f.pyramidNotes);
    navigateToTab('concentration');
    showToast(fmt(L('toast_loaded_lab_tpl'), { title: f.title }));
  };
  useEffect(() => {
    const onLoad = (e: Event) => { const f = (e as CustomEvent<SharedFormula>).detail; if (f) loadSharedRef.current(f); };
    window.addEventListener(LOAD_FORMULA_EVENT, onLoad);
    return () => window.removeEventListener(LOAD_FORMULA_EVENT, onLoad);
  }, []);

  const handleLoadWorldFormula = (recipe: WorldPerfumeRecipe) => {
    setFormulation((prev) => ({
      ...prev,
      concentrationPercent: recipe.targetConcentration,
      concentrationType: recipe.concentrationType,
    }));
    setFormulaTitle(worldPerfumeStudyTitle(recipe.nameAr, currentLang));
    setFormulaAuthor(recipe.brand);
    setBatchCode('WRLD-' + recipe.id.slice(0, 5).toUpperCase());
    setFormulaNotes(`${recipe.descriptionAr}\n${L('expert_tip_lbl')} ${recipe.compoundingTips}\n\n${worldPerfumeStudyDisclaimer(currentLang)}`);
    setMacerationDays(normalizeMacerationDuration(recipe.macerationDays));
    setPyramidNotes(recipe.pyramidNotes);
    navigateToTab('concentration');
    showToast(fmt(L('toast_loaded_world_tpl'), { title: worldPerfumeStudyTitle(recipe.nameAr, currentLang) }));
  };

  const handlePrintWorldFormula = (recipe: WorldPerfumeRecipe) => {
    setFormulation((prev) => ({
      ...prev,
      concentrationPercent: recipe.targetConcentration,
      concentrationType: recipe.concentrationType,
    }));
    setFormulaTitle(worldPerfumeStudyTitle(recipe.nameAr, currentLang));
    setFormulaAuthor(recipe.brand);
    setBatchCode('WRLD-' + recipe.id.slice(0, 5).toUpperCase());
    setFormulaNotes(`${recipe.descriptionAr}\n\n${worldPerfumeStudyDisclaimer(currentLang)}`);
    setMacerationDays(normalizeMacerationDuration(recipe.macerationDays));
    setPyramidNotes(recipe.pyramidNotes);
    handleOpenSpecModal();
  };

  const handleAddMaterialToPyramid = (note: PyramidNote) => {
    setPyramidNotes((prev) => [...prev, note]);
    showToast(fmt(L('toast_note_added_tpl'), { name: pickArEn(currentLang, note.nameAr, note.nameEn || note.nameAr) }));
  };

  const handleSaveActiveFormula = (e: React.FormEvent) => {
    e.preventDefault();
    const newFormula = snapshotSavedFormula({
      id: 'formula-' + Date.now(),
      title: formulaTitle.trim() || L('default_title'),
      author: formulaAuthor.trim() || L('default_author'),
      dateCreated: new Date().toISOString().split('T')[0],
      batchCode: batchCode.trim() || 'BATCH-' + Math.floor(Math.random() * 900 + 100),
      notes: formulaNotes.trim(),
      macerationDays: normalizeMacerationDuration(macerationDays),
      formulation: { ...formulation },
      pyramidNotes: [...pyramidNotes],
    });

    setSavedFormulas((prev) => [newFormula, ...prev]);
    if (activeProjectId) {
      const currentProject = projects.find((project) => project.id === activeProjectId);
      if (currentProject) {
        const currentWorkbench = updateProjectWorkbench(currentProject, {
          formulation, pyramid: pyramidNotes, name: formulaTitle, description: formulaNotes,
          macerationPlan: { startDate: macerationStartDate, durationDays: normalizeMacerationDuration(macerationDays), vessel: macerationStorageType },
          ...(currentProject.alcoholDilution ? { alcoholDilution: currentProject.alcoholDilution } : {}),
        });
        setProjects((previous) => previous.map((project) => project.id === activeProjectId
          ? snapshotProject(currentWorkbench, `Saved formula: ${newFormula.title}`)
          : project));
      }
    }
    syncRecipeToAccount(newFormula);
    handleCloseSaveModal();
    showToast(fmt(L('toast_formula_saved_tpl'), { title: newFormula.title }));
  };

  const handleDeleteFormula = (id: string) => {
    setSavedFormulas((prev) => prev.filter((f) => f.id !== id));
    showToast(L('toast_formula_deleted'));
  };

  const handlePrintFormula = (formula: SavedFormula) => {
    if (activeProjectId) {
      const currentProject = projects.find((project) => project.id === activeProjectId);
      if (currentProject) {
        const currentWorkbench = updateProjectWorkbench(currentProject, {
          formulation, pyramid: pyramidNotes, name: formulaTitle, description: formulaNotes,
          macerationPlan: { startDate: macerationStartDate, durationDays: normalizeMacerationDuration(macerationDays), vessel: macerationStorageType },
          ...(currentProject.alcoholDilution ? { alcoholDilution: currentProject.alcoholDilution } : {}),
        });
        setProjects((previous) => previous.map((project) => project.id === activeProjectId
          ? snapshotProject(currentWorkbench, 'Before printing a legacy formula')
          : project));
      }
      setActiveProjectId(null);
    }
    setFormulation(formula.formulation);
    setFormulaTitle(formula.title);
    setFormulaAuthor(formula.author || '');
    setBatchCode(formula.batchCode || '');
    setFormulaNotes(formula.notes || '');
    setMacerationDays(normalizeMacerationDuration(formula.macerationDays));
    setPyramidNotes(formula.pyramidNotes);
    handleOpenSpecModal();
  };

  const handleCreateProject = (name: string) => {
    const project = createFragranceProject({
      name, formulation, pyramid: pyramidNotes, description: formulaNotes,
      macerationPlan: { startDate: macerationStartDate, durationDays: normalizeMacerationDuration(macerationDays), vessel: macerationStorageType },
      alcoholDilution: activeProject?.alcoholDilution ?? standaloneAlcoholDilution,
    });
    setProjects((previous) => [...previous, project]);
    setActiveProjectId(project.id);
    navigateToTab('studio');
  };
  const handleSelectProject = (project: FragranceProject) => {
    if (project.status !== 'active') return;
    setActiveProjectId(project.id);
  };
  const handleUpdateProject = (project: FragranceProject) => {
    setProjects((previous) => previous.map((item) => item.id === project.id ? project : item));
    if (project.id === activeProjectId) {
      setFormulaTitle(project.name);
      setFormulaNotes(project.description);
    }
  };
  const handleDuplicateProject = (project: FragranceProject) => {
    const duplicate = duplicateProject(project);
    setProjects((previous) => [...previous, duplicate]);
  };
  const handleProjectCostingChange = useCallback((costing: CostingState) => {
    if (!activeProjectId) return;
    setProjects((previous) => previous.map((project) => {
      if (project.id !== activeProjectId) return project;
      try { return updateProjectCosting(project, costing); }
      catch { return project; } // Do not persist an incomplete/invalid in-progress form value.
    }));
  }, [activeProjectId]);
  const handleStandaloneCostingChange = useCallback((costing: CostingState) => {
    if (!isValidCostingState(costing)) return;
    hasStandaloneCostingDraft.current = true;
    setStandaloneCosting({ ...costing });
  }, []);
  const handleAlcoholDilutionChange = useCallback((settings: AlcoholDilutionSettings) => {
    if (!isValidAlcoholDilutionSettings(settings)) return;
    if (activeProjectId) {
      setProjects((previous) => previous.map((project) => project.id === activeProjectId
        ? updateProjectWorkbench(project, { alcoholDilution: settings })
        : project));
      return;
    }
    setStandaloneAlcoholDilution({ ...settings });
  }, [activeProjectId]);
  const handleToggleProjectFavorite = (materialId: string) => {
    if (!activeProjectId) return;
    setProjects((previous) => previous.map((project) => project.id === activeProjectId
      ? toggleProjectFavoriteMaterial(project, materialId)
      : project));
  };
  const handleAddProjectIngredient = (ingredient: ProjectIngredient) => {
    if (!activeProjectId) return;
    setProjects((previous) => previous.map((project) => {
      if (project.id !== activeProjectId) return project;
      try { return addProjectIngredient(project, ingredient); }
      catch { return project; }
    }));
    showToast(currentLang === 'ar' ? 'أُضيف اسم المادة للمكوّنات؛ أدخل نسبتها وكثافتها يدويًا عند توفر بيانات موثوقة.' : 'Material name added; enter its share and density yourself when documented data is available.');
  };
  const handleArchiveProject = (project: FragranceProject) => {
    setProjects((previous) => previous.map((item) => item.id === project.id ? archiveProject(item) : item));
    if (activeProjectId === project.id) setActiveProjectId(null);
  };
  const handleRestoreProject = (project: FragranceProject) => {
    setProjects((previous) => previous.map((item) => item.id === project.id ? restoreArchivedProject(item) : item));
  };
  const handleDeleteProject = (project: FragranceProject) => {
    try {
      deleteArchivedProject(project);
      setProjects((previous) => previous.filter((item) => item.id !== project.id));
    } catch { /* The project service rejects deletion outside the archived state. */ }
  };
  const handleSaveProjectVersion = (project: FragranceProject, note: string) => {
    const current = projects.find((item) => item.id === project.id) ?? project;
    const workbench = activeProjectId === project.id
      ? updateProjectWorkbench(current, {
        formulation, pyramid: pyramidNotes, name: formulaTitle, description: formulaNotes,
        macerationPlan: { startDate: macerationStartDate, durationDays: normalizeMacerationDuration(macerationDays), vessel: macerationStorageType },
        ...(current.alcoholDilution ? { alcoholDilution: current.alcoholDilution } : {}),
      })
      : current;
    setProjects((previous) => previous.map((item) => item.id === project.id ? snapshotProject(workbench, note) : item));
  };
  const handleRestoreProjectVersion = (project: FragranceProject, versionId: string) => {
    try {
      const restored = restoreProjectVersion(project, versionId);
      setProjects((previous) => previous.map((item) => item.id === project.id ? restored : item));
      setActiveProjectId(project.id);
      setFormulation({ ...restored.formula.formulation });
      setPyramidNotes(structuredClone(restored.pyramid));
      setFormulaTitle(restored.name);
      setFormulaNotes(restored.description);
      setMacerationDays(normalizeMacerationDuration(restored.macerationPlan?.durationDays ?? restored.legacyFormula?.macerationDays));
      setMacerationStartDate(restored.macerationPlan?.startDate ?? new Date().toISOString().split('T')[0]);
      setMacerationStorageType(restored.macerationPlan?.vessel ?? 'amber_glass');
    } catch { showToast('Could not restore that project version.'); }
  };
  const handleImportLegacyProjects = () => {
    const result = importLegacyFormulas(projects, savedFormulas);
    setProjects(result.projects);
    return { importedCount: result.importedCount, skippedCount: result.skippedCount };
  };
  const handleImportProjects = (incoming: FragranceProject[]) => {
    setProjects((previous) => mergeImportedProjects(previous, incoming));
  };

  /** The beginner path hands its two numbers to the full calculator. */
  const openBeginnerFormula = (next: FormulationState) => {
    setFormulation(next);
    navigateToTab('concentration');
  };

  const inNews = activeTab === 'perfume_news';
  // The pages of the light home design: their own headings and colours, no command-stage header above them.
  const isHomeStage = ['home', 'perfumes', 'more', 'sources'].includes(activeTab);
  // These pages answer «what do I do here?» first; the clock sits under them, like on the news desk.
  const isToolPage = FORMULATION_TABS.has(activeTab);
  // P0.2 (roadmap): the local clock/weather dashboard lives in ONE optional space under the page on
  // every route — never above the content — so the page itself is the first thing read everywhere.
  const clockDashboard = <VisitorLocalDashboard currentLang={currentLang} showHomeDetails={activeTab === 'home'} calculatorState={calculator} onOpenCalculator={openCalculator} onNavigate={navigateToTab} />;

  const promoStrip = (
    <div className="sham-7lol-canvas contents">
      <TopPromoHub
        currentLang={currentLang}
        onViewStore={() => navigateToTab('store')}
        onNavigateToTab={(tab) => navigateToTab(tab)}
        onOpenEnvironmentModal={handleOpenEnvironmentModal}
        onOpenPrivacyModal={handleOpenPrivacyModal}
        showPlatformPromos={!isHomeStage}
        startCollapsed={activeTab !== 'store'}
      />
    </div>
  );

  return (
    <LanguageProvider initialLang={currentLang} onLanguageChange={handleSelectLanguage}>
      <ClockToolsProvider lang={currentLang}>
      <div className="sham-7lol-shell min-h-screen flex flex-col sham-7lol-home-root bg-[#0b0907] text-[#f4ece2] selection:bg-[#ff5a1f] selection:text-[#0b0907]">
        {/* Bound the workspace and the shared clock together, not the global footer. */}
        <div className={activeTab === 'workspace' ? 'flex h-dvh shrink-0 flex-col overflow-y-auto' : 'contents'}>
        
        {/* Non-blocking, screen-reader-announced status below the sticky header. */}
        <ToastNotification message={toastMessage} />

        {/* Top Header */}
        <Header
          activeTab={activeTab}
          setActiveTab={(tab) => navigateToTab(tab)}
          onOpenPrintModal={handleOpenSpecModal}
          currentLang={currentLang}
          onSelectLanguage={handleSelectLanguage}
          onAutoDetectLanguage={handleAutoDetectLanguage}
          currentUser={currentUser}
          onOpenAuthModal={handleOpenAuthModal}
          onLogout={handleLogout}
          currentEnvironment={currentEnvironment}
          onOpenEnvironmentModal={handleOpenEnvironmentModal}
          onOpenPrivacyModal={handleOpenPrivacyModal}
          onOpenProfilePage={() => currentUser && (getSessionToken() ? navigateToTab('community/me') : handleOpenProfilePage(currentUser))}
        />

        {/* Seasonal campaign: fixed 72-hour window; renders a slim ribbon across routes and the full feature on home. */}
        <WinterCelebration
          activeTab={activeTab}
          currentLang={currentLang}
          onNavigate={(tab) => navigateToTab(tab)}
        />

        {/* Give the community, workspace, reading hall, news desk, tools and the light home pages their own first screen. */}
        {!(activeTab === 'community' || activeTab.startsWith('community/') || activeTab === 'workspace' || activeTab === 'islamic_library' || inNews || isHomeStage || isToolPage) && promoStrip}

        {/* Main Container */}
        <main className={`${!isHomeStage && activeTab !== 'workspace' ? 'sham-7lol-canvas ' : ''}${activeTab === 'workspace' ? 'flex-1 min-h-72 flex flex-col max-w-[96rem] w-full mx-auto px-2 sm:px-4 py-2 sm:py-3' : inNews ? 'flex-1 max-w-7xl min-w-0 w-full mx-auto px-3 sm:px-7 pb-3 sm:pb-5' : isHomeStage ? 'flex-1 max-w-7xl w-full mx-auto px-3 sm:px-7 py-3 sm:py-6' : 'flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-10'}`}>
          {/* Universal Navigation Breadcrumbs Bar with Back to Home & Back to Previous */}
          {activeTab !== 'workspace' && activeTab !== 'home' && (
            <NavigationBreadcrumbs
              activeTab={activeTab}
              onNavigate={(tab) => navigateToTab(tab)}
              onGoBack={handleGoBack}
              canGoBack={historyStack.length > 1}
              previousTabLabel={
                historyStack.length > 1
                  ? historyStack[historyStack.length - 2]
                  : undefined
              }
              currentLang={currentLang}
              compact={activeTab === 'islamic_library' || inNews}
              onOpenPrintModal={handleOpenSpecModal}
            />
          )}

          {/* Universal 7lol.online Section Command Stage Header */}
          {!isHomeStage && activeTab !== 'workspace' && activeTab !== 'concentration' && (
            <Suspense fallback={null}>
              <SectionStageHeader
                activeTab={activeTab}
                currentLang={currentLang}
                bottleVolumeMl={formulation.bottleVolumeMl}
                concentrationPercent={formulation.concentrationPercent}
                currencyCode={currentEnvironment.currencyCode}
                savedCount={savedFormulas.length}
                activeProjectName={activeProject?.name}
                onNavigate={(tab) => navigateToTab(tab)}
                // P0.2: where the breadcrumbs show their full card, the stage header goes compact
                // (same badges/title/links, tighter) so content starts sooner. The quiet one-line
                // breadcrumb pages (news, home-stage tabs are suppressed anyway) and the reading
                // hall keep the full stage.
                compact={!['perfume_news', 'perfumes', 'more', 'sources'].includes(activeTab) && activeTab !== 'islamic_library'}
              />
            </Suspense>
          )}

          {FORMULATION_TABS.has(activeTab) && <ToolNotice currentLang={currentLang} onOpenSources={() => navigateToTab('sources')} />}

          {activeTab === 'studio' && (
            <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-400" aria-label="loading" /></div>}>
              <ProjectStudio
                lang={currentLang}
                projects={projects}
                activeProjectId={activeProjectId}
                legacyFormulas={savedFormulas}
                onCreate={handleCreateProject}
                onSelect={handleSelectProject}
                onUpdate={handleUpdateProject}
                onDuplicate={handleDuplicateProject}
                onArchive={handleArchiveProject}
                onRestore={handleRestoreProject}
                onDelete={handleDeleteProject}
                onSaveVersion={handleSaveProjectVersion}
                onRestoreVersion={handleRestoreProjectVersion}
                onImportLegacy={handleImportLegacyProjects}
                onImportProjects={handleImportProjects}
                onNavigate={(tab) => navigateToTab(tab)}
                onPrint={handleOpenSpecModal}
                onSaveFormula={handleOpenSaveModal}
                defaultCurrency={currentEnvironment.currencyCode}
              />
            </Suspense>
          )}

          {/* The home page mixes the two sections inside Act 2 right after the 7lol Hero Stage; «العطور» opens the perfume hub on its own. */}
          {activeTab === 'cosmetics' && (
            <Suspense fallback={<div className="py-16 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-rose-400" /></div>}>
              {/* المصنع البسيط (الموجود) والاستوديو المتقدم (إضافة جوجل استوديو) — وضعان في نفس القسم، لا يحذف أحدهما الآخر. */}
              <div className="max-w-3xl mx-auto mb-5 flex items-center gap-2 rounded-2xl border border-[#382428] bg-[#150f0d] p-2 shadow-md">
                {([
                  ['hub', pickArEn(currentLang, 'مصنع مستحضرات التجميل', 'Cosmetics workbench')],
                  ['studio', pickArEn(currentLang, 'استوديو التركيب المتقدم', 'Advanced formulation studio')],
                ] as Array<['hub' | 'studio', string]>).map(([view, label]) => (
                  <button
                    key={view}
                    type="button"
                    aria-pressed={cosmeticsView === view}
                    onClick={() => setCosmeticsView(view)}
                    className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition min-h-11 cursor-pointer ${cosmeticsView === view ? 'bg-[#ff5a1f] text-[#0b0907]' : 'text-[#d6c9b8] hover:bg-[#221716] hover:text-white'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {cosmeticsView === 'studio' ? (
                <CosmeticsStudio
                  currentLang={currentLang}
                  currencyCode={currentEnvironment.currencyCode}
                  onShowToast={(msg) => showToast(msg)}
                  onNavigate={(tabId) => navigateToTab(tabId)}
                  isStaticHosting={isStaticHosting}
                  onTransferFragranceToCalculator={(payload) => {
                    setFormulaTitle(payload.title);
                    setFormulaNotes(payload.notes);
                    setFormulation((prev) => ({
                      ...prev,
                      bottleVolumeMl: payload.bottleVolumeMl,
                      concentrationPercent: payload.concentrationPercent,
                      concentrationType: payload.concentrationType,
                    }));
                    navigateToTab('concentration');
                    showToast(fmt(L('toast_loaded_world_tpl'), { title: payload.title }));
                  }}
                />
              ) : (
                <CosmeticsHub currentLang={currentLang} onNavigate={(tabId) => navigateToTab(tabId)} />
              )}
            </Suspense>
          )}

          {/* «قسم المصممين»: the designer's journal + full simulation, in the perfume and the cosmetics sections. */}
          {(activeTab === 'perfume_designers' || activeTab === 'cosmetic_designers') && (
            <Suspense fallback={<div className="py-16 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-amber-700" /></div>}>
              <DesignersStudio key={activeTab} kind={activeTab === 'perfume_designers' ? 'perfume' : 'cosmetic'} currentLang={currentLang} onNavigate={(tabId) => navigateToTab(tabId)} />
            </Suspense>
          )}

          {activeTab === 'home' && (
            <HomeStart currentLang={currentLang} formulation={formulation} onOpenCalculator={openBeginnerFormula} onNavigate={(tabId) => navigateToTab(tabId)} />
          )}
          {activeTab === 'perfumes' && (
            <PerfumePath currentLang={currentLang} formulation={formulation} onOpenCalculator={openBeginnerFormula} onNavigate={(tabId) => navigateToTab(tabId)} />
          )}
          {activeTab === 'more' && (
            <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-400" aria-label="loading" /></div>}>
              <MorePage currentLang={currentLang} onNavigate={(tabId) => navigateToTab(tabId)}>
                <HomeHub
                  onNavigate={(tabId) => navigateToTab(tabId)}
                  currentLang={currentLang}
                  formulation={formulation}
                  pyramidNotes={pyramidNotes}
                  savedFormulas={savedFormulas}
                  currentEnvironment={currentEnvironment}
                  detailedAddress={detailedAddress}
                  currentUser={currentUser}
                  onOpenEnvironmentModal={handleOpenEnvironmentModal}
                  onOpenPrivacyModal={handleOpenPrivacyModal}
                  onOpenAuthModal={handleOpenAuthModal}
                  onOpenSpecModal={handleOpenSpecModal}
                  gatewaySlot={<SectionsGateway currentLang={currentLang} onNavigate={(tabId) => navigateToTab(tabId)} />}
                />
              </MorePage>
            </Suspense>
          )}
          {activeTab === 'sources' && (
            <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-400" aria-label="loading" /></div>}>
              <SourcesAndLimits currentLang={currentLang} onOpenPrivacy={handleOpenPrivacyModal} />
            </Suspense>
          )}
          {/* An old or mistyped link used to leave the page empty between the header and the footer. */}
          {!isKnownTab(activeTab) && (
            <section className="mx-auto max-w-xl py-16 text-center" role="alert">
              <h1 className="text-2xl font-extrabold text-[#f4ece2]">{pickArEn(currentLang, 'الصفحة دي مش موجودة', 'This page does not exist')}</h1>
              <p className="mt-3 text-base leading-relaxed text-[#d6c9b8]">{pickArEn(currentLang, 'ممكن يكون الرابط قديم أو مكتوب غلط. كل الأدوات موجودة في الرئيسية.', 'The link may be old or mistyped. Every tool is listed on the home page.')}</p>
              <button type="button" onClick={() => navigateToTab('home')} className="mt-6 min-h-12 rounded-xl bg-[#ff5a1f] px-6 text-sm font-bold text-[#0b0907] hover:bg-[#ff7442] cursor-pointer">{pickArEn(currentLang, 'ارجع للرئيسية', 'Back to home')}</button>
            </section>
          )}

{activeTab === 'concentration' && (
            <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
            <ConcentrationCalculator
              formulation={formulation}
              setFormulation={setFormulation}
              result={calculationResult}
              onSaveFormula={handleOpenSaveModal}
              onSendToCosting={() => navigateToTab('costing')}
              pyramidNotes={pyramidNotes}
              setPyramidNotes={setPyramidNotes}
              onNavigateToTab={(tab) => navigateToTab(tab)}
              currentLang={currentLang}
              currencyCode={currentEnvironment.currencyCode}
              macerationDays={macerationDays}
              setMacerationDays={setMacerationDays}
            />
            </Suspense>
          )}

        {activeTab === 'formula_intelligence' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" /></div>}>
            <FormulaIntelligence currentLang={currentLang} />
          </Suspense>
        )}

        {inNews && (
          <>
            <ErrorBoundary compact area="Perfume news" ar={currentLang === 'ar'}>
              <Suspense fallback={<p className="py-12 text-center text-stone-600" role="status">{pickArEn(currentLang, 'بنفتح مجلة شام…', 'Opening the Sham Journal…')}</p>}>
                <WorldPerfumeNews currentLang={currentLang} onApplyNewsNotesToCalculator={handleApplyToConcentrationCalculator} onAddNoteToPyramid={handleAddMaterialToPyramid} />
              </Suspense>
            </ErrorBoundary>
            <div className="mt-6"><Suspense fallback={null}><CommunityShareBar tab={activeTab} lang={currentLang} navigate={(tab) => navigateToTab(tab)} /></Suspense></div>
          </>
        )}

        {activeTab === 'islamic_library' && (
          <ErrorBoundary compact area="Islamic library" ar={currentLang === 'ar'}>
            <Suspense fallback={<div className="py-16 text-center text-emerald-900" role="status">
              <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3" aria-hidden="true" />
              {currentLang === 'ar' ? 'جاري فتح أرفف المكتبة…' : 'Opening the library shelves…'}
            </div>}>
              <IslamicLibrary currentLang={currentLang} />
            </Suspense>
          </ErrorBoundary>
        )}

        {activeTab === 'world_perfumes' && (
          <>
          <BookLibrary currentLang={currentLang} />
          <WorldPerfumesLibrary
            currentLang={currentLang}
            onLoadWorldFormula={handleLoadWorldFormula}
            onPrintWorldFormula={handlePrintWorldFormula}
          />
          </>
        )}

        {activeTab === 'molecule_studio' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <MoleculeStudio
            currentLang={currentLang}
            formulation={formulation}
            pyramidNotes={pyramidNotes}
            setPyramidNotes={setPyramidNotes}
            result={calculationResult}
            formulaTitle={formulaTitle}
            batchCode={batchCode}
            macerationDays={macerationDays}
            setMacerationDays={setMacerationDays}
            macerationStartDate={macerationStartDate}
            setMacerationStartDate={setMacerationStartDate}
            onOpenSpecModal={handleOpenSpecModal}
            onNavigateToTab={(tab) => navigateToTab(tab)}
            onLoadWorldFormula={handleLoadWorldFormula}
            onPrintWorldFormula={handlePrintWorldFormula}
          />
          </Suspense>
        )}

        {activeTab === 'raw_materials' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <RawMaterialsEncyclopedia
            key={materialSearch?.at ?? 'default'}
            currentLang={currentLang}
            initialSearch={materialSearch?.text}
            onAddMaterialToPyramid={handleAddMaterialToPyramid}
            favoriteMaterialIds={projects.find((project) => project.id === activeProjectId)?.favoriteMaterialIds ?? []}
            onToggleFavorite={activeProjectId ? handleToggleProjectFavorite : undefined}
            onAddIngredientToProject={activeProjectId ? handleAddProjectIngredient : undefined}
          />
          </Suspense>
        )}

        {activeTab === 'pyramid' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <PyramidCalculator
            currentLang={currentLang}
            formulation={formulation}
            pyramidNotes={pyramidNotes}
            setPyramidNotes={setPyramidNotes}
            result={calculationResult}
          />
          </Suspense>
        )}

        {activeTab === 'alcohol' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <AlcoholDilutionCalculator
            key={`${activeProjectId ?? 'unassigned'}:${alcoholPreset?.at ?? 'default'}`}
            currentLang={currentLang}
            initialFrom={alcoholPreset?.from ?? alcoholDilutionForCurrentWorkbench.sourceStrengthPercent}
            initialTarget={alcoholPreset?.to ?? alcoholDilutionForCurrentWorkbench.targetStrengthPercent}
            initialVolumeMl={alcoholPreset?.volume ?? alcoholDilutionForCurrentWorkbench.finalVolumeMl}
            onValuesChange={handleAlcoholDilutionChange}
          />
          </Suspense>
        )}

        {activeTab === 'costing' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <CostCalculator
            key={activeProjectId ?? 'unassigned-costing'}
            currentLang={currentLang}
            formulation={formulation}
            calculationResult={calculationResult}
            currentCurrencyCode={currentEnvironment.currencyCode}
            initialCosting={activeProjectId ? activeProject?.costing : standaloneCosting}
            onCostingChange={activeProjectId ? handleProjectCostingChange : handleStandaloneCostingChange}
            projectMode={Boolean(activeProjectId)}
          />
          </Suspense>
        )}

        {activeTab === 'library' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <FormulaLibrary
            currentLang={currentLang}
            savedFormulas={savedFormulas}
            onLoadFormula={handleLoadFormula}
            onDeleteFormula={handleDeleteFormula}
            onPrintFormula={handlePrintFormula}
            projects={projects}
            onOpenProject={(project) => { handleSelectProject(project); navigateToTab('studio'); }}
            onOpenStudio={() => navigateToTab('studio')}
          />
          </Suspense>
        )}

        {activeTab === 'workspace' && (
          <ErrorBoundary area="workspace" compact ar={currentLang === 'ar'}>
            <Suspense fallback={<div className="py-16 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-amber-700" /></div>}>
              <ShaheenWorkspace currentLang={currentLang} />
            </Suspense>
          </ErrorBoundary>
        )}

        {activeTab === 'designer' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <PerfumerDesignerLab
            currentLang={currentLang}
            formulaTitle={formulaTitle}
            setFormulaTitle={setFormulaTitle}
            formulation={formulation}
            setFormulation={setFormulation}
            pyramidNotes={pyramidNotes}
            setPyramidNotes={setPyramidNotes}
            macerationDays={macerationDays}
            setMacerationDays={setMacerationDays}
            isStaticHosting={isStaticHosting}
            onSyncNotice={(msg) => showToast(msg)}
            onOpenSaveModal={handleOpenSaveModal}
            onOpenSpecModal={handleOpenSpecModal}
            onNavigateToTab={(tab) => navigateToTab(tab)}
          />
          </Suspense>
        )}

        {activeTab === 'studio_3d' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <ThreePerfumeStudio
            currentLang={currentLang}
            formulaTitle={formulaTitle}
            batchCode={batchCode}
            formulation={formulation}
            onNavigate={(tab) => navigateToTab(tab)}
          />
          </Suspense>
        )}

        {activeTab === 'perfumer_analytics' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
            <PerfumerAnalytics
              savedFormulas={savedFormulas}
              currentLang={currentLang}
              onNavigateToTab={(tab) => navigateToTab(tab)}
              onOpenFormula={(f) => handleLoadFormula(f)}
            />
          </Suspense>
        )}

        {activeTab === 'perfume_atlas' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
            <PerfumeAtlasMap
              currentLang={currentLang}
              onAskShaheenPrompt={(prompt) => {
                window.dispatchEvent(new CustomEvent('open-ai-chat-with-prompt', { detail: prompt }));
              }}
            />
          </Suspense>
        )}

        {activeTab === 'perfumer_game' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
            <PerfumerAtelierGame currentLang={currentLang} />
          </Suspense>
        )}

        {activeTab === 'studio_voice' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
            <StudioVoiceHub currentLang={currentLang} />
          </Suspense>
        )}

        {activeTab === 'master_ai' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <PerfumerMasterLabView
            currentLang={currentLang}
            onApplyToConcentrationCalculator={handleApplyToConcentrationCalculator}
            onApplyToPyramidCalculator={handleApplyToPyramidCalculator}
            onRecordToRecipeLibrary={handleRecordToRecipeLibrary}
            onCalculateCosting={handleCalculateCosting}
            onPrintSpecSheet={handlePrintSpecSheetForFormula}
            onOpenTool={handleOpenShaheenTool}
          />
          </Suspense>
        )}

        {activeTab === 'academy' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
            <PerfumeAcademy currentLang={currentLang} onNavigate={(tab) => navigateToTab(tab)} />
          </Suspense>
        )}

        {activeTab === 'developer_level' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-700" aria-label="loading" /></div>}>
            <DeveloperLevel currentLang={currentLang} onNavigate={(tab) => navigateToTab(tab)} />
          </Suspense>
        )}

        {activeTab === 'guide' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <AgingAndFixativesGuide
            currentLang={currentLang}
            formulation={formulation}
            onOpenConsultation={(prompt) => {
              window.dispatchEvent(new CustomEvent('open-ai-chat-with-prompt', { detail: prompt }));
            }}
            onNavigateToTab={(tab) => navigateToTab(tab)}
          />
          </Suspense>
        )}

        {activeTab === 'maceration_simulator' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <div className="space-y-6 animate-in fade-in">
            <MacerationTimeSimulator
              currentLang={currentLang}
              initialStartDate={macerationStartDate}
              initialMacerationDays={macerationDays}
              initialVessel={macerationStorageType}
              formulaTitle={formulaTitle}
              batchCode={batchCode}
              onMacerationDaysChange={(days) => setMacerationDays(days)}
              onStartDateChange={(date) => setMacerationStartDate(date)}
              onVesselChange={setMacerationStorageType}
              onOpenConsultation={(prompt) => {
                window.dispatchEvent(new CustomEvent('open-ai-chat-with-prompt', { detail: prompt }));
              }}
              onNavigateToTab={(tab) => navigateToTab(tab)}
            />
          </div>
          </Suspense>
        )}

        {(activeTab === 'community' || activeTab.startsWith('community/')) && (
          <ErrorBoundary key={activeTab} area="community" compact ar={currentLang === 'ar'}>
            <Suspense fallback={<div className="py-24 text-center text-sm text-stone-500">…</div>}>
              <CommunityApp lang={currentLang} route={activeTab.slice('community/'.length)} navigate={navigateToTab} onSignedIn={syncCommunityUser} />
            </Suspense>
          </ErrorBoundary>
        )}

        {activeTab === 'store' && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <Storefront
            onClose={() => navigateToTab('home')}
            currentLang={currentLang}
            retailerId={isVerifiedCustomer(currentUser) ? currentUser?.id : undefined}
            signedIn={isVerifiedCustomer(currentUser)}
            onRequireAuth={handleOpenAuthModal}
            shaheenQuery={storeQuery}
          />
          </Suspense>
        )}

        {activeTab === 'productDetail' && productId && (
          <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-700" aria-label="loading" /></div>}>
          <ProductDetail
            productId={productId}
            currentLang={currentLang}
            signedIn={isVerifiedCustomer(currentUser)}
            onRequireAuth={handleOpenAuthModal}
            onClose={() => navigateToTab('store')}
          />
          </Suspense>
        )}

          {/* After the tool, once there is something to share. «شارك في المجتمع»: what the visitor made or asks in this section → a post, a discussion or a story. */}
          {SHARE_SECTIONS[activeTab] && !inNews && (
            <Suspense fallback={null}>
            <div className="mt-8"><CommunityShareBar
              tab={activeTab}
              lang={currentLang}
              navigate={(tab) => navigateToTab(tab)}
              fallback={FORMULA_SHARE_TABS.has(activeTab) ? () => formulaDraft(activeTab, {
                title: formulaTitle === 'خلطة شام الفاخرة' && currentLang !== 'ar' ? '' : formulaTitle,
                formulation, pyramidNotes, result: calculationResult,
                macerationDays: activeTab === 'maceration_simulator' || activeTab === 'concentration' ? macerationDays : undefined,
              }, currentLang) : activeTab === 'studio' && activeProject ? () => formulaDraft('studio', {
                title: activeProject.name, formulation: activeProject.formula.formulation, pyramidNotes: activeProject.pyramid, notes: activeProject.description,
              }, currentLang) : undefined}
            /></div>
            </Suspense>
          )}
      </main>

        {/* The banner follows the calculator: whoever opens the tool sees the tool first. */}
        {activeTab === 'concentration' && (
          <div className="sham-7lol-canvas contents">
            <Hero
              onQuickStart={(tab) => {
                navigateToTab(tab);
              }}
              currentLang={currentLang}
            />
          </div>
        )}
        {/* The shared local clock/weather dashboard: one optional space under every page, above the footer (P0.2). */}
        {clockDashboard}
        {(activeTab === 'home' || isToolPage) && promoStrip}
        </div>

      {/* Floating Interactive Master Perfumer AI Chatbot with Transfer Bridge */}
      <div className="sham-7lol-canvas contents">
        <PerfumerAIChatbot
          currentLang={currentLang}
          onApplyToConcentrationCalculator={handleApplyToConcentrationCalculator}
          onApplyToPyramidCalculator={handleApplyToPyramidCalculator}
          onRecordToRecipeLibrary={handleRecordToRecipeLibrary}
          onCalculateCosting={handleCalculateCosting}
          onPrintSpecSheet={handlePrintSpecSheetForFormula}
          onOpenTool={handleOpenShaheenTool}
          compactLauncher={inNews}
          hidden={activeTab === 'master_ai' || activeTab === 'workspace' || activeTab === 'islamic_library'}
        />

        {/* Sham Core services assistant: orders, store, bespoke, B2B, support (opposite corner to Shaheen) */}
        {activeTab !== 'workspace' && <ShamAssistant currentLang={currentLang} compactLauncher={inNews} />}

        {/* «مجلس المتخصصين»: استشارة علوم شاهين في أي قسم وفي أي وقت (وسط الشاشة السفلي) */}
        {activeTab !== 'islamic_library' && activeTab !== 'workspace' && <SpecialistsHub section={activeTab} lang={currentLang} />}

        {/* «الأيقونات العائمة»: شريط جانبي يظهر بس لما أيقونة تتخفي أو تتحرك — يرجّعها أو يرجّع أماكنها */}
        <FloatingDockManager lang={currentLang} onNavigate={(tab) => navigateToTab(tab)} activeTab={activeTab} />
      </div>
      {calculator !== 'closed' && (
        <ErrorBoundary compact area="Calculator" ar={currentLang === 'ar'} onReset={closeCalculator}>
          <Suspense fallback={<ClockCalculatorLoading lang={currentLang} />}>
            <EngineeringCalculator currentLang={currentLang} minimized={calculator === 'minimized'}
              behindModal={isAuthModalOpen || isSpecModalOpen || isSaveModalOpen || isEnvironmentModalOpen || isPrivacyModalOpen || isLegalCenterOpen}
              onMinimize={() => setCalculator('minimized')} onRestore={() => setCalculator('open')} onClose={closeCalculator} />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* Footer */}
      <Footer
        setActiveTab={(tab) => navigateToTab(tab)}
        currentLang={currentLang}
      />

      {/* Save Formula Modal */}
      {isSaveModalOpen && (
        <Suspense fallback={null}>
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={handleCloseSaveModal}
        >
          <div
            className="sham-7lol-canvas bg-[#14100c] w-full max-w-md rounded-2xl shadow-2xl border border-[#2e241d] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-stone-900 text-white flex items-center justify-between">
              <span className="text-sm font-bold flex items-center gap-2">
                <BookmarkPlus className="w-4 h-4 text-amber-400" />
                <span>{L('save_modal_title')}</span>
              </span>
              <button
                onClick={handleCloseSaveModal}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveActiveFormula} className="p-6 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-stone-800 block mb-1">
                  {L('lbl_name')}
                </label>
                <input
                  type="text"
                  required
                  value={formulaTitle}
                  onChange={(e) => setFormulaTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-900 focus:outline-none focus:border-amber-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-800 block mb-1">
                    {L('lbl_author')}
                  </label>
                  <input
                    type="text"
                    value={formulaAuthor}
                    onChange={(e) => setFormulaAuthor(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-none focus:border-amber-700"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-800 block mb-1">
                    {L('lbl_batch')}
                  </label>
                  <input
                    type="text"
                    value={batchCode}
                    onChange={(e) => setBatchCode(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono-numbers text-stone-900 focus:outline-none focus:border-amber-700"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-stone-800 block mb-1">
                  {L('lbl_maceration')}
                </label>
                <LocalizedNumberInput
                  lang={currentLang}
                  integer
                  min={1}
                  max={365}
                  value={macerationDays}
                  onValue={(n) => setMacerationDays(normalizeMacerationDuration(n))}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono-numbers text-stone-900 focus:outline-none focus:border-amber-700"
                />
              </div>

              <div>
                <label className="font-semibold text-stone-800 block mb-1">
                  {L('lbl_notes')}
                </label>
                <textarea
                  rows={3}
                  value={formulaNotes}
                  onChange={(e) => setFormulaNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-none focus:border-amber-700"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseSaveModal}
                  className="px-4 py-2 text-stone-600 hover:bg-stone-100 rounded-lg font-medium cursor-pointer"
                >
                  {L('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-800 hover:bg-amber-900 text-white font-semibold rounded-lg shadow-sm cursor-pointer"
                >
                  {L('confirm_save')}
                </button>
              </div>
            </form>
          </div>
        </div>
        </Suspense>
      )}

      {/* Printable Manufacturing Specification Sheet Modal */}
      {isSpecModalOpen && (
        <Suspense fallback={null}>
        <ManufacturingSpecSheet
          formulaTitle={formulaTitle}
          author={formulaAuthor}
          batchCode={batchCode}
          notes={formulaNotes}
          macerationDays={macerationDays}
          formulation={formulation}
          pyramidNotes={pyramidNotes}
          calculationResult={calculationResult}
          detailedAddress={detailedAddress}
          currentLang={currentLang}
          onClose={handleCloseSpecModal}
        />
        </Suspense>
      )}

      <div className="sham-7lol-canvas contents">
        {/* User Profile Page */}
        {showProfilePage && profileUser && (
            <Suspense fallback={null}>
          <UserProfilePage
            user={profileUser}
            currentLang={currentLang}
            isAdmin={false}
            onLogout={handleLogout}
            onClose={handleCloseProfilePage}
          />
            </Suspense>
        )}

        {/* User Authentication & Account Modal */}
        {isAuthModalOpen && (
          <Suspense fallback={null}>
            <AuthModal
            currentLang={currentLang}
            onSuccess={handleAuthSuccess}
            onOpenPrivacyPolicy={() => {
              handleCloseAuthModal();
              handleOpenPrivacyModal();
            }}
            onClose={handleCloseAuthModal}
          />
          </Suspense>
        )}

        {/* World Countries & Detailed Facility Address Modal */}
        {isEnvironmentModalOpen && (
          <Suspense fallback={null}>
            <CountryAndAddressModal
            currentProfile={currentEnvironment}
            currentAddress={detailedAddress}
            currentUser={currentUser}
            onUpdateProfile={handleUpdateEnvironment}
            onUpdateAddress={(newAddr) => {
              setDetailedAddress(newAddr);
              showToast(fmt(L('toast_addr_saved_tpl'), { name: newAddr.labOrFacilityName || newAddr.city || '' }));
            }}
            onApplyRegionalFormulaToWorkbench={handleApplyToConcentrationCalculator}
            onClose={handleCloseEnvironmentModal}
            currentLang={currentLang}
            onSelectLanguage={handleSelectLanguage}
          />
          </Suspense>
        )}

        {/* User Data Protection & GDPR Privacy Modal */}
        {isPrivacyModalOpen && (
          <Suspense fallback={null}>
            <DataPrivacyModal
            currentLang={currentLang}
            currentUser={currentUser}
            onUserDataWiped={handleUserDataWiped}
            onClose={handleClosePrivacyModal}
          />
          </Suspense>
        )}

        {/* Legal Center — L-08..L-20, L-37 Fix: شامل الشروط والخصوصية وUN1266 وAI */}
        {isLegalCenterOpen && (
            <Suspense fallback={null}>
          <LegalCenter
            currentLang={currentLang}
            initialTab={legalInitialTab as any}
            onClose={() => {
              activeModalsRef.current.legal = false;
              setIsLegalCenterOpen(false);
            }}
          />
            </Suspense>
        )}

        {/* Cookie Consent Banner — L-12 Fix: GDPR/ePrivacy consent */}
        <CookieConsent currentLang={currentLang} onOpenPolicy={() => { setLegalInitialTab('cookies'); setIsLegalCenterOpen(true); activeModalsRef.current.legal = true; }} />
      </div>

      </div>
      </ClockToolsProvider>
    </LanguageProvider>
  );
}
