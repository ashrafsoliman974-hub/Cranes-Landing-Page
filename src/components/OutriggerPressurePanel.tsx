import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  SAFETY_FACTOR_OPTIONS,
  SOIL_PRESETS,
  calculateGroundBearing,
  type SoilPresetId,
} from '../lib/groundBearing';
import type { CraneEvaluation, LiftGeometry } from '../lib/liftCalculator';
import { useTheme } from '../lib/theme';
import { AnimatedNumber, GlowingIndicatorDot } from './AnimatedNumber';

interface OutriggerPressurePanelProps {
  evaluation: CraneEvaluation;
  geometry: LiftGeometry;
  radiusM: number;
}

export const OutriggerPressurePanel: React.FC<OutriggerPressurePanelProps> = ({
  evaluation,
  geometry,
  radiusM,
}) => {
  const { t } = useTranslation();
  const [soilPreset, setSoilPreset] = useState<SoilPresetId>('medium-soil');
  const [customKpa, setCustomKpa] = useState<number>(150);
  const [safetyFactor, setSafetyFactor] = useState<number>(1.2);

  const allowableKpa =
    soilPreset === 'custom'
      ? customKpa
      : SOIL_PRESETS.find((p) => p.id === soilPreset)?.allowableKpa ?? 150;

  const result = useMemo(
    () =>
      calculateGroundBearing(
        evaluation,
        geometry,
        radiusM,
        allowableKpa,
        safetyFactor
      ),
    [evaluation, geometry, radiusM, allowableKpa, safetyFactor]
  );

  const { theme } = useTheme();
  const isLight = theme === 'light';
  const accentColor = result.basePassesSoil ? 'var(--cad-accent)' : 'var(--cad-danger)';
  const accentSoft = result.basePassesSoil
    ? isLight
      ? 'rgba(140, 103, 17, 0.14)'
      : 'rgba(220, 172, 63, 0.14)'
    : isLight
      ? 'rgba(185, 28, 28, 0.12)'
      : 'rgba(248, 113, 113, 0.16)';

  const isCrawler = result.supportType === 'crawler-tracks';

  return (
    <div className="border-t border-[var(--line)]/40 pt-8 space-y-6">
      {/* Header + Soil Presets */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <h3 className="text-lg sm:text-xl font-bold text-[var(--white)]">
            {t('calculator.ground.title')}
          </h3>
          <p className="text-xs text-neutral-300 leading-relaxed">
            {isCrawler
              ? t('calculator.ground.subtitleCrawler')
              : t('calculator.ground.subtitleOutrigger')}
          </p>
        </div>

        {/* Soil Condition Selector + Factor */}
        <div className="flex flex-wrap items-center gap-2">
          {SOIL_PRESETS.map((preset) => {
            const active = soilPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setSoilPreset(preset.id);
                  setCustomKpa(preset.allowableKpa);
                }}
                className={`px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap border tabular-nums ${
                  active
                    ? 'border-[var(--accent-gold)] text-[var(--accent-gold)] bg-[var(--accent-gold)]/10'
                    : 'border-[var(--line)]/55 text-neutral-300 hover:border-[var(--white)]'
                }`}
              >
                {t(`calculator.ground.soils.${preset.id}`)} ({preset.allowableKpa} kPa)
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Allowable Pressure & Safety Factor Bar */}
      <div className="flex flex-wrap items-center justify-between gap-6 border-y border-[var(--line)]/30 py-4">
        <div className="flex flex-wrap items-center gap-4">
          <label
            htmlFor="calc-soil-kpa"
            className="text-xs text-neutral-300 whitespace-nowrap"
          >
            {t('calculator.ground.allowableLabel')}
          </label>
          <div className="flex items-center gap-1.5" dir="ltr">
            <input
              id="calc-soil-kpa"
              type="number"
              min={20}
              max={1000}
              step={5}
              value={allowableKpa}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (!Number.isFinite(parsed)) return;
                setSoilPreset('custom');
                setCustomKpa(Math.min(1000, Math.max(20, parsed)));
              }}
              className="w-20 bg-transparent border-b border-[var(--line)] focus:border-[var(--accent-gold)] focus-visible:outline-none text-end text-sm font-mono tabular-nums text-[var(--white)] py-1"
            />
            <span className="text-xs text-[var(--accent-gold)] font-mono">
              kPa
            </span>
          </div>
          <span className="text-[11px] text-neutral-500 font-mono tabular-nums" dir="ltr">
            ≈ {(allowableKpa / 9.80665).toFixed(1)} t/m²
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-neutral-300 me-1">
            {t('calculator.ground.factorLabel')}
          </span>
          {SAFETY_FACTOR_OPTIONS.map((factor) => {
            const selected = safetyFactor === factor;
            return (
              <button
                key={factor}
                type="button"
                onClick={() => setSafetyFactor(factor)}
                className={`px-3 py-1.5 text-xs transition-colors cursor-pointer border font-mono tabular-nums whitespace-nowrap ${
                  selected
                    ? 'border-[var(--accent-gold)] text-[var(--accent-gold)] bg-[var(--accent-gold)]/10'
                    : 'border-[var(--line)]/50 text-neutral-300 hover:border-[var(--white)]'
                }`}
                dir="ltr"
              >
                {factor.toFixed(1)}×
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Ground Bearing Split: KPI Metrics & Pad Table | Plan-View Footing SVG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Metrics & Standard Pad / Mat Comparison */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          {/* 4-column Key Engineering Readouts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
            <div className="space-y-1">
              <div className="text-[11px] text-neutral-400">
                {isCrawler
                  ? t('calculator.ground.metrics.peakTrackLoad')
                  : t('calculator.ground.metrics.peakCornerLoad')}
              </div>
              <div
                className="text-lg font-bold text-[var(--white)] font-mono tabular-nums"
                dir="ltr"
              >
                <AnimatedNumber
                  value={result.peakSupportLoadT}
                  decimals={1}
                  suffix=" t"
                  glowTone={result.basePassesSoil ? 'gold' : 'danger'}
                />
              </div>
              <div className="text-[11px] text-neutral-500 font-mono tabular-nums" dir="ltr">
                <AnimatedNumber
                  value={result.designSupportLoadKn}
                  decimals={0}
                  suffix={` kN ${t('calculator.ground.factoredSuffix')}`}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] text-neutral-400">
                {t('calculator.ground.metrics.barePressure')}
              </div>
              <div
                className={`text-lg font-bold font-mono tabular-nums ${
                  result.basePassesSoil ? 'text-[var(--accent-gold)]' : 'text-red-300'
                }`}
                dir="ltr"
              >
                <AnimatedNumber
                  value={result.basePressureKpa}
                  decimals={0}
                  suffix=" kPa"
                  glowTone={result.basePassesSoil ? 'gold' : 'danger'}
                />
              </div>
              <div
                className={`inline-flex items-center gap-1.5 text-[11px] ${
                  result.basePassesSoil ? 'text-neutral-400' : 'text-red-300'
                }`}
              >
                <GlowingIndicatorDot
                  tone={result.basePassesSoil ? 'gold' : 'danger'}
                  className="w-1.5 h-1.5"
                />
                <span>
                  {result.basePassesSoil
                    ? t('calculator.ground.statusBareOk')
                    : t('calculator.ground.statusNeedsMats')}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] text-neutral-400">
                {t('calculator.ground.metrics.minPadArea')}
              </div>
              <div
                className="text-lg font-bold text-[var(--white)] font-mono tabular-nums"
                dir="ltr"
              >
                <AnimatedNumber
                  value={result.requiredAreaM2}
                  decimals={1}
                  suffix=" m²"
                  glowTone="gold"
                />
              </div>
              <div className="text-[11px] text-neutral-500 tabular-nums">
                {isCrawler
                  ? t('calculator.ground.perTrack')
                  : t('calculator.ground.perPad')}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] text-neutral-400">
                {isCrawler
                  ? t('calculator.ground.metrics.recommendedMat')
                  : t('calculator.ground.metrics.recommendedPad')}
              </div>
              <div
                className="text-lg font-bold text-[var(--accent-gold)] font-mono tabular-nums"
                dir="ltr"
              >
                <AnimatedNumber
                  value={result.recommendedMatWidthM}
                  decimals={1}
                  glowTone="gold"
                />
                ×
                <AnimatedNumber
                  value={result.recommendedMatLengthM}
                  decimals={1}
                  suffix="m"
                  glowTone="gold"
                />
              </div>
              <div className="text-[11px] text-neutral-500 font-mono tabular-nums" dir="ltr">
                <AnimatedNumber
                  value={result.recommendedPressureKpa}
                  decimals={0}
                  suffix=" kPa"
                />
              </div>
            </div>
          </div>

          {/* Soil Utilization Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-neutral-300">
                {t('calculator.ground.baseVsAllowable')}
              </span>
              <span className="font-mono text-neutral-200" dir="ltr">
                <AnimatedNumber value={result.basePressureKpa} decimals={0} /> /{' '}
                {result.allowableKpa} kPa (
                <AnimatedNumber
                  value={result.baseSoilUtilizationPct}
                  decimals={0}
                  suffix="%"
                  glowTone={result.basePassesSoil ? 'gold' : 'danger'}
                />
                )
              </span>
            </div>
            <div className="h-2 bg-[var(--line)]/25 overflow-hidden relative" dir="ltr">
              <div
                className={`relative h-full overflow-hidden ec-meter-shimmer transition-[transform,background-color,box-shadow] origin-left duration-500 ease-out ${
                  result.basePassesSoil
                    ? 'bg-[var(--accent-gold)] ec-meter-glow-gold'
                    : 'bg-red-400 ec-meter-glow-danger'
                }`}
                style={{
                  transform: `scaleX(${Math.min(1, result.baseSoilUtilizationPct / 100)})`,
                }}
              />
            </div>
          </div>

          {/* Standard Pad / Mat Size Comparison Table */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-xs font-semibold text-neutral-300">
                {isCrawler
                  ? t('calculator.ground.standardMatsTitle')
                  : t('calculator.ground.standardPadsTitle')}
              </h4>
              {isCrawler && (
                <span className="text-[11px] text-neutral-500 font-mono tabular-nums" dir="ltr">
                  {t('calculator.ground.equivCornerLabel')}:{' '}
                  {result.equivalentCornerLoadT.toFixed(1)} t
                </span>
              )}
            </div>
            <div className="divide-y divide-[var(--line)]/25 border-t border-[var(--line)]/30">
              {result.standardSizes.map((opt) => (
                <div
                  key={opt.label}
                  className="py-2.5 flex items-center justify-between gap-4 text-xs tabular-nums"
                >
                  <div className="flex items-center gap-3 min-w-0" dir="ltr">
                    <span className="font-mono font-semibold text-[var(--white)]">
                      {opt.label}
                    </span>
                    <span className="text-neutral-500 font-mono">
                      {opt.areaM2.toFixed(1)} m²
                    </span>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono text-neutral-300" dir="ltr">
                      {Math.round(opt.appliedPressureKpa)} kPa
                    </span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        opt.passes ? 'text-[var(--accent-gold)]' : 'text-red-300'
                      }`}
                    >
                      {opt.passes
                        ? t('calculator.ground.passLabel')
                        : t('calculator.ground.failLabel')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Top-Down Outrigger / Crawler Track Footprint SVG Schematic */}
        <div className="lg:col-span-5 border border-[var(--line)]/50 bg-[var(--surface-cad)] flex flex-col">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--line)]/35 text-xs">
            <span className="font-medium text-[var(--white)]">
              {t('calculator.ground.footprintTitle')}
            </span>
            <span className="text-[11px] text-neutral-400 font-mono tabular-nums" dir="ltr">
              {result.totalMassT.toFixed(0)}t {t('calculator.ground.totalMassShort')}
            </span>
          </div>

          <div dir="ltr" className="flex-1 flex items-center justify-center p-3">
            <svg
              viewBox="0 0 340 216"
              className="w-full h-auto block"
              role="img"
              aria-label={t('calculator.ground.footprintTitle')}
            >
              {/* Center crosshairs */}
              <line
                x1="170"
                y1="14"
                x2="170"
                y2="202"
                stroke="var(--cad-grid)"
                strokeOpacity="0.3"
                strokeDasharray="6 3 2 3"
              />
              <line
                x1="28"
                y1="108"
                x2="312"
                y2="108"
                stroke="var(--cad-grid)"
                strokeOpacity="0.3"
                strokeDasharray="6 3 2 3"
              />

              {isCrawler ? (
                <g>
                  {/* Recommended timber/steel mat under left (idle) track */}
                  <rect
                    x="76"
                    y="38"
                    width="54"
                    height="140"
                    fill="var(--glass-bg)"
                    stroke="var(--cad-grid)"
                    strokeDasharray="4 3"
                    strokeWidth="1"
                  />
                  {/* Left track */}
                  <rect
                    x="88"
                    y="48"
                    width="30"
                    height="120"
                    rx="4"
                    fill="var(--surface-cad-elev)"
                    stroke="var(--cad-dim)"
                    strokeWidth="1.2"
                  />

                  {/* Recommended mat under right (critical loaded) track */}
                  <rect
                    x="210"
                    y="38"
                    width="54"
                    height="140"
                    fill={accentSoft}
                    stroke={accentColor}
                    strokeDasharray="4 3"
                    strokeWidth="1.2"
                  />
                  {/* Right track */}
                  <rect
                    x="222"
                    y="48"
                    width="30"
                    height="120"
                    rx="4"
                    fill="var(--surface-cad-elev)"
                    stroke={accentColor}
                    strokeWidth="1.5"
                  />

                  {/* Carbody bridge */}
                  <rect
                    x="118"
                    y="82"
                    width="104"
                    height="52"
                    fill="var(--panel-dark)"
                    stroke="var(--cad-grid)"
                    strokeWidth="1"
                  />
                  {/* Slew ring */}
                  <circle
                    cx="170"
                    cy="108"
                    r="20"
                    fill="var(--surface-cad)"
                    stroke="var(--cad-dim)"
                    strokeWidth="1.2"
                  />
                  {/* Boom direction vector */}
                  <line
                    x1="170"
                    y1="108"
                    x2="294"
                    y2="108"
                    stroke={accentColor}
                    strokeWidth="2.2"
                  />
                  <circle cx="296" cy="108" r="3.5" fill={accentColor} />

                  {/* Critical track readout */}
                  <text
                    x="237"
                    y="26"
                    textAnchor="middle"
                    fill={accentColor}
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {result.peakSupportLoadT.toFixed(1)}t
                  </text>
                  <text
                    x="237"
                    y="194"
                    textAnchor="middle"
                    fill="var(--cad-muted)"
                    fontSize="9.5"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {result.recommendedMatWidthM.toFixed(1)}×
                    {result.recommendedMatLengthM.toFixed(1)}m
                  </text>
                  <text
                    x="103"
                    y="194"
                    textAnchor="middle"
                    fill="var(--cad-grid)"
                    fontSize="9"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {t('calculator.ground.matLabel')}
                  </text>
                </g>
              ) : (
                <g>
                  {/* Outrigger X-beams */}
                  <line x1="94" y1="54" x2="246" y2="162" stroke="var(--cad-grid)" strokeWidth="4" />
                  <line x1="246" y1="54" x2="94" y2="162" stroke="var(--cad-grid)" strokeWidth="4" />
                  {/* Carrier body */}
                  <rect
                    x="138"
                    y="76"
                    width="64"
                    height="64"
                    fill="var(--surface-cad-elev)"
                    stroke="var(--cad-dim)"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx="170"
                    cy="108"
                    r="18"
                    fill="var(--surface-cad)"
                    stroke="var(--cad-dim)"
                    strokeWidth="1.2"
                  />

                  {/* 4 outrigger pads */}
                  {[
                    { cx: 94, cy: 54, critical: false },
                    { cx: 246, cy: 54, critical: true },
                    { cx: 94, cy: 162, critical: false },
                    { cx: 246, cy: 162, critical: false },
                  ].map((pad, idx) => (
                    <g key={idx}>
                      <rect
                        x={pad.cx - 22}
                        y={pad.cy - 22}
                        width="44"
                        height="44"
                        fill={pad.critical ? accentSoft : 'var(--glass-bg)'}
                        stroke={pad.critical ? accentColor : 'var(--cad-grid)'}
                        strokeDasharray={pad.critical ? 'none' : '4 3'}
                        strokeWidth={pad.critical ? 1.5 : 1}
                      />
                      <rect
                        x={pad.cx - 8}
                        y={pad.cy - 8}
                        width="16"
                        height="16"
                        fill={pad.critical ? accentColor : 'var(--cad-grid)'}
                      />
                    </g>
                  ))}

                  {/* Boom direction vector over critical front-right outrigger */}
                  <line
                    x1="170"
                    y1="108"
                    x2="246"
                    y2="54"
                    stroke={accentColor}
                    strokeWidth="2.2"
                  />

                  <text
                    x="246"
                    y="24"
                    textAnchor="middle"
                    fill={accentColor}
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {result.peakSupportLoadT.toFixed(1)}t ·{' '}
                    {result.recommendedSquareSideM.toFixed(1)}×
                    {result.recommendedSquareSideM.toFixed(1)}m
                  </text>
                </g>
              )}
            </svg>
          </div>

          <div className="px-4 py-2 border-t border-[var(--line)]/30 text-[11px] text-neutral-400 flex items-center justify-between gap-2 tabular-nums">
            <span>{t('calculator.ground.recommendedPressureLabel')}</span>
            <span className="font-mono text-[var(--accent-gold)]" dir="ltr">
              {Math.round(result.recommendedPressureKpa)} kPa ≤ {result.allowableKpa} kPa
            </span>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-neutral-400 leading-relaxed">
        {t('calculator.ground.disclaimer')}
      </p>
    </div>
  );
};
