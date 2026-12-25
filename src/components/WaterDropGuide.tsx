import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines, Droplets, Globe, Play, Square, Volume2 } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { SUPPORTED_LANGUAGES } from '../types/i18n';
import { loc, pickArEn } from '../لغات/localize';
import { isRTL } from '../لغات/localizedContent';
import { WATER_GUIDE_CHAPTERS } from '../data/waterGuideScripts';
import { readAloud } from '../utils/readAloud';
import { playLocalVoice, unlockLocalAudio } from '../utils/localVoicePlayer';
import { localVoiceOptions } from '../utils/localVoiceCatalog';
import { chosenVoice, savedVoiceChoice } from '../utils/voiceChoice';
import { speechLocaleFor } from '../utils/shaheenVoice';
import { currentStoreCountry } from '../utils/storeCheckout';

/**
 * «نقطة المية»: an immersive particle river across the home page hero that gathers into one glowing
 * droplet — and the droplet explains the site out loud.
 *
 * Visual: an original canvas river (particles ride curved lanes, pinch at the droplet, then open out
 * again; the droplet itself is formed by orbiting particles). It reacts gently to the pointer, pauses
 * offscreen, and holds a still frame under reduced motion.
 *
 * Voice (the point of the piece — it must actually be heard):
 *   1. the site's human voice server (readAloud) when this deployment has one;
 *   2. the site's own offline local voices (playLocalVoice) — works on static hosting, no network;
 *   3. the device's built-in voices (speechSynthesis) with the visitor's saved choice.
 * The first engine that speaks is remembered for the rest of the visit, and the UI names the active one.
 * The written tour is always on screen under the river.
 */

const CHAPTERS = WATER_GUIDE_CHAPTERS;
const SENTENCE_END = new Set(['.', '!', '?', '؟', '。', '！', '？', '…']);

function toSentences(text: string): string[] {
  const out: string[] = [];
  let buf = '';
  for (const ch of text) {
    buf += ch;
    if (SENTENCE_END.has(ch)) {
      const s = buf.trim();
      if (s) out.push(s);
      buf = '';
    }
  }
  const rest = buf.trim();
  if (rest) out.push(rest);
  return out.length ? out : [text];
}

const normalizeLoose = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Which sentence is the spoken group from? Best-effort: spoken text may be lightly reworded. */
function sentenceIndexForChunk(sentences: string[], chunk: string): number {
  const needle = normalizeLoose(chunk).slice(0, 30);
  if (!needle) return -1;
  return sentences.findIndex((s) => {
    const hay = normalizeLoose(s);
    return hay.includes(needle) || needle.includes(hay.slice(0, 30));
  });
}

/* ─────────────────────────────── voice cascade ─────────────────────────────── */

type EngineId = 'human' | 'local' | 'device';

interface SpeakCallbacks {
  onEngine: (engine: EngineId) => void;
  onSentence: (index: number) => void;
  onEnd: () => void;
  onFail: () => void;
}

/** Wait (briefly) for the device voices to appear, then return whatever is available. */
function deviceVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const ready = synth.getVoices();
  if (ready.length) return Promise.resolve(ready);
  return new Promise((resolve) => {
    const done = () => { cleanup(); resolve(synth.getVoices()); };
    const cleanup = () => window.clearTimeout(timer);
    const timer = window.setTimeout(done, 1200);
    synth.addEventListener?.('voiceschanged', done, { once: true });
  });
}

/**
 * Speaks `text` in `lang` with the first working engine: human voice → the site's offline local
 * voices → the device's voices. `pref.current` remembers the winner for later chapters.
 * Returns a stop function.
 */
function speakCascade(
  text: string,
  lang: SupportedLanguage,
  pref: { current: EngineId[] },
  cbs: SpeakCallbacks,
): () => void {
  let cancelled = false;
  let activeStop: (() => void) | null = null;
  let attempt = 0;
  const order = [...pref.current];
  const sentences = toSentences(text);

  const win = (engine: EngineId) => {
    pref.current = [engine, ...order.filter((e) => e !== engine)];
  };
  const finish = () => {
    if (cancelled) return;
    cancelled = true;
    cbs.onEnd();
  };
  const failAll = () => {
    if (cancelled) return;
    cancelled = true;
    cbs.onFail();
  };

  const tryAttempt = () => {
    if (cancelled) return;
    const engine = order[attempt++];
    if (!engine) { failAll(); return; }
    let settled = false;
    let began = false;
    const begin = () => {
      if (began || cancelled || settled) return;
      began = true;
      win(engine);
      cbs.onEngine(engine);
    };
    const giveUp = () => {
      if (cancelled || settled) return;
      settled = true;
      if (began) finish(); else tryAttempt();
    };

    if (engine === 'human') {
      activeStop = readAloud(text, {
        language: lang,
        onChunk: (chunk) => {
          if (cancelled || settled) return;
          begin();
          const at = sentenceIndexForChunk(sentences, chunk);
          if (at >= 0) cbs.onSentence(at);
        },
        onNoVoice: giveUp,
        onEnd: giveUp,
      });
      return;
    }

    if (engine === 'local') {
      const chunks = sentences.filter((s) => s.length <= 600);
      const options = localVoiceOptions(lang);
      const choice = savedVoiceChoice();
      const picked = options.find((o) => choice.gender && o.gender === choice.gender)
        ?? options.find((o) => o.gender === 'male') ?? options[0];
      if (!picked || !chunks.length) { giveUp(); return; }
      try { unlockLocalAudio(); } catch { /* the player retries inside */ }
      activeStop = playLocalVoice(chunks, {
        name: picked.name, language: lang, rate: choice.rate, pitch: choice.pitch,
        onChunk: (_chunkText, index) => {
          if (cancelled || settled) return;
          begin();
          cbs.onSentence(index);
        },
        onEnd: giveUp,
        onError: giveUp,
      });
      return;
    }

    // Device voices — the guaranteed floor, so the droplet always speaks somewhere.
    if (!('speechSynthesis' in window)) { giveUp(); return; }
    const synth = window.speechSynthesis;
    let stopped = false;
    let index = 0;
    const choice = savedVoiceChoice();
    const locale = speechLocaleFor(lang, currentStoreCountry());
    const speakNext = async () => {
      if (stopped || cancelled || settled) return;
      if (index >= sentences.length) { giveUp(); return; }
      const voices = await deviceVoices();
      if (stopped || cancelled || settled) return;
      const utterance = new SpeechSynthesisUtterance(sentences[index]);
      utterance.lang = locale;
      const voice = chosenVoice(voices, locale, lang, choice);
      if (voice) utterance.voice = voice;
      utterance.rate = choice.rate;
      utterance.pitch = choice.pitch;
      utterance.onstart = () => {
        if (stopped || cancelled || settled) return;
        begin();
        cbs.onSentence(index);
      };
      utterance.onend = () => {
        if (stopped || cancelled || settled) return;
        index += 1;
        void speakNext();
      };
      utterance.onerror = (event) => {
        if (stopped || cancelled || settled) return;
        if (event.error === 'interrupted' || event.error === 'canceled') return;
        index += 1;
        if (index >= sentences.length) giveUp(); else void speakNext();
      };
      synth.cancel();
      synth.speak(utterance);
    };
    activeStop = () => { stopped = true; try { synth.cancel(); } catch { /* already quiet */ } };
    void speakNext();
  };

  tryAttempt();
  return () => { cancelled = true; activeStop?.(); };
}

/* ─────────────────────────────── canvas river ─────────────────────────────── */

interface RiverParticle { t: number; lane: number; speed: number; size: number; depth: number; sprite: number; wob: number }
interface Orbiter { a: number; r: number; speed: number; size: number; sprite: number; bob: number }
interface SpinePoint { x: number; y: number; nx: number; ny: number }

function makeSprite(inner: string, outer: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return c;
}

function dropletPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 0.2, x + s * 0.54, y + s * 0.44, x, y + s * 0.68);
  ctx.bezierCurveTo(x - s * 0.54, y + s * 0.44, x - s * 0.6, y - s * 0.2, x, y - s);
  ctx.closePath();
}

interface RiverRefs {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  wrapRef: React.RefObject<HTMLDivElement | null>;
  pointerRef: React.RefObject<{ x: number; y: number; inside: boolean }>;
  speakingRef: React.RefObject<boolean>;
  pulseRef: React.RefObject<number>;
  rippleRef: React.RefObject<number>;
}

function useRiverCanvas({ canvasRef, wrapRef, pointerRef, speakingRef, pulseRef, rippleRef }: RiverRefs) {
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sprites = [
      makeSprite('rgba(255,255,255,0.95)', 'rgba(191,219,254,0.5)'),
      makeSprite('rgba(186,230,253,0.95)', 'rgba(56,189,248,0.45)'),
      makeSprite('rgba(147,197,253,0.92)', 'rgba(37,99,235,0.42)'),
      makeSprite('rgba(191,219,254,0.85)', 'rgba(29,78,216,0.35)'),
    ];
    const DROP_T = 0.54;
    let particles: RiverParticle[] = [];
    let orbiters: Orbiter[] = [];
    let spine: SpinePoint[] = [];
    let spinePath: Path2D | undefined;
    let spineGlow: CanvasGradient | undefined;
    let dropHome = { x: 0, y: 0 };
    let ripples: { start: number }[] = [];
    let lastRippleToken = rippleRef.current ?? 0;
    let lastPeriodicRipple = 0;
    let attract = { x: 0, y: 0 };
    let raf = 0;
    let visible = true;
    let lastTm = 0;
    let W = 0, H = 0;

    const buildSpine = () => {
      const p0 = { x: -W * 0.06, y: H * 0.68 };
      const p1 = { x: W * 0.3, y: H * 0.28 };
      const p2 = { x: W * 0.66, y: H * 0.74 };
      const p3 = { x: W * 1.06, y: H * 0.38 };
      const N = 260;
      spine = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const u = 1 - t;
        const x = u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x;
        const y = u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y;
        const tx = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
        const ty = 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
        const len = Math.hypot(tx, ty) || 1;
        spine.push({ x, y, nx: -ty / len, ny: tx / len });
      }
      const at = (t: number) => {
        const f = Math.min(0.999, Math.max(0, t)) * (spine.length - 1);
        const i = Math.floor(f);
        const k = f - i;
        const a = spine[i]; const b = spine[Math.min(spine.length - 1, i + 1)];
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, nx: a.nx + (b.nx - a.nx) * k, ny: a.ny + (b.ny - a.ny) * k };
      };
      dropHome = at(DROP_T);
      spinePath = new Path2D();
      spine.forEach((p, i) => { if (i === 0) spinePath!.moveTo(p.x, p.y); else spinePath!.lineTo(p.x, p.y); });
      const grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, 'rgba(37,99,235,0)');
      grad.addColorStop(0.35, 'rgba(37,99,235,0.10)');
      grad.addColorStop(DROP_T, 'rgba(56,189,248,0.17)');
      grad.addColorStop(0.75, 'rgba(37,99,235,0.09)');
      grad.addColorStop(1, 'rgba(37,99,235,0)');
      spineGlow = grad;
      return at;
    };
    let spineAt: (t: number) => SpinePoint = () => ({ x: 0, y: 0, nx: 0, ny: 1 });

    const seed = () => {
      const count = Math.max(600, Math.min(2400, Math.floor((W * H) / 760)));
      particles = Array.from({ length: count }, () => {
        const raw = Math.random() * 2 - 1;
        const depth = Math.random();
        return {
          t: Math.random(),
          lane: Math.sign(raw) * Math.pow(Math.abs(raw), 0.7),
          speed: 0.028 + Math.random() * 0.035,
          size: 0.6 + Math.random() * 1.1,
          depth,
          sprite: depth > 0.72 ? 0 : depth > 0.45 ? 1 : depth > 0.2 ? 2 : 3,
          wob: Math.random() * Math.PI * 2,
        };
      });
      orbiters = Array.from({ length: 250 }, () => ({
        a: Math.random() * Math.PI * 2,
        r: Math.pow(Math.random(), 0.6),
        speed: 0.25 + Math.random() * 0.7,
        size: 0.55 + Math.random() * 0.9,
        sprite: Math.random() < 0.5 ? 0 : 1,
        bob: Math.random() * Math.PI * 2,
      }));
    };

    const widthAt = (t: number) => {
      const pinch = 0.1 + 0.9 * Math.pow(Math.min(1, Math.abs(t - DROP_T) / 0.46), 1.35);
      const taper = 0.45 + 0.55 * Math.min(1, Math.min(t, 1 - t) / 0.18);
      return H * 0.36 * pinch * taper;
    };

    const resize = () => {
      const w = wrap.clientWidth || 800;
      const h = wrap.clientHeight || 540;
      const dpr = Math.min(1.75, window.devicePixelRatio || 1);
      W = w; H = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      spineAt = buildSpine();
      seed();
    };

    const drawDroplet = (tm: number, speaking: boolean, pulse: number) => {
      const S = Math.min(W, H) * 0.215;
      const breathe = speaking ? Math.sin(tm * 0.006) * 0.02 : Math.sin(tm * 0.0016) * 0.022;
      const scale = 1 + pulse * 0.1 + breathe;
      const cx = dropHome.x + attract.x;
      const cy = dropHome.y + attract.y + Math.sin(tm * 0.0016) * 5;

      // reflection pool
      const pool = ctx.createRadialGradient(cx, cy + S * 1.02, 0, cx, cy + S * 1.02, S * 1.8);
      pool.addColorStop(0, speaking ? 'rgba(125,211,252,0.30)' : 'rgba(56,189,248,0.16)');
      pool.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(cx, cy + S * 1.02, S * 1.8, S * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // orbiting particles forming the droplet body
      ctx.globalCompositeOperation = 'lighter';
      for (const o of orbiters) {
        const ang = o.a + tm * 0.001 * o.speed * (speaking ? 2.1 : 1) * (1 + pulse * 0.4);
        const rr = S * scale * (0.16 + 0.78 * o.r);
        const px = cx + Math.cos(ang) * rr * 0.8;
        const py = cy + Math.sin(ang) * rr * 1.04 - Math.max(0, -Math.sin(ang)) * rr * 0.4 + Math.sin(tm * 0.002 + o.bob) * 1.6;
        const r = o.size * (2.4 + o.r * 2.6);
        ctx.globalAlpha = 0.25 + (1 - o.r) * 0.5;
        ctx.drawImage(sprites[o.sprite], px - r, py - r, r * 2, r * 2);
      }
      // glowing core
      const core = S * (3.1 + pulse * 0.7);
      ctx.globalAlpha = 0.34 + pulse * 0.26 + (speaking ? 0.06 : 0);
      ctx.drawImage(sprites[1], cx - core / 2, cy - core / 2 + S * 0.08, core, core);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      // ripples — the voice going out in rings
      ripples = ripples.filter((r0) => tm - r0.start < 2000);
      for (const r0 of ripples) {
        const age = (tm - r0.start) / 2000;
        ctx.beginPath();
        ctx.ellipse(cx, cy + S * 0.12, S * (0.7 + age * 3.6) * scale, S * (0.45 + age * 2.3) * scale, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(125,211,252,${(1 - age) * 0.38})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // droplet skin + highlight
      dropletPath(ctx, cx, cy, S * scale);
      ctx.fillStyle = 'rgba(56,189,248,0.10)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(186,230,253,0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.save();
      ctx.translate(cx - S * scale * 0.3, cy - S * scale * 0.38);
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, S * scale * 0.2, S * scale * 0.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
      ctx.restore();
      return { cx, cy, S: S * scale };
    };

    const draw = (tm: number, advance: boolean, dt: number) => {
      if (!W || !H || !spine.length) return;
      ctx.clearRect(0, 0, W, H);
      const speaking = speakingRef.current === true;
      const pulse = pulseRef.current ?? 0;
      if (advance) pulseRef.current = pulse * 0.94;

      // sentence beats → ripples; gentle periodic rings while speaking
      const token = rippleRef.current ?? 0;
      if (advance && token !== lastRippleToken) {
        lastRippleToken = token;
        ripples.push({ start: tm });
      }
      if (advance && speaking && tm - lastPeriodicRipple > 1600) {
        ripples.push({ start: tm });
        lastPeriodicRipple = tm;
      }

      // droplet attraction toward the pointer (slow, watery)
      const ptr = pointerRef.current;
      let tx = 0, ty = 0;
      if (advance && ptr && ptr.inside) {
        const dx = ptr.x - dropHome.x;
        const dy = ptr.y - dropHome.y;
        const d = Math.hypot(dx, dy) || 1;
        const pull = Math.min(1, 320 / (d + 120));
        tx = (dx / d) * 30 * pull;
        ty = (dy / d) * 22 * pull;
      }
      attract.x += (tx - attract.x) * 0.045;
      attract.y += (ty - attract.y) * 0.045;

      // river glow underlay
      if (spinePath && spineGlow) {
        ctx.save();
        ctx.lineWidth = H * 0.46;
        ctx.lineCap = 'round';
        ctx.strokeStyle = spineGlow;
        ctx.stroke(spinePath);
        ctx.restore();
      }

      // river particles (additive)
      ctx.globalCompositeOperation = 'lighter';
      for (const p of particles) {
        if (advance) {
          const boost = 1.75 - Math.min(1, Math.abs(p.t - DROP_T) / 0.5) * 0.95;
          p.t += p.speed * (0.6 + p.depth * 0.55) * boost * dt;
          if (p.t > 1) {
            p.t -= 1;
            const raw = Math.random() * 2 - 1;
            p.lane = Math.sign(raw) * Math.pow(Math.abs(raw), 0.7);
          }
        }
        const s = spineAt(p.t);
        const wHalf = widthAt(p.t);
        const wobble = Math.sin(tm * 0.0011 + p.wob + p.t * 9) * 3;
        let px = s.x + s.nx * (p.lane * wHalf + wobble);
        let py = s.y + s.ny * (p.lane * wHalf + wobble);
        // the pointer bends the current around the cursor
        if (advance && ptr && ptr.inside) {
          const dx = px - ptr.x;
          const dy = py - ptr.y;
          const d = Math.hypot(dx, dy);
          if (d < 170 && d > 0.01) {
            const f = 1 - d / 170;
            px += (dx / d) * f * 26 - (dy / d) * f * 9;
            py += (dy / d) * f * 26 + (dx / d) * f * 9;
          }
        }
        const edgeFade = Math.min(1, Math.min(p.t, 1 - p.t) / 0.04);
        const r = p.size * (1.5 + p.depth * 3.1);
        ctx.globalAlpha = (0.16 + p.depth * 0.6) * Math.max(0, edgeFade);
        ctx.drawImage(sprites[p.sprite], px - r, py - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      drawDroplet(tm, speaking, pulse);
    };

    resize();

    if (reduced) {
      draw(1400, false, 0);
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { resize(); draw(1400, false, 0); }) : undefined;
      ro?.observe(wrap);
      return () => ro?.disconnect();
    }

    let observer: ResizeObserver | undefined;
    let visibilityObserver: IntersectionObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => resize());
      observer.observe(wrap);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      visibilityObserver = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; }, { threshold: 0.04 });
      visibilityObserver.observe(canvas);
    }
    const tick = (tm: number) => {
      raf = requestAnimationFrame(tick);
      const dt = lastTm ? Math.min(0.05, (tm - lastTm) / 1000) : 0.016;
      lastTm = tm;
      if (visible) draw(tm, true, dt);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      visibilityObserver?.disconnect();
    };
  }, [canvasRef, wrapRef, pointerRef, speakingRef, pulseRef, rippleRef]);
}

/* ─────────────────────────────── component ─────────────────────────────── */

type PlayStatus = 'idle' | 'starting' | 'speaking';

export function WaterDropGuide({ currentLang }: { currentLang: SupportedLanguage }) {
  const t = (ar: string, en: string) => pickArEn(currentLang, ar, en);
  const [voiceLang, setVoiceLang] = useState<SupportedLanguage>(currentLang);
  const [status, setStatus] = useState<PlayStatus>('idle');
  const [chapterIdx, setChapterIdx] = useState(0);
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [engine, setEngine] = useState<EngineId | null>(null);
  const [allFailed, setAllFailed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0, inside: false });
  const speakingRef = useRef(false);
  const pulseRef = useRef(0);
  const rippleRef = useRef(0);
  const stopRef = useRef<(() => void) | null>(null);
  const tokenRef = useRef(0);
  const voiceLangRef = useRef(voiceLang);
  voiceLangRef.current = voiceLang;
  const enginePrefRef = useRef<EngineId[]>(['human', 'local', 'device']);

  useEffect(() => { setVoiceLang(currentLang); }, [currentLang]);
  useEffect(() => { speakingRef.current = status !== 'idle'; }, [status]);
  useEffect(() => () => { tokenRef.current += 1; stopRef.current?.(); }, []);

  useRiverCanvas({ canvasRef, wrapRef, pointerRef, speakingRef, pulseRef, rippleRef });

  const scriptOf = useCallback((lang: SupportedLanguage, idx: number): { text: string; lang: SupportedLanguage } => {
    const own = CHAPTERS[idx]?.scripts[lang];
    if (own) return { text: own, lang };
    return { text: CHAPTERS[idx]?.scripts.en ?? '', lang: 'en' };
  }, []);

  const stopCurrent = useCallback(() => {
    tokenRef.current += 1;
    stopRef.current?.();
    stopRef.current = null;
    setStatus('idle');
  }, []);

  const playChapter = useCallback((idx: number, chainAll: boolean) => {
    tokenRef.current += 1;
    stopRef.current?.();
    stopRef.current = null;
    const token = tokenRef.current;
    try { unlockLocalAudio(); } catch { /* device voice still available */ }
    const { text, lang: spokenLang } = scriptOf(voiceLangRef.current, idx);
    setChapterIdx(idx);
    setSentenceIdx(0);
    setEngine(null);
    setAllFailed(false);
    setStatus('starting');
    stopRef.current = speakCascade(text, spokenLang, enginePrefRef, {
      onEngine: (e) => { if (tokenRef.current === token) setEngine(e); },
      onSentence: (i) => {
        if (tokenRef.current !== token) return;
        setStatus('speaking');
        setSentenceIdx(i);
        pulseRef.current = 1;
        rippleRef.current += 1;
      },
      onEnd: () => {
        if (tokenRef.current !== token) return;
        if (chainAll && idx < CHAPTERS.length - 1) playChapter(idx + 1, true);
        else { setStatus('idle'); stopRef.current = null; }
      },
      onFail: () => {
        if (tokenRef.current !== token) return;
        setAllFailed(true);
        setStatus('idle');
        stopRef.current = null;
      },
    });
  }, [scriptOf]);

  const hasOwnScript = Boolean(CHAPTERS[0]?.scripts[voiceLang]);
  const display = scriptOf(voiceLang, chapterIdx);
  const displaySentences = toSentences(display.text);
  const playing = status !== 'idle';
  const engineLabel = engine === 'human'
    ? t('الصوت البشري', 'Human voice')
    : engine === 'local'
      ? t('أصوات الموقع المحلية', 'Site local voices')
      : engine === 'device'
        ? t('أصوات جهازك', 'Your device voices')
        : null;

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    pointerRef.current = { x: event.clientX - rect.left, y: event.clientY - rect.top, inside: true };
  };
  const onPointerLeave = () => { pointerRef.current = { ...pointerRef.current, inside: false }; };

  return (
    <section
      id="home-voice"
      tabIndex={-1}
      data-testid="water-drop-guide"
      aria-labelledby="home-voice-title"
      className="scroll-mt-40 overflow-hidden rounded-[2rem] border border-sky-300/20 bg-[#020617] shadow-2xl outline-none"
    >
      <div
        ref={wrapRef}
        className="relative h-[520px] touch-pan-y sm:h-[560px]"
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_52%,rgba(2,6,23,0.55)_99%)]" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/55 via-black/25 to-transparent px-5 pb-16 pt-6 sm:px-8 sm:pt-8" aria-hidden="true" />

        <div className="pointer-events-none absolute inset-x-0 top-0 px-5 pt-6 sm:px-8 sm:pt-8">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-sky-300">
            <Droplets className="h-4 w-4" aria-hidden="true" />
            {t('شرح صوتي للزائر', 'Voice guide for visitors')}
          </p>
          <h2 id="home-voice-title" className="mt-2 max-w-2xl text-balance text-3xl font-extrabold leading-tight text-white drop-shadow-xl sm:text-5xl">
            {t('نقطة المية بتشرح لك الموقع بصوتها', 'The water droplet explains the site, out loud')}
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-sky-100/85 drop-shadow sm:text-base">
            {t('نهر جزيئات بيصب في نقطة واحدة… دوس تشغيل واسمع الجولة بلغتك. مرّر الماوس على النهر وشوف التيار بيتحرك معاك.',
              'A river of particles gathers into a single droplet… press play and hear the tour in your language. Move your pointer over the river and watch the current follow you.')}
          </p>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-40 flex justify-center px-4 sm:bottom-44" role="status">
          {playing ? (
            <p
              dir={isRTL(display.lang) ? 'rtl' : 'ltr'}
              className="max-w-3xl rounded-full bg-black/50 px-5 py-2.5 text-center text-base font-bold leading-relaxed text-white shadow-xl backdrop-blur-md sm:text-lg"
            >
              {status === 'starting' ? t('بنجهّز الصوت…', 'Preparing the voice…') : displaySentences[sentenceIdx] ?? displaySentences[0]}
            </p>
          ) : (
            <p className="flex items-center gap-2 rounded-full bg-black/40 px-4 py-2 text-sm font-bold text-sky-100/90 backdrop-blur-md">
              <Volume2 className="h-4 w-4 text-sky-300" aria-hidden="true" />
              {t('دوس تشغيل واسمع النقطة وهي بتشرح', 'Press play and listen to the droplet explain')}
            </p>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 via-black/25 to-transparent px-3 pb-3 pt-10 sm:px-4 sm:pb-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.07] p-2.5 shadow-2xl backdrop-blur-md">
            {!playing ? (
              <button
                type="button"
                onClick={() => playChapter(0, true)}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-sky-500/40 transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 cursor-pointer"
              >
                <Play className="h-4.5 w-4.5" aria-hidden="true" />
                {t('شغّل الجولة كاملة', 'Play the full tour')}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCurrent}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-white/12 px-5 py-2.5 text-sm font-extrabold text-white ring-1 ring-white/25 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 cursor-pointer"
              >
                <Square className="h-4.5 w-4.5" aria-hidden="true" />
                {t('إيقاف', 'Stop')}
              </button>
            )}

            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5" role="group" aria-label={t('فصول الجولة', 'Tour chapters')}>
              {CHAPTERS.map((chapter, idx) => {
                const active = playing && idx === chapterIdx;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    disabled={status === 'starting'}
                    onClick={() => playChapter(idx, false)}
                    aria-pressed={active}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200 disabled:opacity-50 cursor-pointer ${
                      active
                        ? 'border-sky-200 bg-sky-400 text-[#04122e] shadow-lg shadow-sky-400/40'
                        : 'border-white/15 bg-white/5 text-sky-50 hover:border-sky-300/60 hover:bg-white/12'
                    }`}
                  >
                    {active ? <AudioLines className="h-4 w-4 animate-pulse" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                    {loc(voiceLang, chapter.title)}
                  </button>
                );
              })}
            </div>

            <label className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-2.5 text-sm font-bold text-sky-50">
              <Globe className="h-4 w-4 text-sky-300" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{t('اللغة', 'Language')}</span>
              <select
                value={voiceLang}
                onChange={(event) => {
                  stopCurrent();
                  setVoiceLang(event.target.value as SupportedLanguage);
                  setChapterIdx(0);
                  setSentenceIdx(0);
                }}
                aria-label={t('لغة الشرح', 'Narration language')}
                className="min-h-9 max-w-36 rounded-lg border border-white/15 bg-[#071633] px-1.5 text-sm text-white outline-none focus:border-sky-300 cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.flag} {l.nativeName}</option>
                ))}
              </select>
            </label>
          </div>

          {(playing || engineLabel) && (
            <p className="mt-2 flex items-center gap-1.5 px-1 text-[11px] font-bold text-sky-200/85" role="status">
              <AudioLines className={`h-3.5 w-3.5 text-sky-300 ${playing ? 'animate-pulse' : ''}`} aria-hidden="true" />
              {status === 'starting'
                ? t('بنجهّز الصوت…', 'Preparing the voice…')
                : status === 'speaking'
                  ? t('النقطة بتتكلم دلوقتي', 'The droplet is speaking now')
                  : t('خلصت الجولة', 'Tour finished')}
              {engineLabel && <span className="text-sky-300/70">· {engineLabel}</span>}
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-white/6 bg-[#020617] px-5 py-4 sm:px-7 sm:py-5">
        {allFailed && (
          <p className="mb-3 rounded-2xl border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm leading-relaxed text-amber-100" role="status">
            {t('الصوت ما اشتغلش على الجهاز ده دلوقتي — النص الكامل للجولة مكتوب تحت وتقدر تقرأه براحتك.',
              'Voice could not play on this device right now — the full tour text is written below for you to read at your ease.')}
          </p>
        )}
        {!hasOwnScript && (
          <p className="mb-2 text-xs leading-relaxed text-sky-200/70">
            {t('الجولة تُروى بالإنجليزية لهذه اللغة حالياً؛ لغة الواجهة نفسها تظل كما اخترتها.',
              'The tour is narrated in English for this language for now; the interface language stays as you chose it.')}
          </p>
        )}
        <p className="text-xs font-black uppercase tracking-wider text-sky-300/80" dir={isRTL(voiceLang) ? 'rtl' : 'ltr'}>
          {loc(voiceLang, CHAPTERS[chapterIdx].title)}
        </p>
        <p className="mt-1.5 text-sm leading-loose text-sky-50/90" dir={isRTL(display.lang) ? 'rtl' : 'ltr'}>
          {displaySentences.map((sentence, i) => (
            <span
              key={`${chapterIdx}-${i}`}
              className={playing && i === sentenceIdx ? 'rounded bg-sky-400/25 px-0.5 text-white transition-colors' : undefined}
            >
              {sentence}{i < displaySentences.length - 1 ? ' ' : ''}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
