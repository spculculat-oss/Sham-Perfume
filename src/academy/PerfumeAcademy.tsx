import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  Beaker,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardList,
  Droplets,
  FlaskConical,
  GraduationCap,
  Info,
  Layers,
  Leaf,
  ListChecks,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { LegalDisclaimer } from '../components/LegalDisclaimer';
import { formatLocalizedNumber } from '../لغات/numerals';
import { isRTL } from '../لغات/localizedContent';
import { pickArEn } from '../لغات/localize';
import type { SupportedLanguage } from '../types/i18n';
import {
  ACADEMY_DRILL_COUNT,
  ACADEMY_INTRO,
  ACADEMY_LESSON_COUNT,
  ACADEMY_MINUTES,
  ACADEMY_MODULES,
  ACADEMY_QUIZ_COUNT,
  DILUTION_TABLE,
  DOSSIER_FIELDS,
  EVALUATION_SHEET,
  FINAL_EXAM,
  ODOR_STRENGTH_BANDS,
  PROJECT_STEPS,
  ALLERGEN_WATCHLIST,
  CAREER_TRACKS,
  CONCENTRATION_BANDS,
  CREDENTIAL_NOTE,
  CREDENTIAL_TRACKS,
  HAZARD_LABEL_FIELDS,
  MATERIAL_REFERENCE,
  PROFESSIONAL_STANDARDS,
  QC_TEST_MATRIX,
  SAMPLE_CARDS,
  SCENT_DESCRIPTORS,
  SCENT_FAMILIES,
  SKILL_LADDER,
  SUPPLIER_QUESTIONS,
} from './index';
import type { AcademyLesson, AcademyModule } from './types';

const PROGRESS_KEY = 'sham.academy.progress.v2';

interface Progress {
  completed: string[];
  answers: Record<string, number>;
  exam: Record<number, number>;
  project: string[];
}

const EMPTY_PROGRESS: Progress = { completed: [], answers: {}, exam: {}, project: [] };

function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<Progress>;
    return {
      completed: Array.isArray(parsed.completed) ? parsed.completed.filter((id) => typeof id === 'string') : [],
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      exam: parsed.exam && typeof parsed.exam === 'object' ? parsed.exam : {},
      project: Array.isArray(parsed.project) ? parsed.project.filter((id) => typeof id === 'string') : [],
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

function saveProgress(progress: Progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    /* التخزين المحلي ممكن يكون مقفول — المدرسة بتشتغل من غير حفظ */
  }
}

type AcademyView = 'curriculum' | 'dossier' | 'families' | 'standards' | 'project' | 'exam';

interface Props {
  currentLang: SupportedLanguage;
  onNavigate: (tab: string) => void;
}

/**
 * «مدرسة شام للعطور» — الواجهة الكاملة للمنهج.
 *
 * التقدّم بيتحفظ على جهاز الزائر بس (localStorage)، ومفيش أي رفع أو حساب مطلوب.
 * كل تدريب فيه زر بيفتح أداة الموقع المناسبة، فالتعلّم بيكمل داخل المنصة نفسها.
 */
export function PerfumeAcademy({ currentLang, onNavigate }: Props) {
  const ar = currentLang === 'ar';
  const rtl = isRTL(currentLang);
  const Arrow = rtl ? ArrowLeft : ArrowRight;
  const [view, setView] = useState<AcademyView>('curriculum');
  const [progress, setProgress] = useState<Progress>(() => (typeof window === 'undefined' ? EMPTY_PROGRESS : loadProgress()));
  const [openModule, setOpenModule] = useState<string>('mod-1');
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [openCard, setOpenCard] = useState<string>('card-citrus');
  const [openFamily, setOpenFamily] = useState<string | null>(null);
  const [noteFilter, setNoteFilter] = useState<'all' | 'قمة' | 'قلب' | 'قاعدة'>('all');

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const completed = useMemo(() => new Set(progress.completed), [progress.completed]);
  const totalDone = completed.size;
  const percent = ACADEMY_LESSON_COUNT ? Math.round((totalDone / ACADEMY_LESSON_COUNT) * 100) : 0;
  const examAnswered = Object.keys(progress.exam).length;
  const examCorrect = FINAL_EXAM.filter((item, index) => progress.exam[index] === item.answer).length;

  const n = (value: number) => formatLocalizedNumber(currentLang, value);
  const familyName = (familyId: string) => SCENT_FAMILIES.find((family) => family.id === familyId)?.nameAr ?? familyId;

  const toggleLessonDone = (lessonId: string) => {
    setProgress((current) => {
      const has = current.completed.includes(lessonId);
      return { ...current, completed: has ? current.completed.filter((id) => id !== lessonId) : [...current.completed, lessonId] };
    });
  };

  const answerQuiz = (lessonId: string, index: number, choice: number) => {
    setProgress((current) => ({
      ...current,
      answers: { ...current.answers, [`${lessonId}:${index}`]: choice },
    }));
  };

  const resetProgress = () => {
    setProgress(EMPTY_PROGRESS);
    setOpenLesson(null);
  };

  const views: { id: AcademyView; label: string; icon: React.ElementType }[] = [
    { id: 'curriculum', label: pickArEn(currentLang, 'المنهج', 'Curriculum'), icon: BookOpen },
    { id: 'dossier', label: pickArEn(currentLang, 'بطاقة المادة', 'Material sheet'), icon: ClipboardList },
    { id: 'families', label: pickArEn(currentLang, 'العائلات والواصفات', 'Families & descriptors'), icon: Layers },
    { id: 'standards', label: pickArEn(currentLang, 'المعايير والبيانات', 'Standards & data'), icon: ShieldCheck },
    { id: 'project', label: pickArEn(currentLang, 'مشروع التخرج', 'Final project'), icon: Target },
    { id: 'exam', label: pickArEn(currentLang, 'المراجعة النهائية', 'Final review'), icon: ListChecks },
  ];

  return (
    <section className="space-y-6 animate-in fade-in" data-testid="perfume-academy">
      {/* الغلاف */}
      <header className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-stone-950 via-amber-950 to-stone-900 p-6 sm:p-8 text-amber-50 shadow-sm">
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-amber-300/40 bg-amber-100/10 text-amber-200">
            <GraduationCap className="h-7 w-7" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-black sm:text-3xl">{pickArEn(currentLang, ACADEMY_INTRO.titleAr, ACADEMY_INTRO.titleEn)}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-amber-50/85">
              {pickArEn(currentLang, ACADEMY_INTRO.leadAr, ACADEMY_INTRO.leadEn)}
            </p>
            {!ar && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-300/35 bg-amber-100/10 px-2 py-1 text-[11px] font-bold text-amber-100">
                <Info className="h-3 w-3" aria-hidden /> {pickArEn(currentLang, 'المحتوى مكتوب بالعربية في نسخته الأولى.', 'This first edition of the content is written in Arabic.')}
              </p>
            )}
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: pickArEn(currentLang, 'وحدات', 'Modules'), value: n(ACADEMY_MODULES.length) },
            { label: pickArEn(currentLang, 'دروس', 'Lessons'), value: n(ACADEMY_LESSON_COUNT) },
            { label: pickArEn(currentLang, 'تدريبات عملية', 'Hands-on drills'), value: n(ACADEMY_DRILL_COUNT) },
            { label: pickArEn(currentLang, 'دقائق دراسة', 'Study minutes'), value: n(ACADEMY_MINUTES) },
            { label: pickArEn(currentLang, 'خامة في المرجع', 'Materials in reference'), value: n(MATERIAL_REFERENCE.length) },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-amber-300/25 bg-white/5 px-3 py-2">
              <dt className="text-[11px] font-semibold text-amber-100/70">{item.label}</dt>
              <dd className="text-lg font-black text-amber-100">{item.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 rounded-2xl border border-amber-300/25 bg-white/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-100/90">
            <span>
              {pickArEn(currentLang, 'تقدّمك', 'Your progress')}: {n(totalDone)} / {n(ACADEMY_LESSON_COUNT)} · {n(percent)}%
            </span>
            <button
              type="button"
              onClick={resetProgress}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300/35 px-2.5 py-1 text-[11px] font-bold text-amber-100 hover:bg-amber-100/10 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" /> {pickArEn(currentLang, 'إعادة من الأول', 'Start over')}
            </button>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/30">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-200 transition-all" style={{ width: `${percent}%` }} />
          </div>
          {examAnswered > 0 && (
            <p className="mt-2 text-[11px] text-amber-100/75">
              {pickArEn(currentLang, 'المراجعة النهائية', 'Final review')}: {n(examCorrect)} / {n(FINAL_EXAM.length)}{' '}
              {pickArEn(currentLang, 'إجابة صحيحة من', 'correct out of')} {n(examAnswered)}{' '}
              {pickArEn(currentLang, 'تمت', 'answered')}
            </p>
          )}
        </div>
      </header>

      {/* التبويبات */}
      <nav className="flex flex-wrap gap-2" aria-label={pickArEn(currentLang, 'أقسام المدرسة', 'School sections')}>
        {views.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
            aria-current={view === id ? 'page' : undefined}
            className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-black transition-colors cursor-pointer ${
              view === id
                ? 'border-amber-800 bg-amber-800 text-white'
                : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden /> {label}
          </button>
        ))}
      </nav>

      {view === 'curriculum' && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div className="space-y-3">
            {ACADEMY_MODULES.map((module) => (
              <ModuleCard
                key={module.id}
                module={module}
                currentLang={currentLang}
                open={openModule === module.id}
                onToggle={() => setOpenModule((current) => (current === module.id ? '' : module.id))}
                completed={completed}
                activeLesson={openLesson}
                onPickLesson={(lessonId) => {
                  setOpenLesson(lessonId);
                  setOpenModule(module.id);
                }}
                n={n}
              />
            ))}
          </div>

          <div className="lg:sticky lg:top-4 lg:self-start">
            {openLesson ? (
              <LessonPanel
                currentLang={currentLang}
                lesson={ACADEMY_MODULES.flatMap((module) => module.lessons).find((lesson) => lesson.id === openLesson) ?? null}
                answers={progress.answers}
                done={completed.has(openLesson)}
                onAnswer={answerQuiz}
                onToggleDone={toggleLessonDone}
                onNavigate={onNavigate}
                onClose={() => setOpenLesson(null)}
                n={n}
                Arrow={Arrow}
              />
            ) : (
              <aside className="rounded-3xl border border-dashed border-stone-300 bg-white p-6 text-sm text-stone-600">
                <Sparkles className="mb-2 h-5 w-5 text-amber-700" aria-hidden />
                <p className="font-bold text-stone-800">
                  {pickArEn(currentLang, 'اختار درس من الشمال وابدأ', 'Pick a lesson on the left to begin')}
                </p>
                <p className="mt-1 leading-relaxed">
                  {pickArEn(
                    currentLang,
                    'كل درس فيه شرح مختصر، مصطلحات، تدريب على أداة من أدوات الموقع، وسؤال فحص ذاتي. التقدّم بيتحفظ على جهازك.',
                    'Each lesson has a short explanation, key terms, a drill on one of the site tools, and a self-check question. Progress is saved on your device.',
                  )}
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-stone-500">
                  <li className="flex items-center gap-2">
                    <FlaskConical className="h-3.5 w-3.5" /> {pickArEn(currentLang, 'التدريب بيحوّل القراءة لعمل في المعمل.', 'Drills turn reading into lab work.')}
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5" /> {pickArEn(currentLang, 'الأمان والحدود جزء من كل وحدة، مش ملحق.', 'Safety and limits belong to every module, not an appendix.')}
                  </li>
                  <li className="flex items-center gap-2">
                    <Atom className="h-3.5 w-3.5" /> {pickArEn(currentLang, 'المحتوى عربي في نسخته الأولى.', 'This first edition is written in Arabic.')}
                  </li>
                </ul>
              </aside>
            )}
          </div>
        </div>
      )}

      {view === 'dossier' && (
        <div className="space-y-4">
          <SectionIntro
            title={pickArEn(currentLang, 'بطاقة المادة في ١٤ حقل', 'The material sheet in 14 fields')}
            text={pickArEn(
              currentLang,
              'أي بطاقة مادة — طبيعية أو جزيء — بتتقرا بنفس الترتيب. الحقول دي مش شكلية: كل حقل بيحميك من غلطة مختلفة، ولما تسيب حقل فاضي بتسيب باب للغلط.',
              'Any material sheet — natural or molecule — is read in the same order. Each field guards against a different mistake; leaving one blank leaves a door open.',
            )}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {DOSSIER_FIELDS.map((field, index) => (
              <article key={field.key} className="rounded-2xl border border-stone-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-100 text-[11px] font-black text-amber-900">
                    {n(index + 1)}
                  </span>
                  <h3 className="text-sm font-black text-stone-900">{field.nameAr}</h3>
                  <span className="text-[10px] font-semibold text-stone-400">{field.nameEn}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-600">{field.why}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-700">
                  <span className="font-bold">{pickArEn(currentLang, 'طريقة القراءة: ', 'How to read: ')}</span>
                  {field.howToRead}
                </p>
                <p className="mt-1.5 rounded-lg bg-rose-50 px-2 py-1.5 text-[11px] leading-relaxed text-rose-800">
                  {pickArEn(currentLang, 'الفخ: ', 'Trap: ')}
                  {field.trap}
                </p>
              </article>
            ))}
          </div>

          <SectionIntro
            title={pickArEn(currentLang, 'ثلاث بطاقات للتدريب', 'Three sheets to practise on')}
            text={pickArEn(
              currentLang,
              'اقرا البطاقة وبعدها اكتب إجاباتك قبل ما تفتح «القراءة الصحيحة». التدريب ده هو اللي بيحوّل المعرفة لمهارة.',
              'Read the sheet, write your answers, then open the sample reading. That is what turns knowledge into skill.',
            )}
          />
          <div className="flex flex-wrap gap-2">
            {SAMPLE_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => setOpenCard(card.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  openCard === card.id ? 'border-amber-800 bg-amber-50 text-amber-900' : 'border-stone-200 bg-white text-stone-700'
                }`}
              >
                {card.nameAr}
              </button>
            ))}
          </div>
          {SAMPLE_CARDS.filter((card) => card.id === openCard).map((card) => (
            <article key={card.id} className="rounded-3xl border border-stone-200 bg-white p-5">
              <header className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-black text-stone-900">{card.nameAr}</h3>
                <span className="text-xs font-semibold text-stone-400">{card.nameEn}</span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600">{card.kind}</span>
              </header>
              <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                {card.rows.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-3 border-b border-dashed border-stone-100 pb-1.5">
                    <dt className="text-[11px] font-bold text-stone-500">{row.label}</dt>
                    <dd className="text-end text-[11px] text-stone-800">{row.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
                <b>{pickArEn(currentLang, 'القراءة الصحيحة: ', 'Sample reading: ')}</b>
                {card.reading}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                <b>{pickArEn(currentLang, 'تدريب: ', 'Drill: ')}</b>
                {card.exercise}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('raw_materials')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-amber-800 px-3 py-1.5 text-xs font-black text-white hover:bg-amber-900 cursor-pointer"
              >
                {pickArEn(currentLang, 'افتح موسوعة الخامات', 'Open the materials encyclopedia')} <Arrow className="h-3.5 w-3.5" />
              </button>
            </article>
          ))}

          <div className="grid gap-3 sm:grid-cols-2">
            <article className="rounded-3xl border border-stone-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
                <Beaker className="h-4 w-4 text-amber-700" /> {pickArEn(currentLang, 'مقياس قوة الرائحة', 'Odour strength bands')}
              </h3>
              <ul className="mt-3 space-y-2">
                {ODOR_STRENGTH_BANDS.map((band) => (
                  <li key={band.band} className="flex items-start gap-2 text-xs text-stone-600">
                    <span className="mt-0.5 inline-flex min-w-12 justify-center rounded-lg bg-stone-100 px-1.5 py-0.5 font-black text-stone-800">{band.band}</span>
                    <span>
                      <b className="text-stone-800">{band.label}:</b> {band.note}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
            <article className="rounded-3xl border border-stone-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
                <Droplets className="h-4 w-4 text-amber-700" /> {pickArEn(currentLang, 'التخفيف المتسلسل', 'Serial dilution')}
              </h3>
              <table className="mt-3 w-full text-xs">
                <thead>
                  <tr className="text-start text-[11px] text-stone-500">
                    <th className="py-1 text-start font-bold">{pickArEn(currentLang, 'الهدف', 'Target')}</th>
                    <th className="py-1 text-start font-bold">{pickArEn(currentLang, 'مادة', 'Material')}</th>
                    <th className="py-1 text-start font-bold">{pickArEn(currentLang, 'مذيب', 'Solvent')}</th>
                    <th className="py-1 text-start font-bold">{pickArEn(currentLang, 'الملاحظة', 'Note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {DILUTION_TABLE.map((row) => (
                    <tr key={row.target} className="border-t border-stone-100 text-stone-700">
                      <td className="py-1.5 font-black">{row.target}</td>
                      <td className="py-1.5">{n(row.material)}</td>
                      <td className="py-1.5">{n(row.solvent)}</td>
                      <td className="py-1.5 text-[11px] text-stone-500">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[11px] leading-relaxed text-stone-500">
                {pickArEn(
                  currentLang,
                  'الجرام هنا جرامات تقديرية للتدريب: ١ من المادة + ٩ من المذيب = ١٠٪، وبعدها ١ من المحلول + ٩ = ١٪.',
                  'Grams here are illustrative: 1 material + 9 solvent = 10%, then 1 of that solution + 9 = 1%.',
                )}
              </p>
            </article>
          </div>
        </div>
      )}

      {view === 'families' && (
        <div className="space-y-4">
          <SectionIntro
            title={pickArEn(currentLang, `${SCENT_FAMILIES.length} عائلة عطرية و${SCENT_DESCRIPTORS.length} واصف`, `${SCENT_FAMILIES.length} scent families and ${SCENT_DESCRIPTORS.length} descriptors`)}
            text={pickArEn(
              currentLang,
              'العائلة للتنظيم السريع، والواصف للدقة. اختار عائلة تشوف واصفاتها وأمثلتها وتحذيرها، وثبّت التصنيف في دفترك.',
              'Families organise, descriptors define. Open a family for its descriptors, examples and caution — then keep one classification in your notebook.',
            )}
          />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {SCENT_FAMILIES.map((family) => {
              const isOpen = openFamily === family.id;
              const descriptors = SCENT_DESCRIPTORS.filter((item) => item.familyId === family.id);
              return (
                <article key={family.id} className={`rounded-2xl border bg-white p-4 transition-colors ${isOpen ? 'border-amber-700' : 'border-stone-200'}`}>
                  <button
                    type="button"
                    onClick={() => setOpenFamily((current) => (current === family.id ? null : family.id))}
                    aria-expanded={isOpen}
                    className="flex w-full items-center gap-2 text-start cursor-pointer"
                  >
                    <span className="text-2xl" aria-hidden>{family.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-black text-stone-900">{family.nameAr}</span>
                      <span className="block text-[10px] font-semibold text-stone-400">{family.nameEn}</span>
                    </span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-stone-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <p className="mt-2 text-xs leading-relaxed text-stone-600">{family.summary}</p>
                  {isOpen && (
                    <div className="mt-3 space-y-2 border-t border-dashed border-stone-200 pt-2 text-[11px] leading-relaxed">
                      {descriptors.length > 0 && (
                        <p className="text-stone-600">
                          <b className="text-stone-800">{pickArEn(currentLang, 'الواصفات: ', 'Descriptors: ')}</b>
                          {descriptors.map((item) => item.name).join(' · ')}
                        </p>
                      )}
                      <p className="text-stone-600">
                        <b className="text-stone-800">{pickArEn(currentLang, 'أمثلة: ', 'Examples: ')}</b>
                        {family.materials.join(' · ')}
                      </p>
                      <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-amber-950">
                        <b>{pickArEn(currentLang, 'خد بالك: ', 'Caution: ')}</b>
                        {family.caution}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <article className="rounded-3xl border border-stone-200 bg-white p-5">
            <h3 className="text-sm font-black text-stone-900">{pickArEn(currentLang, 'قاموس الواصفات', 'Descriptor dictionary')}</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[34rem] text-xs">
                <thead>
                  <tr className="text-[11px] text-stone-500">
                    <th className="py-1 text-start font-bold">{pickArEn(currentLang, 'الواصف', 'Descriptor')}</th>
                    <th className="py-1 text-start font-bold">{pickArEn(currentLang, 'المعنى', 'Meaning')}</th>
                    <th className="py-1 text-start font-bold">{pickArEn(currentLang, 'مثال', 'Example')}</th>
                  </tr>
                </thead>
                <tbody>
                  {SCENT_DESCRIPTORS.map((item) => (
                    <tr key={item.name} className="border-t border-stone-100 align-top text-stone-700">
                      <td className="py-1.5 font-bold text-stone-800">{item.name}</td>
                      <td className="py-1.5">{item.meaning}</td>
                      <td className="py-1.5 text-stone-500">{item.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>
      )}

      {view === 'project' && (
        <div className="space-y-4">
          <SectionIntro
            title={pickArEn(currentLang, 'مشروع التخرج: من الفكرة للزجاجة', 'Final project: from idea to bottle')}
            text={pickArEn(
              currentLang,
              '٨ خطوات، كل خطوة بتفتح أداة الموقع المناسبة. خلّص الخطوات بالترتيب، وعلّم عليها لما تخلص — التقدّم محفوظ على جهازك.',
              'Eight steps, each opening the right site tool. Work in order and tick each one off; progress stays on your device.',
            )}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {PROJECT_STEPS.map((step, index) => {
              const done = progress.project.includes(step.id);
              return (
                <article key={step.id} className={`rounded-2xl border p-4 ${done ? 'border-emerald-300 bg-emerald-50/60' : 'border-stone-200 bg-white'}`}>
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setProgress((current) => ({
                          ...current,
                          project: done ? current.project.filter((id) => id !== step.id) : [...current.project, step.id],
                        }))
                      }
                      aria-pressed={done}
                      className="mt-0.5 shrink-0 cursor-pointer text-emerald-700"
                      aria-label={pickArEn(currentLang, 'علّم الخطوة كمنتهية', 'Mark step done')}
                    >
                      {done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5 text-stone-300" />}
                    </button>
                    <div className="min-w-0">
                      <h3 className="text-sm font-black text-stone-900">
                        {n(index + 1)}. {step.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-stone-600">{step.detail}</p>
                      {step.toolTab && (
                        <button
                          type="button"
                          onClick={() => onNavigate(step.toolTab!)}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-black text-amber-800 hover:underline cursor-pointer"
                        >
                          {step.toolLabel} <Arrow className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <article className="rounded-3xl border border-stone-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
                <ClipboardList className="h-4 w-4 text-amber-700" /> {pickArEn(currentLang, 'ورقة تقييم العيّنة', 'Sample evaluation sheet')}
              </h3>
              <ul className="mt-3 space-y-1.5">
                {EVALUATION_SHEET.map((row) => (
                  <li key={row.point} className="flex items-center justify-between gap-2 border-b border-dashed border-stone-100 pb-1 text-xs text-stone-700">
                    <span>{row.point}</span>
                    <span className="shrink-0 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-600">{row.scale}</span>
                  </li>
                ))}
              </ul>
            </article>
            <article className="rounded-3xl border border-stone-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
                <ShieldCheck className="h-4 w-4 text-amber-700" /> {pickArEn(currentLang, 'أسئلة المورّد قبل الشراء', 'Questions to ask a supplier')}
              </h3>
              <ol className="mt-3 list-decimal space-y-1.5 ps-5 text-xs leading-relaxed text-stone-700">
                {SUPPLIER_QUESTIONS.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ol>
            </article>
          </div>
        </div>
      )}

      {view === 'standards' && (
        <div className="space-y-5">
          <SectionIntro
            title={pickArEn(currentLang, 'المعايير والبيانات المهنية', 'Professional standards & data')}
            text={pickArEn(
              currentLang,
              'الطبقة اللي بتحوّل الشرح لنظام شغل: تراكيز كل نوع منتج، مرجع خامات بالجرع والثبات والسعر، قائمة الإفصاح، بطاقة الخطر، مصفوفة فحص الجودة، مجالات الممارسة، سلّم المهارة، والمسارات والشهادات. كل الأرقام نطاقات شائعة للتدريب، والحد النهائي من بطاقة الدفعة.',
              'The layer that turns explanation into a working system: concentration ranges per product, a material reference with doses, tenacity and price, the disclosure list, hazard labelling, a QC matrix, practice areas, the skill ladder, tracks and credentials. Every number is a typical training range; the final limit comes from the batch sheet.',
            )}
          />

          <section className="rounded-3xl border border-stone-200 bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
              <Droplets className="h-4 w-4 text-amber-700" aria-hidden />
              {pickArEn(currentLang, 'تركيز كل نوع منتج', 'Concentration by product')}
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse text-xs">
                <thead>
                  <tr className="text-start text-[11px] font-black text-stone-500">
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'المنتج', 'Product')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'نسبة الزيت', 'Oil %')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'المذيب', 'Carrier')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'ملاحظة', 'Note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {CONCENTRATION_BANDS.map((band) => (
                    <tr key={band.productEn} className="border-t border-stone-100 align-top">
                      <th scope="row" className="p-2 text-start font-black text-stone-900">
                        {band.product}
                        <span className="block text-[10px] font-semibold text-stone-400">{band.productEn}</span>
                      </th>
                      <td className="p-2 font-bold text-amber-800">{band.oilPercent}</td>
                      <td className="p-2 text-stone-600">{band.solvent}</td>
                      <td className="p-2 leading-relaxed text-stone-600">{band.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
                <Leaf className="h-4 w-4 text-amber-700" aria-hidden />
                {pickArEn(currentLang, `مرجع ${n(MATERIAL_REFERENCE.length)} خامة`, `Reference: ${n(MATERIAL_REFERENCE.length)} materials`)}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'قمة', 'قلب', 'قاعدة'] as const).map((filterValue) => (
                  <button
                    key={filterValue}
                    type="button"
                    onClick={() => setNoteFilter(filterValue)}
                    aria-pressed={noteFilter === filterValue}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-black transition-colors cursor-pointer ${
                      noteFilter === filterValue
                        ? 'border-amber-800 bg-amber-800 text-white'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-stone-400'
                    }`}
                  >
                    {filterValue === 'all' ? pickArEn(currentLang, 'كل النوتات', 'All notes') : filterValue}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[44rem] border-collapse text-xs">
                <thead>
                  <tr className="text-[11px] font-black text-stone-500">
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'الخامة', 'Material')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'العائلة', 'Family')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'النوتة', 'Note')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'الجرعة', 'Dose')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'الثبات', 'Tenacity')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'السعر', 'Price')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'الدور', 'Role')}</th>
                  </tr>
                </thead>
                <tbody>
                  {MATERIAL_REFERENCE.filter((material) => noteFilter === 'all' || material.note === noteFilter).map((material) => (
                    <tr key={material.nameEn} className="border-t border-stone-100 align-top">
                      <th scope="row" className="p-2 text-start font-black text-stone-900">
                        {material.nameAr}
                        <span className="block text-[10px] font-semibold text-stone-400">{material.nameEn}</span>
                      </th>
                      <td className="p-2 text-stone-600">{familyName(material.familyId)}</td>
                      <td className="p-2 text-stone-600">{material.note}</td>
                      <td className="p-2 font-bold text-amber-800">{material.dose}</td>
                      <td className="p-2 text-stone-600">{material.tenacity}</td>
                      <td className="p-2 text-stone-600">{'●'.repeat(material.priceBand)}</td>
                      <td className="p-2 leading-relaxed text-stone-600">
                        {material.role}
                        {material.caution ? <span className="mt-1 block text-[10px] font-semibold text-rose-700">{material.caution}</span> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-stone-500">
              {pickArEn(currentLang, 'الجرعة نسبة من مركز العطر، والثبات تقريبي على البطاقة، والسعر فئة من ١ (رخيص) لـ٥ (نادر).', 'Dose is a share of the concentrate, tenacity is approximate on the sheet, and price is a band from 1 (cheap) to 5 (rare).')}
            </p>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
              <ShieldCheck className="h-4 w-4 text-amber-700" aria-hidden />
              {pickArEn(currentLang, `قائمة الإفصاح: ${n(ALLERGEN_WATCHLIST.length)} مادة`, `Disclosure list: ${n(ALLERGEN_WATCHLIST.length)} entries`)}
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-stone-500">
              {pickArEn(currentLang, 'لو المادة عدّت الحد المعلن للإفصاح، اسمها بيتكتب على البطاقة. الحد بيتحدد من بطاقة الدفعة والتشريع في سوق البيع.', 'When an entry exceeds the declared disclosure limit, its name must appear on the label. The limit comes from the batch sheet and the market’s rules.')}
            </p>
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {ALLERGEN_WATCHLIST.map((entry) => (
                <li key={entry.nameEn} className="rounded-xl border border-stone-100 bg-stone-50 px-2.5 py-1.5 text-[11px] leading-relaxed">
                  <b className="text-stone-900">{entry.nameAr}</b>
                  <span className="block text-[10px] text-stone-500">{entry.nameEn} · {entry.whereFound}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
              <ClipboardList className="h-4 w-4 text-amber-700" aria-hidden />
              {pickArEn(currentLang, 'بطاقة الخطر: ٨ حقول', 'Hazard label: 8 fields')}
            </h3>
            <ul className="mt-3 space-y-1.5">
              {HAZARD_LABEL_FIELDS.map((field, index) => (
                <li key={field.field} className="rounded-xl border border-stone-100 p-2 text-[11px] leading-relaxed">
                  <b className="text-stone-900">{n(index + 1)}. {field.field}</b>
                  <span className="mt-0.5 block text-stone-600">{field.example}</span>
                  <span className="mt-0.5 block text-[10px] text-stone-500">{field.why}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
              <Beaker className="h-4 w-4 text-amber-700" aria-hidden />
              {pickArEn(currentLang, 'مصفوفة فحص الجودة', 'QC test matrix')}
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[38rem] border-collapse text-xs">
                <thead>
                  <tr className="text-[11px] font-black text-stone-500">
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'الفحص', 'Test')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'الطريقة', 'Method')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'التكرار', 'Frequency')}</th>
                    <th scope="col" className="p-2 text-start">{pickArEn(currentLang, 'معيار المرور', 'Pass')}</th>
                  </tr>
                </thead>
                <tbody>
                  {QC_TEST_MATRIX.map((row) => (
                    <tr key={row.test} className="border-t border-stone-100 align-top">
                      <th scope="row" className="p-2 text-start font-black text-stone-900">{row.test}</th>
                      <td className="p-2 text-stone-600">{row.method}</td>
                      <td className="p-2 text-stone-600">{row.frequency}</td>
                      <td className="p-2 text-stone-600">{row.pass}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
              <CheckCircle2 className="h-4 w-4 text-amber-700" aria-hidden />
              {pickArEn(currentLang, '١٢ مجال ممارسة مهنية', '12 practice areas')}
            </h3>
            <ul className="mt-3 space-y-1.5">
              {PROFESSIONAL_STANDARDS.map((standard) => (
                <li key={standard.area} className="rounded-xl border border-stone-100 bg-stone-50 p-2 text-[11px] leading-relaxed">
                  <b className="text-stone-900">{standard.area}</b>
                  <span className="mt-0.5 block text-stone-600">{standard.requirement}</span>
                  <span className="mt-0.5 block text-[10px] text-stone-500">
                    {pickArEn(currentLang, 'الإثبات: ', 'Evidence: ')}{standard.evidence}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
              <Target className="h-4 w-4 text-amber-700" aria-hidden />
              {pickArEn(currentLang, 'سلّم المهارة: ٥ مستويات', 'Skill ladder: 5 levels')}
            </h3>
            <ol className="mt-3 space-y-1.5">
              {SKILL_LADDER.map((level) => (
                <li key={level.level} className="rounded-xl border border-stone-100 p-2 text-[11px] leading-relaxed">
                  <b className="text-stone-900">{n(level.level)} · {level.name}</b>
                  <span className="mt-0.5 block text-stone-600">{level.can}</span>
                  <span className="mt-0.5 block text-[10px] font-semibold text-amber-800">
                    {pickArEn(currentLang, 'الاختبار: ', 'Test: ')}{level.test}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
              <GraduationCap className="h-4 w-4 text-amber-700" aria-hidden />
              {pickArEn(currentLang, 'المسارات المهنية', 'Career tracks')}
            </h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {CAREER_TRACKS.map((track) => (
                <article key={track.track} className="rounded-2xl border border-stone-200 p-3">
                  <p className="text-xs font-black text-stone-900">{track.track}</p>
                  <p className="text-[11px] font-semibold text-amber-800">{track.role}</p>
                  <ul className="mt-1.5 space-y-0.5 text-[10px] text-stone-600">
                    {track.skills.map((skill) => (
                      <li key={skill}>• {skill}</li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-stone-500">
                    {pickArEn(currentLang, 'الملف: ', 'Portfolio: ')}{track.portfolio}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-amber-200 bg-amber-50/60 p-4">
            <h3 className="flex items-center gap-2 text-sm font-black text-stone-900">
              <Sparkles className="h-4 w-4 text-amber-700" aria-hidden />
              {pickArEn(currentLang, 'مسارات الشهادة الداخلية', 'Internal credential tracks')}
            </h3>
            <ol className="mt-3 space-y-2">
              {CREDENTIAL_TRACKS.map((track) => (
                <li key={track.id} className="rounded-2xl border border-amber-200 bg-white p-3 text-[11px] leading-relaxed">
                  <p className="text-xs font-black text-stone-900">{track.name} <span className="font-semibold text-stone-500">· {track.hours}</span></p>
                  <ul className="mt-1 space-y-0.5 text-stone-600">
                    {track.requires.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[10px] font-semibold text-amber-900">{pickArEn(currentLang, 'التقييم: ', 'Assessment: ')}{track.assessment}</p>
                </li>
              ))}
            </ol>
            <p className="mt-3 rounded-xl border border-amber-300 bg-white p-2.5 text-[11px] leading-relaxed text-amber-950">
              <Info className="mb-0.5 inline h-3.5 w-3.5 text-amber-700" aria-hidden />{' '}
              {pickArEn(currentLang, CREDENTIAL_NOTE.ar, CREDENTIAL_NOTE.en)}
            </p>
          </section>
        </div>
      )}

      {view === 'exam' && (
        <div className="space-y-4">
          <SectionIntro
            title={pickArEn(currentLang, `المراجعة النهائية: ${n(FINAL_EXAM.length)} سؤالاً`, `Final review: ${FINAL_EXAM.length} questions`)}
            text={pickArEn(
              currentLang,
              'أسئلة بتغطي المنهج كله. اختار إجابتك وشوف التفسير فوراً — مش امتحان رسمي، هو مراجعة بتثبّت اللي اتعلمته.',
              'Questions covering the whole curriculum. Choose an answer and read the explanation immediately — this is revision, not an official exam.',
            )}
          />
          <ol className="space-y-3">
            {FINAL_EXAM.map((item, index) => {
              const picked = progress.exam[index];
              const answered = typeof picked === 'number';
              return (
                <li key={item.q} className="rounded-2xl border border-stone-200 bg-white p-4">
                  <p className="text-sm font-black text-stone-900">
                    {n(index + 1)}. {item.q}
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {item.options.map((option, optionIndex) => {
                      const isPicked = picked === optionIndex;
                      const isCorrect = item.answer === optionIndex;
                      const tone = !answered
                        ? 'border-stone-200 hover:border-stone-400'
                        : isCorrect
                          ? 'border-emerald-400 bg-emerald-50'
                          : isPicked
                            ? 'border-rose-300 bg-rose-50'
                            : 'border-stone-200';
                      return (
                        <button
                          key={option}
                          type="button"
                          disabled={answered}
                          onClick={() => setProgress((current) => ({ ...current, exam: { ...current.exam, [index]: optionIndex } }))}
                          className={`block w-full rounded-xl border px-3 py-2 text-start text-xs font-semibold text-stone-700 ${tone} ${answered ? 'cursor-default' : 'cursor-pointer'}`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-950">
                      <b>{picked === item.answer ? pickArEn(currentLang, 'صح. ', 'Correct. ') : pickArEn(currentLang, 'مش دقيق. ', 'Not quite. ')}</b>
                      {item.why}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs leading-relaxed text-stone-600">
            <Info className="mb-1 inline h-3.5 w-3.5 text-stone-500" aria-hidden /> {pickArEn(currentLang, ACADEMY_INTRO.noteAr, ACADEMY_INTRO.noteEn)}
          </p>
        </div>
      )}

      <LegalDisclaimer currentLang={currentLang} />
    </section>
  );
}

function SectionIntro({ title, text }: { title: string; text: string }) {
  return (
    <header className="rounded-2xl border border-stone-200 bg-white p-4">
      <h2 className="text-base font-black text-stone-900">{title}</h2>
      <p className="mt-1 text-xs leading-relaxed text-stone-600">{text}</p>
    </header>
  );
}

interface ModuleCardProps {
  module: AcademyModule;
  currentLang: SupportedLanguage;
  open: boolean;
  onToggle: () => void;
  completed: Set<string>;
  activeLesson: string | null;
  onPickLesson: (lessonId: string) => void;
  n: (value: number) => string;
}

function ModuleCard({ module, currentLang, open, onToggle, completed, activeLesson, onPickLesson, n }: ModuleCardProps) {
  const done = module.lessons.filter((lesson) => completed.has(lesson.id)).length;
  return (
    <article className={`overflow-hidden rounded-2xl border bg-white ${open ? 'border-amber-700' : 'border-stone-200'}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-4 text-start cursor-pointer"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-xl" aria-hidden>
          {module.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black text-stone-900">{module.title}</span>
          <span className="mt-0.5 block text-[11px] leading-relaxed text-stone-500">{module.subtitle}</span>
          <span className="mt-1 block text-[10px] font-bold text-amber-800">
            {n(done)} / {n(module.lessons.length)} {pickArEn(currentLang, 'درس مكتمل', 'lessons done')}
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-stone-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-dashed border-stone-200 p-3">
          <p className="mb-2 rounded-xl bg-stone-50 px-3 py-2 text-[11px] leading-relaxed text-stone-600">
            <b className="text-stone-800">{pickArEn(currentLang, 'الناتج: ', 'Outcome: ')}</b>
            {module.outcome}
          </p>
          <ul className="space-y-1">
            {module.lessons.map((lesson, index) => {
              const isDone = completed.has(lesson.id);
              const isActive = activeLesson === lesson.id;
              return (
                <li key={lesson.id}>
                  <button
                    type="button"
                    onClick={() => onPickLesson(lesson.id)}
                    className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start text-xs cursor-pointer ${
                      isActive ? 'bg-amber-100 text-amber-950' : 'text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-stone-300" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1 font-semibold">
                      {module.lessons.length > 1 ? `${n(index + 1)}. ` : ''}
                      {lesson.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-stone-400">
                      {n(lesson.minutes)} {pickArEn(currentLang, 'د', 'min')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </article>
  );
}

interface LessonPanelProps {
  currentLang: SupportedLanguage;
  lesson: AcademyLesson | null;
  answers: Record<string, number>;
  done: boolean;
  onAnswer: (lessonId: string, index: number, choice: number) => void;
  onToggleDone: (lessonId: string) => void;
  onNavigate: (tab: string) => void;
  onClose: () => void;
  n: (value: number) => string;
  Arrow: React.ElementType;
}

function LessonPanel({ currentLang, lesson, answers, done, onAnswer, onToggleDone, onNavigate, onClose, n, Arrow }: LessonPanelProps) {
  if (!lesson) return null;
  return (
    <article className="rounded-3xl border border-stone-200 bg-white p-5" data-testid="academy-lesson">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-stone-900">{lesson.title}</h2>
          <p className="mt-1 text-[11px] font-bold text-amber-800">
            {n(lesson.minutes)} {pickArEn(currentLang, 'دقيقة', 'minutes')}
          </p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg border border-stone-200 px-2 py-1 text-[11px] font-bold text-stone-500 cursor-pointer">
          {pickArEn(currentLang, 'إغلاق', 'Close')}
        </button>
      </div>

      <p className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950">
        <b>{pickArEn(currentLang, 'هدف الدرس: ', 'Goal: ')}</b>
        {lesson.goal}
      </p>

      <div className="mt-3 space-y-2.5">
        {lesson.body.map((paragraph) => (
          <p key={paragraph.slice(0, 40)} className="text-[13px] leading-7 text-stone-700">
            {paragraph}
          </p>
        ))}
      </div>

      {lesson.bullets && lesson.bullets.length > 0 && (
        <div className="mt-3 rounded-2xl border border-stone-200 p-3">
          <h3 className="flex items-center gap-1.5 text-xs font-black text-stone-900">
            <Leaf className="h-3.5 w-3.5 text-emerald-700" /> {pickArEn(currentLang, 'خلاصة سريعة', 'Key points')}
          </h3>
          <ul className="mt-1.5 list-disc space-y-1 ps-5 text-[12px] leading-relaxed text-stone-600">
            {lesson.bullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </div>
      )}

      {lesson.terms && lesson.terms.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {lesson.terms.map((term) => (
            <span key={term.term} className="rounded-xl bg-stone-100 px-2 py-1 text-[11px] text-stone-700" title={term.def}>
              <b className="text-stone-900">{term.term}</b>
              <span className="text-stone-500"> — {term.def}</span>
            </span>
          ))}
        </div>
      )}

      {lesson.drill && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-black text-amber-950">
            <FlaskConical className="h-4 w-4" /> {pickArEn(currentLang, 'تدريب عملي: ', 'Hands-on drill: ')}
            {lesson.drill.title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-stone-700">{lesson.drill.brief}</p>
          <ol className="mt-2 list-decimal space-y-1 ps-5 text-[12px] leading-relaxed text-stone-700">
            {lesson.drill.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="mt-2 rounded-xl bg-white/70 px-2.5 py-1.5 text-[11px] text-stone-600">
            <b className="text-stone-800">{pickArEn(currentLang, 'المخرَج: ', 'Output: ')}</b>
            {lesson.drill.output}
          </p>
          {lesson.drill.tool && (
            <button
              type="button"
              onClick={() => onNavigate(lesson.drill!.tool!.tab)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-amber-800 px-3 py-1.5 text-[11px] font-black text-white hover:bg-amber-900 cursor-pointer"
            >
              {pickArEn(currentLang, 'افتح', 'Open')} {lesson.drill.tool.label} <Arrow className="h-3 w-3" />
            </button>
          )}
          {lesson.drill.tool && <p className="mt-1 text-[10px] leading-relaxed text-stone-500">{lesson.drill.tool.why}</p>}
        </div>
      )}

      <div className="mt-4 space-y-3">
        <h3 className="flex items-center gap-1.5 text-sm font-black text-stone-900">
          <ListChecks className="h-4 w-4 text-amber-700" /> {pickArEn(currentLang, 'فحص ذاتي', 'Self-check')}
        </h3>
        {lesson.quiz.map((quiz, index) => {
          const key = `${lesson.id}:${index}`;
          const picked = answers[key];
          const answered = typeof picked === 'number';
          return (
            <div key={quiz.q} className="rounded-2xl border border-stone-200 p-3">
              <p className="text-xs font-bold text-stone-800">
                {n(index + 1)}. {quiz.q}
              </p>
              <div className="mt-2 space-y-1.5">
                {quiz.options.map((option, optionIndex) => {
                  const isPicked = picked === optionIndex;
                  const isCorrect = quiz.answer === optionIndex;
                  const tone = !answered
                    ? 'border-stone-200 hover:border-stone-400'
                    : isCorrect
                      ? 'border-emerald-400 bg-emerald-50'
                      : isPicked
                        ? 'border-rose-300 bg-rose-50'
                        : 'border-stone-200';
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={answered}
                      onClick={() => onAnswer(lesson.id, index, optionIndex)}
                      className={`block w-full rounded-xl border px-2.5 py-1.5 text-start text-[11px] font-semibold text-stone-700 ${tone} ${answered ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <p className="mt-2 rounded-xl bg-stone-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-stone-600">
                  <b className={picked === quiz.answer ? 'text-emerald-700' : 'text-rose-700'}>
                    {picked === quiz.answer ? pickArEn(currentLang, 'إجابة صحيحة. ', 'Correct. ') : pickArEn(currentLang, 'راجع تاني. ', 'Review this. ')}
                  </b>
                  {quiz.why}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-dashed border-stone-200 pt-3">
        <button
          type="button"
          onClick={() => onToggleDone(lesson.id)}
          aria-pressed={done}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black cursor-pointer ${
            done ? 'bg-emerald-100 text-emerald-900' : 'bg-stone-900 text-white hover:bg-stone-800'
          }`}
        >
          {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
          {done ? pickArEn(currentLang, 'الدرس مكتمل — اضغط للتراجع', 'Lesson complete — tap to undo') : pickArEn(currentLang, 'خلّصت الدرس', 'Mark lesson complete')}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('library')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-700 hover:border-stone-400 cursor-pointer"
        >
          <GraduationCap className="h-4 w-4" /> {pickArEn(currentLang, 'دفتر الوصفات', 'Formula notebook')}
        </button>
      </div>
    </article>
  );
}
