import React from 'react';
import { Check, Truck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { CraneEvaluation } from '../lib/liftCalculator';
import {
  DURATION_LIMITS,
  INDICATIVE_EGP_PER_USD,
  REGION_OPTIONS,
  SHIFT_OPTIONS,
  formatEstimateCurrency,
  type EstimateCurrency,
  type ProjectRegionId,
  type RentalDurationUnit,
  type RentalEstimateBreakdown,
  type RentalEstimateInputs,
  type ShiftScheduleId,
} from '../lib/rentalEstimator';
import { AnimatedNumber, GlowingIndicatorDot } from './AnimatedNumber';
import { ArrowIcon } from './Icons';
import { useLanguageSwitch } from './LanguageRouter';

interface RentalCostEstimatorPanelProps {
  evaluation: CraneEvaluation;
  inputs: RentalEstimateInputs;
  estimate: RentalEstimateBreakdown;
  bookingLink: string;
  onChange: (next: RentalEstimateInputs) => void;
}

const DURATION_UNITS: RentalDurationUnit[] = ['day', 'week', 'month'];
const CURRENCIES: EstimateCurrency[] = ['EGP', 'USD'];

export const RentalCostEstimatorPanel: React.FC<RentalCostEstimatorPanelProps> = ({
  evaluation,
  inputs,
  estimate,
  bookingLink,
  onChange,
}) => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const isRtl = currentLang === 'ar';

  const limit = DURATION_LIMITS[inputs.durationUnit];

  const update = <K extends keyof RentalEstimateInputs>(
    key: K,
    value: RentalEstimateInputs[K]
  ) => {
    onChange({ ...inputs, [key]: value });
  };

  const handleUnitChange = (unit: RentalDurationUnit) => {
    const nextLimit = DURATION_LIMITS[unit];
    onChange({
      ...inputs,
      durationUnit: unit,
      durationCount: nextLimit.defaultCount,
    });
  };

  const handleCountInput = (raw: string) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    update(
      'durationCount',
      Math.min(limit.max, Math.max(limit.min, Math.round(parsed)))
    );
  };

  const fmt = (value: number) =>
    formatEstimateCurrency(value, estimate.currency, currentLang);

  const addons: Array<{
    key: 'includeOperator' | 'includeRiggingCrew' | 'includeLiftingPlan' | 'includeNightWork';
    label: string;
    note: string;
    active: boolean;
  }> = [
    {
      key: 'includeOperator',
      label: t('calculator.rental.addons.operator'),
      note: inputs.includeOperator
        ? t('calculator.rental.includedNote')
        : t('calculator.rental.dryLeaseNote'),
      active: inputs.includeOperator,
    },
    {
      key: 'includeRiggingCrew',
      label: t('calculator.rental.addons.riggingCrew'),
      note: t('calculator.rental.addons.riggingCrewNote'),
      active: inputs.includeRiggingCrew,
    },
    {
      key: 'includeLiftingPlan',
      label: t('calculator.rental.addons.liftingPlan'),
      note: t('calculator.rental.addons.liftingPlanNote'),
      active: inputs.includeLiftingPlan,
    },
    {
      key: 'includeNightWork',
      label: t('calculator.rental.addons.nightWork'),
      note: t('calculator.rental.addons.nightWorkNote'),
      active: inputs.includeNightWork,
    },
  ];

  const addonsTotal =
    estimate.riggingCrew + estimate.liftingPlan + estimate.nightSurcharge;

  return (
    <div
      id="rental-estimator"
      className="scroll-mt-24 border-t border-[var(--line)]/40 pt-8 space-y-6"
    >
      {/* Header + Currency Toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h3 className="text-lg sm:text-xl font-bold text-[var(--white)]">
            {t('calculator.rental.title')}
          </h3>
          <p className="text-xs text-neutral-300 leading-relaxed">
            {t('calculator.rental.subtitle', {
              model: `${evaluation.item.brand} ${evaluation.item.model}`,
              capacity: evaluation.item.capacity,
            })}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-neutral-400">
            {t('calculator.rental.currencyLabel')}
          </span>
          <div className="inline-flex border border-[var(--line)]/55">
            {CURRENCIES.map((cur) => {
              const active = inputs.currency === cur;
              return (
                <button
                  key={cur}
                  type="button"
                  onClick={() => update('currency', cur)}
                  className={`px-3.5 py-1.5 text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent-gold)] text-[var(--black)] font-semibold'
                      : 'text-neutral-300 hover:text-[var(--white)]'
                  }`}
                >
                  {cur}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split: Controls (7 cols) | Live Cost Breakdown Card (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Controls */}
        <div className="lg:col-span-7 space-y-6">
          {/* Duration Unit & Slider */}
          <div className="space-y-3 border-b border-[var(--line)]/30 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-neutral-200 me-1">
                  {t('calculator.rental.durationLabel')}
                </span>
                {DURATION_UNITS.map((unit) => {
                  const active = inputs.durationUnit === unit;
                  return (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => handleUnitChange(unit)}
                      className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[var(--accent-gold)] text-[var(--accent-gold)] bg-[var(--accent-gold)]/10'
                          : 'border-[var(--line)]/55 text-neutral-300 hover:border-[var(--white)]'
                      }`}
                    >
                      {t(`calculator.rental.units.${unit}`)}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2" dir="ltr">
                <input
                  id="rental-duration-count"
                  type="number"
                  min={limit.min}
                  max={limit.max}
                  step={1}
                  value={inputs.durationCount}
                  onChange={(e) => handleCountInput(e.target.value)}
                  className="w-16 bg-transparent border-b border-[var(--line)] focus:border-[var(--accent-gold)] focus-visible:outline-none text-end text-sm font-mono tabular-nums text-[var(--white)] py-1"
                  aria-label={t('calculator.rental.durationLabel')}
                />
                <span className="text-xs text-[var(--accent-gold)] whitespace-nowrap">
                  {t(`calculator.rental.unitsPlural.${inputs.durationUnit}`, {
                    count: inputs.durationCount,
                  })}
                </span>
              </div>
            </div>

            <input
              type="range"
              aria-label={t('calculator.rental.durationLabel')}
              min={limit.min}
              max={limit.max}
              step={1}
              value={inputs.durationCount}
              onChange={(e) => update('durationCount', Number(e.target.value))}
              className="w-full accent-[var(--accent-gold)] cursor-pointer"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400 tabular-nums">
              <span>
                {t('calculator.rental.billableDays', {
                  days: estimate.billableDays,
                })}
              </span>
              {estimate.discountPct > 0 ? (
                <span className="text-[var(--accent-gold)] font-medium">
                  {t('calculator.rental.discountApplied', {
                    pct: estimate.discountPct,
                  })}
                </span>
              ) : (
                <span>{t('calculator.rental.discountHint')}</span>
              )}
            </div>
          </div>

          {/* Shift Schedule + Project Region */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-b border-[var(--line)]/30 pb-6">
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-neutral-200">
                {t('calculator.rental.shiftLabel')}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SHIFT_OPTIONS.map((shift) => {
                  const active = inputs.shiftType === shift.id;
                  return (
                    <button
                      key={shift.id}
                      type="button"
                      onClick={() => update('shiftType', shift.id as ShiftScheduleId)}
                      className={`px-2 py-2.5 border text-center transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-gold)] text-[var(--accent-gold)] bg-[var(--accent-gold)]/10'
                          : 'border-[var(--line)]/50 text-neutral-300 hover:border-[var(--white)]'
                      }`}
                    >
                      <div className="text-xs font-semibold tabular-nums" dir="ltr">
                        {shift.hours}h
                      </div>
                      <div className="text-[11px] text-neutral-400 mt-0.5 truncate">
                        {t(`calculator.rental.shifts.${shift.id}`)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <label
                htmlFor="rental-region-select"
                className="block text-xs font-medium text-neutral-200"
              >
                {t('calculator.rental.regionLabel')}
              </label>
              <select
                id="rental-region-select"
                value={inputs.region}
                onChange={(e) =>
                  update('region', e.target.value as ProjectRegionId)
                }
                className="w-full bg-[var(--panel-dark)] border border-[var(--line)]/60 focus:border-[var(--accent-gold)] focus-visible:outline-none px-3 py-2.5 text-xs text-[var(--white)] cursor-pointer"
              >
                {REGION_OPTIONS.map((reg) => (
                  <option key={reg.id} value={reg.id}>
                    {t(`calculator.rental.regions.${reg.id}`)} ({reg.approxKm})
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2 text-[11px] text-neutral-400 tabular-nums">
                <Truck size={13} className="text-[var(--accent-gold)] shrink-0" aria-hidden="true" />
                <span>
                  {estimate.isSelfPropelled
                    ? t('calculator.rental.mobNoteSelfPropelled', {
                        count: estimate.trailerLoads,
                      })
                    : t('calculator.rental.mobNoteLowboy', {
                        count: estimate.trailerLoads,
                      })}
                </span>
              </div>
            </div>
          </div>

          {/* Add-On Services */}
          <div className="space-y-3">
            <div className="text-xs font-medium text-neutral-200">
              {t('calculator.rental.addonsTitle')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {addons.map((addon) => (
                <button
                  key={addon.key}
                  type="button"
                  role="checkbox"
                  aria-checked={addon.active}
                  onClick={() => update(addon.key, !addon.active)}
                  className={`flex items-start gap-3 p-3 border text-start transition-colors cursor-pointer ${
                    addon.active
                      ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/10'
                      : 'border-[var(--line)]/45 hover:border-[var(--white)]'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-4 h-4 shrink-0 border inline-flex items-center justify-center ${
                      addon.active
                        ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--black)]'
                        : 'border-[var(--line)]'
                    }`}
                  >
                    {addon.active && <Check size={11} strokeWidth={3} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 space-y-0.5">
                    <span className="block text-xs font-medium text-[var(--white)]">
                      {addon.label}
                    </span>
                    <span className="block text-[11px] text-neutral-400 leading-snug">
                      {addon.note}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Cost Breakdown Ledger */}
        <div className="relative lg:col-span-5 border border-[var(--line)]/50 bg-[var(--surface-cad)] p-5 sm:p-6 flex flex-col justify-between gap-6">
          <span
            aria-hidden="true"
            key={`${evaluation.item.id}-${estimate.currency}-${estimate.subtotal}`}
            className="pointer-events-none absolute inset-0 ec-calc-card-pulse-gold"
          />
          <div className="relative space-y-5">
            {/* Estimated Total Range */}
            <div className="space-y-1.5 border-b border-[var(--line)]/35 pb-4">
              <div className="flex items-center justify-between gap-2 text-xs text-neutral-400">
                <span className="inline-flex items-center gap-2">
                  <GlowingIndicatorDot tone="gold" className="w-1.5 h-1.5" />
                  <span>{t('calculator.rental.totalEstimateLabel')}</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums" dir="ltr">
                  ±10%
                </span>
              </div>
              <div
                className="text-2xl sm:text-[26px] font-bold text-[var(--accent-gold)] font-mono tabular-nums tracking-tight"
                dir="ltr"
              >
                <AnimatedNumber
                  value={estimate.rangeLow}
                  format={fmt}
                  glowTone="gold"
                />{' '}
                –{' '}
                <AnimatedNumber
                  value={estimate.rangeHigh}
                  format={fmt}
                  glowTone="gold"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-300 tabular-nums pt-1">
                <span>{t('calculator.rental.effectiveDailyLabel')}</span>
                <span className="font-mono font-semibold text-[var(--white)]" dir="ltr">
                  <AnimatedNumber
                    value={estimate.effectiveDailyRate}
                    format={fmt}
                    glowTone="gold"
                  />{' '}
                  / {t('calculator.rental.dayUnitShort')}
                </span>
              </div>
            </div>

            {/* Stacked Horizontal Cost Share Bar */}
            <div className="space-y-2">
              <div
                className="relative flex h-2.5 w-full overflow-hidden bg-[var(--line)]/20 ec-meter-shimmer"
                dir="ltr"
                role="img"
                aria-label={t('calculator.rental.breakdownTitle')}
              >
                <div
                  className="bg-[var(--accent-gold)] ec-meter-glow-gold transition-all duration-500 ease-out"
                  style={{ width: `${estimate.shares.rentalPct}%` }}
                />
                {estimate.shares.shiftPct > 0 && (
                  <div
                    className="bg-amber-300/80 transition-all duration-500 ease-out"
                    style={{ width: `${estimate.shares.shiftPct}%` }}
                  />
                )}
                <div
                  className="bg-sky-400/80 transition-all duration-500 ease-out"
                  style={{ width: `${estimate.shares.mobilizationPct}%` }}
                />
                {estimate.shares.addonsPct > 0 && (
                  <div
                    className="bg-neutral-400 transition-all duration-500 ease-out"
                    style={{ width: `${estimate.shares.addonsPct}%` }}
                  />
                )}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-neutral-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-[var(--accent-gold)]" />
                  {t('calculator.rental.legend.rental')}
                </span>
                {estimate.shares.shiftPct > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 bg-amber-300/80" />
                    {t('calculator.rental.legend.shift')}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-sky-400/80" />
                  {t('calculator.rental.legend.mob')}
                </span>
                {addonsTotal > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 bg-neutral-400" />
                    {t('calculator.rental.legend.addons')}
                  </span>
                )}
              </div>
            </div>

            {/* Itemized Table */}
            <div className="divide-y divide-[var(--line)]/25 border-t border-[var(--line)]/30 text-xs tabular-nums">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-neutral-300">
                  {t('calculator.rental.lines.baseRental', {
                    days: estimate.billableDays,
                  })}
                </span>
                <span className="font-mono text-[var(--white)] shrink-0" dir="ltr">
                  <AnimatedNumber value={estimate.baseRental} format={fmt} />
                </span>
              </div>

              {estimate.shiftAdjustment > 0 && (
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-neutral-300">
                    {t('calculator.rental.lines.shiftAdjustment')}
                  </span>
                  <span className="font-mono text-[var(--white)] shrink-0" dir="ltr">
                    +<AnimatedNumber value={estimate.shiftAdjustment} format={fmt} />
                  </span>
                </div>
              )}

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-neutral-300">
                  {t('calculator.rental.lines.mobilization', {
                    count: estimate.trailerLoads,
                  })}
                </span>
                <span className="font-mono text-[var(--white)] shrink-0" dir="ltr">
                  <AnimatedNumber value={estimate.mobilization} format={fmt} />
                </span>
              </div>

              {estimate.riggingCrew > 0 && (
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-neutral-300">
                    {t('calculator.rental.lines.riggingCrew')}
                  </span>
                  <span className="font-mono text-[var(--white)] shrink-0" dir="ltr">
                    <AnimatedNumber value={estimate.riggingCrew} format={fmt} />
                  </span>
                </div>
              )}

              {estimate.liftingPlan > 0 && (
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-neutral-300">
                    {t('calculator.rental.lines.liftingPlan')}
                  </span>
                  <span className="font-mono text-[var(--white)] shrink-0" dir="ltr">
                    <AnimatedNumber value={estimate.liftingPlan} format={fmt} />
                  </span>
                </div>
              )}

              {estimate.nightSurcharge > 0 && (
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-neutral-300">
                    {t('calculator.rental.lines.nightSurcharge')}
                  </span>
                  <span className="font-mono text-[var(--white)] shrink-0" dir="ltr">
                    <AnimatedNumber value={estimate.nightSurcharge} format={fmt} />
                  </span>
                </div>
              )}

              <div className="pt-3 flex items-center justify-between gap-3 font-semibold">
                <span className="text-[var(--white)]">
                  {t('calculator.rental.lines.midpoint')}
                </span>
                <span className="font-mono text-[var(--accent-gold)] shrink-0" dir="ltr">
                  <AnimatedNumber
                    value={estimate.subtotal}
                    format={fmt}
                    glowTone="gold"
                  />
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <Link
              to={bookingLink}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 bg-[var(--accent-gold)] text-[var(--black)] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <span>{t('calculator.rental.requestQuoteCta')}</span>
              <ArrowIcon direction="end" isRtl={isRtl} size={14} />
            </Link>

            <p className="text-[11px] text-neutral-400 leading-relaxed">
              {t('calculator.rental.disclaimer')}
              {estimate.currency === 'USD' && (
                <>
                  {' '}
                  {t('calculator.rental.fxNote', { rate: INDICATIVE_EGP_PER_USD })}
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
