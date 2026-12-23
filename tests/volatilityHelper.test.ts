import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateEvaporationKinetics,
  generateCustomSprayScenario,
  getNoteActivityAtMinute,
} from '../src/utils/volatilityHelper';
import type { PyramidNote } from '../src/types/perfume';

test('note activity statuses are localized and explicitly model-based', () => {
  const opening = getNoteActivityAtMinute(2, 0);
  const drydown = getNoteActivityAtMinute(2, 720);

  assert.equal(opening.relativeActivityIndexPct, 100);
  assert.equal(opening.statusTextEn, 'Higher model index');
  assert.match(opening.statusTextAr, /مؤشر النموذج/);
  assert.equal(drydown.statusTextEn, 'Very low model index');
  assert.match(drydown.statusTextAr, /مؤشر النموذج/);
  assert.equal(opening.complementaryIndexPct + opening.relativeActivityIndexPct, 100);
});

test('pyramid scenario exposes only labelled relative display indices', () => {
  const notes: PyramidNote[] = [
    { id: 'top', nameAr: 'قمة', nameEn: 'Top', category: 'top', percentageOfOil: 30 },
    { id: 'heart', nameAr: 'قلب', nameEn: 'Heart', category: 'heart', percentageOfOil: 50 },
    { id: 'base', nameAr: 'قاعدة', nameEn: 'Base', category: 'base', percentageOfOil: 20 },
  ];
  const scenario = generateCustomSprayScenario(notes, Number.NaN, Number.POSITIVE_INFINITY);

  assert.match(scenario.summaryStoryEn || '', /50 ml formula at 20%/);
  assert.match(scenario.summaryStoryEn || '', /generic, uncalibrated assumptions—not measurements or predictions/);
  assert.equal(scenario.stages.length, 4);

  for (const stage of scenario.stages) {
    assert.ok(stage.projectionDisplayIndexPct >= 0 && stage.projectionDisplayIndexPct <= 100);
    assert.ok(Number.isFinite(stage.surfaceDisplayIndexPct));
    assert.ok((stage.surfaceDisplayIndexPct ?? -1) >= 0 && (stage.surfaceDisplayIndexPct ?? 101) <= 100);
    assert.match(stage.projectionDisplayLabelEn || '', /Illustrative relative index/);
    assert.match(stage.timeLabelEn || '', /Illustration point/);
    assert.equal('sillagePercent' in stage, false);
    assert.equal('skinAdhesionPercent' in stage, false);
  }
});

test('kinetics output uses bounded relative indices, not physical units', () => {
  const result = calculateEvaporationKinetics(90, 20, 36.5, 30, 50, 20);
  const indices = [
    result.carrierPhaseIndexPct,
    result.relativeOilPresenceIndexPct,
    result.relativeEvaporationActivityIndexPct,
    result.relativeProjectionIndexPct,
    result.surfaceRetentionIndexPct,
    result.topActivePct,
    result.heartActivePct,
    result.baseActivePct,
    result.relativeTierMix.topPct,
    result.relativeTierMix.heartPct,
    result.relativeTierMix.basePct,
  ];

  assert.ok(indices.every((value) => Number.isFinite(value) && value >= 0 && value <= 100));
  assert.equal(result.relativeTierMix.topPct + result.relativeTierMix.heartPct + result.relativeTierMix.basePct, 100);
  assert.ok(['top', 'heart', 'base'].includes(result.dominantTier));
  assert.equal('vaporComposition' in result, false);
  assert.equal('alcoholRemainingPct' in result, false);
  assert.equal('oilRemainingOnSkinPct' in result, false);
  assert.equal('evaporationRateMgPerHour' in result, false);
  assert.equal('sillageRadiusMeters' in result, false);
  assert.equal('skinAdsorptionPercent' in result, false);
});

test('relative-index contract remains bounded for timeline and input edge cases', () => {
  const cases: Array<[number, number, number, number, number, number]> = [
    [0, 20, 36.5, 30, 50, 20],
    [15, 5, 33, 80, 10, 10],
    [180, 50, 39, 0, 100, 0],
    [720, 100, 33, 100, 0, 0],
    [Number.NaN, Number.NaN, Number.POSITIVE_INFINITY, Number.NaN, Number.POSITIVE_INFINITY, -1],
    [45, -50, -20, 0, 0, 0],
    [60, 150, 150, Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE],
  ];

  for (const [minutes, concentration, temperature, top, heart, base] of cases) {
    const result = calculateEvaporationKinetics(minutes, concentration, temperature, top, heart, base);
    const values = [
      result.carrierPhaseIndexPct,
      result.relativeOilPresenceIndexPct,
      result.relativeEvaporationActivityIndexPct,
      result.relativeProjectionIndexPct,
      result.surfaceRetentionIndexPct,
      result.topActivePct,
      result.heartActivePct,
      result.baseActivePct,
      result.relativeTierMix.topPct,
      result.relativeTierMix.heartPct,
      result.relativeTierMix.basePct,
    ];

    assert.ok(values.every((value) => Number.isFinite(value) && value >= 0 && value <= 100));
    assert.equal(
      result.relativeTierMix.topPct + result.relativeTierMix.heartPct + result.relativeTierMix.basePct,
      100,
    );
  }

  const invalidActivityInputs = getNoteActivityAtMinute(Number.NaN, Number.NaN);
  assert.equal(invalidActivityInputs.relativeActivityIndexPct, 100);
  assert.equal(invalidActivityInputs.complementaryIndexPct, 0);
});
