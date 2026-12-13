/**
 * SHAM INTELLIGENCE — تعريف مسألة التحسين ونتيجتها، كما ينص البريف:
 * Decision Variables · Objective Function · Constraints · Input Data · Optimization Results.
 *
 * القاعدة العلمية الصريحة: لا خوارزمية هنا تغيّر خصائص شمية أو تدّعي تكافؤ مواد —
 * هذا محرك رياضي للتكلفة والكميات فقط.
 */

/** متغير قرار — الافتراضي lower=0 (المدى غير السالب موثّق هنا لا في الصمت). */
export interface SolverVariable {
  name: string;
  /** القيمة الدنيا — في هذا الإصدار: 0 فقط (يُرفض غير ذلك برسالة صريحة). */
  lower?: number;
  /** قيمة قصوى — تُترجم إلى قيد صريح ظاهر في النتيجة. */
  upper?: number;
  /** متغير صحيح (MILP) — يُحل بـ Branch & Bound فوق الاسترخاء الشبيهي. */
  integer?: boolean;
}

export type SolverOp = '<=' | '>=' | '=';

/** قيد واحد باسم ظاهر — يُعرض أثره في النتيجة. */
export interface SolverConstraint {
  name: string;
  coeffs: Record<string, number>;
  op: SolverOp;
  rhs: number;
}

export interface SolverProblem {
  title: string;
  objective: { sense: 'min' | 'max'; coeffs: Record<string, number> };
  variables: SolverVariable[];
  constraints: SolverConstraint[];
  /** مدخلات وافتراضات مكتوبة — تُحفظ مع النتيجة لقابلية إعادة الإنتاج. */
  notes?: string[];
}

/**
 * حالة الحل — «amthal mohatta»: لا يُختزل الغامض أبدًا:
 * optimal = أمثل مُثبت · feasible = حل قابل للتطبيق لكن البحث لم يُثبت الأمثلية
 * infeasible = لا حل ضمن القيود · unbounded = الدالة غير مقيدة.
 */
export type SolverStatus = 'optimal' | 'feasible' | 'infeasible' | 'unbounded';

export interface SolverResult {
  status: SolverStatus;
  /** هل الأمثلية مُثبتة رياضيًا (شجرة B&B مكتملة أو LP خالص) أم الحل تقريبي؟ */
  provenOptimal: boolean;
  objectiveValue: number | null;
  assignments: Record<string, number>;
  /** القيود المؤثرة (slack ≈ 0) — «ما الذي أثّر في الحل». */
  activeConstraints: string[];
  method: 'two-phase-simplex' | 'branch-and-bound';
  iterations: number;
  /** عدد عقد B&B (إن وُجد). */
  nodes?: number;
  /** تفسير مختصر بالعربية لحالة/حصر النتيجة. */
  messageAr: string;
}

export const SOLVER_ENGINE_VERSION = 'sham-lp-1.0.0';
