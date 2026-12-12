import { formatLocalizedNumber } from '../لغات/numerals';
import React, { useEffect, useRef, useState } from 'react';
import type { SupportedLanguage } from '../types/i18n';
import type { AgentReport } from '../types/agent';
import { validAgentReport } from '../types/agent';
import { useShaheenAgent } from '../hooks/useShaheenAgent';
import { useShaheenChat } from '../hooks/useShaheenChat';
import { isStaticHosting, requestApi } from '../utils/api';

export function ShaheenAgentPanel({ language }: { language: SupportedLanguage }) {
  const ar = language === 'ar';
  const { agent, documents, update } = useShaheenAgent();
  const { isLoading, cancelRequest } = useShaheenChat();
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [searchAvailable, setSearchAvailable] = useState(false);
  const [imageAvailable, setImageAvailable] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isStaticHosting) return;
    const controller = new AbortController();
    requestApi<{ tools: string[] }>('/api/agent/capabilities', { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) { setSearchAvailable(Array.isArray(data.tools) && data.tools.includes('web_search')); setImageAvailable(Array.isArray(data.tools) && data.tools.includes('generate_image')); } })
      .catch(() => { /* Search stays disabled if capabilities cannot be verified. */ });
    return () => controller.abort();
  }, []);
  return <details className="shrink-0 rounded-xl border border-amber-200 bg-amber-50 p-2 text-xs text-stone-900">
    <summary className="cursor-pointer font-bold">{ar ? 'أدوات شاهين · وضع الوكيل' : 'Shahin tools · Agent mode'}{agent ? ' ●' : ''}</summary>
    <div className="mt-2 max-h-52 overflow-y-auto space-y-2">
      <label className="flex gap-2 items-center"><input type="checkbox" checked={agent} disabled={isStaticHosting || isLoading || reading}
        onChange={(event) => update({ agent: event.target.checked })} />
        {ar ? 'تفعيل تنفيذ الأدوات (حتى 5 طلبات ذكاء اصطناعي للمهمة)' : 'Enable tools (up to 5 AI requests per task)'}</label>
      <p>{ar ? 'شاهين يختار الأدوات تلقائياً عند الحاجة: بحث ويب، قراءة المصادر، تحليل ومقارنة، حسابات، ملفات، ومواد خام. لا ينفّذ أوامر نظام ولا يغيّر حسابات أو مستودعات.'
        : 'Shaheen chooses tools automatically when needed: web research, source reading, analysis, comparisons, calculations, files and material lookup. No shell commands, account access or repository edits.'}</p>
      <p>{ar ? 'شاهين يقدر ينشئ صورة أو يعدل صورة مرفقة من نفس المحادثة، ويعرض الناتج هنا. تظل الصور المولدة مؤقتة في الجلسة ولا تُحفظ في سجل المتصفح.' : 'Shaheen can generate or edit an attached image in this chat. Generated image bytes stay in the current session and are not saved into browser chat history.'}</p>
      <p>{ar ? 'المرفقات تُرسل لسيرفر الموقع ولمزوّد الذكاء الاصطناعي عند قراءتها. لا ترفع مفاتيح أو بيانات سرية؛ المرفقات نفسها لا تُحفظ تلقائياً، لكن مقتطفاتها في الردود والتقارير قد تُحفظ مع المحادثة.'
        : 'Attachments go to this server and, when read, the AI provider. Do not upload secrets. Attachments are not automatically stored, but excerpts in replies and reports may be saved in chat history.'}</p>
      {agent && <>
        <input ref={input} type="file" className="hidden" accept=".txt,.md,.json,.csv" multiple onChange={async (event) => {
          const files = [...(event.currentTarget.files || [])];
          event.currentTarget.value = '';
          setError(''); setReading(true);
          try {
            if (files.length + documents.length > 3 || files.some((file) => file.size > 48000 || !/\.(txt|md|json|csv)$/i.test(file.name))) throw new Error();
            const next = [...documents, ...await Promise.all(files.map(async (file) => ({ name: file.name, text: await file.text() })))];
            if (next.some((doc) => !doc.text.trim() || doc.name.length > 120 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(doc.text)) || next.reduce((n, doc) => n + doc.text.length, 0) > 12000) throw new Error();
            update({ documents: next });
          } catch { setError(ar ? 'حتى 3 ملفات نصية غير فارغة، بإجمالي 12000 حرف. PDF والصور غير مدعومة حالياً.' : 'Up to 3 nonempty text files, 12000 characters total. PDF and images are not currently supported.'); }
          finally { setReading(false); }
        }} />
        <button type="button" className="rounded-lg border border-stone-400 px-2 py-1 disabled:opacity-50" disabled={isLoading || reading}
          onClick={() => input.current?.click()}>{ar ? 'إرفاق ملف نصي' : 'Attach text file'}</button>
        {documents.map((doc, index) => <div key={`${index}-${doc.name}`} className="flex items-center gap-2 break-all">
          <span>{doc.name} ({formatLocalizedNumber(language, doc.text.length)})</span><button type="button" disabled={isLoading || reading} onClick={() => update({ documents: documents.filter((_, i) => i !== index) })}
            aria-label={ar ? `إزالة ${doc.name}` : `Remove ${doc.name}`}>×</button></div>)}
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-[11px] text-emerald-900">
          {searchAvailable
            ? (ar ? 'البحث المباشر وقراءة صفحات الويب متاحان تلقائياً عند الحاجة، بدون مفتاح بحث إضافي. عبارات البحث تُرسل إلى مصادر بحث عامة.' : 'Live web search and page reading are used automatically when needed, with no extra search API key. Search terms are sent to public search sources.')
            : (ar ? 'البحث المباشر غير متاح من الخادم حالياً.' : 'Live web search is currently unavailable from the server.')}
        </p>
        <div className="rounded-lg border border-stone-200 bg-white p-2 text-[11px] text-stone-700 space-y-1">
          <p>{searchAvailable
            ? (ar ? 'البحث المباشر وقراءة صفحات الويب متاحان تلقائياً عند الحاجة، بدون مفتاح بحث إضافي.' : 'Live web search and page reading are available automatically, without an extra search key.')
            : (ar ? 'البحث المباشر غير متاح من الخادم حالياً.' : 'Live web search is currently unavailable from the server.')}</p>
          <p>{imageAvailable
            ? (ar ? 'إنشاء الصور وتعديل المرفقات متاحان من محرّك الصور المهيأ.' : 'Image generation and attachment editing are available from the configured image engine.')
            : (ar ? 'إنشاء الصور بالوكيل يتطلب تهيئة محرّك الصور على الخادم.' : 'Agent image generation requires the image engine to be configured on the server.')}</p>
        </div>
      </>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {isLoading && <button type="button" onClick={cancelRequest} className="rounded-lg border border-red-600 px-2 py-1 text-red-800">{ar ? 'إيقاف الطلب' : 'Stop request'}</button>}
      {isStaticHosting && <p>{ar ? 'نسخة Pages لا تشغّل الوكيل؛ يلزم سيرفر ومزوّد متاح.' : 'Pages cannot run the agent; a server and available AI provider are required.'}</p>}
    </div>
  </details>;
}

export function ShaheenAgentReport({ report, language }: { report?: AgentReport; language: SupportedLanguage }) {
  if (!report || !validAgentReport(report)) return null;
  const ar = language === 'ar';
  return <div className="mt-2 space-y-2 text-xs text-stone-700">
    <details className="rounded-lg border border-stone-200 p-2"><summary className="cursor-pointer">{ar ? 'سجل الأدوات المنفّذة' : 'Tool execution log'} ({formatLocalizedNumber(language, report.steps.length)})</summary>
      {report.steps.length === 0 && <p>{ar ? 'رد بدون استدعاء أدوات' : 'Answered without tool calls'}</p>}
      <ol>{report.steps.map((step, index) => <li key={index}>{step.status === 'completed' ? '✓' : '✕'} {step.tool} — {step.status}</li>)}</ol>
    </details>
    {report.images?.map((image, index) => <figure key={index} className="max-w-xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <img src={image.dataUrl} alt={image.prompt} loading="lazy" decoding="async" className="block max-h-[560px] w-full object-contain bg-stone-50" />
      <figcaption className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs text-stone-600">
        <span className="min-w-0 flex-1">{ar ? 'صورة أنشأها شاهين' : 'Image created by Shaheen'}{image.mode === 'edit' ? (ar ? ' · تعديل' : ' · edited') : ''}</span>
        <a href={image.dataUrl} download={`sham-shaheen-image-${index + 1}.png`} className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3 py-2 font-semibold text-stone-800 hover:bg-stone-50">
          <icon name="download" />{ar ? 'تنزيل الصورة' : 'Download image'}
        </a>
      </figcaption>
    </figure>)}
    {report.artifacts.map((artifact) => <button key={artifact.name} type="button" className="block rounded-lg border border-amber-400 bg-amber-50 px-3 py-2" onClick={() => {
      // Explicit user click is the only operation which creates a local download.
      // Force text/plain + attachment filename; never render/execute model content.
      const url = URL.createObjectURL(new Blob([artifact.content], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a'); link.href = url; link.download = artifact.name;
      document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}>{ar ? 'تنزيل الملف المُجهّز' : 'Download prepared file'}: {artifact.name}</button>)}
  </div>;
}
