import type { CostingState } from '../types/perfume';
import type { AlcoholDilutionSettings, MacerationVessel, ProjectMacerationPlan } from '../types/fragranceProject';

export const STANDALONE_COSTING_STORAGE_KEY = 'sham_perfume_costing_draft_v1';
export const STANDALONE_ALCOHOL_DILUTION_STORAGE_KEY = 'sham_perfume_alcohol_dilution_v1';

export const DEFAULT_ALCOHOL_DILUTION_SETTINGS: AlcoholDilutionSettings = {
  sourceStrengthPercent: 96,
  targetStrengthPercent: 80,
  finalVolumeMl: 1000,
};

export interface LabPreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isValidMacerationPlan(value: unknown): value is ProjectMacerationPlan {
  if (!value || typeof value !== 'object') return false;
  const plan = value as ProjectMacerationPlan;
  const start = typeof plan.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(plan.startDate)
    ? new Date(`${plan.startDate}T00:00:00.000Z`)
    : null;
  return Boolean(start && Number.isFinite(start.getTime()) && start.toISOString().slice(0, 10) === plan.startDate)
    && Number.isInteger(plan.durationDays) && plan.durationDays >= 1 && plan.durationDays <= 365
    && (['amber_glass', 'dark_cupboard', 'aluminum_flacon'] as MacerationVessel[]).includes(plan.vessel);
}

export function isValidAlcoholDilutionSettings(value: unknown): value is AlcoholDilutionSettings {
  if (!value || typeof value !== 'object') return false;
  const settings = value as AlcoholDilutionSettings;
  return Number.isFinite(settings.sourceStrengthPercent) && settings.sourceStrengthPercent >= 70 && settings.sourceStrengthPercent <= 100
    && Number.isFinite(settings.targetStrengthPercent) && settings.targetStrengthPercent >= 50
    && settings.targetStrengthPercent < settings.sourceStrengthPercent
    && Number.isFinite(settings.finalVolumeMl) && settings.finalVolumeMl >= 10 && settings.finalVolumeMl <= 50_000;
}

export function isValidCostingState(value: unknown): value is CostingState {
  if (!value || typeof value !== 'object') return false;
  const costing = value as CostingState;
  return ['oilCostPerKg', 'alcoholCostPerLiter', 'bottleUnitCost', 'packagingUnitCost', 'laborAndOverheadPerUnit']
    .every((key) => Number.isFinite(costing[key as keyof CostingState]) && (costing[key as keyof CostingState] as number) >= 0)
    && Number.isInteger(costing.batchSize) && costing.batchSize >= 1 && costing.batchSize <= 1_000_000
    && Number.isFinite(costing.targetMarginPercent) && costing.targetMarginPercent >= 0 && costing.targetMarginPercent <= 1000
    && typeof costing.currency === 'string' && /^[A-Z]{3}$/.test(costing.currency);
}

export function loadStandaloneCosting(storage: Pick<LabPreferenceStorage, 'getItem'>): CostingState | null {
  try {
    const raw = storage.getItem(STANDALONE_COSTING_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidCostingState(parsed) ? { ...parsed } : null;
  } catch {
    return null;
  }
}

export function persistStandaloneCosting(storage: LabPreferenceStorage, costing: CostingState): boolean {
  try {
    if (!isValidCostingState(costing)) return false;
    storage.setItem(STANDALONE_COSTING_STORAGE_KEY, JSON.stringify(costing));
    return true;
  } catch {
    return false;
  }
}

export function loadStandaloneAlcoholDilution(storage: Pick<LabPreferenceStorage, 'getItem'>): AlcoholDilutionSettings | null {
  try {
    const raw = storage.getItem(STANDALONE_ALCOHOL_DILUTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidAlcoholDilutionSettings(parsed) ? { ...parsed } : null;
  } catch {
    return null;
  }
}

export function persistStandaloneAlcoholDilution(storage: LabPreferenceStorage, settings: AlcoholDilutionSettings): boolean {
  try {
    if (!isValidAlcoholDilutionSettings(settings)) return false;
    storage.setItem(STANDALONE_ALCOHOL_DILUTION_STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
