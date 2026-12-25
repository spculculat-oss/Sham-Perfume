import React, { useEffect, useMemo, useState } from 'react';
import {
  Braces,
  Binary,
  Check,
  Cpu,
  Copy,
  FileText,
  Hash,
  KeyRound,
  ListChecks,
  LucideIcon,
  Palette,
  Ruler,
  Server,
  Terminal,
  Wand2,
  Workflow,
  X,
} from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { isRTL } from '../لغات/localizedContent';
import { pickArEn } from '../لغات/localize';

type Lang = SupportedLanguage;

const t = (lang: Lang, ar: string, en: string) => pickArEn(lang, ar, en);

interface ToolProps {
  lang: Lang;
}

type ToolComponent = (props: ToolProps) => React.ReactElement;

interface DeveloperTool {
  id: string;
  titleAr: string;
  titleEn: string;
  blurbAr: string;
  blurbEn: string;
  icon: LucideIcon;
  Component: ToolComponent;
}

/* ------------------------------------------------------------------ */
/* Small shared helpers                                                */
/* ------------------------------------------------------------------ */

function CopyButton({ value, lang, label }: { value: string; lang: Lang; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard may be blocked; ignore */
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700 transition hover:border-indigo-300 hover:text-indigo-800"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? t(lang, 'تم النسخ', 'Copied') : (label ?? t(lang, 'نسخ', 'Copy'))}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-stone-600">{label}</span>
      {children}
    </label>
  );
}

const inputCls =
  'w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100';

const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-900 px-3 py-2 text-xs font-black text-white transition hover:bg-indigo-800';

const ghostBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 transition hover:border-indigo-300 hover:text-indigo-800';

/* ------------------------------------------------------------------ */
/* 1. JSON formatter / validator                                       */
/* ------------------------------------------------------------------ */

function JsonTool({ lang }: ToolProps) {
  const [text, setText] = useState('{\n  "name": "sham",\n  "notes": ["oud", "rose"],\n  "strength": 18\n}');
  const [out, setOut] = useState('');
  const [err, setErr] = useState('');

  const run = (minify: boolean) => {
    try {
      const parsed = JSON.parse(text);
      setOut(minify ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2));
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setOut('');
    }
  };

  useEffect(() => run(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <Field label={t(lang, 'مدخل JSON', 'JSON input')}>
        <textarea
          dir="ltr"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          className={`${inputCls} font-mono text-[12px] leading-5`}
          spellCheck={false}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => run(false)} className={primaryBtn}>{t(lang, 'تنسيق', 'Format')}</button>
        <button type="button" onClick={() => run(true)} className={ghostBtn}>{t(lang, 'تصغير', 'Minify')}</button>
        {out && <CopyButton value={out} lang={lang} />}
      </div>
      {err ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800" dir="ltr">{err}</p>
      ) : (
        <pre dir="ltr" className="max-h-64 overflow-auto rounded-xl border border-stone-200 bg-stone-900 p-3 text-[12px] leading-5 text-emerald-200">{out}</pre>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Base64 / URL codec                                               */
/* ------------------------------------------------------------------ */

function toB64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}
function fromB64(s: string): string {
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function Base64Tool({ lang }: ToolProps) {
  const [text, setText] = useState('صمم عطرك مع شام');
  const [out, setOut] = useState('');
  const [mode, setMode] = useState<'b64' | 'url'>('b64');

  const transform = (dir: 'encode' | 'decode') => {
    try {
      if (mode === 'b64') {
        setOut(dir === 'encode' ? toB64(text) : fromB64(text));
      } else {
        setOut(dir === 'encode' ? encodeURIComponent(text) : decodeURIComponent(text));
      }
    } catch (e) {
      setOut(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="inline-flex gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1">
        {(['b64', 'url'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`min-h-9 rounded-lg px-3 text-xs font-bold ${mode === m ? 'bg-indigo-900 text-white' : 'text-stone-600'}`}
          >
            {m === 'b64' ? 'Base64' : 'URL'}
          </button>
        ))}
      </div>
      <Field label={t(lang, 'النص', 'Text')}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          className={inputCls}
          dir={isRTL(lang) ? 'rtl' : 'ltr'}
          spellCheck={false}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => transform('encode')} className={primaryBtn}>{t(lang, 'تشفير', 'Encode')}</button>
        <button type="button" onClick={() => transform('decode')} className={ghostBtn}>{t(lang, 'فك التشفير', 'Decode')}</button>
        {out && <CopyButton value={out} lang={lang} />}
      </div>
      <pre dir="ltr" className="max-h-48 overflow-auto rounded-xl border border-stone-200 bg-stone-900 p-3 text-[12px] leading-5 text-cyan-200">{out || '—'}</pre>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Regex tester                                                     */
/* ------------------------------------------------------------------ */

function RegexTool({ lang }: ToolProps) {
  const [pattern, setPattern] = useState('\\b\\w+\\b');
  const [flags, setFlags] = useState('g');
  const [sample, setSample] = useState('sham perfume oud rose 2026');

  const result = useMemo(() => {
    try {
      const effective = flags.includes('g') ? flags : `${flags}g`;
      const re = new RegExp(pattern, effective);
      const matches = [...sample.matchAll(re)].map((m) => m[0]);
      return { ok: true as const, matches };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
    }
  }, [pattern, flags, sample]);

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="flex gap-2">
        <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50 px-3 font-mono text-sm">/</div>
        <input dir="ltr" value={pattern} onChange={(e) => setPattern(e.target.value)} className={`${inputCls} font-mono`} spellCheck={false} />
        <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50 px-2 font-mono text-sm">/{flags}</div>
      </div>
      <Field label={t(lang, 'النص التجريبي', 'Sample text')}>
        <textarea dir="ltr" value={sample} onChange={(e) => setSample(e.target.value)} rows={4} className={`${inputCls} font-mono`} spellCheck={false} />
      </Field>
      {result.ok ? (
        <div>
          <p className="text-xs font-bold text-stone-600">
            {t(lang, `مطابقات: ${result.matches.length}`, `Matches: ${result.matches.length}`)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {result.matches.map((m, i) => (
              <span key={`${m}-${i}`} className="rounded-md bg-indigo-50 px-2 py-1 font-mono text-[12px] text-indigo-800">{m}</span>
            ))}
            {result.matches.length === 0 && <span className="text-xs text-stone-400">—</span>}
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800" dir="ltr">{result.error}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Demo terminal                                                    */
/* ------------------------------------------------------------------ */

function TerminalTool({ lang }: ToolProps) {
  const [lines, setLines] = useState<string[]>([
    t(lang, 'مرحباً بك في طرفية شام التجريبية — اكتب «help».', 'Welcome to the Sham demo shell — type “help”.'),
  ]);
  const [input, setInput] = useState('');

  const run = (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;
    const [name, ...args] = cmd.split(/\s+/);
    let out = '';
    switch (name) {
      case 'help':
        out = t(lang, 'الأوامر: help · echo · ls · pwd · date · whoami · npm --version · git status · cat · clear', 'Commands: help · echo · ls · pwd · date · whoami · npm --version · git status · cat · clear');
        break;
      case 'echo':
        out = args.join(' ');
        break;
      case 'pwd':
        out = '/home/sham/project';
        break;
      case 'whoami':
        out = 'developer';
        break;
      case 'date':
        out = new Date().toString();
        break;
      case 'ls':
        out = 'src  public  package.json  README.md  .env.example';
        break;
      case 'cat':
        out = args[0] === 'README.md' ? '# Sham Perfume\nمنصة تركيب العطور.' : t(lang, 'الملف غير موجود في العرض التجريبي.', 'File not present in the demo.');
        break;
      case 'npm':
        out = args[0] === '--version' ? '10.2.4' : t(lang, 'الاستخدام: npm --version', 'usage: npm --version');
        break;
      case 'git':
        out = args[0] === 'status' ? 'On branch main\nnothing to commit, working tree clean' : t(lang, 'أمر git غير معروف.', 'unknown git subcommand');
        break;
      case 'clear':
        setLines([]);
        return;
      default:
        out = t(lang, `الأمر غير معروف: ${name} (جرّب help)`, `unknown command: ${name} (try help)`);
    }
    setLines((prev) => [...prev, `$ ${cmd}`, out]);
  };

  return (
    <div className="space-y-2" dir="ltr">
      <div className="h-64 overflow-auto rounded-xl border border-stone-800 bg-stone-950 p-3 font-mono text-[12px] leading-5 text-emerald-200">
        {lines.map((line, i) => (
          <div key={i} className="whitespace-pre-wrap break-words">{line}</div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(input);
          setInput('');
        }}
        className="flex items-center gap-2"
      >
        <span className="font-mono text-sm text-indigo-700">$</span>
        <input
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="help"
          className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-400 focus:bg-white"
        />
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Algorithm visualizer                                             */
/* ------------------------------------------------------------------ */

function AlgorithmTool({ lang }: ToolProps) {
  const [algo, setAlgo] = useState<'fib' | 'fact' | 'prime'>('fib');
  const [n, setN] = useState('10');

  const output = useMemo(() => {
    const num = parseInt(n, 10);
    if (Number.isNaN(num)) return t(lang, 'أدخل رقماً صحيحاً.', 'Enter an integer.');
    if (algo === 'fib') {
      const seq: number[] = [];
      let a = 0;
      let b = 1;
      for (let i = 0; i < Math.min(num, 40); i += 1) {
        seq.push(a);
        [a, b] = [b, a + b];
      }
      return seq.join(' · ');
    }
    if (algo === 'fact') {
      let res = 1;
      const steps: string[] = [];
      for (let i = 1; i <= Math.min(num, 20); i += 1) {
        res *= i;
        steps.push(`${i}! = ${res}`);
      }
      return steps.join('\n');
    }
    const limit = Math.min(Math.abs(num), 100000);
    const primes: number[] = [];
    for (let c = 2; c <= limit; c += 1) {
      let isP = true;
      for (let d = 2; d * d <= c; d += 1) {
        if (c % d === 0) {
          isP = false;
          break;
        }
      }
      if (isP) primes.push(c);
    }
    return `${t(lang, `الأعداد الأولية حتى ${limit}:`, `Primes up to ${limit}:`)}\n${primes.join(' · ')}`;
  }, [algo, n, lang]);

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="inline-flex gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1">
        {([
          ['fib', t(lang, 'فيبوناتشي', 'Fibonacci')],
          ['fact', t(lang, 'مضروب', 'Factorial')],
          ['prime', t(lang, 'أعداد أولية', 'Primes')],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setAlgo(id)}
            className={`min-h-9 rounded-lg px-3 text-xs font-bold ${algo === id ? 'bg-indigo-900 text-white' : 'text-stone-600'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <Field label="n">
        <input dir="ltr" value={n} onChange={(e) => setN(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric" className={inputCls} />
      </Field>
      <pre dir="ltr" className="max-h-56 overflow-auto whitespace-pre-wrap rounded-xl border border-stone-200 bg-stone-900 p-3 text-[12px] leading-5 text-amber-200">{output}</pre>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Learning roadmap checklist                                       */
/* ------------------------------------------------------------------ */

const ROADMAP_KEY = 'sham.devtool.roadmap.v1';
const ROADMAP_ITEMS = [
  'HTML / CSS أساسيات',
  'JavaScript أساسيات',
  'Git وGitHub',
  'React أو إطار عمل',
  'REST APIs',
  'قواعد بيانات',
  'نشر على Vercel',
  'مشروع شخصي',
];

function RoadmapTool({ lang }: ToolProps) {
  const [done, setDone] = useState<Set<string>>(() => {
    try {
      const raw = window.localStorage.getItem(ROADMAP_KEY);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  });

  const toggle = (item: string) => {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      try {
        window.localStorage.setItem(ROADMAP_KEY, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const pct = Math.round((done.size / ROADMAP_ITEMS.length) * 100);

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div>
        <div className="mb-1 flex items-center justify-between text-xs font-bold text-stone-600">
          <span>{t(lang, 'تقدّمك', 'Your progress')}</span>
          <span>{pct}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ul className="space-y-2">
        {ROADMAP_ITEMS.map((item) => {
          const checked = done.has(item);
          return (
            <li key={item}>
              <button
                type="button"
                onClick={() => toggle(item)}
                className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-start text-sm font-semibold transition ${
                  checked ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-stone-200 bg-white text-stone-700 hover:border-indigo-300'
                }`}
              >
                <span className={`grid h-5 w-5 place-items-center rounded-md border ${checked ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-stone-300'}`}>
                  {checked && <Check className="h-3.5 w-3.5" />}
                </span>
                {item}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-stone-400">{t(lang, 'يُحفظ في متصفحك فقط.', 'Saved in your browser only.')}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. Color converter                                                  */
/* ------------------------------------------------------------------ */

function clamp(v: number, max: number) {
  return Math.max(0, Math.min(max, Math.round(v)));
}
function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!m) return null;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}
function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((v) => clamp(v, 255).toString(16).padStart(2, '0')).join('')}`;
}

function ColorTool({ lang }: ToolProps) {
  const [hex, setHex] = useState('#ff5a1f');
  const rgb = hexToRgb(hex) ?? [255, 90, 31];
  const [r, g, b] = rgb;
  const setFromRgb = (nr: number, ng: number, nb: number) => setHex(rgbToHex(nr, ng, nb));

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="flex items-center gap-3">
        <span className="h-16 w-16 shrink-0 rounded-xl border border-stone-200 shadow-inner" style={{ backgroundColor: rgbToHex(r, g, b) }} />
        <div className="flex-1">
          <Field label="HEX">
            <input dir="ltr" value={hex} onChange={(e) => setHex(e.target.value)} className={`${inputCls} font-mono`} />
          </Field>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {([
          ['R', r, (v: number) => setFromRgb(v, g, b)],
          ['G', g, (v: number) => setFromRgb(r, v, b)],
          ['B', b, (v: number) => setFromRgb(r, g, v)],
        ] as const).map(([label, val, set]) => (
          <div key={label}>
            <div className="mb-1 text-xs font-bold text-stone-600">{label}</div>
            <input type="range" min={0} max={255} value={val} onChange={(e) => set(Number(e.target.value))} className="w-full" />
            <div className="mt-0.5 text-center font-mono text-xs text-stone-500">{val}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-stone-600">
        <span className="rounded-lg bg-stone-100 px-2 py-1 font-mono">rgb({r}, {g}, {b})</span>
        <CopyButton value={`rgb(${r}, ${g}, ${b})`} lang={lang} />
        <CopyButton value={rgbToHex(r, g, b)} lang={lang} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Unit converter                                                   */
/* ------------------------------------------------------------------ */

const UNIT_GROUPS: Record<string, { ar: string; en: string; units: Record<string, number> }> = {
  length: { ar: 'طول', en: 'Length', units: { m: 1, km: 1000, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048, mi: 1609.34 } },
  weight: { ar: 'وزن', en: 'Weight', units: { g: 1, kg: 1000, mg: 0.001, lb: 453.592, oz: 28.3495 } },
  data: { ar: 'بيانات', en: 'Data', units: { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 } },
};

function UnitsTool({ lang }: ToolProps) {
  const [cat, setCat] = useState<'length' | 'weight' | 'data' | 'temp'>('length');
  const [from, setFrom] = useState('m');
  const [to, setTo] = useState('cm');
  const [val, setVal] = useState('1');

  const units = cat === 'temp' ? ['C', 'F', 'K'] : Object.keys(UNIT_GROUPS[cat].units);

  const chooseCat = (next: 'length' | 'weight' | 'data' | 'temp') => {
    setCat(next);
    if (next === 'temp') {
      setFrom('C');
      setTo('F');
    } else {
      const u = Object.keys(UNIT_GROUPS[next].units);
      setFrom(u[0]);
      setTo(u[1] ?? u[0]);
    }
  };

  const convert = () => {
    const n = parseFloat(val);
    if (Number.isNaN(n)) return '—';
    if (cat === 'temp') {
      const c = from === 'C' ? n : from === 'F' ? ((n - 32) * 5) / 9 : n - 273.15;
      const out = to === 'C' ? c : to === 'F' ? (c * 9) / 5 + 32 : c + 273.15;
      return out.toFixed(2);
    }
    const group = UNIT_GROUPS[cat].units;
    const base = n * group[from];
    return (base / group[to]).toString();
  };

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1">
        {([['length', t(lang, 'طول', 'Length')], ['weight', t(lang, 'وزن', 'Weight')], ['data', t(lang, 'بيانات', 'Data')], ['temp', t(lang, 'حرارة', 'Temp')]] as const).map(
          ([id, label]) => (
            <button key={id} type="button" onClick={() => chooseCat(id)} className={`min-h-9 rounded-lg px-3 text-xs font-bold ${cat === id ? 'bg-indigo-900 text-white' : 'text-stone-600'}`}>
              {label}
            </button>
          ),
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t(lang, 'من', 'From')}>
          <select value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls}>
            {units.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </Field>
        <Field label={t(lang, 'إلى', 'To')}>
          <select value={to} onChange={(e) => setTo(e.target.value)} className={inputCls}>
            {units.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </Field>
      </div>
      <Field label={t(lang, 'القيمة', 'Value')}>
        <input dir="ltr" value={val} onChange={(e) => setVal(e.target.value.replace(/[^0-9.eE+-]/g, ''))} className={inputCls} />
      </Field>
      <div className="rounded-xl border border-stone-200 bg-stone-900 p-3 text-center font-mono text-lg text-amber-200">{val} {from} = {convert()} {to}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 9. Local model VRAM estimator                                       */
/* ------------------------------------------------------------------ */

const MODEL_PRESETS: Record<string, { ar: string; en: string; params: number; quant: 'fp16' | 'int8' | 'int4' }> = {
  model7: { ar: 'نموذج 7B', en: '7B model', params: 7, quant: 'int4' },
  model13: { ar: 'نموذج 13B', en: '13B model', params: 13, quant: 'int4' },
  model70: { ar: 'نموذج 70B', en: '70B model', params: 70, quant: 'int4' },
  sd15: { ar: 'Stable Diffusion 1.5', en: 'Stable Diffusion 1.5', params: 1.4, quant: 'fp16' },
  sdxl: { ar: 'SDXL', en: 'SDXL', params: 3.5, quant: 'fp16' },
};

function VramTool({ lang }: ToolProps) {
  const [params, setParams] = useState('7');
  const [quant, setQuant] = useState<'fp16' | 'int8' | 'int4'>('int4');
  const [context, setContext] = useState('4096');

  const bytesPerParam = quant === 'fp16' ? 2 : quant === 'int8' ? 1 : 0.5;
  const p = parseFloat(params) || 0;
  const ctx = parseFloat(context) || 0;
  const weights = (p * 1e9 * bytesPerParam) / 1024 ** 3;
  const kv = (ctx / 1000) * (Math.max(p, 1) / 7) * 0.25;
  const overhead = 1.4;
  const total = weights + kv + overhead;

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap gap-1">
        {Object.entries(MODEL_PRESETS).map(([id, preset]) => (
          <button key={id} type="button" onClick={() => { setParams(String(preset.params)); setQuant(preset.quant); }} className={ghostBtn}>
            {t(lang, preset.ar, preset.en)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Field label={t(lang, 'المعاملات (مليار)', 'Params (B)')}>
          <input dir="ltr" value={params} onChange={(e) => setParams(e.target.value.replace(/[^0-9.]/g, ''))} className={inputCls} />
        </Field>
        <Field label={t(lang, 'الكمية', 'Quant')}>
          <select value={quant} onChange={(e) => setQuant(e.target.value as 'fp16' | 'int8' | 'int4')} className={inputCls}>
            <option value="fp16">FP16</option>
            <option value="int8">INT8</option>
            <option value="int4">INT4</option>
          </select>
        </Field>
        <Field label={t(lang, 'السياق (tok)', 'Context')}>
          <input dir="ltr" value={context} onChange={(e) => setContext(e.target.value.replace(/[^0-9]/g, ''))} className={inputCls} />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-2"><div className="text-lg font-black text-stone-900">{weights.toFixed(1)}</div><div className="text-[11px] text-stone-500">GB · {t(lang, 'الأوزان', 'weights')}</div></div>
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-2"><div className="text-lg font-black text-stone-900">{kv.toFixed(1)}</div><div className="text-[11px] text-stone-500">GB · KV</div></div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-2"><div className="text-lg font-black text-indigo-900">{total.toFixed(1)}</div><div className="text-[11px] text-indigo-600">GB · {t(lang, 'الإجمالي', 'total')}</div></div>
      </div>
      <p className="text-xs text-stone-400">{t(lang, 'تقدير تقريبي لأغراض الدراسة فقط.', 'Rough estimate for study only.')}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 10. Agent / workflow builder                                        */
/* ------------------------------------------------------------------ */

const AGENT_KEY = 'sham.devtool.agent.v1';
type Step = { id: string; name: string; kind: 'input' | 'process' | 'tool' | 'output' };

const KIND_TONE: Record<Step['kind'], string> = {
  input: 'border-sky-300 bg-sky-50 text-sky-800',
  process: 'border-indigo-300 bg-indigo-50 text-indigo-800',
  tool: 'border-amber-300 bg-amber-50 text-amber-800',
  output: 'border-emerald-300 bg-emerald-50 text-emerald-800',
};

function AgentTool({ lang }: ToolProps) {
  const [steps, setSteps] = useState<Step[]>(() => {
    try {
      const raw = window.localStorage.getItem(AGENT_KEY);
      return raw ? (JSON.parse(raw) as Step[]) : [];
    } catch {
      return [];
    }
  });
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Step['kind']>('process');

  const persist = (next: Step[]) => {
    setSteps(next);
    try {
      window.localStorage.setItem(AGENT_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const add = () => {
    if (!name.trim()) return;
    persist([...steps, { id: `s${Date.now()}`, name: name.trim(), kind }]);
    setName('');
  };
  const remove = (id: string) => persist(steps.filter((s) => s.id !== id));

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1">
          <Field label={t(lang, 'اسم الخطوة', 'Step name')}>
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder={t(lang, 'مثال: جلب البيانات', 'e.g. fetch data')} />
          </Field>
        </div>
        <select value={kind} onChange={(e) => setKind(e.target.value as Step['kind'])} className={inputCls}>
          <option value="input">{t(lang, 'مدخل', 'Input')}</option>
          <option value="process">{t(lang, 'معالجة', 'Process')}</option>
          <option value="tool">{t(lang, 'أداة', 'Tool')}</option>
          <option value="output">{t(lang, 'مخرج', 'Output')}</option>
        </select>
        <button type="button" onClick={add} className={primaryBtn}>{t(lang, 'إضافة', 'Add')}</button>
      </div>

      {steps.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-300 bg-white px-4 py-8 text-center text-sm text-stone-500">
          {t(lang, 'ابدأ ببناء سير عمل الوكيل بإضافة خطوات.', 'Start building the agent workflow by adding steps.')}
        </p>
      ) : (
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <li key={s.id} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${KIND_TONE[s.kind]}`}>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/70 text-xs font-black">{i + 1}</span>
              <span className="flex-1 text-sm font-bold">{s.name}</span>
              <button type="button" onClick={() => remove(s.id)} aria-label={t(lang, 'حذف', 'Delete')} className="grid h-7 w-7 place-items-center rounded-lg bg-white/70 hover:bg-rose-100">
                <X className="h-3.5 w-3.5 text-rose-600" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs text-stone-400">{t(lang, 'يُحفظ في متصفحك فقط — تصدير كنص أدناه.', 'Saved in your browser only — export as text below.')}</p>
      {steps.length > 0 && (
        <pre dir="ltr" className="max-h-40 overflow-auto rounded-xl border border-stone-200 bg-stone-900 p-3 text-[12px] leading-5 text-emerald-200">
          {steps.map((s, i) => `${i + 1}. [${s.kind}] ${s.name}`).join('\n')}
        </pre>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 11. Markdown live preview                                           */
/* ------------------------------------------------------------------ */

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function renderMarkdown(src: string): string {
  let html = escapeHtml(src);
  html = html.replace(/`([^`]+)`/g, '<code class="rounded bg-stone-100 px-1 py-0.5 font-mono text-[12px] text-rose-700">$1</code>');
  html = html.replace(/^### (.*)$/gm, '<h3 class="mt-3 text-sm font-black">$1</h3>');
  html = html.replace(/^## (.*)$/gm, '<h2 class="mt-3 text-base font-black">$1</h2>');
  html = html.replace(/^# (.*)$/gm, '<h1 class="mt-3 text-lg font-black">$1</h1>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text: string, url: string) => {
    if (/^(https?:\/\/|mailto:|\/|#)/.test(url)) {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-indigo-700 underline">${text}</a>`;
    }
    return text;
  });
  html = html.replace(/^(?:- |\* )(.*)$/gm, '<li class="ml-4 list-disc">$1</li>');
  return html
    .split(/\n{2,}/)
    .map((block) => (block.includes('<li') ? `<ul class="my-2">${block}</ul>` : block.trim() ? `<p class="my-2 leading-6">${block.replace(/\n/g, '<br/>')}</p>` : ''))
    .join('');
}

function MarkdownTool({ lang }: ToolProps) {
  const [src, setSrc] = useState('# شام\nاكتب **Markdown** وشوف المعاينة الحية.\n\n- نقطة أولى\n- نقطة ثانية\n\n`code` و [رابط](https://example.com)');
  return (
    <div className="grid gap-3 md:grid-cols-2" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <textarea value={src} onChange={(e) => setSrc(e.target.value)} rows={10} className={`${inputCls} font-mono text-[12px] leading-5`} dir="ltr" spellCheck={false} />
      <div className="rounded-xl border border-stone-200 bg-white p-3 text-sm text-stone-800" dangerouslySetInnerHTML={{ __html: renderMarkdown(src) }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 12. Secret / password generator                                     */
/* ------------------------------------------------------------------ */

function SecretTool({ lang }: ToolProps) {
  const [len, setLen] = useState(16);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [digit, setDigit] = useState(true);
  const [sym, setSym] = useState(true);
  const [pw, setPw] = useState('');

  const generate = () => {
    const pools = [
      upper ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : '',
      lower ? 'abcdefghijkmnpqrstuvwxyz' : '',
      digit ? '23456789' : '',
      sym ? '!@#$%^&*()-_=+' : '',
    ].join('');
    if (!pools) {
      setPw('');
      return;
    }
    const arr = new Uint32Array(len);
    crypto.getRandomValues(arr);
    setPw(Array.from(arr, (v) => pools[v % pools.length]).join(''));
  };

  useEffect(() => generate(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const strength = pw ? Math.min(4, Math.floor((pw.length / 12) + (sym ? 1 : 0) + (upper && lower && digit ? 1 : 0))) : 0;
  const strengthLabel = [t(lang, 'ضعيف', 'Weak'), t(lang, 'مقبول', 'Fair'), t(lang, 'جيد', 'Good'), t(lang, 'قوي', 'Strong'), t(lang, 'قوي جداً', 'Very strong')][strength];

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 p-2">
        <code dir="ltr" className="flex-1 break-all font-mono text-sm text-stone-900">{pw || '—'}</code>
        {pw && <CopyButton value={pw} lang={lang} />}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-stone-600">{t(lang, 'الطول', 'Length')}: {len}</span>
        <input type="range" min={6} max={40} value={len} onChange={(e) => setLen(Number(e.target.value))} className="flex-1" />
      </div>
      <div className="flex flex-wrap gap-2">
        {([['upper', upper, setUpper, t(lang, 'كبيرة', 'Upper')], ['lower', lower, setLower, t(lang, 'صغيرة', 'Lower')], ['digit', digit, setDigit, t(lang, 'أرقام', 'Digits')], ['sym', sym, setSym, t(lang, 'رموز', 'Symbols')]] as const).map(
          ([, on, set, label]) => (
            <button key={label} type="button" onClick={() => set(!on)} className={`min-h-9 rounded-lg border px-3 text-xs font-bold ${on ? 'border-indigo-400 bg-indigo-50 text-indigo-800' : 'border-stone-200 bg-white text-stone-500'}`}>
              {label}
            </button>
          ),
        )}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-stone-600">{t(lang, 'القوة', 'Strength')}: {strengthLabel}</span>
        <button type="button" onClick={generate} className={primaryBtn}>{t(lang, 'توليد', 'Generate')}</button>
      </div>
      <p className="text-xs text-stone-400">{t(lang, 'يُولَّد في متصفحك ولا يُرسل لأي خادم.', 'Generated in your browser, never sent anywhere.')}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 13. UUID / random generator                                        */
/* ------------------------------------------------------------------ */

function UuidTool({ lang }: ToolProps) {
  const [count, setCount] = useState(5);
  const [items, setItems] = useState<string[]>([]);

  const gen = () => {
    const next = Array.from({ length: Math.max(1, Math.min(count, 50)) }, () =>
      typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Math.random().toString(36).slice(2),
    );
    setItems(next);
  };

  useEffect(() => gen(), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-stone-600">{t(lang, 'العدد', 'Count')}: {count}</span>
        <input type="range" min={1} max={50} value={count} onChange={(e) => setCount(Number(e.target.value))} className="flex-1" />
        <button type="button" onClick={gen} className={primaryBtn}>{t(lang, 'توليد', 'Generate')}</button>
      </div>
      <div className="space-y-1">
        {items.map((id, i) => (
          <div key={`${id}-${i}`} className="flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5">
            <code dir="ltr" className="flex-1 break-all font-mono text-[12px] text-stone-800">{id}</code>
            <CopyButton value={id} lang={lang} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 14. Agent prompt builder                                            */
/* ------------------------------------------------------------------ */

function PromptTool({ lang }: ToolProps) {
  const [role, setRole] = useState(t(lang, 'مساعد تركيب العطور', 'Perfume composition assistant'));
  const [goal, setGoal] = useState(t(lang, 'اقترح تركيبة عطرية متوازنة', 'Suggest a balanced fragrance formula'));
  const [context, setContext] = useState(t(lang, 'الجمهور: شباب، المناخ: حار', 'Audience: youth, climate: hot'));
  const [constraints, setConstraints] = useState(t(lang, 'بدون مكونات محظورة، أقصى ٥ مكونات', 'No banned ingredients, max 5 components'));

  const built = [
    `Role: ${role}`,
    `Goal: ${goal}`,
    `Context: ${context}`,
    `Constraints: ${constraints}`,
  ].join('\n');

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <Field label={t(lang, 'الدور', 'Role')}>
        <input value={role} onChange={(e) => setRole(e.target.value)} className={inputCls} />
      </Field>
      <Field label={t(lang, 'الهدف', 'Goal')}>
        <input value={goal} onChange={(e) => setGoal(e.target.value)} className={inputCls} />
      </Field>
      <Field label={t(lang, 'السياق', 'Context')}>
        <textarea value={context} onChange={(e) => setContext(e.target.value)} rows={2} className={inputCls} />
      </Field>
      <Field label={t(lang, 'القيود', 'Constraints')}>
        <textarea value={constraints} onChange={(e) => setConstraints(e.target.value)} rows={2} className={inputCls} />
      </Field>
      <pre dir="ltr" className="max-h-40 overflow-auto rounded-xl border border-stone-200 bg-stone-900 p-3 text-[12px] leading-5 text-cyan-200">{built}</pre>
      <CopyButton value={built} lang={lang} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 15. Self-hosting planner                                            */
/* ------------------------------------------------------------------ */

const SELF_HOST_SERVICES: Record<string, { ar: string; en: string; ram: number; port: number }> = {
  website: { ar: 'الموقع', en: 'Website', ram: 0.5, port: 80 },
  api: { ar: 'واجهة API', en: 'API', ram: 1, port: 3000 },
  db: { ar: 'قاعدة بيانات', en: 'Database', ram: 1.5, port: 5432 },
  cache: { ar: 'ذاكرة تخزين', en: 'Cache', ram: 0.5, port: 6379 },
  ai: { ar: 'نموذج ذكاء', en: 'AI model', ram: 8, port: 11434 },
  proxy: { ar: 'بروكسي عكسي', en: 'Reverse proxy', ram: 0.3, port: 443 },
};

function SelfHostTool({ lang }: ToolProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set(['website', 'db']));

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalRam = [...selected].reduce((sum, id) => sum + SELF_HOST_SERVICES[id].ram, 0);
  const ports = [...selected].map((id) => SELF_HOST_SERVICES[id].port);

  return (
    <div className="space-y-3" dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Object.entries(SELF_HOST_SERVICES).map(([id, svc]) => {
          const on = selected.has(id);
          return (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              className={`rounded-xl border px-3 py-2 text-start text-xs font-bold transition ${on ? 'border-indigo-400 bg-indigo-50 text-indigo-900' : 'border-stone-200 bg-white text-stone-600'}`}
            >
              <div>{t(lang, svc.ar, svc.en)}</div>
              <div className="mt-0.5 font-mono text-[11px] text-stone-400">{svc.ram}GB · :{svc.port}</div>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
          <div className="text-xl font-black text-stone-900">{totalRam.toFixed(1)} GB</div>
          <div className="text-[11px] text-stone-500">{t(lang, 'ذاكرة مقترحة', 'Suggested RAM')}</div>
        </div>
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
          <div className="text-xl font-black text-stone-900">{ports.length}</div>
          <div className="text-[11px] text-stone-500">{t(lang, 'منافذ مستخدمة', 'Ports used')}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {ports.map((p) => (
          <span key={p} className="rounded-md bg-stone-100 px-2 py-1 font-mono text-[11px] text-stone-600">:{p}</span>
        ))}
      </div>
      <p className="text-xs text-stone-400">{t(lang, 'أرقام تقديرية لأغراض التخطيط فقط.', 'Estimates for planning only.')}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tool registry                                                      */
/* ------------------------------------------------------------------ */

export const DEVELOPER_TOOLS: DeveloperTool[] = [
  { id: 'json', titleAr: 'منسّق JSON', titleEn: 'JSON formatter', blurbAr: 'تنسيق وتصغير والتحقق من JSON', blurbEn: 'Format, minify and validate JSON', icon: Braces, Component: JsonTool },
  { id: 'base64', titleAr: 'مشفّر Base64/URL', titleEn: 'Base64 / URL codec', blurbAr: 'تشفير وفك تشفير النصوص', blurbEn: 'Encode and decode text', icon: Binary, Component: Base64Tool },
  { id: 'regex', titleAr: 'مُختبِر Regex', titleEn: 'Regex tester', blurbAr: 'جرّب الأنماط على نص حي', blurbEn: 'Test patterns against live text', icon: Braces, Component: RegexTool },
  { id: 'terminal', titleAr: 'طرفية تجريبية', titleEn: 'Demo terminal', blurbAr: 'أوامر محاكاة في متصفحك', blurbEn: 'Simulated commands in your browser', icon: Terminal, Component: TerminalTool },
  { id: 'algorithm', titleAr: 'مُصوِّر خوارزميات', titleEn: 'Algorithm visualizer', blurbAr: 'فيبوناتشي والمضروب والأولية', blurbEn: 'Fibonacci, factorial, primes', icon: Binary, Component: AlgorithmTool },
  { id: 'roadmap', titleAr: 'قائمة تعلّم', titleEn: 'Learning checklist', blurbAr: 'تتبّع تقدّمك في المسار', blurbEn: 'Track your path progress', icon: ListChecks, Component: RoadmapTool },
  { id: 'color', titleAr: 'محوّل ألوان', titleEn: 'Color converter', blurbAr: 'HEX/RGB مع معاينة حية', blurbEn: 'HEX/RGB with live preview', icon: Palette, Component: ColorTool },
  { id: 'units', titleAr: 'محوّل وحدات', titleEn: 'Unit converter', blurbAr: 'طول ووزن وبيانات وحرارة', blurbEn: 'Length, weight, data, temp', icon: Ruler, Component: UnitsTool },
  { id: 'vram', titleAr: 'مقدّر VRAM', titleEn: 'VRAM estimator', blurbAr: 'قدّر ذاكرة تشغيل النماذج', blurbEn: 'Estimate model memory needs', icon: Cpu, Component: VramTool },
  { id: 'agent', titleAr: 'بانِي الوكلاء', titleEn: 'Agent builder', blurbAr: 'صمّم سير عمل الوكيل', blurbEn: 'Design an agent workflow', icon: Workflow, Component: AgentTool },
  { id: 'markdown', titleAr: 'معاينة Markdown', titleEn: 'Markdown preview', blurbAr: 'اكتب Markdown وشوفها حية', blurbEn: 'Write and preview Markdown', icon: FileText, Component: MarkdownTool },
  { id: 'secret', titleAr: 'مولّد كلمات سر', titleEn: 'Secret generator', blurbAr: 'كلمات سر آمنة في متصفحك', blurbEn: 'Safe passwords in your browser', icon: KeyRound, Component: SecretTool },
  { id: 'uuid', titleAr: 'مولّد UUID', titleEn: 'UUID generator', blurbAr: 'ولّد معرّفات عشوائية', blurbEn: 'Generate random identifiers', icon: Hash, Component: UuidTool },
  { id: 'prompt', titleAr: 'بانِي الأوامر', titleEn: 'Prompt builder', blurbAr: 'اصيغ دور وهدف وقيود الوكيل', blurbEn: 'Compose role, goal and constraints', icon: Wand2, Component: PromptTool },
  { id: 'selfhost', titleAr: 'مخطّط استضافة', titleEn: 'Self-hosting planner', blurbAr: 'قدّر موارد الخدمات', blurbEn: 'Estimate service resources', icon: Server, Component: SelfHostTool },
];

const TOOL_FOR_REPO: Record<string, string> = {
  'public-apis': 'json',
  'build-your-own-x': 'algorithm',
  'developer-roadmap': 'roadmap',
  'free-programming-books': 'markdown',
  'system-design-primer': 'roadmap',
  'coding-interview-university': 'algorithm',
  'the-art-of-command-line': 'terminal',
  'project-based-learning': 'roadmap',
  'you-dont-know-js': 'regex',
  'the-book-of-secret-knowledge': 'selfhost',
  'tech-interview-handbook': 'roadmap',
  'awesome-selfhosted': 'selfhost',
  'javascript-algorithms': 'algorithm',
  '30-seconds-of-code': 'regex',
  gitignore: 'terminal',
  ollama: 'vram',
  langchain: 'agent',
  n8n: 'agent',
  openclaw: 'agent',
  dify: 'agent',
  langflow: 'agent',
  mem0: 'prompt',
  'browser-use': 'terminal',
  ruflo: 'agent',
  crewai: 'agent',
  'hermes-agent': 'agent',
  markitdown: 'markdown',
  maigret: 'secret',
  'open-webui': 'vram',
  aider: 'terminal',
  'agency-agents': 'prompt',
  tradingagents: 'agent',
  'browserbase-skills': 'terminal',
  autogen: 'agent',
  metagpt: 'agent',
  lobehub: 'agent',
  'huggingface-transformers': 'vram',
  cocoindex: 'units',
  freecodecamp: 'roadmap',
  'stable-diffusion-webui': 'color',
};

export function toolForRepository(id: string): DeveloperTool {
  const tid = TOOL_FOR_REPO[id] ?? 'json';
  return DEVELOPER_TOOLS.find((x) => x.id === tid) ?? DEVELOPER_TOOLS[0];
}

/* ------------------------------------------------------------------ */
/* Modal                                                              */
/* ------------------------------------------------------------------ */

export function ToolModal({ toolId, lang, onClose }: { toolId: string; lang: Lang; onClose: () => void }) {
  const tool = DEVELOPER_TOOLS.find((x) => x.id === toolId);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (tool) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tool, onClose]);

  if (!tool) return null;
  const Icon = tool.icon;
  const Body = tool.Component;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, tool.titleAr, tool.titleEn)}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        dir={isRTL(lang) ? 'rtl' : 'ltr'}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-stone-200 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700"><Icon className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h3 className="truncate font-black text-stone-900">{t(lang, tool.titleAr, tool.titleEn)}</h3>
              <p className="truncate text-xs text-stone-500">{t(lang, tool.blurbAr, tool.blurbEn)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'إغلاق', 'Close')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-4">
          <Body lang={lang} />
        </div>
        <div className="border-t border-stone-200 px-4 py-2 text-center text-[11px] text-stone-400">
          {t(lang, 'أداة شغّالة داخل الموقع — مفيش بيانات بتخرج من متصفحك.', 'Runs inside the site — nothing leaves your browser.')}
        </div>
      </div>
    </div>
  );
}
