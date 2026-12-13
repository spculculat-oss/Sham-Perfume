import test from 'node:test';
import assert from 'node:assert/strict';
import type { CostingState } from '../src/types/perfume';
import {
  DEFAULT_ALCOHOL_DILUTION_SETTINGS,
  STANDALONE_ALCOHOL_DILUTION_STORAGE_KEY,
  STANDALONE_COSTING_STORAGE_KEY,
  isValidAlcoholDilutionSettings,
  isValidCostingState,
  isValidMacerationPlan,
  loadStandaloneAlcoholDilution,
  loadStandaloneCosting,
  persistStandaloneAlcoholDilution,
  persistStandaloneCosting,
} from '../src/utils/labSettings';

function fakeStorage(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    data,
  };
}

const costing: CostingState = {
  oilCostPerKg: 1200,
  alcoholCostPerLiter: 45,
  bottleUnitCost: 12,
  packagingUnitCost: 8,
  laborAndOverheadPerUnit: 3,
  batchSize: 24,
  targetMarginPercent: 65,
  currency: 'EGP',
};

test('standalone alcohol-dilution and costing inputs survive page navigation through local preferences', () => {
  const storage = fakeStorage();
  const dilution = { sourceStrengthPercent: 99.9, targetStrengthPercent: 85, finalVolumeMl: 2500 };
  assert.equal(persistStandaloneCosting(storage, costing), true);
  assert.equal(persistStandaloneAlcoholDilution(storage, dilution), true);
  assert.deepEqual(loadStandaloneCosting(storage), costing);
  assert.deepEqual(loadStandaloneAlcoholDilution(storage), dilution);
  assert.equal(storage.data.has(STANDALONE_COSTING_STORAGE_KEY), true);
  assert.equal(storage.data.has(STANDALONE_ALCOHOL_DILUTION_STORAGE_KEY), true);
});

test('invalid or unavailable stored preferences fall back safely without throwing', () => {
  const storage = fakeStorage({
    [STANDALONE_COSTING_STORAGE_KEY]: JSON.stringify({ ...costing, batchSize: 0 }),
    [STANDALONE_ALCOHOL_DILUTION_STORAGE_KEY]: '{broken',
  });
  assert.equal(loadStandaloneCosting(storage), null);
  assert.equal(loadStandaloneAlcoholDilution(storage), null);
  assert.equal(isValidCostingState({ ...costing, targetMarginPercent: Number.NaN }), false);
  assert.equal(isValidAlcoholDilutionSettings({ sourceStrengthPercent: 70, targetStrengthPercent: 80, finalVolumeMl: 10 }), false);
  const unavailable = {
    getItem: () => { throw new Error('storage blocked'); },
    setItem: () => { throw new Error('storage blocked'); },
  };
  assert.equal(loadStandaloneCosting(unavailable), null);
  assert.equal(loadStandaloneAlcoholDilution(unavailable), null);
  assert.equal(persistStandaloneCosting(unavailable, costing), false);
  assert.equal(persistStandaloneAlcoholDilution(unavailable, DEFAULT_ALCOHOL_DILUTION_SETTINGS), false);
});

test('maceration plans validate calendar dates, duration, and supported storage choices', () => {
  assert.equal(isValidMacerationPlan({ startDate: '2026-10-19', durationDays: 30, vessel: 'amber_glass' }), true);
  assert.equal(isValidMacerationPlan({ startDate: '2026-02-31', durationDays: 30, vessel: 'amber_glass' }), false);
  assert.equal(isValidMacerationPlan({ startDate: '2026-10-19', durationDays: 0, vessel: 'amber_glass' }), false);
  assert.equal(isValidMacerationPlan({ startDate: '2026-10-19', durationDays: 30, vessel: 'plastic' }), false);
});
