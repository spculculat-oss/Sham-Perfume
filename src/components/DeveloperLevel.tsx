import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Bot,
  BookOpen,
  Blocks,
  Check,
  CircleAlert,
  Code2,
  GitBranch,
  Layers3,
  Search,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { isRTL } from '../لغات/localizedContent';
import { LOCALE_MAP, pickArEn } from '../لغات/localize';
import { formatLocalizedNumber } from '../لغات/numerals';
import {
  DEVELOPER_LEARNING_PATHS,
  DEVELOPER_REPOSITORIES,
  DEVELOPER_RESOURCE_CHECKED_AT,
  DEVELOPER_RESOURCE_GROUPS,
  DEVELOPER_REPOSITORY_STORAGE_KEY,
  type DeveloperRepository,
  type DeveloperResourceGroupId,
  type DeveloperResourceLevel,
} from '../data/developerRepositories';
import { DEVELOPER_TOOLS, ToolModal, toolForRepository } from './DeveloperTools';

interface Props {
  currentLang: SupportedLanguage;
  onNavigate: (tab: string) => void;
}

type GroupFilter = DeveloperResourceGroupId | 'all';
type LevelFilter = DeveloperResourceLevel | 'all';

const RESOURCE_IDS = new Set(DEVELOPER_REPOSITORIES.map((resource) => resource.id));
const PATH_ICONS = [BookOpen, Blocks, Sparkles, GitBranch];
const LEVEL_TONES: Record<DeveloperResourceLevel, string> = {
  beginner: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  intermediate: 'border-sky-200 bg-sky-50 text-sky-800',
  advanced: 'border-violet-200 bg-violet-50 text-violet-800',
};

const copy = (lang: SupportedLanguage, ar: string, en: string) => pickArEn(lang, ar, en);
const number = (lang: SupportedLanguage, value: number) => formatLocalizedNumber(lang, value);

function readSavedResources(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(DEVELOPER_REPOSITORY_STORAGE_KEY) || '[]');
    return Array.isArray(value)
      ? [...new Set(value.filter((id): id is string => typeof id === 'string' && RESOURCE_IDS.has(id)))].slice(0, DEVELOPER_REPOSITORIES.length)
      : [];
  } catch {
    return [];
  }
}

function normalizeSearch(value: string) {
  return value.toLocaleLowerCase().normalize('NFKD').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').trim();
}

function ResourceCard({
  resource,
  currentLang,
  saved,
  onToggleSaved,
  onOpenTool,
}: {
  resource: DeveloperRepository;
  currentLang: SupportedLanguage;
  saved: boolean;
  onToggleSaved: (id: string) => void;
  onOpenTool: (id: string) => void;
}) {
  const group = DEVELOPER_RESOURCE_GROUPS.find((item) => item.id === resource.group)!;
  const title = copy(currentLang, resource.name, resource.name);
  const description = copy(currentLang, resource.descriptionAr, resource.descriptionEn);
  const levelLabel = copy(
    currentLang,
    resource.level === 'beginner' ? 'مناسب كبداية' : resource.level === 'intermediate' ? 'متوسط' : 'متقدم',
    resource.level === 'beginner' ? 'Starter-friendly' : resource.level === 'intermediate' ? 'Intermediate' : 'Advanced',
  );
  const archivedLabel = copy(currentLang, 'مؤرشف', 'Archived');
  const caution = resource.cautionAr && resource.cautionEn
    ? copy(currentLang, resource.cautionAr, resource.cautionEn)
    : '';
  const isRtl = isRTL(currentLang);
  const SaveIcon = saved ? BookmarkCheck : Bookmark;
  const tool = toolForRepository(resource.id);
  const ToolIcon = tool.icon;

  return (
    <article
      data-testid={`repository-${resource.id}`}
      className="flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] font-bold text-stone-500">
              {copy(currentLang, `رقم ${number(currentLang, resource.number)} من القائمة`, `List item ${number(currentLang, resource.number)}`)}
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${LEVEL_TONES[resource.level]}`}>{levelLabel}</span>
            {resource.archived && (
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-800" title={resource.cautionEn}>
                {archivedLabel}
              </span>
            )}
          </div>
          <h3 className="text-base font-black leading-tight text-stone-900">{title}</h3>
          <p className="mt-1 break-all font-mono text-[11px] text-stone-500" title={copy(currentLang, `المصدر المرجعي: ${resource.owner}/${resource.repo}`, `Reference source: ${resource.owner}/${resource.repo}`)}>
            {resource.owner}/{resource.repo} · {copy(currentLang, tool.titleAr, tool.titleEn)}
          </p>
        </div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800" aria-hidden="true">
          <Code2 className="h-5 w-5" />
        </span>
      </div>

      <p className="mt-3 text-sm leading-6 text-stone-700">{description}</p>
      <p className="mt-2 text-xs font-semibold text-amber-800">{copy(currentLang, group.titleAr, group.titleEn)}</p>

      {caution && (
        <p className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-xs leading-5 text-amber-950">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{caution}</span>
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5" aria-label={copy(currentLang, 'وسوم المستودع', 'Repository topics')}>
        {resource.tags.slice(0, 3).map((tag) => (
          <span key={tag} className="rounded-md bg-stone-100 px-2 py-1 text-[10px] text-stone-600">{tag}</span>
        ))}
      </div>

      <div className="mt-auto flex items-center gap-2 pt-4">
        <button
          type="button"
          onClick={() => onOpenTool(resource.id)}
          aria-label={copy(currentLang, `جرّب أداة ${title} داخل الموقع`, `Try the ${title} tool inside the site`)}
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-stone-900 px-3 py-2 text-xs font-black text-white transition hover:bg-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
        >
          <ToolIcon className="h-3.5 w-3.5" aria-hidden="true" /> {copy(currentLang, 'جرّب الأداة', 'Try the tool')}
        </button>
        <button
          type="button"
          onClick={() => onToggleSaved(resource.id)}
          aria-pressed={saved}
          aria-label={saved
            ? copy(currentLang, `أزل ${resource.name} من خطتي`, `Remove ${resource.name} from my plan`)
            : copy(currentLang, `أضف ${resource.name} إلى خطتي`, `Save ${resource.name} to my plan`)}
          title={saved ? copy(currentLang, 'إزالة من خطتي', 'Remove from my plan') : copy(currentLang, 'حفظ في خطتي على هذا الجهاز', 'Save to my plan on this device')}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 ${saved ? 'border-amber-500 bg-amber-100 text-amber-900' : 'border-stone-200 bg-white text-stone-600 hover:border-amber-400 hover:text-amber-800'}`}
        >
          {saved && <span className="sr-only">{copy(currentLang, 'محفوظ', 'Saved')}</span>}
          <SaveIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <span className="sr-only" dir={isRtl ? 'rtl' : 'ltr'}>{resource.id}</span>
    </article>
  );
}

export function DeveloperLevel({ currentLang, onNavigate }: Props) {
  const isRtl = isRTL(currentLang);
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [activePath, setActivePath] = useState<string | null>(null);
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(readSavedResources);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const activeLearningPath = DEVELOPER_LEARNING_PATHS.find((path) => path.id === activePath);

  useEffect(() => {
    try {
      window.localStorage.setItem(DEVELOPER_REPOSITORY_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Saving is optional; the catalogue and filters work without browser storage.
    }
  }, [savedIds]);

  const filteredResources = useMemo(() => {
    const query = normalizeSearch(search);
    return DEVELOPER_REPOSITORIES.filter((resource) => {
      if (groupFilter !== 'all' && resource.group !== groupFilter) return false;
      if (levelFilter !== 'all' && resource.level !== levelFilter) return false;
      if (activeLearningPath && !activeLearningPath.resourceIds.includes(resource.id)) return false;
      if (savedOnly && !savedIds.includes(resource.id)) return false;
      if (!query) return true;
      const haystack = normalizeSearch([
        resource.name,
        resource.owner,
        resource.repo,
        resource.id,
        resource.descriptionAr,
        resource.descriptionEn,
        ...resource.tags,
      ].join(' '));
      return haystack.includes(query);
    });
  }, [activeLearningPath, groupFilter, levelFilter, savedIds, savedOnly, search]);

  const toggleSaved = (id: string) => setSavedIds((current) => current.includes(id)
    ? current.filter((savedId) => savedId !== id)
    : [...current, id]);

  const selectGroup = (group: GroupFilter) => {
    setGroupFilter(group);
    setActivePath(null);
  };

  const selectPath = (pathId: string) => {
    setActivePath(pathId);
    setGroupFilter('all');
    setLevelFilter('all');
    setSavedOnly(false);
    setSearch('');
    document.getElementById('developer-repository-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const savePath = (resourceIds: string[]) => setSavedIds((current) => [...new Set([...current, ...resourceIds])]);
  const resetFilters = () => {
    setSearch('');
    setGroupFilter('all');
    setLevelFilter('all');
    setActivePath(null);
    setSavedOnly(false);
  };

  const groupCounts = useMemo(() => Object.fromEntries(DEVELOPER_RESOURCE_GROUPS.map((group) => [
    group.id,
    DEVELOPER_REPOSITORIES.filter((resource) => resource.group === group.id).length,
  ])) as Record<DeveloperResourceGroupId, number>, []);

  const allCount = number(currentLang, DEVELOPER_REPOSITORIES.length);
  const checkedDate = new Intl.DateTimeFormat(LOCALE_MAP[currentLang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${DEVELOPER_RESOURCE_CHECKED_AT}T00:00:00Z`));

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-9 pb-8" data-testid="developer-level-page">
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-indigo-900/70 bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 px-5 py-8 text-white shadow-xl sm:px-8 sm:py-10 lg:px-12">
        <div className="pointer-events-none absolute -end-16 -top-24 h-72 w-72 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 start-1/4 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-100/10 px-3 py-1.5 text-xs font-bold text-cyan-100">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {copy(currentLang, 'المستوى الجديد · مكتبة المطور الذكي', 'NEXT LEVEL · DEVELOPER RESOURCE HUB')}
            </span>
            <h1 className="mt-4 max-w-4xl text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              {copy(currentLang, 'من أول خطوة إلى بناء أنظمة الذكاء الاصطناعي', 'From first steps to building AI systems')}
            </h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-indigo-100 sm:text-base">
              {copy(currentLang,
                '٤٠ أداة ومصدر داخل الموقع، مرتبة في مسارات قابلة للتطبيق: تعلّم الأساسيات، ابنِ تطبيقاً، ثم جرّب الوكلاء والأتمتة. كل بطاقة تفتح أداة تفاعلية تشتغل في متصفحك مباشرة. ابدأ بمسار واحد فقط.',
                '40 in-site tools and resources, organized into practical paths: learn the foundations, build an application, then explore agents and automation. Each card opens an interactive tool that runs right in your browser. Pick one path.')}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => document.getElementById('developer-learning-paths')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-stone-950 shadow transition hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
              >
                {copy(currentLang, 'اختر مسارك', 'Choose a learning path')} <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('workspace')}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Bot className="h-4 w-4" aria-hidden="true" /> {copy(currentLang, 'افتح مساحة شاهين واسأله عن التنفيذ', 'Ask Shaheen how to build it')}
              </button>
            </div>
            <p className="mt-4 max-w-3xl text-xs leading-5 text-indigo-200/80">
              {copy(currentLang,
                'الترقيم يحافظ على ترتيب قائمتك، وليس تصنيفاً رسمياً أو ترتيباً حياً حسب النجوم. كل بطاقة تفتح أداة تفاعلية داخل الموقع وتشتغل في متصفحك — لا مغادرة لمواقع خارجية ولا تثبيت برامج.',
                'The numbers preserve your supplied list; they are not an official or live star ranking. Each card opens an interactive tool inside the site that runs in your browser — no external navigation and no installs.')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
              <p className="text-3xl font-black text-amber-300">{allCount}</p>
              <p className="mt-1 text-xs font-semibold text-indigo-100">{copy(currentLang, 'أداة وبطاقة في الدليل', 'tools and cards in the guide')}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
              <p className="text-3xl font-black text-cyan-200">{number(currentLang, DEVELOPER_LEARNING_PATHS.length)}</p>
              <p className="mt-1 text-xs font-semibold text-indigo-100">{copy(currentLang, 'مسارات بداية مقترحة', 'suggested starter paths')}</p>
            </div>
            <div className="col-span-2 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur lg:col-span-1">
              <p className="flex items-center gap-2 text-sm font-black text-emerald-200"><Check className="h-4 w-4" />{copy(currentLang, 'حفظ محلي على جهازك', 'Saved locally on this device')}</p>
              <p className="mt-1 text-xs leading-5 text-indigo-100/80">{copy(currentLang, 'خطتك خاصة بهذا المتصفح ولا تحتاج إلى تسجيل دخول.', 'Your plan stays in this browser and does not require an account.')}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="developer-quick-tools-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-indigo-700"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" />{copy(currentLang, 'جرّب على طول', 'TRY IT NOW')}</p>
            <h2 id="developer-quick-tools-title" className="mt-1 text-xl font-black text-stone-900 sm:text-2xl">{copy(currentLang, 'أدوات سريعة داخل الموقع', 'Quick in-site tools')}</h2>
            <p className="mt-1 text-sm text-stone-600">{copy(currentLang, 'اختر أداة وافتحها هنا مباشرة — كلها تشتغل في متصفحك بدون مغادرة الموقع.', 'Pick a tool and open it right here — everything runs in your browser without leaving the site.')}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-900"><Wand2 className="h-3.5 w-3.5" aria-hidden="true" />{copy(currentLang, `${number(currentLang, DEVELOPER_TOOLS.length)} أداة متاحة`, `${number(currentLang, DEVELOPER_TOOLS.length)} tools available`)}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {DEVELOPER_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                aria-label={copy(currentLang, `افتح أداة ${tool.titleAr} داخل الموقع`, `Open the ${tool.titleEn} tool inside the site`)}
                className="group flex items-start gap-2.5 rounded-2xl border border-stone-200 bg-white p-3 text-start shadow-sm transition hover:border-indigo-300 hover:shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700 transition group-hover:bg-indigo-900 group-hover:text-white"><Icon className="h-4.5 w-4.5" aria-hidden="true" /></span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-black text-stone-900">{copy(currentLang, tool.titleAr, tool.titleEn)}</span>
                  <span className="mt-0.5 block text-[11px] leading-4 text-stone-500">{copy(currentLang, tool.blurbAr, tool.blurbEn)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section id="developer-learning-paths" className="scroll-mt-8 space-y-4" aria-labelledby="developer-paths-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-indigo-700">{copy(currentLang, 'خطة عملية', 'PRACTICAL ROUTES')}</p>
            <h2 id="developer-paths-title" className="mt-1 text-2xl font-black text-stone-900 sm:text-3xl">{copy(currentLang, 'اختار طريقك، مش كل الطرق', 'Choose a path, not every path')}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-600">{copy(currentLang, 'كل مسار يربط عدة مستودعات بترتيب يساعدك تتحرك من مفهوم إلى تجربة. زر «استعرض المسار» يرشّح موارده أسفل الصفحة.', 'Each path connects several repositories in an order that moves from concept to practice. “View path” filters its resources below.')}</p>
          </div>
          {savedIds.length > 0 && <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900">{copy(currentLang, `خطتي: ${number(currentLang, savedIds.length)} محفوظ`, `My plan: ${number(currentLang, savedIds.length)} saved`)}</span>}
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {DEVELOPER_LEARNING_PATHS.map((path, index) => {
            const PathIcon = PATH_ICONS[index] || Layers3;
            return (
              <article key={path.id} className="flex flex-col rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-indigo-800">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50"><PathIcon className="h-4.5 w-4.5" aria-hidden="true" /></span>
                  <h3 className="font-black">{copy(currentLang, path.titleAr, path.titleEn)}</h3>
                </div>
                <p className="mt-3 flex-1 text-xs leading-5 text-stone-600">{copy(currentLang, path.summaryAr, path.summaryEn)}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {path.resourceIds.slice(0, 4).map((id) => {
                    const resource = DEVELOPER_REPOSITORIES.find((item) => item.id === id);
                    return resource ? <span key={id} className="rounded-lg bg-stone-100 px-2 py-1 text-[10px] text-stone-600">{resource.name}</span> : null;
                  })}
                  {path.resourceIds.length > 4 && <span className="rounded-lg bg-stone-100 px-2 py-1 text-[10px] text-stone-600">+{number(currentLang, path.resourceIds.length - 4)}</span>}
                </div>
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => selectPath(path.id)} className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-900 px-3 py-2 text-xs font-black text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700">
                    {copy(currentLang, 'استعرض المسار', 'View path')} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => savePath(path.resourceIds)} aria-label={copy(currentLang, `احفظ موارد مسار ${path.titleAr}`, `Save the ${path.titleEn} resources`)} title={copy(currentLang, 'احفظ موارد المسار', 'Save path resources')} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-stone-200 text-stone-600 hover:border-amber-400 hover:text-amber-800">
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="font-black text-stone-900">{copy(currentLang, 'قبل ما تثبّت أو تشغّل أي مشروع', 'Before installing or running a project')}</h2>
          <p className="mt-1 max-w-4xl text-xs leading-5 text-stone-700">{copy(currentLang, 'راجع LICENSE والتوثيق وآخر نشاط واحتياجات التشغيل. لا تضع مفاتيحك أو بياناتك في مستودع، ولا تمنح وكيل متصفح صلاحيات أوسع من اللازم. بعض الأدوات لها قيود أو متطلبات استضافة خاصة.', 'Review the licence, documentation, recent activity, and runtime requirements. Never put secrets in a repository or grant a browser agent more access than necessary. Some tools have special licensing or hosting terms.')}</p>
        </div>
        <span className="shrink-0 rounded-xl border border-amber-200 bg-white px-3 py-2 text-[11px] font-bold text-amber-900">{copy(currentLang, `آخر تحقق من أسماء المستودعات: ${checkedDate}`, `Repository names checked: ${checkedDate}`)}</span>
      </section>

      <section id="developer-repository-catalog" className="scroll-mt-6 space-y-4" aria-labelledby="developer-catalog-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-emerald-700">{copy(currentLang, 'المكتبة', 'THE CATALOG')}</p>
            <h2 id="developer-catalog-title" className="mt-1 text-2xl font-black text-stone-900 sm:text-3xl">{copy(currentLang, 'الأدوات الأربعون', 'The 40 tools')}</h2>
            <p className="mt-2 text-sm text-stone-600">{copy(currentLang, 'ابحث بالاسم أو الموضوع، وفلتر بالمجموعة أو المستوى. احفظ ما تود مراجعته لاحقاً.', 'Search by name or topic, filter by group or suggested level, and save resources to revisit.')}</p>
          </div>
          {activeLearningPath && <button type="button" onClick={resetFilters} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-900 hover:bg-indigo-100"><X className="h-3.5 w-3.5" />{copy(currentLang, `إلغاء مسار: ${activeLearningPath.titleAr}`, `Clear path: ${activeLearningPath.titleEn}`)}</button>}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 lg:grid-cols-[minmax(16rem,1fr)_auto_auto] lg:items-center">
            <label className="relative block">
              <span className="sr-only">{copy(currentLang, 'ابحث في المستودعات', 'Search repositories')}</span>
              <Search className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 ${isRtl ? 'right-3' : 'left-3'}`} aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={copy(currentLang, 'مثال: JavaScript أو agents أو استضافة ذاتية', 'Try JavaScript, agents, or self-hosting')}
                className={`min-h-11 w-full rounded-xl border border-stone-200 bg-stone-50 py-2 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100 ${isRtl ? 'pr-10 pl-3' : 'pl-10 pr-3'}`}
              />
            </label>
            <label className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-700">
              <span>{copy(currentLang, 'المستوى', 'Level')}</span>
              <select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value as LevelFilter)} className="min-h-9 min-w-32 rounded-lg border border-stone-200 bg-white px-2 text-xs outline-none focus:border-indigo-400">
                <option value="all">{copy(currentLang, 'كل المستويات', 'All levels')}</option>
                <option value="beginner">{copy(currentLang, 'مناسب كبداية', 'Starter-friendly')}</option>
                <option value="intermediate">{copy(currentLang, 'متوسط', 'Intermediate')}</option>
                <option value="advanced">{copy(currentLang, 'متقدم', 'Advanced')}</option>
              </select>
            </label>
            <button type="button" onClick={() => setSavedOnly((value) => !value)} aria-pressed={savedOnly} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition ${savedOnly ? 'border-amber-400 bg-amber-100 text-amber-950' : 'border-stone-200 bg-white text-stone-700 hover:border-amber-300'}`}>
              {savedOnly ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              {copy(currentLang, `خطتي المحفوظة (${number(currentLang, savedIds.length)})`, `My saved plan (${number(currentLang, savedIds.length)})`)}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={copy(currentLang, 'فلترة المستودعات حسب المجموعة', 'Filter repositories by group')}>
            <button type="button" onClick={() => selectGroup('all')} aria-pressed={groupFilter === 'all' && !activeLearningPath} className={`min-h-9 rounded-full border px-3 py-1.5 text-xs font-bold transition ${groupFilter === 'all' && !activeLearningPath ? 'border-indigo-900 bg-indigo-900 text-white' : 'border-stone-200 bg-white text-stone-700 hover:border-indigo-300'}`}>
              {copy(currentLang, `الكل (${allCount})`, `All (${allCount})`)}
            </button>
            {DEVELOPER_RESOURCE_GROUPS.map((group) => (
              <button key={group.id} type="button" onClick={() => selectGroup(group.id)} aria-pressed={groupFilter === group.id && !activeLearningPath} className={`min-h-9 rounded-full border px-3 py-1.5 text-xs font-bold transition ${groupFilter === group.id && !activeLearningPath ? 'border-indigo-900 bg-indigo-900 text-white' : 'border-stone-200 bg-white text-stone-700 hover:border-indigo-300'}`}>
                {copy(currentLang, group.titleAr, group.titleEn)} · {number(currentLang, groupCounts[group.id])}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs font-semibold text-stone-500" aria-live="polite">
            {copy(currentLang, `النتائج: ${number(currentLang, filteredResources.length)} من ${allCount}`, `Results: ${number(currentLang, filteredResources.length)} of ${allCount}`)}
            {activeLearningPath ? ` · ${copy(currentLang, activeLearningPath.titleAr, activeLearningPath.titleEn)}` : ''}
          </p>
        </div>

        {filteredResources.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredResources.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} currentLang={currentLang} saved={savedIds.includes(resource.id)} onToggleSaved={toggleSaved} onOpenTool={(id) => setActiveTool(toolForRepository(id).id)} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-10 text-center">
            <p className="font-black text-stone-900">{copy(currentLang, 'مفيش موارد مطابقة للفلتر ده', 'No resources match these filters')}</p>
            <p className="mt-1 text-sm text-stone-500">{copy(currentLang, 'غيّر كلمة البحث أو ألغِ فلتر الخطة المحفوظة.', 'Try another search or clear the saved-plan filter.')}</p>
            <button type="button" onClick={resetFilters} className="mt-4 rounded-xl bg-indigo-900 px-4 py-2.5 text-xs font-black text-white hover:bg-indigo-800">{copy(currentLang, 'إظهار كل الموارد', 'Show all resources')}</button>
          </div>
        )}
      </section>

      <footer className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs leading-6 text-stone-600">
        <p className="font-bold text-stone-800">{copy(currentLang, 'استخدام واعٍ للمصادر', 'Use sources thoughtfully')}</p>
        <p>{copy(currentLang, 'هذه الصفحة أدوات تفاعلية داخل الموقع تعمل في متصفحك مباشرة، مع ذكر المصدر المرجعي لكل بطاقة. الأدوات تعليمية ولا تغني عن مراجعة أي مشروع قبل تثبيته أو تشغيله فعلياً. لا تضع كلمات مرور أو مفاتيح حقيقية داخل أي أداة هنا.', 'This page hosts interactive in-site tools that run directly in your browser, with the reference source noted on each card. The tools are educational and do not replace reviewing any project before actually installing or running it. Never enter real passwords or keys into any tool here.')}</p>
      </footer>

      {activeTool && <ToolModal toolId={activeTool} lang={currentLang} onClose={() => setActiveTool(null)} />}
    </div>
  );
}
