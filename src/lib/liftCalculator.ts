import type { FleetCategoryId, FleetItem } from './types';

export interface LoadChartPoint {
  radiusM: number;
  capacityT: number;
}

export interface CraneEnvelopeSpec {
  maxCapacityT: number;
  minRadiusM: number;
  maxRadiusM: number;
  maxBoomLengthM: number;
  maxHookHeightM: number;
  minBoomAngleDeg: number;
  maxBoomAngleDeg: number;
  /** Published-class indicative load chart curve (radius in m -> rated capacity in t) */
  loadChart: LoadChartPoint[];
  /** Reference boom length where the base load chart applies without extra derating */
  baseBoomLengthM: number;
}

export type FitStatus = 'optimal' | 'high-utilization' | 'comfortable' | 'exceeds';

export type ConstraintIssue = 'capacity' | 'radius' | 'boom-length' | 'angle';

export interface LiftInputs {
  loadWeightT: number;
  radiusM: number;
  boomHeightM: number;
  /** Fractional rigging / hook-block / wind safety allowance (e.g. 0.1 = 10%) */
  riggingAllowance: number;
}

export interface LiftGeometry {
  grossLoadT: number;
  requiredBoomLengthM: number;
  boomAngleDeg: number;
}

export interface CraneEvaluation {
  item: FleetItem;
  spec: CraneEnvelopeSpec;
  ratedCapacityAtLiftT: number;
  utilizationPct: number;
  isSuitable: boolean;
  fitStatus: FitStatus;
  marginT: number;
  issues: ConstraintIssue[];
  /** Headroom score used to pick the most economical suitable crane */
  suitabilityRank: number;
}

export interface LiftRecommendation {
  geometry: LiftGeometry;
  recommended: CraneEvaluation | null;
  alternatives: CraneEvaluation[];
  closestMatch: CraneEvaluation | null;
  allEvaluations: CraneEvaluation[];
}

/**
 * Indicative published-class engineering envelopes for Egypt Cranes fleet models.
 * Final lift execution ALWAYS requires certified OEM load charts and a site-specific lift plan.
 */
const MODEL_ENVELOPES: Record<string, CraneEnvelopeSpec> = {
  'demag-xgc800-1': {
    maxCapacityT: 800,
    minRadiusM: 6,
    maxRadiusM: 84,
    maxBoomLengthM: 120,
    maxHookHeightM: 114,
    minBoomAngleDeg: 30,
    maxBoomAngleDeg: 84,
    baseBoomLengthM: 60,
    loadChart: [
      { radiusM: 6, capacityT: 800 },
      { radiusM: 10, capacityT: 620 },
      { radiusM: 16, capacityT: 410 },
      { radiusM: 24, capacityT: 255 },
      { radiusM: 36, capacityT: 150 },
      { radiusM: 50, capacityT: 92 },
      { radiusM: 68, capacityT: 54 },
      { radiusM: 84, capacityT: 32 },
    ],
  },
  'liebherr-lr1650': {
    maxCapacityT: 800,
    minRadiusM: 6,
    maxRadiusM: 80,
    maxBoomLengthM: 114,
    maxHookHeightM: 108,
    minBoomAngleDeg: 30,
    maxBoomAngleDeg: 84,
    baseBoomLengthM: 56,
    loadChart: [
      { radiusM: 6, capacityT: 720 },
      { radiusM: 10, capacityT: 560 },
      { radiusM: 16, capacityT: 365 },
      { radiusM: 24, capacityT: 225 },
      { radiusM: 36, capacityT: 132 },
      { radiusM: 50, capacityT: 78 },
      { radiusM: 66, capacityT: 46 },
      { radiusM: 80, capacityT: 28 },
    ],
  },
  'demag-cc2800-1': {
    maxCapacityT: 600,
    minRadiusM: 5,
    maxRadiusM: 76,
    maxBoomLengthM: 108,
    maxHookHeightM: 102,
    minBoomAngleDeg: 30,
    maxBoomAngleDeg: 84,
    baseBoomLengthM: 54,
    loadChart: [
      { radiusM: 5, capacityT: 600 },
      { radiusM: 10, capacityT: 480 },
      { radiusM: 16, capacityT: 310 },
      { radiusM: 24, capacityT: 185 },
      { radiusM: 36, capacityT: 108 },
      { radiusM: 50, capacityT: 64 },
      { radiusM: 64, capacityT: 38 },
      { radiusM: 76, capacityT: 24 },
    ],
  },
  'liebherr-lr1400-2': {
    maxCapacityT: 400,
    minRadiusM: 5,
    maxRadiusM: 68,
    maxBoomLengthM: 92,
    maxHookHeightM: 86,
    minBoomAngleDeg: 30,
    maxBoomAngleDeg: 83,
    baseBoomLengthM: 48,
    loadChart: [
      { radiusM: 5, capacityT: 400 },
      { radiusM: 8, capacityT: 360 },
      { radiusM: 14, capacityT: 215 },
      { radiusM: 22, capacityT: 125 },
      { radiusM: 32, capacityT: 72 },
      { radiusM: 44, capacityT: 44 },
      { radiusM: 56, capacityT: 28 },
      { radiusM: 68, capacityT: 16 },
    ],
  },
  'demag-cc1200': {
    maxCapacityT: 300,
    minRadiusM: 4.5,
    maxRadiusM: 56,
    maxBoomLengthM: 78,
    maxHookHeightM: 74,
    minBoomAngleDeg: 30,
    maxBoomAngleDeg: 83,
    baseBoomLengthM: 42,
    loadChart: [
      { radiusM: 4.5, capacityT: 300 },
      { radiusM: 7, capacityT: 255 },
      { radiusM: 12, capacityT: 155 },
      { radiusM: 20, capacityT: 86 },
      { radiusM: 30, capacityT: 48 },
      { radiusM: 42, capacityT: 28 },
      { radiusM: 56, capacityT: 15 },
    ],
  },
  'demag-cc1100': {
    maxCapacityT: 250,
    minRadiusM: 4.5,
    maxRadiusM: 52,
    maxBoomLengthM: 72,
    maxHookHeightM: 68,
    minBoomAngleDeg: 30,
    maxBoomAngleDeg: 83,
    baseBoomLengthM: 38,
    loadChart: [
      { radiusM: 4.5, capacityT: 250 },
      { radiusM: 7, capacityT: 215 },
      { radiusM: 12, capacityT: 130 },
      { radiusM: 20, capacityT: 72 },
      { radiusM: 30, capacityT: 40 },
      { radiusM: 42, capacityT: 22 },
      { radiusM: 52, capacityT: 13 },
    ],
  },
  'liebherr-lr1160': {
    maxCapacityT: 160,
    minRadiusM: 4,
    maxRadiusM: 48,
    maxBoomLengthM: 64,
    maxHookHeightM: 60,
    minBoomAngleDeg: 30,
    maxBoomAngleDeg: 82,
    baseBoomLengthM: 34,
    loadChart: [
      { radiusM: 4, capacityT: 160 },
      { radiusM: 6, capacityT: 148 },
      { radiusM: 10, capacityT: 98 },
      { radiusM: 18, capacityT: 50 },
      { radiusM: 28, capacityT: 28 },
      { radiusM: 38, capacityT: 17 },
      { radiusM: 48, capacityT: 10 },
    ],
  },
  'liebherr-lr1200': {
    maxCapacityT: 150,
    minRadiusM: 4,
    maxRadiusM: 46,
    maxBoomLengthM: 60,
    maxHookHeightM: 56,
    minBoomAngleDeg: 30,
    maxBoomAngleDeg: 82,
    baseBoomLengthM: 32,
    loadChart: [
      { radiusM: 4, capacityT: 150 },
      { radiusM: 6, capacityT: 140 },
      { radiusM: 10, capacityT: 90 },
      { radiusM: 18, capacityT: 46 },
      { radiusM: 28, capacityT: 25 },
      { radiusM: 38, capacityT: 15 },
      { radiusM: 46, capacityT: 9 },
    ],
  },
};

function parseMaxTonnage(capacityStr: string): number {
  const matches = capacityStr.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return 100;
  return Math.max(...matches.map((n) => Number(n)));
}

function buildFallbackEnvelope(
  maxCapacityT: number,
  category: FleetCategoryId
): CraneEnvelopeSpec {
  const categoryFactors: Record<
    FleetCategoryId,
    { maxBoom: number; maxRad: number; minRad: number; baseBoom: number }
  > = {
    crawler: {
      maxBoom: Math.round(Math.min(120, Math.max(48, 28 + Math.sqrt(maxCapacityT) * 3.1))),
      maxRad: Math.round(Math.min(84, Math.max(36, 18 + Math.sqrt(maxCapacityT) * 2.3))),
      minRad: 4.5,
      baseBoom: 40,
    },
    'all-terrain': {
      maxBoom: Math.round(Math.min(84, Math.max(40, 26 + Math.sqrt(maxCapacityT) * 2.4))),
      maxRad: Math.round(Math.min(68, Math.max(32, 16 + Math.sqrt(maxCapacityT) * 2.1))),
      minRad: 3.5,
      baseBoom: 34,
    },
    'lattice-boom': {
      maxBoom: Math.round(Math.min(96, Math.max(44, 24 + Math.sqrt(maxCapacityT) * 2.8))),
      maxRad: Math.round(Math.min(72, Math.max(34, 16 + Math.sqrt(maxCapacityT) * 2.1))),
      minRad: 4,
      baseBoom: 38,
    },
    'truck-mounted': {
      maxBoom: Math.round(Math.min(62, Math.max(30, 20 + Math.sqrt(maxCapacityT) * 2.2))),
      maxRad: Math.round(Math.min(48, Math.max(24, 14 + Math.sqrt(maxCapacityT) * 1.9))),
      minRad: 3,
      baseBoom: 28,
    },
    'rough-terrain': {
      maxBoom: Math.round(Math.min(50, Math.max(28, 18 + Math.sqrt(maxCapacityT) * 2.1))),
      maxRad: Math.round(Math.min(40, Math.max(22, 12 + Math.sqrt(maxCapacityT) * 1.8))),
      minRad: 3,
      baseBoom: 24,
    },
  };

  const cfg = categoryFactors[category] || categoryFactors.crawler;
  const rMid1 = Math.round(cfg.minRad + (cfg.maxRad - cfg.minRad) * 0.22);
  const rMid2 = Math.round(cfg.minRad + (cfg.maxRad - cfg.minRad) * 0.5);
  const rMid3 = Math.round(cfg.minRad + (cfg.maxRad - cfg.minRad) * 0.78);

  return {
    maxCapacityT,
    minRadiusM: cfg.minRad,
    maxRadiusM: cfg.maxRad,
    maxBoomLengthM: cfg.maxBoom,
    maxHookHeightM: Math.round(cfg.maxBoom * 0.94),
    minBoomAngleDeg: 30,
    maxBoomAngleDeg: 83,
    baseBoomLengthM: cfg.baseBoom,
    loadChart: [
      { radiusM: cfg.minRad, capacityT: maxCapacityT },
      { radiusM: rMid1, capacityT: Math.round(maxCapacityT * 0.52) },
      { radiusM: rMid2, capacityT: Math.round(maxCapacityT * 0.24) },
      { radiusM: rMid3, capacityT: Math.round(maxCapacityT * 0.11) },
      { radiusM: cfg.maxRad, capacityT: Math.max(3, Math.round(maxCapacityT * 0.055)) },
    ],
  };
}

export function getCraneEnvelope(item: FleetItem): CraneEnvelopeSpec {
  const exact = MODEL_ENVELOPES[item.id];
  if (exact) return exact;
  return buildFallbackEnvelope(parseMaxTonnage(item.capacity), item.category);
}

function interpolateLoadChart(chart: LoadChartPoint[], radiusM: number): number {
  if (chart.length === 0) return 0;
  if (radiusM <= chart[0].radiusM) return chart[0].capacityT;
  const last = chart[chart.length - 1];
  if (radiusM >= last.radiusM) {
    return 0;
  }
  for (let i = 0; i < chart.length - 1; i++) {
    const a = chart[i];
    const b = chart[i + 1];
    if (radiusM >= a.radiusM && radiusM <= b.radiusM) {
      const t = (radiusM - a.radiusM) / (b.radiusM - a.radiusM);
      return a.capacityT + (b.capacityT - a.capacityT) * t;
    }
  }
  return 0;
}

export function computeLiftGeometry(inputs: LiftInputs): LiftGeometry {
  const safeLoad = Math.max(0.5, inputs.loadWeightT);
  const safeRadius = Math.max(1, inputs.radiusM);
  const safeHeight = Math.max(1, inputs.boomHeightM);
  const grossLoadT = safeLoad * (1 + Math.max(0, inputs.riggingAllowance));
  const requiredBoomLengthM = Math.hypot(safeRadius, safeHeight);
  const boomAngleDeg = (Math.atan2(safeHeight, safeRadius) * 180) / Math.PI;

  return {
    grossLoadT,
    requiredBoomLengthM,
    boomAngleDeg,
  };
}

export function evaluateFleetForLift(
  fleet: FleetItem[],
  inputs: LiftInputs
): LiftRecommendation {
  const geometry = computeLiftGeometry(inputs);
  const effectiveRadius = Math.max(1, inputs.radiusM);

  const allEvaluations: CraneEvaluation[] = fleet.map((item) => {
    const spec = getCraneEnvelope(item);
    const issues: ConstraintIssue[] = [];

    if (effectiveRadius > spec.maxRadiusM) {
      issues.push('radius');
    }
    if (
      geometry.requiredBoomLengthM > spec.maxBoomLengthM ||
      inputs.boomHeightM > spec.maxHookHeightM
    ) {
      issues.push('boom-length');
    }
    if (
      geometry.boomAngleDeg < spec.minBoomAngleDeg ||
      geometry.boomAngleDeg > spec.maxBoomAngleDeg
    ) {
      issues.push('angle');
    }

    const chartRadius = Math.max(spec.minRadiusM, effectiveRadius);
    const baseAtRadius = interpolateLoadChart(spec.loadChart, chartRadius);

    // Light derating when required boom length extends beyond reference chart boom length
    let boomFactor = 1;
    if (geometry.requiredBoomLengthM > spec.baseBoomLengthM) {
      const span = Math.max(1, spec.maxBoomLengthM - spec.baseBoomLengthM);
      const excessRatio = Math.min(
        1,
        (geometry.requiredBoomLengthM - spec.baseBoomLengthM) / span
      );
      boomFactor = 1 - excessRatio * 0.22;
    }

    const ratedCapacityAtLiftT = Math.max(
      0,
      Math.round(baseAtRadius * boomFactor * 10) / 10
    );

    const utilizationPct =
      ratedCapacityAtLiftT > 0
        ? (geometry.grossLoadT / ratedCapacityAtLiftT) * 100
        : Infinity;

    if (geometry.grossLoadT > ratedCapacityAtLiftT) {
      issues.push('capacity');
    }

    const isSuitable = issues.length === 0;
    const marginT = Math.round((ratedCapacityAtLiftT - geometry.grossLoadT) * 10) / 10;

    let fitStatus: FitStatus = 'exceeds';
    if (isSuitable) {
      if (utilizationPct > 85) fitStatus = 'high-utilization';
      else if (utilizationPct >= 45) fitStatus = 'optimal';
      else fitStatus = 'comfortable';
    }

    // Prefer optimal safe utilization (no wasteful over-sizing, safe headroom below 85%)
    const availabilityPenalty = item.availability === 'maintenance' ? 500 : 0;
    const utilizationPenalty =
      utilizationPct <= 85
        ? Math.abs(72 - utilizationPct)
        : 40 + (utilizationPct - 85) * 4;
    const suitabilityRank =
      availabilityPenalty + spec.maxCapacityT * 0.25 + utilizationPenalty;

    return {
      item,
      spec,
      ratedCapacityAtLiftT,
      utilizationPct,
      isSuitable,
      fitStatus,
      marginT,
      issues,
      suitabilityRank,
    };
  });

  const suitableSorted = allEvaluations
    .filter((ev) => ev.isSuitable)
    .sort((a, b) => a.suitabilityRank - b.suitabilityRank);

  const recommended = suitableSorted[0] ?? null;
  const alternatives = suitableSorted.slice(1, 4);

  const closestSorted = [...allEvaluations].sort((a, b) => {
    if (a.issues.length !== b.issues.length) {
      return a.issues.length - b.issues.length;
    }
    const aCapDiff = a.ratedCapacityAtLiftT - geometry.grossLoadT;
    const bCapDiff = b.ratedCapacityAtLiftT - geometry.grossLoadT;
    if (aCapDiff !== bCapDiff) return bCapDiff - aCapDiff;
    return b.spec.maxBoomLengthM - a.spec.maxBoomLengthM;
  });

  const closestMatch = recommended ?? closestSorted[0] ?? null;

  return {
    geometry,
    recommended,
    alternatives,
    closestMatch,
    allEvaluations,
  };
}

export interface LiftPreset {
  id: 'steel-truss' | 'bridge-girder' | 'wind-nacelle' | 'refinery-vessel';
  loadWeightT: number;
  radiusM: number;
  boomHeightM: number;
  riggingAllowance: number;
}

export const LIFT_PRESETS: LiftPreset[] = [
  {
    id: 'steel-truss',
    loadWeightT: 28,
    radiusM: 18,
    boomHeightM: 32,
    riggingAllowance: 0.1,
  },
  {
    id: 'bridge-girder',
    loadWeightT: 85,
    radiusM: 20,
    boomHeightM: 44,
    riggingAllowance: 0.1,
  },
  {
    id: 'wind-nacelle',
    loadWeightT: 110,
    radiusM: 24,
    boomHeightM: 82,
    riggingAllowance: 0.1,
  },
  {
    id: 'refinery-vessel',
    loadWeightT: 240,
    radiusM: 16,
    boomHeightM: 52,
    riggingAllowance: 0.15,
  },
];
