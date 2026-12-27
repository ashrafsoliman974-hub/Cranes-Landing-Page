import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

export interface BrandLogoProps {
  /**
   * Kept for backwards compatibility with callers.
   * Renders the official Egypt Cranes logo asset.
   */
  variant?: 'original' | 'white';
  accentRed?: boolean;
  className?: string;
  /**
   * When enabled, sweeps an animated circular orbit ring around the logo
   * whenever the user selects any item or switches pages.
   */
  animateOnSelect?: boolean;
}

const ATTACHED_LOGO_SRC =
  '/assets/aistudio/egypt-cranes-logo-CKfYhkQt_d61f4e0c.webp';

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = '',
  animateOnSelect = false,
}) => {
  const hasHeightClass = /\bh-\d/.test(className);
  const location = useLocation();
  const [orbitKey, setOrbitKey] = useState(0);
  const mountedRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const triggerOrbit = () => {
    setOrbitKey((prev) => prev + 1);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setOrbitKey(0);
      timerRef.current = null;
    }, 950);
  };

  // Trigger circular orbit on every route/page selection
  useEffect(() => {
    if (!animateOnSelect) return;
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    triggerOrbit();
  }, [animateOnSelect, location.pathname, location.hash]);

  // Trigger circular orbit whenever the user selects any interactive item
  useEffect(() => {
    if (!animateOnSelect) return;
    const handlePointerSelect = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest(
          'a, button, [role="tab"], [role="menuitem"], [role="option"], [data-logo-trigger]'
        )
      ) {
        triggerOrbit();
      }
    };

    document.addEventListener('click', handlePointerSelect, true);
    return () => {
      document.removeEventListener('click', handlePointerSelect, true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [animateOnSelect]);

  return (
    <span className="relative inline-flex items-center justify-center select-none shrink-0 group overflow-visible">
      {/* Subtle idle ring on hover */}
      {animateOnSelect && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-2 -inset-y-1.5 rounded-full border border-transparent group-hover:border-[#EF4444]/40 transition-colors duration-300"
        />
      )}

      {/* Animated 360° circular sweep ring triggered when selecting any item */}
      {animateOnSelect && orbitKey > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 flex items-center justify-center overflow-visible"
        >
          <svg
            key={`orbit-${orbitKey}`}
            viewBox="0 0 100 100"
            className="ec-logo-orbit w-full h-full max-h-[82px] aspect-square overflow-visible"
          >
            <defs>
              <linearGradient id="ecLogoOrbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#DCAC3F" />
                <stop offset="52%" stopColor="#EF4444" />
                <stop offset="100%" stopColor="#9A3034" stopOpacity="0.18" />
              </linearGradient>
            </defs>
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="url(#ecLogoOrbitGrad)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeDasharray="195 88"
            />
            {/* Leading glowing spark riding around the circle */}
            <circle cx="95" cy="50" r="3.4" fill="#FEE2E2" />
            <circle cx="95" cy="50" r="6.2" fill="#EF4444" opacity="0.38" />
          </svg>
        </span>
      )}

      <img
        key={animateOnSelect && orbitKey > 0 ? `img-${orbitKey}` : 'img-idle'}
        src={ATTACHED_LOGO_SRC}
        alt="المقاولات التخصصية - كرينز | Specialized Contracting - CRANES"
        width={800}
        height={501}
        loading="eager"
        decoding="async"
        style={{ filter: 'var(--logo-filter)' }}
        className={`relative z-10 ${hasHeightClass ? '' : 'h-14 sm:h-16'} w-auto object-contain ${
          animateOnSelect && orbitKey > 0 ? 'ec-logo-pulse' : ''
        } ${className}`.trim()}
      />
    </span>
  );
};
