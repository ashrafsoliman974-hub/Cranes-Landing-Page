import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SupportedLanguage } from '../i18n';
import { useLanguageSwitch } from './LanguageRouter';

interface HeaderCraneStripProps {
  className?: string;
}

interface CraneShowcaseItem {
  id: 'crawler' | 'telescopic' | 'all-terrain';
  src: string;
  hash: string;
  labels: Record<SupportedLanguage, string>;
  motionClass: string;
  cableX: string;
  hoistDelay: string;
}

const CRANE_SHOWCASE: CraneShowcaseItem[] = [
  {
    id: 'crawler',
    src: '/src/assets/images/crawler_crane_3d_1798149760095.jpg',
    hash: '#crawler',
    labels: {
      ar: 'مجنزرة',
      en: 'Crawler',
      zh: '履带式',
    },
    motionClass: 'ec-crane-work-crawler',
    cableX: '78%',
    hoistDelay: '0s',
  },
  {
    id: 'telescopic',
    src: '/src/assets/images/telescopic_crane_3d_1798149759991.jpg',
    hash: '#truck-mounted',
    labels: {
      ar: 'تلسكوبية',
      en: 'Telescopic',
      zh: '伸缩臂',
    },
    motionClass: 'ec-crane-work-telescopic',
    cableX: '76%',
    hoistDelay: '0.8s',
  },
  {
    id: 'all-terrain',
    src: '/src/assets/images/all_terrain_crane_3d_1798149761540.jpg',
    hash: '#all-terrain',
    labels: {
      ar: 'جميع التضاريس',
      en: 'All-Terrain',
      zh: '全路面',
    },
    motionClass: 'ec-crane-work-allterrain',
    cableX: '22%',
    hoistDelay: '1.5s',
  },
];

const SPARKLES = [
  { cx: 18, cy: 10, r: 1.0, delay: '0s', dur: '3.2s' },
  { cx: 92, cy: 12, r: 0.9, delay: '0.7s', dur: '4.0s' },
  { cx: 164, cy: 8, r: 1.1, delay: '1.3s', dur: '3.5s' },
  { cx: 238, cy: 14, r: 0.85, delay: '0.4s', dur: '3.9s' },
  { cx: 312, cy: 9, r: 1.05, delay: '1.8s', dur: '3.1s' },
  { cx: 382, cy: 13, r: 0.9, delay: '0.9s', dur: '3.8s' },
];

/**
 * Transparent crimson-red glass header strip positioned between the logo
 * and the LinkedIn/social icon cluster. Features three photorealistic 3D
 * cranes (Crawler, Telescopic, All-Terrain) in continuous working motion
 * with a circular spotlight/iris open reveal as each crane rounds in turn.
 */
export const HeaderCraneStrip: React.FC<HeaderCraneStripProps> = ({
  className = '',
}) => {
  const { currentLang, localizedPath } = useLanguageSwitch();
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [cycleKey, setCycleKey] = useState(1);

  // Cycle the active crane round the strip every 3.4s, pausing when hovered
  useEffect(() => {
    if (hoveredIndex !== null) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % CRANE_SHOWCASE.length);
      setCycleKey((prev) => prev + 1);
    }, 3400);
    return () => window.clearInterval(id);
  }, [hoveredIndex]);

  const focusedIndex = hoveredIndex ?? activeIndex;

  return (
    <div
      dir="ltr"
      onMouseLeave={() => setHoveredIndex(null)}
      className={`ec-strip-iris-open relative h-12 lg:h-14 rounded-full overflow-hidden border backdrop-blur-md select-none ${className}`}
      style={{
        background: 'var(--crane-strip-bg)',
        borderColor: 'var(--crane-strip-border)',
        boxShadow: 'var(--crane-strip-glow)',
      }}
    >
      {/* Three Working Real 3D Crane Slots — active/hovered crane opens smoothly */}
      <div className="relative z-10 w-full h-full flex items-stretch divide-x divide-red-200/20 px-1">
        {CRANE_SHOWCASE.map((crane, idx) => {
          const label = crane.labels[currentLang];
          const isOpen = idx === focusedIndex;

          return (
            <Link
              key={crane.id}
              to={localizedPath(`/fleet${crane.hash}`)}
              aria-label={label}
              title={label}
              onMouseEnter={() => {
                setHoveredIndex(idx);
                setCycleKey((prev) => prev + 1);
              }}
              onFocus={() => {
                setHoveredIndex(idx);
                setCycleKey((prev) => prev + 1);
              }}
              onBlur={() => setHoveredIndex(null)}
              style={{
                flexGrow: isOpen ? 1.52 : 0.92,
                transition: 'flex-grow 520ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="group relative h-full min-w-0 flex-1 overflow-hidden flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#DCAC3F] focus-visible:outline-offset-[-2px]"
            >
              {/* Soft transparent red vignette tinted over the 3D studio render */}
              <img
                src={crane.src}
                alt={label}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="async"
                className={`${crane.motionClass} w-full h-full object-cover object-center transition-all duration-500 ease-out group-hover:scale-115`}
                style={{
                  opacity: isOpen ? 0.95 : 0.62,
                  filter: isOpen
                    ? 'saturate(1.12) contrast(1.06)'
                    : 'saturate(0.75) brightness(0.84)',
                  maskImage:
                    'radial-gradient(ellipse 92% 96% at 50% 52%, black 66%, transparent 100%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 92% 96% at 50% 52%, black 66%, transparent 100%)',
                }}
              />

              {/* Transparent Red Glass Tint Wash */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                style={{
                  background: isOpen
                    ? 'radial-gradient(circle at 50% 50%, rgba(220, 38, 38, 0.08) 0%, rgba(120, 18, 24, 0.34) 100%)'
                    : 'linear-gradient(135deg, rgba(154, 48, 52, 0.48) 0%, rgba(69, 10, 14, 0.56) 100%)',
                }}
              />

              {/* Animated Hoist Lifting Motion Indicator at Boom Tip */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-4 w-px"
                style={{ left: crane.cableX }}
              >
                <span
                  className="ec-hoist-travel block w-[2px] h-2.5 rounded-full bg-gradient-to-b from-[#FDE68A] to-[#EF4444] shadow-[0_0_8px_rgba(248,113,113,0.9)] mt-auto"
                  style={{ animationDelay: crane.hoistDelay }}
                />
              </span>

              {/* Active Work Pulsing Beacon */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1.5 left-2 w-1.5 h-1.5 rounded-full transition-opacity duration-300 ${
                  isOpen
                    ? 'bg-[#FDE047] shadow-[0_0_8px_#FDE047] ec-beacon-pulse opacity-100'
                    : 'bg-red-300/70 opacity-60'
                }`}
              />

              {/* Circular Round-Open Spotlight Ring when this crane rounds open */}
              {isOpen && (
                <svg
                  key={`ring-${crane.id}-${cycleKey}`}
                  viewBox="0 0 100 100"
                  aria-hidden="true"
                  className="ec-round-open-ring pointer-events-none absolute left-1/2 top-1/2 -ml-7 -mt-7 w-14 h-14 overflow-visible"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="rgba(254, 202, 202, 0.9)"
                    strokeWidth="2.4"
                    strokeDasharray="160 105"
                    strokeLinecap="round"
                  />
                  <circle cx="92" cy="50" r="3.5" fill="#FDE68A" />
                </svg>
              )}

              {/* Subtle bottom scrim + crisp micro-label */}
              <span
                className="pointer-events-none absolute inset-x-0 bottom-0 h-5 flex items-end justify-center pb-0.5 transition-opacity duration-300"
                style={{
                  background:
                    'linear-gradient(180deg, transparent 0%, rgba(56, 8, 12, 0.88) 100%)',
                }}
              >
                <span
                  className={`text-[9px] lg:text-[10px] font-semibold tracking-wider uppercase transition-colors leading-none whitespace-nowrap ${
                    isOpen
                      ? 'text-[#FDE68A]'
                      : 'text-red-100/85 group-hover:text-[#FDE68A]'
                  }`}
                >
                  {label}
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      {/* Delicate Crimson-Frost Hairlines & Ember Sparkles Overlay */}
      <svg
        viewBox="0 0 400 54"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 w-full h-full"
      >
        <g stroke="var(--crane-strip-frost)" fill="none" strokeLinecap="round">
          <path d="M4 38 L28 45 L56 50" strokeWidth="0.65" />
          <path d="M336 12 L374 4 L398 0" strokeWidth="0.6" />
          <path d="M362 7 L384 14" strokeWidth="0.4" opacity="0.6" />
          <path d="M376 5 L394 20" strokeWidth="0.35" opacity="0.5" />
        </g>
        <g fill="#FEE2E2">
          {SPARKLES.map((p, idx) => (
            <circle
              key={idx}
              cx={p.cx}
              cy={p.cy}
              r={p.r}
              className="ec-particle-float"
              style={{
                animationDelay: p.delay,
                animationDuration: p.dur,
              }}
            />
          ))}
        </g>
      </svg>

      {/* Top Crimson-Gold Rim Highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-20 inset-x-4 top-0 h-[1px] opacity-95"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(254,202,202,0.9) 28%, rgba(220,172,63,0.65) 50%, rgba(248,113,113,0.9) 75%, transparent 100%)',
        }}
      />

      {/* Bottom Moving Track Light Sweep */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-20 inset-x-0 bottom-0 h-[2px] overflow-hidden"
      >
        <div
          className="ec-track-sweep w-1/3 h-full"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(248,113,113,0.85) 45%, rgba(253,224,71,0.95) 55%, transparent 100%)',
          }}
        />
      </div>

      {/* Animated diagonal glass sheen sweep */}
      <div
        aria-hidden="true"
        className="ec-frost-sweep pointer-events-none absolute z-20 inset-y-0 left-0 w-20"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(254,226,226,0.22) 50%, transparent 100%)',
        }}
      />
    </div>
  );
};
