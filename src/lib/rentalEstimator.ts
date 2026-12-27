import type { FleetCategoryId, FleetItem } from './types';

export type RentalDurationUnit = 'day' | 'week' | 'month';
export type ShiftScheduleId = 'single' | 'extended' | 'double';
export type ProjectRegionId =
  | 'greater-cairo'
  | 'alexandria-delta'
  | 'suez-red-sea'
  | 'upper-egypt'
  | 'remote-desert';
export type EstimateCurrency = 'EGP' | 'USD';

export interface RentalEstimateInputs {
  durationUnit: RentalDurationUnit;
  durationCount: number;
  shiftType: ShiftScheduleId;
  region: ProjectRegionId;
  includeOperator: boolean;
  includeRiggingCrew: boolean;
  includeLiftingPlan: boolean;
  includeNightWork: boolean;
  currency: EstimateCurrency;
}

export interface RentalEstimateBreakdown {
  ratedTonnage: number;
  billableDays: number;
  baseDailyRate: number;
  discountPct: number;
  baseRental: number;
  shiftAdjustment: number;
  mobilization: number;
  trailerLoads: number;
  riggingCrew: number;
  liftingPlan: number;
  nightSurcharge: number;
  subtotal: number;
  rangeLow: number;
  rangeHigh: number;
  effectiveDailyRate: number;
  currency: EstimateCurrency;
  isSelfPropelled: boolean;
  shares: {
    rentalPct: number;
    shiftPct: number;
    mobilizationPct: number;
    addonsPct: number;
  };
}

/** Approximate static indicative FX rate used strictly for preliminary range display. */
export const INDICATIVE_EGP_PER_USD = 50;

export const DEFAULT_RENTAL_INPUTS: RentalEstimateInputs = {
  durationUnit: 'week',
  durationCount: 2,
  shiftType: 'single',
  region: 'greater-cairo',
  includeOperator: true,
  includeRiggingCrew: true,
  includeLiftingPlan: false,
  includeNightWork: false,
  currency: 'EGP',
};

export const DURATION_LIMITS: Record<
  RentalDurationUnit,
  { min: number; max: number; defaultCount: number; daysPerUnit: number }
> = {
  day: { min: 1, max: 90, defaultCount: 5, daysPerUnit: 1 },
  week: { min: 1, max: 24, defaultCount: 2, daysPerUnit: 7 },
  month: { min: 1, max: 12, defaultCount: 1, daysPerUnit: 26 },
};

export const SHIFT_OPTIONS: Array<{
  id: ShiftScheduleId;
  hours: number;
  multiplier: number;
  crewMultiplier: number;
}> = [
  { id: 'single', hours: 8, multiplier: 1.0, crewMultiplier: 1.0 },
  { id: 'extended', hours: 12, multiplier: 1.32, crewMultiplier: 1.45 },
  { id: 'double', hours: 24, multiplier: 1.78, crewMultiplier: 2.0 },
];

export const REGION_OPTIONS: Array<{
  id: ProjectRegionId;
  factor: number;
  approxKm: string;
}> = [
  { id: 'greater-cairo', factor: 1.0, approxKm: '0–80 km' },
  { id: 'alexandria-delta', factor: 1.45, approxKm: '80–260 km' },
  { id: 'suez-red-sea', factor: 1.8, approxKm: '150–450 km' },
  { id: 'upper-egypt', factor: 2.4, approxKm: '350–850 km' },
  { id: 'remote-desert', factor: 2.85, approxKm: '500+ km' },
];

const CATEGORY_RATE_FACTORS: Record<FleetCategoryId, number> = {
  crawler: 1.08,
  'lattice-boom': 1.04,
  'all-terrain': 1.0,
  'truck-mounted': 0.92,
  'rough-terrain': 0.9,
};

export function parseCraneTonnage(capacityStr: string): number {
  const matches = capacityStr.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return 100;
  return Math.max(...matches.map((n) => Number(n)));
}

function estimateTrailerLoads(
  category: FleetCategoryId,
  tonnage: number
): { loads: number; selfPropelled: boolean } {
  if (category === 'crawler' || category === 'lattice-boom') {
    if (tonnage >= 600) return { loads: 18, selfPropelled: false };
    if (tonnage >= 400) return { loads: 12, selfPropelled: false };
    if (tonnage >= 250) return { loads: 8, selfPropelled: false };
    if (tonnage >= 150) return { loads: 5, selfPropelled: false };
    return { loads: 3, selfPropelled: false };
  }
  if (category === 'all-terrain') {
    if (tonnage >= 350) return { loads: 5, selfPropelled: true };
    if (tonnage >= 200) return { loads: 3, selfPropelled: true };
    if (tonnage >= 100) return { loads: 2, selfPropelled: true };
    return { loads: 1, selfPropelled: true };
  }
  // Truck-mounted and rough-terrain
  if (tonnage >= 100) return { loads: 2, selfPropelled: category === 'truck-mounted' };
  return { loads: 1, selfPropelled: category === 'truck-mounted' };
}

function computeDiscountPct(unit: RentalDurationUnit, count: number): number {
  if (unit === 'month') {
    return count >= 3 ? 33 : 28;
  }
  if (unit === 'week') {
    return count >= 4 ? 25 : 12;
  }
  // Daily rentals
  if (count >= 26) return 22;
  if (count >= 7) return 10;
  return 0;
}

function roundToCurrencyStep(amount: number, currency: EstimateCurrency): number {
  if (amount <= 0) return 0;
  if (currency === 'USD') {
    return amount >= 10000
      ? Math.round(amount / 100) * 100
      : Math.round(amount / 25) * 25;
  }
  return amount >= 100000
    ? Math.round(amount / 1000) * 1000
    : Math.round(amount / 500) * 500;
}

export function calculateRentalEstimate(
  item: FleetItem,
  inputs: RentalEstimateInputs
): RentalEstimateBreakdown {
  const ratedTonnage = parseCraneTonnage(item.capacity);
  const categoryFactor = CATEGORY_RATE_FACTORS[item.category] ?? 1.0;

  const limit = DURATION_LIMITS[inputs.durationUnit];
  const clampedCount = Math.min(limit.max, Math.max(limit.min, Math.round(inputs.durationCount)));
  const billableDays = clampedCount * limit.daysPerUnit;

  // Indicative single-shift (8h) base daily rate in EGP
  const baseDailyRateEgp =
    (5500 + Math.pow(Math.max(20, ratedTonnage), 1.07) * 290) * categoryFactor;

  const discountPct = computeDiscountPct(inputs.durationUnit, clampedCount);
  const discountFactor = 1 - discountPct / 100;

  // Operator is standard inside the daily rate; small adjustment only if excluded (dry lease)
  const operatorFactor = inputs.includeOperator ? 1.0 : 0.92;

  const baseRentalEgp =
    baseDailyRateEgp * billableDays * discountFactor * operatorFactor;

  const shiftCfg =
    SHIFT_OPTIONS.find((s) => s.id === inputs.shiftType) ?? SHIFT_OPTIONS[0];
  const shiftAdjustmentEgp = baseRentalEgp * (shiftCfg.multiplier - 1);

  const regionCfg =
    REGION_OPTIONS.find((r) => r.id === inputs.region) ?? REGION_OPTIONS[0];
  const { loads: trailerLoads, selfPropelled: isSelfPropelled } =
    estimateTrailerLoads(item.category, ratedTonnage);

  // Round-trip mobilization & demobilization estimate in EGP
  const baseDispatchEgp = isSelfPropelled ? 9500 : 14500;
  const perTrailerEgp = isSelfPropelled ? 12000 : 16500;
  const mobilizationEgp =
    (baseDispatchEgp + trailerLoads * perTrailerEgp) * regionCfg.factor;

  // Optional certified rigging crew (rigger + banksman)
  const crewScale = ratedTonnage >= 400 ? 1.8 : ratedTonnage >= 200 ? 1.4 : 1.0;
  const riggingCrewEgp = inputs.includeRiggingCrew
    ? 3800 * crewScale * shiftCfg.crewMultiplier * billableDays
    : 0;

  // Optional engineered lift plan & CAD rigging study (one-time fee)
  const liftingPlanEgp = inputs.includeLiftingPlan
    ? ratedTonnage >= 450
      ? 60000
      : ratedTonnage >= 200
        ? 38000
        : 18000
    : 0;

  // Optional night-shift lighting & HSE surcharge on rental + shift cost
  const nightSurchargeEgp = inputs.includeNightWork
    ? (baseRentalEgp + shiftAdjustmentEgp) * 0.12
    : 0;

  const fx = inputs.currency === 'USD' ? 1 / INDICATIVE_EGP_PER_USD : 1;

  const baseRental = roundToCurrencyStep(baseRentalEgp * fx, inputs.currency);
  const shiftAdjustment = roundToCurrencyStep(
    shiftAdjustmentEgp * fx,
    inputs.currency
  );
  const mobilization = roundToCurrencyStep(
    mobilizationEgp * fx,
    inputs.currency
  );
  const riggingCrew = roundToCurrencyStep(riggingCrewEgp * fx, inputs.currency);
  const liftingPlan = roundToCurrencyStep(liftingPlanEgp * fx, inputs.currency);
  const nightSurcharge = roundToCurrencyStep(
    nightSurchargeEgp * fx,
    inputs.currency
  );

  const subtotal =
    baseRental +
    shiftAdjustment +
    mobilization +
    riggingCrew +
    liftingPlan +
    nightSurcharge;

  const rangeLow = roundToCurrencyStep(subtotal * 0.9, inputs.currency);
  const rangeHigh = roundToCurrencyStep(subtotal * 1.1, inputs.currency);
  const effectiveDailyRate = roundToCurrencyStep(
    subtotal / Math.max(1, billableDays),
    inputs.currency
  );
  const baseDailyRate = roundToCurrencyStep(
    baseDailyRateEgp * discountFactor * fx,
    inputs.currency
  );

  const safeTotal = Math.max(1, subtotal);
  const addonsTotal = riggingCrew + liftingPlan + nightSurcharge;
  const rentalPct = (baseRental / safeTotal) * 100;
  const shiftPct = (shiftAdjustment / safeTotal) * 100;
  const mobilizationPct = (mobilization / safeTotal) * 100;
  const addonsPct = (addonsTotal / safeTotal) * 100;

  return {
    ratedTonnage,
    billableDays,
    baseDailyRate,
    discountPct,
    baseRental,
    shiftAdjustment,
    mobilization,
    trailerLoads,
    riggingCrew,
    liftingPlan,
    nightSurcharge,
    subtotal,
    rangeLow,
    rangeHigh,
    effectiveDailyRate,
    currency: inputs.currency,
    isSelfPropelled,
    shares: {
      rentalPct,
      shiftPct,
      mobilizationPct,
      addonsPct,
    },
  };
}

export function formatEstimateCurrency(
  amount: number,
  currency: EstimateCurrency,
  locale: string
): string {
  const numLocale = locale === 'zh' ? 'zh-CN' : 'en-US';
  const formatted = new Intl.NumberFormat(numLocale, {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return currency === 'USD' ? `$${formatted}` : `${formatted} EGP`;
}
