/**
 * The text inside a visitor's file, read in his browser so it can go with his question: plain text and code as they
 * are; Word, PowerPoint and Excel from their XML; PDF through the PDF reader (loaded only when needed).
 */
import { unzipSync, strFromU8 } from 'fflate';

export const MAX_TEXT = 60_000;
const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|xml|html?|css|js|mjs|cjs|jsx|ts|tsx|py|java|c|cc|cpp|h|hpp|cs|go|rs|php|rb|kt|swift|sql|sh|bat|ps1|ya?ml|toml|ini|env|log|srt|vtt|tex|r|m|dart|lua|pl|scala|vue|svelte)$/i;

/** XML text runs: <w:t> (Word), <a:t> (PowerPoint), paragraphs on their own lines. */
export function xmlText(xml: string, tag: 'w' | 'a'): string {
  return xml
    .replace(new RegExp(`</${tag}:p>`, 'g'), '\n')
    .replace(tag === 'w' ? /<w:tab\/>/g : /<a:br\/>/g, tag === 'w' ? '\t' : '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export type WorkbookSheet = { name: string; rows: string[][]; truncated: boolean };
export type OfficePreview =
  | { kind: 'word'; paragraphs: string[] }
  | { kind: 'slides'; slides: Array<{ number: number; paragraphs: string[] }> }
  | { kind: 'workbook'; sheets: WorkbookSheet[] };

const decodeXml = (text: string) => text
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Math.min(0x10ffff, Number(n))))
  .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16))));
const columnIndex = (ref: string) => {
  const letters = ref.match(/^[A-Z]+/i)?.[0]?.toUpperCase() || 'A';
  return [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1;
};

/** An .xlsx workbook as named sheets with real cell coordinates (bounded for safe browser previews). */
export function xlsxSheets(files: Record<string, Uint8Array>, limits = { rows: 200, columns: 50 }): WorkbookSheet[] {
  const xml = (name: string) => files[name] ? strFromU8(files[name]!) : '';
  const shared = files['xl/sharedStrings.xml'] ? [...xml('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    [...(m[1] || '').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((part) => decodeXml(part[1] || '')).join('')) : [];
  const rels = new Map<string, string>();
  for (const match of xml('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b([^>]+)\/?\s*>/g)) {
    const attrs = match[1] || '';
    const id = attrs.match(/\bId="([^"]+)"/)?.[1];
    const target = attrs.match(/\bTarget="([^"]+)"/)?.[1]?.replace(/^\//, '').replace(/^xl\//, '');
    if (id && target && /^worksheets\/sheet\d+\.xml$/.test(target)) rels.set(id, `xl/${target}`);
  }
  const workbook = xml('xl/workbook.xml');
  const specs = [...workbook.matchAll(/<sheet\b([^>]+)\/?\s*>/g)].map((m) => {
    const attrs = m[1] || '';
    return { name: decodeXml(attrs.match(/\bname="([^"]*)"/)?.[1] || ''), rel: attrs.match(/\br:id="([^"]+)"/)?.[1] || '' };
  });
  const available = Object.keys(files).filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name)).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  const ordered = specs.length ? specs.map((spec, i) => ({ name: spec.name || `Sheet ${i + 1}`, path: rels.get(spec.rel) || available[i] })).filter((s): s is { name: string; path: string } => Boolean(s.path)) : available.map((path, i) => ({ name: `Sheet ${i + 1}`, path }));
  return ordered.map(({ name, path }) => {
    const source = xml(path);
    let truncated = false;
    const rows: string[][] = [];
    for (const rowMatch of source.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      if (rows.length >= limits.rows) { truncated = true; break; }
      const row: string[] = [];
      for (const cellMatch of (rowMatch[1] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = cellMatch[1] || '';
        const body = cellMatch[2] || '';
        const ref = attrs.match(/\br="([A-Z]+\d+)"/i)?.[1];
        const col = Math.min(limits.columns - 1, ref ? columnIndex(ref) : row.length);
        if (ref && columnIndex(ref) >= limits.columns) { truncated = true; continue; }
        while (row.length <= col) row.push('');
        const value = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        if (/\bt="s"/.test(attrs) && value !== undefined) row[col] = shared[Number(value)] ?? '';
        else if (/\bt="inlineStr"/.test(attrs)) row[col] = [...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((part) => decodeXml(part[1] || '')).join('');
        else if (value !== undefined) row[col] = decodeXml(value);
      }
      if (row.some((cell) => cell !== '')) rows.push(row);
    }
    const width = Math.max(0, ...rows.map((row) => row.length));
    return { name, rows: rows.map((row) => Array.from({ length: width }, (_, i) => row[i] || '')), truncated };
  });
}

/** An .xlsx workbook as tab-separated rows, sheet after sheet. */
export function xlsxText(files: Record<string, Uint8Array>): string {
  const decode = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const shared = files['xl/sharedStrings.xml'] ? [...strFromU8(files['xl/sharedStrings.xml']).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => decode((m[1]!.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map((t) => t.replace(/<[^>]+>/g, '')).join(''))) : [];
  const sheets = Object.keys(files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  return sheets.map((name, i) => {
    const xml = strFromU8(files[name]!);
    const rows = [...xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((row) => [...row[1]!.matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => {
      const attrs = c[1] || '';
      const body = c[2] || '';
      const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      if (/t="s"/.test(attrs) && v !== undefined) return shared[Number(v)] ?? '';
      if (/t="inlineStr"/.test(attrs)) return decode((body.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1]) || '');
      return v !== undefined ? decode(v) : '';
    }).join('\t'));
    return `${sheets.length > 1 ? `# ${i + 1}\n` : ''}${rows.join('\n')}`;
  }).join('\n\n').trim();
}

export function officeText(bytes: Uint8Array, name: string): string {
  const ext = name.split('.').pop()?.toLowerCase();
  const files = unzipSync(bytes, { filter: (f) => /^(word\/document\.xml|ppt\/slides\/slide\d+\.xml|xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml))$/.test(f.name) });
  if (ext === 'docx') return files['word/document.xml'] ? xmlText(strFromU8(files['word/document.xml']), 'w') : '';
  if (ext === 'pptx') {
    return Object.keys(files).filter((n) => n.startsWith('ppt/slides/')).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
      .map((n, i) => `## ${i + 1}\n${xmlText(strFromU8(files[n]!), 'a')}`).join('\n\n');
  }
  if (ext === 'xlsx') return xlsxText(files);
  return '';
}

/** Structured, browser-safe preview data for common Office files. */
export function officePreview(bytes: Uint8Array, name: string): OfficePreview | undefined {
  const ext = name.split('.').pop()?.toLowerCase();
  const files = unzipSync(bytes, { filter: (f) => /^(word\/document\.xml|ppt\/slides\/slide\d+\.xml|xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml))$/.test(f.name) });
  if (ext === 'docx') {
    const text = files['word/document.xml'] ? xmlText(strFromU8(files['word/document.xml']), 'w') : '';
    return { kind: 'word', paragraphs: text.split(/\n+/).map((line) => line.trim()).filter(Boolean).slice(0, 500) };
  }
  if (ext === 'pptx') {
    const slides = Object.keys(files).filter((path) => /^ppt\/slides\/slide\d+\.xml$/.test(path)).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
    return { kind: 'slides', slides: slides.slice(0, 100).map((path, i) => ({ number: i + 1, paragraphs: xmlText(strFromU8(files[path]!), 'a').split(/\n+/).map((line) => line.trim()).filter(Boolean).slice(0, 100) })) };
  }
  if (ext === 'xlsx') return { kind: 'workbook', sheets: xlsxSheets(files) };
  return undefined;
}

/** Parse a bounded CSV/TSV preview while respecting quoted separators and escaped quotes. */
export function delimitedTable(text: string, delimiter: ',' | '\t', limits = { rows: 200, columns: 50 }): { rows: string[][]; truncated: boolean } {
  const source = text.replace(/^\uFEFF/, '').slice(0, 500_000);
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false, truncated = text.length > source.length;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]!;
    if (char === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = !quoted;
    } else if (!quoted && char === delimiter) {
      if (row.length < limits.columns) row.push(cell); else truncated = true;
      cell = '';
    } else if (!quoted && (char === '\n' || char === '\r')) {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      if (row.length < limits.columns) row.push(cell); else truncated = true;
      if (row.some((value) => value.trim())) rows.push(row);
      row = []; cell = '';
      if (rows.length >= limits.rows) { truncated = true; break; }
    } else cell += char;
  }
  if (cell || row.length) {
    if (row.length < limits.columns) row.push(cell); else truncated = true;
    if (row.some((value) => value.trim())) rows.push(row);
  }
  const width = Math.max(0, ...rows.map((cells) => cells.length));
  return { rows: rows.map((cells) => Array.from({ length: width }, (_, i) => cells[i] || '')), truncated };
}

export const isTextLike = (name: string, type: string) => TEXT_EXT.test(name) || type.startsWith('text/') || /json|xml|javascript/.test(type);

/** The file's text (capped), or '' when it has none (an image, audio…). */
export async function fileText(blob: Blob, name: string): Promise<string> {
  const type = blob.type || '';
  if (isTextLike(name, type)) return (await blob.text()).slice(0, MAX_TEXT);
  if (/\.(docx|pptx|xlsx)$/i.test(name)) {
    try { return officeText(new Uint8Array(await blob.arrayBuffer()), name).slice(0, MAX_TEXT); } catch { return ''; }
  }
  if (/\.pdf$/i.test(name) || type === 'application/pdf') {
    try {
      const { extractText, getDocumentProxy } = await import('unpdf');
      const pdf = await getDocumentProxy(new Uint8Array(await blob.arrayBuffer()));
      const { text } = await extractText(pdf, { mergePages: true });
      return String(text || '').slice(0, MAX_TEXT);
    } catch { return ''; }
  }
  return '';
}
