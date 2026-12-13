/**
 * SHAM INTELLIGENCE — محرك الحل: Simplex ذو مرحلتين (LP) + Branch & Bound للمتغيرات الصحيحة (MILP).
 *
 * - يُظهر الحالة (optimal/feasible/infeasible/unbounded) وما إذا كانت الأمثلية مُثبتة أم لا.
 * - القيود المؤثرة (slack≈0) تُستخرج لعرض «ما الذي أثّر في الحل».
 * - Bland's rule لمنع الدوران + سقف تكرارات صريح: عند تجاوز السقف تُ returning feasible بدل ادّعاء أمثلية.
 * - لا علاقة للخصائص الشمية هنا — رياضيات تكلفة وكميات فقط (شرط البريف).
 */
import type { SolverConstraint, SolverProblem, SolverResult, SolverStatus } from './types';

const EPS = 1e-9;
const FEAS_EPS = 1e-7;
const ITER_CAP = 2000;
const NODE_CAP = 500;

interface LPSolved {
  status: 'optimal' | 'infeasible' | 'unbounded' | 'capped';
  value: number; // قيمة الدالة بعد التحويل إلى max
  x: number[]; // قيم المتغيرات البنية (بالترتيب الأصلي)
  iterations: number;
}

interface Row {
  name: string;
  coeffs: number[]; // بالعمودات النهائية (بنية + slack/surplus)
  op: '<=' | '>=' | '=';
  rhs: number;
}

interface Built {
  /** عدد المتغيرات البنية فقط. */
  nStructural: number;
  rows: Row[];
  cMax: number[]; // تكلفة max (معكوس إن كان min)
  sense: 'min' | 'max';
  /** تكلفة الدالة الأصلية عند x=0 (لإرجاع قيمة min الحقيقية). */
  offset: number;
}

function fail(msg: string): never {
  throw new Error(`ShamSolver: ${msg}`);
}

/** يبني البنية القياسية: rhs≥0، أعمدة slack/surplus، ويفشل صراحةً على lower≠0. */
function buildStandard(problem: SolverProblem): Built {
  const vars = problem.variables;
  if (vars.length === 0) fail('المسألة بلا متغيرات قرار');
  for (const v of vars) {
    if ((v.lower ?? 0) !== 0) fail(`المتغير ${v.name}: lower≠0 غير مدعوم في هذا الإصدار — حوّل المتغير يدويًا`);
  }
  const index = new Map(vars.map((v, i) => [v.name, i]));
  for (const name of Object.keys(problem.objective.coeffs)) {
    if (!index.has(name)) fail(`المتغير ${name} في الدالة غير معرّف في قائمة المتغيرات`);
  }

  const sense = problem.objective.sense;
  const sign = sense === 'min' ? -1 : 1;
  const n = vars.length;
  const cMax = new Array(n).fill(0);
  for (const [name, co] of Object.entries(problem.objective.coeffs)) cMax[index.get(name)!] = sign * co;

  const constraints: SolverConstraint[] = problem.constraints.map((c) => ({ ...c }));
  // المدى الأقصى يُصرَّح به قيدًا ظاهرًا لا في الصمت
  for (const v of vars) {
    if (v.upper !== undefined) {
      constraints.push({ name: `bound:${v.name}≤${v.upper}`, coeffs: { [v.name]: 1 }, op: '<=', rhs: v.upper });
    }
  }

  const rows: Row[] = [];
  for (const c of constraints) {
    let rhs = c.rhs;
    let op = c.op;
    const coeffs = vars.map((v) => c.coeffs[v.name] ?? 0);
    for (const [name, co] of Object.entries(c.coeffs)) {
      if (!index.has(name)) fail(`القيد ${c.name}: المتغير ${name} غير معرّف`);
      if (!Number.isFinite(co)) fail(`القيد ${c.name}: معامل غير منتهٍ`);
    }
    if (rhs < 0) { rhs = -rhs; op = op === '<=' ? '>=' : op === '>=' ? '<=' : '='; }
    rows.push({ name: c.name, coeffs, op, rhs });
  }

  const offset = sense === 'min' ? 0 : 0; // lower=0 دائمًا → لا إزاحة
  return { nStructural: n, rows, cMax, sense, offset };
}

/** Simplex على جدول قياسي: optimal / unbounded / capped (تجاوز سقف التكرارات — لا يُدّعى أمثلية). */
function simplex(
  A: number[][],
  b: number[],
  cost: number[],
  basis: number[],
): { status: 'optimal' | 'unbounded' | 'capped'; value: number; iterations: number } {
  const m = A.length;
  const n = cost.length;
  let iterations = 0;
  const reduced = new Array(n).fill(0);
  const ratio = new Array(m).fill(0);

  const recompute = () => {
    const cb = basis.map((bi) => cost[bi]);
    for (let j = 0; j < n; j++) {
      let z = 0;
      for (let i = 0; i < m; i++) z += cb[i] * A[i][j];
      reduced[j] = cost[j] - z;
    }
    let value = 0;
    for (let i = 0; i < m; i++) value += cb[i] * b[i];
    return value;
  };

  for (;;) {
    if (++iterations > ITER_CAP) return { status: 'capped', value: recompute(), iterations };
    const value = recompute();
    // Bland: أصغر فهرس موجب التكلفة المخفضة
    let enter = -1;
    for (let j = 0; j < n; j++) if (reduced[j] > EPS) { enter = j; break; }
    if (enter < 0) return { status: 'optimal', value, iterations };

    let leave = -1;
    let best = Infinity;
    for (let i = 0; i < m; i++) {
      if (A[i][enter] > EPS) {
        const r = b[i] / A[i][enter];
        if (r < best - EPS || (Math.abs(r - best) <= EPS && (leave < 0 || basis[i] < basis[leave]))) {
          best = r; leave = i;
        }
      }
    }
    if (leave < 0) return { status: 'unbounded', value, iterations };

    const piv = A[leave][enter];
    for (let j = 0; j < n; j++) A[leave][j] /= piv;
    b[leave] /= piv;
    for (let i = 0; i < m; i++) {
      if (i === leave) continue;
      const f = A[i][enter];
      if (Math.abs(f) <= EPS) continue;
      for (let j = 0; j < n; j++) A[i][j] -= f * A[leave][j];
      b[i] -= f * b[leave];
    }
    basis[leave] = enter;
  }
}

/** حل LP قياسي كامل: مرحلة1 (ممكنية) ثم مرحلة2 (الدالة الأصلية). */
function runLP(built: Built, extraRows: Row[]): LPSolved {
  const { nStructural, cMax } = built;
  const rows = [...built.rows, ...extraRows];
  const m = rows.length;

  // أعمدة: بنية + slack/surplus لكل صف + artificials للصفوف >= و =
  type ColKind = 'struct' | 'slack' | 'surplus' | 'artificial';
  const colKind: ColKind[] = [];
  const colRow: number[] = []; // للـ slack/surplus: الصف المالك (للتبسيط)
  for (let j = 0; j < nStructural; j++) { colKind.push('struct'); colRow.push(-1); }

  const artOfRow = new Array<number>(m).fill(-1);
  for (let i = 0; i < m; i++) {
    if (rows[i].op === '<=') { colKind.push('slack'); colRow.push(i); }
    else if (rows[i].op === '>=') { colKind.push('surplus'); colRow.push(i); colKind.push('artificial'); colRow.push(-1); artOfRow[i] = colKind.length - 1; }
    else { colKind.push('artificial'); colRow.push(-1); artOfRow[i] = colKind.length - 1; }
  }
  const nCols = colKind.length;

  const A: number[][] = rows.map(() => new Array(nCols).fill(0));
  const b = rows.map((r) => r.rhs);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < nStructural; j++) A[i][j] = rows[i].coeffs[j];
    if (rows[i].op === '<=') A[i][colRow.findIndex((rr, jj) => rr === i && colKind[jj] === 'slack')] = 1;
    else if (rows[i].op === '>=') {
      let s = -1, af = -1;
      for (let j = 0; j < nCols; j++) if (colRow[j] === i && colKind[j] === 'surplus') s = j;
      af = artOfRow[i];
      A[i][s] = -1; A[i][af] = 1;
    } else A[i][artOfRow[i]] = 1;
  }
  // أساس مبدئي: slack لـ <=، artificial لـ >= و =
  const basis: number[] = new Array(m).fill(-1);
  for (let i = 0; i < m; i++) {
    if (rows[i].op === '<=') {
      for (let j = 0; j < nCols; j++) if (colKind[j] === 'slack' && colRow[j] === i) { basis[i] = j; break; }
    } else basis[i] = artOfRow[i];
    if (basis[i] < 0) fail(`internal: لا أساس للصف ${rows[i].name}`);
  }

  let iterations = 0;

  /* ── المرحلة1: إيجاد ممكنية (maximize −Σ artificials) ── */
  const cost1 = new Array(nCols).fill(0);
  for (let j = 0; j < nCols; j++) if (colKind[j] === 'artificial') cost1[j] = -1;
  const A1 = A.map((r) => [...r]);
  const p1 = simplex(A1, b, cost1, basis); // b بالمرجع: نتائج pivots في مرحلة1 تبقى لتنظيف الأعمدة ومرحلة2
  iterations += p1.iterations;
  if (p1.status === 'unbounded') fail('internal: مرحلة1 غير ممكنة');
  if (p1.status === 'capped') return { status: 'capped', value: NaN, x: [], iterations };
  if (p1.value < -FEAS_EPS) return { status: 'infeasible', value: NaN, x: [], iterations };

  /* ── تنظيف: إخراج الartificials من الأساس ثم حذف أعمدتها ── */
  for (let i = 0; i < m; i++) {
    if (colKind[basis[i]] !== 'artificial') continue;
    let piv = -1;
    for (let j = 0; j < nCols; j++) {
      if (colKind[j] === 'struct' || colKind[j] === 'slack' || colKind[j] === 'surplus') {
        if (Math.abs(A1[i][j]) > EPS) { piv = j; break; }
      }
    }
    if (piv >= 0) {
      const pv = A1[i][piv];
      for (let j = 0; j < nCols; j++) A1[i][j] /= pv;
      b[i] /= pv;
      for (let k = 0; k < m; k++) {
        if (k === i) continue;
        const f = A1[k][piv];
        if (Math.abs(f) <= EPS) continue;
        for (let j = 0; j < nCols; j++) A1[k][j] -= f * A1[i][j];
        b[k] -= f * b[i];
      }
      basis[i] = piv;
    }
  }
  // حذف أعمدة artificials + صفوف صفرية زائدة
  const keepCols: number[] = [];
  for (let j = 0; j < nCols; j++) if (colKind[j] !== 'artificial') keepCols.push(j);
  const keepRows: number[] = [];
  for (let i = 0; i < m; i++) {
    const allZero = keepCols.every((j) => Math.abs(A1[i][j]) <= EPS);
    if (allZero && Math.abs(b[i]) <= FEAS_EPS) continue; // صف تافه
    if (allZero && b[i] > FEAS_EPS) return { status: 'infeasible', value: NaN, x: [], iterations };
    keepRows.push(i);
  }
  const remap = new Map(keepCols.map((old, idx) => [old, idx]));
  const A2 = keepRows.map((i) => keepCols.map((j) => A1[i][j]));
  const b2 = keepRows.map((i) => b[i]);
  const basis2 = keepRows.map((i) => {
    const bi = remap.get(basis[i]);
    if (bi === undefined) fail('internal: أساس مفقود بعد التنظيف');
    return bi;
  });
  // تكلفة المرحلة2: أعمدة البنية تحمل cMax بأفوازها الأصلية (keepCols مرتّبة تصاعديًا)
  const cost2 = keepCols.map((j) => (j < nStructural ? cMax[j] : 0));

  /* ── المرحلة2: الدالة الأصلية ── */
  const p2 = simplex(A2, b2, cost2, basis2);
  iterations += p2.iterations;
  if (p2.status === 'unbounded') return { status: 'unbounded', value: NaN, x: [], iterations };
  if (p2.status === 'capped') return { status: 'capped', value: NaN, x: [], iterations };

  const x = new Array(nStructural).fill(0);
  for (let i = 0; i < A2.length; i++) {
    if (basis2[i] < nStructural) x[basis2[i]] = b2[i];
  }
  return { status: 'optimal', value: p2.value, x, iterations };
}

/** يحوّل مسألة المستخدم إلى بنية قياسية (بما فيها قيود upper وفرع B&B). */
function toBuilt(problem: SolverProblem): Built {
  return buildStandard(problem);
}

function activeConstraintNames(problem: SolverProblem, x: Record<string, number>): string[] {
  const active: string[] = [];
  for (const c of problem.constraints) {
    let lhs = 0;
    for (const [name, co] of Object.entries(c.coeffs)) lhs += co * (x[name] ?? 0);
    const slack = c.op === '<=' ? c.rhs - lhs : c.op === '>=' ? lhs - c.rhs : Math.abs(lhs - c.rhs);
    if (slack <= 1e-6) active.push(c.name);
  }
  for (const v of problem.variables) {
    if (v.upper !== undefined && Math.abs((x[v.name] ?? 0) - v.upper) <= 1e-6) active.push(`bound:${v.name}≤${v.upper}`);
  }
  return active;
}

const round = (v: number) => (Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1e9) / 1e9);

/** الحل الأمامي: LP خالص مباشرة، أو B&B عند وجود متغيرات صحيحة. */
export function solve(problem: SolverProblem): SolverResult {
  const built = toBuilt(problem);
  const senseSign = built.sense === 'min' ? -1 : 1;
  const intIdx = problem.variables.map((v, i) => (v.integer ? i : -1)).filter((i) => i >= 0);

  const lpWith = (extra: Row[]): LPSolved => runLP(built, extra);
  const emptyExtra: Row[] = [];

  if (intIdx.length === 0) {
    const r = lpWith(emptyExtra);
    const base: SolverResult = {
      status: r.status === 'optimal' ? 'optimal' : r.status === 'capped' ? 'feasible' : r.status,
      provenOptimal: r.status === 'optimal',
      objectiveValue: r.status === 'optimal' ? round(senseSign * r.value + built.offset) : null,
      assignments: {},
      activeConstraints: [],
      method: 'two-phase-simplex',
      iterations: r.iterations,
      messageAr:
        r.status === 'optimal'
          ? 'حل أمثل مُثبت بالمكثف ذو المرحلتين.'
          : r.status === 'infeasible'
          ? 'لا يوجد حل يحقق كل القيود معًا.'
          : r.status === 'capped'
          ? 'تجاوز سقف التكرارات — الحل غير مُثبَت، اعتبره تقريبيًا.'
          : 'الدالة غير مقيدة ضمن القيود — راجع حدود المتغيرات.',
    };
    if (r.status === 'optimal') {
      const x: Record<string, number> = {};
      problem.variables.forEach((v, i) => { x[v.name] = round(r.x[i]); });
      base.assignments = x;
      base.activeConstraints = activeConstraintNames(problem, x);
    }
    return base;
  }

  /* ── Branch & Bound فوق الاسترخاء الشبيهي ── */
  interface Sub { extra: Row[]; }
  const queue: Sub[] = [{ extra: [] }];
  let best: { value: number; x: number[] } | null = null;
  let nodes = 0;
  let iterations = 0;
  let exhausted = true;
  let rootStatus: SolverStatus = 'optimal';

  while (queue.length) {
    if (nodes >= NODE_CAP) { exhausted = false; break; }
    const sub = queue.shift()!;
    nodes++;
    const r = lpWith(sub.extra);
    iterations += r.iterations;
    if (nodes === 1) {
      rootStatus = r.status === 'optimal' ? 'optimal' : r.status === 'capped' ? 'feasible' : r.status;
      if (r.status === 'unbounded') {
        return {
          status: 'unbounded', provenOptimal: false, objectiveValue: null, assignments: {},
          activeConstraints: [], method: 'branch-and-bound', iterations, nodes,
          messageAr: 'الاسترخاء الشبيهي غير مقيد — لا يوجد حل محدود.',
        };
      }
    }
    if (r.status !== 'optimal') continue; // infeasible فرع أو capped — لا يُحتسب مرشحًا
    const relValue = senseSign * r.value; // بالمقصد الأصلي للمقارنة
    if (best && relValue <= best.value + (built.sense === 'min' ? EPS : -EPS)) continue; // تقليم

    const frac = intIdx
      .map((i) => ({ i, v: r.x[i], d: Math.abs(r.x[i] - Math.round(r.x[i])) }))
      .filter((f) => f.d > 1e-6)
      .sort((a, b) => b.d - a.d);

    if (frac.length === 0) {
      best = { value: relValue, x: [...r.x] };
      continue;
    }
    const { i: bi, v: bv } = frac[0];
    const name = problem.variables[bi].name;
    const floorV = Math.floor(bv - 1e-9);
    const ceilV = Math.ceil(bv + 1e-9);
    // صفوف الفروع بنفس شكل صفوف الجدول: مصفوفة معاملات بفواز المتغيرات لا Record
    const mkBranch = (label: string, op: '<=' | '>=', rhs: number): Row => {
      const coeffs = new Array(problem.variables.length).fill(0);
      coeffs[bi] = 1;
      return { name: label, coeffs, op, rhs };
    };
    queue.push({ extra: [...sub.extra, mkBranch(`branch:${name}≤${floorV}`, '<=', floorV)] });
    queue.push({ extra: [...sub.extra, mkBranch(`branch:${name}≥${ceilV}`, '>=', ceilV)] });
  }

  if (!best) {
    return {
      status: 'infeasible', provenOptimal: false, objectiveValue: null, assignments: {},
      activeConstraints: [], method: 'branch-and-bound', iterations, nodes,
      messageAr: rootStatus === 'infeasible'
        ? 'لا يوجد حل يحقق كل القيود — حتى الاسترخاء الشبيهي غير ممكن.'
        : 'لم يُعثر على حل صحيح ضمن سقف البحث (500 عقدة).',
    };
  }
  const x: Record<string, number> = {};
  problem.variables.forEach((v, i) => { x[v.name] = round(best!.x[i]); });
  return {
    status: exhausted ? 'optimal' : 'feasible',
    provenOptimal: exhausted,
    objectiveValue: round(best.value),
    assignments: x,
    activeConstraints: activeConstraintNames(problem, x),
    method: 'branch-and-bound',
    iterations,
    nodes,
    messageAr: exhausted
      ? 'حل أمثل مُثبت: شجرة الفروع اكتملت دون تحسين أبعد.'
      : 'حل قابل للتطبيق لكن سقف البحث (500 عقدة) منع إثبات الأمثلية — اعتبره تقريبيًا.',
  };
}
