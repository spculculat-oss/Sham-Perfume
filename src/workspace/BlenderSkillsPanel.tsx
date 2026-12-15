/**
 * «مهارات بلندر 3D» — professional integration of blender-skills (v1.3.0, MIT) inside «مساحة شاهين».
 * Five views:
 *   1. Director & Brief   — routes Arabic/English asset requests across all 95 skills, computes poly/LOD/texture
 *                           budgets & COL_/SM_/MAT_/T_/UCX_ naming, builds a Production Brief, optional online
 *                           Shaheen Director drafting via /api/workspace/ask (task: 'blender').
 *   2. Skills Library     — live search & category filter over all 95 skills + 175 reference docs (full Markdown
 *                           bundle is dynamically imported only when opened).
 *   3. Reference Match    — interactive reference-photo analysis template + visual-match checklist.
 *   4. QA & Standards     — persistent device-local pre-export validation checklist + pipeline/naming/budget
 *                           tables + honest local Blender MCP / bpy setup instructions.
 *   5. bpy Script         — customizable Blender 3.x / 4.x Python scene-setup, audit & export helper script.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen, Box, Camera, Check, CheckCircle2, ClipboardCheck, Code2, Copy,
  Download, FileCode2, Info, Loader2, RotateCcw, Save, Search, Send, Sparkles, X,
} from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { formatLocalizedNumber } from '../لغات/numerals';
import { LocalizedNumberInput } from '../components/LocalizedNumberInput';
import { ShaheenMarkdown } from '../components/ShaheenMarkdown';
import {
  BLENDER_CATEGORIES,
  BLENDER_PACK_META,
  BLENDER_PRESETS,
  BLENDER_SHARED_REFS,
  BLENDER_SKILLS,
  BLENDER_VALIDATION_GROUPS,
  buildBpyScript,
  buildProductionBrief,
  buildReferenceAnalysisMarkdown,
  getBlenderSkill,
  routeBlenderRequest,
  type BlenderAnimation,
  type BlenderAssetPurpose,
  type BlenderAssetType,
  type BlenderCategoryId,
  type BlenderEngine,
  type BlenderPlatform,
  type BlenderPreset,
  type BlenderStyleId,
  type BlenderTarget,
  type ReferenceAnalysisInput,
} from '../utils/blenderSkills';
import { ask, errorKey, type WsContextFile } from './workspaceApi';
import { saveFile } from './fileStore';
import { downloadBlob } from './officeWriters';
import { blCatText, blText, type BlenderKey } from './blenderStrings';
import { wsText } from './strings';

type SubTab = 'director' | 'library' | 'reference' | 'qa' | 'script';
type DocsBundle = {
  version: string;
  sharedRefs: Record<string, string>;
  skills: Record<string, { body: string; refs: Record<string, string> }>;
};

const QA_STORE_KEY = 'sham_workspace_blender_qa_v1';

const DEFAULT_REF: ReferenceAnalysisInput = {
  assetName: 'HeroAsset',
  referenceDesc: '',
  target: 'game hero',
  matchGoal: 'close match',
  style: 'realistic AAA',
  forwardAxis: '+Y',
  dimensions: '',
  primaryMasses: '',
  proportions: '',
  cameraAngle: '3/4 hero',
  lensMm: 50,
  subjectFillPct: 65,
  keyLight: 'warm upper-right 3/4',
  fillLevel: 'readable shadow detail',
  rimLight: 'cool edge separation',
  environment: 'neutral studio',
  palette: {
    'Base Light': '#b8bcc2',
    'Base Dark': '#3a3f46',
    Recess: '#1d2024',
    Metal: '#9aa0a8',
    Glass: '#cde4f0',
    'Accent Warm': '#d98a36',
    'Accent Cool': '#3fa7d6',
    Ambient: '#1e242c',
  },
  surfaces: '',
  roughness: 'matte 0.55–0.85, metal 0.18–0.38',
  weathering: 'light edge wear',
  heroFeatures: '',
};

const ASSET_TYPES: BlenderAssetType[] = ['flacon', 'prop', 'hard_surface', 'vehicle', 'environment', 'character', 'creature', 'vegetation', 'archviz'];
const PURPOSES: BlenderAssetPurpose[] = ['hero', 'standard', 'background', 'small'];
const TARGETS: BlenderTarget[] = ['game', 'cinematic', 'portfolio'];
const PLATFORMS: BlenderPlatform[] = ['pc', 'console', 'mobile'];
const STYLES: BlenderStyleId[] = ['auto', 'realistic', 'stylized', 'lowpoly', 'horror', 'psx_horror', 'anime', 'voxel', 'isometric', 'noir', 'minimalist', 'hd2d'];
const ENGINES: BlenderEngine[] = ['gltf', 'unreal', 'unity', 'godot', 'fbx', 'usd', 'generic'];
const ANIMS: BlenderAnimation[] = ['static', 'rigged', 'animated'];

function loadQaState(): Record<string, boolean> {
  try {
    const raw = JSON.parse(localStorage.getItem(QA_STORE_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch { return {}; }
}

const prettyEnum = (v: string) => v.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function BlenderSkillsPanel({
  lang,
  ai,
  initialPrompt,
  onSendToChat,
  onOpenCode,
}: {
  lang: SupportedLanguage;
  ai: boolean;
  initialPrompt?: string;
  onSendToChat: (prompt: string, contextFile?: WsContextFile) => void;
  onOpenCode: (code: string) => void;
}) {
  const ar = lang === 'ar' || lang === 'fa';
  const b = useCallback((k: BlenderKey) => blText(lang, k), [lang]);
  const num = useCallback((n: number) => formatLocalizedNumber(lang, n), [lang]);

  const [sub, setSub] = useState<SubTab>('director');
  const [flash, setFlash] = useState('');
  const say = (msg: string) => { setFlash(msg); setTimeout(() => setFlash((cur) => (cur === msg ? '' : cur)), 2200); };

  // Director state
  const [prompt, setPrompt] = useState(() => initialPrompt?.trim() || (lang === 'ar' ? BLENDER_PRESETS[0]!.promptAr : BLENDER_PRESETS[0]!.promptEn));
  const [assetName, setAssetName] = useState(BLENDER_PRESETS[0]!.assetName);
  const [assetType, setAssetType] = useState<BlenderAssetType>(BLENDER_PRESETS[0]!.assetType);
  const [purpose, setPurpose] = useState<BlenderAssetPurpose>(BLENDER_PRESETS[0]!.purpose);
  const [target, setTarget] = useState<BlenderTarget>(BLENDER_PRESETS[0]!.target);
  const [platform, setPlatform] = useState<BlenderPlatform>(BLENDER_PRESETS[0]!.platform);
  const [style, setStyle] = useState<BlenderStyleId>(BLENDER_PRESETS[0]!.style);
  const [engine, setEngine] = useState<BlenderEngine>(BLENDER_PRESETS[0]!.engine);
  const [animation, setAnimation] = useState<BlenderAnimation>(BLENDER_PRESETS[0]!.animation);
  const [hasReference, setHasReference] = useState<boolean>(BLENDER_PRESETS[0]!.hasReference);
  const [customTris, setCustomTris] = useState<number>(NaN);

  // Sync hand-off from chat when a user clicks «افتح في مهارات بلندر 3D»
  useEffect(() => {
    if (!initialPrompt?.trim()) return;
    setPrompt(initialPrompt.trim());
    setSub('director');
  }, [initialPrompt]);

  // Script options
  const [includeAudit, setIncludeAudit] = useState(true);
  const [includeExport, setIncludeExport] = useState(true);

  // Online AI drafting state
  const [aiBusy, setAiBusy] = useState(false);
  const [aiReply, setAiReply] = useState('');
  const [aiError, setAiError] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  // Library state (full docs loaded dynamically only when library opens)
  const [docs, setDocs] = useState<DocsBundle | null>(null);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsError, setDocsError] = useState(false);
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | BlenderCategoryId>('all');
  const [selectedDoc, setSelectedDoc] = useState<{ kind: 'skill'; id: string; ref?: string } | { kind: 'shared'; file: string }>({ kind: 'skill', id: 'blender-director' });

  // Reference analysis worksheet
  const [refInput, setRefInput] = useState<ReferenceAnalysisInput>(DEFAULT_REF);

  // QA checklist state
  const [qaChecked, setQaChecked] = useState<Record<string, boolean>>(loadQaState);
  useEffect(() => {
    try { localStorage.setItem(QA_STORE_KEY, JSON.stringify(qaChecked)); } catch { /* private mode */ }
  }, [qaChecked]);

  // Dynamically load the 276 KB full Markdown docs bundle ONLY when the visitor opens the Library tab or asks to inspect a skill
  const ensureDocs = useCallback(() => {
    if (docs || docsLoading) return;
    setDocsLoading(true);
    setDocsError(false);
    import('../data/blender/skills-docs.json')
      .then((mod) => { setDocs((mod.default || mod) as DocsBundle); })
      .catch(() => { setDocsError(true); })
      .finally(() => { setDocsLoading(false); });
  }, [docs, docsLoading]);

  useEffect(() => {
    if (sub === 'library') ensureDocs();
  }, [sub, ensureDocs]);

  const plan = useMemo(
    () => routeBlenderRequest(prompt, {
      assetName,
      assetType,
      purpose,
      target,
      platform,
      style,
      engine,
      animation,
      hasReference,
      customTris: Number.isFinite(customTris) && customTris >= 50 ? customTris : undefined,
    }),
    [prompt, assetName, assetType, purpose, target, platform, style, engine, animation, hasReference, customTris],
  );

  const briefMd = useMemo(() => buildProductionBrief(plan, lang === 'ar' ? 'ar' : 'en'), [plan, lang]);
  const bpyCode = useMemo(() => buildBpyScript(plan, { includeAudit, includeExport }), [plan, includeAudit, includeExport]);
  const refMd = useMemo(() => buildReferenceAnalysisMarkdown({ ...refInput, assetName: refInput.assetName || plan.assetName }, lang === 'ar' ? 'ar' : 'en'), [refInput, plan.assetName, lang]);

  const applyPreset = (p: BlenderPreset) => {
    setPrompt(lang === 'ar' ? p.promptAr : p.promptEn);
    setAssetName(p.assetName);
    setAssetType(p.assetType);
    setPurpose(p.purpose);
    setTarget(p.target);
    setPlatform(p.platform);
    setStyle(p.style);
    setEngine(p.engine);
    setAnimation(p.animation);
    setHasReference(p.hasReference);
    setCustomTris(NaN);
    setAiReply('');
    setAiError('');
  };

  const openSkillInLibrary = (skillId: string, ref?: string) => {
    ensureDocs();
    setSelectedDoc({ kind: 'skill', id: skillId, ...(ref ? { ref } : {}) });
    setSub('library');
  };

  const copyText = (text: string) => {
    void navigator.clipboard?.writeText(text).then(() => say(b('copied')), () => undefined);
  };
  const saveToFiles = (name: string, text: string) => {
    void saveFile(name, text).then(() => say(b('saved')), () => say(wsText(lang, 'failed')));
  };
  const downloadText = (name: string, text: string, mime = 'text/plain;charset=utf-8') => {
    downloadBlob(new Blob([text], { type: mime }), name);
  };

  const draftWithShaheen = async () => {
    if (!ai || aiBusy || !prompt.trim()) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setAiBusy(true);
    setAiError('');
    setAiReply('');
    try {
      const out = await ask({
        messages: [{
          role: 'user',
          text: `${prompt.trim()}\n\n---\n${briefMd}`,
        }],
        language: lang,
        task: 'blender',
        context: [{ name: `${plan.assetName}-brief.md`, text: briefMd }],
      }, ctrl.signal);
      if (!ctrl.signal.aborted) setAiReply(out.reply);
    } catch (e) {
      if (!ctrl.signal.aborted) setAiError(wsText(lang, errorKey(e)) || b('ai_failed'));
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
        setAiBusy(false);
      }
    }
  };

  // Category counts for the 95 skills
  const categoryCounts = useMemo(() => {
    const counts = new Map<BlenderCategoryId, number>();
    for (const s of BLENDER_SKILLS) counts.set(s.category, (counts.get(s.category) || 0) + 1);
    return counts;
  }, []);

  const filteredSkills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BLENDER_SKILLS.filter((s) => {
      if (catFilter !== 'all' && s.category !== catFilter) return false;
      if (!q) return true;
      if (s.id.includes(q) || s.title.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q)) return true;
      if (s.triggers.some((t) => t.toLowerCase().includes(q))) return true;
      if (s.refs.some((r) => r.file.toLowerCase().includes(q) || r.title.toLowerCase().includes(q))) return true;
      const body = docs?.skills[s.id]?.body;
      return Boolean(body && body.toLowerCase().includes(q));
    });
  }, [query, catFilter, docs]);

  const activeDocMeta = selectedDoc.kind === 'skill' ? getBlenderSkill(selectedDoc.id) : undefined;
  const activeDocMarkdown = useMemo(() => {
    if (!docs) return '';
    if (selectedDoc.kind === 'shared') return docs.sharedRefs[selectedDoc.file] || '';
    const entry = docs.skills[selectedDoc.id];
    if (!entry) return '';
    return selectedDoc.ref ? entry.refs[selectedDoc.ref] || '' : entry.body;
  }, [docs, selectedDoc]);

  const activeDocFilename = selectedDoc.kind === 'shared'
    ? selectedDoc.file
    : selectedDoc.ref
      ? `${selectedDoc.id}-${selectedDoc.ref}`
      : `${selectedDoc.id}-SKILL.md`;

  const totalQaItems = useMemo(() => BLENDER_VALIDATION_GROUPS.reduce((sum, g) => sum + g.items.length, 0), []);
  const doneQaItems = useMemo(
    () => BLENDER_VALIDATION_GROUPS.reduce((sum, g) => sum + g.items.filter((it) => qaChecked[it.id]).length, 0),
    [qaChecked],
  );
  const qaPct = totalQaItems ? Math.round((doneQaItems / totalQaItems) * 100) : 0;

  // Theme-consistent utility classes using defined --ws-* variables
  const card = 'rounded-2xl border border-[var(--ws-border)] bg-[var(--ws-card)] p-4 shadow-2xs';
  const inputCls = 'w-full rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-surface)] px-3 py-2 text-[13px] text-[var(--ws-ink)] placeholder:text-[var(--ws-muted)] outline-none focus:border-[var(--ws-accent)]';
  const labelCls = 'block text-[11.5px] font-semibold text-[var(--ws-muted)] mb-1';
  const btnSoft = 'inline-flex items-center gap-1.5 rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-card)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ws-ink)] transition hover:bg-[var(--ws-surface-hover)] disabled:opacity-45 cursor-pointer';
  const btnCta = 'inline-flex items-center gap-1.5 rounded-xl bg-[var(--ws-cta-bg)] px-3.5 py-2 text-[12.5px] font-semibold text-[var(--ws-cta-ink)] transition hover:opacity-90 disabled:opacity-45 cursor-pointer';

  const SUB_TABS: Array<{ id: SubTab; key: BlenderKey; icon: typeof Box }> = [
    { id: 'director', key: 'sub_director', icon: Sparkles },
    { id: 'library', key: 'sub_library', icon: BookOpen },
    { id: 'reference', key: 'sub_reference', icon: Camera },
    { id: 'qa', key: 'sub_qa', icon: ClipboardCheck },
    { id: 'script', key: 'sub_script', icon: FileCode2 },
  ];

  return (
    <section className="space-y-4 text-[var(--ws-ink)]" data-testid="ws-blender-panel">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-xl font-black text-[var(--ws-ink)]">
              <Box className="h-5 w-5 shrink-0 text-[var(--ws-accent)]" />
              {wsText(lang, 'tab_blender')}
            </h2>
            <span className="rounded-full bg-[var(--ws-accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ws-accent)]">
              {num(BLENDER_PACK_META.skillCount)} · {num(BLENDER_PACK_META.referenceCount)} refs · v{BLENDER_PACK_META.version}
            </span>
          </div>
          <p className="max-w-3xl text-[13px] leading-relaxed text-[var(--ws-ink-2)]">{b('intro')}</p>
        </div>
        {flash && (
          <span role="status" className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-[12px] font-bold text-emerald-600 dark:text-emerald-400">
            <Check className="h-3.5 w-3.5" />{flash}
          </span>
        )}
      </div>

      {/* Honest execution notice */}
      <div className="flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-[12px] leading-relaxed text-[var(--ws-ink)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p>{b('honest_banner')}</p>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label={wsText(lang, 'tab_blender')}>
        {SUB_TABS.map(({ id, key, icon: Icon }) => {
          const active = sub === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`blender-sub-${id}`}
              onClick={() => setSub(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-bold transition cursor-pointer ${
                active
                  ? 'bg-[var(--ws-cta-bg)] text-[var(--ws-cta-ink)]'
                  : 'border border-[var(--ws-border)] bg-[var(--ws-card)] text-[var(--ws-ink-2)] hover:bg-[var(--ws-surface-hover)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{b(key)}</span>
            </button>
          );
        })}
      </div>

      {/* ── 1. DIRECTOR & BRIEF ── */}
      {sub === 'director' && (
        <div className="space-y-4">
          <div className={`${card} space-y-3`}>
            <div>
              <p className={labelCls}>{b('presets')}</p>
              <div className="flex flex-wrap gap-1.5">
                {BLENDER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`blender-preset-${p.id}`}
                    onClick={() => applyPreset(p)}
                    className="rounded-full border border-[var(--ws-border)] bg-[var(--ws-surface)] px-3 py-1 text-[11.5px] font-semibold text-[var(--ws-ink)] transition hover:border-[var(--ws-accent)] hover:bg-[var(--ws-accent-soft)] cursor-pointer"
                  >
                    {lang === 'ar' ? p.labelAr : p.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={labelCls} htmlFor="bl-prompt">{b('prompt_label')}</label>
              <textarea
                id="bl-prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                dir="auto"
                rows={3}
                maxLength={2000}
                placeholder={b('prompt_ph')}
                className={inputCls}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className={labelCls} htmlFor="bl-name">{b('asset_name')}</label>
                <input id="bl-name" value={assetName} onChange={(e) => setAssetName(e.target.value)} dir="ltr" className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="bl-type">{b('asset_type')}</label>
                <select id="bl-type" value={assetType} onChange={(e) => setAssetType(e.target.value as BlenderAssetType)} className={inputCls}>
                  {ASSET_TYPES.map((v) => <option key={v} value={v}>{prettyEnum(v)}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="bl-purpose">{b('purpose')}</label>
                <select id="bl-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value as BlenderAssetPurpose)} className={inputCls}>
                  {PURPOSES.map((v) => <option key={v} value={v}>{prettyEnum(v)}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="bl-style">{b('style')}</label>
                <select id="bl-style" value={style} onChange={(e) => setStyle(e.target.value as BlenderStyleId)} className={inputCls}>
                  {STYLES.map((v) => <option key={v} value={v}>{prettyEnum(v)}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="bl-target">{b('target')}</label>
                <select id="bl-target" value={target} onChange={(e) => setTarget(e.target.value as BlenderTarget)} className={inputCls}>
                  {TARGETS.map((v) => <option key={v} value={v}>{prettyEnum(v)}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="bl-platform">{b('platform')}</label>
                <select id="bl-platform" value={platform} onChange={(e) => setPlatform(e.target.value as BlenderPlatform)} className={inputCls}>
                  {PLATFORMS.map((v) => <option key={v} value={v}>{v.toUpperCase()}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="bl-engine">{b('engine')}</label>
                <select id="bl-engine" value={engine} onChange={(e) => setEngine(e.target.value as BlenderEngine)} className={inputCls}>
                  {ENGINES.map((v) => <option key={v} value={v}>{v.toUpperCase()}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="bl-anim">{b('animation')}</label>
                <select id="bl-anim" value={animation} onChange={(e) => setAnimation(e.target.value as BlenderAnimation)} className={inputCls}>
                  {ANIMS.map((v) => <option key={v} value={v}>{prettyEnum(v)}</option>)}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-4 pt-1">
              <div className="w-48">
                <label className={labelCls} htmlFor="bl-tris">{b('custom_tris')}</label>
                <LocalizedNumberInput
                  id="bl-tris"
                  lang={lang}
                  value={customTris}
                  onValue={setCustomTris}
                  integer
                  min={50}
                  max={5_000_000}
                  placeholder={num(plan.polyBudget.recommendedTris)}
                  ariaLabel={b('custom_tris')}
                  className={inputCls}
                />
              </div>
              <label className="inline-flex items-center gap-2 pb-2 text-[12.5px] font-semibold text-[var(--ws-ink)] cursor-pointer">
                <input type="checkbox" checked={hasReference} onChange={(e) => setHasReference(e.target.checked)} className="h-4 w-4 accent-[var(--ws-accent)]" />
                {b('ref_mode')}
              </label>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[var(--ws-border)] pt-3">
              <button
                type="button"
                className={btnCta}
                data-testid="blender-ask-shaheen"
                disabled={!ai || aiBusy || !prompt.trim()}
                onClick={() => { void draftWithShaheen(); }}
              >
                {aiBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {b('ask_shaheen')}
              </button>
              {aiBusy && (
                <button type="button" className={btnSoft} onClick={() => abortRef.current?.abort()}>
                  <X className="h-3.5 w-3.5" />{b('cancel')}
                </button>
              )}
              <button
                type="button"
                className={btnSoft}
                onClick={() => onSendToChat(prompt.trim() || plan.assetName, { name: `${plan.assetName}-brief.md`, text: briefMd })}
              >
                <Send className="h-3.5 w-3.5" />{b('send_chat')}
              </button>
              <button type="button" className={btnSoft} onClick={() => setSub('script')}>
                <FileCode2 className="h-3.5 w-3.5" />{b('sub_script')}
              </button>
            </div>

            {!ai && <p className="text-[11.5px] text-[var(--ws-muted)]">{b('ai_off')}</p>}
            {aiBusy && <p role="status" className="text-[12.5px] font-medium text-[var(--ws-accent)]">{b('asking')}</p>}
            {aiError && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-[12.5px] text-rose-600 dark:text-rose-300">{aiError}</p>}
          </div>

          {aiReply && (
            <div className={`${card} space-y-2`} data-testid="blender-ai-reply">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14px] font-black text-[var(--ws-ink)]">{b('ask_shaheen')}</h3>
                <div className="flex gap-1.5">
                  <button type="button" className={btnSoft} onClick={() => copyText(aiReply)}><Copy className="h-3.5 w-3.5" />{b('copy')}</button>
                  <button type="button" className={btnSoft} onClick={() => saveToFiles(`${plan.assetName}-shaheen-plan.md`, aiReply)}><Save className="h-3.5 w-3.5" />{b('save_file')}</button>
                </div>
              </div>
              <div className="max-h-[32rem] overflow-y-auto text-[13.5px]">
                <ShaheenMarkdown text={aiReply} variant="workspace" />
              </div>
            </div>
          )}

          {/* Routed Active Skills */}
          <div className={`${card} space-y-2.5`}>
            <h3 className="text-[13.5px] font-black">{b('active_skills')} ({num(plan.activeSkills.length)})</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {plan.activeSkills.map(({ skill, reason }, idx) => (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => openSkillInLibrary(skill.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                    reason === 'orchestrator'
                      ? 'border-[var(--ws-accent)] bg-[var(--ws-accent-soft)] text-[var(--ws-accent)]'
                      : 'border-[var(--ws-border)] bg-[var(--ws-surface)] text-[var(--ws-ink)] hover:border-[var(--ws-accent)]'
                  }`}
                >
                  <span className="text-[10.5px] text-[var(--ws-muted)] tabular-nums">{num(idx + 1)}</span>
                  <span dir="ltr">{skill.id}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Budgets + Naming grid */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={`${card} space-y-2.5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[13.5px] font-black">{b('budgets')}</h3>
                <span className="rounded-full bg-[var(--ws-surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ws-ink-2)]" dir="ltr">
                  {plan.polyBudget.textureRes}px
                </span>
              </div>
              <p className="text-[12.5px] text-[var(--ws-ink-2)]">
                <strong className="text-[var(--ws-ink)] tabular-nums">{num(plan.polyBudget.recommendedTris)}</strong> tris{' '}
                <span className="text-[var(--ws-muted)]">({num(plan.polyBudget.minTris)}–{num(plan.polyBudget.maxTris)})</span>
                {' · '}<span className="text-[var(--ws-muted)]">{plan.polyBudget.modifierNote}</span>
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-start text-[12px]">
                  <thead>
                    <tr className="border-b border-[var(--ws-border)] text-[var(--ws-muted)]">
                      <th className="py-1.5 text-start font-semibold">LOD</th>
                      <th className="py-1.5 text-start font-semibold">%</th>
                      <th className="py-1.5 text-start font-semibold">Triangles</th>
                      <th className="py-1.5 text-start font-semibold">Distance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.polyBudget.lods.map((l) => (
                      <tr key={l.level} className="border-b border-[var(--ws-border)]/60 last:border-0">
                        <td className="py-1.5 font-mono font-bold" dir="ltr">{l.level}</td>
                        <td className="py-1.5 tabular-nums">{num(l.pct)}%</td>
                        <td className="py-1.5 font-bold tabular-nums">{num(l.tris)}</td>
                        <td className="py-1.5 text-[var(--ws-muted)]" dir="ltr">{l.distance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className={`${card} space-y-2.5`}>
              <h3 className="text-[13.5px] font-black">{b('naming')}</h3>
              <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1.5 text-[12px]">
                <dt className="text-[var(--ws-muted)]">Collection</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.collection}</dd>
                <dt className="text-[var(--ws-muted)]">Mesh</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.mesh}</dd>
                <dt className="text-[var(--ws-muted)]">Material</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.material}</dd>
                <dt className="text-[var(--ws-muted)]">Textures</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.textures.baseColor} / _N / _ORM</dd>
                <dt className="text-[var(--ws-muted)]">Camera</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.camera}</dd>
                <dt className="text-[var(--ws-muted)]">Lights</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.keyLight}, {plan.naming.rimLight}</dd>
                {target === 'game' && (<><dt className="text-[var(--ws-muted)]">Collision</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.collision}</dd></>)}
                {plan.naming.armature && (<><dt className="text-[var(--ws-muted)]">Armature</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.armature}</dd></>)}
                {plan.naming.animation && (<><dt className="text-[var(--ws-muted)]">Animation</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.animation}</dd></>)}
                {plan.naming.geoNodes && (<><dt className="text-[var(--ws-muted)]">Geo Nodes</dt><dd className="truncate font-mono text-[var(--ws-ink)]" dir="ltr">{plan.naming.geoNodes}</dd></>)}
              </dl>
            </div>
          </div>

          {/* Pipeline phases & Brief Export */}
          <div className={`${card} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-black">{b('phases')}</h3>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className={btnSoft} onClick={() => copyText(briefMd)}><Copy className="h-3.5 w-3.5" />{b('copy')}</button>
                <button type="button" className={btnSoft} onClick={() => downloadText(`${plan.assetName}-brief.md`, briefMd, 'text/markdown;charset=utf-8')}><Download className="h-3.5 w-3.5" />{b('download')} .md</button>
                <button type="button" className={btnSoft} onClick={() => saveToFiles(`${plan.assetName}-brief.md`, briefMd)}><Save className="h-3.5 w-3.5" />{b('save_file')}</button>
              </div>
            </div>
            <ol className="grid gap-1.5 sm:grid-cols-2">
              {plan.pipelinePhases.map((phase, i) => (
                <li key={phase} className="flex items-start gap-2 rounded-xl bg-[var(--ws-surface)] px-3 py-2 text-[12.5px]">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--ws-card)] text-[10.5px] font-bold text-[var(--ws-accent)] tabular-nums">{num(i + 1)}</span>
                  <span>{phase}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* ── 2. SKILLS LIBRARY (95 skills & 175 references) ── */}
      {sub === 'library' && (
        <div className="space-y-3" data-testid="blender-library">
          <div className={`${card} space-y-2.5`}>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-surface)] px-3 py-2">
                <Search className="h-4 w-4 shrink-0 text-[var(--ws-muted)]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  dir="auto"
                  placeholder={b('search_ph')}
                  aria-label={b('search_ph')}
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--ws-ink)] placeholder:text-[var(--ws-muted)] outline-none"
                />
                {query && (
                  <button type="button" onClick={() => setQuery('')} aria-label={wsText(lang, 'close')} className="text-[var(--ws-muted)] hover:text-[var(--ws-ink)] cursor-pointer">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <span className="text-[12px] font-bold text-[var(--ws-muted)] tabular-nums">{num(filteredSkills.length)} / {num(BLENDER_SKILLS.length)}</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCatFilter('all')}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition cursor-pointer ${catFilter === 'all' ? 'bg-[var(--ws-cta-bg)] text-[var(--ws-cta-ink)]' : 'bg-[var(--ws-surface)] text-[var(--ws-ink-2)] hover:bg-[var(--ws-surface-hover)]'}`}
              >
                {b('all_cats')} ({num(BLENDER_SKILLS.length)})
              </button>
              {BLENDER_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition cursor-pointer ${catFilter === cat ? 'bg-[var(--ws-cta-bg)] text-[var(--ws-cta-ink)]' : 'bg-[var(--ws-surface)] text-[var(--ws-ink-2)] hover:bg-[var(--ws-surface-hover)]'}`}
                >
                  {blCatText(lang, cat)} ({num(categoryCounts.get(cat) || 0)})
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-[320px,1fr]">
            {/* Left list: shared refs + filtered skills */}
            <div className={`${card} max-h-[38rem] space-y-3 overflow-y-auto`}>
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--ws-muted)]">{b('shared_refs')} ({num(BLENDER_SHARED_REFS.length)})</p>
                <div className="space-y-1">
                  {BLENDER_SHARED_REFS.map((r) => {
                    const active = selectedDoc.kind === 'shared' && selectedDoc.file === r.file;
                    return (
                      <button
                        key={r.file}
                        type="button"
                        onClick={() => { ensureDocs(); setSelectedDoc({ kind: 'shared', file: r.file }); }}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-start text-[12px] font-medium transition cursor-pointer ${active ? 'bg-[var(--ws-accent-soft)] text-[var(--ws-accent)]' : 'text-[var(--ws-ink-2)] hover:bg-[var(--ws-surface-hover)]'}`}
                      >
                        <span className="truncate">{r.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[var(--ws-border)] pt-2.5">
                {filteredSkills.length === 0 ? (
                  <p className="py-6 text-center text-[12.5px] text-[var(--ws-muted)]">{b('no_matches')}</p>
                ) : (
                  <div className="space-y-1">
                    {filteredSkills.map((s) => {
                      const active = selectedDoc.kind === 'skill' && selectedDoc.id === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          data-testid={`blender-skill-${s.id}`}
                          onClick={() => { ensureDocs(); setSelectedDoc({ kind: 'skill', id: s.id }); }}
                          className={`w-full rounded-xl border px-2.5 py-2 text-start transition cursor-pointer ${
                            active
                              ? 'border-[var(--ws-accent)] bg-[var(--ws-accent-soft)]'
                              : 'border-transparent hover:bg-[var(--ws-surface-hover)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[12.5px] font-bold text-[var(--ws-ink)]" dir="ltr">{s.id}</span>
                            {s.refs.length > 0 && <span className="shrink-0 text-[10px] text-[var(--ws-muted)] tabular-nums">{num(s.refs.length)} ref</span>}
                          </div>
                          <p className="line-clamp-1 text-[11px] text-[var(--ws-muted)]">{blCatText(lang, s.category)} · {s.title}</p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right reader */}
            <div className={`${card} flex min-h-[26rem] max-h-[38rem] flex-col gap-3 overflow-hidden`}>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--ws-border)] pb-2.5">
                <div className="min-w-0">
                  <h3 className="truncate text-[15px] font-black text-[var(--ws-ink)]" dir="ltr">
                    {selectedDoc.kind === 'shared' ? selectedDoc.file : `${selectedDoc.id}${selectedDoc.ref ? ` / ${selectedDoc.ref}` : ''}`}
                  </h3>
                  {activeDocMeta && (
                    <p className="mt-0.5 text-[12px] text-[var(--ws-muted)]">{blCatText(lang, activeDocMeta.category)} · {activeDocMeta.title}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedDoc.kind === 'skill' && (
                    <button
                      type="button"
                      className={btnSoft}
                      onClick={() => {
                        setPrompt((prev) => `${prev.trim()} [${selectedDoc.id}]`.trim());
                        setSub('director');
                      }}
                    >
                      <Sparkles className="h-3.5 w-3.5" />{b('add_to_brief')}
                    </button>
                  )}
                  <button type="button" className={btnSoft} disabled={!activeDocMarkdown} onClick={() => copyText(activeDocMarkdown)}><Copy className="h-3.5 w-3.5" />{b('copy')}</button>
                  <button type="button" className={btnSoft} disabled={!activeDocMarkdown} onClick={() => saveToFiles(activeDocFilename, activeDocMarkdown)}><Save className="h-3.5 w-3.5" />{b('save_file')}</button>
                  <button type="button" className={btnSoft} disabled={!activeDocMarkdown} onClick={() => onSendToChat(lang === 'ar' ? `اشرحلي وطبق معاي مهارة ${activeDocFilename} في بلندر` : `Explain and help me apply the Blender guide ${activeDocFilename}`, { name: activeDocFilename, text: activeDocMarkdown })}><Send className="h-3.5 w-3.5" />{b('send_chat')}</button>
                </div>
              </div>

              {activeDocMeta && activeDocMeta.refs.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDoc({ kind: 'skill', id: activeDocMeta.id })}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${selectedDoc.kind === 'skill' && !selectedDoc.ref ? 'bg-[var(--ws-cta-bg)] text-[var(--ws-cta-ink)]' : 'bg-[var(--ws-surface)] text-[var(--ws-ink-2)]'}`}
                  >
                    SKILL.md
                  </button>
                  {activeDocMeta.refs.map((r) => (
                    <button
                      key={r.file}
                      type="button"
                      onClick={() => setSelectedDoc({ kind: 'skill', id: activeDocMeta.id, ref: r.file })}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${selectedDoc.kind === 'skill' && selectedDoc.ref === r.file ? 'bg-[var(--ws-cta-bg)] text-[var(--ws-cta-ink)]' : 'bg-[var(--ws-surface)] text-[var(--ws-ink-2)]'}`}
                    >
                      {r.title}
                    </button>
                  ))}
                </div>
              )}

              <div className="min-h-0 flex-1 overflow-y-auto pe-1 text-[13px]" dir="ltr">
                {docsLoading ? (
                  <p className="flex items-center gap-2 py-10 text-[var(--ws-muted)]"><Loader2 className="h-4 w-4 animate-spin" />{b('loading_docs')}</p>
                ) : docsError ? (
                  <p className="py-10 text-rose-600 dark:text-rose-400">{wsText(lang, 'failed')}</p>
                ) : activeDocMarkdown ? (
                  <ShaheenMarkdown text={activeDocMarkdown} variant="workspace" />
                ) : (
                  <p className="py-10 text-[var(--ws-muted)]">{b('pick_skill')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 3. REFERENCE IMAGE MATCH WORKSHEET ── */}
      {sub === 'reference' && (
        <div className={`${card} space-y-4`} data-testid="blender-reference">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><label className={labelCls}>{b('asset_name')}</label><input value={refInput.assetName} onChange={(e) => setRefInput({ ...refInput, assetName: e.target.value })} className={inputCls} dir="auto" /></div>
            <div><label className={labelCls}>Target</label><input value={refInput.target} onChange={(e) => setRefInput({ ...refInput, target: e.target.value })} className={inputCls} dir="auto" /></div>
            <div><label className={labelCls}>Match goal</label><input value={refInput.matchGoal} onChange={(e) => setRefInput({ ...refInput, matchGoal: e.target.value })} className={inputCls} dir="auto" /></div>
            <div className="sm:col-span-2 lg:col-span-3"><label className={labelCls}>Reference description / URL</label><input value={refInput.referenceDesc} onChange={(e) => setRefInput({ ...refInput, referenceDesc: e.target.value })} className={inputCls} dir="auto" placeholder="Describe the photo, key shapes, or URL…" /></div>
            <div><label className={labelCls}>Camera angle</label><input value={refInput.cameraAngle} onChange={(e) => setRefInput({ ...refInput, cameraAngle: e.target.value })} className={inputCls} dir="auto" /></div>
            <div>
              <label className={labelCls}>Lens (mm)</label>
              <LocalizedNumberInput lang={lang} value={refInput.lensMm} onValue={(n) => setRefInput({ ...refInput, lensMm: Number.isFinite(n) ? n : 50 })} integer min={12} max={200} ariaLabel="Lens mm" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Subject fill (%)</label>
              <LocalizedNumberInput lang={lang} value={refInput.subjectFillPct} onValue={(n) => setRefInput({ ...refInput, subjectFillPct: Number.isFinite(n) ? n : 65 })} integer min={10} max={100} ariaLabel="Subject fill percent" className={inputCls} />
            </div>
            <div><label className={labelCls}>Key light</label><input value={refInput.keyLight} onChange={(e) => setRefInput({ ...refInput, keyLight: e.target.value })} className={inputCls} dir="auto" /></div>
            <div><label className={labelCls}>Rim light</label><input value={refInput.rimLight} onChange={(e) => setRefInput({ ...refInput, rimLight: e.target.value })} className={inputCls} dir="auto" /></div>
            <div><label className={labelCls}>Environment</label><input value={refInput.environment} onChange={(e) => setRefInput({ ...refInput, environment: e.target.value })} className={inputCls} dir="auto" /></div>
            <div><label className={labelCls}>Primary masses</label><input value={refInput.primaryMasses} onChange={(e) => setRefInput({ ...refInput, primaryMasses: e.target.value })} className={inputCls} dir="auto" /></div>
            <div><label className={labelCls}>Dimensions (m)</label><input value={refInput.dimensions} onChange={(e) => setRefInput({ ...refInput, dimensions: e.target.value })} className={inputCls} dir="auto" /></div>
            <div><label className={labelCls}>Surfaces</label><input value={refInput.surfaces} onChange={(e) => setRefInput({ ...refInput, surfaces: e.target.value })} className={inputCls} dir="auto" /></div>
          </div>

          <div>
            <p className={labelCls}>Palette (Hex)</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Object.entries(refInput.palette).map(([role, hex]) => (
                <label key={role} className="flex items-center gap-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-surface)] p-2 text-[11.5px]">
                  <input
                    type="color"
                    value={hex}
                    onChange={(e) => setRefInput({ ...refInput, palette: { ...refInput.palette, [role]: e.target.value } })}
                    className="h-7 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent"
                  />
                  <span className="min-w-0 truncate">
                    <span className="block font-bold text-[var(--ws-ink)]">{role}</span>
                    <span className="font-mono text-[10.5px] text-[var(--ws-muted)]" dir="ltr">{hex}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className={labelCls}>Hero features (one per line)</label>
            <textarea rows={3} value={refInput.heroFeatures} onChange={(e) => setRefInput({ ...refInput, heroFeatures: e.target.value })} className={inputCls} dir="auto" />
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnCta} onClick={() => onSendToChat(lang === 'ar' ? 'ابني خطة مطابقة الصورة المرجعية دي في بلندر مع سكريبت bpy مبدئي' : 'Build a Blender reference-image match plan and starter bpy script from this analysis', { name: `${refInput.assetName || 'asset'}-reference.md`, text: refMd })}>
              <Send className="h-3.5 w-3.5" />{b('send_chat')}
            </button>
            <button type="button" className={btnSoft} onClick={() => copyText(refMd)}><Copy className="h-3.5 w-3.5" />{b('copy')}</button>
            <button type="button" className={btnSoft} onClick={() => downloadText(`${refInput.assetName || 'asset'}-reference.md`, refMd, 'text/markdown;charset=utf-8')}><Download className="h-3.5 w-3.5" />{b('download')} .md</button>
            <button type="button" className={btnSoft} onClick={() => saveToFiles(`${refInput.assetName || 'asset'}-reference.md`, refMd)}><Save className="h-3.5 w-3.5" />{b('save_file')}</button>
          </div>
        </div>
      )}

      {/* ── 4. QA CHECKLIST & STANDARDS ── */}
      {sub === 'qa' && (
        <div className="space-y-4" data-testid="blender-qa">
          <div className={`${card} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-[14px] font-black">{b('qa_progress')}: {num(doneQaItems)} / {num(totalQaItems)} ({num(qaPct)}%)</h3>
                <div className="h-2 w-56 overflow-hidden rounded-full bg-[var(--ws-surface)]">
                  <div className="h-full rounded-full bg-[var(--ws-accent)] transition-all" style={{ width: `${qaPct}%` }} />
                </div>
              </div>
              <button type="button" className={btnSoft} onClick={() => setQaChecked({})}>
                <RotateCcw className="h-3.5 w-3.5" />{b('reset_qa')}
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {BLENDER_VALIDATION_GROUPS.map((group) => (
                <div key={group.id} className="space-y-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-surface)] p-3">
                  <h4 className="flex items-center gap-1.5 text-[12.5px] font-black text-[var(--ws-ink)]">
                    <CheckCircle2 className="h-4 w-4 text-[var(--ws-accent)]" />
                    {ar ? group.titleAr : group.titleEn}
                  </h4>
                  <ul className="space-y-1.5">
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <label className="flex items-start gap-2 text-[12px] text-[var(--ws-ink-2)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(qaChecked[item.id])}
                            onChange={(e) => setQaChecked((prev) => ({ ...prev, [item.id]: e.target.checked }))}
                            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--ws-accent)]"
                          />
                          <span className={qaChecked[item.id] ? 'line-through opacity-70' : ''}>{ar ? item.ar : item.en}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className={`${card} space-y-2`}>
            <h3 className="text-[14px] font-black">{b('mcp_title')}</h3>
            <p className="text-[12.5px] leading-relaxed text-[var(--ws-ink-2)]">{b('mcp_desc')}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" className={btnSoft} onClick={() => { ensureDocs(); setSelectedDoc({ kind: 'shared', file: 'mcp-integration.md' }); setSub('library'); }}>
                <BookOpen className="h-3.5 w-3.5" />mcp-integration.md
              </button>
              <button type="button" className={btnSoft} onClick={() => { ensureDocs(); setSelectedDoc({ kind: 'shared', file: 'mcp-tools.md' }); setSub('library'); }}>
                <BookOpen className="h-3.5 w-3.5" />mcp-tools.md
              </button>
              <button type="button" className={btnSoft} onClick={() => { ensureDocs(); setSelectedDoc({ kind: 'shared', file: 'naming-conventions.md' }); setSub('library'); }}>
                <BookOpen className="h-3.5 w-3.5" />naming-conventions.md
              </button>
              <button type="button" className={btnSoft} onClick={() => { ensureDocs(); setSelectedDoc({ kind: 'shared', file: 'polycount-budgets.md' }); setSub('library'); }}>
                <BookOpen className="h-3.5 w-3.5" />polycount-budgets.md
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 5. BPY PYTHON SCRIPT GENERATOR ── */}
      {sub === 'script' && (
        <div className={`${card} space-y-3`} data-testid="blender-script">
          <p className="rounded-xl bg-[var(--ws-surface)] p-2.5 text-[12px] text-[var(--ws-ink-2)]">{b('script_note')}</p>
          <div className="flex flex-wrap items-center gap-4 text-[12.5px]">
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={includeAudit} onChange={(e) => setIncludeAudit(e.target.checked)} className="h-4 w-4 accent-[var(--ws-accent)]" />
              {b('include_audit')}
            </label>
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={includeExport} onChange={(e) => setIncludeExport(e.target.checked)} className="h-4 w-4 accent-[var(--ws-accent)]" />
              {b('include_export')}
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnCta} onClick={() => copyText(bpyCode)}><Copy className="h-3.5 w-3.5" />{b('copy')}</button>
            <button type="button" className={btnSoft} onClick={() => downloadText(`${plan.assetName}_setup.py`, bpyCode, 'text/x-python;charset=utf-8')}><Download className="h-3.5 w-3.5" />{b('download')} .py</button>
            <button type="button" className={btnSoft} onClick={() => saveToFiles(`${plan.assetName}_setup.py`, bpyCode)}><Save className="h-3.5 w-3.5" />{b('save_file')}</button>
            <button type="button" className={btnSoft} onClick={() => onOpenCode(bpyCode)}><Code2 className="h-3.5 w-3.5" />{b('open_code')}</button>
          </div>
          <pre dir="ltr" className="max-h-[34rem] overflow-auto rounded-xl border border-neutral-800 bg-[#0d0d0d] p-4 font-mono text-[12px] leading-relaxed text-neutral-100">
            <code>{bpyCode}</code>
          </pre>
        </div>
      )}

      {/* MIT Attribution */}
      <p className="text-center text-[11px] text-[var(--ws-muted)]">{b('attribution')}</p>
    </section>
  );
}
