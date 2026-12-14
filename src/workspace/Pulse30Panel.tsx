import React, { useState } from 'react';
import {
  Check, Copy, ExternalLink, Flame, FolderPlus, Loader2, MessageSquare, Radar, Sparkles,
} from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { ShaheenMarkdown } from '../components/ShaheenMarkdown';
import { ExportMenu } from './ExportMenu';
import { saveFile } from './fileStore';
import { safeFileName } from './officeWriters';
import {
  errorKey, pulse30,
  type Pulse30Report, type PulseSourceId, type WsContextFile, type WsSource,
} from './workspaceApi';
import { wsText, type WsKey } from './strings';
import { pickArEn } from '../لغات/localize';

const SOURCE_META: ReadonlyArray<{ id: PulseSourceId; label: string }> = [
  { id: 'reddit', label: 'Reddit' },
  { id: 'hackernews', label: 'Hacker News' },
  { id: 'github', label: 'GitHub' },
  { id: 'polymarket', label: 'Polymarket' },
  { id: 'arxiv', label: 'arXiv' },
  { id: 'devto', label: 'DEV' },
  { id: 'web', label: 'Web & News' },
];

export function Pulse30Panel({
  lang,
  onToChat,
}: {
  lang: SupportedLanguage;
  onToChat: (file: WsContextFile) => void;
}) {
  const w = (k: WsKey) => wsText(lang, k);
  const [topic, setTopic] = useState('');
  const [days, setDays] = useState<7 | 14 | 30>(30);
  const [selectedSources, setSelectedSources] = useState<PulseSourceId[]>(SOURCE_META.map((s) => s.id));
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Pulse30Report | null>(null);
  const [error, setError] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const toggleSource = (id: PulseSourceId) => {
    setSelectedSources((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const executePulse = async (customTopic?: string, customDays?: 7 | 14 | 30) => {
    const target = (customTopic ?? topic).trim();
    if (!target || busy) return;
    if (customTopic !== undefined) setTopic(target);
    if (customDays !== undefined) setDays(customDays);
    setBusy(true);
    setError('');
    setSavedNotice(false);
    try {
      const res = await pulse30({
        topic: target,
        language: lang,
        days: customDays ?? days,
        sources: selectedSources,
      });
      setReport(res);
    } catch (e) {
      setError(w(errorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  const reportSources: WsSource[] = report
    ? report.items.map((it) => ({ title: it.title, url: it.url, snippet: it.snippet }))
    : [];

  const handleCopyPrompt = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.copyPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch { /* ignore */ }
  };

  const handleSaveToFiles = async () => {
    if (!report) return;
    const refs = report.items
      .map((it, idx) => `[${idx + 1}] ${it.title} (${it.community || it.source} — ${it.metricLabel})\n${it.url}`)
      .join('\n\n');
    const content = `${report.briefMarkdown}\n\n---\n\n## Sources (${report.window.days}d)\n\n${refs}`;
    const filename = safeFileName(`pulse30-${report.topic}`, 'md');
    await saveFile(filename, content, 'text/markdown');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSendToChat = () => {
    if (!report) return;
    const refs = report.items
      .slice(0, 15)
      .map((it, idx) => `[${idx + 1}] (${it.community || it.source} | ${it.metricLabel}) ${it.title}\n${it.url}\n${it.snippet}`)
      .join('\n\n');
    onToChat({
      name: safeFileName(`pulse30-${report.topic}`, 'md'),
      text: `${report.briefMarkdown}\n\n---\n\n${refs}`,
    });
  };

  const presets = [
    {
      label: w('pulse30_preset_perfume'),
      query: pickArEn(lang, 'اتجاهات عطور النيش والعود آخر ٣٠ يوم', 'Niche perfume & oud fragrance trends'),
    },
    {
      label: w('pulse30_preset_ingredients'),
      query: 'Ambroxan vs Iso E Super',
    },
    {
      label: w('pulse30_preset_discover'),
      query: pickArEn(lang, 'ما أبرز الأدوات والمشاريع المتصاعدة تقنياً', "What's trending in developer tools"),
    },
  ];

  return (
    <div className="space-y-5" data-testid="ws-pulse30">
      {/* الترويسة وشريط الإدخال */}
      <section className="rounded-2xl border border-[var(--ws-border)] bg-[var(--ws-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-500/15 text-amber-600">
            <Flame className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[var(--ws-ink)]">{w('pulse30_title')}</h2>
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-700" dir="ltr">
                /last30days
              </span>
            </div>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--ws-muted)]">{w('pulse30_sub')}</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void executePulse(); }}
            dir="auto"
            placeholder={w('pulse30_ph')}
            className="flex-1 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-bg)] px-3.5 py-2.5 text-sm text-[var(--ws-ink)] placeholder:text-[var(--ws-muted)] outline-none focus:border-amber-500"
          />
          <button
            type="button"
            disabled={!topic.trim() || busy}
            onClick={() => void executePulse()}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-amber-800 disabled:opacity-50 cursor-pointer"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
            <span>{w('pulse30_run')}</span>
          </button>
        </div>

        {/* النافذة الزمنية + اختيار المنصات */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  days === d
                    ? 'bg-[var(--ws-cta-bg)] text-[var(--ws-cta-ink)]'
                    : 'border border-[var(--ws-border)] bg-[var(--ws-bg)] text-[var(--ws-muted)] hover:text-[var(--ws-ink)]'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SOURCE_META.map((src) => {
              const on = selectedSources.includes(src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => toggleSource(src.id)}
                  dir="ltr"
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    on
                      ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40'
                      : 'border border-[var(--ws-border)] text-[var(--ws-muted)] opacity-60'
                  }`}
                >
                  {src.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* قوالب سريعة */}
        <div className="flex flex-wrap gap-1.5 border-t border-[var(--ws-border)] pt-3">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              disabled={busy}
              onClick={() => void executePulse(p.query)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--ws-border)] bg-[var(--ws-bg)] px-3 py-1 text-[11.5px] text-[var(--ws-ink-soft)] transition hover:bg-[var(--ws-hover)] hover:text-[var(--ws-ink)] cursor-pointer"
            >
              <Sparkles className="h-3 w-3 text-amber-600" />
              <span>{p.label}</span>
            </button>
          ))}
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-[13px] text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {/* مخرجات الرصد */}
      {report && (
        <div className="space-y-4">
          {/* شريط تغطية المصادر */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--ws-surface)] border border-[var(--ws-border)] px-3 py-1 text-[11px] font-mono text-[var(--ws-muted)]" dir="ltr">
              {report.window.from.slice(0, 10)} → {report.window.to.slice(0, 10)} ({report.mode})
            </span>
            {report.sourceStats.map((st) => (
              <span
                key={st.source}
                dir="ltr"
                className={`rounded-full px-2.5 py-1 text-[11px] font-mono ${
                  st.count > 0
                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                    : 'bg-[var(--ws-surface)] text-[var(--ws-muted)] border border-[var(--ws-border)]'
                }`}
              >
                {st.source}: {st.count}
              </span>
            ))}
          </div>

          {/* الإحاطة التنفيذية */}
          <section className="rounded-2xl border border-[var(--ws-border)] bg-[var(--ws-surface)] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ws-border)] pb-2.5">
              <h3 className="text-sm font-bold text-[var(--ws-ink)]">{w('pulse30_brief')}</h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveToFiles()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-bg)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ws-ink)] hover:bg-[var(--ws-hover)] cursor-pointer"
                >
                  {savedNotice ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <FolderPlus className="h-3.5 w-3.5" />}
                  <span>{savedNotice ? w('saved') : w('pulse30_save_file')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSendToChat}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>{w('to_chat')}</span>
                </button>
                <ExportMenu markdown={report.briefMarkdown} lang={lang} compact />
              </div>
            </div>

            <div className="text-[13.5px] leading-relaxed">
              <ShaheenMarkdown text={report.briefMarkdown} variant="workspace" sources={reportSources} />
            </div>
          </section>

          {/* برومبت المتابعة + مسارات استكشاف تالية */}
          <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300">{w('pulse30_prompt')}</span>
              <button
                type="button"
                onClick={() => void handleCopyPrompt()}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-[var(--ws-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ws-ink)] cursor-pointer"
              >
                {copiedPrompt ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{copiedPrompt ? w('copied') : w('copy')}</span>
              </button>
            </div>
            <p className="text-[12.5px] text-[var(--ws-ink)]" dir="auto">{report.copyPrompt}</p>

            {report.followUps.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {report.followUps.map((cmd) => {
                  const cleanCmdTopic = cmd.replace(/^(?:\/last30days|\/نبض30)\s+/i, '').replace(/\s+--days\s+\d+$/i, '');
                  const subDays = /--days\s+14/i.test(cmd) ? 14 : 30;
                  return (
                    <button
                      key={cmd}
                      type="button"
                      disabled={busy}
                      onClick={() => void executePulse(cleanCmdTopic, subDays)}
                      dir="auto"
                      className="rounded-full border border-[var(--ws-border)] bg-[var(--ws-bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--ws-ink-soft)] hover:bg-[var(--ws-hover)] cursor-pointer"
                    >
                      {cmd}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* قائمة الإشارات المفصّلة */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--ws-ink)]">
              {w('pulse30_signals')} ({report.items.length})
            </h3>
            {report.items.length === 0 ? (
              <p className="text-sm text-[var(--ws-muted)]">{w('no_results')}</p>
            ) : (
              <ol className="grid gap-2.5 sm:grid-cols-2">
                {report.items.map((it, i) => (
                  <li key={it.id} className="rounded-2xl border border-[var(--ws-border)] bg-[var(--ws-surface)] p-3.5 flex flex-col justify-between gap-2">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                        <span className="font-semibold text-amber-700 dark:text-amber-400" dir="ltr">
                          [{i + 1}] {it.community || it.source}
                        </span>
                        <span className="rounded-md bg-[var(--ws-hover)] px-2 py-0.5 font-mono text-[var(--ws-ink)]" dir="ltr">
                          {it.metricLabel} · {it.score}/100
                        </span>
                      </div>
                      <a
                        href={it.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        dir="auto"
                        className="inline-flex items-start gap-1 text-[13px] font-bold text-[var(--ws-ink)] hover:underline"
                      >
                        <span>{it.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 mt-0.5 opacity-60" />
                      </a>
                      {it.quote ? (
                        <blockquote className="border-s-2 border-amber-500 ps-2.5 text-[12px] italic text-[var(--ws-ink-soft)]" dir="auto">
                          «{it.quote}»
                        </blockquote>
                      ) : (
                        it.snippet && <p className="text-[12px] text-[var(--ws-muted)] line-clamp-3" dir="auto">{it.snippet}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-[var(--ws-muted)] pt-1 border-t border-[var(--ws-border)]" dir="ltr">
                      <span>{it.author || it.source}</span>
                      <span>{it.ageDays !== null ? `${it.ageDays}d` : 'live'}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
