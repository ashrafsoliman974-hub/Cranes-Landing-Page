import React, { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** Optional custom formatter overriding default fixed decimals */
  format?: (current: number) => string;
  /** Fallback text when value is Infinity / NaN */
  fallback?: string;
  /** Highlight tone pulsed briefly whenever the target value changes */
  glowTone?: 'gold' | 'danger' | 'none';
  className?: string;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Smoothly interpolates numeric calculation readouts between updates
 * using requestAnimationFrame and triggers a brief glow pulse on change.
 * Automatically respects prefers-reduced-motion.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 420,
  decimals = 0,
  prefix = '',
  suffix = '',
  format,
  fallback = '—',
  glowTone = 'none',
  className = '',
}) => {
  const isValid = Number.isFinite(value);
  const [displayValue, setDisplayValue] = useState<number>(isValid ? value : 0);
  const [pulseKey, setPulseKey] = useState<number>(0);

  const currentRef = useRef<number>(isValid ? value : 0);
  const prevTargetRef = useRef<number>(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!Number.isFinite(value)) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      prevTargetRef.current = value;
      return;
    }

    const from = currentRef.current;
    const targetChanged =
      !Object.is(prevTargetRef.current, value) &&
      Math.abs(
        (Number.isFinite(prevTargetRef.current) ? prevTargetRef.current : 0) -
          value
      ) > 0.0001;

    prevTargetRef.current = value;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || Math.abs(value - from) < 0.0001) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    if (targetChanged && glowTone !== 'none') {
      setPulseKey((k) => k + 1);
    }

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeOutCubic(progress);
      const next = from + (value - from) * eased;
      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [value, duration, glowTone]);

  if (!isValid) {
    return <span className={className}>{fallback}</span>;
  }

  const formatted = format ? format(displayValue) : displayValue.toFixed(decimals);
  const pulseClass =
    pulseKey > 0 && glowTone === 'gold'
      ? 'ec-calc-value-flash-gold'
      : pulseKey > 0 && glowTone === 'danger'
        ? 'ec-calc-value-flash-danger'
        : '';

  return (
    <span
      key={pulseKey}
      className={`${className} ${pulseClass}`.trim()}
    >
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

interface GlowingIndicatorDotProps {
  tone: 'gold' | 'amber' | 'danger';
  className?: string;
}

/** Crisp pulsing status beacon dot for calculator suitability & safety indicators. */
export const GlowingIndicatorDot: React.FC<GlowingIndicatorDotProps> = ({
  tone,
  className = '',
}) => {
  const toneClass =
    tone === 'danger'
      ? 'bg-red-400 ec-calc-dot-danger'
      : tone === 'amber'
        ? 'bg-amber-400 ec-calc-dot-amber'
        : 'bg-[var(--accent-gold)] ec-calc-dot-gold';

  return (
    <span
      aria-hidden="true"
      className={`inline-block w-2 h-2 rounded-full shrink-0 ${toneClass} ${className}`.trim()}
    />
  );
};
