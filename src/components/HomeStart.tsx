import React from 'react';
import { ArrowLeft, ArrowRight, ShieldAlert } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import type { FormulationState } from '../types/perfume';
import { loc, pickArEn, type LText } from '../لغات/localize';
import { isRTL } from '../لغات/localizedContent';
import { COSMETIC_PATH_LINKS, HOME_TOOL_GROUPS, MORE_TOOLS, PERFUME_PATH_LINKS, PERFUME_PATH_STEPS, type ToolLine } from '../data/homeTools';
import { BeginnerPath } from './BeginnerPath';
import { ToolRows } from './ToolRows';
import { WaterDropGuide } from './WaterDropGuide';
import perfumeImg from '../assets/images/path_perfume.webp';
import cosmeticsImg from '../assets/images/path_cosmetics.webp';

/**
 * The home page a new visitor lands on: what the site does, two paths, a three-step start, then every tool in one
 * line. No counters, no «live» badges and no claims. The older showcase (stage, portals, reviews) lives in «المزيد».
 */
const S = {
  title: { ar: 'احسب تركيبة عطرك أو كريمك قبل ما تمزجها', en: 'Work out your perfume or cream formula before you mix it', fr: 'Calculez votre parfum ou votre crème avant de les mélanger', es: 'Calcula tu perfume o tu crema antes de mezclarlos', it: 'Calcola il tuo profumo o la tua crema prima di miscelarli', de: 'Berechne dein Parfüm oder deine Creme vor dem Mischen', ru: 'Рассчитайте духи или крем до смешивания', zh: '调配香水或面霜之前，先算好配方', tr: 'Parfümünü veya kremini karıştırmadan önce hesapla', fa: 'پیش از ترکیب، فرمول عطر یا کرم خود را حساب کنید' },
  lead: { ar: 'شام أدوات عربية مجانية للمبتدئ والمحترف: اكتب الكمية، واعرف مقدار كل مكوّن وتكلفته والتنبيهات التي تراجعها.', en: 'Sham is a set of free tools for beginners and professionals: enter a batch size and see each ingredient’s amount, its cost and what to double-check.', fr: 'Sham réunit des outils gratuits pour débutants et professionnels : quantité de chaque ingrédient, coût et points à vérifier.', es: 'Sham reúne herramientas gratuitas para principiantes y profesionales: cantidad de cada ingrediente, coste y puntos por revisar.', it: 'Sham offre strumenti gratuiti per principianti e professionisti: quantità di ogni ingrediente, costo e punti da verificare.', de: 'Sham bietet kostenlose Werkzeuge für Einsteiger und Profis: Menge jeder Zutat, Kosten und Punkte zum Nachprüfen.', ru: 'Sham — бесплатные инструменты для новичков и профессионалов: количество каждого компонента, стоимость и что проверить.', zh: 'Sham 为新手和专业人士提供免费工具：每种原料的用量、成本以及需要核对的事项。', tr: 'Sham, yeni başlayanlar ve profesyoneller için ücretsiz araçlar sunar: her bileşenin miktarı, maliyeti ve kontrol edilecek noktalar.', fa: 'شام مجموعه‌ای از ابزارهای رایگان برای مبتدی و حرفه‌ای است: مقدار هر ماده، هزینه و نکته‌هایی که باید بررسی کنید.' },
  perfumeBtn: { ar: 'صمّم عطرك', en: 'Design your perfume', fr: 'Créer votre parfum', es: 'Diseña tu perfume', it: 'Crea il tuo profumo', de: 'Parfüm entwerfen', ru: 'Создать духи', zh: '设计香水', tr: 'Parfümünü tasarla', fa: 'عطرت را طراحی کن' },
  cosmeticBtn: { ar: 'طوّر مستحضر تجميل', en: 'Develop a cosmetic', fr: 'Développer un cosmétique', es: 'Desarrolla un cosmético', it: 'Sviluppa un cosmetico', de: 'Kosmetik entwickeln', ru: 'Разработать косметику', zh: '开发护肤品', tr: 'Kozmetik geliştir', fa: 'محصول آرایشی بساز' },
} satisfies Record<string, LText>;

const primary = 'inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-[#ff5a1f] px-7 py-3.5 text-base font-bold text-[#0b0907] transition hover:bg-[#ff7442] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0907] focus-visible:ring-amber-300';
const secondary = 'inline-flex min-h-13 items-center justify-center gap-2 rounded-2xl border-2 border-[#f4ece2]/70 px-7 py-3 text-base font-bold text-[#f4ece2] transition hover:border-amber-300 hover:text-amber-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300';
const h2 = 'text-2xl font-extrabold leading-snug text-[#f4ece2] sm:text-3xl';

/** Same-page jumps cannot use a hash link: the hash is the site's router. */
function jumpTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  el.focus({ preventScroll: true });
}

interface HomeStartProps {
  currentLang: SupportedLanguage;
  formulation: FormulationState;
  onOpenCalculator: (formulation: FormulationState) => void;
  onNavigate: (tab: string) => void;
}

/** The safety notice printed under every formulation path on the home and perfume pages. */
export const LimitsNotice: React.FC<{ currentLang: SupportedLanguage; onNavigate: (tab: string) => void }> = ({ currentLang, onNavigate }) => (
  <div className="flex gap-4 rounded-2xl border border-amber-300/40 bg-amber-300/[0.07] p-5 sm:p-6">
    <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" aria-hidden="true" />
    <div className="max-w-3xl">
      <p className="text-[15px] font-bold text-amber-100">{pickArEn(currentLang, 'النتائج للاسترشاد فقط', 'Results are guidance only')}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-[#e2d6c6]">
        {pickArEn(currentLang,
          'قبل التصنيع أو الاستخدام راجع بيانات المورّد وصحيفة بيانات السلامة (SDS) وحدود الاستخدام لكل خامة. الأمثلة هنا تعليمية: ليست تركيبات أصلية ولا شهادة مطابقة.',
          'Before making or using anything, check the supplier’s data, the safety data sheet (SDS) and the usage limit of every material. Examples here are for learning: they are not original formulas or a compliance certificate.')}
      </p>
      <button type="button" onClick={() => onNavigate('sources')} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-amber-200 underline underline-offset-4 hover:text-amber-100 cursor-pointer">
        {pickArEn(currentLang, 'من أين تأتي المعلومات؟ وما حدود الأدوات؟', 'Where does the information come from, and what are the limits?')}
      </button>
    </div>
  </div>
);

export const HomeStart: React.FC<HomeStartProps> = ({ currentLang, formulation, onOpenCalculator, onNavigate }) => {
  const t = (ar: string, en: string) => pickArEn(currentLang, ar, en);
  const Arrow = isRTL(currentLang) ? ArrowLeft : ArrowRight;
  const sections = [
    { id: 'home-voice', label: t('اسمع الشرح بصوت النقطة', 'Listen: the droplet explains') },
    { id: 'home-start', label: t('ابدأ من هنا', 'Start here') },
    { id: 'home-tools', label: t('كل الأدوات', 'All tools') },
    { id: 'home-limits', label: t('قبل التصنيع', 'Before you make it') },
    { id: 'home-more', label: t('المزيد', 'More') },
  ];

  const path = (id: string, title: string, text: string, img: string, alt: string, button: string, links: ToolLine[], main: boolean) => (
    <section aria-labelledby={`path-${id}`} data-testid={`home-path-${id}`} className="flex flex-col overflow-hidden rounded-3xl border border-[#3a2e25] bg-[#15100c]">
      <img src={img} alt={alt} width={800} height={400} decoding="async" fetchPriority={main ? 'high' : undefined} className="aspect-[5/2] w-full object-cover sm:aspect-[2/1]" />
      <div className="flex flex-1 flex-col p-5 sm:p-7">
        <h2 id={`path-${id}`} className="text-2xl font-extrabold text-[#f4ece2]">{title}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-[#d6c9b8]">{text}</p>
        <div className="my-4 flex-1"><ToolRows tools={links} currentLang={currentLang} onNavigate={onNavigate} /></div>
        <button type="button" onClick={() => onNavigate(id)} className={`${secondary} self-start`}>
          {button}<Arrow className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );

  return (
    <div data-testid="home-start" className="space-y-14 sm:space-y-20">
      <section aria-labelledby="home-title" className="mb-8 pt-4 sm:pt-6">
        <h1 id="home-title" className="max-w-4xl text-balance text-[2rem] font-extrabold leading-[1.35] text-[#f4ece2] sm:text-5xl sm:leading-[1.3]">{loc(currentLang, S.title)}</h1>
        <p className="mt-5 max-w-2xl text-base leading-loose text-[#d6c9b8] sm:text-lg">{loc(currentLang, S.lead)}</p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <button type="button" data-testid="home-cta-perfume" onClick={() => onNavigate('perfumes')} className={primary}>{loc(currentLang, S.perfumeBtn)}</button>
          <button type="button" data-testid="home-cta-cosmetics" onClick={() => onNavigate('cosmetics')} className={secondary}>{loc(currentLang, S.cosmeticBtn)}</button>
        </div>
        <nav aria-label={t('أقسام الصفحة', 'Page sections')} className="mt-8 flex flex-wrap gap-x-6 gap-y-1 border-t border-[#2a211b] pt-3">
          {sections.map((s) => (
            <button key={s.id} type="button" onClick={() => jumpTo(s.id)} className="min-h-11 text-sm font-semibold text-[#cbbba8] underline-offset-8 hover:text-amber-200 hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
              {s.label}
            </button>
          ))}
        </nav>
      </section>

      <WaterDropGuide currentLang={currentLang} />

      <div className="grid gap-5 lg:grid-cols-2">
        {path('perfumes', t('مسار العطور', 'Perfume path'), t('من اختيار الروائح حتى حساب الكميات والتكلفة.', 'From choosing notes to working out amounts and cost.'),
          perfumeImg, t('زجاجة عطر على طاولة معمل', 'A perfume bottle on a lab table'), t('كل أدوات العطور', 'All perfume tools'), PERFUME_PATH_LINKS, true)}
        {path('cosmetics', t('مسار مستحضرات التجميل', 'Cosmetics path'), t('كريمات وسيرومات وزيوت: تركيبة تدريبية ثم مراجعة قبل التجربة.', 'Creams, serums and oils: a practice formula, then a review before you try it.'),
          cosmeticsImg, t('عبوة سيروم وأدوات تحضير', 'A serum bottle and preparation tools'), t('افتح معمل التجميل', 'Open the cosmetics workbench'), COSMETIC_PATH_LINKS, false)}
      </div>

      <section id="home-start" tabIndex={-1} aria-labelledby="home-start-title" className="scroll-mt-40 outline-none">
        <h2 id="home-start-title" className={h2}>{t('أول مرة؟ ابدأ بثلاث خطوات', 'First time? Start with three steps')}</h2>
        <p className="mb-6 mt-2 max-w-2xl text-[15px] leading-relaxed text-[#cbbba8]">
          {t('غيّر الأرقام وشوف النتيجة فورًا. الحساب يتم على جهازك.', 'Change the numbers and see the result at once. The calculation runs on your device.')}
        </p>
        <BeginnerPath currentLang={currentLang} formulation={formulation} onOpenCalculator={onOpenCalculator} onNavigate={onNavigate} />
      </section>

      <section id="home-tools" tabIndex={-1} aria-labelledby="home-tools-title" className="scroll-mt-40 outline-none">
        <h2 id="home-tools-title" className={h2}>{t('كل الأدوات، وكل أداة لمن', 'All tools, and who each one is for')}</h2>
        <div className="mt-6 gap-10 md:columns-2">
          {HOME_TOOL_GROUPS.map((group) => (
            <section key={group.id} data-group={group.id} aria-labelledby={`group-${group.id}`} className="mb-10 break-inside-avoid">
              <h3 id={`group-${group.id}`} className="border-b-2 border-[#ff5a1f] pb-2 text-lg font-extrabold text-amber-100">{t(group.title.ar, group.title.en)}</h3>
              <ToolRows tools={group.tools} currentLang={currentLang} onNavigate={onNavigate} />
            </section>
          ))}
        </div>
      </section>

      <section id="home-limits" tabIndex={-1} aria-labelledby="home-limits-title" className="scroll-mt-40 outline-none">
        <h2 id="home-limits-title" className={`${h2} mb-5`}>{t('قبل ما تصنّع أو تستخدم', 'Before you make or use anything')}</h2>
        <LimitsNotice currentLang={currentLang} onNavigate={onNavigate} />
      </section>

      <section id="home-more" tabIndex={-1} aria-labelledby="home-more-title" className="scroll-mt-40 border-t border-[#2a211b] pt-8 outline-none">
        <h2 id="home-more-title" className="text-xl font-extrabold text-[#f4ece2]">{t('المزيد في شام', 'More in Sham')}</h2>
        <p className="mt-2 max-w-3xl text-[15px] leading-loose text-[#cbbba8]">
          {MORE_TOOLS.slice(0, 4).map((tool) => t(tool.name.ar, tool.name.en)).join(currentLang === 'ar' ? '، ' : ', ')}
          {t('، وأقسام أخرى خارج التركيب والحساب.', ', and other sections beyond formulation.')}
        </p>
        <button type="button" onClick={() => onNavigate('more')} className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-amber-200 underline underline-offset-4 hover:text-amber-100 cursor-pointer">
          {t('افتح صفحة المزيد', 'Open the More page')}<Arrow className="h-4 w-4" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
};

/** «العطور»: the perfume tools in working order. */
export const PerfumePath: React.FC<HomeStartProps> = ({ currentLang, formulation, onOpenCalculator, onNavigate }) => {
  const t = (ar: string, en: string) => pickArEn(currentLang, ar, en);
  return (
    <div data-testid="perfume-path" className="space-y-12 sm:space-y-16">
      <header>
        <h1 className="text-3xl font-extrabold leading-snug text-[#f4ece2] sm:text-4xl">{t('صمّم عطرك خطوة بخطوة', 'Design your perfume step by step')}</h1>
        <p className="mt-3 max-w-2xl text-base leading-loose text-[#d6c9b8]">{t('احسب أول زجاجة هنا، ثم افتح الأداة التي تحتاجها.', 'Work out your first bottle here, then open the tool you need.')}</p>
      </header>
      <BeginnerPath currentLang={currentLang} formulation={formulation} onOpenCalculator={onOpenCalculator} onNavigate={onNavigate} />
      <LimitsNotice currentLang={currentLang} onNavigate={onNavigate} />
      <div className="gap-10 md:columns-2">
        {PERFUME_PATH_STEPS.map((step) => (
          <section key={step.title.en} className="mb-10 break-inside-avoid">
            <h2 className="border-b-2 border-[#ff5a1f] pb-2 text-lg font-extrabold text-amber-100">{t(step.title.ar, step.title.en)}</h2>
            <ToolRows tools={step.tools} currentLang={currentLang} onNavigate={onNavigate} />
          </section>
        ))}
      </div>
    </div>
  );
};
