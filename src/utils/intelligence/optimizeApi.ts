/**
 * SHAM INTELLIGENCE — عميل محرك التححسين في المتصفح.
 *
 * يرسل المسألة إلى POST /api/intelligence/optimize ويعيد نتيجة solve() كما هي.
 * في بناء الصفحات الثابتة (GitHub Pages بلا خادم) يُرفض الطلب بوضوح — لا نتائج وهمية.
 * لا مفاتيح ولا أسرار هنا: كل الحساب على الخادم (قاعدة البريف).
 */
import { apiUrl, isStaticHosting } from '../api';

export type OptimizeProblemKind = 'supplier' | 'batch';

/** مرآة حقل الاستجابة في server/intelligence/router.ts — عدّل معًا عند التغيير. */
export interface OptimizeResult {
  ok: true;
  engine: string;
  problem: OptimizeProblemKind;
  title: string;
  notes: string[];
  status: 'optimal' | 'feasible' | 'infeasible' | 'unbounded';
  provenOptimal: boolean;
  objectiveValue: number | null;
  assignments: Record<string, number>;
  activeConstraints: string[];
  method: 'two-phase-simplex' | 'branch-and-bound';
  iterations: number;
  nodes?: number;
  messageAr: string;
}

export class OptimizeApiError extends Error {
  constructor(public status: number, public code: string, message?: string) {
    super(message || code);
    this.name = 'OptimizeApiError';
  }
}

/** يشغّل التحسين على الخادم. يرمي OptimizeApiError عند الفشل/السقف/الاستضافة الثابتة. */
export async function runOptimize(
  problem: OptimizeProblemKind,
  input: unknown,
  timeoutMs = 20_000,
): Promise<OptimizeResult> {
  if (isStaticHosting) throw new OptimizeApiError(503, 'OPTIMIZE_NOT_CONFIGURED');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl('/api/intelligence/optimize'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ problem, input }),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as
      | (Partial<OptimizeResult> & { code?: string; error?: string })
      | null;
    if (!res.ok || !data?.ok) {
      throw new OptimizeApiError(res.status, data?.code || 'HTTP_ERROR', data?.error);
    }
    return data as OptimizeResult;
  } catch (e) {
    if (e instanceof OptimizeApiError) throw e;
    throw new OptimizeApiError(0, controller.signal.aborted ? 'TIMEOUT' : 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}
