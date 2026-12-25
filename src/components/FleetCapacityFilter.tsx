import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface CapacityRange {
  min: number;
  max: number;
}

/**
 * Parses tonnage strings like "800T", "650/800T", "250/300T", or "150 t"
 * into numeric min/max values in metric tonnes.
 */
export function parseCraneTonnage(capacity: string): CapacityRange | null {
  const matches = capacity.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const nums = matches.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return null;
  return {
    min: Math.min(...nums),
    max: Math.max(...nums),
  };
}

export function matchesTonnageRange(
  capacity: string,
  filterMin: number,
  filterMax: number
): boolean {
  const parsed = parseCraneTonnage(capacity);
  if (!parsed) return true;
  return parsed.max >= filterMin && parsed.min <= filterMax;
}

interface FleetCapacityFilterProps {
  boundsMin: number;
  boundsMax: number;
  valueMin: number;
  valueMax: number;
  onChange: (nextMin: number, nextMax: number) => void;
  onReset: () => void;
  scopeAll: boolean;
  onToggleScopeAll: (all: boolean) => void;
  matchedCount: number;
  totalInScope: number;
}

const STEP = 10;

export const FleetCapacityFilter: React.FC<FleetCapacityFilterProps> = ({
  boundsMin,
  boundsMax,
  valueMin,
  valueMax,
  onChange,
  onReset,
  scopeAll,
  onToggleScopeAll,
  matchedCount,
  totalInScope,
}) => {
  const { t } = useTranslation();

  const span = Math.max(STEP, boundsMax - boundsMin);
  const leftPct = Math.max(0, Math.min(100, ((valueMin - boundsMin) / span) * 100));
  const rightPct = Math.max(0, Math.min(100, ((valueMax - boundsMin) / span) * 100));
  const isFiltered = valueMin > boundsMin || valueMax < boundsMax;

  const presets: { id: string; label: string; min: number; max: number }[] = [
    {
      id: 'all',
      label: t('fleet.capacityFilter.presets.all'),
      min: boundsMin,
      max: boundsMax,
    },
    {
      id: 'light',
      label: '≤ 200T',
      min: boundsMin,
      max: Math.min(boundsMax, 200),
    },
    {
      id: 'mid',
      label: '200T – 400T',
      min: Math.max(boundsMin, 200),
      max: Math.min(boundsMax, 400),
    },
    {
      id: 'heavy',
      label: '400T – 600T',
      min: Math.max(boundsMin, 400),
      max: Math.min(boundsMax, 600),
    },
    {
      id: 'super',
      label: '600T+',
      min: Math.max(boundsMin, 600),
      max: boundsMax,
    },
  ];

  const handleMinChange = (raw: number) => {
    const nextMin = Math.min(Math.max(raw, boundsMin), valueMax - STEP);
    onChange(Math.round(nextMin / STEP) * STEP, valueMax);
  };

  const handleMaxChange = (raw: number) => {
    const nextMax = Math.max(Math.min(raw, boundsMax), valueMin + STEP);
    onChange(valueMin, Math.round(nextMax / STEP) * STEP);
  };

  return (
    <div className="border border-[var(--line)]/45 bg-[var(--black)]/45 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal
            size={15}
            className="text-[var(--accent-gold)] shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--white)]">
            {t('fleet.capacityFilter.title')}
          </span>
          <span
            dir="ltr"
            className="text-xs font-bold text-[var(--accent-gold)] tabular-nums"
          >
            {valueMin}T – {valueMax}T
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="text-neutral-400 tabular-nums">
            {t('fleet.capacityFilter.showingCount', {
              matched: matchedCount,
              total: totalInScope,
            })}
          </span>

          <div className="inline-flex border border-[var(--line)]/50">
            <button
              type="button"
              onClick={() => onToggleScopeAll(false)}
              className={`px-2.5 py-1 transition-colors cursor-pointer whitespace-nowrap ${
                !scopeAll
                  ? 'bg-[var(--accent-gold)] text-[#0D0D0B] font-semibold'
                  : 'text-neutral-300 hover:text-[var(--white)]'
              }`}
            >
              {t('fleet.capacityFilter.scopeCategory')}
            </button>
            <button
              type="button"
              onClick={() => onToggleScopeAll(true)}
              className={`px-2.5 py-1 transition-colors cursor-pointer whitespace-nowrap ${
                scopeAll
                  ? 'bg-[var(--accent-gold)] text-[#0D0D0B] font-semibold'
                  : 'text-neutral-300 hover:text-[var(--white)]'
              }`}
            >
              {t('fleet.capacityFilter.scopeAll')}
            </button>
          </div>

          {isFiltered && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-[var(--accent-gold)] hover:text-[var(--white)] transition-colors cursor-pointer"
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span>{t('fleet.capacityFilter.reset')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Dual-thumb dynamic range slider (always LTR so low->high reads consistently) */}
      <div className="space-y-2" dir="ltr">
        <div className="relative h-6 flex items-center">
          <div className="absolute inset-x-0 h-1.5 rounded-full bg-[var(--line)]/40" />
          <div
            className="absolute h-1.5 rounded-full bg-[var(--accent-gold)]"
            style={{
              left: `${leftPct}%`,
              width: `${Math.max(0, rightPct - leftPct)}%`,
            }}
          />
          <input
            type="range"
            aria-label={t('fleet.capacityFilter.minLabel')}
            min={boundsMin}
            max={boundsMax}
            step={STEP}
            value={valueMin}
            onChange={(e) => handleMinChange(Number(e.target.value))}
            className="ec-range-input absolute inset-x-0 w-full h-6 z-20 m-0"
          />
          <input
            type="range"
            aria-label={t('fleet.capacityFilter.maxLabel')}
            min={boundsMin}
            max={boundsMax}
            step={STEP}
            value={valueMax}
            onChange={(e) => handleMaxChange(Number(e.target.value))}
            className="ec-range-input absolute inset-x-0 w-full h-6 z-30 m-0"
          />
        </div>

        <div className="flex items-center justify-between text-[10px] text-neutral-400 tabular-nums">
          <span>{boundsMin}T</span>
          <span>{Math.round((boundsMin + boundsMax) / 2)}T</span>
          <span>{boundsMax}T</span>
        </div>
      </div>

      {/* Quick tonnage preset buttons */}
      <div className="flex flex-wrap items-center gap-1.5" dir="ltr">
        {presets.map((preset) => {
          const isActive =
            valueMin === preset.min && valueMax === preset.max;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.min, preset.max)}
              className={`px-2.5 py-1 border text-[11px] font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[#0D0D0B]'
                  : 'border-[var(--line)]/50 text-neutral-300 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
