import type { CraneEvaluation, LiftGeometry } from './liftCalculator';
import type { FleetCategoryId } from './types';

export type SoilPresetId =
  | 'soft-clay'
  | 'medium-soil'
  | 'dense-gravel'
  | 'reinforced-concrete'
  | 'custom';

export interface SoilPreset {
  id: Exclude<SoilPresetId, 'custom'>;
  allowableKpa: number;
}

export const SOIL_PRESETS: SoilPreset[] = [
  { id: 'soft-clay', allowableKpa: 75 },
  { id: 'medium-soil', allowableKpa: 150 },
  { id: 'dense-gravel', allowableKpa: 250 },
  { id: 'reinforced-concrete', allowableKpa: 400 },
];

export const SAFETY_FACTOR_OPTIONS = [1.0, 1.2, 1.5] as const;

const GRAVITY = 9.80665; // m/s^2 -> 1 tonne = 9.80665 kN

export interface CraneGroundSpec {
  supportType: 'crawler-tracks' | 'outriggers';
  /** Approximate operating weight including carrier, boom & standard counterweight (tonnes) */
  operatingWeightT: number;
  /** Outrigger span width/length (m) for wheeled cranes, or track center-to-center width (m) for crawlers */
  spanWidthM: number;
  spanLengthM: number;
  /** Base contact width (m) of one track or standard un-matted outrigger float */
  baseContactWidthM: number;
  /** Base contact length (m) of one track or standard un-matted outrigger float */
  baseContactLengthM: number;
}

export interface PadSizeOption {
  label: string;
  widthM: number;
  lengthM: number;
  areaM2: number;
  appliedPressureKpa: number;
  passes: boolean;
}

export interface GroundBearingResult {
  supportType: 'crawler-tracks' | 'outriggers';
  totalMassT: number;
  /** Peak vertical force on the critical support (single track or single outrigger corner) in tonnes */
  peakSupportLoadT: number;
  /** Peak vertical force on the critical support in kN */
  peakSupportLoadKn: number;
  /** Peak factored design force (peakSupportLoad * safetyFactor) in kN */
  designSupportLoadKn: number;
  /** Un-matted / standard float contact area for one support (m^2) */
  baseContactAreaM2: number;
  /** Resulting pressure directly under bare track or standard float (kPa) */
  basePressureKpa: number;
  /** Whether bare track / standard float alone stays within allowable soil pressure */
  basePassesSoil: boolean;
  /** Allowable ground bearing pressure used (kPa) */
  allowableKpa: number;
  /** Soil utilization ratio based on bare contact area (%) */
  baseSoilUtilizationPct: number;
  /** Minimum required pad / mat area per critical support (m^2) */
  requiredAreaM2: number;
  /** Recommended square pad side length (m) rounded up to 0.1m (for outriggers / corner pads) */
  recommendedSquareSideM: number;
  /** Recommended mat width (m) keeping track length for crawler mats */
  recommendedMatWidthM: number;
  /** Recommended mat length (m) */
  recommendedMatLengthM: number;
  /** Applied pressure under the recommended pad / mat (kPa) */
  recommendedPressureKpa: number;
  /** Equivalent 4-corner outrigger reaction estimate (t) for reference */
  equivalentCornerLoadT: number;
  /** Quick pass/fail comparison across standard pad / mat sizes */
  standardSizes: PadSizeOption[];
  /** Spec footprint metadata */
  spec: CraneGroundSpec;
}

/**
 * Indicative operating mass and base contact footprint for fleet crawler models.
 * Final ground preparation MUST use OEM ground bearing reports and geotechnical surveys.
 */
const MODEL_GROUND_SPECS: Record<string, CraneGroundSpec> = {
  'demag-xgc800-1': {
    supportType: 'crawler-tracks',
    operatingWeightT: 840,
    spanWidthM: 8.4,
    spanLengthM: 11.4,
    baseContactWidthM: 1.8,
    baseContactLengthM: 10.6,
  },
  'liebherr-lr1650': {
    supportType: 'crawler-tracks',
    operatingWeightT: 710,
    spanWidthM: 8.2,
    spanLengthM: 10.8,
    baseContactWidthM: 1.8,
    baseContactLengthM: 10.0,
  },
  'demag-cc2800-1': {
    supportType: 'crawler-tracks',
    operatingWeightT: 590,
    spanWidthM: 8.0,
    spanLengthM: 10.2,
    baseContactWidthM: 1.5,
    baseContactLengthM: 9.6,
  },
  'liebherr-lr1400-2': {
    supportType: 'crawler-tracks',
    operatingWeightT: 420,
    spanWidthM: 7.4,
    spanLengthM: 9.4,
    baseContactWidthM: 1.5,
    baseContactLengthM: 8.8,
  },
  'demag-cc1200': {
    supportType: 'crawler-tracks',
    operatingWeightT: 270,
    spanWidthM: 6.4,
    spanLengthM: 8.2,
    baseContactWidthM: 1.2,
    baseContactLengthM: 7.8,
  },
  'demag-cc1100': {
    supportType: 'crawler-tracks',
    operatingWeightT: 230,
    spanWidthM: 6.2,
    spanLengthM: 7.8,
    baseContactWidthM: 1.2,
    baseContactLengthM: 7.4,
  },
  'liebherr-lr1160': {
    supportType: 'crawler-tracks',
    operatingWeightT: 165,
    spanWidthM: 5.6,
    spanLengthM: 7.2,
    baseContactWidthM: 1.0,
    baseContactLengthM: 6.8,
  },
  'liebherr-lr1200': {
    supportType: 'crawler-tracks',
    operatingWeightT: 155,
    spanWidthM: 5.4,
    spanLengthM: 7.0,
    baseContactWidthM: 1.0,
    baseContactLengthM: 6.6,
  },
};

function buildFallbackGroundSpec(
  maxCapacityT: number,
  category: FleetCategoryId
): CraneGroundSpec {
  const isCrawler = category === 'crawler' || category === 'lattice-boom';
  if (isCrawler) {
    const operatingWeightT = Math.round(maxCapacityT * 1.05);
    const trackLen = Math.min(11.5, Math.max(5.2, 4.2 + Math.sqrt(maxCapacityT) * 0.25));
    const trackW = Math.min(2.0, Math.max(0.8, 0.55 + Math.sqrt(maxCapacityT) * 0.045));
    return {
      supportType: 'crawler-tracks',
      operatingWeightT,
      spanWidthM: Math.round((trackLen * 0.78) * 10) / 10,
      spanLengthM: Math.round((trackLen * 1.06) * 10) / 10,
      baseContactWidthM: Math.round(trackW * 10) / 10,
      baseContactLengthM: Math.round(trackLen * 10) / 10,
    };
  }

  // All-terrain, truck-mounted, and rough-terrain wheeled cranes on 4 outriggers
  const operatingWeightT = Math.round(Math.max(28, maxCapacityT * 0.58));
  const spanW = Math.min(10.0, Math.max(5.6, 4.4 + Math.sqrt(maxCapacityT) * 0.22));
  const spanL = Math.round((spanW * 1.06) * 10) / 10;
  return {
    supportType: 'outriggers',
    operatingWeightT,
    spanWidthM: Math.round(spanW * 10) / 10,
    spanLengthM: spanL,
    baseContactWidthM: 0.8,
    baseContactLengthM: 0.8,
  };
}

export function getCraneGroundSpec(evaluation: CraneEvaluation): CraneGroundSpec {
  const exact = MODEL_GROUND_SPECS[evaluation.item.id];
  if (exact) return exact;
  return buildFallbackGroundSpec(
    evaluation.spec.maxCapacityT,
    evaluation.item.category
  );
}

function ceilToTenth(val: number): number {
  return Math.ceil(val * 10) / 10;
}

export function calculateGroundBearing(
  evaluation: CraneEvaluation,
  geometry: LiftGeometry,
  radiusM: number,
  allowableKpa: number,
  safetyFactor: number
): GroundBearingResult {
  const spec = getCraneGroundSpec(evaluation);
  const safeAllowableKpa = Math.max(20, allowableKpa);
  const safeFactor = Math.max(1, safetyFactor);
  const totalMassT = spec.operatingWeightT + geometry.grossLoadT;

  let peakSupportLoadT = 0;
  let equivalentCornerLoadT = 0;

  if (spec.supportType === 'crawler-tracks') {
    // Load moment share shifts weight toward the loaded track (50% balanced -> up to 74% heavy side lift)
    const momentRatio = Math.min(
      1,
      (geometry.grossLoadT * radiusM) / Math.max(100, spec.operatingWeightT * spec.spanWidthM * 1.15)
    );
    const criticalTrackShare = 0.52 + momentRatio * 0.22;
    peakSupportLoadT = totalMassT * criticalTrackShare;
    // Equivalent 4-corner reaction estimate for pad comparison
    equivalentCornerLoadT =
      (spec.operatingWeightT / 4) * 1.12 +
      geometry.grossLoadT * Math.min(0.85, 0.35 + (radiusM / (spec.spanWidthM * 2.2)) * 0.5);
  } else {
    // 4-point outrigger crane worst-case slewing over a single corner
    const deadShare = (spec.operatingWeightT / 4) * 1.15;
    const liveShare =
      geometry.grossLoadT *
      Math.min(0.88, 0.36 + (radiusM / (spec.spanWidthM * 1.9)) * 0.56);
    peakSupportLoadT = deadShare + liveShare;
    equivalentCornerLoadT = peakSupportLoadT;
  }

  const peakSupportLoadKn = peakSupportLoadT * GRAVITY;
  const designSupportLoadKn = peakSupportLoadKn * safeFactor;

  const baseContactAreaM2 = spec.baseContactWidthM * spec.baseContactLengthM;
  const basePressureKpa = designSupportLoadKn / Math.max(0.1, baseContactAreaM2);
  const baseSoilUtilizationPct = (basePressureKpa / safeAllowableKpa) * 100;
  const basePassesSoil = basePressureKpa <= safeAllowableKpa;

  const requiredAreaM2 = designSupportLoadKn / safeAllowableKpa;

  const recommendedSquareSideM = ceilToTenth(
    Math.max(spec.baseContactWidthM, Math.sqrt(requiredAreaM2))
  );

  let recommendedMatWidthM = recommendedSquareSideM;
  let recommendedMatLengthM = recommendedSquareSideM;
  let recommendedPressureKpa =
    designSupportLoadKn / (recommendedSquareSideM * recommendedSquareSideM);

  if (spec.supportType === 'crawler-tracks') {
    recommendedMatLengthM = ceilToTenth(spec.baseContactLengthM + 0.8);
    recommendedMatWidthM = ceilToTenth(
      Math.max(spec.baseContactWidthM + 0.4, requiredAreaM2 / recommendedMatLengthM)
    );
    recommendedPressureKpa =
      designSupportLoadKn / (recommendedMatWidthM * recommendedMatLengthM);
  }

  const rawStandardSizes: Array<{ widthM: number; lengthM: number }> =
    spec.supportType === 'crawler-tracks'
      ? [
          { widthM: 1.5, lengthM: Math.round(recommendedMatLengthM) },
          { widthM: 2.0, lengthM: Math.round(recommendedMatLengthM) },
          { widthM: 2.5, lengthM: Math.round(recommendedMatLengthM) },
          { widthM: 3.2, lengthM: Math.round(recommendedMatLengthM + 0.5) },
        ]
      : [
          { widthM: 1.2, lengthM: 1.2 },
          { widthM: 1.8, lengthM: 1.8 },
          { widthM: 2.4, lengthM: 2.4 },
          { widthM: 3.0, lengthM: 3.0 },
        ];

  const standardSizes: PadSizeOption[] = rawStandardSizes.map((dim) => {
    const areaM2 = Math.round(dim.widthM * dim.lengthM * 100) / 100;
    const appliedPressureKpa = designSupportLoadKn / Math.max(0.1, areaM2);
    return {
      label: `${dim.widthM.toFixed(1)}×${dim.lengthM.toFixed(1)}m`,
      widthM: dim.widthM,
      lengthM: dim.lengthM,
      areaM2,
      appliedPressureKpa,
      passes: appliedPressureKpa <= safeAllowableKpa,
    };
  });

  return {
    supportType: spec.supportType,
    totalMassT,
    peakSupportLoadT,
    peakSupportLoadKn,
    designSupportLoadKn,
    baseContactAreaM2,
    basePressureKpa,
    basePassesSoil,
    allowableKpa: safeAllowableKpa,
    baseSoilUtilizationPct,
    requiredAreaM2,
    recommendedSquareSideM,
    recommendedMatWidthM,
    recommendedMatLengthM,
    recommendedPressureKpa,
    equivalentCornerLoadT,
    standardSizes,
    spec,
  };
}
