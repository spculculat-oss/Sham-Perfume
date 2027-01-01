import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CURATED_FORMULA_PRESETS } from '../src/data/presets';
import type { CalculationResult, FormulationState } from '../src/types/perfume';

// Roadmap P0.4: calculators must not present untouched defaults as the user's own results.
// The pyramid opens with the first curated preset loaded, so its strip button must show that
// selection truthfully; the costing calculator opens with built-in trial prices, so its money
// results must carry a plain trial notice until a price is actually edited.

const formulation: FormulationState = {
  bottleVolumeMl: 50,
  batchCount: 1,
  concentrationPercent: 20,
  concentrationType: 'edp',
  alcoholPercentage: 96,
  waterPercent: 0,
  fixativePercent: 1,
  oilDensity: 0.92,
  alcoholDensity: 0.8,
  unitMode: 'grams',
};

const zeroResult: CalculationResult = {
  oilVolumeMl: 0, oilWeightGrams: 0, oilPercent: 0,
  alcoholVolumeMl: 0, alcoholWeightGrams: 0, alcoholPercent: 0,
  waterVolumeMl: 0, waterWeightGrams: 0, waterPercent: 0,
  fixativeVolumeMl: 0, fixativeWeightGrams: 0, fixativePercent: 0,
  totalVolumeMl: 0, totalWeightGrams: 0,
  batchTotalVolumeMl: 0, batchTotalOilGrams: 0, batchTotalAlcoholGrams: 0,
  batchTotalWaterGrams: 0, batchTotalFixativeGrams: 0, batchTotalWeightGrams: 0,
};

test('pyramidNotesMatchPreset matches only an untouched preset copy', async () => {
  const { pyramidNotesMatchPreset } = await import('../src/components/PyramidCalculator');
  const preset = CURATED_FORMULA_PRESETS[0];
  assert.equal(pyramidNotesMatchPreset(preset.pyramidNotes, preset.pyramidNotes), true);
  assert.equal(pyramidNotesMatchPreset([...preset.pyramidNotes], preset.pyramidNotes), true);
  const edited = preset.pyramidNotes.map((n, i) => (i === 0 ? { ...n, percentageOfOil: n.percentageOfOil + 1 } : n));
  assert.equal(pyramidNotesMatchPreset(edited, preset.pyramidNotes), false, 'one edited share breaks the match');
  assert.equal(pyramidNotesMatchPreset([], preset.pyramidNotes), false);
  assert.equal(pyramidNotesMatchPreset(preset.pyramidNotes, CURATED_FORMULA_PRESETS[1].pyramidNotes), false);
});

test('the loaded preset is the only pressed preset button; an edited pyramid presses none', async () => {
  const { PyramidCalculator } = await import('../src/components/PyramidCalculator');
  const render = (notes: typeof CURATED_FORMULA_PRESETS[number]['pyramidNotes']) =>
    renderToStaticMarkup(
      React.createElement(PyramidCalculator, {
        currentLang: 'ar',
        formulation,
        pyramidNotes: notes,
        setPyramidNotes: () => {},
        result: zeroResult,
      }),
    );
  const loaded = render(CURATED_FORMULA_PRESETS[0].pyramidNotes);
  assert.equal(loaded.match(/aria-pressed="true"/g)?.length, 1, 'exactly the loaded preset reads as selected');
  const editedNotes = CURATED_FORMULA_PRESETS[0].pyramidNotes.map((n, i) => (i === 0 ? { ...n, percentageOfOil: n.percentageOfOil + 5 } : n));
  const edited = render(editedNotes);
  assert.equal(edited.match(/aria-pressed="true"/g)?.length ?? 0, 0, 'after an edit no preset claims to be loaded');
});

test('costing shows the trial-prices notice on untouched defaults and drops it after real prices', async () => {
  const { CostCalculator } = await import('../src/components/CostCalculator');
  const base = { currentLang: 'ar' as const, formulation, calculationResult: zeroResult };
  const withDefaults = renderToStaticMarkup(React.createElement(CostCalculator, base));
  assert.match(withDefaults, /افتراضية تجريبية/, 'standalone defaults are labelled as trial prices');
  const withRealPrices = renderToStaticMarkup(
    React.createElement(CostCalculator, {
      ...base,
      initialCosting: {
        oilCostPerKg: 900, alcoholCostPerLiter: 40, bottleUnitCost: 20, packagingUnitCost: 15,
        laborAndOverheadPerUnit: 8, batchSize: 100, targetMarginPercent: 70, currency: 'SAR',
      },
    }),
  );
  assert.doesNotMatch(withRealPrices, /افتراضية تجريبية/, 'real prices carry no trial notice');
});
