import { makeStoreT } from '../لغات/storeL10n';
import React from 'react';
import {
  Home,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ArrowLeft,
  FlaskConical,
  Layers,
  Scale,
  Sparkles,
  PenLine,
  DollarSign,
  Globe,
  Compass,
  BookOpen,
  Printer,
  Newspaper,
  BookMarked,
  Hourglass,
  Bot,
  Users,
  Atom,
  ShoppingBag,
  Wand2,
  Code2,
} from 'lucide-react';
import { wsText } from '../workspace/strings';
import { SupportedLanguage } from '../types/i18n';
import { t } from '../لغات/i18n';
import { LText, makeT, pickArEn } from '../لغات/localize';
import { isRTL } from '../لغات/localizedContent';
import { uiLabel } from '../لغات/uiTextL10n';
import { cosmeticsText } from '../لغات/cosmeticsL10n';
import { ISLAMIC_LIBRARY_TITLE } from '../library/islamic/entry';
import { designersText } from '../لغات/designersL10n';


const S = {
  aging_sim_full: { ar: 'محاكي التعتيق الزمني', en: 'Maceration Simulator', fr: 'Simulateur de maturation', es: 'Simulador de maceración', it: 'Simulatore di maturazione', de: 'Mazerationssimulator', ru: 'Симулятор настаивания', zh: '熟成模拟器', tr: 'Maserasyon simülatörü', fa: 'شبیه‌ساز تعریف' },
  ql_concentration: { ar: 'حاسبة التراكيز', en: 'Concentration', fr: 'Concentration', es: 'Concentración', it: 'Concentrazione', de: 'Konzentration', ru: 'Концентрация', zh: '浓度计算', tr: 'Konsantrasyon', fa: 'ماشین‌حساب غلظت' },
  ql_maceration: { ar: 'محاكي التعتيق', en: 'Aging Simulator', fr: 'Maturation', es: 'Maceración', it: 'Maturazione', de: 'Reifung', ru: 'Настаивание', zh: '熟成', tr: 'Maserasyon', fa: 'شبیه‌ساز تعریف' },
  ql_pyramid: { ar: 'الهرم العطري', en: 'Pyramid', fr: 'Pyramide', es: 'Pirámide', it: 'Piramide', de: 'Pyramide', ru: 'Пирамида', zh: '香调金字塔', tr: 'Piramit', fa: 'هرم عطری' },
  ql_alcohol: { ar: 'تخفيف الكحول', en: 'Alcohol', fr: 'Alcool', es: 'Alcohol', it: 'Alcol', de: 'Alkohol', ru: 'Спирт', zh: '酒精稀释', tr: 'Alkol', fa: 'رقیق‌سازی الکل' },
  ql_costing: { ar: 'التكاليف والأرباح', en: 'Costing', fr: 'Coûts', es: 'Costes', it: 'Costi', de: 'Kosten', ru: 'Себестоимость', zh: '成本与利润', tr: 'Maliyet', fa: 'هزینه و سود' },
  ql_news: { ar: 'أخبار العطور', en: 'News', fr: 'Actualités', es: 'Noticias', it: 'Notizie', de: 'News', ru: 'Новости', zh: '香水资讯', tr: 'Haberler', fa: 'اخبار عطر' },
  ql_world: { ar: 'العطور العالمية', en: 'World Iconic', fr: 'Parfums iconiques', es: 'Perfumes icónicos', it: 'Profumi iconici', de: 'Weltweite Ikonen', ru: 'Мировые ароматы', zh: '世界名香', tr: 'Dünya ikonları', fa: 'عطرهای مشهور جهان' },
  ql_raw: { ar: 'المواد الخام', en: 'Raw Materials', fr: 'Matières premières', es: 'Materias primas', it: 'Materie prime', de: 'Rohstoffe', ru: 'Сырьё', zh: '原料', tr: 'Hammaddeler', fa: 'مواد اولیه' },
  ql_ai: { ar: 'خبير العطور AI', en: 'AI Master', fr: 'Maître IA', es: 'Maestro IA', it: 'Maestro IA', de: 'KI-Meister', ru: 'ИИ-мастер', zh: 'AI 调香大师', tr: 'YZ Ustası', fa: 'استاد AI عطر' },
  ql_library: { ar: 'دفتر الوصفات', en: 'My Formulas', fr: 'Mes formules', es: 'Mis fórmulas', it: 'Le mie formule', de: 'Meine Formeln', ru: 'Мои формулы', zh: '我的配方', tr: 'Formüllerim', fa: 'دفتر فرمول‌ها' },
  ql_guide: { ar: 'دليل التعتيق', en: 'Aging Guide', fr: 'Guide de maturation', es: 'Guía de maceración', it: 'Guida alla maturazione', de: 'Reifungsleitfaden', ru: 'Руководство', zh: '熟成指南', tr: 'Maserasyon rehberi', fa: 'راهنمای تعریف' },
  home_tooltip: { ar: 'العودة إلى الصفحة الرئيسية للمنصة', en: 'Back to Home', fr: 'Retour à l’accueil', es: 'Volver al inicio', it: 'Torna alla home', de: 'Zurück zur Startseite', ru: 'На главную', zh: '返回首页', tr: 'Ana sayfaya dön', fa: 'بازگشت به صفحه اصلی' },
  home_btn: { ar: 'العودة للرئيسية', en: 'Home', fr: 'Accueil', es: 'Inicio', it: 'Home', de: 'Start', ru: 'Главная', zh: '首页', tr: 'Ana Sayfa', fa: 'خانه' },
  back_tooltip: { ar: 'رجوع للقسم السابق', en: 'Back to previous section', fr: 'Retour à la section précédente', es: 'Volver a la sección anterior', it: 'Torna alla sezione precedente', de: 'Zurück zum vorherigen Bereich', ru: 'К предыдущему разделу', zh: '返回上一板块', tr: 'Önceki bölüme dön', fa: 'بازگشت به بخش قبلی' },
  back_btn: { ar: 'رجوع', en: 'Back', fr: 'Retour', es: 'Atrás', it: 'Indietro', de: 'Zurück', ru: 'Назад', zh: '返回', tr: 'Geri', fa: 'بازگشت' },
  home_trail: { ar: 'الرئيسية', en: 'Home', fr: 'Accueil', es: 'Inicio', it: 'Home', de: 'Start', ru: 'Главная', zh: '首页', tr: 'Ana Sayfa', fa: 'خانه' },
  print_tooltip: { ar: 'طباعة بطاقة مواصفات تصنيع العطر', en: 'Print Manufacturing Spec Sheet', fr: 'Imprimer la fiche de fabrication', es: 'Imprimir hoja de especificaciones', it: 'Stampa la scheda di produzione', de: 'Produktionsblatt drucken', ru: 'Печать производственной карты', zh: '打印生产规格表', tr: 'Üretim föyünü yazdır', fa: 'چاپ برگه مشخصات تولید' },
  print_btn: { ar: 'طباعة بطاقة التصنيع', en: 'Print Spec Sheet', fr: 'Imprimer la fiche', es: 'Imprimir especificaciones', it: 'Stampa scheda', de: 'Föy drucken', ru: 'Печать карты', zh: '打印规格表', tr: 'Föyü yazdır', fa: 'چاپ کارت تولید' },
  jump_to: { ar: 'انتقال سريع:', en: 'Jump to:', fr: 'Accès rapide :', es: 'Ir a:', it: 'Vai a:', de: 'Schnellzugriff:', ru: 'Быстрый переход:', zh: '快速跳转：', tr: 'Hızlı geçiş:', fa: 'دسترسی سریع:' },
} satisfies Record<string, LText>;

interface NavigationBreadcrumbsProps {
  activeTab: string;
  onNavigate: (tab: string) => void;
  onGoBack: () => void;
  canGoBack: boolean;
  previousTabLabel?: string;
  currentLang?: SupportedLanguage;
  onOpenPrintModal?: () => void;
  compact?: boolean;
}

export const NavigationBreadcrumbs: React.FC<NavigationBreadcrumbsProps> = ({
  activeTab,
  onNavigate,
  onGoBack,
  canGoBack,
  previousTabLabel,
  currentLang = 'ar',
  onOpenPrintModal,
  compact = false,
}) => {
  const isRtl = isRTL(currentLang);
  const L = makeT(currentLang, S);
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const Separator = isRtl ? ChevronLeft : ChevronRight;

  const tabConfigs: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
    home: { label: t('nav_home', currentLang), icon: Home },
    studio: { label: pickArEn(currentLang, 'استوديو المشاريع', 'Project Studio'), icon: FlaskConical },
    concentration: { label: t('nav_calc', currentLang), icon: FlaskConical },
    formula_intelligence: { label: pickArEn(currentLang, 'ذكاء التركيبات', 'Formula Intelligence'), icon: FlaskConical },
    academy: { label: pickArEn(currentLang, 'مدرسة شام للعطور', 'Sham Perfume School'), icon: BookOpen },
    designer: { label: pickArEn(currentLang, 'مستشار التصميم العطري', 'Bespoke Scent Advisor'), icon: Sparkles },
    studio_3d: { label: pickArEn(currentLang, 'الاستوديو ثلاثي الأبعاد', '3D Spatial Studio'), icon: Atom },
    perfumer_analytics: { label: pickArEn(currentLang, 'تحليلات العطار', 'Perfumer Analytics'), icon: Scale },
    perfume_atlas: { label: pickArEn(currentLang, 'أطلس الخامات العطرية', 'Botanical Atlas'), icon: Globe },
    perfumer_game: { label: pickArEn(currentLang, 'تحدي الأتيليه', 'Atelier Challenge'), icon: Sparkles },
    studio_voice: { label: pickArEn(currentLang, 'مختبر الصوت', 'Voice Lab'), icon: Bot },
    molecule_studio: { label: uiLabel('molecule_studio', currentLang), icon: Atom },
    perfume_news: { label: t('nav_news', currentLang), icon: Newspaper },
    world_perfumes: { label: t('nav_world_perfumes', currentLang), icon: Compass },
    islamic_library: { label: pickArEn(currentLang, ISLAMIC_LIBRARY_TITLE.ar, ISLAMIC_LIBRARY_TITLE.en), icon: BookOpen },
    raw_materials: { label: t('nav_raw_materials', currentLang), icon: Scale },
    pyramid: { label: t('nav_pyramid', currentLang), icon: Layers },
    alcohol: { label: t('nav_alcohol', currentLang), icon: Hourglass },
    costing: { label: t('nav_costing', currentLang), icon: DollarSign },
    master_ai: { label: t('nav_ai_master', currentLang), icon: Bot },
    workspace: { label: wsText(currentLang, 'title'), icon: Wand2 },
    developer_level: { label: pickArEn(currentLang, 'مستوى المطور الذكي', 'Next-level developer hub'), icon: Code2 },
    maceration_simulator: { label: L('aging_sim_full'), icon: Hourglass },
    library: { label: t('nav_library', currentLang), icon: BookMarked },
    guide: { label: t('nav_guide', currentLang), icon: BookOpen },
    perfumes: { label: cosmeticsText(currentLang, 'navPerfumes'), icon: Sparkles },
    more: { label: pickArEn(currentLang, 'المزيد', 'More'), icon: Layers },
    sources: { label: pickArEn(currentLang, 'المصادر وحدود الأدوات', 'Sources and limits'), icon: BookOpen },
    cosmetics: { label: cosmeticsText(currentLang, 'sectionCosmetics'), icon: Sparkles },
    perfume_designers: { label: designersText(currentLang, 'navPerfume'), icon: PenLine },
    cosmetic_designers: { label: designersText(currentLang, 'navCosmetic'), icon: PenLine },
    store: { label: makeStoreT(currentLang)('sf_store_name'), icon: ShoppingBag },
    productDetail: { label: makeStoreT(currentLang)('sf_store_name'), icon: ShoppingBag },
  };

  // Deep routes («community/messenger/<id>», «store/<slug>»…) show their section's name, never the raw route.
  tabConfigs.community = { label: pickArEn(currentLang, 'مجتمع شام', 'Sham Community'), icon: Users };
  // «جديد من جوجل استوديو»: مسار التجميل متعدد الطبقات (cosmetics/hub/studio) يعرض اسم القسم نفسه.
  tabConfigs.cosmetics = { label: cosmeticsText(currentLang, 'sectionCosmetics'), icon: Sparkles };
  const configFor = (tab: string) => tabConfigs[tab] || tabConfigs[tab.split('/')[0]];
  const prettify = (tab: string) => tab.split('/')[0].replace(/_/g, ' ');
  const currentConfig = configFor(activeTab) || { label: prettify(activeTab), icon: Sparkles };
  const TabIcon = currentConfig.icon;

  const quickLinks = [
    { id: 'concentration', label: L('ql_concentration'), icon: FlaskConical },
    { id: 'formula_intelligence', label: pickArEn(currentLang, 'ذكاء التركيبات', 'Formula Intelligence'), icon: FlaskConical },
    { id: 'studio', label: pickArEn(currentLang, 'استوديو المشاريع', 'Project Studio'), icon: FlaskConical },
    { id: 'molecule_studio', label: uiLabel('molecule_studio', currentLang), icon: Atom },
    { id: 'perfume_designers', label: designersText(currentLang, 'hubButton'), icon: PenLine },
    { id: 'maceration_simulator', label: L('ql_maceration'), icon: Hourglass },
    { id: 'pyramid', label: L('ql_pyramid'), icon: Layers },
    { id: 'alcohol', label: L('ql_alcohol'), icon: Hourglass },
    { id: 'costing', label: L('ql_costing'), icon: DollarSign },
    { id: 'perfume_news', label: L('ql_news'), icon: Newspaper },
    { id: 'world_perfumes', label: L('ql_world'), icon: Compass },
    { id: 'raw_materials', label: L('ql_raw'), icon: Scale },
    { id: 'master_ai', label: L('ql_ai'), icon: Bot },
    { id: 'workspace', label: wsText(currentLang, 'title'), icon: Wand2 },
    { id: 'developer_level', label: pickArEn(currentLang, 'مستوى المطور', 'Dev Hub'), icon: Code2 },
    { id: 'library', label: L('ql_library'), icon: BookMarked },
    { id: 'guide', label: L('ql_guide'), icon: BookOpen },
  ];

  if (activeTab === 'home') return null;

  // One quiet line where the page has its own heading; the long shortcut row stays on the tool pages.
  if (['perfume_news', 'perfumes', 'more', 'sources'].includes(activeTab)) return (
    <nav className="mb-3 flex min-w-0 flex-wrap items-center gap-x-2 rounded-xl border border-[#2a211b] bg-[#120e0b] px-3 py-1.5 text-xs text-[#cfc2b2]" aria-label={L('jump_to')}>
      <button type="button" onClick={() => onNavigate('home')} className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-[#f4ece2] hover:text-amber-400 cursor-pointer" title={L('home_tooltip')}>
        <Home className="h-3.5 w-3.5 shrink-0 text-[#ff5a1f]" aria-hidden="true" />{L('home_trail')}
      </button>
      <Separator className="h-3.5 w-3.5 shrink-0 text-[#6b6158]" aria-hidden="true" />
      <span aria-current="page" className="font-bold text-amber-300">{activeTab === 'perfume_news' ? L('ql_news') : currentConfig.label}</span>
      {canGoBack && <button type="button" onClick={onGoBack} className="ms-auto inline-flex min-h-9 items-center gap-1.5 font-semibold text-[#e7ddd1] hover:text-amber-400 cursor-pointer" title={L('back_tooltip')}>
        <BackIcon className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />{L('back_btn')}
      </button>}
    </nav>
  );

  return (
    <div className="sham-stage-card mb-6 rounded-2xl border border-[#2a211b] bg-[#120e0b] p-3 sm:p-4 text-[#f4ece2] shadow-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Home Button — 7lol warm bone pill */}
          <button
            onClick={() => onNavigate('home')}
            className="sham-bone-pill px-3.5 py-2 rounded-full text-xs font-extrabold flex items-center gap-2 shadow-xs transition-all cursor-pointer group"
            title={L('home_tooltip')}
          >
            <Home className="w-3.5 h-3.5 text-[#ff5a1f] group-hover:text-[#0b0907] group-hover:scale-110 transition-transform" />
            <span>{L('home_btn')}</span>
          </button>

          {/* Back Button */}
          {canGoBack && (
            <button
              onClick={onGoBack}
              className="px-3 py-2 bg-[#1a1410] hover:bg-[#241b15] text-[#f4ece2] rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-[#3a2e25]"
              title={L('back_tooltip')}
            >
              <BackIcon className="w-3.5 h-3.5 text-[#f59e0b]" />
              <span>{L('back_btn')}</span>
              {previousTabLabel && (
                <span className="hidden md:inline text-[#a39787] text-[11px]">
                  ({configFor(previousTabLabel)?.label || prettify(previousTabLabel)})
                </span>
              )}
            </button>
          )}

          {/* Breadcrumb Trail */}
          <div className="flex items-center gap-1.5 text-xs text-[#a39787] font-medium mr-2">
            <button
              onClick={() => onNavigate('home')}
              className="hover:text-[#f59e0b] cursor-pointer flex items-center gap-1 transition-colors"
            >
              <span>{L('home_trail')}</span>
            </button>
            <Separator className="w-3.5 h-3.5 text-[#6b6158]" />
            <div className="flex items-center gap-1.5 font-bold text-[#f4ece2] bg-[#1a1410] px-2.5 py-1 rounded-lg border border-[#ff5a1f]/40">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff5a1f] shadow-[0_0_8px_#ff5a1f]" aria-hidden="true" />
              <TabIcon className="w-3.5 h-3.5 text-[#f59e0b]" />
              <span className="max-w-[55vw] truncate">{currentConfig.label}</span>
            </div>
          </div>
        </div>

        {/* Spec Sheet Print Shortcut */}
        {!compact && onOpenPrintModal && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onOpenPrintModal}
              className="px-3 py-1.5 bg-[#1a1410] hover:bg-[#241b15] text-[#f4ece2] rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors border border-[#3a2e25] cursor-pointer"
              title={L('print_tooltip')}
            >
              <Printer className="w-3.5 h-3.5 text-[#f59e0b]" />
              <span>{L('print_btn')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Jump To Bar */}
      {!compact && <div className="mt-3 pt-2.5 border-t border-[#2a211b] flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
        <span className="text-xs font-bold text-[#a39787] shrink-0 ms-1">
          {L('jump_to')}
        </span>
        {quickLinks.map((link) => {
          const Icon = link.icon;
          const isActive = activeTab === link.id;
          return (
            <button
              key={link.id}
              onClick={() => onNavigate(link.id)}
              className={`whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center gap-1 cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-[#ff5a1f]/20 text-[#f4ece2] font-bold border border-[#ff5a1f]/60'
                  : 'bg-[#1a1410] text-[#a39787] hover:bg-[#241b15] hover:text-[#f4ece2] border border-[#2a211b]'
              }`}
            >
              <Icon className={`w-3 h-3 ${isActive ? 'text-[#ff5a1f]' : 'text-[#f59e0b]/80'}`} />
              <span>{link.label}</span>
            </button>
          );
        })}
      </div>}
    </div>
  );
};
