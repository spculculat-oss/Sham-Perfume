import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Download, WandSparkles, Layers3, RefreshCw, Sparkles, X, Upload, Save, FolderOpen, Eraser, Loader2 } from 'lucide-react';
import { requestApi } from '../utils/api';
import { IMAGE_ASPECTS, IMAGE_STYLES, type ImageAspect, type ImageStyleId } from '../utils/imageCraft';
import {
  composeImaginationPrompt, createImaginationMaskSurface, downloadGeneratedImage, exportImaginationBinaryMask,
  loadImaginationProjects, readImageFile, saveImaginationProject, MAX_REFERENCE_IMAGES,
  type ImaginationOperation, type ImaginationProject,
  type ImaginationResolution,
} from '../utils/shaheenImagination';
import type { SupportedLanguage } from '../types/i18n';

interface StudioImage {
  id: string;
  src: string;
  prompt: string;
  model: string;
  createdAt: number;
}
interface Capabilities {
  available?: boolean;
  nanoBanana3?: boolean;
  resolution?: string[];
}

const STYLE_LABELS: Record<ImageStyleId, { ar: string; en: string }> = {
  auto: { ar: 'دع شاهين يختار', en: 'Auto art direction' },
  photo: { ar: 'واقعي فوتوغرافي', en: 'Photorealistic' },
  cinematic: { ar: 'سينمائي', en: 'Cinematic' },
  fantasy: { ar: 'خيال وعوالم', en: 'Fantasy worlds' },
  anime: { ar: 'أنمي', en: 'Anime' },
  cartoon3d: { ar: 'ثلاثي الأبعاد', en: '3D illustration' },
  watercolor: { ar: 'ألوان مائية', en: 'Watercolor' },
  oil: { ar: 'رسم زيتي', en: 'Oil painting' },
  sketch: { ar: 'رسم تخطيطي', en: 'Pencil sketch' },
};
const ASPECT_LABELS: Record<ImageAspect, string> = {
  '1:1': '1:1 · مربع', '3:4': '3:4 · عمودي', '4:3': '4:3 · أفقي',
  '9:16': '9:16 · ستوري', '16:9': '16:9 · عريض',
};
const makeId = () => `idea-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function ShaheenImaginationStudio({ language }: { language: SupportedLanguage }) {
  const ar = language === 'ar';
  const [open, setOpen] = useState(false);
  const [idea, setIdea] = useState('');
  const [name, setName] = useState('');
  const [visualBible, setVisualBible] = useState('');
  const [style, setStyle] = useState<ImageStyleId>('cinematic');
  const [aspect, setAspect] = useState<ImageAspect>('16:9');
  const [resolution, setResolution] = useState<ImaginationResolution>('1K');
  const [operation, setOperation] = useState<ImaginationOperation>('generate');
  const [transparent, setTransparent] = useState(false);
  const [variationCount, setVariationCount] = useState(2);
  const [baseImage, setBaseImage] = useState('');
  const [references, setReferences] = useState<string[]>([]);
  const [maskMode, setMaskMode] = useState(false);
  const [maskSurface, setMaskSurface] = useState<{ baseImage: string; width: number; height: number } | null>(null);
  const [brushSize, setBrushSize] = useState(52);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawingMask = useRef(false);
  const [results, setResults] = useState<StudioImage[]>([]);
  const [projects, setProjects] = useState<ImaginationProject[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [capabilities, setCapabilities] = useState<Capabilities>({});
  const referenceInput = useRef<HTMLInputElement>(null);
  const baseInput = useRef<HTMLInputElement>(null);

  useEffect(() => { setProjects(loadImaginationProjects()); }, []);
  useEffect(() => {
    const controller = new AbortController();
    requestApi<Capabilities>('/api/workspace/image-capabilities', { signal: controller.signal })
      .then((value) => { if (!controller.signal.aborted) setCapabilities(value); })
      .catch(() => { if (!controller.signal.aborted) setCapabilities({}); });
    return () => controller.abort();
  }, []);

  const clearInputs = () => {
    setIdea('');
    setName('');
    setVisualBible('');
    setBaseImage('');
    setReferences([]);
    setMaskMode(false);
    setMaskSurface(null);
    setResults([]);
    setOperation('generate');
    setTransparent(false);
    setError('');
  };

  const chooseBaseImage = async (file?: File) => {
    if (!file) return;
    try {
      setBaseImage(await readImageFile(file));
      setMaskMode(false);
      setMaskSurface(null);
      setOperation('edit');
      setError('');
    } catch {
      setError(ar ? 'الصورة يجب أن تكون PNG أو JPG أو WebP وأقل من 900 كيلوبايت.' : 'Use a PNG, JPG or WebP image under 900 KB.');
    }
  };

  const addReferences = async (files: File[]) => {
    try {
      if (files.length + references.length > MAX_REFERENCE_IMAGES) throw new Error('TOO_MANY');
      const next = await Promise.all(files.map(readImageFile));
      setReferences((previous) => [...previous, ...next]);
      setError('');
    } catch {
      setError(ar ? 'يمكن إضافة حتى 4 صور مرجعية، كل صورة أقل من 900 كيلوبايت.' : 'Add up to 4 reference images, each under 900 KB.');
    }
  };

  const enableMaskEditor = async () => {
    if (!baseImage || !capabilities.nanoBanana3 || busy) return;
    try {
      const surface = await createImaginationMaskSurface(baseImage, 2048);
      setMaskSurface(surface);
      setMaskMode(true);
      setOperation('edit');
      setError('');
    } catch {
      setError(ar ? 'لم أستطع تجهيز طبقة التحديد لهذه الصورة.' : 'Could not prepare a mask layer for this image.');
    }
  };

  const paintMask = (event: React.PointerEvent<HTMLCanvasElement>, start: boolean) => {
    if (!maskSurface) return;
    const canvas = event.currentTarget;
    const context = canvas.getContext('2d');
    if (!context) return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * (canvas.width / bounds.width);
    const y = (event.clientY - bounds.top) * (canvas.height / bounds.height);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#fff';
    context.lineWidth = Math.max(8, brushSize * (canvas.width / Math.max(1, bounds.width)));
    if (start) {
      context.beginPath();
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
      context.stroke();
      context.beginPath();
      context.moveTo(x, y);
    }
  };

  const clearMask = () => {
    const canvas = maskCanvasRef.current;
    const context = canvas?.getContext('2d');
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
  };

  const run = async () => {
    const cleanIdea = idea.trim();
    if (!cleanIdea && operation !== 'upscale') {
      setError(ar ? 'اكتب الفكرة التي تريد تخيلها أولاً.' : 'Describe the idea you want to imagine first.');
      return;
    }
    if ((operation === 'edit' || operation === 'upscale') && !baseImage) {
      setError(ar ? 'ارفع الصورة التي تريد تعديلها أو تكبيرها.' : 'Choose an image to edit or upscale.');
      return;
    }
    if (busy) return;
    const mask = maskMode && operation === 'edit' && maskCanvasRef.current
      ? exportImaginationBinaryMask(maskCanvasRef.current) : undefined;
    if (maskMode && !mask) {
      setError(ar ? 'لوّن المنطقة التي تريد تغييرها بالأبيض أولاً.' : 'Paint the area you want to change in white first.');
      return;
    }
    if (maskMode && !capabilities.nanoBanana3) {
      setError(ar ? 'التحديد الدقيق بالقناع يحتاج Nano Banana 3.' : 'Precise mask editing requires Nano Banana 3.');
      return;
    }
    const imageForRequest = maskMode && maskSurface ? maskSurface.baseImage : baseImage;
    setBusy(true);
    setError('');
    const plannedPrompt = operation === 'upscale'
      ? 'Upscale the supplied image while preserving its identity, layout, colors and every visual detail.'
      : composeImaginationPrompt({ idea: cleanIdea, visualBible, style, aspect, operation });
    const count = operation === 'generate' ? variationCount : 1;
    const nextImages: StudioImage[] = [];
    try {
      for (let index = 0; index < count; index++) {
        const variantPrompt = index === 0 ? plannedPrompt :
          `${plannedPrompt}\n\nALTERNATIVE ${index + 1}: Make this a genuinely different creative composition and camera choice while preserving the same project visual bible, subject identity, requested details, and art direction.`;
        const result = await requestApi<{ image: string; model?: string }>('/api/workspace/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: variantPrompt,
            ...(imageForRequest ? { image: imageForRequest } : {}),
            ...(references.length ? { references } : {}),
            ...(mask ? { mask } : {}),
            operation,
            style,
            aspect,
            resolution,
            transparent,
          }),
        }, 120_000);
        if (!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(result.image)) throw new Error('INVALID_IMAGE_RESULT');
        nextImages.push({ id: makeId(), src: result.image, prompt: variantPrompt, model: result.model || 'Shaheen image engine', createdAt: Date.now() });
        setResults((previous) => [...previous, nextImages[nextImages.length - 1]].slice(-6));
      }
      setOperation('edit');
      if ((!baseImage || mask) && nextImages[0]) setBaseImage(nextImages[0].src);
      if (mask) { setMaskMode(false); setMaskSurface(null); }
    } catch (caught) {
      const code = caught && typeof caught === 'object' && 'code' in caught ? String(caught.code) : '';
      const status = caught && typeof caught === 'object' && 'status' in caught ? Number(caught.status) : 0;
      if (code === 'IMAGE_QUOTA' || status === 429) setError(ar ? 'وصلنا إلى حد توليد الصور مؤقتاً. جرّب بعد قليل.' : 'The image quota is temporarily exhausted. Try again shortly.');
      else if (code === 'NO_IMAGE_ENGINE') setError(ar ? 'محرك الصور غير مهيأ على الخادم. راجع مفاتيح وإعدادات Google Cloud.' : 'The image engine is not configured on the server. Check the Google Cloud credentials and settings.');
      else if (code === 'IMAGE_REFUSED') setError(ar ? 'المحرك لم يقبل هذا الطلب. غيّر الوصف ثم جرّب مجدداً.' : 'The image engine declined this request. Adjust the description and try again.');
      else setError(ar ? 'تعذر إكمال الصورة. راجع إعداد المحرك أو جرّب وصفاً أبسط.' : 'Image generation failed. Check the image engine or try a simpler description.');
    } finally {
      setBusy(false);
    }
  };

  const saveProject = () => {
    const cleanIdea = idea.trim();
    if (!cleanIdea) { setError(ar ? 'اكتب فكرة المشروع قبل الحفظ.' : 'Enter a project idea before saving.'); return; }
    const project: ImaginationProject = {
      id: makeId(), name: (name.trim() || cleanIdea.slice(0, 54)).slice(0, 80),
      idea: cleanIdea.slice(0, 1800), visualBible: visualBible.slice(0, 1800),
      style, aspect, resolution, transparent, updatedAt: Date.now(),
    };
    const next = saveImaginationProject(project);
    if (!next.length) setError(ar ? 'تعذر حفظ وصف المشروع في هذا المتصفح.' : 'This browser could not save the project brief.');
    else { setProjects(next); setError(''); }
  };

  const loadProject = (project: ImaginationProject) => {
    setName(project.name);
    setIdea(project.idea);
    setVisualBible(project.visualBible);
    setStyle(project.style);
    setAspect(project.aspect);
    setResolution(project.resolution);
    setTransparent(project.transparent);
    setOperation('generate');
    setBaseImage('');
    setReferences([]);
    setMaskMode(false);
    setMaskSurface(null);
    setError('');
  };

  return (
    <section className="border-b border-stone-200 bg-white px-3 py-2 text-xs text-stone-800" dir={ar ? 'rtl' : 'ltr'}>
      <button type="button" onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 rounded-lg py-1 text-start font-semibold text-stone-700 hover:text-stone-950">
        <span className="flex min-w-0 items-center gap-2"><WandSparkles className="h-4 w-4 shrink-0 text-violet-600" />
          {ar ? 'خيال شاهين · استوديو الصور والمشاهد' : 'Shaheen Imagination · Visual Studio'}
          <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700">{capabilities.nanoBanana3 ? 'Nano Banana 3' : (ar ? 'توليد وتعديل' : 'Create & edit')}</span>
        </span>
        <span className="text-stone-400">{open ? '−' : '+'}</span>
      </button>
      {open && <div className="mt-3 space-y-3 rounded-xl bg-stone-50 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-stone-900">{ar ? 'ابدأ بفكرة… شاهين يبني لها عالماً بصرياً' : 'Start with an idea. Shaheen builds its visual world.'}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-stone-500">{ar ? 'احتفظ ببصمة الشخصيات والألوان والملابس والعالم، ثم أنشئ مشاهد جديدة بنفس الهوية أو عدّل صورة موجودة.' : 'Keep character, palette, wardrobe and world details consistent across scenes, or edit an existing image.'}</p>
          </div>
          <button type="button" onClick={clearInputs} disabled={busy} title={ar ? 'مشروع جديد' : 'New project'}
            className="shrink-0 rounded-lg border border-stone-300 bg-white p-2 disabled:opacity-50"><RefreshCw className="h-4 w-4" /></button>
        </div>

        {!capabilities.nanoBanana3 && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
          {ar ? 'الاستوديو يستخدم محرك الصور المتاح حالياً. للحصول على Nano Banana 3 الأصلي فعّل إعدادات Google Cloud service account على الخادم؛ مفتاح Gemini API العادي لا يكفي لهذا النموذج.' : 'The studio is using the currently configured image engine. Native Nano Banana 3 requires Google Cloud service-account credentials on the server; a standard Gemini API key is not enough.'}
        </p>}

        <label className="block space-y-1">
          <span className="font-medium">{ar ? 'اسم المشروع' : 'Project name'}</span>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80}
            placeholder={ar ? 'مثلاً: عالم شاهين الخيالي' : 'e.g. Shaheen fantasy world'}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 outline-none focus:border-violet-500" />
        </label>

        <label className="block space-y-1">
          <span className="font-medium">{ar ? 'الفكرة التي تريد تخيلها' : 'What should Shaheen imagine?'}</span>
          <textarea value={idea} onChange={(event) => setIdea(event.target.value)} rows={3} maxLength={1800}
            placeholder={ar ? 'احكي المشهد أو الشخصية أو المنتج أو العالم الذي تتخيله…' : 'Describe the scene, character, product or world you imagine…'}
            className="w-full resize-y rounded-lg border border-stone-300 bg-white px-3 py-2 leading-relaxed outline-none focus:border-violet-500" />
        </label>

        <label className="block space-y-1">
          <span className="flex items-center gap-2 font-medium"><Layers3 className="h-3.5 w-3.5 text-violet-600" />{ar ? 'بصمة العالم والشخصيات (الذاكرة البصرية)' : 'World and character bible (visual memory)'}</span>
          <textarea value={visualBible} onChange={(event) => setVisualBible(event.target.value)} rows={3} maxLength={1800}
            placeholder={ar ? 'مثلاً: البطل شعره أسود قصير، عيناه عسليتان، يرتدي معطفاً أخضر… ألوان العالم أزرق داكن وذهبي…' : 'e.g. The hero has short black hair, hazel eyes and a green coat. The world uses deep blue and gold…'}
            className="w-full resize-y rounded-lg border border-stone-300 bg-white px-3 py-2 leading-relaxed outline-none focus:border-violet-500" />
          <p className="text-[10px] text-stone-500">{ar ? 'هذا الوصف يُعاد استخدامه مع كل مشهد للحفاظ على الاتساق.' : 'This description is reused with every scene to preserve visual continuity.'}</p>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="block font-medium">{ar ? 'الأسلوب البصري' : 'Visual style'}</span>
            <select value={style} onChange={(event) => setStyle(event.target.value as ImageStyleId)}
              className="w-full rounded-lg border border-stone-300 bg-white px-2 py-2">
              {IMAGE_STYLES.map((item) => <option key={item} value={item}>{ar ? STYLE_LABELS[item].ar : STYLE_LABELS[item].en}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="block font-medium">{ar ? 'نسبة الصورة' : 'Aspect ratio'}</span>
            <select value={aspect} onChange={(event) => setAspect(event.target.value as ImageAspect)}
              className="w-full rounded-lg border border-stone-300 bg-white px-2 py-2">
              {IMAGE_ASPECTS.map((item) => <option key={item} value={item}>{ASPECT_LABELS[item]}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="block font-medium">{ar ? 'الدقة' : 'Resolution'}</span>
            <select value={resolution} onChange={(event) => setResolution(event.target.value as ImaginationResolution)}
              disabled={!capabilities.nanoBanana3}
              className="w-full rounded-lg border border-stone-300 bg-white px-2 py-2 disabled:opacity-60">
              <option value="1K">1K · {ar ? 'مسودة' : 'Draft'}</option>
              <option value="2K">2K · {ar ? 'تفاصيل أعلى' : 'More detail'}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block font-medium">{ar ? 'عدد التخيلات' : 'Variations'}</span>
            <select value={variationCount} onChange={(event) => setVariationCount(Number(event.target.value))}
              disabled={operation !== 'generate' || busy}
              className="w-full rounded-lg border border-stone-300 bg-white px-2 py-2 disabled:opacity-60">
              {[1, 2, 3, 4].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2">
          <input type="checkbox" checked={transparent} onChange={(event) => setTransparent(event.target.checked)}
            disabled={!capabilities.nanoBanana3 || operation !== 'generate'} />
          <span>{ar ? 'خلفية شفافة (PNG)' : 'Transparent background (PNG)'}</span>
          {!capabilities.nanoBanana3 && <span className="ms-auto text-[10px] text-stone-400">Nano Banana 3</span>}
        </label>

        <div className="flex flex-wrap gap-2">
          <input ref={baseInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
            onChange={(event) => { void chooseBaseImage(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
          <input ref={referenceInput} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden"
            onChange={(event) => { void addReferences([...(event.currentTarget.files || [])]); event.currentTarget.value = ''; }} />
          <button type="button" onClick={() => baseInput.current?.click()} disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 hover:bg-stone-100 disabled:opacity-50">
            <ImagePlus className="h-3.5 w-3.5" />{ar ? (baseImage ? 'تغيير الصورة الأساسية' : 'رفع صورة للتعديل') : (baseImage ? 'Change base image' : 'Upload image to edit')}
          </button>
          <button type="button" onClick={() => referenceInput.current?.click()} disabled={busy || references.length >= MAX_REFERENCE_IMAGES}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 hover:bg-stone-100 disabled:opacity-50">
            <Upload className="h-3.5 w-3.5" />{ar ? `صور مرجعية (${references.length}/4)` : `References (${references.length}/4)`}
          </button>
          {baseImage && <button type="button" onClick={() => { setBaseImage(''); setMaskMode(false); setMaskSurface(null); }} className="rounded-lg border border-stone-300 bg-white px-2 py-2 text-stone-500">{ar ? 'إزالة الأساس' : 'Remove base'}</button>}
          {baseImage && capabilities.nanoBanana3 && operation === 'edit' && <button type="button" onClick={() => { void enableMaskEditor(); }}
            disabled={busy} className={`rounded-lg border px-3 py-2 disabled:opacity-50 ${maskMode ? 'border-violet-400 bg-violet-50 text-violet-800' : 'border-stone-300 bg-white hover:bg-stone-100'}`}>
            {maskMode ? (ar ? 'محرر التحديد مفتوح' : 'Mask editor open') : (ar ? 'حدد جزءاً للتعديل' : 'Select an edit region')}
          </button>}
        </div>

        {(baseImage || references.length > 0) && <div className="flex flex-wrap gap-2">
          {baseImage && <div className="relative h-16 w-16 overflow-hidden rounded-lg border border-violet-300 bg-white">
            <img src={baseImage} alt="base" className="h-full w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center text-[9px] text-white">{ar ? 'أساس' : 'Base'}</span>
          </div>}
          {references.map((ref, index) => <div key={index} className="relative h-16 w-16 overflow-hidden rounded-lg border border-stone-200 bg-white">
            <img src={ref} alt={`reference ${index + 1}`} className="h-full w-full object-cover" />
            <button type="button" onClick={() => setReferences((previous) => previous.filter((_, i) => i !== index))}
              className="absolute end-1 top-1 rounded-full bg-black/65 p-0.5 text-white" aria-label="Remove reference"><X className="h-3 w-3" /></button>
          </div>)}
        </div>}

        {maskMode && maskSurface && operation === 'edit' && <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-violet-950">{ar ? 'حدد المنطقة التي تريد تغييرها' : 'Paint the area you want to change'}</p>
              <p className="text-[10px] text-violet-800">{ar ? 'الأبيض = منطقة التعديل. الأسود = احتفظ بها كما هي. الصورة تُجهّز كـ PNG معتم وبحد أقصى 2K.' : 'White = edit here. Black = preserve. The base is normalized to an opaque PNG up to 2K.'}</p>
            </div>
            <button type="button" onClick={clearMask} disabled={busy}
              className="rounded-lg border border-violet-200 bg-white px-2 py-1.5 text-violet-800">{ar ? 'مسح التحديد' : 'Clear selection'}</button>
          </div>
          <div className="relative mx-auto w-full max-w-xl overflow-hidden rounded-lg border border-violet-300 bg-white">
            <img src={maskSurface.baseImage} alt="Mask editing base" className="block h-auto w-full" />
            <canvas ref={maskCanvasRef} width={maskSurface.width} height={maskSurface.height}
              className="absolute inset-0 h-full w-full touch-none cursor-crosshair opacity-55"
              onPointerDown={(event) => {
                if (busy) return;
                drawingMask.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                paintMask(event, true);
              }}
              onPointerMove={(event) => { if (drawingMask.current) paintMask(event, false); }}
              onPointerUp={(event) => { drawingMask.current = false; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
              onPointerCancel={() => { drawingMask.current = false; }} />
          </div>
          <label className="flex items-center gap-2 text-[11px] text-violet-950">
            <span>{ar ? 'حجم الفرشاة' : 'Brush size'}</span>
            <input type="range" min="12" max="110" step="2" value={brushSize}
              onChange={(event) => setBrushSize(Number(event.target.value))} className="min-w-0 flex-1" />
            <span className="tabular-nums">{brushSize}</span>
          </label>
        </div>}

        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => { setOperation('generate'); setMaskMode(false); setMaskSurface(null); }} disabled={busy}
            className={`rounded-lg border px-2 py-2 ${operation === 'generate' ? 'border-violet-500 bg-violet-50 text-violet-800' : 'border-stone-300 bg-white'}`}>
            {ar ? 'تخيل جديد' : 'Imagine'}
          </button>
          <button type="button" onClick={() => { setOperation('edit'); if (!baseImage && results[0]) { setBaseImage(results[0].src); setMaskMode(false); setMaskSurface(null); } }} disabled={busy}
            className={`rounded-lg border px-2 py-2 ${operation === 'edit' ? 'border-violet-500 bg-violet-50 text-violet-800' : 'border-stone-300 bg-white'}`}>
            {ar ? 'تعديل' : 'Edit'}
          </button>
          <button type="button" onClick={() => { setOperation('upscale'); setMaskMode(false); setMaskSurface(null); if (!baseImage && results[0]) setBaseImage(results[0].src); }} disabled={busy || !capabilities.nanoBanana3}
            className={`rounded-lg border px-2 py-2 ${operation === 'upscale' ? 'border-violet-500 bg-violet-50 text-violet-800' : 'border-stone-300 bg-white'} disabled:opacity-50`}>
            {ar ? 'تكبير وتحسين' : 'Upscale'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={saveProject} disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 hover:bg-stone-100 disabled:opacity-50">
            <Save className="h-3.5 w-3.5" />{ar ? 'حفظ المشروع' : 'Save project'}
          </button>
          <button type="button" onClick={() => void run()} disabled={busy || (operation !== 'upscale' && !idea.trim()) || ((operation === 'edit' || operation === 'upscale') && !baseImage)}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2.5 font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? (ar ? 'شاهين يتخيل ويرسم…' : 'Shaheen is imagining…') : operation === 'upscale' ? (ar ? 'حسّن الدقة' : 'Upscale image') : operation === 'edit' ? (ar ? 'نفّذ التعديل' : 'Apply edit') : (ar ? `ابدأ التخيل ${variationCount > 1 ? `(${variationCount})` : ''}` : `Create ${variationCount > 1 ? `(${variationCount})` : ''}`)}
          </button>
        </div>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">{error}</p>}

        {projects.length > 0 && <div className="space-y-2">
          <p className="flex items-center gap-1.5 font-medium text-stone-700"><FolderOpen className="h-3.5 w-3.5" />{ar ? 'مشروعات محفوظة على هذا المتصفح' : 'Projects saved in this browser'}</p>
          <div className="flex flex-wrap gap-2">
            {projects.map((project) => <button type="button" key={project.id} onClick={() => loadProject(project)}
              className="max-w-full truncate rounded-full border border-stone-300 bg-white px-3 py-1.5 text-[11px] hover:border-violet-400">{project.name}</button>)}
          </div>
          <p className="text-[10px] text-stone-500">{ar ? 'الحفظ يشمل الفكرة والذاكرة البصرية والإعدادات؛ الصور نفسها تظل في الجلسة حتى تنزّلها.' : 'Saved projects include the idea, visual bible and settings. Generated images stay in the current session until downloaded.'}</p>
        </div>}

        {results.length > 0 && <div className="space-y-2">
          <div className="flex items-center justify-between"><p className="font-semibold text-stone-800">{ar ? 'معرض التخيلات' : 'Imagination gallery'}</p><span className="text-[10px] text-stone-500">{results.length}</span></div>
          <div className="grid grid-cols-2 gap-2">
            {results.slice().reverse().map((result, index) => <figure key={result.id} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              <img src={result.src} alt={idea || 'Shaheen generated image'} loading="lazy" className="aspect-square w-full bg-stone-100 object-contain" />
              <figcaption className="space-y-2 p-2">
                <p className="truncate text-[10px] text-stone-500">{result.model}</p>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => downloadGeneratedImage(result.src, `shaheen-imagination-${index + 1}.png`)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-stone-200 px-2 py-1.5 hover:bg-stone-50"><Download className="h-3 w-3" />{ar ? 'تنزيل' : 'Download'}</button>
                  <button type="button" onClick={() => { setBaseImage(result.src); setOperation('edit'); }}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-stone-200 px-2 py-1.5 hover:bg-stone-50"><Eraser className="h-3 w-3" />{ar ? 'عدّلها' : 'Edit'}</button>
                </div>
              </figcaption>
            </figure>)}
          </div>
        </div>}
      </div>}
    </section>
  );
}
