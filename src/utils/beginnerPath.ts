import type { CalculationResult, ConcentrationType, FormulationState } from '../types/perfume';
import { calculatePerfumeFormulation } from './calculations';

/**
 * «ابدأ من هنا» — the three-step beginner path of the home page. It owns NO arithmetic: the amounts come from
 * `calculatePerfumeFormulation`, the same function the full calculator uses, so both screens always agree.
 * Here we only check the two numbers a beginner types and decide which notices to show.
 */
export interface BeginnerProduct {
  id: ConcentrationType;
  name: { ar: string; en: string };
  /** Usual share of perfume oil, %. Same ranges as CONCENTRATION_PRESETS (checked in tests/homeStart.test.ts). */
  min: number;
  max: number;
  start: number;
}

export const BEGINNER_PRODUCTS: BeginnerProduct[] = [
  { id: 'edp', name: { ar: 'أو دو بارفان (عطر يومي قوي)', en: 'Eau de Parfum (strong daily)' }, min: 15, max: 24, start: 20 },
  { id: 'edt', name: { ar: 'أو دو تواليت (عطر خفيف)', en: 'Eau de Toilette (light)' }, min: 8, max: 14, start: 12 },
  { id: 'extrait', name: { ar: 'إكستريه (تركيز عالٍ)', en: 'Extrait (high strength)' }, min: 25, max: 40, start: 30 },
  { id: 'mist', name: { ar: 'بخاخ جسم وشعر', en: 'Body & hair mist' }, min: 1, max: 3, start: 2 },
];

/** The range the full calculator's own sliders accept. */
export const BEGINNER_LIMITS = { volume: [5, 500], percent: [1, 50] } as const;
/** Above this the full calculator shows its high-concentration warning. */
export const HIGH_CONCENTRATION_PERCENT = 30;

export type BeginnerError = 'volume_missing' | 'volume_range' | 'percent_missing' | 'percent_range' | 'not_calculable';
export type BeginnerNotice = 'above_usual' | 'below_usual' | 'high_concentration' | 'density_estimate';

export interface BeginnerResult {
  errors: BeginnerError[];
  notices: BeginnerNotice[];
  formulation: FormulationState | null;
  amounts: CalculationResult | null;
}

export function beginnerFormula(base: FormulationState, product: BeginnerProduct, volumeMl: number, percent: number): BeginnerResult {
  const errors: BeginnerError[] = [];
  const outside = (n: number, [lo, hi]: readonly [number, number]) => n < lo || n > hi;
  if (!Number.isFinite(volumeMl)) errors.push('volume_missing');
  else if (outside(volumeMl, BEGINNER_LIMITS.volume)) errors.push('volume_range');
  if (!Number.isFinite(percent)) errors.push('percent_missing');
  else if (outside(percent, BEGINNER_LIMITS.percent)) errors.push('percent_range');
  if (errors.length) return { errors, notices: [], formulation: null, amounts: null };

  const formulation: FormulationState = {
    ...base, bottleVolumeMl: volumeMl, concentrationPercent: percent, concentrationType: product.id, batchCount: 1,
  };
  const amounts = calculatePerfumeFormulation(formulation);
  if (amounts.calculationStatus !== 'valid') return { errors: ['not_calculable'], notices: [], formulation: null, amounts: null };

  const notices: BeginnerNotice[] = [];
  if (percent > product.max) notices.push('above_usual');
  if (percent < product.min) notices.push('below_usual');
  if (percent > HIGH_CONCENTRATION_PERCENT) notices.push('high_concentration');
  notices.push('density_estimate');
  return { errors, notices, formulation, amounts };
}
