import React, { useState, useEffect } from 'react';
import {
  FlaskConical,
  Beaker,
  Scale,
  Sparkles,
  Newspaper,
  Flame,
  Globe,
  TrendingUp,
  Crown,
  Compass,
  Award,
  BookOpen,
  Leaf,
  Droplets,
  Flower2,
  Gem,
  Layers,
  Wind,
  Atom,
  PenLine,
  Sliders,
  Wine,
  Gauge,
  Thermometer,
  ShieldCheck,
  DollarSign,
  Receipt,
  Calculator,
  Bot,
  Brain,
  Wand2,
  MessageSquare,
  BookmarkPlus,
  Archive,
  FileText,
  Hourglass,
  Clock,
  Calendar,
  ShieldAlert,
  MapPin,
  Building,
  Shield,
  Lock,
  Key,
  ChevronRight,
  ChevronLeft,
  Play,
  Pause,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Radio,
  SlidersHorizontal,
  Store,
  Gift,
  // «جديد من جوجل استوديو»: أيقونات نافذة المعاينة وتبويب التقييمات.
  Eye,
  Star,
  ThumbsUp,
  X,
  MessageSquarePlus,
  GraduationCap,
  ClipboardList,
} from 'lucide-react';
// «جديد من جوجل استوديو»: حركة «motion/react» بمقاطع AnimatePresence واحترام تفضيل تقليل الحركة.
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
// «نظافة اللغة الرقمية»: حقل ساعات الثبات في نموذج التقييم يتبع لغة الموقع لا لغة المتصفح.
import { LocalizedNumberInput } from './LocalizedNumberInput';
// عدد البوابات بيتكتب بأرقام لغة الموقع (والمنهج بيضيف بوابة من غير ما نعدّل نصوص ١٣ لغة).
import { formatLocalizedNumber } from '../لغات/numerals';
// «جديد من جوجل استوديو»: تقييمات التركيبات الإيجابية (تبويب «تقييمات العطور»).
import {
  addFormulaReview,
  getAvailableFormulasForReview,
  getFormulaPositiveReviews,
  getHelpfulVotedIds,
  voteFormulaReviewHelpful,
  type FormulaFamilyFilter,
  type FormulaReviewItem,
} from '../utils/formulaReviews';

import heroImg from '../assets/images/hero_luxury_perfume_1791692409081.jpg';
import labImg from '../assets/images/perfume_lab_compounding_1791692420116.jpg';
import newsImg from '../assets/images/niche_perfume_reveal_1791968798991.jpg';
import pyramidImg from '../assets/images/perfume_ingredients_pyramid_1791692429360.jpg';
// «جديد من جوجل استوديو»: غلاف نافذة التجميل وبطاقات تقييمات التركيبات.
import cosmeticSerumImg from '../assets/images/cosmetic_serum_studio_1795967644871.jpg';
import cosmeticCreamImg from '../assets/images/cosmetic_cream_jar_1795967643525.jpg';
import storeCampaignImg from '../assets/images/store_campaign_lifestyle.jpg';

import { SupportedLanguage } from '../types/i18n';
import { FormulationState, PyramidNote, SavedFormula } from '../types/perfume';
import { UserEnvironmentProfile } from '../utils/environmentAdapter';
import { UserDetailedAddress } from '../types/address';
import { UserProfile } from '../types/auth';
import { STATS_BADGE_EN, PORTAL_NEWS_EN } from '../لغات/localizedHub';
import { isRTL } from '../لغات/localizedContent';
import { LText, makeT, loc, fmt, LOCALE_MAP, pickArEn } from '../لغات/localize';
import { uiLabel } from '../لغات/uiTextL10n';
import { designersText } from '../لغات/designersL10n';
import { lazy, Suspense } from 'react';
// «جديد من جوجل استوديو»: the portal windows as a 3D room — an extra view, loaded only when picked.
const HomeARPortals = lazy(() => import('./HomeARPortals').then((m) => ({ default: m.HomeARPortals })));
import type { ARPortalItem } from './HomeARPortals';
import { loadLiveNews, relativeTime, type NewsFile } from '../utils/liveNews';
import { PORTAL_L10N as PORTAL_L10N_BASE, NEWS_L10N_A, NewsL10N } from '../لغات/hubL10n';

// تحسين الأداء: تحميل مؤجل للمكونات الثقيلة
import { NEWS_L10N_B } from '../لغات/hubL10n2';
import { NEWS_L10N_C } from '../لغات/hubL10n3';
import { mergeHubL10n } from '../لغات/hubL10nExt';
import { freeShippingOffer, freeShippingSentence } from '../utils/freeShipping';
import { useStoreMoney } from '../utils/storeCheckout';

interface PortalNewsItem {
  id: string;
  badge: string;
  title: string;
  description: string;
  metric: string;
  timestamp: string;
  actionHint: string;
  onSpecialAction?: () => void;
}

interface PortalDefinition {
  id: string;
  targetTab: string;
  category: 'lab' | 'knowledge' | 'business' | 'ai_news';
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  accentColor: string;
  borderGlow: string;
  icons: Array<React.ComponentType<{ className?: string }>>;
  news: PortalNewsItem[];
  statsBadge: string;
  imageThumbnail?: string;
  onSpecialAction?: () => void;
}


const S = {
  hero_badge: { ar: 'البوابة الرئيسية المتكاملة لجميع أقسام المعمل ومنصات العطور', en: 'Integrated Master Command Suite for All Laboratory & Perfume Portals', fr: 'Suite de commande intégrée pour tous les portails laboratoire & parfum', es: 'Suite de mando integrada para todos los portales de laboratorio y perfumes', it: 'Suite di comando integrata per tutti i portali laboratorio e profumi', de: 'Integrierte Master-Suite für alle Labor- und Parfümportale', ru: 'Единый командный центр всех разделов лаборатории и парфюмерии', zh: '覆盖全部实验室与香水门户的一体化指挥中心', tr: 'Tüm laboratuvar ve parfüm portalları için entegre komuta merkezi', fa: 'مرکز فرماندهی یکپارچه همه بخش‌های آزمایشگاه و پلتفرم عطر', is: 'Samþætt stjórnstöð fyrir allar rannsóknarstofu- og ilmvatnsgáttir', sq: 'Qendra e integruar për të gjitha portalet e laboratorit dhe parfumerisë', ps: 'د لابراتوار او عطرونو د ټولو پورټلونو یوځای شوی مرکز' },
  hero_title: { ar: 'صمم عطرك مع شام', en: 'Design Your Perfume with Sham', fr: 'Créez votre parfum avec Sham', es: 'Diseña tu perfume con Sham', it: 'Crea il tuo profumo con Sham', de: 'Gestalten Sie Ihr Parfüm mit Sham', ru: 'Создайте свой аромат с Sham', zh: '与 Sham 一同设计您的香水', tr: 'Parfümünüzü Sham ile tasarlayın', fa: 'عطر خود را با شام بسازید', is: 'Hannaðu ilmvatnið þitt með Sham', sq: 'Dizajnoni parfumin tuaj me Sham', ps: 'خپل عطر له شام سره ډیزاین کړئ' },
  hero_sub: { ar: 'نوافذ احترافية حية تجمع كافة منافذ وأقسام الموقع', en: 'Live interactive windows connecting every laboratory portal', fr: 'Fenêtres interactives reliant tous les portails du laboratoire', es: 'Ventanas interactivas que conectan todos los portales del laboratorio', it: 'Finestre interattive che collegano tutti i portali del laboratorio', de: 'Interaktive Fenster, die alle Laborportale verbinden', ru: 'Живые интерактивные окна, объединяющие все порталы лаборатории', zh: '连接全部实验室门户的实时互动窗口', tr: 'Tüm laboratuvar portallarını birleştiren canlı etkileşimli pencereler', fa: 'پنجره‌های تعاملی زنده که همه درگاه‌های آزمایشگاه را به هم متصل می‌کنند', is: 'Gagnvirkir gluggar sem tengja allar rannsóknarstofugáttir', sq: 'Dritare ndërvepruese që lidhin të gjitha portalet e laboratorit', ps: 'متقابلې کړکۍ چې د لابراتوار ټول پورټلونه سره نښلوي' },
  hero_p: { ar: 'مرحباً بك في المركز القيادي الموحد. استعرض أدناه نوافذ الأقسام التفاعلية؛ حيث تتغير الأيقونات والمحتويات تلقائياً داخل كل نافذة لتعرض لك آخر الأخبار، الحسابات اللحظية، وتحديثات المعمل كأنه خبر متجدد مباشر عن كل منفذ.', en: 'Welcome to your unified command lab. Explore the interactive portals below with continuous updates, real-time calculations, and industry insights.', fr: 'Bienvenue dans votre laboratoire de commandement unifié. Explorez les portails interactifs ci-dessous : mises à jour continues, calculs en temps réel et analyses du secteur.', es: 'Bienvenido a tu laboratorio de mando unificado. Explora los portales interactivos con actualizaciones continuas, cálculos en tiempo real y análisis del sector.', it: 'Benvenuto nel tuo laboratorio di comando unificato. Esplora i portali interattivi con aggiornamenti continui, calcoli in tempo reale e analisi di settore.', de: 'Willkommen in Ihrem vereinheitlichten Kommandolabor. Entdecken Sie die interaktiven Portale mit fortlaufenden Updates, Echtzeitberechnungen und Branchenanalysen.', ru: 'Добро пожаловать в единый командный центр. Изучите интерактивные порталы ниже: непрерывные обновления, расчёты в реальном времени и отраслевые обзоры.', zh: '欢迎来到统一指挥实验室。下方互动门户持续更新，提供实时计算与行业洞察。', tr: 'Birleşik komuta laboratuvarınıza hoş geldiniz. Aşağıdaki etkileşimli portallar; sürekli güncellemeler, gerçek zamanlı hesaplamalar ve sektör analizleri sunar.', fa: 'به مرکز فرماندهی یکپارچه خوش آمدید. درگاه‌های تعاملی زیر را کاوش کنید: به‌روزرسانی مداوم، محاسبات لحظه‌ای و تحلیل‌های صنعت.', is: 'Velkomin í sameinaða rannsóknarstofu. Skoðaðu gagnvirkar gáttir hér að neðan með stöðugum uppfærslum, rauntímaútreikningum og innsýn úr greininni.', sq: 'Mirë se vini në laboratorin e unifikuar. Eksploroni portalet ndërvepruese më poshtë me përditësime të vazhdueshme, llogaritje në kohë reale dhe analiza të industrisë.', ps: 'یوځای شوي لابراتوار ته ښه راغلاست. لاندې متقابل پورټلونه وګورئ چې پرله‌پسې تازه معلومات، د مالیکولي محاسبې په ژوندۍ بڼه او د صنعت شننې وړاندې کوي.' },
  live_status_lbl: { ar: 'حالة التحديث:', en: 'Live Status:', fr: 'Statut :', es: 'Estado:', it: 'Stato:', de: 'Status:', ru: 'Статус:', zh: '实时状态：', tr: 'Durum:', fa: 'وضعیت به‌روزرسانی:', is: 'Staða í beinni:', sq: 'Gjendja në kohë reale:', ps: 'ژوندۍ وضع:' },
  live_status_val: { ar: 'بث أخبار حي ومستمر', en: 'Continuous Live Feed', fr: 'Flux continu en direct', es: 'Transmisión continua en vivo', it: 'Flusso continuo in diretta', de: 'Kontinuierlicher Live-Feed', ru: 'Непрерывная живая лента', zh: '持续实时推送', tr: 'Kesintisiz canlı akış', fa: 'جریان زنده و مداوم اخبار', is: 'Stöðug bein útsending', sq: 'Transmetim i vazhdueshëm', ps: 'پرله‌پسې ژوندۍ خپرونه' },
  climate_lbl: { ar: 'البلد والمناخ:', en: 'Country & Climate:', fr: 'Pays et climat :', es: 'País y clima:', it: 'Paese e clima:', de: 'Land & Klima:', ru: 'Страна и климат:', zh: '国家与气候：', tr: 'Ülke ve iklim:', fa: 'کشور و اقلیم:', is: 'Land og loftslag:', sq: 'Shteti dhe klima:', ps: 'هېواد او اقلیم:' },
  saved_lbl: { ar: 'الوصفات المحفوظة:', en: 'Saved Formulas:', fr: 'Formules enregistrées :', es: 'Fórmulas guardadas:', it: 'Formule salvate:', de: 'Gespeicherte Formeln:', ru: 'Сохранённые формулы:', zh: '已保存配方：', tr: 'Kaydedilen formüller:', fa: 'فرمول‌های ذخیره‌شده:', is: 'Vistaðar formúlur:', sq: 'Formulat e ruajtura:', ps: 'ساتل شوي فورمولونه:' },
  formulas_word: { ar: 'تركيبة', en: 'Formulas', fr: 'formules', es: 'fórmulas', it: 'formule', de: 'Formeln', ru: 'формул', zh: '个配方', tr: 'formül', fa: 'فرمول', is: 'formúlur', sq: 'formula', ps: 'فورمولونه' },
  user_lbl: { ar: 'المستخدم:', en: 'User:', fr: 'Utilisateur :', es: 'Usuario:', it: 'Utente:', de: 'Benutzer:', ru: 'Пользователь:', zh: '用户：', tr: 'Kullanıcı:', fa: 'کاربر:', is: 'Notandi:', sq: 'Përdoruesi:', ps: 'کارن:' },
  guest: { ar: 'ضيف المعمل', en: 'Lab Guest', fr: 'Invité du laboratoire', es: 'Invitado del laboratorio', it: 'Ospite del laboratorio', de: 'Laborgast', ru: 'Гость лаборатории', zh: '实验室访客', tr: 'Laboratuvar konuğu', fa: 'مهمان آزمایشگاه', is: 'Gestur rannsóknarstofu', sq: 'Vizitor i laboratorit', ps: 'د لابراتوار مېلمه' },
  open_lab_calc: { ar: 'دخول حاسبة المعمل الفورية', en: 'Open Lab Calculator', fr: 'Ouvrir le calculateur', es: 'Abrir la calculadora', it: 'Apri il calcolatore', de: 'Rechner öffnen', ru: 'Открыть калькулятор', zh: '打开实验室计算器', tr: 'Hesaplayıcıyı aç', fa: 'باز کردن ماشین‌حساب آزمایشگاه', is: 'Opna reiknivél rannsóknarstofu', sq: 'Hap kalkulatorin e laboratorit', ps: 'د لابراتوار محاسبه پرانیزئ' },
  global_trends: { ar: 'أحدث أخبار العطور بالعالم', en: 'Global Fragrance Trends', fr: 'Tendances mondiales de la parfumerie', es: 'Tendencias globales del perfume', it: 'Tendenze globali del profumo', de: 'Globale Dufttrends', ru: 'Мировые тренды парфюмерии', zh: '全球香水潮流', tr: 'Küresel parfüm trendleri', fa: 'ترندهای جهانی عطر', is: 'Alþjóðlegir ilmstraumar', sq: 'Prirjet globale të aromave', ps: 'د عطرو نړیوال بهیرونه' },
  consult_ai: { ar: 'استشر الخبير شاهين', en: 'Consult Master Shahin', fr: 'Consulter Maître Shahin', es: 'Consultar al Maestro Shahin', it: 'Consulta il Maestro Shahin', de: 'Meister Shahin fragen', ru: 'Спросить мастера Шахина', zh: '咨询 Shahin 大师', tr: 'Usta Shahin’e danış', fa: 'مشورت با استاد شاهین', is: 'Ráðfærðu þig við Shahin meistara', sq: 'Konsulto Mjeshtrin Shahin', ps: 'له استاد شاهین سره مشوره وکړئ' },
  alt_hero: { ar: 'معمل صمم عطرك مع شام', en: 'Design Your Perfume with Sham lab', fr: 'Laboratoire — créez votre parfum avec Sham', es: 'Laboratorio — diseña tu perfume con Sham', it: 'Laboratorio — crea il tuo profumo con Sham', de: 'Labor — Gestalten Sie Ihr Parfüm mit Sham', ru: 'Лаборатория «Создай свой аромат с Sham»', zh: '与 Sham 一起设计香水的实验室', tr: 'Parfümünüzü Sham ile tasarlayın laboratuvarı', fa: 'آزمایشگاه ساخت عطر با شام', is: 'Rannsóknarstofa Sham fyrir ilmvatn', sq: 'Laboratori i parfumerisë Sham', ps: 'د شام د عطرو لابراتوار' },
  network_badge: { ar: 'شبكة منافذ منصة شام الحرفية', en: 'Sham Artisanal Portals Network', fr: 'Réseau des portails artisanaux Sham', es: 'Red de portales artesanales de Sham', it: 'Rete dei portali artigianali Sham', de: 'Sham-Portalnetzwerk für Handwerkskunst', ru: 'Сеть порталов ремесленной платформы Sham', zh: 'Sham 匠心门户网络', tr: 'Sham zanaat portal ağı', fa: 'شبکه درگاه‌های صنعتگری شام', is: 'Net gátta Sham fyrir handverksilm', sq: 'Rrjeti i portaleve artizanale Sham', ps: 'د شام د لاسي عطر جوړونې د پورټلونو شبکه' },
  hero_quote: { ar: '«منافذ تخصصية تجمع كل ما يحتاجه صانع العطور من الحسابات الرياضية الدقيقة إلى الأخبار العالمية وأسرار الصنعة»', en: '«Specialized portals uniting precision compounding mathematics, world industry reports, and artisan secrets»', fr: '« Des portails spécialisés réunissant mathématiques de précision, rapports mondiaux et secrets d’atelier »', es: '«Portales especializados que unen matemáticas de precisión, informes mundiales y secretos artesanales»', it: '«Portali specializzati che uniscono matematica di precisione, report mondiali e segreti artigianali»', de: '«Spezialisierte Portale — Präzisionsmathematik, Weltberichte und Handwerksgeheimnisse»', ru: '«Специализированные порталы: точные расчёты, мировые обзоры и секреты мастерства»', zh: '「专业门户：从精密计算到全球资讯与匠艺秘诀」', tr: '«Uzman portallar: hassas hesaplamalar, dünya raporları ve zanaat sırları»', fa: '«درگاه‌های تخصصی: از محاسبات دقیق تا اخبار جهانی و رازهای صنعتگری»', is: '„Sérhæfðar gáttir sameina nákvæma blöndunarútreikninga, fréttir úr alþjóðlegum iðnaði og leyndardóma handverksins.“', sq: '„Portale të specializuara bashkojnë llogaritjet e sakta të formulimit, lajmet botërore të industrisë dhe sekretet artizanale.“', ps: '«تخصصي پورټلونه دقیق فورمولونه، د نړیوال صنعت خبرونه او د عطر جوړونې رازونه سره یوځای کوي.»' },
  dispatch_lbl: { ar: 'نشرة منافذ المعمل', en: 'Lab Portals Dispatch', fr: 'Dépêche des portails', es: 'Boletín de portales', it: 'Bollettino dei portali', de: 'Portal-Depesche', ru: 'Бюллетень порталов', zh: '实验室门户快讯', tr: 'Portal bülteni', fa: 'نامه اطلاعاتی درگاه‌ها', is: 'Fréttir frá rannsóknarstofugáttum', sq: 'Buletini i portaleve të laboratorit', ps: 'د لابراتوار پورټلونو خبرپاڼه' },
  updates_every: { ar: 'تحديث دوري كل 4 ثوانٍ:', en: 'Live updates every 4s:', fr: 'Mises à jour toutes les 4 s :', es: 'Actualización cada 4 s:', it: 'Aggiornamenti ogni 4 s:', de: 'Updates alle 4 Sek.:', ru: 'Обновление каждые 4 с:', zh: '每 4 秒刷新：', tr: 'Her 4 sn’de güncelleme:', fa: 'به‌روزرسانی هر ۴ ثانیه:', is: 'Beinar uppfærslur á 4 sekúndna fresti:', sq: 'Përditësime çdo 4 sekonda:', ps: 'ژوندۍ تازه‌کېدنه هر ۴ ثانیې:' },
  pause_cycle: { ar: 'إيقاف التدوير التلقائي', en: 'Pause Auto-Cycle', fr: 'Suspendre le cycle auto', es: 'Pausar ciclo automático', it: 'Pausa ciclo automatico', de: 'Auto-Rotation pausieren', ru: 'Остановить автопрокрутку', zh: '暂停自动轮播', tr: 'Otomatik döngüyü durdur', fa: 'توقف چرخش خودکار', is: 'Gera hlé á sjálfvirkri hringrás', sq: 'Ndalo ciklin automatik', ps: 'اتومات ګرځېدل ودروئ' },
  resume_cycle: { ar: 'تشغيل التدوير التلقائي', en: 'Resume Auto-Cycle', fr: 'Reprendre le cycle auto', es: 'Reanudar ciclo automático', it: 'Riprendi ciclo automatico', de: 'Auto-Rotation fortsetzen', ru: 'Возобновить автопрокрутку', zh: '恢复自动轮播', tr: 'Otomatik döngüyü sürdür', fa: 'ادامه چرخش خودکار', is: 'Halda sjálfvirkri hringrás áfram', sq: 'Vazhdo ciklin automatik', ps: 'اتومات ګرځېدل بېرته پیل کړئ' },
  pause_feed: { ar: 'إيقاف البث', en: 'Pause Feed', fr: 'Suspendre le flux', es: 'Pausar transmisión', it: 'Pausa flusso', de: 'Feed pausieren', ru: 'Пауза', zh: '暂停推送', tr: 'Akışı durdur', fa: 'توقف پخش', is: 'Gera hlé á straumnum', sq: 'Ndalo transmetimin', ps: 'خپرونه ودروئ' },
  resume_feed: { ar: 'تشغيل البث', en: 'Resume Feed', fr: 'Reprendre le flux', es: 'Reanudar transmisión', it: 'Riprendi flusso', de: 'Feed fortsetzen', ru: 'Продолжить', zh: '恢复推送', tr: 'Akışı sürdür', fa: 'ادامه پخش', is: 'Halda straumnum áfram', sq: 'Vazhdo transmetimin', ps: 'خپرونه بېرته پیل کړئ' },
  zone3_title: { ar: 'نوافذ أقسام المعمل ومنافذ المنصة', en: 'Laboratory & Platform Portals', fr: 'Portails laboratoire & plateforme', es: 'Portales de laboratorio y plataforma', it: 'Portali laboratorio e piattaforma', de: 'Labor- & Plattformportale', ru: 'Порталы лаборатории и платформы', zh: '实验室与平台门户', tr: 'Laboratuvar ve platform portalları', fa: 'درگاه‌های آزمایشگاه و پلتفرم', is: 'Rannsóknarstofu- og vefgáttir', sq: 'Portalet e laboratorit dhe platformës', ps: 'د لابراتوار او پلیټفارم پورټلونه' },
  portals_badge: { ar: '12 نافذة متجددة', en: '12 Live Portals', fr: '12 portails en direct', es: '12 portales en vivo', it: '12 portali in diretta', de: '12 Live-Portale', ru: '12 живых порталов', zh: '12 个实时门户', tr: '12 canlı portal', fa: '۱۲ درگاه زنده', is: '12 gáttir í beinni', sq: '12 portale aktive', ps: '۱۲ ژوندۍ پورټلونه' },
  zone3_p: { ar: 'كل نافذة تعرض أيقونات وأخباراً ومعلومات متغيرة آلياً تمثل النبض الحي لذلك القسم', en: 'Each portal dynamically displays icons, metrics, and real-time updates representing that department.', fr: 'Chaque portail affiche icônes, métriques et mises à jour en temps réel du département.', es: 'Cada portal muestra iconos, métricas y actualizaciones en tiempo real de ese departamento.', it: 'Ogni portale mostra icone, metriche e aggiornamenti in tempo reale del dipartimento.', de: 'Jedes Portal zeigt Symbole, Kennzahlen und Echtzeit-Updates der Abteilung.', ru: 'Каждый портал динамически показывает иконки, метрики и обновления своего отдела.', zh: '每个门户动态展示该部门的图标、指标与实时更新。', tr: 'Her portal; o departmanın simgelerini, ölçümlerini ve gerçek zamanlı güncellemelerini gösterir.', fa: 'هر درگاه به‌صورت پویا نمادها، شاخص‌ها و به‌روزرسانی‌های لحظه‌ای آن بخش را نمایش می‌دهد.', is: 'Hver gátt sýnir tákn, mælikvarða og rauntímauppfærslur frá viðkomandi deild.', sq: 'Çdo portal shfaq ikona, tregues dhe përditësime në kohë reale nga departamenti përkatës.', ps: 'هر پورټل د خپلې څانګې نښې، شمېرې او د وخت پر بنسټ تازه معلومات ښيي.' },
  cat_all: { ar: 'كافة المنافذ (12)', en: 'All Portals (12)', fr: 'Tous les portails (12)', es: 'Todos los portales (12)', it: 'Tutti i portali (12)', de: 'Alle Portale (12)', ru: 'Все порталы (12)', zh: '全部门户（12）', tr: 'Tüm portallar (12)', fa: 'همه درگاه‌ها (۱۲)', is: 'Allar gáttir (12)', sq: 'Të gjitha portalet (12)', ps: 'ټول پورټلونه (12)' },
  cat_lab: { ar: 'المعمل والحسابات (4)', en: 'Lab & Compounding (4)', fr: 'Laboratoire & composition (4)', es: 'Laboratorio y composición (4)', it: 'Laboratorio e composizione (4)', de: 'Labor & Komposition (4)', ru: 'Лаборатория и расчёты (4)', zh: '实验室与配方（4）', tr: 'Laboratuvar ve formülasyon (4)', fa: 'آزمایشگاه و فرمولاسیون (۴)', is: 'Rannsóknarstofa og blöndun (4)', sq: 'Laboratori dhe formulimi (4)', ps: 'لابراتوار او فورمول جوړونه (4)' },
  cat_knowledge: { ar: 'المعرفة والوصفات (3)', en: 'Knowledge & Formulas (3)', fr: 'Savoir & formules (3)', es: 'Conocimiento y fórmulas (3)', it: 'Conoscenza e formule (3)', de: 'Wissen & Formeln (3)', ru: 'Знания и формулы (3)', zh: '知识与配方（3）', tr: 'Bilgi ve formüller (3)', fa: 'دانش و فرمول‌ها (۳)', is: 'Þekking og formúlur (3)', sq: 'Njohuri dhe formula (3)', ps: 'پوهه او فورمولونه (3)' },
  cat_business: { ar: 'التجارة والمقر (2)', en: 'Business & Facility (2)', fr: 'Affaires & établissement (2)', es: 'Negocios e instalaciones (2)', it: 'Affari e sede (2)', de: 'Geschäft & Standort (2)', ru: 'Бизнес и предприятие (2)', zh: '商业与设施（2）', tr: 'İşletme ve tesis (2)', fa: 'کسب‌وکار و مرکز (۲)', is: 'Viðskipti og aðstaða (2)', sq: 'Biznesi dhe ambientet (2)', ps: 'سوداګري او تاسیسات (2)' },
  cat_ai: { ar: 'الذكاء والأخبار (3)', en: 'AI & Trends (3)', fr: 'IA & tendances (3)', es: 'IA y tendencias (3)', it: 'IA e tendenze (3)', de: 'KI & Trends (3)', ru: 'ИИ и тренды (3)', zh: 'AI 与趋势（3）', tr: 'YZ ve trendler (3)', fa: 'هوش مصنوعی و ترندها (۳)', is: 'Gervigreind og straumar (3)', sq: 'AI dhe tendencat (3)', ps: 'AI او بهیرونه (3)' },
  live_sync: { ar: 'متصل بالمعمل', en: 'Live Sync', fr: 'Sync en direct', es: 'Sincronización en vivo', it: 'Sincronizzazione live', de: 'Live-Sync', ru: 'Синхронизация', zh: '实时同步', tr: 'Canlı eşitleme', fa: 'همگام‌سازی زنده', is: 'Samstillt í beinni', sq: 'Sinkronizim në kohë reale', ps: 'په ژوندۍ بڼه هممهاله' },
  prev_update: { ar: 'الخبر السابق عن المنفذ', en: 'Previous update', fr: 'Mise à jour précédente', es: 'Actualización anterior', it: 'Aggiornamento precedente', de: 'Vorheriges Update', ru: 'Предыдущее обновление', zh: '上一条更新', tr: 'Önceki güncelleme', fa: 'به‌روزرسانی قبلی', is: 'Fyrri uppfærsla', sq: 'Përditësimi i mëparshëm', ps: 'مخکینی تازه خبر' },
  next_update: { ar: 'الخبر التالي عن المنفذ', en: 'Next update', fr: 'Mise à jour suivante', es: 'Actualización siguiente', it: 'Aggiornamento successivo', de: 'Nächstes Update', ru: 'Следующее обновление', zh: '下一条更新', tr: 'Sonraki güncelleme', fa: 'به‌روزرسانی بعدی', is: 'Næsta uppfærsla', sq: 'Përditësimi i radhës', ps: 'راتلونکی تازه خبر' },
  enter_portal: { ar: 'دخول المنفذ', en: 'Enter Portal', fr: 'Entrer dans le portail', es: 'Entrar al portal', it: 'Entra nel portale', de: 'Portal betreten', ru: 'Открыть портал', zh: '进入门户', tr: 'Portala gir', fa: 'ورود به درگاه', is: 'Opna gátt', sq: 'Hyr në portal', ps: 'پورټل ته ننوځئ' },
  golden_std: { ar: 'معيار شام الذهبي لصناعة العطور الفاخرة', en: 'Sham Golden Standard for Haute Parfumerie', fr: 'Standard d’or Sham pour la haute parfumerie', es: 'Estándar dorado de Sham para la alta perfumería', it: 'Standard d’oro Sham per l’alta profumeria', de: 'Sham-Goldstandard für Haute Parfumerie', ru: 'Золотой стандарт Sham высокой парфюмерии', zh: 'Sham 高级香水黄金准则', tr: 'Yüksek parfümeri için Sham altın standardı', fa: 'استاندارد طلایی شام برای عطرسازی لوکس', is: 'Gullstaðall Sham fyrir lúxusilmgerð', sq: 'Standardi i artë Sham për parfumerinë luksoze', ps: 'د لوکس عطر جوړونې لپاره د شام زرین معیار' },
  zone5_quote: { ar: '«العطر ليس مجرد رائحة، بل هو ميزان كيميائي ونوتات متناغمة وهوية لا تُنسى»', en: '«A fragrance is not merely a scent; it is chemical equilibrium, harmonious notes, and an unforgettable identity»', fr: '« Un parfum n’est pas qu’une odeur : équilibre chimique, notes harmonieuses et identité inoubliable »', es: '«Un perfume no es solo un aroma: es equilibrio químico, notas armoniosas e identidad inolvidable»', it: '«Un profumo non è solo un odore: equilibrio chimico, note armoniose e identità indimenticabile»', de: '«Ein Duft ist mehr als ein Geruch: chemisches Gleichgewicht, harmonische Noten und unvergessliche Identität»', ru: '«Аромат — это не просто запах: химическое равновесие, гармония нот и незабываемая индивидуальность»', zh: '「香水不只是气味，更是化学平衡、和谐香调与难忘的身份」', tr: '«Bir koku yalnızca bir koku değil; kimyasal denge, uyumlu notalar ve unutulmaz bir kimliktir»', fa: '«عطر تنها بویی نیست؛ تعادل شیمیایی، نت‌های هماهنگ و هویتی فراموش‌نشدنی است»', is: '„Ilmvatn er meira en lykt: það er efnafræðilegt jafnvægi, samhljómur ilmtóna og ógleymanleg ímynd.“', sq: '„Parfumi nuk është vetëm aromë: është ekuilibër kimik, nota harmonike dhe identitet i paharrueshëm.“', ps: '«عطر یوازې بوی نه دی؛ کیمیاوي توازن، همغږي نوټونه او نه‌هېرېدونکی هویت دی.»' },
  zone5_p: { ar: 'اجمع بين ميزان المعمل وحاسبة تخفيف الكحول ومكتبة النماذج المستوحاة لتطوير تركيبتك؛ ثم تحقّق من حدود IFRA وبيانات SDS لكل خامة. الأمثلة ليست شهادة امتثال.', en: 'Combine lab weighing, alcohol dilution, and inspired reference studies to develop your own formula. Verify each material against applicable IFRA limits and its SDS; examples are not compliance certification.', fr: 'Associez pesée, dilution d’alcool et études inspirées pour créer votre formule. Vérifiez chaque matière selon les limites IFRA et sa FDS ; les exemples ne certifient pas la conformité.', es: 'Combine pesaje, dilución de alcohol y estudios inspirados para crear su fórmula. Verifique cada materia según IFRA y su FDS; los ejemplos no certifican cumplimiento.', it: 'Combina pesatura, diluizione dell’alcol e studi ispirati per sviluppare la tua formula. Verifica ogni materia rispetto a IFRA e alla SDS; gli esempi non certificano la conformità.', de: 'Kombinieren Sie Wiegen, Alkoholverdünnung und inspirierte Studien für eigene Formeln. Prüfen Sie jeden Stoff anhand der IFRA-Grenzen und des SDB; Beispiele sind keine Konformitätsbescheinigung.', ru: 'Совмещайте взвешивание, разбавление спирта и учебные примеры для разработки своей формулы. Проверяйте сырьё по ограничениям IFRA и паспорту безопасности; примеры не подтверждают соответствие.', zh: '结合称量、酒精稀释与灵感示例来开发自己的配方；并依据 IFRA 限值和 SDS 核验每种原料。示例不代表合规认证。', tr: 'Kendi formülünüzü geliştirmek için tartım, alkol seyreltme ve ilham örneklerini birleştirin. Her malzemeyi IFRA sınırları ve SDS ile doğrulayın; örnekler uygunluk sertifikası değildir.', fa: 'توزین، رقیق‌سازی الکل و نمونه‌های الهام‌گرفته را برای توسعه فرمول خود ترکیب کنید. هر ماده را با محدودیت‌های IFRA و برگه SDS بررسی کنید؛ نمونه‌ها گواهی انطباق نیستند.', is: 'Sameinaðu vigtun, þynningu alkóhóls og innblásin dæmi til að þróa eigin formúlu. Staðfestu hvert efni gagnvart IFRA-mörkum og SDS; dæmin eru ekki samræmisvottun.', sq: 'Kombinoni peshimin, hollimin e alkoolit dhe shembujt frymëzues për të zhvilluar formulën tuaj. Kontrolloni çdo material kundrejt kufijve IFRA dhe SDS; shembujt nuk certifikojnë përputhshmëri.', ps: 'وزن، د الکولو رقیق کول او الهامي بېلګې د خپلې نسخې د جوړولو لپاره یوځای وکاروئ. هر خام مواد د IFRA حدودو او SDS له مخې وڅېړئ؛ بېلګې د مطابقت تصدیق نه دي.' },
  start_new: { ar: 'بدء تصميم عطر جديد', en: 'Start New Formulation', fr: 'Nouvelle formulation', es: 'Nueva formulación', it: 'Nuova formulazione', de: 'Neue Formulierung starten', ru: 'Новая формула', zh: '开始新配方', tr: 'Yeni formülasyona başla', fa: 'شروع فرمولاسیون جدید', is: 'Byrja nýja formúlu', sq: 'Fillo një formulim të ri', ps: 'نوی فورمول پیل کړئ' },
  print_spec: { ar: 'طباعة بطاقة التصنيع', en: 'Print Manufacturing Spec Sheet', fr: 'Imprimer la fiche technique', es: 'Imprimir hoja de especificaciones', it: 'Stampa la scheda di produzione', de: 'Produktionsblatt drucken', ru: 'Печать производственной карты', zh: '打印生产规格表', tr: 'Üretim föyünü yazdır', fa: 'چاپ برگه مشخصات تولید', is: 'Prenta framleiðslulýsingu', sq: 'Printo fletën teknike të prodhimit', ps: 'د تولید تخنیکي پاڼه چاپ کړئ' },
  /* ─── «جديد من جوجل استوديو»: معرض البطل، معاينة النوافذ، وتبويب تقييمات العطور ─── */
  showcase_atelier: { ar: 'الدار', en: 'Atelier', fr: 'Atelier', es: 'Atelier', it: 'Atelier', de: 'Atelier', ru: 'Ателье', zh: '工坊', tr: 'Atölye', fa: 'آتلیه' },
  showcase_lab: { ar: 'المعمل', en: 'Lab', fr: 'Labo', es: 'Lab', it: 'Lab', de: 'Labor', ru: 'Лаб', zh: '实验室', tr: 'Lab', fa: 'آزمایشگاه' },
  showcase_notes: { ar: 'الهرم', en: 'Notes', fr: 'Notes', es: 'Notas', it: 'Note', de: 'Noten', ru: 'Ноты', zh: '香调', tr: 'Notalar', fa: 'نت‌ها' },
  showcase_cosmetics: { ar: 'التجميل', en: 'Cosmetics', fr: 'Soins', es: 'Cosmética', it: 'Cosmetica', de: 'Kosmetik', ru: 'Косметика', zh: '美妆', tr: 'Kozmetik', fa: 'آرایشی' },
  open_cosmetics_btn: { ar: 'قسم التجميل والعناية', en: 'Cosmetics Studio', fr: 'Studio Cosmétique', es: 'Estudio Cosmético', it: 'Studio Cosmetico', de: 'Kosmetik-Labor', ru: 'Студия косметики', zh: '美妆护肤工坊', tr: 'Kozmetik Stüdyosu', fa: 'استودیوی آرایشی' },
  cosmetics_banner_eyebrow: { ar: 'المعمل المطور · قسم التجميل والعناية بالبشرة والشعر', en: 'Upgraded Atelier · Cosmetics, Serums & Skincare Lab', fr: 'Atelier Cosmétique · Sérums, Crèmes & Soins', es: 'Laboratorio Cosmético · Sérums y Cremas', it: 'Atelier Cosmetico · Sieri e Creme', de: 'Kosmetik-Labor · Seren & Emulsionen', ru: 'Косметическая лаборатория · Сыворотки и кремы', zh: '升级工坊 · 护肤精华与乳霜配方室', tr: 'Gelişmiş Kozmetik ve Cilt Bakım Atölyesi', fa: 'بخش پیشرفته آرایشی · سرم و مراقبت پوست' },
  cosmetics_banner_title: { ar: 'صمّم السيروم، الكريمات المستحلبة، والمخمريات الملكية بدقة مخبرية', en: 'Formulate Serums, Lamellar O/W Creams & Royal Makhmariya', fr: 'Formulez sérums, crèmes O/W et baumes royaux', es: 'Formula sérums, cremas O/W y bálsamos reales', it: 'Formula sieri, creme O/W e balsami reali', de: 'Formulieren Sie Seren, O/W-Cremes & Balsame', ru: 'Создавайте сыворотки, кремы O/W и королевскую махмарию', zh: '精准配制护肤精华、O/W 乳霜与皇家香膏', tr: 'Serum, O/W Krem ve Mahmariya Formüle Edin', fa: 'سرم، کرم امولسیون و مخمریا را با دقت آزمایشگاهی بسازید' },
  cosmetics_banner_desc: { ar: 'حاسبة أطوار A/B/C وزنية، فحص ثبات المستحلب والمادة الحافظة، قائمة INCI، وموسوعة 18+ خامة تجميلية فعالة مع جسر نقل مباشر لمعمل العطور.', en: 'Live A/B/C phase gram calculator, emulsion & preservative stability diagnostics, INCI label builder, and 18+ cosmetic actives linked directly to the Perfume Lab.', fr: 'Calculateur de phases A/B/C, contrôle émulsion & conservateur, liste INCI et plus de 18 actifs cosmétiques reliés au laboratoire.', es: 'Calculadora de fases A/B/C, control de emulsión y conservantes, lista INCI y más de 18 activos cosméticos.', it: 'Calcolatore fasi A/B/C, diagnostica emulsione e conservanti, etichetta INCI e oltre 18 attivi cosmetici.', de: 'A/B/C-Phasenrechner, Emulsions- & Konservierungsprüfung, INCI-Liste und 18+ Wirkstoffe.', ru: 'Калькулятор фаз A/B/C, контроль эмульсии и консервантов, список INCI и 18+ активов.', zh: '支持 A/B/C 相克重计算、乳化防腐诊断、INCI 成分表生成及 18+ 活性原料库。', tr: 'A/B/C faz hesaplayıcı, emülsiyon/koruyucu kontrolü, INCI listesi ve 18+ kozmetik aktif.', fa: 'محاسبه فازهای A/B/C، سنجش پایداری و نگهدارنده، برچسب INCI و ۱۸+ ماده موثره.' },
  cosmetics_banner_cta: { ar: 'دخول قسم التجميل', en: 'Enter Cosmetics Studio', fr: 'Ouvrir le studio cosmétique', es: 'Entrar al estudio cosmético', it: 'Entra nello studio cosmetico', de: 'Kosmetik-Studio öffnen', ru: 'Открыть студию косметики', zh: '进入美妆护肤工坊', tr: 'Kozmetik Stüdyosuna Gir', fa: 'ورود به بخش آرایشی' },
  window_prefix: { ar: 'نافذة', en: 'Window', fr: 'Fenêtre', es: 'Ventana', it: 'Finestra', de: 'Fenster', ru: 'Окно', zh: '窗口', tr: 'Pencere', fa: 'پنجره' },
  preview_window: { ar: 'معاينة النافذة', en: 'Quick View', fr: 'Aperçu rapide', es: 'Vista rápida', it: 'Anteprima', de: 'Vorschau', ru: 'Предпросмотр', zh: '快速预览', tr: 'Hızlı Görünüm', fa: 'پیش‌نمایش' },
  open_full_portal: { ar: 'فتح النافذة بالكامل', en: 'Open Full Portal', fr: 'Ouvrir le portail', es: 'Abrir portal completo', it: 'Apri portale completo', de: 'Vollständiges Portal öffnen', ru: 'Открыть полностью', zh: '打开完整门户', tr: 'Tam Portalı Aç', fa: 'باز کردن کامل درگاه' },
  close_window: { ar: 'إغلاق', en: 'Close', fr: 'Fermer', es: 'Cerrar', it: 'Chiudi', de: 'Schließen', ru: 'Закрыть', zh: '关闭', tr: 'Kapat', fa: 'بستن' },
  prev_window: { ar: 'النافذة السابقة', en: 'Previous Window', fr: 'Fenêtre précédente', es: 'Ventana anterior', it: 'Finestra precedente', de: 'Vorheriges Fenster', ru: 'Предыдущее окно', zh: '上一个窗口', tr: 'Önceki Pencere', fa: 'پنجره قبلی' },
  next_window: { ar: 'النافذة التالية', en: 'Next Window', fr: 'Fenêtre suivante', es: 'Siguiente ventana', it: 'Finestra successiva', de: 'Nächstes Fenster', ru: 'Следующее окно', zh: '下一个窗口', tr: 'Sonraki Pencere', fa: 'پنجره بعدی' },
  all_dispatches: { ar: 'كافة اللوحات والتحديثات داخل هذه النافذة', en: 'All live dispatches & metrics in this window', fr: 'Toutes les dépêches de cette fenêtre', es: 'Todas las actualizaciones de esta ventana', it: 'Tutti gli aggiornamenti in questa finestra', de: 'Alle Live-Einträge in diesem Fenster', ru: 'Все обновления в этом окне', zh: '此窗口内的全部实时动态与指标', tr: 'Bu penceredeki tüm canlı veriler', fa: 'تمام به‌روزرسانی‌های این پنجره' },
  /* «تكملة من جوجل استوديو»: نصوص نموذج إضافة التقييم وفلترة العائلات. */
  reviews_add_btn: { ar: 'أضف تقييماً لتركيبة', en: 'Add Formula Review', fr: 'Ajouter un avis', es: 'Añadir reseña', it: 'Aggiungi recensione', de: 'Bewertung hinzufügen', ru: 'Добавить отзыв', zh: '添加配方评价', tr: 'Yorum ekle', fa: 'افزودن نظر جدید' },
  reviews_all_pos: { ar: 'كل الإيجابية (4★–5★)', en: 'All Positive (4★–5★)', fr: 'Tous positifs (4★–5★)', es: 'Todas positivas (4★–5★)', it: 'Tutte positive (4★–5★)', de: 'Alle positiven (4★–5★)', ru: 'Все положительные (4★–5★)', zh: '全部好评 (4★–5★)', tr: 'Tüm olumlular (4★–5★)', fa: 'همه نظرات مثبت (۴★–۵★)' },
  reviews_open_formula: { ar: 'فتح التركيبة', en: 'Open Formula', fr: 'Ouvrir la formule', es: 'Abrir fórmula', it: 'Apri formula', de: 'Formel öffnen', ru: 'Открыть формулу', zh: '查看配方', tr: 'Formülü aç', fa: 'مشاهده فرمول' },
  reviews_submit_btn: { ar: 'نشر التقييم الإيجابي', en: 'Publish Review', fr: 'Publier l’avis', es: 'Publicar reseña', it: 'Pubblica recensione', de: 'Bewertung veröffentlichen', ru: 'Опубликовать отзыв', zh: '发布评价', tr: 'Yorumu Yayınla', fa: 'ثبت ارزیابی' },
  reviews_cancel_btn: { ar: 'إلغاء', en: 'Cancel', fr: 'Annuler', es: 'Cancelar', it: 'Annullare', de: 'Abbrechen', ru: 'Отмена', zh: '取消', tr: 'İptal', fa: 'لغو' },
  reviews_select_formula: { ar: 'اختر التركيبة العطرية', en: 'Select Fragrance Formula', fr: 'Choisir la formule', es: 'Seleccionar fórmula', it: 'Seleziona formula', de: 'Formel auswählen', ru: 'Выберите формулу', zh: '选择香水配方', tr: 'Formül seçin', fa: 'انتخاب فرمول عطر' },
  reviews_your_name: { ar: 'اسمك أو صفتك', en: 'Your Name', fr: 'Votre nom', es: 'Tu nombre', it: 'Il tuo nome', de: 'Ihr Name', ru: 'Ваше имя', zh: '您的称呼', tr: 'Adınız', fa: 'نام شما' },
  reviews_headline_ph: { ar: 'عنوان مختصر للتجربة (مثال: ثبات مذهل بعد التعتيق)', en: 'Short headline (e.g., Remarkable longevity after aging)', fr: 'Titre court', es: 'Título breve', it: 'Titolo breve', de: 'Kurztitel', ru: 'Короткий заголовок', zh: '简短标题', tr: 'Kısa başlık', fa: 'عنوان کوتاه' },
  reviews_comment_ph: { ar: 'اكتب انطباعك عن الفوحان والتدرج العطري…', en: 'Share your notes on projection, trail, and drydown…', fr: 'Partagez votre avis sur le sillage et la tenue…', es: 'Comparte tu opinión sobre proyección y evolución…', it: 'Condividi le tue note su scia e persistenza…', de: 'Teilen Sie Ihre Eindrücke zu Sillage und Haltbarkeit…', ru: 'Поделитесь впечатлением о шлейфе и стойкости…', zh: '分享留香与扩散体验…', tr: 'Yayılım ve kalıcılık hakkındaki düşünceleriniz…', fa: 'تجربه خود از پخش بو و ماندگاری را بنویسید…' },
  cat_reviews: { ar: 'تقييمات العطور', en: 'Perfume Reviews', fr: 'Avis Parfums', es: 'Reseñas de Perfumes', it: 'Recensioni Profumi', de: 'Parfümbewertungen', ru: 'Отзывы об ароматах', zh: '香水评价', tr: 'Parfüm Yorumları', fa: 'نظرات عطرها' },
  reviews_title: { ar: 'تقييمات العطور الإيجابية للتركيبات', en: 'Latest Positive Formula Reviews', fr: 'Derniers avis positifs sur les formules', es: 'Últimas reseñas positivas de fórmulas', it: 'Ultime recensioni positive delle formule', de: 'Neueste positive Formelbewertungen', ru: 'Последние положительные отзывы о формулах', zh: '最新香水配方好评', tr: 'En son olumlu formül yorumları', fa: 'آخرین ارزیابی‌های مثبت ترکیب‌ها' },
  reviews_sub: { ar: 'آراء وتجارب صنّاع العطور والعملاء على أحدث التركيبات المختبرة في المعمل (4★ إلى 5★)', en: 'Verified evaluations from perfumers and collectors on tested atelier formulations (4★–5★)', fr: 'Évaluations vérifiées des parfumeurs et amateurs sur nos formules testées (4★–5★)', es: 'Evaluaciones verificadas de perfumistas y clientes en fórmulas probadas (4★–5★)', it: 'Valutazioni verificate di profumieri e clienti sulle formule testate (4★–5★)', de: 'Verifizierte Bewertungen von Parfümeuren und Kunden zu getesteten Formeln (4★–5★)', ru: 'Проверенные отзывы парфюмеров и ценителей об испытанных формулах (4★–5★)', zh: '调香师与收藏者对实验室测试配方的真实好评（4★–5★）', tr: 'Test edilen formüller hakkında parfümör ve kullanıcıların doğrulanmış olumlu yorumları (4★–5★)', fa: 'ارزیابی‌های واقعی عطرسازان و مشتریان درباره فرمول‌های آزمایش‌شده (۴★ تا ۵★)' },
  reviews_only_5: { ar: '5 نجوم فقط', en: '5 Stars Only', fr: '5 étoiles seulement', es: 'Solo 5 estrellas', it: 'Solo 5 stelle', de: 'Nur 5 Sterne', ru: 'Только 5 звёзд', zh: '仅限五星', tr: 'Sadece 5 Yıldız', fa: 'فقط ۵ ستاره' },
  reviews_helpful_btn: { ar: 'مفيد', en: 'Helpful', fr: 'Utile', es: 'Útil', it: 'Utile', de: 'Hilfreich', ru: 'Полезно', zh: '有用', tr: 'Faydalı', fa: 'مفید' },
  reviews_longevity_unit: { ar: 'ساعة ثبات', en: 'h longevity', fr: 'h de tenue', es: 'h de duración', it: 'h di durata', de: 'Std. Haltbarkeit', ru: 'ч стойкости', zh: '小时留香', tr: 'saat kalıcılık', fa: 'ساعت ماندگاری' },
  reviews_avg_lbl: { ar: 'متوسط التقييم', en: 'Average Rating', fr: 'Note moyenne', es: 'Valoración media', it: 'Valutazione media', de: 'Durchschnitt', ru: 'Средний рейтинг', zh: '平均评分', tr: 'Ortalama Puan', fa: 'میانگین امتیاز' },
} satisfies Record<string, LText>;

interface HomeHubProps {
  onNavigate: (tabId: string) => void;
  currentLang: SupportedLanguage;
  formulation: FormulationState;
  pyramidNotes: PyramidNote[];
  savedFormulas: SavedFormula[];
  currentEnvironment: UserEnvironmentProfile;
  detailedAddress: UserDetailedAddress;
  currentUser: UserProfile | null;
  onOpenEnvironmentModal: () => void;
  onOpenPrivacyModal: () => void;
  onOpenAuthModal: () => void;
  onOpenSpecModal: () => void;
}

export const HomeHub: React.FC<HomeHubProps> = ({
  onNavigate,
  currentLang = 'ar',
  formulation,
  pyramidNotes,
  savedFormulas,
  currentEnvironment,
  detailedAddress,
  currentUser,
  onOpenEnvironmentModal,
  onOpenPrivacyModal,
  onOpenAuthModal,
  onOpenSpecModal,
}) => {
  const isRtl = isRTL(currentLang);
  const L = makeT(currentLang, S);

  // «شحن مجاني» is a promise with money behind it: it is only shown when the merchant approved it in
  // src/data/shipping.json (`freeShippingAboveEgp`), the threshold is shown in the visitor's own currency,
  // and the same table makes checkout charge it. No approved offer → the banner says nothing about it.
  const storeMoney = useStoreMoney(currentLang, pickArEn(currentLang, 'ج.م', 'EGP'));
  const freeShipping = freeShippingOffer();
  const freeShippingLine = freeShipping
    ? freeShippingSentence(freeShipping, storeMoney.price(freeShipping.thresholdEgp), currentLang)
    : '';

  const SUBTITLE_EN_MAP: Record<string, string> = {
    portal_concentration: 'Gravimetric molecular weight calculation at 0.01g precision',
    portal_formula_intel: 'Formula audit, true cost, and batch planning — free local analysis',
    portal_news: 'Master Shahin’s daily illustrated briefing from Milan, Paris & Dubai fairs',
    portal_world_perfumes: 'Inspired educational accords; illustrative proportions, not verified original formulas',
    portal_raw_materials: 'Detailed catalog of 28+ pure ingredients with CAS numbers & safety',
    portal_pyramid: 'Three-layer pyramid structure with molecular evaporation simulation',
    portal_alcohol: 'Accurate dilution with distilled water to prevent clouding',
    portal_costing: 'Bottle unit pricing, ingredient costs, and ROI margin estimation',
    portal_master_ai: 'Sham’s own perfumery expert: quick replies, in-depth analysis or an expert council',
    portal_library: 'Secure storage, cloud sync, and printable manufacturing specs',
    portal_guide: 'Cold maceration protocol, filtration, and longevity science',
    portal_maceration_simulator: 'Forecasting exact perfume maturation completion date with Master Shahin advice',
    portal_environment: 'Worldwide coverage adapting formula to local temperature & humidity',
    portal_privacy: 'Local formula storage, instant export, and GDPR compliance',
  };

  // ===== Full 10-language base + extension language packs for the 13 portal cards & 52 news cards =====
  const PORTAL_L10N = mergeHubL10n([PORTAL_L10N_BASE]) as unknown as Record<string, { title: LText; subtitle: LText; badge: LText }>;
  const ALL_NEWS_L10N: Record<string, NewsL10N> = mergeHubL10n([NEWS_L10N_A, NEWS_L10N_B, NEWS_L10N_C]) as unknown as Record<string, NewsL10N>;
  const hubVars: Record<string, string | number> = {
    v: formulation.bottleVolumeMl,
    c: formulation.concentrationPercent,
    t: formulation.concentrationType.toUpperCase(),
    w: (formulation.bottleVolumeMl * (formulation.concentrationPercent / 100) * formulation.oilDensity).toFixed(2),
    f: (formulation.bottleVolumeMl * (formulation.fixativePercent / 100)).toFixed(2),
    n: pyramidNotes.length,
    cur: currentEnvironment.currencyCode,
    lib: savedFormulas.length,
    flag: currentEnvironment.countryFlag || '🌍',
    country: isRtl
      ? currentEnvironment.countryNameAr.split('(')[0]
      : (currentEnvironment.countryNameEn || currentEnvironment.countryNameAr.split('(')[0]),
    t1: pyramidNotes.slice(0, 3).map((nt) => (isRtl ? nt.nameAr : nt.nameEn)).join(' · '),
    tot: pyramidNotes.reduce((acc, curr) => acc + (curr.percentageOfOil || 0), 0),
    title: savedFormulas[0]?.title || (isRtl ? 'عطر شام' : 'Sham Perfume'),
    code: savedFormulas[0]?.batchCode || 'B01',
    // environment-driven values for portal cards (part C)
    rc: currentEnvironment.recommendedConcentrationPercent,
    rf: currentEnvironment.recommendedFixativePercent,
    climate: isRtl
      ? currentEnvironment.climateLabelAr
      : (currentEnvironment.climateLabelEn || currentEnvironment.climateLabelAr),
    cursym: isRtl
      ? currentEnvironment.currencySymbolAr
      : (currentEnvironment.currencySymbolEn || currentEnvironment.currencySymbolAr),
    countryfull: isRtl
      ? currentEnvironment.countryNameAr
      : (currentEnvironment.countryNameEn || currentEnvironment.countryNameAr),
    lab: detailedAddress.labOrFacilityName || (isRtl ? 'معمل شام الحرفي' : 'Sham Artisan Lab'),
    city: detailedAddress.city || (isRtl ? 'المدينة' : 'City'),
    street: detailedAddress.street || (isRtl ? 'العنوان التفصيلي' : 'Detailed address'),
    regstat: detailedAddress.city
      ? loc(currentLang, { ar: 'مسجل ومعتمد', en: 'Registered & certified', fr: 'Enregistré et certifié', es: 'Registrado y certificado', it: 'Registrato e certificato', de: 'Registriert & zertifiziert', ru: 'Зарегистрировано и подтверждено', zh: '已登记认证', tr: 'Kayıtlı ve sertifikalı', fa: 'ثبت‌شده و تأییدشده' })
      : loc(currentLang, { ar: 'غير مكتمل', en: 'Incomplete', fr: 'Incomplet', es: 'Incompleto', it: 'Incompleto', de: 'Unvollständig', ru: 'Не заполнено', zh: '未完成', tr: 'Eksik', fa: 'ناقص' }),
    acctname: currentUser
      ? loc(currentLang, { ar: `مسجل باسم: ${currentUser.name} (${currentUser.craftLevel})`, en: `Signed in as: ${currentUser.name} (${currentUser.craftLevel})`, fr: `Connecté : ${currentUser.name} (${currentUser.craftLevel})`, es: `Sesión iniciada: ${currentUser.name} (${currentUser.craftLevel})`, it: `Connesso come: ${currentUser.name} (${currentUser.craftLevel})`, de: `Angemeldet als: ${currentUser.name} (${currentUser.craftLevel})`, ru: `Вы вошли как: ${currentUser.name} (${currentUser.craftLevel})`, zh: `已登录：${currentUser.name}（${currentUser.craftLevel}）`, tr: `Giriş yapıldı: ${currentUser.name} (${currentUser.craftLevel})`, fa: `وارد شده به‌عنوان: ${currentUser.name} (${currentUser.craftLevel})` })
      : loc(currentLang, { ar: 'جلسة ضيف محلية آمنة', en: 'Secure local guest session', fr: 'Session invitée locale sécurisée', es: 'Sesión de invitado local segura', it: 'Sessione ospite locale sicura', de: 'Sichere lokale Gast-Sitzung', ru: 'Безопасный локальный гостевой сеанс', zh: '安全的本地访客会话', tr: 'Güvenli yerel konuk oturumu', fa: 'جلسه مهمان محلی امن' }),
    acctstat: currentUser
      ? loc(currentLang, { ar: 'حساب نشط', en: 'Active account', fr: 'Compte actif', es: 'Cuenta activa', it: 'Account attivo', de: 'Aktives Konto', ru: 'Активный аккаунт', zh: '活跃账户', tr: 'Etkin hesap', fa: 'حساب فعال' })
      : loc(currentLang, { ar: 'جلسة محلية', en: 'Local session', fr: 'Session locale', es: 'Sesión local', it: 'Sessione locale', de: 'Lokale Sitzung', ru: 'Локальный сеанс', zh: '本地会话', tr: 'Yerel oturum', fa: 'جلسه محلی' }),
    acctact: currentUser
      ? loc(currentLang, { ar: 'عرض تفاصيل الحساب', en: 'View account details', fr: 'Voir les détails du compte', es: 'Ver detalles de la cuenta', it: 'Vedi dettagli account', de: 'Kontodetails ansehen', ru: 'Данные аккаунта', zh: '查看账户详情', tr: 'Hesap detaylarını gör', fa: 'مشاهده جزئیات حساب' })
      : loc(currentLang, { ar: 'تسجيل دخول أو إنشاء حساب', en: 'Sign in or create an account', fr: 'Se connecter ou créer un compte', es: 'Iniciar sesión o crear cuenta', it: 'Accedi o crea un account', de: 'Anmelden oder Konto erstellen', ru: 'Войти или создать аккаунт', zh: '登录或注册账户', tr: 'Giriş yap veya hesap oluştur', fa: 'ورود یا ایجاد حساب' }),
  };
  const localizePortalNews = (portalId: string, item?: PortalNewsItem): PortalNewsItem | undefined => {
    if (!item) return item;
    if (portalId === 'portal_world_perfumes') {
      const titles: Record<string, { ar: string; en: string }> = {
        w1: { ar: 'بكرات روج 540 — نموذج أكورد مستوحى', en: 'Baccarat Rouge 540 — inspired accord study' },
        w2: { ar: 'كريد أفينتوس — نموذج نوتات تعليمي', en: 'Creed Aventus — educational note study' },
        w3: { ar: 'توباكو فانيلا — مثال أكورد مستوحى', en: 'Tobacco Vanille — inspired accord example' },
        w4: { ar: 'مراجع نوتات عطرية للاستلهام', en: 'Fragrance-note references for inspiration' },
      };
      const title = titles[item.id] || titles.w4;
      return {
        ...item,
        badge: pickArEn(currentLang, 'مثال تعليمي', 'Study example'),
        title: pickArEn(currentLang, title.ar, title.en),
        description: pickArEn(
          currentLang,
          'نموذج تعليمي مستوحى من النوتات المعلنة؛ لا يمثل تركيبة الشركة الأصلية ولا تحليلاً مخبرياً.',
          'An educational study inspired by public note descriptions—not the maker’s original formula or a laboratory analysis.',
        ),
        metric: pickArEn(currentLang, 'للاستلهام فقط', 'Illustrative only'),
        timestamp: pickArEn(currentLang, 'مرجع مستوحى', 'Inspired reference'),
        actionHint: pickArEn(currentLang, 'افتح المكتبة المرجعية', 'Open reference library'),
      };
    }
    const l10n = ALL_NEWS_L10N[`${portalId}:${item.id}`];
    if (l10n) {
      return {
        ...item,
        badge: fmt(loc(currentLang, l10n.badge), hubVars),
        title: fmt(loc(currentLang, l10n.title), hubVars),
        description: fmt(loc(currentLang, l10n.description), hubVars),
        metric: fmt(loc(currentLang, l10n.metric), hubVars),
        timestamp: fmt(loc(currentLang, l10n.timestamp), hubVars),
        actionHint: fmt(loc(currentLang, l10n.actionHint), hubVars),
      };
    }
    if (!isRtl && PORTAL_NEWS_EN[item.id]) return { ...item, ...PORTAL_NEWS_EN[item.id] };
    return item;
  };
  const localizedPortalTitle = (portalId: string, fallbackAr: string, fallbackEn?: string): string => {
    const l10n = PORTAL_L10N[portalId];
    if (l10n) return loc(currentLang, l10n.title) || fallbackAr;
    return isRtl ? fallbackAr : (fallbackEn || fallbackAr);
  };
  const localizedPortalSubtitle = (portalId: string, fallbackAr: string): string => {
    if (portalId === 'portal_world_perfumes') return uiLabel('world_perfume_reference_subtitle', currentLang);
    const l10n = PORTAL_L10N[portalId];
    if (l10n) return loc(currentLang, l10n.subtitle) || fallbackAr;
    return isRtl ? fallbackAr : (SUBTITLE_EN_MAP[portalId] || fallbackAr);
  };
  const localizedStatsBadge = (portalId: string, fallback: string): string => {
    if (portalId === 'portal_world_perfumes') return uiLabel('world_perfume_reference_badge', currentLang);
    const l10n = PORTAL_L10N[portalId];
    if (l10n) return fmt(loc(currentLang, l10n.badge), hubVars) || fallback;
    if (!isRtl && STATS_BADGE_EN[portalId]) return STATS_BADGE_EN[portalId];
    return fallback;
  };

  // Global state for auto-rotation
  const [isAutoCycling, setIsAutoCycling] = useState(true);
  // «جديد من جوجل استوديو»: تبويب تقييمات العطور + معرض البطل + نافذة المعاينة.
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'lab' | 'knowledge' | 'business' | 'ai_news' | 'perfume_reviews'>('all');
  
  // Per-portal active news item and icon index
  const [portalIndexes, setPortalIndexes] = useState<Record<string, number>>({});
  // Animate pulse on index change
  const [animatingPortals, setAnimatingPortals] = useState<Record<string, boolean>>({});

  // «جديد من جوجل استوديو»: تقييمات التركيبات الإيجابية (تُقرأ من مخزن المتصفح المحلي) + فلاتر النجوم والعائلات.
  const [formulaReviews, setFormulaReviews] = useState<FormulaReviewItem[]>(() => getFormulaPositiveReviews());
  const [votedReviewIds, setVotedReviewIds] = useState<string[]>(() => getHelpfulVotedIds());
  const [reviewStarFilter, setReviewStarFilter] = useState<'all' | '5'>('all');
  const [reviewFamilyFilter, setReviewFamilyFilter] = useState<FormulaFamilyFilter>('all');
  const [showReviewComposer, setShowReviewComposer] = useState(false);
  const availableFormulaOptions = getAvailableFormulasForReview(savedFormulas);
  const [draftFormulaId, setDraftFormulaId] = useState(() => availableFormulaOptions[0]?.id || '');
  const [draftReviewerName, setDraftReviewerName] = useState(currentUser?.name || '');
  const [draftRating, setDraftRating] = useState<4 | 5>(5);
  const [draftHeadline, setDraftHeadline] = useState('');
  const [draftComment, setDraftComment] = useState('');
  const [draftLongevity, setDraftLongevity] = useState(12);

  // تقييم جديد اتنشر من أي مكان في الموقع → حدّث القائمة فوراً (حدث addFormulaReview).
  useEffect(() => {
    const refreshReviews = () => {
      setFormulaReviews(getFormulaPositiveReviews());
      setVotedReviewIds(getHelpfulVotedIds());
    };
    window.addEventListener('sham-formula-review-added', refreshReviews);
    return () => window.removeEventListener('sham-formula-review-added', refreshReviews);
  }, []);

  const handleVoteFormulaHelpful = (reviewId: string) => {
    if (voteFormulaReviewHelpful(reviewId)) {
      setFormulaReviews(getFormulaPositiveReviews());
      setVotedReviewIds(getHelpfulVotedIds());
    }
  };

  const handleSubmitFormulaReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftComment.trim()) return;
    const picked = availableFormulaOptions.find((f) => f.id === draftFormulaId) || availableFormulaOptions[0];
    if (!picked) return;
    addFormulaReview({
      formulaId: picked.id,
      formulaTitleAr: picked.titleAr,
      formulaTitleEn: picked.titleEn,
      olfactoryFamily: picked.olfactoryFamily,
      concentrationLabel: picked.concentrationLabel,
      batchCode: picked.batchCode,
      sourceTab: picked.sourceTab,
      reviewerName: draftReviewerName || currentUser?.name || (isRtl ? 'عاشق العطور' : 'Perfume Lover'),
      rating: draftRating,
      headline: draftHeadline,
      comment: draftComment,
      longevityHours: draftLongevity,
      sillageAr: draftLongevity >= 14 ? 'فوحان قوي وممتد' : 'فوحان متوازن أنيق',
      sillageEn: draftLongevity >= 14 ? 'Strong lasting sillage' : 'Balanced refined trail',
    });
    setFormulaReviews(getFormulaPositiveReviews());
    setDraftHeadline('');
    setDraftComment('');
    setShowReviewComposer(false);
  };
  // «جديد من جوجل استوديو»: إطار معرض البطل النشط + نافذة المعاينة المفتوحة (نوافذ المعمل).
  const [heroShowcaseIdx, setHeroShowcaseIdx] = useState(0);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(null);

  // Escape يغلق نافذة المعاينة فقط (لا يقفل شيئاً آخر).
  useEffect(() => {
    if (!activeWindowId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setActiveWindowId(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeWindowId]);

  // Real perfume news collected by Shaheen every 12 hours (works on GitHub Pages too: no server needed).
  const [liveNews, setLiveNews] = useState<NewsFile | null>(null);
  useEffect(() => { let alive = true; loadLiveNews().then((d) => { if (alive) setLiveNews(d); }, () => {}); return () => { alive = false; }; }, []);
  const liveHeadlines: PortalNewsItem[] = (liveNews?.items || []).slice(0, 6).map((item) => ({
    id: `live-${item.id}`,
    badge: pickArEn(currentLang, '📡 خبر حقيقي', '📡 Live news'),
    title: pickArEn(currentLang, item.title.ar, item.title.en),
    description: pickArEn(currentLang, item.summary.ar, item.summary.en),
    metric: item.source,
    timestamp: relativeTime(item.publishedAt || liveNews!.updatedAt, LOCALE_MAP[currentLang] || 'en'),
    actionHint: pickArEn(currentLang, 'كل أخبار العطور', 'All perfume news'),
  }));

  // Dynamic news definitions utilizing live state
  const portals: PortalDefinition[] = [
    // 1. Formulation & Lab Portal
    {
      id: 'portal_concentration',
      targetTab: 'concentration',
      category: 'lab',
      titleAr: 'حاسبة التركيب والمعمل الحرفي',
      titleEn: 'Formulation & Lab Calculator',
      subtitleAr: 'حساب الأوزان الجزيئية بدقة الميزان التحليلي (0.01g)',
      accentColor: 'from-amber-600 to-amber-700 text-amber-500 bg-amber-500/10',
      borderGlow: 'hover:border-amber-500/50 hover:shadow-amber-900/10',
      icons: [FlaskConical, Beaker, Scale, Sparkles],
      statsBadge: `دقة 0.01g · ${formulation.bottleVolumeMl} مل`,
      imageThumbnail: labImg,
      news: [
        {
          id: 'c1',
          badge: 'التركيبة النشطة الحالية',
          title: `زجاجة ${formulation.bottleVolumeMl} مل بتركيز ${formulation.concentrationPercent}% (${formulation.concentrationType.toUpperCase()})`,
          description: `وزن الزيت المعاير ${(formulation.bottleVolumeMl * (formulation.concentrationPercent / 100) * formulation.oilDensity).toFixed(2)}g متوازن مع كحول إيثيلي نقي ومثبت ${(formulation.bottleVolumeMl * (formulation.fixativePercent / 100)).toFixed(2)}g.`,
          metric: `${formulation.concentrationPercent}% زيت نقي`,
          timestamp: 'قيد المعايرة بالمعمل',
          actionHint: 'تعديل نسب التركيز والأوزان',
        },
        {
          id: 'c2',
          badge: 'توصية التعتيق المقترحة',
          title: '30 يوماً تعتيق في درجات حرارة باردة (18°C)',
          description: 'التعتيق يسمح بتكون الروابط الإستيرية العطرية بين جزيئات الزيت والكحول دون تعكر أو تبخر غير مرغوب.',
          metric: 'معيار شام المعتمد',
          timestamp: 'نصيحة الخبير',
          actionHint: 'فتح حاسبة المعمل',
        },
        {
          id: 'c3',
          badge: 'المطابقة الكيميائية',
          title: 'حساب الكثافة النوعية (0.92 g/ml للزيت · 0.80 g/ml للكحول)',
          description: 'تفادي الخطأ الشائع بخلط الحجم بالوزن، تضمن الحاسبة دقة مطابقة لشهادات التحليل المخبري الصيدلاني.',
          metric: 'دقة ±0.01g',
          timestamp: 'معايير IFRA',
          actionHint: 'معاينة الميزان المعملي',
        },
        {
          id: 'c4',
          badge: 'ملاءمة بيئة المعمل',
          title: `ملائم لمناخ ${currentEnvironment.countryFlag || '🌍'} ${currentEnvironment.countryNameAr.split('(')[0]}`,
          description: `تمت معايرة نسبة التركيز الموصى بها (${currentEnvironment.recommendedConcentrationPercent}%) لتفادي الاختناق العطري وتأمين فوحان يدوم 12+ ساعة.`,
          metric: currentEnvironment.currencyCode,
          timestamp: 'تحديث المناخ اللحظي',
          actionHint: 'تطبيق التوصية في المعمل',
        },
      ],
    },

    // 1b. Formula Intelligence Portal — ذكاء التركيبات (المرحلة4)
    {
      id: 'portal_formula_intel',
      targetTab: 'formula_intelligence',
      category: 'lab',
      titleAr: 'ذكاء التركيبات',
      titleEn: 'Formula Intelligence',
      subtitleAr: 'تدقيق التركيبة وتكلفتها الحقيقية وتخطيط الدفعة — تحليل محلي مجاني',
      accentColor: 'from-emerald-600 to-teal-700 text-emerald-500 bg-emerald-500/10',
      borderGlow: 'hover:border-emerald-500/50 hover:shadow-emerald-900/10',
      icons: [Beaker, FlaskConical, Scale],
      statsBadge: pickArEn(currentLang, 'تحليل محلي مجاني · بلا رصيد', 'Free local analysis · no credits'),
      news: [
        {
          id: 'fi1',
          badge: pickArEn(currentLang, 'تدقيق ذكي', 'Smart audit'),
          title: pickArEn(currentLang, 'افحص تركيبتك: المجموع، النسب، المذيبات، والروابط', 'Audit your formula: totals, percents, solvents, links'),
          description: pickArEn(currentLang, 'تحذيرات قبل الإنتاج دون لمس تركيبتك الأصلية.', 'Warnings before production — your original formula is never touched.'),
          metric: pickArEn(currentLang, 'مجاني محليًا', 'Free & local'),
          timestamp: pickArEn(currentLang, 'المرحلة 4', 'Phase 4'),
          actionHint: pickArEn(currentLang, 'افتح التدقيق', 'Open the audit'),
        },
        {
          id: 'fi2',
          badge: pickArEn(currentLang, 'تكلفة ودفعة', 'Cost & batch'),
          title: pickArEn(currentLang, 'التكلفة لكل جرام + خطط الدفعة مع الفاقد', 'Cost per gram + batch plans with loss'),
          description: pickArEn(currentLang, 'أرقام صريحة: ما لا سعر له لا يُخمَّن، وما لا كثافة له يُعلَم.', 'Honest numbers: unknown prices are never guessed; missing density is flagged.'),
          metric: pickArEn(currentLang, 'سيناريوهات مستقلة', 'Independent scenarios'),
          timestamp: pickArEn(currentLang, 'محلي وفوري', 'Instant & local'),
          actionHint: pickArEn(currentLang, 'جرّب الحاسبة', 'Try the calculator'),
        },
      ],
    },

    // 2. World Perfume News Portal
    {
      id: 'portal_news',
      targetTab: 'perfume_news',
      category: 'ai_news',
      titleAr: 'أخبار وصيحات العطور العالمية',
      titleEn: 'World Perfume News & Trends',
      subtitleAr: 'نشرة يومية مصورة معتمدة من الخبير شاهين من معارض ميلانو وباريس ودبي',
      accentColor: 'from-orange-600 to-amber-600 text-orange-500 bg-orange-500/10',
      borderGlow: 'hover:border-orange-500/50 hover:shadow-orange-900/10',
      icons: [Newspaper, Flame, Globe, TrendingUp],
      statsBadge: '👑 رصد الخبير شاهين اليومي المصور',
      imageThumbnail: newsImg,
      // Real headlines Shaheen collected from the web (every 12 h); the written samples only until the first bulletin.
      news: liveHeadlines.length ? liveHeadlines : [
        {
          id: 'n1',
          badge: 'عاجل من ميلانو',
          title: 'أسبوع Esxence 2026: تصدر نوتات الشاي الصيني المدخن والورد الطبيعي',
          description: 'أكبر ملتقى لدور العطور الحرفية يشهد تحولاً بارزاً نحو النوتات المعدنية والزهور البيضاء ذات التقطير الحيوي المستدام.',
          metric: '360 دار نيش',
          timestamp: 'تحديث اليوم',
          actionHint: 'قراءة التقرير الكامل',
        },
        {
          id: 'n2',
          badge: 'بيوتي وورلد دبي',
          title: 'العود الكمبودي المعتق يتصدر الطلب في الشرق الأوسط وأوروبا',
          description: 'زيادة الإقبال على تقنيات التقطير الهوائي التي تحافظ على نفحات العود العميقة مع خفض الحدة الحيوانية.',
          metric: '+42% نمو سنوي',
          timestamp: 'تقرير اقتصادي',
          actionHint: 'استعراض اتجاهات السوق',
        },
        {
          id: 'n3',
          badge: 'معايير السلامة الدولية',
          title: 'تحديث إرشادات IFRA الصادرة بشأن المركبات الحمضية والأوكموس',
          description: 'توصيات حديثة تضمن استخدام آمن لمستخلصات الليمونين وتفادي الحساسية الجلدية مع الحفاظ على الفوحان.',
          metric: 'IFRA Standard 51',
          timestamp: 'إشعار تنظيمي',
          actionHint: 'فحص نسب السلامة',
        },
        {
          id: 'n4',
          badge: 'صيحات خريف 2026',
          title: 'عودة العطور الفوجير الخضراء النضرة بروح عصرية شرقية',
          description: 'مزيج الخزامى البري مع اللبان العماني وخشب الصندل يبتكر توقيعاً عطرياً جديداً للشباب ورواد الأعمال.',
          metric: 'Top Trend 2026',
          timestamp: 'نشرة دورية',
          actionHint: 'استعراض النوتات الرائجة',
        },
      ],
    },

    // 3. World Perfumes Library Portal
    {
      id: 'portal_world_perfumes',
      targetTab: 'world_perfumes',
      category: 'knowledge',
      titleAr: 'مكتبة العطور العالمية الأيقونية',
      titleEn: 'Iconic World Perfumes Library',
      subtitleAr: 'نماذج أكورد تعليمية مستوحاة؛ نسب توضيحية لا تمثل التركيبات الأصلية',
      accentColor: 'from-amber-500 to-yellow-600 text-amber-500 bg-amber-500/10',
      borderGlow: 'hover:border-amber-400/50 hover:shadow-amber-900/10',
      icons: [Crown, Compass, Award, Sparkles],
      statsBadge: '8 نماذج مستوحاة',
      imageThumbnail: heroImg,
      news: [
        {
          id: 'w1',
          badge: 'الأكثر تحميلاً',
          title: 'باكارات روج 540 (Baccarat Rouge 540) - ميزون فرانسيس كوركديجان',
          description: 'مثال تعليمي مستوحى من النوتات الموصوفة علناً؛ لا يكشف وصفة الشركة ولا يمثل تحليلاً مخبرياً.',
          metric: 'نموذج إلهامي',
          timestamp: 'مرجع تعليمي',
          actionHint: 'استعراض النموذج المرجعي',
        },
        {
          id: 'w2',
          badge: 'أيقونة النيش الرجالي',
          title: 'كريد أفينتوس (Creed Aventus) - تناغم الأناناس والدخان والبتولا',
          description: 'سر الموازنة بين نفحات الفواكه المنعشة وعمق الباتشولي والمسك الأسود وثبات يدوم لأكثر من 16 ساعة.',
          metric: 'الباتش الذهبي',
          timestamp: 'الأكثر شهرة',
          actionHint: 'استعراض هرم التركيبة',
        },
        {
          id: 'w3',
          badge: 'السحر الشرقي الفاخر',
          title: 'توباكو فانيل (Tobacco Vanille) - توم فورد',
          description: 'دفء التبغ المجفف وأزهار التبغ وحبوب التونكا والفانيليا مع عصارة الكاكاو والتوابل الدافئة.',
          metric: 'شتاء وخريف',
          timestamp: 'وصفة كلاسيكية',
          actionHint: 'نسخ مقادير التبغ والفانيليا',
        },
        {
          id: 'w4',
          badge: 'انتعاش المحيطات والمدن',
          title: 'بلو دي شانيل (Bleu de Chanel) وسوفاج (Sauvage)',
          description: 'دراسة كيميائية مكثفة لجزيء الأمبروكسان والفلفل الوردي والبرغموت التي صنعت ثورة العطور الزرقاء.',
          metric: 'معيار العالمية',
          timestamp: 'محدث أسبوعياً',
          actionHint: 'تصفح كافة الوصفات',
        },
      ],
    },

    // 4. Raw Materials Encyclopedia Portal
    {
      id: 'portal_raw_materials',
      targetTab: 'raw_materials',
      category: 'knowledge',
      titleAr: 'موسوعة المواد الخام العطرية',
      titleEn: 'Raw Materials Encyclopedia',
      subtitleAr: 'فهرس تفصيلي لـ 24+ مادة نقية مشروحة بأرقام CAS وقواعد الأمان',
      accentColor: 'from-emerald-600 to-teal-700 text-emerald-500 bg-emerald-500/10',
      borderGlow: 'hover:border-emerald-500/50 hover:shadow-emerald-900/10',
      icons: [Leaf, Droplets, Flower2, Gem],
      statsBadge: '24+ خامة نقية · موثّقة بأرقام CAS',
      imageThumbnail: pyramidImg,
      news: [
        {
          id: 'm1',
          badge: 'خامة اليوم النادرة',
          title: 'زبدة الأوريس النادرة (Orris Butter) - المستخلصة من جذور السوسن',
          description: 'أغلى خامة في صناعة العطور العالمية؛ تحتاج 3 سنوات تجفيف لإنتاج جزيء الإيرون البودري الفاخر.',
          metric: '$50,000 / كغم',
          timestamp: 'نوتة ملكية',
          actionHint: 'إضافة الأوريس إلى الهرم',
        },
        {
          id: 'm2',
          badge: 'ركيزة التثبيت الخشبي',
          title: 'خشب الصندل الميسوري الطبيعي وزيت الباتشولي الإندونيسي',
          description: 'تمنح العطر عمقاً كريمياً دافئاً وثباتاً يتجاوز 24 ساعة، مع خصائص مضادة للتبخر السريع للقمم الحمضية.',
          metric: 'نوتة قاعدية',
          timestamp: 'دليل الخامات',
          actionHint: 'قراءة مواصفات الصندل',
        },
        {
          id: 'm3',
          badge: 'السلامة والاحتياط',
          title: 'البيرغاموت منزوع البرغابتين (Bergamot FCF) لتفادي التحسس الضوئي',
          description: 'استخدام تقنية التقطير الفراغي يزيل مادة الفوروكومارين المسببة لحروق الشمس مع الحفاظ على العبير الحمضي المنعش.',
          metric: 'معتمد IFRA',
          timestamp: 'إرشادات المعمل',
          actionHint: 'استعراض قواعد الأمان',
        },
        {
          id: 'm4',
          badge: 'جزيئات العصر الحديث',
          title: 'الأمبروكسان (Ambroxan) وأيزو إي سوبر (Iso E Super)',
          description: 'الجزيئات التخليقية التي أحدثت ثورة في صناعة العطور الحرفية لزيادة الفوحان وإعطاء هالة مغناطيسية ناعمة.',
          metric: 'تأثير السيليدج',
          timestamp: 'كيمياء العطور',
          actionHint: 'استعراض الجزيئات الحديثة',
        },
      ],
    },

    // 4.b «مدرسة شام للعطور»: the learning curriculum sits with the references, not the calculators.
    {
      id: 'portal_academy',
      targetTab: 'academy',
      category: 'knowledge',
      titleAr: 'مدرسة شام للعطور — منهج تعليمي وتدريبي',
      titleEn: 'Sham Perfume School — a hands-on curriculum',
      subtitleAr: 'منهج من ٦ وحدات و٣٤ درساً: الشم واللغة العطرية، بطاقة المادة، الخامات، الجزيئات، بناء التركيبة، والأمان والشراء',
      accentColor: 'from-amber-700 to-stone-800 text-amber-400 bg-amber-500/10',
      borderGlow: 'hover:border-amber-500/50 hover:shadow-amber-900/10',
      icons: [GraduationCap, ClipboardList, BookOpen, Layers],
      statsBadge: '٦ وحدات · ٣٤ درساً · ٣٤ تدريباً',
      news: [
        {
          id: 'ac1',
          badge: 'قراءة بطاقة المادة',
          title: '١٤ حقل تحكم قرارك قبل أول قطرة: الاسم والمرادفات، العائلة، الوصف، القوة، الجرعة، الحد، الذوبان، التخزين',
          description: 'تدريب على ثلاث بطاقات مواد مختلفة النوع، وتنبيه لكل فخ متكرر: تصنيف بالاستخدام بدل الرائحة، أو تطبيق حد المنتج النهائي على الزيت المركز.',
          metric: 'بطاقة + ٣ تدريبات',
          timestamp: 'الوحدة الثانية',
          actionHint: 'افتح درس قراءة البطاقة',
        },
        {
          id: 'ac2',
          badge: 'لغة الوصف',
          title: '١٧ عائلة عطرية و٤٦ واصفاً بمعانيها وأمثلتها — من «حلو» إلى وصف دقيق',
          description: 'كل واصف له معنى وأمثلة من الخامات، مع تحذير للخطأ الشائع في كل عائلة، عشان التصنيف يبقى ثابت في دفترك.',
          metric: '١٧ عائلة · ٤٦ واصفاً',
          timestamp: 'الوحدة الأولى',
          actionHint: 'استعرض العائلات والواصفات',
        },
        {
          id: 'ac3',
          badge: 'بناء التركيبة',
          title: 'أكورد من ٥ أدوار: شخصية، ناشر، تثبيت، لمسة، وجسر — ثم حساب الأوزان والتعتيق والاختبار الأعمى',
          description: 'الوحدة الخامسة تربط الحساب بالتنفيذ: تحويل النسب لأوزان، توزيع المراحل، الكحول والتعتيق، ثم تقييم بدرجات بدل الانطباع.',
          metric: '٥ أدوار · ٧ دروس',
          timestamp: 'الوحدة الخامسة',
          actionHint: 'ابدأ بناء الأكورد',
        },
        {
          id: 'ac4',
          badge: 'الشراء والأمان',
          title: 'الحدود والحساسية والأكسدة، ثم شهادات المورّد (SDS · CoA · TDS) وفحص ٥ نقاط قبل الاستخدام',
          description: 'وخد بالك: المنهج تعليمي وليس بديلاً عن شهادة الدفعة أو وثائق السلامة، والأرقام المذكورة أمثلة شائعة للتدريب.',
          metric: '١٠ أسئلة للمورّد',
          timestamp: 'الوحدة السادسة',
          actionHint: 'راجع وحدة الشراء',
        },
      ],
    },

    // 5. Fragrance Pyramid Portal
    {
      id: 'portal_pyramid',
      targetTab: 'pyramid',
      category: 'lab',
      titleAr: 'جرافيك الهرم العطري وسيناريو الرش 💨',
      titleEn: 'Graphic Fragrance Pyramid & Evolution Simulator',
      subtitleAr: 'جرافيك هرمي ثلاثي الطبقات مع ترتيب التطاير ومحاكي حي لسيناريو ما بعد الرش',
      accentColor: 'from-amber-600 via-orange-600 to-rose-700 text-amber-500 bg-amber-500/10',
      borderGlow: 'hover:border-amber-500/50 hover:shadow-amber-900/10',
      icons: [Layers, Wind, Atom, Sliders],
      statsBadge: `${pyramidNotes.length} نوتة بالهرم الجرافيكي`,
      imageThumbnail: pyramidImg,
      news: [
        {
          id: 'p0',
          badge: 'جديد: محاكي سيناريو ما بعد الرش',
          title: 'سيناريو تخيلي دقيقة بدقيقة: ماذا سيحدث فور رش العطر وعلى مدار 24 ساعة؟',
          description: 'محاكي زمني تفاعلي يتتبع تطاير الجزيئات الأسرع طيراناً أولاً، تفتح القلب في ذروة الفوحان، ورسو القاعدة وثباتها على الجلد.',
          metric: 'محاكاة حية 24h',
          timestamp: 'محاكي الرش الحي',
          actionHint: 'بدء تجربة الرش',
        },
        {
          id: 'p1',
          badge: 'التوزيع الكلاسيكي المتوازن',
          title: 'قاعدة المعيار: 20% قمة (Top) · 30% قلب (Heart) · 50% قاعدة (Base)',
          description: 'التوازن المثالي الذي يضمن انطلاقة منعشة قوية، وانتقالاً سلساً نحو قلب العطر، ثم استقراراً عميقاً يدوم ساعات طويلة.',
          metric: '100% تناغم هرمي',
          timestamp: 'محاكي الفوحان',
          actionHint: 'معايرة نسب الهرم',
        },
        {
          id: 'p2',
          badge: 'النوتات المسجلة حالياً',
          title: `يحتوي هرمك على ${pyramidNotes.length} نوتات عطرية مرتبة بحسب سرعة التطاير والجودة`,
          description: `أبرز النوتات الحالية: ${pyramidNotes.slice(0, 3).map((n) => n.nameAr).join(' · ')} موزعة مع نسبها وأوزانها بالجرام والمللي.`,
          metric: `${pyramidNotes.reduce((acc, curr) => acc + (curr.percentageOfOil || 0), 0)}% إجمالي`,
          timestamp: 'حالة الهرم اللحظية',
          actionHint: 'إضافة أو تعديل نوتة',
        },
        {
          id: 'p3',
          badge: 'ترتيب التطاير والجودة',
          title: 'النوتات العليا (الأسرع طيراناً) ➔ نوتات القلب (متوسطة) ➔ القاعدة (الأعلى ثباتاً)',
          description: 'تصنيف كيميائي تلقائي لجزيئات العطر حسب الوزن الجزيئي ومعدل التبخر مع شارات الجودة والنقاء A+.',
          metric: 'ترتيب التطاير الدقيق',
          timestamp: 'ديناميكا التبخر',
          actionHint: 'عرض ترتيب التطاير',
        },
      ],
    },

    // 6. Alcohol Dilution Portal
    {
      id: 'portal_alcohol',
      targetTab: 'alcohol',
      category: 'lab',
      titleAr: 'حاسبة تخفيف الكحول ومعايير النقاء',
      titleEn: 'Alcohol Dilution Calculator',
      subtitleAr: 'حساب دقيق لنسبة الماء المقطر لمنع التعكر وضمان الأمان الصيدلاني',
      accentColor: 'from-cyan-600 to-blue-700 text-cyan-500 bg-cyan-500/10',
      borderGlow: 'hover:border-cyan-500/50 hover:shadow-cyan-900/10',
      icons: [Wine, Gauge, Thermometer, ShieldCheck],
      statsBadge: 'نقاء 96% ➔ 80% معتمد',
      news: [
        {
          id: 'a1',
          badge: 'معيار السلامة الحتمي',
          title: 'استخدام كحول إيثيلي 96% معتمد صيدلانياً خالٍ تماماً من الميثانول',
          description: 'الميثانول مركب شديد السمية محظور في العطور، الكحول الإيثيلي الطبي يضمن أمان الرش على الجلد دون أي تهيج.',
          metric: '0% ميثانول',
          timestamp: 'معايير نقاء المعمل',
          actionHint: 'حساب تخفيف الباتش',
        },
        {
          id: 'a2',
          badge: 'ظاهرة التعكر (Louching Effect)',
          title: 'تفادي عتامة المستحلب عند انخفاض نسبة الكحول عن 75%',
          description: 'الزيوت العطرية الثقيلة تحتاج وسطاً كحولياً مركزاً لتظل ذائبة كلياً بشكل شفاف دون الحاجة لمواد استحلاب إضافية.',
          metric: 'شفافية بلورية',
          timestamp: 'تنبيه فني',
          actionHint: 'معايرة نسبة الماء المقطر',
        },
        {
          id: 'a3',
          badge: 'درجة حرارة المزج',
          title: 'التفاعل الماص/الطارد للحرارة عند إضافة الماء إلى الكحول',
          description: 'ارتفاع طفيف في درجة حرارة المزيج يحدث طبيعياً بسبب انكماش الحجم الجزيئي؛ يُنصح بترك المزيج يهدأ قبل إضافة الزيت.',
          metric: 'انكماش الحجم الجزيئي',
          timestamp: 'قواعد فيزيائية',
          actionHint: 'قراءة بروتوكول المزج',
        },
        {
          id: 'a4',
          badge: 'تركيز التبخر المثالي',
          title: '80% - 85% كحول إيثيلي يمنح أعلى فوحان دون لسعة كحولية حادة',
          description: 'النسبة الذهبية للـ Eau de Parfum تضمن سرعة انتشار النوتات في الهواء دون أن تطغى رائحة الكحول على اللمسات الأولى.',
          metric: 'النسبة الذهبية',
          timestamp: 'معادلة الفوحان',
          actionHint: 'فتح حاسبة الكحول',
        },
      ],
    },

    // 7. Cost & Commercial Portal
    {
      id: 'portal_costing',
      targetTab: 'costing',
      category: 'business',
      titleAr: 'حاسبة التكاليف وهوامش الأرباح التجارية',
      titleEn: 'Cost & Profit Margins Calculator',
      subtitleAr: 'تسعير الزجاجة وتكلفة المكونات وحساب العائد الاستثماري لمشروعك',
      accentColor: 'from-emerald-600 to-green-700 text-emerald-500 bg-emerald-500/10',
      borderGlow: 'hover:border-emerald-500/50 hover:shadow-emerald-900/10',
      icons: [DollarSign, TrendingUp, Receipt, Calculator],
      statsBadge: `عملة المعمل: ${currentEnvironment.currencyCode}`,
      news: [
        {
          id: 'co1',
          badge: 'تحليل تكلفة القطعة',
          title: 'تفكيك تكلفة الزجاجة: الزيت + الكحول + العبوة + البخاخ + التغليف',
          description: `حساب دقيق لصافي تكلفة القطعة الواحدة بعملة ${currentEnvironment.currencyCode} لضمان هامش ربحي مربح قبل بدء خط الإنتاج.`,
          metric: `${currentEnvironment.currencySymbolAr} لكل مل`,
          timestamp: 'دراسة جدوى حية',
          actionHint: 'تسعير الزجاجة الآن',
        },
        {
          id: 'co2',
          badge: 'مضاعف التسعير التجاري (Markup)',
          title: 'هامش ربح مرن يتراوح بين 100% و 350% حسب نوع السوق وقنوات التوزيع',
          description: 'حدد سعر الجملة وسعر البيع للمستهلك النهائي مع تغطية مصاريف التسويق والشحن وهامش أرباح التجار.',
          metric: 'حساب تلقائي للربح',
          timestamp: 'استراتيجيات التسعير',
          actionHint: 'تحديد هامش الربح',
        },
        {
          id: 'co3',
          badge: 'تخطيط الباتش الصناعي',
          title: 'حساب رأس المال المطلوب لإنتاج باتش تجاري (50 أو 200 أو 1000 زجاجة)',
          description: 'وفر الهدر وخطط لكميات الزيت والكحول والزجاجات المطلوبة بدقة تامة لتفادي تجميد السيولة.',
          metric: 'حساب كميات الباتش',
          timestamp: 'إدارة الإنتاج',
          actionHint: 'حساب كمية الباتش',
        },
        {
          id: 'co4',
          badge: 'دعم جميع العملات العالمية (160+)',
          title: `تسعير فوري ومقارنة تصديرية بعملة ${currentEnvironment.currencyCode} (${currentEnvironment.currencySymbolAr})`,
          description: `دعم كامل لـ 160+ عملة مع جدول تحويل فوري لتسعير زجاجات العطر والتصدير إلى الأسواق العربية والدولية.`,
          metric: '160+ عملة مدعومة',
          timestamp: 'نظام الصرف المرجعي',
          actionHint: 'فتح حاسبة التكاليف ومحول العملات',
        },
      ],
    },

    // 8. Master Perfumer AI Portal (Shahin AI)
    {
      id: 'portal_master_ai',
      targetTab: 'master_ai',
      category: 'ai_news',
      titleAr: 'المعلم العطري الذكي (شاهين AI)',
      titleEn: 'Master Perfumer AI (Shahin)',
      subtitleAr: 'خبير عطور ذكي خاص بشام: رد سريع أو تحليل معمّق أو مجلس الخبراء',
      accentColor: 'from-amber-500 to-emerald-600 text-emerald-400 bg-emerald-500/10',
      borderGlow: 'hover:border-emerald-400/50 hover:shadow-emerald-900/10',
      icons: [Bot, Brain, Wand2, MessageSquare],
      statsBadge: '⚡ خبير شام الذكي',
      news: [
        {
          id: 'ai1',
          badge: '⚡ المجلس الاستشاري',
          title: 'مجلس الخبراء: عدة مستشارين يناقشون سؤالك ثم يلخّص شاهين رأياً واحداً',
          description: 'يظهر «مجلس الخبراء» عندما يكون متاحاً؛ وفي كل الأحوال يجيبك شاهين تلقائياً أو برد سريع أو بتحليل معمّق. الأوضاع المتاحة الآن تظهر داخل نافذة شاهين.',
          metric: 'حسب الأوضاع المتاحة',
          timestamp: 'متاح الآن',
          actionHint: 'ابدأ محادثة مع شاهين',
        },
        {
          id: 'ai2',
          badge: 'جسر النقل المباشر',
          title: 'نقل أي تركيبة يقترحها شاهين إلى حاسبة المعمل بنقرة زر واحدة!',
          description: 'لا حاجة لنسخ الأرقام يدوياً؛ تضغط زر التطبيق لتعبئة حاسبة التركيز أو الهرم العطري أو دفتر الوصفات فوراً.',
          metric: 'ربط مباشر 1-Click',
          timestamp: 'ميزة متطورة',
          actionHint: 'تجربة النقل التلقائي',
        },
        {
          id: 'ai3',
          badge: 'حفظ وتصدير السجل',
          title: 'تنزيل محادثاتك الفنية كملف نصي (TXT) للرجوع إليها',
          description: 'احفظ خلاصة جلساتك مع المعلم العطري لتكون مرجعاً دائماً لورشة عملك ومختبرك الشخصي.',
          metric: 'تصدير TXT',
          timestamp: 'أرشيف شخصي',
          actionHint: 'محادثة الخبير الآن',
        },
        {
          id: 'ai4',
          badge: 'السلامة أولاً',
          title: 'تعليمات متخصصة في تركيب العطور مع تنبيهات السلامة',
          description: 'شاهين موجَّه بتعليمات خبير عطور: لا يختلق مصادر أو شهادات IFRA، ويذكّرك بالتحقق من حدود الاستخدام وشهادة المورد قبل التصنيع.',
          metric: 'تحقّق من IFRA',
          timestamp: 'إرشاد مسؤول',
          actionHint: 'اسأل شاهين',
        },
      ],
    },

    // 9. Formula Library Portal
    {
      id: 'portal_library',
      targetTab: 'library',
      category: 'knowledge',
      titleAr: 'دفتر الوصفات وسجلات المعمل',
      titleEn: 'Formula Notebook & Archive',
      subtitleAr: 'حفظ آمن ومزامنة سحابية وطباعة استمارات التصنيع',
      accentColor: 'from-amber-700 to-stone-800 text-amber-500 bg-amber-500/10',
      borderGlow: 'hover:border-amber-600/50 hover:shadow-stone-900/10',
      icons: [BookmarkPlus, BookOpen, Archive, FileText],
      statsBadge: `${savedFormulas.length} تركيبة محفوظة`,
      news: [
        {
          id: 'lib1',
          badge: 'سجلاتك المعملية',
          title: `تم توثيق ${savedFormulas.length} تركيبة عطرية في سجلك الشخصي`,
          description: `آخر تركيبة مسجلة: «${savedFormulas[0]?.title || 'عطر شام'}» مع تفاصيل التشغيلة (${savedFormulas[0]?.batchCode || 'B01'}) وأيام التعتيق.`,
          metric: `${savedFormulas.length} وصفة موثقة`,
          timestamp: 'أرشيفك الدائم',
          actionHint: 'فتح دفتر الوصفات',
        },
        {
          id: 'lib2',
          badge: 'بطاقة المواصفات الصناعية',
          title: 'توليد وطباعة استمارة التصنيع الرسمية (Spec Sheet) للإنتاج والمعامل',
          description: 'وثيقة رسمية جاهزة للطباعة تحتوي على تفاصيل الزيت والكحول والماء ومقر المعمل المعتمد وتوقيع العطار.',
          metric: 'وثيقة PDF جاهزة',
          timestamp: 'مواصفات قياسية',
          actionHint: 'طباعة بطاقة التصنيع الحالية',
          onSpecialAction: onOpenSpecModal,
        },
        {
          id: 'lib3',
          badge: 'المزامنة السحابية المزدوجة',
          title: 'حفظ آمن على هاتفك ومتصفحك مع مزامنة سحابية فورية',
          description: 'لا خوف من فقدان تركيباتك عند تغيير الجهاز، سجلاتك مربوطة بحسابك الشخصي.',
          metric: 'مزامنة سحابية',
          timestamp: 'حماية وتخزين',
          actionHint: 'تصفح الوصفات المحفوظة',
        },
        {
          id: 'lib4',
          badge: 'إعادة الاستدعاء الفوري',
          title: 'تحميل أي تركيبة محفوظة في حاسبة المعمل بنقرة زر واحدة لإعادة التطوير',
          description: 'استعد نسب الزيت والكحول والهرم العطري والملاحظات فوراً لتعديلها أو زيادة حجم الباتش.',
          metric: 'استدعاء فوري',
          timestamp: 'سهولة الاستخدام',
          actionHint: 'استعراض المكتبة',
        },
      ],
    },

    // 10. Aging and Fixatives Portal
    {
      id: 'portal_guide',
      targetTab: 'guide',
      category: 'knowledge',
      titleAr: 'دليل التعتيق والمثبتات العطرية',
      titleEn: 'Aging & Fixatives Guide',
      subtitleAr: 'البروتوكول العلمي للتعتيق البارد، الفلترة، وسر ثبات الأثر العطري',
      accentColor: 'from-amber-600 to-rose-700 text-amber-500 bg-amber-500/10',
      borderGlow: 'hover:border-rose-500/50 hover:shadow-rose-900/10',
      icons: [Hourglass, Clock, Calendar, ShieldAlert],
      statsBadge: 'بروتوكول تعتيق 30 يوماً',
      news: [
        {
          id: 'g1',
          badge: 'قاعدة التعتيق الذهبية',
          title: '21 إلى 45 يوماً للتناغم الكيميائي التام بين جزيئات الزيت والإيثانول',
          description: 'التعتيق في بيئة باردة ومعتمة (15-18°C) يمنح العطر نعومة ويخفف من حدة الحواف العطرية الأولية.',
          metric: '18°C درجة مثالية',
          timestamp: 'بروتوكول عالمي',
          actionHint: 'قراءة دليل التعتيق',
        },
        {
          id: 'g2',
          badge: 'تقنية التعتيق البارد (Cold Maceration)',
          title: 'تبريد المزيج عند 4°C قبل الفلترة يضمن نقاوة بلورية فائقة',
          description: 'التبريد يجبر الشمع النباتي غير المرئي على الترسيب لتتم تصفيته بورق الترشيح الصيدلاني دون أي شوائب.',
          metric: 'فلترة بلورية',
          timestamp: 'أسرار المعامل',
          actionHint: 'استعراض خطوات التبريد',
        },
        {
          id: 'g3',
          badge: 'مقارنة المثبتات',
          title: 'الأمبروكسان vs بنزوات البنزيل vs أيزو إي سوبر',
          description: 'دليل علمي مفصل لاختيار المثبت المناسب لكل عائلة عطرية دون التأثير على طبيعة الرائحة الأصلية.',
          metric: 'تثبيت 18+ ساعة',
          timestamp: 'جدول المثبتات',
          actionHint: 'مقارنة المثبتات',
        },
        {
          id: 'g4',
          badge: 'جدول التقليب الأسبوعي',
          title: 'تقليب الزجاجات مرة أسبوعياً بحركات دائرية هادئة لتسريع التمازج',
          description: 'تجنب الرج العنيف لتفادي إدخال فقاعات الهواء التي تسبب أكسدة الجزيئات الحمضية الدقيقة.',
          metric: 'حركة هادئة دائرية',
          timestamp: 'إرشادات حرفية',
          actionHint: 'فتح الدليل الكامل',
        },
      ],
    },

    // 11. Maceration Time Simulator Portal (محاكي التعتيق الزمني وتاريخ نضوج العطر)
    {
      id: 'portal_maceration_simulator',
      targetTab: 'maceration_simulator',
      category: 'lab',
      titleAr: 'محاكي التعتيق الزمني وتاريخ نضوج العطر',
      titleEn: 'Maceration Time Simulator & Maturation Forecast',
      subtitleAr: 'حساب تاريخ الانتهاء المتوقع لنضوج العطر بدقة بناءً على تاريخ البدء وأيام التعتيق المقررة مع الخبير شاهين',
      accentColor: 'from-amber-700 to-amber-950 text-amber-400 bg-amber-500/10',
      borderGlow: 'hover:border-amber-500/50 hover:shadow-amber-950/20',
      icons: [Hourglass, Calendar, Clock, Sparkles],
      statsBadge: 'معتمد مع الخبير شاهين 🧙‍♂️',
      news: [
        {
          id: 'm1',
          badge: 'تاريخ الانتهاء الدقيق',
          title: 'حساب تاريخ نضوج العطر بدقة متناهية بناءً على تاريخ البدء وأيام النظام',
          description: 'حدد تاريخ بدء الخلط وسيقوم النظام فوراً بحساب اليوم الدقيق لاكتمال التفاعلات الكيميائية والإستيرية داخل الزجاجة.',
          metric: 'دقة باليوم والتقويم',
          timestamp: 'خوارزمية معملية حية',
          actionHint: 'حساب تاريخ نضوج تشغيلتك',
        },
        {
          id: 'm2',
          badge: 'تنبيه التقويم و iCal',
          title: 'تنزيل ملف تقويم (.ics) لتنبيهك بهاتفك في يوم اكتمال نضوج العطر',
          description: 'اربط تاريخ انتهاء التعتيق بتقويم هاتفك ليأتيك إشعار فوري في الموعد المحدد لبدء الفلترة والتعبئة دون نسيان.',
          metric: 'تصدير .ICS فوري',
          timestamp: 'إشعار ذكي',
          actionHint: 'تفعيل تنبيه التقويم',
        },
        {
          id: 'm3',
          badge: 'استشارة الخبير شاهين',
          title: 'توجيهات شيخ العطارين شاهين لكل عائلة عطرية وظروف الحفظ المثالية',
          description: 'احصل على نصيحة شاهين الحصرية لتفادي الأكسدة، معايير التعتيق البارد (4°C)، واختيار أوعية الزجاج العسلي المعتم.',
          metric: 'استشارة فورية 🧙‍♂️',
          timestamp: 'حكمة شيخ العطارين',
          actionHint: 'استشارة الخبير شاهين الآن',
        },
        {
          id: 'm4',
          badge: 'بطاقة زجاجة المعمل',
          title: 'توليد ونسخ بطاقة التعتيق الفورية للصقها على قوارير المختبر',
          description: 'بطاقة توثيق معملية تحوي اسم التركيبة، كود الباتش، تاريخ البدء، وتاريخ الانتهاء المتوقع لحفظ النظام في ورشتك.',
          metric: 'بطاقة مخبرية جاهزة',
          timestamp: 'توثيق صناعي',
          actionHint: 'نسخ بطاقة الزجاجة',
        },
      ],
    },

    // 12. Country, Climate & Facility Portal
    {
      id: 'portal_country',
      targetTab: 'country_modal',
      category: 'business',
      titleAr: 'مقر المعمل، البلد، والمناخ الإقليمي',
      titleEn: 'Country, Climate & Facility Hub',
      subtitleAr: 'تغطية لكافة دول العالم وتكييف معادلة العطر مع حرارة ورطوبة بلدك',
      accentColor: 'from-amber-600 to-emerald-700 text-amber-500 bg-amber-500/10',
      borderGlow: 'hover:border-amber-500/50 hover:shadow-amber-900/10',
      icons: [MapPin, Globe, Compass, Building],
      statsBadge: `${currentEnvironment.countryFlag || '🌍'} ${currentEnvironment.countryNameAr.split('(')[0]}`,
      news: [
        {
          id: 'cnt1',
          badge: 'البلد والبيئة المفعلة',
          title: `${currentEnvironment.countryFlag || '🌍'} ${currentEnvironment.countryNameAr} (العملة: ${currentEnvironment.currencyCode})`,
          description: `المناخ المحدد لمعملك هو: «${currentEnvironment.climateLabelAr}» مع نسبة تركيز مقترحة ${currentEnvironment.recommendedConcentrationPercent}% ومثبت ${currentEnvironment.recommendedFixativePercent}%.`,
          metric: currentEnvironment.currencyCode,
          timestamp: 'إعدادات بلدك',
          actionHint: 'تغيير البلد أو المناخ',
          onSpecialAction: onOpenEnvironmentModal,
        },
        {
          id: 'cnt2',
          badge: 'سجل المقر والعنوان التفصيلي',
          title: `مقر المعمل: ${detailedAddress.labOrFacilityName || 'معمل شام الحرفي'} · ${detailedAddress.city || 'المدينة'}`,
          description: `العنوان موثق (${detailedAddress.street || 'العنوان التفصيلي'}) وجاهز للاستخدام في الشحن واستمارات التصنيع.`,
          metric: detailedAddress.city ? 'مسجل ومعتمد' : 'غير مكتمل',
          timestamp: 'بطاقة المقر',
          actionHint: 'تعديل العنوان ومقر المعمل',
          onSpecialAction: onOpenEnvironmentModal,
        },
        {
          id: 'cnt3',
          badge: 'التكيف التلقائي مع الموقع',
          title: 'التعرف التلقائي على دولة الزائر وضبط لغة العرض والعملة فوراً',
          description: 'عند فتح المنصة من أي دولة في العالم، يتم اقتراح اللغة والعملة ونسب التركيز المناخية المناسبة تلقائياً.',
          metric: '195+ دولة مدعومة',
          timestamp: 'استشعار ذكي',
          actionHint: 'فحص إعدادات الموقع',
          onSpecialAction: onOpenEnvironmentModal,
        },
        {
          id: 'cnt4',
          badge: 'تأثير الرطوبة والحرارة',
          title: 'العطور في المناخ الحار تتطلب تركيزات خفيفة أو مثبتات عنبرية أثقل',
          description: 'المنصة تقدم لك توصية محددة لكل إقليم جغرافي لضمان نجاح عطرك تجارياً بين المستهلكين المحليين.',
          metric: 'توصيات مناخية حية',
          timestamp: 'دراسة بيئية',
          actionHint: 'تطبيق التوصيات المناخية',
          onSpecialAction: onOpenEnvironmentModal,
        },
      ],
    },

    // 12. Data Privacy & GDPR Vault Portal
    {
      id: 'portal_privacy',
      targetTab: 'privacy_modal',
      category: 'ai_news',
      titleAr: 'درع حماية وخصوصية البيانات (GDPR)',
      titleEn: 'Data Privacy & Security Vault',
      subtitleAr: 'خصوصية كاملة لسرّيتك العطرية، تصدير فوري، وحق النسيان الكامل',
      accentColor: 'from-emerald-700 to-stone-900 text-emerald-400 bg-emerald-500/10',
      borderGlow: 'hover:border-emerald-500/50 hover:shadow-emerald-900/10',
      icons: [Shield, Lock, Key, ShieldCheck],
      statsBadge: currentUser ? 'حساب مؤمن' : 'حماية محلية على جهازك',
      news: [
        {
          id: 'pr1',
          badge: 'حصانة الأسرار العطرية',
          title: 'تركيباتك ومعادلاتك العطرية محفوظة بملكيتك الكاملة ولا تُشارك أبداً',
          description: 'حفظ محلي خاص بك وخصوصية افتراضية تضمن أن أسرار نسب خلطاتك تبقى ملكك الخاص دون أي وصول من أي أطراف تجارية أخرى.',
          metric: 'خصوصية افتراضية',
          timestamp: 'أمان قصوى',
          actionHint: 'فحص إعدادات الخصوصية',
          onSpecialAction: onOpenPrivacyModal,
        },
        {
          id: 'pr2',
          badge: 'حق النسيان الكامل (GDPR)',
          title: 'إمكانية محو كافة بياناتك وسجلاتك الشخصية نهائياً بضغطة زر واحدة',
          description: 'امتثال تام للمعايير الأوروبية والعالمية؛ يمكنك تنزيل نسخة احتياطية أو تصفير بياناتك بالكامل في أي وقت.',
          metric: 'Right to be Forgotten',
          timestamp: 'امتثال قانوني',
          actionHint: 'فتح لوحة الخصوصية',
          onSpecialAction: onOpenPrivacyModal,
        },
        {
          id: 'pr3',
          badge: 'حالة الحساب والمصادقة',
          title: currentUser ? `مسجل باسم: ${currentUser.name} (${currentUser.craftLevel})` : 'جلسة ضيف محلية آمنة',
          description: currentUser
            ? 'بياناتك محفوظة في حسابك ومتزامنة بين أجهزتك.'
            : 'يمكنك إنشاء حساب مجاني الآن لمزامنة خلطاتك عبر جميع أجهزتك بأعلى درجات الأمان.',
          metric: currentUser ? 'حساب نشط' : 'جلسة محلية',
          timestamp: 'حالة التسجيل',
          actionHint: currentUser ? 'عرض تفاصيل الحساب' : 'تسجيل دخول أو إنشاء حساب',
          onSpecialAction: currentUser ? onOpenPrivacyModal : onOpenAuthModal,
        },
        {
          id: 'pr4',
          badge: 'تصدير السجلات بنقرة واحدة',
          title: 'تنزيل ملف JSON يحتوي على كافة تركيباتك وسجلات جلساتك',
          description: 'احتفظ بنسخة أوفلاين دائمة لمعملك في وسيط التخزين الخارجي الخاص بك دون أي اعتمادية على الإنترنت.',
          metric: 'Export Data 1-Click',
          timestamp: 'حرية نقل البيانات',
          actionHint: 'تصدير نسختك الاحتياطية',
          onSpecialAction: onOpenPrivacyModal,
        },
      ],
    },

    // 13. SHOP STOREPORTAL - Featured Products Store
    {
      id: 'portal_store',
      targetTab: 'store',
      category: 'business',
      titleAr: '🛍️ المتجر | عطور أصيلة بأسعار مميزة',
      titleEn: '🛍️ SHOP | Authentic Perfumes at Special Prices',
      subtitleAr: `مئات العطور من أفضل الموردين - دفع آمن${freeShippingLine ? ` - ${freeShippingLine}` : ''}`,
      accentColor: 'from-amber-500 to-orange-600 text-amber-600 bg-amber-500/10',
      borderGlow: 'hover:border-amber-500/80 hover:shadow-amber-900/20 hover:scale-[1.02] transition-transform',
      icons: [Store, Sparkles, Gift, Award],
      statsBadge: '🛒 المتجر مفتوح الآن',
      // «نظافة من استوديو جوجل»: صورة محلية بدل رابط Unsplash الخارجي — أخف وأخصّ.
      imageThumbnail: storeCampaignImg,
      news: [
        {
          id: 's1',
          badge: '🔥 عرض حصري',
          title: 'اكتشف مجموعة واسعة من العطور الأصلية',
          description: `نحن نورد العطور من أفضل الموردين مثل لطيفة، الرحاب، وغيرهم. أسعار مميزة ودفع آمن${freeShippingLine ? `. ${freeShippingLine}` : ''}.`,
          metric: '100+ منتج',
          timestamp: 'مجموعة متنوعة',
          actionHint: 'تصفح المتجر الآن',
        },
        {
          id: 's2',
          badge: '⭐ الأكثر مبيعاً',
          title: 'العطور الرائجية هذا الموسم',
          description: 'اكتشف أحدث مجموعات العطور التي يبحث عنها الجميع - من عطور الرجال الخفية إلى عطور النساء الفاخرة.',
          metric: 'الرائج',
          timestamp: 'موسم 2026',
          actionHint: 'الدخول للمتجر',
        },
        {
          id: 's3',
          badge: '🎁 هدايا مميزة',
          title: 'مجموعة هدايا العطور المميزة',
          description: 'ابحث عن الهدية المثالية لأحبائك - عطور أصيلة في علب فاخرة. عرض خاص للهدايا هذا الشهر.',
          metric: '50+ خيار هدية',
          timestamp: 'عرض محدود',
          actionHint: 'استكشاف الهدايا',
        },
      ],
    },
  ];

  /** عدد البوابات بيتحسب من القايمة نفسها، والرقم المكتوب في النص بيتستبدل بأرقام لغة الموقع. */
  const portalCount = portals.length;
  const countLabel = (label: string, count: number) =>
    label.replace(/[0-9٠-٩۰-۹]+/, formatLocalizedNumber(currentLang, count));
  const portalsInCategory = (category: PortalDefinition['category']) =>
    portals.filter((portal) => portal.category === category).length;

  // Auto-rotation interval for news & icons
  useEffect(() => {
    if (!isAutoCycling) return;

    const interval = setInterval(() => {
      setPortalIndexes((prev) => {
        const next: Record<string, number> = { ...prev };
        portals.forEach((p) => {
          const currentIndex = prev[p.id] || 0;
          const nextIndex = (currentIndex + 1) % p.news.length;
          next[p.id] = nextIndex;
        });
        return next;
      });

      // trigger brief animation flash
      setAnimatingPortals(() => {
        const flashes: Record<string, boolean> = {};
        portals.forEach((p) => {
          flashes[p.id] = true;
        });
        return flashes;
      });

      setTimeout(() => {
        setAnimatingPortals({});
      }, 500);
    }, 4000); // cycle every 4 seconds

    return () => clearInterval(interval);
  }, [isAutoCycling]);

  // Handle manual navigation for a portal's news item
  const handlePortalStep = (portalId: string, direction: 'next' | 'prev', e: React.MouseEvent) => {
    e.stopPropagation();
    const portal = portals.find((p) => p.id === portalId);
    if (!portal) return;

    setPortalIndexes((prev) => {
      const current = prev[portalId] || 0;
      let nextIndex = direction === 'next' ? current + 1 : current - 1;
      if (nextIndex >= portal.news.length) nextIndex = 0;
      if (nextIndex < 0) nextIndex = portal.news.length - 1;
      return { ...prev, [portalId]: nextIndex };
    });

    setAnimatingPortals((prev) => ({ ...prev, [portalId]: true }));
    setTimeout(() => {
      setAnimatingPortals((prev) => ({ ...prev, [portalId]: false }));
    }, 400);
  };

  // Filter portals by category
  const filteredPortals = portals.filter((p) => {
    if (selectedCategory === 'all') return true;
    return p.category === selectedCategory;
  });

  // Handle click on card action
  const handleCardClick = (portal: PortalDefinition) => {
    if (portal.targetTab === 'country_modal') {
      onOpenEnvironmentModal();
    } else if (portal.targetTab === 'privacy_modal') {
      onOpenPrivacyModal();
    } else {
      onNavigate(portal.targetTab);
    }
  };

  // «جديد من جوجل استوديو»: نفس بيانات البوابات، بشكل غرفة 3D (عرض إضافي).
  const [portalViewMode, setPortalViewMode] = useState<'both' | 'ar' | 'grid'>('grid');
  const PORTAL_AR_PALETTE: Record<string, { hex: number; css: string }> = {
    portal_concentration: { hex: 0xf59e0b, css: '#f59e0b' },
    portal_news: { hex: 0xf97316, css: '#f97316' },
    portal_world_perfumes: { hex: 0xeab308, css: '#eab308' },
    portal_raw_materials: { hex: 0x10b981, css: '#10b981' },
    portal_pyramid: { hex: 0xf43f5e, css: '#f43f5e' },
    portal_alcohol: { hex: 0x06b6d4, css: '#06b6d4' },
    portal_costing: { hex: 0x22c55e, css: '#22c55e' },
    portal_master_ai: { hex: 0x34d399, css: '#34d399' },
  };
  const arPortals: ARPortalItem[] = filteredPortals.map((portal) => {
    const idx = portalIndexes[portal.id] || 0;
    const raw = portal.news[idx] || portal.news[0];
    const news = localizePortalNews(portal.id, raw) || raw;
    const palette = PORTAL_AR_PALETTE[portal.id] || { hex: 0xf59e0b, css: '#f59e0b' };
    return {
      id: portal.id,
      targetTab: portal.targetTab,
      category: portal.category,
      title: localizedPortalTitle(portal.id, portal.titleAr, portal.titleEn),
      subtitle: localizedPortalSubtitle(portal.id, portal.subtitleAr),
      statsBadge: localizedStatsBadge(portal.id, portal.statsBadge),
      metricLabel: news?.metric || '',
      actionHint: news?.actionHint || '',
      accentHex: palette.hex,
      accentCssHex: palette.css,
      onEnter: () => handleCardClick(portal),
    };
  });

  // «جديد من جوجل استوديو»: إطارات معرض البطل — الدار/المعمل/الهرم/التجميل — تتبدّل بنبضة حركية.
  const HERO_SHOWCASE_FRAMES = [
    { id: 'atelier', label: L('showcase_atelier'), img: heroImg, caption: L('hero_quote'), target: 'world_perfumes' },
    { id: 'lab', label: L('showcase_lab'), img: labImg, caption: L('open_lab_calc'), target: 'concentration' },
    { id: 'notes', label: L('showcase_notes'), img: pyramidImg, caption: localizedPortalTitle('portal_pyramid', 'الهرم العطري', 'Fragrance Pyramid'), target: 'pyramid' },
    { id: 'cosmetics', label: L('showcase_cosmetics'), img: cosmeticSerumImg, caption: L('open_cosmetics_btn'), target: 'cosmetics' },
  ];
  const activeHeroFrame = HERO_SHOWCASE_FRAMES[heroShowcaseIdx] || HERO_SHOWCASE_FRAMES[0];

  // «جديد من جوجل استوديو»: نافذة المعاينة (Quick View) لباب واحد من أبواب المعمل.
  const activeWindowIndex = activeWindowId ? filteredPortals.findIndex((p) => p.id === activeWindowId) : -1;
  const activeWindowPortal = activeWindowIndex >= 0 ? filteredPortals[activeWindowIndex] : null;
  const stepActiveWindow = (direction: 'prev' | 'next') => {
    if (!filteredPortals.length || activeWindowIndex < 0) return;
    const delta = direction === 'next' ? 1 : -1;
    const nextIdx = (activeWindowIndex + delta + filteredPortals.length) % filteredPortals.length;
    setActiveWindowId(filteredPortals[nextIdx].id);
  };

  // «جديد من جوجل استوديو»: بطاقات التقييمات المعروضة (فلتر نجوم + عائلة عطرية) ومتوسطها.
  const visibleReviews = formulaReviews.filter((r) => {
    if (reviewStarFilter === '5' && r.rating < 5) return false;
    if (reviewFamilyFilter !== 'all' && r.olfactoryFamily !== reviewFamilyFilter) return false;
    return true;
  });
  const avgReviewRating = formulaReviews.length
    ? formulaReviews.reduce((sum, r) => sum + r.rating, 0) / formulaReviews.length
    : 0;

  return (
    <MotionConfig reducedMotion="user">
    <div className="space-y-8 animate-in fade-in duration-500">
      
      {/* ===================== ZONE 1: TOP LUXURY HERO SHOWCASE & BRAND HUB ===================== */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-b from-stone-900 via-stone-900 to-stone-950 text-white border border-amber-900/30 shadow-2xl p-6 sm:p-10">
        
        {/* Subtle Ambient Glows */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-amber-600/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-80 h-80 bg-emerald-800/10 rounded-full blur-[90px] pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Main Copy */}
          <div className="lg:col-span-7 space-y-4">
            
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 text-xs font-semibold border border-amber-500/30">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>{L('hero_badge')}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight font-serif-luxury text-white leading-tight">
              {L('hero_title')}
              <span className="block text-lg sm:text-2xl text-amber-400 font-sans font-medium mt-1">
                {L('hero_sub')}
              </span>
            </h1>

            <p className="text-stone-300 text-xs sm:text-sm leading-relaxed max-w-2xl font-light">
              {L('hero_p')}
            </p>

            <button
              type="button"
              onClick={() => onNavigate('molecule_studio')}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-100 transition hover:border-amber-300 hover:bg-amber-300/20 focus:outline-none focus:ring-2 focus:ring-amber-300"
            >
              <Atom className="h-4 w-4 text-amber-300" />
              <span>{pickArEn(currentLang, 'افتح مختبر تركيب وتحليل العطور', 'Open the perfume composition studio')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('perfume_designers')}
              data-testid="home-designers"
              className="ms-2 inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-100 transition hover:border-amber-300 hover:bg-amber-300/20 focus:outline-none focus:ring-2 focus:ring-amber-300"
            >
              <PenLine className="h-4 w-4 text-amber-300" />
              <span>{designersText(currentLang, 'hubButton')} — {designersText(currentLang, 'hubButtonSub')}</span>
            </button>

            {/* Quick Live Stats Strip */}
            <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-300">
              <div className="flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                <span className="text-stone-400">{L('live_status_lbl')}</span>
                <span className="font-bold text-white">{L('live_status_val')}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-stone-400">{L('climate_lbl')}</span>
                <button
                  onClick={onOpenEnvironmentModal}
                  className="font-bold text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>{currentEnvironment.countryFlag}</span>
                  <span>{isRtl ? currentEnvironment.countryNameAr.split('(')[0] : currentEnvironment.countryNameEn}</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-stone-400">{L('saved_lbl')}</span>
                <span className="font-bold text-white">{savedFormulas.length} {L('formulas_word')}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-stone-400">{L('user_lbl')}</span>
                <span className="font-bold text-amber-200">
                  {currentUser ? currentUser.name : L('guest')}
                </span>
              </div>
            </div>

            {/* Direct Quick Launch Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              <button
                onClick={() => onNavigate('concentration')}
                className="flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-stone-950 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 hover:from-amber-300 hover:to-amber-200 rounded-xl shadow-lg shadow-amber-900/30 transition-all hover:scale-[1.02] cursor-pointer"
              >
                <FlaskConical className="w-4 h-4 text-stone-900" />
                <span>{L('open_lab_calc')}</span>
                {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>

              <button
                onClick={() => onNavigate('perfume_news')}
                className="flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-stone-200 bg-stone-800/90 hover:bg-stone-700/90 border border-stone-700 rounded-xl transition-all cursor-pointer"
              >
                <Newspaper className="w-4 h-4 text-amber-400" />
                <span>{L('global_trends')}</span>
              </button>

              <button
                onClick={() => onNavigate('master_ai')}
                className="flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-stone-200 bg-stone-800/90 hover:bg-stone-700/90 border border-stone-700 rounded-xl transition-all cursor-pointer"
              >
                <Bot className="w-4 h-4 text-emerald-400" />
                <span>{L('consult_ai')}</span>
              </button>
            </div>
          </div>

          {/* Right Showcase Card — «جديد من جوجل استوديو»: معرض بطل تفاعلي بأربعة إطارات */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-2xl overflow-hidden border border-amber-600/30 shadow-xl aspect-16/10 group bg-stone-950 flex flex-col">
              {/* Frame selector tabs */}
              <div className="px-3 py-2 bg-stone-900/95 border-b border-stone-800 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-300 truncate">{L('network_badge')}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {HERO_SHOWCASE_FRAMES.map((frame, idx) => (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => setHeroShowcaseIdx(idx)}
                      className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        heroShowcaseIdx === idx
                          ? 'bg-amber-400 text-stone-950'
                          : 'text-stone-400 hover:text-white hover:bg-stone-800'
                      }`}
                    >
                      {frame.label}
                    </button>
                  ))}
                </div>
              </div>
              {/* Showcase viewport */}
              <div
                onClick={() => onNavigate(activeHeroFrame.target)}
                className="relative flex-1 min-h-[170px] overflow-hidden cursor-pointer"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeHeroFrame.id}
                    initial={{ opacity: 0, scale: 1.03 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className="absolute inset-0"
                  >
                    <img decoding="async" fetchPriority="high"
                      src={activeHeroFrame.img}
                      alt={`${L('alt_hero')} — ${activeHeroFrame.label}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-4">
                      <p className="text-[11px] sm:text-xs font-medium text-stone-200 font-serif-luxury line-clamp-2">
                        {activeHeroFrame.caption}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Guided fragrance journey: make the first useful action obvious without removing any existing portal. */}
      <section aria-labelledby="sham-journey-title" className="rounded-3xl border border-amber-200/70 bg-gradient-to-br from-amber-50 via-white to-stone-50 p-4 sm:p-6 shadow-sm">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-800">
              {pickArEn(currentLang, 'رحلتك في صناعة العطر', 'Your fragrance journey')}
            </p>
            <h2 id="sham-journey-title" className="mt-1 text-lg sm:text-xl font-extrabold text-stone-900">
              {pickArEn(currentLang, 'ابدأ من هنا — خطوة بخطوة', 'Start here — one step at a time')}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-stone-600">
              {pickArEn(currentLang, 'كل أدواتك الأساسية في مسار واحد واضح، من أول فكرة لحد تجهيز الوصفة.', 'Your essential tools in one clear path, from the first idea to a production-ready formula.')}
            </p>
          </div>
          <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-amber-900">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {pickArEn(currentLang, 'مناسب للمبتدئ والمحترف', 'For beginners and professionals')}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              step: '01',
              title: pickArEn(currentLang, 'كوّن تركيبتك', 'Build your formula'),
              detail: pickArEn(currentLang, 'حدد الحجم والتركيز ونسب المكونات.', 'Set the batch size, concentration and ingredients.'),
              action: 'concentration',
              Icon: FlaskConical,
            },
            {
              step: '02',
              title: pickArEn(currentLang, 'وازن النوتات', 'Balance the notes'),
              detail: pickArEn(currentLang, 'رتّب المقدمة والقلب والقاعدة.', 'Shape the top, heart and base notes.'),
              action: 'pyramid',
              Icon: Layers,
            },
            {
              step: '03',
              title: pickArEn(currentLang, 'احسب التكلفة', 'Calculate the cost'),
              detail: pickArEn(currentLang, 'اعرف تكلفة الدفعة وسعرها المقترح.', 'Estimate batch cost and a suggested price.'),
              action: 'costing',
              Icon: Scale,
            },
            {
              step: '04',
              title: pickArEn(currentLang, 'احفظ وارجع لوصفتك', 'Save and revisit your formula'),
              detail: pickArEn(currentLang, 'احتفظ بعملك وتابع تطويره لاحقاً.', 'Keep your work and continue refining it later.'),
              action: 'library',
              Icon: BookmarkPlus,
            },
          ].map(({ step, title, detail, action, Icon }) => (
            <button
              key={step}
              type="button"
              data-testid={`home-journey-${step}`}
              onClick={() => onNavigate(action)}
              className="group flex min-h-[104px] items-start gap-3 rounded-2xl border border-stone-200 bg-white/90 p-3 text-start shadow-xs transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-900 transition-colors group-hover:bg-amber-200">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[10px] font-bold tracking-wider text-amber-800">
                  <span>{step}</span>
                  <span className="h-px flex-1 bg-amber-100" />
                </span>
                <span className="mt-1 block text-sm font-bold text-stone-900">{title}</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-stone-500">{detail}</span>
              </span>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-stone-400 transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>
      </section>

      {/* ===================== ZONE 2: LIVE BROADCAST TICKER & TICKER CONTROLS ===================== */}
      <section className="bg-stone-900 text-stone-200 rounded-2xl p-3.5 sm:px-6 border border-stone-800 shadow-md flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        
        {/* Ticker Lead */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-600 to-amber-700 text-white text-[11px] font-bold tracking-wider flex items-center gap-1.5 shadow-xs">
            <Flame className="w-3.5 h-3.5 fill-white text-white" />
            <span>{L('dispatch_lbl')}</span>
          </span>
          <span className="text-xs text-amber-400 font-semibold hidden sm:inline">
            {L('updates_every')}
          </span>
        </div>

        {/* Dynamic Rolling Headline */}
        <div className="flex-1 overflow-hidden min-w-0 py-0.5">
          <div className="text-xs text-stone-200 font-medium truncate flex items-center gap-2">
            <span className="text-amber-400 font-bold shrink-0">
              [{localizedPortalTitle('portal_concentration', portals[0]?.titleAr || '', portals[0]?.titleEn)}]:
            </span>
            <span className="truncate">
              {(() => {
                const n0 = portals[0]?.news[portalIndexes['portal_concentration'] || 0];
                const n1 = portals[1]?.news[portalIndexes['portal_news'] || 0];
                const t0 = localizePortalNews('portal_concentration', n0)?.title;
                const t1 = localizePortalNews('portal_news', n1)?.title;
                return `${t0} · ${t1}`;
              })()}
            </span>
          </div>
        </div>

        {/* Auto-Rotation Control Button */}
        <div className="flex items-center gap-2 shrink-0 justify-end">
          <button
            onClick={() => setIsAutoCycling(!isAutoCycling)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
              isAutoCycling
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                : 'bg-stone-800 text-stone-400 border-stone-700 hover:text-white'
            }`}
            title={isAutoCycling ? L('pause_cycle') : L('resume_cycle')}
          >
            {isAutoCycling ? (
              <>
                <Pause className="w-3.5 h-3.5 text-amber-400" />
                <span>{L('pause_feed')}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span>{L('resume_feed')}</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* ===================== ZONE 3: CATEGORY FILTER SEGMENTED CONTROLS ===================== */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-stone-200 pb-4">
        
        <div>
          <h2 className="text-xl sm:text-2xl font-bold font-serif-luxury text-stone-900 flex items-center gap-2">
            <span>{L('zone3_title')}</span>
            <span className="text-xs font-sans font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
              {countLabel(L('portals_badge'), portalCount)}
            </span>
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            {L('zone3_p')}
          </p>
        </div>

        {/* Clean Segmented Filter Tabs (Zero-Pill discipline) */}
        <div className="flex items-center gap-1 p-1 bg-stone-200/80 rounded-xl overflow-x-auto max-w-full">
          {[
            { id: 'all', label: countLabel(L('cat_all'), portalCount) },
            { id: 'lab', label: countLabel(L('cat_lab'), portalsInCategory('lab')) },
            { id: 'knowledge', label: countLabel(L('cat_knowledge'), portalsInCategory('knowledge')) },
            { id: 'business', label: countLabel(L('cat_business'), portalsInCategory('business')) },
            { id: 'ai_news', label: countLabel(L('cat_ai'), portalsInCategory('ai_news')) },
            // «جديد من جوجل استوديو»: تبويب تقييمات العطور الإيجابية.
            { id: 'perfume_reviews', label: `${L('cat_reviews')} (${formulaReviews.length})` },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id as any)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/50'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* «3D» من استوديو جوجل: نفس البوابات في غرفة ثلاثية الأبعاد — الشبكة الأصلية زي ما هي. */}
      <div className="flex flex-wrap items-center gap-2">
        {([['grid', pickArEn(currentLang, 'شبكة', 'Grid')], ['both', pickArEn(currentLang, 'الاتنين', 'Both')], ['ar', pickArEn(currentLang, 'غرفة 3D', '3D room')]] as const).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => setPortalViewMode(mode)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${portalViewMode === mode ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {selectedCategory !== 'perfume_reviews' && portalViewMode !== 'grid' && (
        <Suspense fallback={<div className="py-10 text-center text-sm text-stone-500">{pickArEn(currentLang, 'بيتحمّل…', 'Loading…')}</div>}>
          <HomeARPortals currentLang={currentLang} portals={arPortals} />
        </Suspense>
      )}
      {/* ===================== ZONE 4: THE 12 DYNAMIC PORTAL WINDOWS ===================== */}
      {/* «جديد من جوجل استوديو»: تبويب التقييمات يخفي البوابات ويعرض بطاقات التقييمات بدلها. */}
      {selectedCategory !== 'perfume_reviews' && portalViewMode !== 'ar' && (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPortals.map((portal) => {
          const currentNewsIdx = portalIndexes[portal.id] || 0;
          const rawNews = portal.news[currentNewsIdx] || portal.news[0];
          const currentNews = localizePortalNews(portal.id, rawNews) || rawNews;
          const statsBadge = localizedStatsBadge(portal.id, portal.statsBadge);
          
          // Current changing icon index
          const iconIdx = currentNewsIdx % portal.icons.length;
          const ActiveIcon = portal.icons[iconIdx];
          const isAnimating = animatingPortals[portal.id];

          return (
            <div
              key={portal.id}
              data-portal-id={portal.id}
              onClick={() => handleCardClick(portal)}
              className={`group relative flex flex-col justify-between bg-white rounded-2xl border border-stone-200/90 shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1 overflow-hidden cursor-pointer ${portal.borderGlow}`}
            >
              
              {/* Top Card Header */}
              <div className="p-5 pb-3">
                <div className="flex items-start justify-between gap-3 mb-3">
                  
                  {/* Dynamic Changing Icon Badge with Smooth Animated Rotation */}
                  <div className="relative">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 shadow-sm border border-stone-200/80 ${portal.accentColor} ${
                        isAnimating ? 'scale-110 rotate-12 ring-4 ring-amber-400/30' : 'scale-100 rotate-0'
                      }`}
                    >
                      <ActiveIcon className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" />
                    </div>

                    {/* Mini live pulse indicator */}
                    <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white animate-pulse" />
                  </div>

                  {/* Top Stats Tag & Portal Number */}
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] font-bold text-stone-500 bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200">
                      {statsBadge}
                    </span>
                    <span className="text-[10px] text-amber-700 font-semibold flex items-center gap-1">
                      <Radio className="w-2.5 h-2.5 text-emerald-500" />
                      <span>{L('live_sync')}</span>
                    </span>
                  </div>
                </div>

                {/* Portal Title & Subtitle */}
                <div>
                  <h3 className="text-base sm:text-lg font-bold font-serif-luxury text-stone-900 group-hover:text-amber-800 transition-colors">
                    {localizedPortalTitle(portal.id, portal.titleAr, portal.titleEn)}
                  </h3>
                  <p className="text-[11px] text-stone-500 line-clamp-1 mt-0.5 font-light">
                    {localizedPortalSubtitle(portal.id, portal.subtitleAr)}
                  </p>
                </div>
              </div>

              {/* Dynamic News Window (نافذة المحتوى المتجدد كأنه خبر مستمر عن المنفذ) */}
              <div className="px-5 py-3">
                <div
                  className={`rounded-xl p-3.5 border transition-all duration-300 relative overflow-hidden bg-stone-50/90 border-stone-200/90 group-hover:border-amber-300/80 group-hover:bg-amber-50/40 ${
                    isAnimating ? 'ring-2 ring-amber-400/40 bg-amber-50/70' : ''
                  }`}
                >
                  
                  {/* Subtle Top Indicator: News Badge & Timing */}
                  <div className="flex items-center justify-between gap-2 mb-2 text-[10px]">
                    <span className="font-bold text-amber-800 flex items-center gap-1">
                      <Flame className="w-3 h-3 text-amber-600" />
                      <span>{currentNews.badge}</span>
                    </span>
                    <span className="text-stone-400 font-medium">{currentNews.timestamp}</span>
                  </div>

                  {/* News Title & Detailed Content */}
                  <div className="space-y-1.5 min-h-[72px]">
                    <h4 className="text-xs font-bold text-stone-900 leading-snug line-clamp-2">
                      {currentNews.title}
                    </h4>
                    <p className="text-[11px] text-stone-600 leading-relaxed line-clamp-2 font-normal">
                      {currentNews.description}
                    </p>
                  </div>

                  {/* News Metric Kicker & Navigation Controls */}
                  <div className="pt-2.5 mt-2 border-t border-stone-200/70 flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-md border border-emerald-300/50">
                      {currentNews.metric}
                    </span>

                    {/* Manual Prev / Next arrows to flick through news inside window */}
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={(e) => handlePortalStep(portal.id, 'prev', e)}
                        className="w-5 h-5 rounded-md bg-stone-200/70 hover:bg-stone-300 text-stone-700 flex items-center justify-center transition-colors cursor-pointer"
                        title={L('prev_update')}
                      >
                        {isRtl ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
                      </button>

                      {/* Dots indicator for current news */}
                      <span className="text-[9px] text-stone-400 font-mono px-1">
                        {currentNewsIdx + 1}/{portal.news.length}
                      </span>

                      <button
                        onClick={(e) => handlePortalStep(portal.id, 'next', e)}
                        className="w-5 h-5 rounded-md bg-stone-200/70 hover:bg-stone-300 text-stone-700 flex items-center justify-center transition-colors cursor-pointer"
                        title={L('next_update')}
                      >
                        {isRtl ? <ChevronLeft className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Action Footer */}
              <div className="p-5 pt-2 flex items-center justify-between border-t border-stone-100 bg-stone-50/50 mt-1">
                <span className="text-[11px] font-semibold text-stone-500 group-hover:text-amber-800 transition-colors flex items-center gap-1">
                  <span>{currentNews.actionHint}</span>
                </span>

                <div className="flex items-center gap-2 text-xs font-bold text-amber-700 group-hover:text-amber-900 transition-colors">
                  {/* «جديد من جوجل استوديو»: زر معاينة النافذة يفتح لوحة Quick View دون مغادرة الرئيسية. */}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setActiveWindowId(portal.id); }}
                    title={L('preview_window')}
                    className="flex items-center gap-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-600 hover:text-amber-800 px-2 py-1 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span className="hidden min-[1700px]:inline">{L('preview_window')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCardClick(portal)}
                    className="flex items-center gap-1.5 text-amber-700 group-hover:text-amber-900 group-hover:translate-x-[-3px] transition-transform cursor-pointer"
                  >
                    <span>{L('enter_portal')}</span>
                    {isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* «جديد من جوجل استوديو»: نافذة معاينة Quick View — كل لوحات باب واحد في لوحة حوار واحدة. */}
      <AnimatePresence>
        {activeWindowPortal && (
          <motion.div
            key="window-quick-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4"
            onClick={() => setActiveWindowId(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={L('preview_window')}
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="w-full max-w-2xl max-h-[86vh] overflow-y-auto rounded-2xl bg-white border border-stone-200 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-stone-100 bg-white/95 px-5 py-3.5 backdrop-blur">
                <div className="flex items-center gap-2.5 min-w-0">
                  {(() => {
                    const idx = portalIndexes[activeWindowPortal.id] || 0;
                    const Icon = activeWindowPortal.icons[idx % activeWindowPortal.icons.length];
                    return <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 ${activeWindowPortal.accentColor}`}><Icon className="h-4.5 w-4.5" /></span>;
                  })()}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-stone-900">{localizedPortalTitle(activeWindowPortal.id, activeWindowPortal.titleAr, activeWindowPortal.titleEn)}</p>
                    <p className="truncate text-[11px] text-stone-500">{L('all_dispatches')}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" onClick={() => stepActiveWindow('prev')} title={L('prev_window')} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 cursor-pointer">
                    {isRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                  </button>
                  <button type="button" onClick={() => stepActiveWindow('next')} title={L('next_window')} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 cursor-pointer">
                    {isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  <button type="button" onClick={() => setActiveWindowId(null)} title={L('close_window')} className="rounded-lg p-2 text-stone-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="space-y-2.5 p-5">
                {activeWindowPortal.news.map((rawItem, i) => {
                  const item = localizePortalNews(activeWindowPortal.id, rawItem) || rawItem;
                  const active = (portalIndexes[activeWindowPortal.id] || 0) === i;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3.5 transition-colors ${active ? 'border-amber-300 bg-amber-50/60' : 'border-stone-200 bg-stone-50/70'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold text-amber-700">{item.badge}</span>
                        <span className="text-[10px] text-stone-400">{item.timestamp}</span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-stone-900">{item.title}</p>
                      <p className="mt-0.5 text-xs text-stone-600">{item.description}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-stone-500 flex items-center gap-1">
                          <Radio className="h-3 w-3 text-emerald-500" />
                          {item.metric}
                        </span>
                        <span className="text-[11px] font-semibold text-amber-800">{item.actionHint}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-stone-100 bg-stone-50/60 px-5 py-3.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => { const p = activeWindowPortal; setActiveWindowId(null); handleCardClick(p); }}
                  className="flex items-center gap-2 rounded-xl bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800 transition-colors cursor-pointer"
                >
                  <span>{L('open_full_portal')}</span>
                  {isRtl ? <ArrowLeft className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* «جديد من جوجل استوديو»: تبويب تقييمات العطور — بطاقات التقييمات الإيجابية بتأثير نبض ناعم. */}
      {selectedCategory === 'perfume_reviews' && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold font-serif-luxury text-stone-900 sm:text-2xl">
                <Star className="h-5 w-5 text-amber-600 fill-amber-500" />
                <span>{L('reviews_title')}</span>
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">{L('reviews_sub')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                {L('reviews_avg_lbl')}: {avgReviewRating.toFixed(1)}★
              </span>
              <div className="flex items-center gap-1 rounded-xl border border-stone-200/80 bg-stone-100 p-1">
                <button
                  type="button"
                  onClick={() => setReviewStarFilter('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    reviewStarFilter === 'all' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {L('reviews_all_pos')}
                </button>
                <button
                  type="button"
                  onClick={() => setReviewStarFilter('5')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    reviewStarFilter === '5' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {L('reviews_only_5')}
                </button>
              </div>
              {/* «تكملة من جوجل استوديو»: زر فتح نموذج إضافة تقييم إيجابي. */}
              <button
                type="button"
                onClick={() => setShowReviewComposer((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold whitespace-nowrap text-amber-100 transition-colors hover:bg-amber-900 cursor-pointer"
              >
                <MessageSquarePlus className="h-4 w-4 text-amber-400" />
                <span>{L('reviews_add_btn')}</span>
              </button>
            </div>
          </div>

          {/* «تكملة من جوجل استوديو»: فلترة العائلات العطرية للتقييمات. */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: pickArEn(currentLang, 'جميع العائلات', 'All Families') },
                { id: 'oriental', label: pickArEn(currentLang, 'شرقي وعود', 'Oriental & Oud') },
                { id: 'floral', label: pickArEn(currentLang, 'زهري', 'Floral') },
                { id: 'woody', label: pickArEn(currentLang, 'خشبي', 'Woody') },
                { id: 'citrus', label: pickArEn(currentLang, 'حمضي وأروماتيك', 'Citrus & Aromatic') },
                { id: 'gourmand', label: pickArEn(currentLang, 'جورماند', 'Gourmand') },
              ] as Array<{ id: FormulaFamilyFilter; label: string }>
            ).map((fam) => (
              <button
                key={fam.id}
                type="button"
                onClick={() => setReviewFamilyFilter(fam.id)}
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  reviewFamilyFilter === fam.id
                    ? 'border-amber-800 bg-amber-800 text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-amber-400'
                }`}
              >
                {fam.label}
              </button>
            ))}
          </div>

          {/* «تكملة من جوجل استوديو»: نموذج نشر تقييم إيجابي (4★–5★) لتركيبة مختبرة. */}
          {showReviewComposer && (
            <form
              onSubmit={handleSubmitFormulaReview}
              className="space-y-4 rounded-2xl border border-amber-500/35 bg-[#fffdf8] p-5 shadow-sm sm:p-6"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-stone-700">{L('reviews_select_formula')}</span>
                  <select
                    value={draftFormulaId}
                    onChange={(e) => setDraftFormulaId(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-amber-600 cursor-pointer"
                  >
                    {availableFormulaOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {pickArEn(currentLang, opt.titleAr, opt.titleEn)} ({opt.concentrationLabel})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-stone-700">{L('reviews_your_name')}</span>
                  <input
                    type="text"
                    value={draftReviewerName}
                    onChange={(e) => setDraftReviewerName(e.target.value)}
                    placeholder={pickArEn(currentLang, 'مثال: م. سارة الحسن', 'e.g. Eng. Sara')}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-amber-600"
                  />
                </label>

                <div className="space-y-1">
                  <span className="block text-xs font-bold text-stone-700">{L('reviews_avg_lbl')}</span>
                  <div className="flex items-center gap-2">
                    {([5, 4] as const).map((stars) => (
                      <button
                        key={stars}
                        type="button"
                        onClick={() => setDraftRating(stars)}
                        className={`flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                          draftRating === stars
                            ? 'border-amber-600 bg-amber-50 text-amber-900'
                            : 'border-stone-200 bg-white text-stone-600'
                        }`}
                      >
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        <span className="font-mono-numbers tabular-nums">{stars}.0</span>
                      </button>
                    ))}
                    <label className="ms-auto flex items-center gap-1.5 text-xs text-stone-700">
                      <LocalizedNumberInput
                        lang={currentLang}
                        integer
                        min={2}
                        max={36}
                        value={draftLongevity}
                        onValue={(n) => setDraftLongevity(Math.max(2, Math.min(36, Math.trunc(n) || 8)))}
                        className="w-16 rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-xs font-mono-numbers tabular-nums text-stone-900"
                      />
                      <span>{L('reviews_longevity_unit')}</span>
                    </label>
                  </div>
                </div>
              </div>

              <input
                type="text"
                value={draftHeadline}
                onChange={(e) => setDraftHeadline(e.target.value)}
                placeholder={L('reviews_headline_ph')}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-amber-600"
              />

              <textarea
                rows={3}
                required
                value={draftComment}
                onChange={(e) => setDraftComment(e.target.value)}
                placeholder={L('reviews_comment_ph')}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-amber-600"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReviewComposer(false)}
                  className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 cursor-pointer"
                >
                  {L('reviews_cancel_btn')}
                </button>
                <button
                  type="submit"
                  disabled={!availableFormulaOptions.length}
                  className="rounded-xl bg-amber-800 px-5 py-2 text-xs font-bold text-white hover:bg-amber-900 disabled:opacity-50 cursor-pointer"
                >
                  {L('reviews_submit_btn')}
                </button>
              </div>
            </form>
          )}
          {!visibleReviews.length ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/60 p-10 text-center text-sm text-stone-500">
              {pickArEn(currentLang, 'لا تقييمات بعد — ستظهر هنا أول تجربة تُنشر.', 'No reviews yet — the first published experience will appear here.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence initial={false}>
                {visibleReviews.map((r) => (
                  <motion.article
                    key={r.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="soft-pulse-hover group relative flex flex-col justify-between rounded-2xl border border-amber-900/15 bg-gradient-to-b from-[#fffdf8] via-white to-[#f8f3ea] p-4 shadow-sm transition-shadow hover:shadow-lg hover:border-amber-600/40"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-black text-stone-900">{pickArEn(currentLang, r.formulaTitleAr, r.formulaTitleEn)}</p>
                          <p className="truncate text-[11px] text-stone-500">{r.olfactoryFamily} · {r.concentrationLabel} · {r.batchCode}</p>
                        </div>
                        <span className="flex shrink-0 items-center gap-0.5">
                          {Array.from({ length: r.rating }).map((_, i) => (
                            <Star key={i} className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                          ))}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-stone-800">{pickArEn(currentLang, r.headlineAr, r.headlineEn)}</p>
                      <p className="line-clamp-3 text-xs text-stone-600">{pickArEn(currentLang, r.commentAr, r.commentEn)}</p>
                    </div>
                    {/* «تكملة من جوجل استوديو»: تصويت مفيد (مرة واحدة) + فتح التركيبة في قسمها. */}
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-amber-900/10 pt-2.5">
                      <span className="flex min-w-0 items-center gap-2 text-[11px] text-stone-500">
                        <span className="truncate font-semibold">{pickArEn(currentLang, r.reviewerNameAr, r.reviewerNameEn)}</span>
                        <span className="shrink-0 font-mono-numbers font-bold text-amber-800">{r.longevityHours || '—'} {L('reviews_longevity_unit')}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleVoteFormulaHelpful(r.id)}
                          disabled={votedReviewIds.includes(r.id)}
                          className={`inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                            votedReviewIds.includes(r.id) ? 'text-emerald-700' : 'text-stone-600 hover:bg-amber-100 hover:text-amber-800'
                          }`}
                        >
                          <ThumbsUp className={`h-3 w-3 ${votedReviewIds.includes(r.id) ? 'fill-emerald-600 text-emerald-600' : ''}`} />
                          {L('reviews_helpful_btn')} {r.helpfulCount || 0}
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(r.sourceTab === 'formulas' ? 'library' : r.sourceTab)}
                          title={L('reviews_open_formula')}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-amber-800 hover:text-amber-950 cursor-pointer"
                        >
                          <span>{L('reviews_open_formula')}</span>
                          {isRtl ? <ArrowLeft className="h-3 w-3" /> : <ArrowRight className="h-3 w-3" />}
                        </button>
                      </span>
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      )}

      {/* «جديد من جوجل استوديو»: بانر قسم التجميل والعناية — جسر مباشر من الرئيسية لاستوديو التجميل. */}
      {selectedCategory !== 'perfume_reviews' && (
        <section className="overflow-hidden rounded-3xl border border-rose-300/60 bg-gradient-to-br from-[#fffaf3] via-[#fdf5ec] to-[#f9ece0] shadow-lg">
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
            <div className="relative h-44 md:h-full md:min-h-[190px]">
              <img
                src={cosmeticCreamImg}
                alt={L('open_cosmetics_btn')}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover md:rounded-s-3xl"
              />
            </div>
            <div className="space-y-3 p-6 md:py-8 md:pe-8 md:ps-0">
              <span className="inline-flex items-center gap-2 rounded-full bg-rose-100/80 px-3 py-1 text-[11px] font-bold text-rose-800 ring-1 ring-rose-300/60">
                <Sparkles className="h-3.5 w-3.5" />
                {L('cosmetics_banner_eyebrow')}
              </span>
              <h3 className="text-lg font-bold font-serif-luxury text-stone-900 sm:text-xl">
                {L('cosmetics_banner_title')}
              </h3>
              <p className="max-w-3xl text-xs text-stone-600">
                {L('cosmetics_banner_desc')}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('cosmetics')}
                className="flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-bold text-white shadow-md transition-colors hover:bg-rose-800 cursor-pointer"
              >
                <span>{L('cosmetics_banner_cta')}</span>
                {isRtl ? <ArrowLeft className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ===================== ZONE 5: BOTTOM LUXURY PERFUMERY TIPS STRIP ===================== */}
      <section className="bg-gradient-to-r from-stone-900 via-stone-900 to-amber-950 text-white rounded-3xl p-6 sm:p-8 border border-amber-800/30 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-right">
          <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{L('golden_std')}</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold font-serif-luxury text-stone-100">
            {L('zone5_quote')}
          </h3>
          <p className="text-xs text-stone-300 max-w-2xl font-light">
            {L('zone5_p')}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => onNavigate('concentration')}
            className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            {L('start_new')}
          </button>
          <button
            onClick={onOpenSpecModal}
            className="px-4 py-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 font-semibold text-xs transition-all cursor-pointer"
          >
            {L('print_spec')}
          </button>
        </div>
      </section>

    </div>
    </MotionConfig>
  );
};
