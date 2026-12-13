/**
 * SHAM FORMULA INTELLIGENCE — استيراد/تصدير تركيبة بصيغة CSV وفق قالب محدد.
 *
 * القالب (الصف الأول رؤوس أعمدة — يُقبل الإنجليزي أو العربي):
 *   name_en,name_ar,percentage,cost_per_gram,role,dilution_factor
 *   Iso E Super,إيزو إي سوبر,30,2,base,
 *
 * استيراد تحفظ الأسطر الصالحة ويعيد أخطاء الصفوف بترقيمها — لا يسقط ملف كله بسبب سطر واحد.
 */
import type { FormulaLine, NoteRole } from './formulaAnalysis';

export const CSV_HEADER = 'name_en,name_ar,percentage,cost_per_gram,role,dilution_factor';

const ROLE_SET = new Set<NoteRole>(['top', 'heart', 'base', 'solvent', 'other']);

/** تقطيع سطر CSV باحترام علامات الاقتباس والفاصلة داخل الحقول و\\r\\n. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const HEADER_ALIASES: Record<string, keyof typeof HEADER_MAP> = {};
const HEADER_MAP = {
  name_en: 'nameEn', name_ar: 'nameAr', percentage: 'percentage',
  cost_per_gram: 'costPerGram', role: 'noteRole', dilution_factor: 'dilutionFactor',
  'الاسم (إنجليزي)': 'nameEn', 'الاسم (عربي)': 'nameAr', 'النسبة': 'percentage',
  'تكلفة الجرام': 'costPerGram', 'النوع': 'noteRole', 'التخفيف': 'dilutionFactor',
} as const;
for (const k of Object.keys(HEADER_MAP)) HEADER_ALIASES[k.toLowerCase()] = k as keyof typeof HEADER_MAP;

export interface CsvParseResult {
  lines: Omit<FormulaLine, 'id'>[];
  errors: string[];
}

/** يقرأ نص CSV ويعيد الأسطر الصالحة + أخطاء الصفوف (بترقيمها ابتداءً من 2 لرؤوس الأعمدة). */
export function parseFormulaCsv(text: string): CsvParseResult {
  const rows = text.split(/\r?\n/).filter((r) => r.trim().length > 0);
  const errors: string[] = [];
  const lines: Omit<FormulaLine, 'id'>[] = [];
  if (rows.length === 0) return { lines, errors: ['الملف فارغ / Empty file'] };

  const headerCells = splitCsvLine(rows[0]).map((h) => {
    const alias = HEADER_ALIASES[h.toLowerCase()];
    if (alias) return HEADER_MAP[alias];
    return HEADER_MAP[h as keyof typeof HEADER_MAP];
  });
  const col = (name: keyof typeof HEADER_MAP) => headerCells.indexOf(HEADER_MAP[name]);
  const iEn = col('name_en'), iAr = col('name_ar'), iPct = col('percentage'),
    iCost = col('cost_per_gram'), iRole = col('role'), iDil = col('dilution_factor');
  if (iEn < 0 && iAr < 0) {
    return { lines, errors: ['رؤوس الأعمدة غير معروفة — استخدم القالب: ' + CSV_HEADER] };
  }

  for (let r = 1; r < rows.length; r++) {
    const cells = splitCsvLine(rows[r]);
    const rowNo = r + 1;
    const nameEn = iEn >= 0 ? cells[iEn] ?? '' : '';
    const nameAr = iAr >= 0 ? cells[iAr] ?? '' : '';
    if (!nameEn && !nameAr) { errors.push(`الصف ${rowNo}: اسم فارغ — تم تجاهله.`); continue; }

    const pctRaw = iPct >= 0 ? cells[iPct] ?? '' : '';
    const pct = Number(pctRaw.replace(/[٪%]/g, '').replace(',', '.'));
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
      errors.push(`الصف ${rowNo}: نسبة غير صالحة «${pctRaw}» — يجب أن تكون بين 0 و100.`);
      continue;
    }

    let cost: number | undefined;
    if (iCost >= 0 && cells[iCost]) {
      const c = Number(cells[iCost].replace(/[^\d.]/g, ''));
      if (Number.isFinite(c) && c >= 0) cost = c;
      else errors.push(`الصف ${rowNo}: تكلفة غير صالحة «${cells[iCost]}» — سيُترك الحقل فارغًا.`);
    }

    let role: NoteRole | undefined;
    if (iRole >= 0 && cells[iRole]) {
      const raw = cells[iRole].toLowerCase();
      const alias: Record<string, NoteRole> = {
        top: 'top', heart: 'heart', base: 'base', solvent: 'solvent', other: 'other',
        قمة: 'top', قلب: 'heart', قاعدة: 'base', مذيب: 'solvent', أخرى: 'other',
      };
      role = alias[raw] ?? 'other';
      if (!ROLE_SET.has(role)) role = 'other';
    }

    let dilution: number | undefined;
    if (iDil >= 0 && cells[iDil]) {
      let d = Number(cells[iDil].replace('%', '').replace(',', '.'));
      if (Number.isFinite(d) && d > 0) {
        if (d > 1) d = d / 100; // 10% يُكتب 10 أو 0.1
        if (d < 1) dilution = d;
      }
    }

    lines.push({ nameEn, nameAr, percentage: pct, costPerGram: cost, noteRole: role, dilutionFactor: dilution });
  }
  return { lines, errors };
}

const q = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** يصدّر الأسطر بالقالب الموحّد — جاهز لإعادة الاستيراد. */
export function formatFormulaCsv(lines: FormulaLine[]): string {
  const rows = lines.map((l) =>
    [q(l.nameEn), q(l.nameAr), String(l.percentage), l.costPerGram != null ? String(l.costPerGram) : '',
      l.noteRole ?? '', l.dilutionFactor != null ? String(l.dilutionFactor) : ''].join(','),
  );
  return [CSV_HEADER, ...rows].join('\n');
}
