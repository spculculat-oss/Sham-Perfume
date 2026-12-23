import type { SupportedLanguage } from '../types/i18n';
import { noteMetric } from '../لغات/noteL10n';
import { PyramidNote } from '../types/perfume';

export interface EnrichedPyramidNote extends PyramidNote {
  tierDisplayRank: number;
  tierTimeHint: string;
  relativeProjectionHint: string;
  scentFamily?: string;
  labQualityDataStatus?: string;
}

export function enrichPyramidNote(note: PyramidNote, lang: SupportedLanguage = 'ar'): EnrichedPyramidNote {
  let tierDisplayRank = 5;
  let tierTimeHint = noteMetric('evap_default', lang);
  let relativeProjectionHint = noteMetric('radius_default', lang);
  let scentFamily = noteMetric('family_default', lang);
  const labQualityDataStatus = noteMetric('grade_a', lang);

  if (note.category === 'top') {
    tierDisplayRank = 2;
    tierTimeHint = noteMetric('evap_top', lang);
    relativeProjectionHint = noteMetric('radius_top', lang);
    scentFamily = noteMetric('family_top', lang);
  } else if (note.category === 'heart') {
    tierDisplayRank = 5;
    tierTimeHint = noteMetric('evap_heart', lang);
    relativeProjectionHint = noteMetric('radius_heart', lang);
    scentFamily = noteMetric('family_heart', lang);
  } else if (note.category === 'base') {
    tierDisplayRank = 9;
    tierTimeHint = noteMetric('evap_base', lang);
    relativeProjectionHint = noteMetric('radius_base', lang);
    scentFamily = noteMetric('family_base', lang);
  }

  return {
    ...note,
    tierDisplayRank,
    tierTimeHint,
    relativeProjectionHint,
    scentFamily,
    labQualityDataStatus,
  };
}

export function sortNotesByTierOrder<T extends { category: string }>(notes: T[]): T[] {
  const order: Record<string, number> = { top: 1, heart: 2, base: 3 };
  return [...notes].sort((a, b) => (order[a.category] || 2) - (order[b.category] || 2));
}

export interface EvolutionScenarioStage {
  id?: string;
  timeMinutes: number;
  timeLabelAr: string;
  timeLabelEn?: string;
  stageNameAr?: string;
  stageNameEn?: string;
  stageSubtitleAr?: string;
  stageSubtitleEn?: string;
  displayedTier?: 'top' | 'heart' | 'heart_base' | 'base';
  /** Generic surface display index, not a skin-retention or adhesion measurement. */
  surfaceDisplayIndexPct?: number;
  displayStateAr?: string;
  displayStateEn?: string;
  projectionDisplayLabel: string;
  projectionDisplayLabelEn?: string;
  /** Generic projection display index on a 0–100 scale, not a distance or measurement. */
  projectionDisplayIndexPct: number;
  whatHappensTextAr: string;
  whatHappensTextEn?: string;
  olfactoryPerceptionTextAr: string;
  olfactoryPerceptionTextEn?: string;
  adviceForWearerAr: string;
  adviceForWearerEn?: string;
}

export interface EvolutionScenario {
  summaryStory: string;
  summaryStoryEn?: string;
  topTierExampleName?: string;
  topTierExampleNameEn?: string;
  baseTierExampleName?: string;
  baseTierExampleNameEn?: string;
  stages: EvolutionScenarioStage[];
}

export function generateCustomSprayScenario(
  notes: PyramidNote[],
  bottleVolumeMl = 50,
  concentrationPercent = 20
): EvolutionScenario {
  const safeBottleVolumeMl = Number.isFinite(bottleVolumeMl) ? Math.max(0, bottleVolumeMl) : 50;
  const safeConcentrationPercent = Number.isFinite(concentrationPercent)
    ? Math.max(0, Math.min(100, concentrationPercent))
    : 20;
  const topNotes = notes.filter((n) => n.category === 'top');
  const baseNotes = notes.filter((n) => n.category === 'base');
  const topTierExample = topNotes[0];
  const baseTierExample = baseNotes[baseNotes.length - 1] || baseNotes[0];

  const stages: EvolutionScenarioStage[] = [
    {
      id: 'opening',
      displayedTier: 'top',
      stageNameAr: 'عرض افتتاحي توضيحي',
      stageNameEn: 'Illustrative opening view',
      stageSubtitleAr: 'ترتيب بصري للطبقة المصنفة كقمة',
      stageSubtitleEn: 'Visual ordering of the entered top tier',
      surfaceDisplayIndexPct: 15,
      displayStateAr: 'نقطة العرض التوضيحية الأولى',
      displayStateEn: 'First illustrative display point',
      timeMinutes: 0,
      timeLabelAr: 'نقطة عرض توضيحية · 0 دقيقة',
      timeLabelEn: 'Illustration point · 0 min',
      projectionDisplayLabel: 'مؤشر عرض نسبي أعلى (10/10)',
      projectionDisplayLabelEn: 'Illustrative relative index: high (10/10)',
      projectionDisplayIndexPct: 100,
      whatHappensTextAr: 'هذه أول نقطة عرض للطبقة المصنفة كقمة؛ لا تقيس تبخر المكونات أو انتشارها.',
      whatHappensTextEn: 'This is the animation’s first view of the entered top tier; it does not measure ingredient evaporation or diffusion.',
      olfactoryPerceptionTextAr: 'الانطباع الشمي الفعلي يتطلب اختبار التركيبة؛ لا يستنتجه النموذج.',
      olfactoryPerceptionTextEn: 'The blend’s actual smell requires testing; the model does not infer it.',
      adviceForWearerAr: 'اختبر التركيبة على ورق اختبار أو الجلد وفق تعليمات السلامة؛ هذا العرض ليس قياساً.',
      adviceForWearerEn: 'Test the formula on a blotter or skin according to safety directions; this display is not a measurement.',
    },
    {
      id: 'heart_bloom',
      displayedTier: 'heart',
      stageNameAr: 'عرض توضيحي لطبقة القلب',
      stageNameEn: 'Illustrative heart-tier view',
      stageSubtitleAr: 'موضع زمني افتراضي لعرض الطبقة المصنفة كقلب',
      stageSubtitleEn: 'Generic timeline position for the entered heart tier',
      surfaceDisplayIndexPct: 55,
      displayStateAr: 'مؤشر عرض نسبي متوسط',
      displayStateEn: 'Moderate illustrative display index',
      timeMinutes: 30,
      timeLabelAr: 'نقطة عرض توضيحية · 30 دقيقة',
      timeLabelEn: 'Illustration point · 30 min',
      projectionDisplayLabel: 'مؤشر عرض نسبي مرتفع (8.5/10)',
      projectionDisplayLabelEn: 'Illustrative relative index: moderately high (8.5/10)',
      projectionDisplayIndexPct: 85,
      whatHappensTextAr: 'تنتقل الرسوم هنا إلى طبقة القلب وفق الجدول الافتراضي، لا وفق رصد للتطاير.',
      whatHappensTextEn: 'The animation moves to the heart tier at this illustrative time point; it is not based on evaporation observations.',
      olfactoryPerceptionTextAr: 'الطابع الشمي الفعلي لا يمكن استنتاجه من تصنيف الطبقات وحده.',
      olfactoryPerceptionTextEn: 'The formula’s actual olfactory character cannot be inferred from tier labels alone.',
      adviceForWearerAr: 'قارن الرائحة فعلياً على ورق اختبار أو الجلد؛ توقيت هذه المرحلة افتراضي.',
      adviceForWearerEn: 'Evaluate the scent on a blotter or skin; this stage time is illustrative.',
    },
    {
      id: 'base_fusion',
      displayedTier: 'heart_base',
      stageNameAr: 'عرض توضيحي للقلب والقاعدة',
      stageNameEn: 'Illustrative heart-to-base view',
      stageSubtitleAr: 'يعرض الطبقتين المصنفتين كقلب وقاعدة معاً',
      stageSubtitleEn: 'Both entered heart and base tiers are shown together',
      surfaceDisplayIndexPct: 85,
      displayStateAr: 'مؤشر عرض نسبي متوسط',
      displayStateEn: 'Moderate illustrative display index',
      timeMinutes: 180,
      timeLabelAr: 'نقطة عرض توضيحية · 3 ساعات',
      timeLabelEn: 'Illustration point · 3 hours',
      projectionDisplayLabel: 'مؤشر عرض نسبي متوسط (7/10)',
      projectionDisplayLabelEn: 'Illustrative relative index: moderate (7/10)',
      projectionDisplayIndexPct: 70,
      whatHappensTextAr: 'تُعرض طبقتا القلب والقاعدة معاً عند هذه النقطة؛ لا يتوفر قياس للتفاعل بين المواد.',
      whatHappensTextEn: 'Heart and base tiers are shown together here; material interactions are not measured.',
      olfactoryPerceptionTextAr: 'لا يمكن تحديد الرائحة الواقعية للتوليفة من هذه المحاكاة.',
      olfactoryPerceptionTextEn: 'This simulation cannot determine the formula’s real-world smell.',
      adviceForWearerAr: 'اختبر التركيبة فعلياً؛ لا يمثّل هذا العرض تفاعلات الجلد أو المواد.',
      adviceForWearerEn: 'Test the formula directly; this display does not model skin or material interactions.',
    },
    {
      id: 'late_display',
      displayedTier: 'base',
      stageNameAr: 'عرض توضيحي لطبقة القاعدة',
      stageNameEn: 'Illustrative base-tier view',
      stageSubtitleAr: 'موضع زمني افتراضي لعرض الطبقة المصنفة كقاعدة',
      stageSubtitleEn: 'Generic timeline position for the entered base tier',
      surfaceDisplayIndexPct: 98,
      displayStateAr: 'مؤشر عرض نسبي أقل',
      displayStateEn: 'Lower illustrative display index',
      timeMinutes: 480,
      timeLabelAr: 'نقطة عرض توضيحية · 8 ساعات',
      timeLabelEn: 'Illustration point · 8 hours',
      projectionDisplayLabel: 'مؤشر عرض نسبي أقل (5.5/10)',
      projectionDisplayLabelEn: 'Illustrative relative index: lower (5.5/10)',
      projectionDisplayIndexPct: 55,
      whatHappensTextAr: 'هذه نقطة عرض لطبقة القاعدة؛ لا تتنبأ بمدة الثبات على الجلد أو القماش.',
      whatHappensTextEn: 'This is an illustrative base-tier point; it does not predict wear on skin or fabric.',
      olfactoryPerceptionTextAr: 'لا يمكن استنتاج الأثر المتبقي أو مدته من هذه المحاكاة.',
      olfactoryPerceptionTextEn: 'This simulation cannot establish a residual scent or its duration.',
      adviceForWearerAr: 'لا تستنتج مدة الثبات من النموذج؛ اختبر التركيبة في ظروف الاستخدام الفعلية.',
      adviceForWearerEn: 'Do not infer longevity from this model; test the formula in real wearing conditions.',
    },
  ];

  return {
    summaryStory: `عرض توضيحي مبسّط لتركيبة بحجم ${safeBottleVolumeMl} مل وتركيز ${safeConcentrationPercent}%. أزمنة ومؤشرات المراحل افتراضية وغير معايرة، ولا تمثل قياساً للتطاير أو الفوحان أو الثبات.`,
    summaryStoryEn: `Illustrative view of a ${safeBottleVolumeMl} ml formula at ${safeConcentrationPercent}% concentration. Stage times and indices are generic, uncalibrated assumptions—not measurements or predictions of evaporation, projection, or longevity.`,
    topTierExampleName: topTierExample?.nameAr || 'غير محددة',
    topTierExampleNameEn: topTierExample?.nameEn || 'not specified',
    baseTierExampleName: baseTierExample?.nameAr || 'غير محددة',
    baseTierExampleNameEn: baseTierExample?.nameEn || 'not specified',
    stages,
  };
}

export function getNoteActivityAtMinute(tierDisplayRank: number, currentMinutes: number) {
  // Category-level illustrative curve only; these time constants are not ingredient measurements.
  const safeRank = Number.isFinite(tierDisplayRank) ? tierDisplayRank : 5;
  const safeMinutes = Number.isFinite(currentMinutes) ? Math.max(0, currentMinutes) : 0;
  const halfLifeMinutes = safeRank <= 3 ? 35 : safeRank <= 7 ? 180 : 540;

  const activeFraction = Math.pow(0.5, safeMinutes / halfLifeMinutes);
  const relativeActivityIndexPct = Math.round(Math.max(5, Math.min(100, activeFraction * 100)));
  const complementaryIndexPct = 100 - relativeActivityIndexPct;

  let statusTextAr = 'مؤشر النموذج متوسط';
  let statusTextEn = 'Moderate model index';
  let statusBadgeClass = 'bg-emerald-50 text-emerald-800 border-emerald-300';

  if (relativeActivityIndexPct > 80) {
    statusTextAr = 'مؤشر النموذج أعلى';
    statusTextEn = 'Higher model index';
    statusBadgeClass = 'bg-amber-100 text-amber-900 border-amber-300';
  } else if (relativeActivityIndexPct > 40) {
    statusTextAr = 'مؤشر النموذج متوسط';
    statusTextEn = 'Moderate model index';
    statusBadgeClass = 'bg-blue-50 text-blue-800 border-blue-300';
  } else if (relativeActivityIndexPct > 15) {
    statusTextAr = 'مؤشر النموذج أقل';
    statusTextEn = 'Lower model index';
    statusBadgeClass = 'bg-stone-100 text-stone-700 border-stone-300';
  } else {
    statusTextAr = 'مؤشر النموذج منخفض جداً';
    statusTextEn = 'Very low model index';
    statusBadgeClass = 'bg-stone-50 text-stone-400 border-stone-200';
  }

  return {
    relativeActivityIndexPct,
    complementaryIndexPct,
    statusTextAr,
    statusTextEn,
    statusBadgeClass,
  };
}

export interface EvaporationKinetics {
  /** Generic timeline value for animation, not an alcohol assay. */
  carrierPhaseIndexPct: number;
  /** Modelled relative values scaled 0–100; none are measured physical quantities. */
  relativeOilPresenceIndexPct: number;
  relativeEvaporationActivityIndexPct: number;
  relativeProjectionIndexPct: number;
  surfaceRetentionIndexPct: number;
  topActivePct: number;
  heartActivePct: number;
  baseActivePct: number;
  relativeTierMix: {
    topPct: number;
    heartPct: number;
    basePct: number;
  };
  dominantTier: 'top' | 'heart' | 'base';
  phaseStage: 'initial_display' | 'top_tier_display' | 'heart_tier_display' | 'base_tier_display' | 'late_display';
}

export function calculateEvaporationKinetics(
  minutes: number,
  concentrationPercent: number = 20,
  skinTempCelsius: number = 36.5,
  topRatio: number = 30,
  heartRatio: number = 50,
  baseRatio: number = 20
): EvaporationKinetics {
  // Generic, uncalibrated assumptions drive animation only; this is not a physical kinetics model.
  const safeMinutes = Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
  const safeConcentrationPercent = Number.isFinite(concentrationPercent)
    ? Math.max(0, Math.min(100, concentrationPercent))
    : 20;
  const safeSkinTempCelsius = Number.isFinite(skinTempCelsius)
    ? Math.max(0, Math.min(100, skinTempCelsius))
    : 36.5;
  const tempDelta = safeSkinTempCelsius - 36.5;
  const tempSpeedFactor = Math.pow(1.08, tempDelta);

  // Illustrative concentration adjustment only; it does not model viscosity or fixation.
  const concDamping = 1 + (safeConcentrationPercent - 20) * 0.012;

  // Timeline index for the carrier-phase animation; not a measurement of alcohol remaining.
  const carrierPhaseIndexPct = safeMinutes <= 0 ? 100 : Math.max(0, Math.round(100 * Math.pow(Math.max(0, 1 - safeMinutes / 1.5), 2)));

  // 2. Individual Tier Remaining fractions (on skin & active)
  const topHalfLife = (32 * concDamping) / tempSpeedFactor;
  const heartHalfLife = (160 * concDamping) / tempSpeedFactor;
  const baseHalfLife = (620 * concDamping) / tempSpeedFactor;

  const topActivePct = Math.round(100 * Math.pow(0.5, safeMinutes / topHalfLife));
  const heartActivePct = Math.round(100 * Math.pow(0.5, safeMinutes / heartHalfLife));
  const baseActivePct = Math.round(100 * Math.pow(0.5, safeMinutes / baseHalfLife));

  // 3. Relative oil-presence index (weighted by entered tier ratios), not residue measured on skin.
  const safeTopRatio = Number.isFinite(topRatio) ? Math.max(0, topRatio) : 0;
  const safeHeartRatio = Number.isFinite(heartRatio) ? Math.max(0, heartRatio) : 0;
  const safeBaseRatio = Number.isFinite(baseRatio) ? Math.max(0, baseRatio) : 0;
  const ratioScale = Math.max(safeTopRatio, safeHeartRatio, safeBaseRatio);
  const scaledTopRatio = ratioScale > 0 ? safeTopRatio / ratioScale : 0.3;
  const scaledHeartRatio = ratioScale > 0 ? safeHeartRatio / ratioScale : 0.5;
  const scaledBaseRatio = ratioScale > 0 ? safeBaseRatio / ratioScale : 0.2;
  const totalScaledRatio = scaledTopRatio + scaledHeartRatio + scaledBaseRatio;
  const normalizedTop = scaledTopRatio / totalScaledRatio;
  const normalizedHeart = scaledHeartRatio / totalScaledRatio;
  const normalizedBase = scaledBaseRatio / totalScaledRatio;

  const relativeOilPresenceIndexPct = Math.max(
    2,
    Math.round(
      normalizedTop * topActivePct +
      normalizedHeart * heartActivePct +
      normalizedBase * baseActivePct
    )
  );

  // 4. Surface-retention visual index; not a skin-adsorption or fixation measurement.
  const surfaceRetentionIndexPct = safeMinutes < 1
    ? Math.round(20 + safeMinutes * 55)
    : Math.min(99, Math.round(75 + (1 - Math.exp(-safeMinutes / 15)) * 24));

  // 5. Relative animation activity. The scale has no mass, area, or time units.
  const initialActivityScale = 2.4 * tempSpeedFactor * (safeConcentrationPercent / 20);
  const rawEvaporationActivity = initialActivityScale * (
    normalizedTop * (topActivePct / 100) * 1.8 +
    normalizedHeart * (heartActivePct / 100) * 0.6 +
    normalizedBase * (baseActivePct / 100) * 0.12
  );
  const relativeEvaporationActivityIndexPct = Math.round(Math.max(0, Math.min(100, rawEvaporationActivity / 3 * 100)));

  // 6. Relative projection visual scale; deliberately not expressed as a distance.
  const rawProjectionScale = 3.2 * (topActivePct * 0.006 + heartActivePct * 0.003 + baseActivePct * 0.001);
  const relativeProjectionIndexPct = Math.round(Math.max(0, Math.min(100, rawProjectionScale / 3.5 * 100)));

  // 7. Relative category mix for the animation only; not a measured or predicted vapor composition.
  const topVaporWeight = normalizedTop * (topActivePct / 100) * 4.0;
  const heartVaporWeight = normalizedHeart * (heartActivePct / 100) * 1.5;
  const baseVaporWeight = normalizedBase * (baseActivePct / 100) * 0.3;
  const totalVaporWeight = topVaporWeight + heartVaporWeight + baseVaporWeight;

  const relativeTierMixWeights = totalVaporWeight > 0
    ? [topVaporWeight, heartVaporWeight, baseVaporWeight].map((weight) => weight / totalVaporWeight)
    : [normalizedTop, normalizedHeart, normalizedBase];
  const relativeTierMixPct = relativeTierMixWeights.map((weight) => Math.floor(weight * 100));
  let unallocatedMixPoints = 100 - relativeTierMixPct.reduce((sum, value) => sum + value, 0);
  const largestRemainders = relativeTierMixWeights
    .map((weight, index) => ({ index, remainder: weight * 100 - Math.floor(weight * 100) }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { index } of largestRemainders) {
    if (unallocatedMixPoints <= 0) break;
    relativeTierMixPct[index] += 1;
    unallocatedMixPoints -= 1;
  }
  const relativeTierMix = {
    topPct: relativeTierMixPct[0] ?? 0,
    heartPct: relativeTierMixPct[1] ?? 0,
    basePct: relativeTierMixPct[2] ?? 0,
  };

  let dominantTier: 'top' | 'heart' | 'base' = 'top';
  if (relativeTierMix.basePct > relativeTierMix.topPct && relativeTierMix.basePct > relativeTierMix.heartPct) {
    dominantTier = 'base';
  } else if (relativeTierMix.heartPct > relativeTierMix.topPct) {
    dominantTier = 'heart';
  }

  let phaseStage: EvaporationKinetics['phaseStage'] = 'initial_display';
  if (safeMinutes < 5) phaseStage = 'initial_display';
  else if (safeMinutes < 30) phaseStage = 'top_tier_display';
  else if (safeMinutes < 180) phaseStage = 'heart_tier_display';
  else if (safeMinutes < 480) phaseStage = 'base_tier_display';
  else phaseStage = 'late_display';

  return {
    carrierPhaseIndexPct,
    relativeOilPresenceIndexPct,
    relativeEvaporationActivityIndexPct,
    relativeProjectionIndexPct,
    surfaceRetentionIndexPct,
    topActivePct,
    heartActivePct,
    baseActivePct,
    relativeTierMix,
    dominantTier,
    phaseStage,
  };
}

