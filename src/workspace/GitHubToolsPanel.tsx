import React, { useMemo, useState } from 'react';
import { Check, Clipboard, ExternalLink, Github, Send } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { GITHUB_TOOL_PROJECTS, githubToolProjectMarkdown, type GitHubToolProject } from '../data/githubToolProjects';
import type { WsContextFile } from './workspaceApi';

const LABELS = {
  ar: {
    title: 'مهارات وأدوات GitHub',
    intro: 'راجعت المشاريع واحدًا واحدًا. هنا حالة كل مشروع، ما الذي يمكن أن يضيفه، وطريقة تثبيته الرسمية لوكيلك المحلي.',
    caveat: 'إضافة المشروع هنا لا تثبّته ولا تشغّله على السيرفر. المهارات التي تحتاج برامج سطح مكتب أو مفاتيح محلية تظل خارج شاهين إلى أن تتوفر وصلة آمنة ومدعومة.',
    search: 'ابحث بالاسم أو الوصف أو التصنيف', all: 'كل التصنيفات', allStatuses: 'كل الحالات', integrated: 'مدمج في شاهين', external: 'غير مدمج', unavailable: 'الرابط غير متاح',
    open: 'المستودع', install: 'أمر التثبيت', noCommand: 'لا يوجد أمر موحد؛ راجع صفحة الإصدارات', copy: 'نسخ الأمر', copied: 'اتنسخ الأمر', copyFailed: 'تعذر النسخ — حدّد الأمر وانسخه يدويًا', attach: 'أرفق ملخصًا للمحادثة', source: 'الأوامر والاعتمادات تتغير؛ راجع README الرسمي قبل التثبيت.',
    count: (ready: number, total: number) => `${ready} مدمج · ${total - ready} مرجع خارجي`,
  },
  en: {
    title: 'GitHub skills & tools',
    intro: 'I reviewed these projects one by one. See each integration status, what it can add, and the upstream install route for a local agent.',
    caveat: 'Listing a project here does not install it or run it on Shahin’s server. Skills requiring desktop software or local credentials remain external until a safe, supported connection exists.',
    search: 'Search by name, description, or category', all: 'All categories', allStatuses: 'All statuses', integrated: 'Integrated in Shahin', external: 'Not integrated', unavailable: 'Repository unavailable',
    open: 'Repository', install: 'Install command', noCommand: 'No universal command; see Releases', copy: 'Copy command', copied: 'Command copied', copyFailed: 'Copy failed — select and copy the command manually', attach: 'Attach research note', source: 'Commands and requirements can change; check the official README before installing.',
    count: (ready: number, total: number) => `${ready} integrated · ${total - ready} external references`,
  },
} as const;

function labels(lang: SupportedLanguage) {
  return lang === 'ar' ? LABELS.ar : LABELS.en;
}

export function GitHubToolsPanel({ lang, onUseInChat }: { lang: SupportedLanguage; onUseInChat: (file: WsContextFile) => void }) {
  const t = labels(lang);
  const isArabic = lang === 'ar';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState('');
  const categories = useMemo(() => [...new Set(GITHUB_TOOL_PROJECTS.map((project) => project.category))], []);
  const visible = useMemo(() => GITHUB_TOOL_PROJECTS.filter((project) => {
    const text = `${project.name} ${project.repo} ${project.category} ${project.summary.en} ${project.summary.ar}`.toLowerCase();
    return (!query.trim() || text.includes(query.trim().toLowerCase()))
      && (!category || category === project.category)
      && (!status || status === project.status);
  }), [query, category, status]);
  const integratedCount = GITHUB_TOOL_PROJECTS.filter((project) => project.status === 'integrated').length;

  const useProject = (project: GitHubToolProject) => {
    const body = githubToolProjectMarkdown(project);
    onUseInChat({ name: `${project.id}-research.md`, text: body });
  };

  const copyInstall = async (project: GitHubToolProject) => {
    if (!project.install) return;
    try {
      await navigator.clipboard.writeText(project.install);
      setCopied(project.id);
      window.setTimeout(() => setCopied((current) => current === project.id ? '' : current), 1800);
    } catch {
      setCopied(`failed:${project.id}`);
      window.setTimeout(() => setCopied((current) => current === `failed:${project.id}` ? '' : current), 3000);
    }
  };

  const field = 'min-w-0 rounded-xl border border-stone-200 bg-white px-3 py-2 text-[12px] text-stone-800 outline-none focus:border-violet-500';
  const button = 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-[11px] font-bold text-stone-700 hover:border-violet-400 cursor-pointer';

  return (
    <section className="space-y-4" data-testid="ws-github-tools">
      <header className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-violet-950 p-5 text-white">
        <div className="flex items-start gap-3">
          <Github className="mt-1 h-6 w-6 shrink-0 text-violet-300" />
          <div>
            <h2 className="text-lg font-black">{t.title}</h2>
            <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-slate-200">{t.intro}</p>
            <p className="mt-2 max-w-3xl rounded-xl border border-amber-200/20 bg-amber-100/10 px-3 py-2 text-[11px] leading-relaxed text-amber-100">{t.caveat}</p>
            <p className="mt-2 text-[11px] font-bold text-violet-200">{t.count(integratedCount, GITHUB_TOOL_PROJECTS.length)}</p>
          </div>
        </div>
      </header>

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px_160px]">
        <input aria-label={t.search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} maxLength={120} className={field} />
        <select aria-label={t.all} value={category} onChange={(event) => setCategory(event.target.value)} className={field}>
          <option value="">{t.all}</option>
          {categories.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select aria-label={t.allStatuses} value={status} onChange={(event) => setStatus(event.target.value)} className={field}>
          <option value="">{t.allStatuses}</option>
          <option value="integrated">{t.integrated}</option>
          <option value="external">{t.external}</option>
          <option value="unavailable">{t.unavailable}</option>
        </select>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        {visible.map((project) => {
          const repoUrl = `https://github.com/${project.repo}`;
          const projectStatus = project.status === 'integrated' ? t.integrated : project.status === 'unavailable' ? t.unavailable : t.external;
          const copiedThis = copied === project.id;
          const failedThis = copied === `failed:${project.id}`;
          return (
            <article key={project.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm" data-project-id={project.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700">{project.category} · {project.repo}</p>
                  <h3 className="mt-1 truncate text-base font-black text-stone-900">{project.name}</h3>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${project.status === 'integrated' ? 'bg-emerald-100 text-emerald-800' : project.status === 'unavailable' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-900'}`}>
                  {projectStatus}
                </span>
              </div>

              <p className="text-[12px] leading-relaxed text-stone-700">{isArabic ? project.summary.ar : project.summary.en}</p>
              <p className="rounded-xl bg-stone-50 px-3 py-2 text-[11px] leading-relaxed text-stone-600">{isArabic ? project.integration.ar : project.integration.en}</p>

              {project.install ? <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-stone-500">{t.install}</p>
                  <button type="button" onClick={() => void copyInstall(project)} className={button} aria-label={`${t.copy}: ${project.name}`}>
                    {copiedThis ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Clipboard className="h-3.5 w-3.5" />}
                    {copiedThis ? t.copied : t.copy}
                  </button>
                </div>
                <pre dir="ltr" className="max-h-28 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-950 p-3 text-[10px] leading-relaxed text-slate-100"><code>{project.install}</code></pre>
                <p role={failedThis ? 'alert' : undefined} className={`text-[10px] leading-relaxed ${failedThis ? 'text-rose-700' : 'text-stone-500'}`}>
                  {failedThis ? t.copyFailed : isArabic ? project.installNote.ar : project.installNote.en}
                </p>
              </div> : <p className="rounded-xl border border-dashed border-stone-300 px-3 py-2 text-[11px] text-stone-500">{t.noCommand} · {isArabic ? project.installNote.ar : project.installNote.en}</p>}

              <div className="mt-auto flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                <a href={repoUrl} target="_blank" rel="noopener noreferrer" className={button}><ExternalLink className="h-3.5 w-3.5" />{t.open}</a>
                <button type="button" onClick={() => useProject(project)} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-800 px-3 py-2 text-[11px] font-bold text-white hover:bg-violet-900 cursor-pointer"><Send className="h-3.5 w-3.5" />{t.attach}</button>
              </div>
            </article>
          );
        })}
      </div>
      {!visible.length && <p className="rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">{isArabic ? 'مفيش نتائج مطابقة.' : 'No matching projects.'}</p>}
      <p className="text-[10px] leading-relaxed text-stone-500">{t.source}</p>
    </section>
  );
}
