import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, RotateCcw, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  LIFT_PRESETS,
  evaluateFleetForLift,
  type CraneEvaluation,
  type FitStatus,
  type LiftPreset,
} from '../lib/liftCalculator';
import {
  generateSavedConfigId,
  loadFavoriteCraneIds,
  loadLastInputs,
  loadSavedConfigs,
  persistFavoriteCraneIds,
  persistLastInputs,
  persistSavedConfigs,
  type SavedLiftConfig,
} from '../lib/liftStorage';
import type { FleetItem } from '../lib/types';
import { AnimatedNumber, GlowingIndicatorDot } from './AnimatedNumber';
import { ArrowIcon } from './Icons';
import { useLanguageSwitch } from './LanguageRouter';
import { LiftSchematicDiagram } from './LiftSchematicDiagram';
import { OutriggerPressurePanel } from './OutriggerPressurePanel';
import { SavedLiftConfigs } from './SavedLiftConfigs';

interface LiftCalculatorProps {
  fleetItems: FleetItem[];
}

const DEFAULT_PRESET: LiftPreset = LIFT_PRESETS[1]; // Bridge Girder (85t @ 20m, 44m height)

const ALLOWANCE_OPTIONS = [
  { value: 0, key: 'net' },
  { value: 0.1, key: 'standard' },
  { value: 0.2, key: 'heavy' },
] as const;

export const LiftCalculator: React.FC<LiftCalculatorProps> = ({ fleetItems }) => {
  const { t } = useTranslation();
  const { currentLang, localizedPath } = useLanguageSwitch();
  const isRtl = currentLang === 'ar';

  const initialInputs = useMemo(() => loadLastInputs(), []);

  const [loadWeightT, setLoadWeightT] = useState<number>(
    initialInputs?.loadWeightT ?? DEFAULT_PRESET.loadWeightT
  );
  const [radiusM, setRadiusM] = useState<number>(
    initialInputs?.radiusM ?? DEFAULT_PRESET.radiusM
  );
  const [boomHeightM, setBoomHeightM] = useState<number>(
    initialInputs?.boomHeightM ?? DEFAULT_PRESET.boomHeightM
  );
  const [riggingAllowance, setRiggingAllowance] = useState<number>(
    initialInputs?.riggingAllowance ?? DEFAULT_PRESET.riggingAllowance
  );
  const [activePresetId, setActivePresetId] = useState<LiftPreset['id'] | 'custom'>(
    initialInputs ? 'custom' : DEFAULT_PRESET.id
  );
  const [inspectedCraneId, setInspectedCraneId] = useState<string | null>(null);

  const [savedConfigs, setSavedConfigs] = useState<SavedLiftConfig[]>(() =>
    loadSavedConfigs()
  );
  const [favoriteCraneIds, setFavoriteCraneIds] = useState<string[]>(() =>
    loadFavoriteCraneIds()
  );
  const [activeConfigId, setActiveConfigId] = useState<string | null>(null);

  const [showSaveForm, setShowSaveForm] = useState(false);
  const [configName, setConfigName] = useState('');
  const [saveNotice, setSaveNotice] = useState('');

  useEffect(() => {
    persistLastInputs({
      loadWeightT,
      radiusM,
      boomHeightM,
      riggingAllowance,
    });
  }, [loadWeightT, radiusM, boomHeightM, riggingAllowance]);

  useEffect(() => {
    persistSavedConfigs(savedConfigs);
  }, [savedConfigs]);

  useEffect(() => {
    persistFavoriteCraneIds(favoriteCraneIds);
  }, [favoriteCraneIds]);

  useEffect(() => {
    if (!saveNotice) return;
    const timer = window.setTimeout(() => setSaveNotice(''), 2600);
    return () => window.clearTimeout(timer);
  }, [saveNotice]);

  const recommendation = useMemo(
    () =>
      evaluateFleetForLift(fleetItems, {
        loadWeightT,
        radiusM,
        boomHeightM,
        riggingAllowance,
      }),
    [fleetItems, loadWeightT, radiusM, boomHeightM, riggingAllowance]
  );

  const applyPreset = (preset: LiftPreset) => {
    setLoadWeightT(preset.loadWeightT);
    setRadiusM(preset.radiusM);
    setBoomHeightM(preset.boomHeightM);
    setRiggingAllowance(preset.riggingAllowance);
    setActivePresetId(preset.id);
    setActiveConfigId(null);
    setInspectedCraneId(null);
  };

  const handleReset = () => applyPreset(DEFAULT_PRESET);

  const clampAndSet = (
    raw: string,
    min: number,
    max: number,
    setter: (v: number) => void
  ) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    setActivePresetId('custom');
    setActiveConfigId(null);
    setInspectedCraneId(null);
    setter(Math.min(max, Math.max(min, parsed)));
  };

  const primaryRecommendation: CraneEvaluation | null =
    recommendation.recommended ?? recommendation.closestMatch;

  const inspectedEval = inspectedCraneId
    ? recommendation.allEvaluations.find((ev) => ev.item.id === inspectedCraneId) ?? null
    : null;

  const featured: CraneEvaluation | null = inspectedEval ?? primaryRecommendation;
  const isInspectingAlternative = Boolean(
    inspectedEval &&
      primaryRecommendation &&
      inspectedEval.item.id !== primaryRecommendation.item.id
  );

  const isFeaturedCraneFavorite = Boolean(
    featured && favoriteCraneIds.includes(featured.item.id)
  );

  const toggleCraneFavorite = (craneId: string) => {
    setFavoriteCraneIds((prev) =>
      prev.includes(craneId)
        ? prev.filter((id) => id !== craneId)
        : [craneId, ...prev]
    );
  };

  const handleOpenSaveForm = () => {
    const suggested = featured
      ? `${featured.item.brand} ${featured.item.model} · ${loadWeightT}t @ ${radiusM}m`
      : `${loadWeightT}t @ ${radiusM}m / H ${boomHeightM}m`;
    setConfigName(suggested);
    setShowSaveForm(true);
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed =
      configName.trim().slice(0, 80) || `${loadWeightT}t @ ${radiusM}m`;
    const newConfig: SavedLiftConfig = {
      id: generateSavedConfigId(),
      name: trimmed,
      loadWeightT,
      radiusM,
      boomHeightM,
      riggingAllowance,
      craneId: featured?.item.id,
      craneLabel: featured
        ? `${featured.item.brand} ${featured.item.model} (${featured.item.capacity})`
        : undefined,
      isFavorite: false,
      createdAtMs: Date.now(),
    };
    setSavedConfigs((prev) => [newConfig, ...prev]);
    setActiveConfigId(newConfig.id);
    setShowSaveForm(false);
    setConfigName('');
    setSaveNotice(t('calculator.saved.savedSuccess'));
  };

  const handleLoadConfig = (cfg: SavedLiftConfig) => {
    setLoadWeightT(cfg.loadWeightT);
    setRadiusM(cfg.radiusM);
    setBoomHeightM(cfg.boomHeightM);
    setRiggingAllowance(cfg.riggingAllowance);
    setActivePresetId('custom');
    setActiveConfigId(cfg.id);
    if (cfg.craneId && fleetItems.some((item) => item.id === cfg.craneId)) {
      setInspectedCraneId(cfg.craneId);
    } else {
      setInspectedCraneId(null);
    }
    document
      .getElementById('calculator')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleToggleConfigFavorite = (id: string) => {
    setSavedConfigs((prev) =>
      prev.map((cfg) =>
        cfg.id === id ? { ...cfg, isFavorite: !cfg.isFavorite } : cfg
      )
    );
  };

  const handleDeleteConfig = (id: string) => {
    setSavedConfigs((prev) => prev.filter((cfg) => cfg.id !== id));
    if (activeConfigId === id) setActiveConfigId(null);
  };

  const handlePreviewFavoriteCrane = (craneId: string) => {
    setInspectedCraneId(craneId);
    document
      .getElementById('calculator')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const getFitLabel = (status: FitStatus): string =>
    t(`calculator.status.${status}`);

  const buildBookingLink = (craneId: string) => {
    const params = new URLSearchParams({
      crane: craneId,
      weight: String(Math.round(recommendation.geometry.grossLoadT * 10) / 10),
      height: String(boomHeightM),
      radius: String(radiusM),
    });
    return localizedPath(`/contact?${params.toString()}#book`);
  };

  if (fleetItems.length === 0) {
    return null;
  }

  return (
    <section
      id="calculator"
      aria-labelledby="lift-calculator-heading"
      className="scroll-mt-24 px-6 sm:px-10 lg:px-14 py-12 space-y-8"
    >
      {/* Section Heading + Scenario Presets */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[var(--line)]/40 pb-6">
        <div className="space-y-2 max-w-2xl">
          <h2
            id="lift-calculator-heading"
            className="text-2xl sm:text-3xl font-bold text-[var(--white)] [text-wrap:balance]"
          >
            {t('calculator.title')}
          </h2>
          <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
            {t('calculator.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-neutral-400 me-1">
            {t('calculator.presetsLabel')}
          </span>
          {LIFT_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  isActive
                    ? 'border-[var(--accent-gold)] text-[var(--accent-gold)] bg-[var(--accent-gold)]/10'
                    : 'border-[var(--line)]/60 text-neutral-300 hover:border-[var(--white)] hover:text-[var(--white)]'
                }`}
              >
                {t(`calculator.presets.${preset.id}`)}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleReset}
            aria-label={t('calculator.reset')}
            title={t('calculator.reset')}
            className="inline-flex items-center justify-center w-9 h-9 border border-[var(--line)]/60 text-neutral-300 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {/* Horizontal Lift Parameter Controls */}
      <div className="space-y-6 border-b border-[var(--line)]/40 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {/* Load Weight */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="calc-load-weight"
                className="text-xs font-medium text-neutral-200"
              >
                {t('calculator.inputs.loadWeight')}
              </label>
              <div className="flex items-center gap-1.5" dir="ltr">
                <input
                  id="calc-load-weight"
                  type="number"
                  min={1}
                  max={800}
                  step={1}
                  value={loadWeightT}
                  onChange={(e) =>
                    clampAndSet(e.target.value, 1, 800, setLoadWeightT)
                  }
                  className="w-20 bg-transparent border-b border-[var(--line)] focus:border-[var(--accent-gold)] focus-visible:outline-none text-end text-sm font-mono tabular-nums text-[var(--white)] py-1"
                />
                <span className="text-xs text-[var(--accent-gold)] font-mono">t</span>
              </div>
            </div>
            <input
              type="range"
              aria-label={t('calculator.inputs.loadWeight')}
              min={1}
              max={600}
              step={1}
              value={Math.min(600, loadWeightT)}
              onChange={(e) => {
                setActivePresetId('custom');
                setActiveConfigId(null);
                setInspectedCraneId(null);
                setLoadWeightT(Number(e.target.value));
              }}
              className="w-full accent-[var(--accent-gold)] cursor-pointer"
            />
            <div
              className="flex justify-between text-[11px] text-neutral-500 font-mono tabular-nums"
              dir="ltr"
            >
              <span>1 t</span>
              <span>300 t</span>
              <span>600 t</span>
            </div>
          </div>

          {/* Working Radius */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="calc-radius"
                className="text-xs font-medium text-neutral-200"
              >
                {t('calculator.inputs.radius')}
              </label>
              <div className="flex items-center gap-1.5" dir="ltr">
                <input
                  id="calc-radius"
                  type="number"
                  min={4}
                  max={85}
                  step={1}
                  value={radiusM}
                  onChange={(e) => clampAndSet(e.target.value, 4, 85, setRadiusM)}
                  className="w-20 bg-transparent border-b border-[var(--line)] focus:border-[var(--accent-gold)] focus-visible:outline-none text-end text-sm font-mono tabular-nums text-[var(--white)] py-1"
                />
                <span className="text-xs text-[var(--accent-gold)] font-mono">m</span>
              </div>
            </div>
            <input
              type="range"
              aria-label={t('calculator.inputs.radius')}
              min={4}
              max={84}
              step={1}
              value={Math.min(84, radiusM)}
              onChange={(e) => {
                setActivePresetId('custom');
                setActiveConfigId(null);
                setInspectedCraneId(null);
                setRadiusM(Number(e.target.value));
              }}
              className="w-full accent-[var(--accent-gold)] cursor-pointer"
            />
            <div
              className="flex justify-between text-[11px] text-neutral-500 font-mono tabular-nums"
              dir="ltr"
            >
              <span>4 m</span>
              <span>44 m</span>
              <span>84 m</span>
            </div>
          </div>

          {/* Boom / Hook Height */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="calc-boom-height"
                className="text-xs font-medium text-neutral-200"
              >
                {t('calculator.inputs.boomHeight')}
              </label>
              <div className="flex items-center gap-1.5" dir="ltr">
                <input
                  id="calc-boom-height"
                  type="number"
                  min={8}
                  max={120}
                  step={1}
                  value={boomHeightM}
                  onChange={(e) =>
                    clampAndSet(e.target.value, 8, 120, setBoomHeightM)
                  }
                  className="w-20 bg-transparent border-b border-[var(--line)] focus:border-[var(--accent-gold)] focus-visible:outline-none text-end text-sm font-mono tabular-nums text-[var(--white)] py-1"
                />
                <span className="text-xs text-[var(--accent-gold)] font-mono">m</span>
              </div>
            </div>
            <input
              type="range"
              aria-label={t('calculator.inputs.boomHeight')}
              min={8}
              max={114}
              step={1}
              value={Math.min(114, boomHeightM)}
              onChange={(e) => {
                setActivePresetId('custom');
                setActiveConfigId(null);
                setInspectedCraneId(null);
                setBoomHeightM(Number(e.target.value));
              }}
              className="w-full accent-[var(--accent-gold)] cursor-pointer"
            />
            <div
              className="flex justify-between text-[11px] text-neutral-500 font-mono tabular-nums"
              dir="ltr"
            >
              <span>8 m</span>
              <span>60 m</span>
              <span>114 m</span>
            </div>
          </div>
        </div>

        {/* Rigging Margin + Derived Lift Geometry Summary */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-neutral-300 me-2">
              {t('calculator.inputs.allowance')}
            </span>
            {ALLOWANCE_OPTIONS.map((opt) => {
              const selected = riggingAllowance === opt.value;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setActivePresetId('custom');
                    setActiveConfigId(null);
                    setInspectedCraneId(null);
                    setRiggingAllowance(opt.value);
                  }}
                  className={`px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap border tabular-nums ${
                    selected
                      ? 'border-[var(--accent-gold)] text-[var(--accent-gold)] bg-[var(--accent-gold)]/10'
                      : 'border-[var(--line)]/50 text-neutral-300 hover:border-[var(--white)]'
                  }`}
                >
                  {t(`calculator.allowanceOptions.${opt.key}`)}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-6 sm:gap-10 shrink-0">
            <div className="space-y-0.5">
              <div className="text-[11px] text-neutral-400">
                {t('calculator.metrics.grossLoad')}
              </div>
              <div
                className="text-base sm:text-lg font-bold text-[var(--white)] font-mono tabular-nums"
                dir="ltr"
              >
                <AnimatedNumber
                  value={recommendation.geometry.grossLoadT}
                  decimals={1}
                  suffix=" t"
                  glowTone="gold"
                />
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="text-[11px] text-neutral-400">
                {t('calculator.metrics.minBoom')}
              </div>
              <div
                className="text-base sm:text-lg font-bold text-[var(--white)] font-mono tabular-nums"
                dir="ltr"
              >
                <AnimatedNumber
                  value={recommendation.geometry.requiredBoomLengthM}
                  decimals={1}
                  suffix=" m"
                  glowTone="gold"
                />
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="text-[11px] text-neutral-400">
                {t('calculator.metrics.boomAngle')}
              </div>
              <div
                className="text-base sm:text-lg font-bold text-[var(--white)] font-mono tabular-nums"
                dir="ltr"
              >
                <AnimatedNumber
                  value={recommendation.geometry.boomAngleDeg}
                  decimals={1}
                  suffix="°"
                  glowTone="gold"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Showcase: Recommended Crane Model (left) alongside Visual Schematic (right) */}
      {featured && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Recommended Crane Details */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-2 font-semibold ${
                    featured.isSuitable
                      ? featured.fitStatus === 'high-utilization'
                        ? 'text-amber-300'
                        : 'text-[var(--accent-gold)]'
                      : 'text-red-300'
                  }`}
                >
                  <GlowingIndicatorDot
                    tone={
                      !featured.isSuitable
                        ? 'danger'
                        : featured.fitStatus === 'high-utilization'
                          ? 'amber'
                          : 'gold'
                    }
                  />
                  <span>
                    {isInspectingAlternative
                      ? t('calculator.schematic.previewingLabel')
                      : recommendation.recommended
                        ? t('calculator.recommendedLabel')
                        : t('calculator.noSingleMatchTitle')}
                  </span>
                </span>
                <span className="text-neutral-400">
                  {getFitLabel(featured.fitStatus)}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-5 items-start">
                {featured.item.imageUrl && (
                  <img
                    src={featured.item.imageUrl}
                    alt={`${featured.item.brand} ${featured.item.model}`}
                    referrerPolicy="no-referrer"
                    className="w-full sm:w-28 aspect-[4/3] sm:aspect-[3/4] object-cover border border-[var(--line)]/50 shrink-0"
                  />
                )}
                <div className="space-y-3 flex-1 min-w-0">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className="text-2xl font-bold text-[var(--white)]"
                        dir="ltr"
                      >
                        {featured.item.brand} {featured.item.model}
                      </h3>
                      <button
                        type="button"
                        onClick={() => toggleCraneFavorite(featured.item.id)}
                        aria-label={
                          isFeaturedCraneFavorite
                            ? t('calculator.saved.unfavoriteCrane', {
                                model: `${featured.item.brand} ${featured.item.model}`,
                              })
                            : t('calculator.saved.favoriteCrane', {
                                model: `${featured.item.brand} ${featured.item.model}`,
                              })
                        }
                        title={
                          isFeaturedCraneFavorite
                            ? t('calculator.saved.unfavoriteCrane', {
                                model: `${featured.item.brand} ${featured.item.model}`,
                              })
                            : t('calculator.saved.favoriteCrane', {
                                model: `${featured.item.brand} ${featured.item.model}`,
                              })
                        }
                        className="inline-flex items-center justify-center w-9 h-9 border border-[var(--line)]/50 text-neutral-300 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer shrink-0"
                      >
                        <Star
                          size={15}
                          className={
                            isFeaturedCraneFavorite
                              ? 'text-[var(--accent-gold)] fill-[var(--accent-gold)]'
                              : ''
                          }
                        />
                      </button>
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-2 text-xs text-neutral-400 tabular-nums mt-1"
                      dir="ltr"
                    >
                      <span>
                        {t('calculator.maxRated', { cap: featured.item.capacity })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t('calculator.maxBoomSpec', {
                          len: featured.spec.maxBoomLengthM,
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t('calculator.maxRadiusSpec', {
                          rad: featured.spec.maxRadiusM,
                        })}
                      </span>
                    </div>
                  </div>

                  {!featured.isSuitable && (
                    <p className="text-xs text-neutral-300 leading-relaxed">
                      {t('calculator.noSingleMatchBody')}
                    </p>
                  )}

                  {/* Rated Capacity & Utilization Meter */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-neutral-300">
                        {t('calculator.metrics.estCapacityAtPoint')}
                      </span>
                      <span
                        className="font-mono font-semibold text-[var(--white)]"
                        dir="ltr"
                      >
                        <AnimatedNumber
                          value={featured.ratedCapacityAtLiftT}
                          decimals={1}
                          suffix=" t"
                          glowTone={featured.isSuitable ? 'gold' : 'danger'}
                        />
                      </span>
                    </div>

                    <div className="h-2 bg-[var(--line)]/25 overflow-hidden relative" dir="ltr">
                      <div
                        className={`relative h-full overflow-hidden ec-meter-shimmer transition-[transform,background-color,box-shadow] origin-left duration-500 ease-out ${
                          !featured.isSuitable
                            ? 'bg-red-400 ec-meter-glow-danger'
                            : featured.fitStatus === 'high-utilization'
                              ? 'bg-amber-400 ec-meter-glow-amber'
                              : 'bg-[var(--accent-gold)] ec-meter-glow-gold'
                        }`}
                        style={{
                          transform: `scaleX(${Math.min(
                            1,
                            Number.isFinite(featured.utilizationPct)
                              ? featured.utilizationPct / 100
                              : 1
                          )})`,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-neutral-400 tabular-nums gap-2">
                      <span>
                        {t('calculator.metrics.utilization')}:{' '}
                        <span className="font-mono text-neutral-200" dir="ltr">
                          <AnimatedNumber
                            value={featured.utilizationPct}
                            decimals={0}
                            suffix="%"
                            glowTone={featured.isSuitable ? 'gold' : 'danger'}
                          />
                        </span>
                      </span>
                      {featured.isSuitable ? (
                        <span>
                          {t('calculator.metrics.headroom')}:{' '}
                          <span
                            className="font-mono text-[var(--accent-gold)]"
                            dir="ltr"
                          >
                            <AnimatedNumber
                              value={featured.marginT}
                              decimals={1}
                              prefix="+"
                              suffix=" t"
                              glowTone="gold"
                            />
                          </span>
                        </span>
                      ) : (
                        <span className="text-red-300">
                          {featured.issues
                            .map((issue) => t(`calculator.issues.${issue}`))
                            .join(' · ')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Primary Quote Action + Save Configuration Trigger */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to={buildBookingLink(featured.item.id)}
                    className="inline-flex items-center gap-3 px-6 py-3 border border-[var(--accent-gold)] text-xs font-medium text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[var(--black)] transition-colors whitespace-nowrap"
                  >
                    <span>
                      {featured.isSuitable
                        ? t('calculator.requestRecommended')
                        : t('calculator.requestCustomPlan')}
                    </span>
                    <ArrowIcon direction="end" isRtl={isRtl} size={14} />
                  </Link>

                  <button
                    type="button"
                    onClick={handleOpenSaveForm}
                    className="inline-flex items-center gap-2 px-4 py-3 border border-[var(--line)]/60 text-xs text-neutral-200 hover:border-[var(--white)] hover:text-[var(--white)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Bookmark size={14} aria-hidden="true" />
                    <span>{t('calculator.saved.saveTrigger')}</span>
                  </button>
                </div>

                {showSaveForm && (
                  <form
                    onSubmit={handleSaveConfig}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1"
                  >
                    <label htmlFor="save-lift-name" className="sr-only">
                      {t('calculator.saved.nameLabel')}
                    </label>
                    <input
                      id="save-lift-name"
                      type="text"
                      maxLength={80}
                      autoFocus
                      value={configName}
                      onChange={(e) => setConfigName(e.target.value)}
                      placeholder={t('calculator.saved.namePlaceholder')}
                      className="flex-1 min-w-[180px] bg-transparent border-b border-[var(--accent-gold)] py-2 text-xs text-[var(--white)] placeholder:text-neutral-500 focus-visible:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-medium bg-[var(--accent-gold)] text-[var(--black)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {t('calculator.saved.saveBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSaveForm(false)}
                      className="px-3 py-2 text-xs text-neutral-400 hover:text-[var(--white)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {t('calculator.saved.cancelBtn')}
                    </button>
                  </form>
                )}

                {saveNotice && (
                  <p
                    role="status"
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-gold)]"
                  >
                    <Check size={13} aria-hidden="true" />
                    <span>{saveNotice}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Alternative Suitable Models (clickable to compare schematics or favorite) */}
            {recommendation.alternatives.length > 0 && (
              <div className="pt-5 border-t border-[var(--line)]/35 space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-xs font-semibold text-neutral-300">
                    {t('calculator.alternativesTitle')}
                  </h4>
                  <span className="text-[11px] text-neutral-500">
                    {t('calculator.schematic.compareHint')}
                  </span>
                </div>
                <div className="divide-y divide-[var(--line)]/25">
                  {recommendation.alternatives.map((alt) => {
                    const isSelected = featured.item.id === alt.item.id;
                    const isFav = favoriteCraneIds.includes(alt.item.id);
                    return (
                      <div
                        key={alt.item.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedCraneId(isSelected ? null : alt.item.id)
                          }
                          className={`min-w-0 flex-1 text-start cursor-pointer transition-colors ${
                            isSelected
                              ? 'text-[var(--accent-gold)]'
                              : 'text-[var(--white)] hover:text-[var(--accent-gold)]'
                          }`}
                        >
                          <div className="font-semibold truncate" dir="ltr">
                            {alt.item.brand} {alt.item.model}
                          </div>
                          <div
                            className="text-[11px] text-neutral-400 tabular-nums"
                            dir="ltr"
                          >
                            {alt.item.capacity} · {alt.ratedCapacityAtLiftT.toFixed(1)} t @{' '}
                            {radiusM}m · {alt.utilizationPct.toFixed(0)}%
                          </div>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleCraneFavorite(alt.item.id)}
                            aria-label={
                              isFav
                                ? t('calculator.saved.unfavoriteCrane', {
                                    model: `${alt.item.brand} ${alt.item.model}`,
                                  })
                                : t('calculator.saved.favoriteCrane', {
                                    model: `${alt.item.brand} ${alt.item.model}`,
                                  })
                            }
                            className="inline-flex items-center justify-center w-8 h-8 text-neutral-400 hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
                          >
                            <Star
                              size={13}
                              className={
                                isFav
                                  ? 'text-[var(--accent-gold)] fill-[var(--accent-gold)]'
                                  : ''
                              }
                            />
                          </button>
                          <Link
                            to={buildBookingLink(alt.item.id)}
                            className="inline-flex items-center gap-1.5 text-[var(--accent-gold)] hover:underline whitespace-nowrap"
                          >
                            <span>{t('fleet.bookModel')}</span>
                            <ArrowIcon direction="end" isRtl={isRtl} size={12} />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Alongside CAD-Style Visual Radius & Boom Height Schematic */}
          <div className="lg:col-span-7">
            <LiftSchematicDiagram
              evaluation={featured}
              radiusM={radiusM}
              boomHeightM={boomHeightM}
              requiredBoomLengthM={recommendation.geometry.requiredBoomLengthM}
              boomAngleDeg={recommendation.geometry.boomAngleDeg}
              grossLoadT={recommendation.geometry.grossLoadT}
              isWithinEnvelope={featured.isSuitable}
              isInspectingAlternative={isInspectingAlternative}
              onResetToRecommended={() => setInspectedCraneId(null)}
            />
          </div>
        </div>
      )}

      {/* Ground Bearing Pressure & Outrigger / Mat Sizing */}
      {featured && (
        <OutriggerPressurePanel
          evaluation={featured}
          geometry={recommendation.geometry}
          radiusM={radiusM}
        />
      )}

      {/* Saved Custom Lift Parameters & Favorite Cranes */}
      <SavedLiftConfigs
        configs={savedConfigs}
        favoriteCraneIds={favoriteCraneIds}
        fleetItems={fleetItems}
        activeConfigId={activeConfigId}
        onLoadConfig={handleLoadConfig}
        onToggleConfigFavorite={handleToggleConfigFavorite}
        onDeleteConfig={handleDeleteConfig}
        onPreviewFavoriteCrane={handlePreviewFavoriteCrane}
        onToggleCraneFavorite={toggleCraneFavorite}
      />

      {/* Engineering Disclaimer */}
      <p className="text-[11px] text-neutral-400 leading-relaxed border-t border-[var(--line)]/35 pt-4">
        {t('calculator.disclaimer')}
      </p>
    </section>
  );
};
