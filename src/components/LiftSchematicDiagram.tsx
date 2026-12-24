import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { MOTION_EASE } from '../design-tokens/motion';
import type { CraneEvaluation } from '../lib/liftCalculator';
import { useTheme } from '../lib/theme';

interface LiftSchematicDiagramProps {
  evaluation: CraneEvaluation;
  radiusM: number;
  boomHeightM: number;
  requiredBoomLengthM: number;
  boomAngleDeg: number;
  grossLoadT: number;
  isWithinEnvelope: boolean;
  isInspectingAlternative: boolean;
  onResetToRecommended?: () => void;
}

type SchematicMode = 'elevation' | 'load-chart';

function niceTickStep(maxVal: number, targetTicks = 5): number {
  const raw = maxVal / Math.max(1, targetTicks);
  if (raw <= 5) return 5;
  if (raw <= 10) return 10;
  if (raw <= 15) return 15;
  if (raw <= 20) return 20;
  if (raw <= 25) return 25;
  if (raw <= 50) return 50;
  return Math.ceil(raw / 50) * 50;
}

function buildTrussSegments(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfWidth: number,
  bayTargetPx = 11
): {
  chordTop: string;
  chordBottom: string;
  lacing: string;
  normalX: number;
  normalY: number;
} {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) {
    return {
      chordTop: '',
      chordBottom: '',
      lacing: '',
      normalX: 0,
      normalY: -1,
    };
  }
  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular normal pointing "upward" relative to the boom
  const nx = -uy;
  const ny = ux;

  // Taper slightly near boom tip for authentic lattice crane silhouette
  const wStart = halfWidth;
  const wEnd = Math.max(2.2, halfWidth * 0.58);

  const t1x = x1 - nx * wStart;
  const t1y = y1 - ny * wStart;
  const t2x = x2 - nx * wEnd;
  const t2y = y2 - ny * wEnd;

  const b1x = x1 + nx * wStart;
  const b1y = y1 + ny * wStart;
  const b2x = x2 + nx * wEnd;
  const b2y = y2 + ny * wEnd;

  const bays = Math.max(4, Math.min(24, Math.round(len / bayTargetPx)));
  const pts: string[] = [];

  for (let i = 0; i < bays; i++) {
    const f0 = i / bays;
    const f1 = (i + 1) / bays;
    const w0 = wStart + (wEnd - wStart) * f0;
    const w1 = wStart + (wEnd - wStart) * f1;
    const cx0 = x1 + dx * f0;
    const cy0 = y1 + dy * f0;
    const cx1 = x1 + dx * f1;
    const cy1 = y1 + dy * f1;

    const top0x = cx0 - nx * w0;
    const top0y = cy0 - ny * w0;
    const bot0x = cx0 + nx * w0;
    const bot0y = cy0 + ny * w0;
    const top1x = cx1 - nx * w1;
    const top1y = cy1 - ny * w1;
    const bot1x = cx1 + nx * w1;
    const bot1y = cy1 + ny * w1;

    if (i % 2 === 0) {
      pts.push(`M ${bot0x.toFixed(1)} ${bot0y.toFixed(1)} L ${top1x.toFixed(1)} ${top1y.toFixed(1)}`);
    } else {
      pts.push(`M ${top0x.toFixed(1)} ${top0y.toFixed(1)} L ${bot1x.toFixed(1)} ${bot1y.toFixed(1)}`);
    }
    pts.push(`M ${bot1x.toFixed(1)} ${bot1y.toFixed(1)} L ${top1x.toFixed(1)} ${top1y.toFixed(1)}`);
  }

  return {
    chordTop: `M ${t1x.toFixed(1)} ${t1y.toFixed(1)} L ${t2x.toFixed(1)} ${t2y.toFixed(1)}`,
    chordBottom: `M ${b1x.toFixed(1)} ${b1y.toFixed(1)} L ${b2x.toFixed(1)} ${b2y.toFixed(1)}`,
    lacing: pts.join(' '),
    normalX: nx,
    normalY: ny,
  };
}

const CHART_SAMPLES = 24;

function sampleLoadChart(
  points: ReadonlyArray<{ radiusM: number; capacityT: number }>,
  r: number
): number {
  if (points.length === 0) return 0;
  if (r <= points[0].radiusM) return points[0].capacityT;
  const last = points[points.length - 1];
  if (r >= last.radiusM) return last.capacityT;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (r >= a.radiusM && r <= b.radiusM) {
      const span = Math.max(0.0001, b.radiusM - a.radiusM);
      const t = (r - a.radiusM) / span;
      return a.capacityT + (b.capacityT - a.capacityT) * t;
    }
  }
  return last.capacityT;
}

function buildSampledChart(
  points: ReadonlyArray<{ radiusM: number; capacityT: number }>
): { minR: number; maxR: number; caps: number[] } {
  if (points.length === 0) {
    return { minR: 0, maxR: 1, caps: new Array(CHART_SAMPLES).fill(0) };
  }
  const minR = points[0].radiusM;
  const maxR = points[points.length - 1].radiusM;
  const span = Math.max(0.001, maxR - minR);
  const caps: number[] = [];
  for (let i = 0; i < CHART_SAMPLES; i++) {
    const r = minR + (span * i) / (CHART_SAMPLES - 1);
    caps.push(sampleLoadChart(points, r));
  }
  return { minR, maxR, caps };
}

interface AnimatedSchematicState {
  radiusM: number;
  boomHeightM: number;
  grossLoadT: number;
  requiredBoomLengthM: number;
  boomAngleDeg: number;
  ratedCapacityAtLiftT: number;
  maxRadiusM: number;
  maxHookHeightM: number;
  maxBoomLengthM: number;
  maxCapacityT: number;
  baseBoomLengthM: number;
  minBoomAngleDeg: number;
  maxBoomAngleDeg: number;
  chartMinR: number;
  chartMaxR: number;
  chartBaseCaps: number[];
  swayDeg: number;
  loadPulse: number;
}

const COLOR_TRANSITION_STYLE: React.CSSProperties = {
  transition: 'stroke 280ms ease, fill 280ms ease',
};

export const LiftSchematicDiagram: React.FC<LiftSchematicDiagramProps> = ({
  evaluation,
  radiusM,
  boomHeightM,
  requiredBoomLengthM,
  boomAngleDeg,
  grossLoadT,
  isWithinEnvelope,
  isInspectingAlternative,
  onResetToRecommended,
}) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const shouldReduceMotion = useReducedMotion();
  const [mode, setMode] = useState<SchematicMode>('elevation');

  const { spec, item } = evaluation;
  const accentColor = isWithinEnvelope ? 'var(--cad-accent)' : 'var(--cad-danger)';
  const accentSoft = isWithinEnvelope
    ? isLight ? 'rgba(140, 103, 17, 0.11)' : 'rgba(220, 172, 63, 0.08)'
    : isLight ? 'rgba(185, 28, 28, 0.10)' : 'rgba(248, 113, 113, 0.08)';
  const isWheeled =
    item.category === 'all-terrain' ||
    item.category === 'truck-mounted' ||
    item.category === 'rough-terrain';

  const targetState = useMemo<AnimatedSchematicState>(() => {
    const sampled = buildSampledChart(spec.loadChart);
    return {
      radiusM,
      boomHeightM,
      grossLoadT,
      requiredBoomLengthM,
      boomAngleDeg,
      ratedCapacityAtLiftT: evaluation.ratedCapacityAtLiftT,
      maxRadiusM: spec.maxRadiusM,
      maxHookHeightM: spec.maxHookHeightM,
      maxBoomLengthM: spec.maxBoomLengthM,
      maxCapacityT: spec.maxCapacityT,
      baseBoomLengthM: spec.baseBoomLengthM,
      minBoomAngleDeg: spec.minBoomAngleDeg,
      maxBoomAngleDeg: spec.maxBoomAngleDeg,
      chartMinR: sampled.minR,
      chartMaxR: sampled.maxR,
      chartBaseCaps: sampled.caps,
      swayDeg: 0,
      loadPulse: 0,
    };
  }, [
    spec,
    radiusM,
    boomHeightM,
    grossLoadT,
    requiredBoomLengthM,
    boomAngleDeg,
    evaluation.ratedCapacityAtLiftT,
  ]);

  const [anim, setAnim] = useState<AnimatedSchematicState>(targetState);
  const currentRef = useRef<AnimatedSchematicState>(targetState);
  const targetRef = useRef<AnimatedSchematicState>(targetState);
  const prevLoadRef = useRef<number>(grossLoadT);
  const prevRadiusRef = useRef<number>(radiusM);
  const swayVelRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  useEffect(() => {
    targetRef.current = targetState;

    const loadDelta = grossLoadT - prevLoadRef.current;
    const radiusDelta = radiusM - prevRadiusRef.current;
    prevLoadRef.current = grossLoadT;
    prevRadiusRef.current = radiusM;

    if (shouldReduceMotion) {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      lastTimeRef.current = null;
      swayVelRef.current = 0;
      currentRef.current = targetState;
      setAnim(targetState);
      return;
    }

    // Trigger a subtle visual pulse when load weight changes
    if (Math.abs(loadDelta) > 0.05) {
      currentRef.current = {
        ...currentRef.current,
        loadPulse: Math.min(1, currentRef.current.loadPulse + 0.85),
      };
    }

    // Give the suspended load subtle physical pendulum inertia when radius moves
    if (Math.abs(radiusDelta) > 0.05) {
      const impulse = Math.max(-18, Math.min(18, -radiusDelta * 1.4));
      swayVelRef.current = Math.max(-24, Math.min(24, swayVelRef.current + impulse));
    }

    if (rafIdRef.current !== null) return;

    const step = (now: number) => {
      const last = lastTimeRef.current ?? now - 16.67;
      lastTimeRef.current = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));

      const cur = currentRef.current;
      const tgt = targetRef.current;

      const geoAlpha = 1 - Math.exp(-11 * dt);
      const envAlpha = 1 - Math.exp(-8.5 * dt);
      const lerp = (a: number, b: number, alpha: number) => a + (b - a) * alpha;

      // Damped harmonic spring for subtle suspended load sway
      const swayStiffness = 46;
      const swayDamping = 9;
      const swayAccel = -swayStiffness * cur.swayDeg - swayDamping * swayVelRef.current;
      swayVelRef.current += swayAccel * dt;
      const nextSwayDeg = Math.max(-5.5, Math.min(5.5, cur.swayDeg + swayVelRef.current * dt));

      const nextLoadPulse = cur.loadPulse * Math.exp(-6.5 * dt);

      const nextCaps = cur.chartBaseCaps.map((val, i) =>
        lerp(val, tgt.chartBaseCaps[i] ?? val, envAlpha)
      );

      const next: AnimatedSchematicState = {
        radiusM: lerp(cur.radiusM, tgt.radiusM, geoAlpha),
        boomHeightM: lerp(cur.boomHeightM, tgt.boomHeightM, geoAlpha),
        grossLoadT: lerp(cur.grossLoadT, tgt.grossLoadT, geoAlpha),
        requiredBoomLengthM: lerp(cur.requiredBoomLengthM, tgt.requiredBoomLengthM, geoAlpha),
        boomAngleDeg: lerp(cur.boomAngleDeg, tgt.boomAngleDeg, geoAlpha),
        ratedCapacityAtLiftT: lerp(cur.ratedCapacityAtLiftT, tgt.ratedCapacityAtLiftT, geoAlpha),
        maxRadiusM: lerp(cur.maxRadiusM, tgt.maxRadiusM, envAlpha),
        maxHookHeightM: lerp(cur.maxHookHeightM, tgt.maxHookHeightM, envAlpha),
        maxBoomLengthM: lerp(cur.maxBoomLengthM, tgt.maxBoomLengthM, envAlpha),
        maxCapacityT: lerp(cur.maxCapacityT, tgt.maxCapacityT, envAlpha),
        baseBoomLengthM: lerp(cur.baseBoomLengthM, tgt.baseBoomLengthM, envAlpha),
        minBoomAngleDeg: lerp(cur.minBoomAngleDeg, tgt.minBoomAngleDeg, envAlpha),
        maxBoomAngleDeg: lerp(cur.maxBoomAngleDeg, tgt.maxBoomAngleDeg, envAlpha),
        chartMinR: lerp(cur.chartMinR, tgt.chartMinR, envAlpha),
        chartMaxR: lerp(cur.chartMaxR, tgt.chartMaxR, envAlpha),
        chartBaseCaps: nextCaps,
        swayDeg: nextSwayDeg,
        loadPulse: nextLoadPulse,
      };

      const capDiff = next.chartBaseCaps.reduce(
        (maxD, v, i) => Math.max(maxD, Math.abs(v - (tgt.chartBaseCaps[i] ?? v))),
        0
      );

      const isSettled =
        Math.abs(next.radiusM - tgt.radiusM) < 0.02 &&
        Math.abs(next.boomHeightM - tgt.boomHeightM) < 0.02 &&
        Math.abs(next.grossLoadT - tgt.grossLoadT) < 0.05 &&
        Math.abs(next.requiredBoomLengthM - tgt.requiredBoomLengthM) < 0.02 &&
        Math.abs(next.boomAngleDeg - tgt.boomAngleDeg) < 0.04 &&
        Math.abs(next.ratedCapacityAtLiftT - tgt.ratedCapacityAtLiftT) < 0.05 &&
        Math.abs(next.maxRadiusM - tgt.maxRadiusM) < 0.03 &&
        Math.abs(next.maxHookHeightM - tgt.maxHookHeightM) < 0.03 &&
        Math.abs(next.maxBoomLengthM - tgt.maxBoomLengthM) < 0.03 &&
        Math.abs(next.maxCapacityT - tgt.maxCapacityT) < 0.1 &&
        Math.abs(next.baseBoomLengthM - tgt.baseBoomLengthM) < 0.03 &&
        Math.abs(next.minBoomAngleDeg - tgt.minBoomAngleDeg) < 0.04 &&
        Math.abs(next.maxBoomAngleDeg - tgt.maxBoomAngleDeg) < 0.04 &&
        Math.abs(next.chartMinR - tgt.chartMinR) < 0.02 &&
        Math.abs(next.chartMaxR - tgt.chartMaxR) < 0.02 &&
        capDiff < 0.1 &&
        Math.abs(next.swayDeg) < 0.04 &&
        Math.abs(swayVelRef.current) < 0.04 &&
        next.loadPulse < 0.01;

      if (isSettled) {
        swayVelRef.current = 0;
        lastTimeRef.current = null;
        rafIdRef.current = null;
        currentRef.current = tgt;
        setAnim(tgt);
        return;
      }

      currentRef.current = next;
      setAnim(next);
      rafIdRef.current = window.requestAnimationFrame(step);
    };

    rafIdRef.current = window.requestAnimationFrame(step);
  }, [targetState, grossLoadT, radiusM, shouldReduceMotion]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, []);

  // --- Elevation schematic coordinates (driven smoothly by `anim`) ---
  const elev = useMemo(() => {
    const W = 560;
    const H = 368;
    const pivotX = 96;
    const groundY = 304;
    const rightPad = 48;
    const topPad = 34;

    const maxAxisR = Math.max(
      anim.maxRadiusM * 1.06,
      anim.radiusM * 1.18,
      40
    );
    const maxAxisH = Math.max(
      anim.maxHookHeightM * 1.08,
      anim.boomHeightM * 1.16,
      44
    );

    // Lock tick intervals to the target bounds so labels never strobe during zoom animations
    const targetMaxAxisR = Math.max(spec.maxRadiusM * 1.06, radiusM * 1.18, 40);
    const targetMaxAxisH = Math.max(spec.maxHookHeightM * 1.08, boomHeightM * 1.16, 44);

    const scaleX = (W - pivotX - rightPad) / maxAxisR;
    const scaleY = (groundY - topPad) / maxAxisH;
    // Use uniform aspect scale so boom angles & circular envelope arc remain geometrically true
    const scale = Math.min(scaleX, scaleY);

    const rStep = niceTickStep(targetMaxAxisR, 5);
    const hStep = niceTickStep(targetMaxAxisH, 5);

    const xTicks: number[] = [];
    for (let r = rStep; r <= Math.floor((W - pivotX - rightPad) / scale); r += rStep) {
      xTicks.push(r);
    }
    const yTicks: number[] = [];
    for (let h = hStep; h <= Math.floor((groundY - topPad) / scale); h += hStep) {
      yTicks.push(h);
    }

    const boomPivotX = pivotX;
    const boomPivotY = groundY - 14;
    const tipX = pivotX + anim.radiusM * scale;
    const tipY = groundY - anim.boomHeightM * scale;

    // Clamped visual boom tip stays inside chart frame if user enters extreme values
    const plotTipX = Math.min(W - 22, Math.max(pivotX + 8, tipX));
    const plotTipY = Math.max(18, Math.min(groundY - 14, tipY));

    const maxBoomPx = anim.maxBoomLengthM * scale;
    const minRadAngle = (anim.minBoomAngleDeg * Math.PI) / 180;
    const maxRadAngle = (anim.maxBoomAngleDeg * Math.PI) / 180;

    // Safe boom-length operating sector path (pie wedge clipped to maxRadius and maxHookHeight)
    const sectorStartX = boomPivotX + maxBoomPx * Math.cos(maxRadAngle);
    const sectorStartY = boomPivotY - maxBoomPx * Math.sin(maxRadAngle);
    const sectorEndX = boomPivotX + maxBoomPx * Math.cos(minRadAngle);
    const sectorEndY = boomPivotY - maxBoomPx * Math.sin(minRadAngle);
    const sectorPath = [
      `M ${boomPivotX.toFixed(1)} ${boomPivotY.toFixed(1)}`,
      `L ${sectorStartX.toFixed(1)} ${sectorStartY.toFixed(1)}`,
      `A ${maxBoomPx.toFixed(1)} ${maxBoomPx.toFixed(1)} 0 0 1 ${sectorEndX.toFixed(1)} ${sectorEndY.toFixed(1)}`,
      'Z',
    ].join(' ');
    const limitArcPath = `M ${sectorStartX.toFixed(1)} ${sectorStartY.toFixed(1)} A ${maxBoomPx.toFixed(1)} ${maxBoomPx.toFixed(1)} 0 0 1 ${sectorEndX.toFixed(1)} ${sectorEndY.toFixed(1)}`;

    const maxRadiusX = Math.min(W - 18, pivotX + anim.maxRadiusM * scale);
    const maxHookY = Math.max(14, groundY - anim.maxHookHeightM * scale);

    const truss = buildTrussSegments(boomPivotX, boomPivotY, plotTipX, plotTipY, 5.2, 11);

    // Gantry / A-frame mast behind boom foot
    const gantryTopX = boomPivotX - 18;
    const gantryTopY = groundY - 40;

    // Angle indicator arc at boom pivot
    const angleR = 40;
    const clampedRad = Math.atan2(boomPivotY - plotTipY, plotTipX - boomPivotX);
    const angleArcX = boomPivotX + angleR * Math.cos(clampedRad);
    const angleArcY = boomPivotY - angleR * Math.sin(clampedRad);

    // Boom length offset dimension line parallel to the boom
    const dimOffset = 18;
    const bdx1 = boomPivotX - truss.normalX * dimOffset;
    const bdy1 = boomPivotY - truss.normalY * dimOffset;
    const bdx2 = plotTipX - truss.normalX * dimOffset;
    const bdy2 = plotTipY - truss.normalY * dimOffset;
    const bMidX = (bdx1 + bdx2) / 2;
    const bMidY = (bdy1 + bdy2) / 2;

    // Hoist line and suspended load block with subtle load-weight cable drop
    const loadRatio = Math.min(1, anim.grossLoadT / Math.max(1, anim.maxCapacityT));
    const availDrop = groundY - plotTipY;
    const baseDropLen = Math.max(24, Math.min(58, availDrop * 0.28));
    const dropLen = baseDropLen + loadRatio * 6 + anim.loadPulse * 3.5;
    const loadTopY = Math.min(groundY - 22, plotTipY + dropLen);
    const loadBoxW = 42 + loadRatio * 12;

    // Height dimension guide sits slightly outside the load line
    const hDimX =
      plotTipX < W - 78 ? Math.min(W - 28, plotTipX + 28) : Math.max(pivotX + 20, plotTipX - 30);
    const hDimTextAnchor: 'start' | 'end' = plotTipX < W - 78 ? 'start' : 'end';
    const hDimTextDx = plotTipX < W - 78 ? 6 : -6;

    return {
      W,
      H,
      pivotX,
      groundY,
      scale,
      xTicks,
      yTicks,
      boomPivotX,
      boomPivotY,
      plotTipX,
      plotTipY,
      sectorPath,
      limitArcPath,
      maxRadiusX,
      maxHookY,
      truss,
      gantryTopX,
      gantryTopY,
      angleR,
      angleArcX,
      angleArcY,
      bdx1,
      bdy1,
      bdx2,
      bdy2,
      bMidX,
      bMidY,
      loadTopY,
      loadBoxW,
      hDimX,
      hDimTextAnchor,
      hDimTextDx,
      plotMaxR: Math.floor((W - pivotX - rightPad) / scale),
      plotMaxH: Math.floor((groundY - topPad) / scale),
    };
  }, [anim, spec.maxRadiusM, spec.maxHookHeightM, radiusM, boomHeightM]);

  // --- Load chart coordinates (driven smoothly by `anim`) ---
  const chart = useMemo(() => {
    const W = 560;
    const H = 368;
    const padL = 62;
    const padR = 28;
    const padT = 30;
    const padB = 56;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const maxR = Math.max(anim.maxRadiusM * 1.05, anim.radiusM * 1.12, 30);
    const maxCap = Math.max(
      anim.maxCapacityT * 1.08,
      anim.grossLoadT * 1.18,
      50
    );

    const targetMaxR = Math.max(spec.maxRadiusM * 1.05, radiusM * 1.12, 30);
    const targetMaxCap = Math.max(spec.maxCapacityT * 1.08, grossLoadT * 1.18, 50);

    const toX = (r: number) => padL + (r / maxR) * innerW;
    const toY = (c: number) => padT + innerH - (c / maxCap) * innerH;

    const rStep = niceTickStep(targetMaxR, 5);
    const cStep = niceTickStep(targetMaxCap, 5);
    const xTicks: number[] = [];
    for (let r = 0; r <= maxR; r += rStep) xTicks.push(r);
    const yTicks: number[] = [];
    for (let c = 0; c <= maxCap; c += cStep) yTicks.push(c);

    // Boom-length derating factor at the user's required height/radius
    const boomFactor =
      anim.requiredBoomLengthM > anim.baseBoomLengthM
        ? 1 -
          Math.min(
            1,
            (anim.requiredBoomLengthM - anim.baseBoomLengthM) /
              Math.max(1, anim.maxBoomLengthM - anim.baseBoomLengthM)
          ) *
            0.22
        : 1;

    const rSpan = Math.max(0.001, anim.chartMaxR - anim.chartMinR);
    const baseLine = anim.chartBaseCaps
      .map((cap, i) => {
        const r = anim.chartMinR + (rSpan * i) / (CHART_SAMPLES - 1);
        return `${i === 0 ? 'M' : 'L'} ${toX(r).toFixed(1)} ${toY(cap).toFixed(1)}`;
      })
      .join(' ');
    const deratedLine = anim.chartBaseCaps
      .map((cap, i) => {
        const r = anim.chartMinR + (rSpan * i) / (CHART_SAMPLES - 1);
        return `${i === 0 ? 'M' : 'L'} ${toX(r).toFixed(1)} ${toY(cap * boomFactor).toFixed(1)}`;
      })
      .join(' ');

    const areaPath = [
      deratedLine,
      `L ${toX(anim.chartMaxR).toFixed(1)} ${(padT + innerH).toFixed(1)}`,
      `L ${toX(anim.chartMinR).toFixed(1)} ${(padT + innerH).toFixed(1)}`,
      'Z',
    ].join(' ');

    const px = Math.min(W - padR, Math.max(padL, toX(anim.radiusM)));
    const py = Math.min(padT + innerH, Math.max(padT, toY(anim.grossLoadT)));
    const ratedY = Math.min(padT + innerH, Math.max(padT, toY(anim.ratedCapacityAtLiftT)));

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      innerW,
      innerH,
      xTicks,
      yTicks,
      toX,
      toY,
      baseLine,
      deratedLine,
      areaPath,
      px,
      py,
      ratedY,
      hasDerating: boomFactor < 0.99,
    };
  }, [anim, spec.maxRadiusM, spec.maxCapacityT, radiusM, grossLoadT]);

  return (
    <div className="flex flex-col border border-[var(--line)]/50 bg-[var(--surface-cad)] h-full">
      {/* Schematic Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--line)]/35">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[var(--white)]" dir="ltr">
              {item.brand} {item.model}
            </span>
            <span aria-hidden="true" className="text-neutral-500">·</span>
            <span className="text-neutral-400 tabular-nums" dir="ltr">
              R {spec.maxRadiusM}m / H {spec.maxHookHeightM}m
            </span>
          </div>
          {isInspectingAlternative && onResetToRecommended && (
            <button
              type="button"
              onClick={onResetToRecommended}
              className="text-[11px] text-[var(--accent-gold)] hover:underline cursor-pointer"
            >
              {t('calculator.schematic.backToRecommended')}
            </button>
          )}
        </div>

        {/* View mode toggle: Elevation Schematic / Load Chart */}
        <div
          className="inline-flex items-center border border-[var(--line)]/50 shrink-0"
          role="tablist"
          aria-label={t('calculator.schematic.heading')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'elevation'}
            onClick={() => setMode('elevation')}
            className={`px-3 py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'elevation'
                ? 'bg-[var(--accent-gold)] text-[var(--black)] font-semibold'
                : 'text-neutral-300 hover:text-[var(--white)]'
            }`}
          >
            {t('calculator.schematic.elevationTab')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'load-chart'}
            onClick={() => setMode('load-chart')}
            className={`px-3 py-1.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'load-chart'
                ? 'bg-[var(--accent-gold)] text-[var(--black)] font-semibold'
                : 'text-neutral-300 hover:text-[var(--white)]'
            }`}
          >
            {t('calculator.schematic.loadChartTab')}
          </button>
        </div>
      </div>

      {/* Main SVG Viewport */}
      <div dir="ltr" className="flex-1 flex items-center justify-center p-2 sm:p-4">
        <AnimatePresence mode="wait" initial={false}>
        {mode === 'elevation' ? (
          <motion.div
            key="elevation"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: MOTION_EASE.smooth }}
            className="w-full"
          >
          <svg
            viewBox={`0 0 ${elev.W} ${elev.H}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`${item.brand} ${item.model} schematic: radius ${radiusM}m, height ${boomHeightM}m, boom ${requiredBoomLengthM.toFixed(1)}m`}
          >
            <defs>
              <clipPath id="cad-envelope-clip">
                <rect
                  x={elev.pivotX}
                  y={Math.max(12, elev.maxHookY)}
                  width={Math.max(0, elev.maxRadiusX - elev.pivotX)}
                  height={Math.max(0, elev.groundY - Math.max(12, elev.maxHookY))}
                />
              </clipPath>
              <marker
                id="dim-arrow-gold"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 7 4 L 0 7 Z" fill="var(--cad-accent)" />
              </marker>
              <marker
                id="dim-arrow-white"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 7 4 L 0 7 Z" fill="var(--cad-muted)" />
              </marker>
              <marker
                id="dim-arrow-accent"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 7 4 L 0 7 Z" fill={accentColor} style={COLOR_TRANSITION_STYLE} />
              </marker>
            </defs>

            {/* Minor engineering grid */}
            {elev.xTicks.map((r) => {
              const x = elev.pivotX + r * elev.scale;
              return (
                <g key={`x-${r}`}>
                  <line
                    x1={x}
                    y1={20}
                    x2={x}
                    y2={elev.groundY}
                    stroke="var(--cad-grid)"
                    strokeOpacity="0.16"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={elev.groundY + 13}
                    textAnchor="middle"
                    fill="var(--cad-grid)"
                    fontSize="9"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {r}m
                  </text>
                </g>
              );
            })}
            {elev.yTicks.map((h) => {
              const y = elev.groundY - h * elev.scale;
              return (
                <g key={`y-${h}`}>
                  <line
                    x1={elev.pivotX}
                    y1={y}
                    x2={elev.W - 22}
                    y2={y}
                    stroke="var(--cad-grid)"
                    strokeOpacity="0.16"
                    strokeWidth="1"
                  />
                  <text
                    x={elev.pivotX - 38}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--cad-grid)"
                    fontSize="9"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {h}m
                  </text>
                </g>
              );
            })}

            {/* Shaded safe boom envelope for the active crane model */}
            <g clipPath="url(#cad-envelope-clip)">
              <path
                d={elev.sectorPath}
                fill={accentSoft}
                style={COLOR_TRANSITION_STYLE}
              />
              <path
                d={elev.limitArcPath}
                fill="none"
                stroke="var(--cad-ink)"
                strokeOpacity="0.28"
                strokeWidth="1.2"
                strokeDasharray="5 4"
              />
            </g>

            {/* Max radius & max height dashed boundary markers */}
            <line
              x1={elev.maxRadiusX}
              y1={elev.groundY - 12}
              x2={elev.maxRadiusX}
              y2={elev.groundY + 4}
              stroke="var(--cad-ink)"
              strokeOpacity="0.4"
              strokeWidth="1"
            />
            <text
              x={elev.maxRadiusX}
              y={elev.groundY - 16}
              textAnchor="end"
              fill="var(--cad-dim)"
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              R max {spec.maxRadiusM}m
            </text>

            <line
              x1={elev.pivotX - 6}
              y1={elev.maxHookY}
              x2={elev.pivotX + 26}
              y2={elev.maxHookY}
              stroke="var(--cad-ink)"
              strokeOpacity="0.4"
              strokeWidth="1"
            />
            <text
              x={elev.pivotX + 30}
              y={elev.maxHookY + 3}
              fill="var(--cad-dim)"
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              H max {spec.maxHookHeightM}m
            </text>

            {/* Slew Centerline (CL) */}
            <line
              x1={elev.pivotX}
              y1={16}
              x2={elev.pivotX}
              y2={elev.groundY + 42}
              stroke="var(--cad-grid)"
              strokeOpacity="0.55"
              strokeWidth="1"
              strokeDasharray="8 3 2 3"
            />
            <text
              x={elev.pivotX}
              y={13}
              textAnchor="middle"
              fill="var(--cad-dim)"
              fontSize="9"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              CL
            </text>

            {/* Ground datum */}
            <line
              x1={22}
              y1={elev.groundY}
              x2={elev.W - 18}
              y2={elev.groundY}
              stroke="var(--cad-dim)"
              strokeOpacity="0.7"
              strokeWidth="1.25"
            />

            {/* Ground hatching ticks */}
            {Array.from({ length: 18 }).map((_, idx) => {
              const hx = 28 + idx * 29;
              return (
                <line
                  key={`h-${idx}`}
                  x1={hx}
                  y1={elev.groundY}
                  x2={hx - 6}
                  y2={elev.groundY + 6}
                  stroke="var(--cad-grid)"
                  strokeOpacity="0.35"
                  strokeWidth="1"
                />
              );
            })}

            {/* Crane Undercarriage Silhouette (crawler tracks vs wheeled outriggers) */}
            {isWheeled ? (
              <g>
                {/* Outrigger pads */}
                <line
                  x1={elev.pivotX - 24}
                  y1={elev.groundY - 12}
                  x2={elev.pivotX - 28}
                  y2={elev.groundY}
                  stroke="var(--cad-dim)"
                  strokeWidth="2"
                />
                <line
                  x1={elev.pivotX + 20}
                  y1={elev.groundY - 12}
                  x2={elev.pivotX + 26}
                  y2={elev.groundY}
                  stroke="var(--cad-dim)"
                  strokeWidth="2"
                />
                <rect
                  x={elev.pivotX - 26}
                  y={elev.groundY - 15}
                  width={48}
                  height={6}
                  fill="var(--surface-cad-elev)"
                  stroke="var(--cad-grid)"
                  strokeWidth="1"
                />
                {/* Wheels */}
                {[-16, -6, 6, 16].map((wx) => (
                  <circle
                    key={wx}
                    cx={elev.pivotX + wx}
                    cy={elev.groundY - 5}
                    r="4.5"
                    fill="var(--panel-dark)"
                    stroke="var(--cad-dim)"
                    strokeWidth="1"
                  />
                ))}
              </g>
            ) : (
              <g>
                {/* Crawler track frame */}
                <rect
                  x={elev.pivotX - 27}
                  y={elev.groundY - 10}
                  width={54}
                  height={10}
                  rx={5}
                  fill="var(--surface-cad-track)"
                  stroke="var(--cad-dim)"
                  strokeWidth="1"
                />
                {[-19, -9, 0, 9, 19].map((rx) => (
                  <circle
                    key={rx}
                    cx={elev.pivotX + rx}
                    cy={elev.groundY - 5}
                    r="2"
                    fill="var(--cad-grid)"
                  />
                ))}
              </g>
            )}

            {/* Superstructure cab & counterweight */}
            <rect
              x={elev.pivotX - 18}
              y={elev.groundY - 24}
              width={29}
              height={14}
              fill="var(--panel-dark)"
              stroke="var(--cad-dim)"
              strokeWidth="1"
            />
            <rect
              x={elev.pivotX - 31}
              y={elev.groundY - 26}
              width={13}
              height={16}
              fill="var(--surface-cad-counterweight)"
              stroke="var(--cad-dim)"
              strokeWidth="1"
            />
            {/* A-frame gantry mast */}
            <path
              d={`M ${elev.pivotX - 12} ${elev.groundY - 24} L ${elev.gantryTopX} ${elev.gantryTopY} L ${elev.pivotX - 2} ${elev.groundY - 24}`}
              fill="none"
              stroke="var(--cad-dim)"
              strokeWidth="1.2"
            />
            {/* Backstay / luffing guy cable */}
            <line
              x1={elev.gantryTopX}
              y1={elev.gantryTopY}
              x2={elev.plotTipX}
              y2={elev.plotTipY}
              stroke="var(--cad-ink)"
              strokeOpacity="0.35"
              strokeWidth="0.9"
            />
            <line
              x1={elev.pivotX - 28}
              y1={elev.groundY - 26}
              x2={elev.gantryTopX}
              y2={elev.gantryTopY}
              stroke="var(--cad-ink)"
              strokeOpacity="0.3"
              strokeWidth="0.9"
            />

            {/* Boom angle arc */}
            <path
              d={`M ${elev.boomPivotX + elev.angleR} ${elev.boomPivotY} A ${elev.angleR} ${elev.angleR} 0 0 0 ${elev.angleArcX} ${elev.angleArcY}`}
              fill="none"
              stroke={accentColor}
              strokeOpacity="0.7"
              strokeWidth="1.1"
              style={COLOR_TRANSITION_STYLE}
            />
            <line
              x1={elev.boomPivotX}
              y1={elev.boomPivotY}
              x2={elev.boomPivotX + elev.angleR + 8}
              y2={elev.boomPivotY}
              stroke={accentColor}
              strokeOpacity="0.35"
              strokeWidth="1"
              strokeDasharray="2 3"
              style={COLOR_TRANSITION_STYLE}
            />
            <text
              x={elev.boomPivotX + elev.angleR + 7}
              y={elev.boomPivotY - 8}
              fill={accentColor}
              fontSize="10"
              fontWeight="600"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
              style={COLOR_TRANSITION_STYLE}
            >
              {anim.boomAngleDeg.toFixed(1)}°
            </text>

            {/* Lattice Boom Truss */}
            <g>
              <path
                d={elev.truss.lacing}
                fill="none"
                stroke={accentColor}
                strokeOpacity="0.55"
                strokeWidth="0.85"
                style={COLOR_TRANSITION_STYLE}
              />
              <path
                d={elev.truss.chordTop}
                fill="none"
                stroke={accentColor}
                strokeWidth="2"
                strokeLinecap="round"
                style={COLOR_TRANSITION_STYLE}
              />
              <path
                d={elev.truss.chordBottom}
                fill="none"
                stroke={accentColor}
                strokeWidth="2"
                strokeLinecap="round"
                style={COLOR_TRANSITION_STYLE}
              />
            </g>
            {/* Boom foot pin & tip sheave head */}
            <circle cx={elev.boomPivotX} cy={elev.boomPivotY} r="3.2" fill={accentColor} style={COLOR_TRANSITION_STYLE} />
            <circle
              cx={elev.plotTipX}
              cy={elev.plotTipY}
              r={9 + anim.loadPulse * 4}
              fill="none"
              stroke={accentColor}
              strokeOpacity={0.45 + anim.loadPulse * 0.35}
              strokeWidth="1"
              style={COLOR_TRANSITION_STYLE}
            />
            <circle cx={elev.plotTipX} cy={elev.plotTipY} r="3.5" fill={accentColor} style={COLOR_TRANSITION_STYLE} />

            {/* Parallel Boom Length (L) CAD Dimension Line */}
            <line
              x1={elev.bdx1}
              y1={elev.bdy1}
              x2={elev.bdx2}
              y2={elev.bdy2}
              stroke={accentColor}
              strokeOpacity="0.8"
              strokeWidth="1"
              markerStart="url(#dim-arrow-accent)"
              markerEnd="url(#dim-arrow-accent)"
            />
            <line
              x1={elev.boomPivotX}
              y1={elev.boomPivotY}
              x2={elev.bdx1}
              y2={elev.bdy1}
              stroke={accentColor}
              strokeOpacity="0.35"
              strokeWidth="0.8"
            />
            <line
              x1={elev.plotTipX}
              y1={elev.plotTipY}
              x2={elev.bdx2}
              y2={elev.bdy2}
              stroke={accentColor}
              strokeOpacity="0.35"
              strokeWidth="0.8"
            />
            <rect
              x={elev.bMidX - 31}
              y={elev.bMidY - 12}
              width={62}
              height={16}
              fill="var(--surface-cad)"
              fillOpacity="0.88"
            />
            <text
              x={elev.bMidX}
              y={elev.bMidY}
              textAnchor="middle"
              fill={accentColor}
              fontSize="10"
              fontWeight="600"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
              style={COLOR_TRANSITION_STYLE}
            >
              L {anim.requiredBoomLengthM.toFixed(1)}m
            </text>

            {/* Vertical Hoist Cable & Suspended Load Block */}
            <line
              x1={elev.plotTipX}
              y1={elev.plotTipY}
              x2={elev.plotTipX}
              y2={elev.groundY}
              stroke="var(--cad-ink)"
              strokeOpacity="0.22"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            <g
              transform={`rotate(${anim.swayDeg.toFixed(2)} ${elev.plotTipX.toFixed(1)} ${elev.plotTipY.toFixed(1)})`}
            >
              <line
                x1={elev.plotTipX - 1.5}
                y1={elev.plotTipY + 3}
                x2={elev.plotTipX - 1.5}
                y2={elev.loadTopY}
                stroke="var(--cad-ink)"
                strokeOpacity="0.82"
                strokeWidth="1"
              />
              <line
                x1={elev.plotTipX + 1.5}
                y1={elev.plotTipY + 3}
                x2={elev.plotTipX + 1.5}
                y2={elev.loadTopY}
                stroke="var(--cad-ink)"
                strokeOpacity="0.82"
                strokeWidth="1"
              />
              {/* Hook block */}
              <rect
                x={elev.plotTipX - 5}
                y={elev.loadTopY}
                width={10}
                height={6}
                fill="var(--cad-dim)"
              />
              {/* Suspended load */}
              <line
                x1={elev.plotTipX}
                y1={elev.loadTopY + 6}
                x2={elev.plotTipX - elev.loadBoxW * 0.28}
                y2={elev.loadTopY + 13}
                stroke={accentColor}
                strokeWidth="1"
                style={COLOR_TRANSITION_STYLE}
              />
              <line
                x1={elev.plotTipX}
                y1={elev.loadTopY + 6}
                x2={elev.plotTipX + elev.loadBoxW * 0.28}
                y2={elev.loadTopY + 13}
                stroke={accentColor}
                strokeWidth="1"
                style={COLOR_TRANSITION_STYLE}
              />
              {anim.loadPulse > 0.02 && (
                <rect
                  x={elev.plotTipX - elev.loadBoxW / 2 - anim.loadPulse * 4}
                  y={elev.loadTopY + 13 - anim.loadPulse * 3}
                  width={elev.loadBoxW + anim.loadPulse * 8}
                  height={18 + anim.loadPulse * 6}
                  fill="none"
                  stroke={accentColor}
                  strokeOpacity={anim.loadPulse * 0.55}
                  strokeWidth="1"
                />
              )}
              <rect
                x={elev.plotTipX - elev.loadBoxW / 2}
                y={elev.loadTopY + 13}
                width={elev.loadBoxW}
                height={18}
                fill={accentSoft}
                stroke={accentColor}
                strokeWidth="1.2"
                style={COLOR_TRANSITION_STYLE}
              />
              <text
                x={elev.plotTipX}
                y={elev.loadTopY + 25}
                textAnchor="middle"
                fill="var(--cad-ink)"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                {anim.grossLoadT.toFixed(0)}t
              </text>
            </g>

            {/* Vertical Hook / Boom Height (H) Dimension Arrow */}
            <line
              x1={elev.plotTipX}
              y1={elev.plotTipY}
              x2={elev.hDimX}
              y2={elev.plotTipY}
              stroke="var(--cad-muted)"
              strokeOpacity="0.35"
              strokeWidth="0.9"
            />
            <line
              x1={elev.hDimX}
              y1={elev.plotTipY + 2}
              x2={elev.hDimX}
              y2={elev.groundY - 2}
              stroke="var(--cad-muted)"
              strokeOpacity="0.8"
              strokeWidth="1"
              markerStart="url(#dim-arrow-white)"
              markerEnd="url(#dim-arrow-white)"
            />
            <text
              x={elev.hDimX}
              dx={elev.hDimTextDx}
              y={(elev.plotTipY + elev.groundY) / 2 + 3}
              textAnchor={elev.hDimTextAnchor}
              fill="var(--cad-ink)"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              H {anim.boomHeightM.toFixed(0)}m
            </text>

            {/* Horizontal Working Radius (R) Dimension Arrow */}
            <line
              x1={elev.plotTipX}
              y1={elev.groundY}
              x2={elev.plotTipX}
              y2={elev.groundY + 42}
              stroke="var(--cad-accent)"
              strokeOpacity="0.45"
              strokeWidth="0.9"
            />
            <line
              x1={elev.pivotX + 2}
              y1={elev.groundY + 34}
              x2={elev.plotTipX - 2}
              y2={elev.groundY + 34}
              stroke="var(--cad-accent)"
              strokeOpacity="0.88"
              strokeWidth="1.1"
              markerStart="url(#dim-arrow-gold)"
              markerEnd="url(#dim-arrow-gold)"
            />
            <rect
              x={(elev.pivotX + elev.plotTipX) / 2 - 28}
              y={elev.groundY + 26}
              width={56}
              height={16}
              fill="var(--surface-cad)"
            />
            <text
              x={(elev.pivotX + elev.plotTipX) / 2}
              y={elev.groundY + 37}
              textAnchor="middle"
              fill="var(--cad-accent)"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              R {anim.radiusM.toFixed(0)}m
            </text>
          </svg>
          </motion.div>
        ) : (
          <motion.div
            key="load-chart"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: MOTION_EASE.smooth }}
            className="w-full"
          >
          <svg
            viewBox={`0 0 ${chart.W} ${chart.H}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`${item.brand} ${item.model} load chart: ${grossLoadT.toFixed(1)}t at ${radiusM}m radius`}
          >
            {/* Grid lines & ticks */}
            {chart.yTicks.map((cap) => {
              const y = chart.toY(cap);
              return (
                <g key={`cy-${cap}`}>
                  <line
                    x1={chart.padL}
                    y1={y}
                    x2={chart.W - chart.padR}
                    y2={y}
                    stroke="var(--cad-grid)"
                    strokeOpacity="0.2"
                    strokeWidth="1"
                  />
                  <text
                    x={chart.padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--cad-dim)"
                    fontSize="9.5"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {cap}t
                  </text>
                </g>
              );
            })}
            {chart.xTicks.map((r) => {
              const x = chart.toX(r);
              return (
                <g key={`cx-${r}`}>
                  <line
                    x1={x}
                    y1={chart.padT}
                    x2={x}
                    y2={chart.padT + chart.innerH}
                    stroke="var(--cad-grid)"
                    strokeOpacity="0.2"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={chart.padT + chart.innerH + 16}
                    textAnchor="middle"
                    fill="var(--cad-dim)"
                    fontSize="9.5"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {r}m
                  </text>
                </g>
              );
            })}

            {/* Axis borders */}
            <line
              x1={chart.padL}
              y1={chart.padT}
              x2={chart.padL}
              y2={chart.padT + chart.innerH}
              stroke="var(--cad-dim)"
              strokeWidth="1.2"
            />
            <line
              x1={chart.padL}
              y1={chart.padT + chart.innerH}
              x2={chart.W - chart.padR}
              y2={chart.padT + chart.innerH}
              stroke="var(--cad-dim)"
              strokeWidth="1.2"
            />

            {/* Axis titles */}
            <text
              x={chart.padL + chart.innerW / 2}
              y={chart.H - 12}
              textAnchor="middle"
              fill="var(--cad-muted)"
              fontSize="10"
            >
              {t('calculator.schematic.radiusAxisLabel')}
            </text>
            <text
              x={16}
              y={chart.padT + chart.innerH / 2}
              textAnchor="middle"
              fill="var(--cad-muted)"
              fontSize="10"
              transform={`rotate(-90 16 ${chart.padT + chart.innerH / 2})`}
            >
              {t('calculator.schematic.capacityAxisLabel')}
            </text>

            {/* Shaded safe zone under derated curve */}
            <path d={chart.areaPath} fill={accentSoft} style={COLOR_TRANSITION_STYLE} />

            {/* Base boom load chart curve (dashed when boom derating applies) */}
            {chart.hasDerating && (
              <path
                d={chart.baseLine}
                fill="none"
                stroke="var(--cad-ink)"
                strokeOpacity="0.32"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
            )}

            {/* Active derated load chart curve */}
            <path
              d={chart.deratedLine}
              fill="none"
              stroke="var(--cad-accent)"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {/* Target lift crosshairs */}
            <line
              x1={chart.px}
              y1={chart.padT}
              x2={chart.px}
              y2={chart.padT + chart.innerH}
              stroke={accentColor}
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray="3 4"
              style={COLOR_TRANSITION_STYLE}
            />
            <line
              x1={chart.padL}
              y1={chart.py}
              x2={chart.W - chart.padR}
              y2={chart.py}
              stroke={accentColor}
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray="3 4"
              style={COLOR_TRANSITION_STYLE}
            />

            {/* Rated capacity marker at current radius */}
            {evaluation.ratedCapacityAtLiftT > 0 && (
              <circle
                cx={chart.px}
                cy={chart.ratedY}
                r="4"
                fill="var(--surface-cad)"
                stroke="var(--cad-accent)"
                strokeWidth="1.8"
              />
            )}

            {/* Target lift point */}
            {anim.loadPulse > 0.02 && (
              <circle
                cx={chart.px}
                cy={chart.py}
                r={10 + anim.loadPulse * 10}
                fill="none"
                stroke={accentColor}
                strokeOpacity={anim.loadPulse * 0.6}
                strokeWidth="1.2"
              />
            )}
            <circle
              cx={chart.px}
              cy={chart.py}
              r={9 + anim.loadPulse * 2.5}
              fill={accentSoft}
              stroke={accentColor}
              strokeOpacity="0.6"
              strokeWidth="1"
              style={COLOR_TRANSITION_STYLE}
            />
            <circle
              cx={chart.px}
              cy={chart.py}
              r="4.5"
              fill={accentColor}
              style={COLOR_TRANSITION_STYLE}
            />

            <text
              x={chart.px < chart.W - 140 ? chart.px + 12 : chart.px - 12}
              y={Math.max(chart.padT + 14, chart.py - 8)}
              textAnchor={chart.px < chart.W - 140 ? 'start' : 'end'}
              fill="var(--cad-ink)"
              fontSize="10"
              fontWeight="600"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {anim.grossLoadT.toFixed(1)}t @ {anim.radiusM.toFixed(0)}m
            </text>
          </svg>
          </motion.div>
        )}
        </AnimatePresence>
      </div>

      {/* Quiet inline legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-4 py-2.5 border-t border-[var(--line)]/30 text-[11px] text-neutral-400">
        {mode === 'elevation' ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-[var(--accent-gold)]" aria-hidden="true" />
              <span>{t('calculator.schematic.legendBoom')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3 border-t border-dashed border-white/50"
                aria-hidden="true"
              />
              <span>{t('calculator.diagram.limitArc')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono" dir="ltr">
              <span>R</span>
              <span>=</span>
              <span>{radiusM}m</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono" dir="ltr">
              <span>H</span>
              <span>=</span>
              <span>{boomHeightM}m</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono" dir="ltr">
              <span>L</span>
              <span>=</span>
              <span>{requiredBoomLengthM.toFixed(1)}m</span>
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-[var(--accent-gold)]" aria-hidden="true" />
              <span>{t('calculator.schematic.legendCurve')}</span>
            </span>
            {chart.hasDerating && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-3 border-t border-dashed border-white/40"
                  aria-hidden="true"
                />
                <span>{t('calculator.schematic.legendBaseChart')}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-2 h-2 rounded-full"
                style={{ backgroundColor: accentColor }}
                aria-hidden="true"
              />
              <span>{t('calculator.schematic.legendTarget')}</span>
            </span>
          </>
        )}
      </div>
    </div>
  );
};
