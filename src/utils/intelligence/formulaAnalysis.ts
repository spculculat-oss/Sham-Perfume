/**
 * SHAM FORMULA INTELLIGENCE — محرك التحليل الحتمي (منفصل عن الواجهة، قابل للاختبار).
 *
 * وحدات: تدقيق التركيبة · تحليل التكلفة · تخطيط الدفعة.
 * قواعد صريحة (البريف):
 *  - لا يُختلق أي رقم: غياب التكلفة أو الكثافة يُعلَّم ولا يُقدَّر بصمت.
 *  - لا ادّعاء سلامة أو تكافؤ شمي — هذا محرك حساب وكميات فقط.
 *  - النتائج محسوبة من الإدخال نفسه: نفس الإدخال = نفس النتيجة.
 */

/** دور النوتة في التركيبة (لعرض الهرم والتجميع). */
export type NoteRole = 'top' | 'heart' | 'base' | 'solvent' | 'other';

/** سطر تركيبة واحد — النسبة من المركّز (المجموع المستهدف 100%). */
export interface FormulaLine {
  /** معرف فريد للسطر داخل الجلسة. */
  id: string;
  /** ربط اختياري بموسوعة المواد الخام في شام. */
  materialId?: string;
  nameAr: string;
  nameEn: string;
  /** نسبة مئوية من المركّز. */
  percentage: number;
  /** تكلفة الجرام بالجنيه — undefined يعني «غير معروف» وتُعلَّم لا تُخمَّن. */
  costPerGram?: number;
  noteRole?: NoteRole;
  /** 0..1 — جزء المادة الفعالة داخل السطر؛ الباقي مذيب لا يُحتسب كمادة فعالة. */
  dilutionFactor?: number;
}

export type AuditSeverity = 'error' | 'warning' | 'info';

export interface AuditFinding {
  code:
    | 'empty'
    | 'sum_not_100'
    | 'invalid_percentage'
    | 'duplicate_material'
    | 'missing_cost'
    | 'dilution_solvent_unaccounted'
    | 'unlinked_material';
  severity: AuditSeverity;
  lineIds: string[];
  messageAr: string;
  messageEn: string;
}

export interface AuditResult {
  sumPercent: number;
  /** true = بلا أخطاء (التحذيرات/INFO مسموحة). */
  ok: boolean;
  findings: AuditFinding[];
  counts: { errors: number; warnings: number; infos: number };
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const norm = (s: string) => s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** بيانات موسوعية اختيارية لفحص الربط (لا تُشتق منها أي حكم سلامة هنا). */
export interface MaterialIndexEntry {
  casNumber?: string;
  densityGPerMl?: number;
}

/**
 * تدقيق التركيبة: مجموع النسب، التكرار، صحة القيم، تغطية الأسعار،
 * المذيبات غير المحتسبة، وربط الموسوعة — ادعاءات موثقة فقط.
 */
export function auditFormula(
  lines: FormulaLine[],
  materialIndex?: Map<string, MaterialIndexEntry>,
): AuditResult {
  const findings: AuditFinding[] = [];

  if (lines.length === 0) {
    findings.push({
      code: 'empty',
      severity: 'error',
      lineIds: [],
      messageAr: 'لا توجد أسطر في التركيبة — أضف مادة واحدة على الأقل.',
      messageEn: 'The formula has no lines — add at least one material.',
    });
  }

  let sum = 0;
  for (const line of lines) {
    const pct = line.percentage;
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
      findings.push({
        code: 'invalid_percentage',
        severity: 'error',
        lineIds: [line.id],
        messageAr: `نسبة غير صالحة لـ«${line.nameAr || line.nameEn}»: ${String(pct)} — المطلوب رقم أكبر من 0 وأكبر من 100 كحد أقصى.`,
        messageEn: `Invalid percentage for “${line.nameEn || line.nameAr}”: ${String(pct)} — must be a number > 0 and ≤ 100.`,
      });
      continue;
    }
    sum += pct;
  }

  if (lines.length > 0 && Math.abs(sum - 100) > 0.05) {
    findings.push({
      code: 'sum_not_100',
      severity: 'error',
      lineIds: lines.map((l) => l.id),
      messageAr: `مجموع النسب ${r2(sum)}% وليست 100% — عدّل الأسطر قبل أي تحليل.`,
      messageEn: `Percentages total ${r2(sum)}%, not 100% — fix the lines before any analysis.`,
    });
  }

  // تكرار: نفس المادة (معرفًا أو بالاسم) في أكثر من سطر
  const byKey = new Map<string, string[]>();
  for (const line of lines) {
    const keys = [line.materialId, norm(line.nameEn), norm(line.nameAr)].filter(Boolean) as string[];
    for (const key of keys) {
      const ids = byKey.get(key) ?? [];
      if (!ids.includes(line.id)) ids.push(line.id);
      byKey.set(key, ids);
    }
  }
  const reportedDup = new Set<string>();
  for (const [key, ids] of byKey) {
    if (ids.length > 1 && !reportedDup.has(ids.join('|'))) {
      reportedDup.add(ids.join('|'));
      const sample = lines.find((l) => l.id === ids[0])!;
      findings.push({
        code: 'duplicate_material',
        severity: 'warning',
        lineIds: ids,
        messageAr: `المادة «${sample.nameAr || sample.nameEn}» تتكرر في ${ids.length} أسطر — تحقق أنها ليست خطأ نسخ.`,
        messageEn: `Material “${sample.nameEn || sample.nameAr}” appears in ${ids.length} lines — make sure it is not a copy error.`,
      });
    }
  }

  const missingCostIds = lines.filter((l) => !Number.isFinite(l.costPerGram) || (l.costPerGram as number) <= 0).map((l) => l.id);
  if (missingCostIds.length > 0) {
    findings.push({
      code: 'missing_cost',
      severity: 'warning',
      lineIds: missingCostIds,
      messageAr: `${missingCostIds.length} سطر بلا تكلفة جرام — تُستبعد من حساب التكلفة وتُعرض النتيجة بنطاق تغطية صريح.`,
      messageEn: `${missingCostIds.length} line(s) have no cost per gram — they are excluded from the cost total and the coverage is shown explicitly.`,
    });
  }

  // المواد المخففة: جزء المذيب لا يُحتسب كمادة فعالة — يُبلَّغ عنه صراحةً
  for (const line of lines) {
    const f = line.dilutionFactor;
    if (Number.isFinite(f) && (f as number) > 0 && (f as number) < 1) {
      const solventShare = r2(line.percentage * (1 - (f as number)));
      findings.push({
        code: 'dilution_solvent_unaccounted',
        severity: 'info',
        lineIds: [line.id],
        messageAr: `«${line.nameAr || line.nameEn}» مخفف ${Math.round((f as number) * 100)}% — جزء المذيب ≈ ${solventShare}% من التركيبة غير محتسب كمادة فعالة.`,
        messageEn: `“${line.nameEn || line.nameAr}” is diluted to ${Math.round((f as number) * 100)}% — its solvent share ≈ ${solventShare}% of the formula is not counted as active material.`,
      });
    }
  }

  if (materialIndex) {
    for (const line of lines) {
      if (line.materialId && !materialIndex.has(line.materialId)) {
        findings.push({
          code: 'unlinked_material',
          severity: 'warning',
          lineIds: [line.id],
          messageAr: `المادة «${line.nameAr || line.nameEn}» مرتبطة بمعرّف غير موجود في موسوعة شام — راجع بياناتها يدويًا.`,
          messageEn: `Material “${line.nameEn || line.nameAr}” is linked to an id missing from the Sham encyclopedia — review its data manually.`,
        });
      }
    }
  }

  const counts = {
    errors: findings.filter((f) => f.severity === 'error').length,
    warnings: findings.filter((f) => f.severity === 'warning').length,
    infos: findings.filter((f) => f.severity === 'info').length,
  };
  return { sumPercent: r2(sum), ok: lines.length > 0 && counts.errors === 0, findings, counts };
}

/* ─── تحليل التكلفة ─── */

export interface CostLineResult {
  lineId: string;
  nameAr: string;
  nameEn: string;
  percentage: number;
  costPerGram: number | null;
  lineCost: number | null;
}

export interface CostResult {
  /** C = Σ (نسبة/100) × تكلفة الجرام — للأسطر المعروفة فقط. */
  costPerGram: number | null;
  coverage: { knownLines: number; totalLines: number; knownPercent: number };
  /** مرتبة تنازليًا حسب مساهمة السطر. */
  breakdown: CostLineResult[];
  topContributors: CostLineResult[];
  missingCostLineIds: string[];
}

export function analyzeCost(lines: FormulaLine[]): CostResult {
  const breakdown: CostLineResult[] = [];
  let total = 0;
  let knownPercent = 0;
  let knownLines = 0;
  const missing: string[] = [];

  for (const line of lines) {
    const known = Number.isFinite(line.costPerGram) && (line.costPerGram as number) > 0;
    if (!known) {
      missing.push(line.id);
      breakdown.push({
        lineId: line.id, nameAr: line.nameAr, nameEn: line.nameEn,
        percentage: line.percentage, costPerGram: null, lineCost: null,
      });
      continue;
    }
    const cost = (line.percentage / 100) * (line.costPerGram as number);
    total += cost;
    knownPercent += line.percentage;
    knownLines += 1;
    breakdown.push({
      lineId: line.id, nameAr: line.nameAr, nameEn: line.nameEn,
      percentage: line.percentage, costPerGram: line.costPerGram as number, lineCost: r2(cost * 1e6) / 1e6,
    });
  }

  breakdown.sort((a, b) => (b.lineCost ?? -1) - (a.lineCost ?? -1));
  return {
    costPerGram: knownLines > 0 ? r2(total * 1e6) / 1e6 : null,
    coverage: {
      knownLines,
      totalLines: lines.length,
      knownPercent: r2(knownPercent),
    },
    breakdown,
    topContributors: breakdown.filter((b) => b.lineCost !== null).slice(0, 5),
    missingCostLineIds: missing,
  };
}

/* ─── تخطيط الدفعة ─── */

export interface BatchOptions {
  /** حجم الدفعة الفعلي المطلوب بالجرام. */
  batchG: number;
  /** سعة الزجاجة بالمليلتر (اختياري — لحساب عدد الزجاجات). */
  bottleMl?: number;
  /** الفاقد المتوقع % — يزيد احتياج المواد الخام لا الناتج. */
  lossPct?: number;
  /** كثافة المركّز لتحويل المل إلى جرام — غائبة ⇒ تُستخدم 1.0 مع علم صريح. */
  densityGPerMl?: number;
}

export interface BatchLineResult {
  lineId: string;
  nameAr: string;
  nameEn: string;
  percentage: number;
  /** الكمية الأساسية للدفعة. */
  baseG: number;
  /** مع الفاقد (الاحتياج الفعلي من الخامة). */
  withLossG: number;
}

export interface BatchResult {
  batchG: number;
  lossPct: number;
  totalWithLossG: number;
  lines: BatchLineResult[];
  bottles: number | null;
  bottleCapacityG: number | null;
  densityUsed: number;
  densityAssumed: boolean;
}

export function planBatch(lines: FormulaLine[], opts: BatchOptions): BatchResult {
  const lossPct = Number.isFinite(opts.lossPct) && (opts.lossPct as number) >= 0 ? (opts.lossPct as number) : 0;
  const densityKnown = Number.isFinite(opts.densityGPerMl) && (opts.densityGPerMl as number) > 0;
  const densityUsed = densityKnown ? (opts.densityGPerMl as number) : 1;
  const factor = 1 + lossPct / 100;

  const rows = lines.map((line) => {
    const baseG = (opts.batchG * line.percentage) / 100;
    return {
      lineId: line.id,
      nameAr: line.nameAr,
      nameEn: line.nameEn,
      percentage: line.percentage,
      baseG: r2(baseG * 1e3) / 1e3,
      withLossG: r2(baseG * factor * 1e3) / 1e3,
    };
  });

  const bottleMl = Number.isFinite(opts.bottleMl) && (opts.bottleMl as number) > 0 ? (opts.bottleMl as number) : null;
  const bottleCapacityG = bottleMl !== null ? bottleMl * densityUsed : null;
  const bottles =
    bottleCapacityG !== null && bottleCapacityG > 0 ? Math.floor(opts.batchG / bottleCapacityG) : null;

  return {
    batchG: opts.batchG,
    lossPct,
    totalWithLossG: r2(opts.batchG * factor * 1e3) / 1e3,
    lines: rows,
    bottles,
    bottleCapacityG: bottleCapacityG !== null ? r2(bottleCapacityG * 1e3) / 1e3 : null,
    densityUsed,
    densityAssumed: !densityKnown,
  };
}
