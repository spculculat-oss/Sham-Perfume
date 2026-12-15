import React, { useEffect, useRef, useState } from 'react';
import { Download, Eye, FileCode, ImageIcon, Loader2, MessageSquare, Trash2, Upload, Wand2, X } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { ShaheenMarkdown } from '../components/ShaheenMarkdown';
import { LocalizedNumberInput } from '../components/LocalizedNumberInput';
import { deleteFile, getFile, humanSize, listFiles, MAX_FILE_BYTES, onFilesChanged, saveFile, type WsFileMeta } from './fileStore';
import { fileText, isTextLike } from './fileText';
import { downloadBlob } from './officeWriters';
import { PreviewFrame } from './CodeCard';
import { runnableOf, type Runnable } from './codeBlocks';
import { mediaTicket, processWorkspaceMedia, type MediaOperation, type WsContextFile } from './workspaceApi';
import { wsText, type WsKey } from './strings';

type Shown = { meta: WsFileMeta; url?: string; text?: string; html?: string };
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v']);
const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'wma']);
const mediaExtension = (name: string) => name.split('.').pop()?.toLowerCase() || '';
const isVideoMedia = (file: WsFileMeta) => VIDEO_EXTENSIONS.has(mediaExtension(file.name));
const isAudioMedia = (file: WsFileMeta) => AUDIO_EXTENSIONS.has(mediaExtension(file.name));
const mediaMime = (extension: string) => ({ mp4: 'video/mp4', mov: 'video/quicktime', mkv: 'video/x-matroska', webm: 'video/webm', avi: 'video/x-msvideo', m4v: 'video/x-m4v', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/opus', wma: 'audio/x-ms-wma' } as Record<string, string>)[extension] || 'application/octet-stream';

/** «ملفاتي»: upload, preview, download and delete; send a file's text to the chat, a code file to the editor. */
export function FilesPanel({ lang, onUseInChat, onOpenCode, onEditImage, mediaEnabled = false }: {
  lang: SupportedLanguage; onUseInChat: (file: WsContextFile) => void; onOpenCode: (lang: Runnable, code: string) => void; onEditImage: (blob: Blob) => void; mediaEnabled?: boolean;
}) {
  const w = (k: WsKey) => wsText(lang, k);
  const [files, setFiles] = useState<WsFileMeta[]>([]);
  const [shown, setShown] = useState<Shown | null>(null);
  const [note, setNote] = useState('');
  const [mediaTarget, setMediaTarget] = useState<WsFileMeta | null>(null);
  const [mediaOperation, setMediaOperation] = useState<MediaOperation>('probe');
  const [mediaStart, setMediaStart] = useState(0);
  const [mediaEnd, setMediaEnd] = useState(10);
  const [mediaPreset, setMediaPreset] = useState('reels');
  const [mediaBusy, setMediaBusy] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const mediaAbort = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => mediaAbort.current?.abort(), []);
  useEffect(() => {
    let alive = true;
    const refresh = () => { void listFiles().then((list) => { if (alive) setFiles(list); }); };
    refresh();
    const off = onFilesChanged(refresh);
    return () => { alive = false; off(); };
  }, []);
  useEffect(() => () => { if (shown?.url) URL.revokeObjectURL(shown.url); }, [shown]);

  const upload = async (list: FileList | null) => {
    if (!list) return;
    setNote('');
    for (const f of Array.from(list)) {
      if (f.size > MAX_FILE_BYTES) { setNote(`${f.name}: ${w('too_big')}`); continue; }
      await saveFile(f.name, f, f.type).catch(() => setNote(w('failed')));
    }
    if (input.current) input.current.value = '';
  };
  const show = async (meta: WsFileMeta) => {
    const file = await getFile(meta.id);
    if (!file) return;
    if (meta.type.startsWith('image/') || meta.type === 'application/pdf' || meta.type.startsWith('audio/') || meta.type.startsWith('video/')) { setShown({ meta, url: URL.createObjectURL(file.blob) }); return; }
    if (meta.type === 'text/html' || /\.html?$/i.test(meta.name)) { setShown({ meta, html: await file.blob.text() }); return; }
    const text = await fileText(file.blob, meta.name);
    setShown({ meta, text: text || w('no_text') });
  };
  const use = async (meta: WsFileMeta) => {
    const file = await getFile(meta.id);
    if (!file) return;
    const text = await fileText(file.blob, meta.name);
    if (!text.trim()) { setNote(`${meta.name}: ${w('no_text')}`); return; }
    onUseInChat({ name: meta.name, text });
  };
  const download = async (meta: WsFileMeta) => { const file = await getFile(meta.id); if (file) downloadBlob(file.blob, meta.name); };
  const codeLang = (name: string) => runnableOf(name.split('.').pop() || '');
  const closeMedia = () => { mediaAbort.current?.abort(); mediaAbort.current = null; setMediaTarget(null); setMediaError(''); };
  const openMedia = (meta: WsFileMeta) => {
    setMediaTarget(meta);
    setMediaOperation('probe');
    setMediaStart(0);
    setMediaEnd(10);
    setMediaPreset('reels');
    setMediaError('');
  };
  const runMedia = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!mediaTarget || mediaBusy) return;
    const file = await getFile(mediaTarget.id);
    if (!file) { setMediaError(w('media_error')); return; }
    const extension = mediaExtension(mediaTarget.name);
    let options: Record<string, number | string> = {};
    if (mediaOperation === 'trim') {
      const startSeconds = mediaStart;
      const endSeconds = mediaEnd;
      if (!Number.isFinite(startSeconds) || !Number.isFinite(endSeconds) || startSeconds < 0 || endSeconds <= startSeconds) {
        setMediaError(w('media_error'));
        return;
      }
      options = { startSeconds, endSeconds };
    } else if (mediaOperation === 'compress') options = { preset: mediaPreset };
    const controller = new AbortController();
    mediaAbort.current = controller;
    setMediaBusy(true);
    setMediaError('');
    setNote('');
    try {
      const ticket = await mediaTicket(mediaOperation, controller.signal);
      const result = await processWorkspaceMedia(ticket, mediaOperation, file.blob, extension, options, controller.signal);
      const stem = mediaTarget.name.replace(/\.[^.]+$/, '').slice(0, 90) || 'media';
      if (result.kind === 'probe') {
        const text = JSON.stringify(result.data, null, 2);
        const saved = await saveFile(`${stem}_info.json`, text, 'application/json');
        setShown({ meta: saved, text });
      } else {
        const saved = await saveFile(`${stem}_processed.${result.extension}`, result.blob, mediaMime(result.extension));
        setShown({ meta: saved, url: URL.createObjectURL(result.blob) });
      }
      setNote(w('media_done'));
      setMediaTarget(null);
    } catch {
      if (!controller.signal.aborted) setMediaError(w('media_error'));
    } finally {
      if (mediaAbort.current === controller) mediaAbort.current = null;
      setMediaBusy(false);
    }
  };

  return (
    <div className="space-y-3" data-testid="ws-files">
      <div className="flex flex-wrap items-center gap-2">
        <input ref={input} type="file" multiple className="hidden" onChange={(e) => { void upload(e.target.files); }} />
        <button type="button" onClick={() => input.current?.click()} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-800 px-4 py-2 text-sm font-black text-white cursor-pointer"><Upload className="h-4 w-4" />{w('upload')}</button>
        <p className="text-[11px] text-stone-500 flex-1 min-w-[200px]">{w(mediaEnabled ? 'media_note' : 'files_note')}</p>
      </div>
      {note && <p className={`rounded-xl p-2.5 text-[12px] ${note === w('media_done') ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>{note}</p>}
      {!files.length && <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">{w('empty_files')}</p>}
      <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
        {files.map((f) => {
          const code = codeLang(f.name);
          return (
            <li key={f.id} className="flex flex-wrap items-center gap-2 p-2.5">
              <span className="text-lg" aria-hidden>{f.type.startsWith('image/') ? '🖼️' : f.type === 'application/pdf' ? '📕' : /sheet|xlsx|csv/.test(f.type + f.name) ? '📊' : /presentation|pptx/.test(f.type + f.name) ? '📽️' : /word|docx/.test(f.type + f.name) ? '📘' : code ? '💻' : '📄'}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-stone-800" dir="auto">{f.name}</p>
                <p className="text-[10.5px] text-stone-400" dir="ltr">{humanSize(f.size)} · {new Date(f.created).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : undefined)}</p>
              </div>
              <button type="button" title={w('preview')} aria-label={w('preview')} onClick={() => { void show(f); }} className="rounded-lg border border-stone-200 p-1.5 text-stone-700 cursor-pointer"><Eye className="h-3.5 w-3.5" /></button>
              {mediaEnabled && (isVideoMedia(f) || isAudioMedia(f)) && <button type="button" title={w('media_button')} aria-label={w('media_button')} onClick={() => openMedia(f)} className="rounded-lg border border-amber-300 bg-amber-50 p-1.5 text-amber-800 cursor-pointer"><Wand2 className="h-3.5 w-3.5" /></button>}
              {(isTextLike(f.name, f.type) || /\.(pdf|docx|pptx|xlsx)$/i.test(f.name)) && <button type="button" title={w('use_in_chat')} aria-label={w('use_in_chat')} onClick={() => { void use(f); }} className="rounded-lg border border-stone-200 p-1.5 text-stone-700 cursor-pointer"><MessageSquare className="h-3.5 w-3.5" /></button>}
              {code && <button type="button" title={w('open_editor')} aria-label={w('open_editor')} onClick={() => { void getFile(f.id).then(async (x) => { if (x) onOpenCode(code, await x.blob.text()); }); }} className="rounded-lg border border-stone-200 p-1.5 text-stone-700 cursor-pointer"><FileCode className="h-3.5 w-3.5" /></button>}
              {f.type.startsWith('image/') && <button type="button" title={w('tab_images')} aria-label={w('tab_images')} onClick={() => { void getFile(f.id).then((x) => { if (x) onEditImage(x.blob); }); }} className="rounded-lg border border-stone-200 p-1.5 text-stone-700 cursor-pointer"><ImageIcon className="h-3.5 w-3.5" /></button>}
              <button type="button" title={w('download')} aria-label={w('download')} onClick={() => { void download(f); }} className="rounded-lg border border-stone-200 p-1.5 text-stone-700 cursor-pointer"><Download className="h-3.5 w-3.5" /></button>
              <button type="button" title={w('delete')} aria-label={w('delete')} onClick={() => { if (shown?.meta.id === f.id) setShown(null); void deleteFile(f.id); }} className="rounded-lg border border-rose-200 p-1.5 text-rose-700 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          );
        })}
      </ul>
      {mediaTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeMedia(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="ws-media-title" className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-4 shadow-2xl">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <h3 id="ws-media-title" className="font-black text-stone-900">{w('media_title')}</h3>
                <p className="truncate text-xs text-stone-500" dir="auto">{mediaTarget.name}</p>
              </div>
              <button type="button" onClick={closeMedia} aria-label={w('close')} className="rounded-lg border border-stone-200 p-1.5 cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <p className="rounded-xl bg-amber-50 p-2.5 text-xs leading-5 text-amber-950">{w('media_note')}</p>
            <form onSubmit={(event) => { void runMedia(event); }} className="space-y-3">
              <label className="block space-y-1 text-sm font-bold text-stone-700">
                <span>{w('media_operation')}</span>
                <select value={mediaOperation} onChange={(event) => setMediaOperation(event.target.value as MediaOperation)} disabled={mediaBusy} className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-normal">
                  <option value="probe">{w('media_probe')}</option>
                  <option value="trim">{w('media_trim')}</option>
                  {isVideoMedia(mediaTarget) && <option value="compress">{w('media_compress')}</option>}
                  {isAudioMedia(mediaTarget) && <option value="normalize-audio">{w('media_normalize')}</option>}
                </select>
              </label>
              {mediaOperation === 'trim' && <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-sm font-bold text-stone-700"><span>{w('media_start')}</span><LocalizedNumberInput lang={lang} value={mediaStart} min={0} disabled={mediaBusy} onValue={setMediaStart} className="w-full rounded-xl border border-stone-300 px-3 py-2 font-normal" ariaLabel={w('media_start')} /></label>
                <label className="space-y-1 text-sm font-bold text-stone-700"><span>{w('media_end')}</span><LocalizedNumberInput lang={lang} value={mediaEnd} min={0.1} disabled={mediaBusy} onValue={setMediaEnd} className="w-full rounded-xl border border-stone-300 px-3 py-2 font-normal" ariaLabel={w('media_end')} /></label>
              </div>}
              {mediaOperation === 'compress' && <label className="block space-y-1 text-sm font-bold text-stone-700">
                <span>{w('media_preset')}</span>
                <select value={mediaPreset} onChange={(event) => setMediaPreset(event.target.value)} disabled={mediaBusy} className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-normal">
                  <option value="reels">Instagram Reels</option><option value="shorts">YouTube Shorts</option><option value="tiktok">TikTok</option><option value="youtube">YouTube</option>
                </select>
              </label>}
              {mediaError && <p role="alert" className="rounded-xl bg-rose-50 p-2.5 text-sm text-rose-900">{mediaError}</p>}
              {mediaBusy && <p role="status" className="flex items-center gap-2 text-xs text-stone-600"><Loader2 className="h-4 w-4 animate-spin" />{w('media_working')}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={closeMedia} className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-bold text-stone-700 cursor-pointer">{w('close')}</button>
                <button type="submit" disabled={mediaBusy} className="inline-flex items-center gap-2 rounded-xl bg-amber-800 px-4 py-2 text-sm font-black text-white disabled:opacity-50 cursor-pointer">
                  {mediaBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}{w('media_process')}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {shown && (
        <div className="rounded-2xl border border-stone-300 bg-white p-3 space-y-2">
          <div className="flex items-center gap-2">
            <p className="flex-1 truncate font-bold text-stone-800" dir="auto">{shown.meta.name}</p>
            <button type="button" onClick={() => setShown(null)} aria-label={w('close')} className="rounded-lg border border-stone-200 p-1 cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
          {shown.url && shown.meta.type.startsWith('image/') && <img src={shown.url} alt={shown.meta.name} className="max-h-[70vh] max-w-full rounded-xl" />}
          {shown.url && shown.meta.type === 'application/pdf' && <iframe title={shown.meta.name} src={shown.url} className="h-[70vh] w-full rounded-xl border border-stone-200" />}
          {shown.url && shown.meta.type.startsWith('audio/') && <audio controls src={shown.url} className="w-full" />}
          {shown.url && shown.meta.type.startsWith('video/') && <video controls src={shown.url} className="max-h-[70vh] w-full rounded-xl" />}
          {shown.html !== undefined && <PreviewFrame html={shown.html} title={shown.meta.name} height={480} />}
          {shown.text !== undefined && (/\.(md|markdown)$/i.test(shown.meta.name)
            ? <div className="max-h-[70vh] overflow-auto text-[13.5px]"><ShaheenMarkdown text={shown.text} /></div>
            : <pre dir="auto" className="max-h-[70vh] overflow-auto whitespace-pre-wrap rounded-xl bg-stone-50 p-3 text-[12.5px]">{shown.text}</pre>)}
        </div>
      )}
    </div>
  );
}
