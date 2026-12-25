import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  cableXRatio: number; // 0..1 across slot width
  cableX: string;
  hoistDelay: string;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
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
    cableXRatio: 0.78,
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
    cableXRatio: 0.76,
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
    cableXRatio: 0.22,
    cableX: '22%',
    hoistDelay: '1.5s',
  },
];

const SPARK_COLORS = ['#FEF08A', '#FDE047', '#FBBF24', '#FCA5A5', '#EF4444'];
const MAX_SPARKS = 84;

const AMBIENT_SPARKLES = [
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
 * cranes (Crawler, Telescopic, All-Terrain) with cursor-driven 3D hover
 * physics, dynamic hoist-sway response, live spark particle bursts, and
 * a circular spotlight/iris open reveal as each crane rounds in turn.
 */
export const HeaderCraneStrip: React.FC<HeaderCraneStripProps> = ({
  className = '',
}) => {
  const { currentLang, localizedPath } = useLanguageSwitch();
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [cycleKey, setCycleKey] = useState(1);

  const stripRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<SparkParticle[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTrailAtRef = useRef<number>(0);
  const reducedMotionRef = useRef<boolean>(false);

  // Sync reduced-motion preference once
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Ensure spark animation loop runs only while particles exist
  const startSparkLoop = useCallback(() => {
    if (reducedMotionRef.current || rafRef.current !== null) return;

    let prevTime = performance.now();
    const tick = (now: number) => {
      const canvas = canvasRef.current;
      const strip = stripRef.current;
      if (!canvas || !strip) {
        rafRef.current = null;
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = strip.clientWidth;
      const height = strip.clientHeight;
      if (
        canvas.width !== Math.round(width * dpr) ||
        canvas.height !== Math.round(height * dpr)
      ) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      const dt = Math.min((now - prevTime) / 1000, 0.04);
      prevTime = now;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      const list = sparksRef.current;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          list.splice(i, 1);
          continue;
        }

        const drag = Math.pow(0.28, dt);
        p.vx *= drag;
        p.vy = p.vy * drag + 68 * dt; // subtle gravity downward
        const prevX = p.x;
        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;

        // Motion-stretched spark tail
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        // Bright core tip
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      if (list.length > 0) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, []);

  const emitSparks = useCallback(
    (x: number, y: number, count: number, power = 1) => {
      if (reducedMotionRef.current) return;
      const list = sparksRef.current;
      for (let i = 0; i < count; i += 1) {
        if (list.length >= MAX_SPARKS) {
          list.shift();
        }
        const angle = Math.random() * Math.PI * 2;
        const speed = (28 + Math.random() * 88) * power;
        list.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 22 * power,
          life: 0,
          maxLife: 0.38 + Math.random() * 0.44,
          size: 0.9 + Math.random() * 1.4,
          color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
        });
      }
      startSparkLoop();
    },
    [startSparkLoop]
  );

  const emitAtCraneBoom = useCallback(
    (idx: number, count: number, power = 1) => {
      const strip = stripRef.current;
      const slot = slotRefs.current[idx];
      if (!strip || !slot) return;
      const stripRect = strip.getBoundingClientRect();
      const slotRect = slot.getBoundingClientRect();
      const crane = CRANE_SHOWCASE[idx];
      const boomX = slotRect.left - stripRect.left + slotRect.width * crane.cableXRatio;
      const boomY = slotRect.top - stripRect.top + slotRect.height * 0.44;
      emitSparks(boomX, boomY, count, power);
    },
    [emitSparks]
  );

  // Clean up animation frame on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  // Cycle active crane round the strip every 3.4s, emitting subtle ambient sparks
  useEffect(() => {
    if (hoveredIndex !== null) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % CRANE_SHOWCASE.length;
        window.setTimeout(() => emitAtCraneBoom(next, 9, 0.72), 180);
        return next;
      });
      setCycleKey((prev) => prev + 1);
    }, 3400);
    return () => window.clearInterval(id);
  }, [hoveredIndex, emitAtCraneBoom]);

  // Apply cursor-driven 3D tilt, specular glare & hoist sway via CSS vars (60fps, zero re-renders)
  const handleSlotPointerMove = (
    idx: number,
    e: React.PointerEvent<HTMLAnchorElement>
  ) => {
    const slot = slotRefs.current[idx];
    const strip = stripRef.current;
    if (!slot || !strip) return;

    const rect = slot.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const nx = (px - 0.5) * 2; // -1..1
    const ny = (py - 0.5) * 2; // -1..1

    const tiltY = nx * 13; // horizontal 3D lean
    const tiltX = -ny * 9; // vertical 3D pitch
    const shiftX = nx * 5.5;
    const shiftY = ny * 2.5 - 2;
    const swayDeg = nx * 9; // cable load pendulum swing

    slot.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
    slot.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
    slot.style.setProperty('--shift-x', `${shiftX.toFixed(2)}px`);
    slot.style.setProperty('--shift-y', `${shiftY.toFixed(2)}px`);
    slot.style.setProperty('--sway-deg', `${swayDeg.toFixed(2)}deg`);
    slot.style.setProperty('--cursor-x', `${(px * 100).toFixed(1)}%`);
    slot.style.setProperty('--cursor-y', `${(py * 100).toFixed(1)}%`);

    const now = performance.now();
    if (now - lastTrailAtRef.current > 46) {
      lastTrailAtRef.current = now;
      const stripRect = strip.getBoundingClientRect();
      emitSparks(
        e.clientX - stripRect.left,
        e.clientY - stripRect.top,
        2,
        0.65
      );
    }
  };

  const resetSlotPhysics = (idx: number) => {
    const slot = slotRefs.current[idx];
    if (!slot) return;
    slot.style.setProperty('--tilt-x', '0deg');
    slot.style.setProperty('--tilt-y', '0deg');
    slot.style.setProperty('--shift-x', '0px');
    slot.style.setProperty('--shift-y', '0px');
    slot.style.setProperty('--sway-deg', '0deg');
    slot.style.setProperty('--cursor-x', '50%');
    slot.style.setProperty('--cursor-y', '50%');
  };

  const handleSlotEnter = (idx: number) => {
    setHoveredIndex(idx);
    setCycleKey((prev) => prev + 1);
    emitAtCraneBoom(idx, 16, 1.05);
  };

  const handleSlotLeave = (idx: number) => {
    resetSlotPhysics(idx);
  };

  const handleSlotClick = (idx: number) => {
    emitAtCraneBoom(idx, 24, 1.35);
  };

  const focusedIndex = hoveredIndex ?? activeIndex;

  return (
    <div
      ref={stripRef}
      dir="ltr"
      onMouseLeave={() => {
        if (hoveredIndex !== null) {
          resetSlotPhysics(hoveredIndex);
        }
        setHoveredIndex(null);
      }}
      className={`ec-strip-iris-open relative h-12 lg:h-14 rounded-full overflow-hidden border backdrop-blur-md select-none ${className}`}
      style={{
        background: 'var(--crane-strip-bg)',
        borderColor: 'var(--crane-strip-border)',
        boxShadow: 'var(--crane-strip-glow)',
      }}
    >
      {/* Three Working Real 3D Crane Slots with interactive hover physics */}
      <div className="relative z-10 w-full h-full flex items-stretch divide-x divide-red-200/20 px-1">
        {CRANE_SHOWCASE.map((crane, idx) => {
          const label = crane.labels[currentLang];
          const isOpen = idx === focusedIndex;
          const isHovered = idx === hoveredIndex;

          return (
            <Link
              key={crane.id}
              ref={(el) => {
                slotRefs.current[idx] = el;
              }}
              to={localizedPath(`/fleet${crane.hash}`)}
              aria-label={label}
              title={label}
              onPointerEnter={() => handleSlotEnter(idx)}
              onPointerMove={(e) => handleSlotPointerMove(idx, e)}
              onPointerLeave={() => handleSlotLeave(idx)}
              onClick={() => handleSlotClick(idx)}
              onFocus={() => handleSlotEnter(idx)}
              onBlur={() => {
                resetSlotPhysics(idx);
                setHoveredIndex(null);
              }}
              style={{
                flexGrow: isOpen ? 1.56 : 0.9,
                transition: 'flex-grow 520ms cubic-bezier(0.22, 1, 0.36, 1)',
                perspective: '260px',
              }}
              className="group ec-crane-slot relative h-full min-w-0 flex-1 overflow-hidden flex items-center justify-center active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#DCAC3F] focus-visible:outline-offset-[-2px]"
            >
              {/* Physics-driven 3D crane layer */}
              <span
                className="relative w-full h-full block transition-transform duration-150 ease-out will-change-transform"
                style={{
                  transform: isHovered
                    ? 'translate3d(var(--shift-x, 0px), var(--shift-y, 0px), 10px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg)) scale(1.13)'
                    : undefined,
                }}
              >
                <img
                  src={crane.src}
                  alt={label}
                  referrerPolicy="no-referrer"
                  loading="eager"
                  decoding="async"
                  className={`${
                    isHovered ? '' : crane.motionClass
                  } w-full h-full object-cover object-center transition-all duration-300 ease-out`}
                  style={{
                    opacity: isOpen ? 0.96 : 0.62,
                    filter: isHovered
                      ? 'saturate(1.25) contrast(1.1) brightness(1.08)'
                      : isOpen
                      ? 'saturate(1.12) contrast(1.06)'
                      : 'saturate(0.75) brightness(0.84)',
                    maskImage:
                      'radial-gradient(ellipse 92% 96% at 50% 52%, black 66%, transparent 100%)',
                    WebkitMaskImage:
                      'radial-gradient(ellipse 92% 96% at 50% 52%, black 66%, transparent 100%)',
                  }}
                />
              </span>

              {/* Transparent Red Glass Tint Wash */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                style={{
                  background: isOpen
                    ? 'radial-gradient(circle at 50% 50%, rgba(220, 38, 38, 0.06) 0%, rgba(120, 18, 24, 0.34) 100%)'
                    : 'linear-gradient(135deg, rgba(154, 48, 52, 0.48) 0%, rgba(69, 10, 14, 0.56) 100%)',
                }}
              />

              {/* Interactive Specular Glare tracking cursor */}
              {isHovered && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle 48px at var(--cursor-x, 50%) var(--cursor-y, 50%), rgba(254, 240, 138, 0.28) 0%, rgba(248, 113, 113, 0.14) 48%, transparent 100%)',
                  }}
                />
              )}

              {/* Animated Hoist Cable & Load Package reacting to hover sway */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-4 w-px origin-top transition-transform duration-150 ease-out"
                style={{
                  left: crane.cableX,
                  transform: isHovered
                    ? 'rotate(var(--sway-deg, 0deg))'
                    : undefined,
                }}
              >
                <span
                  className={`block w-[2px] h-2.5 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#EF4444] shadow-[0_0_9px_rgba(251,191,36,0.95)] mt-auto ${
                    isHovered ? 'ec-hoist-travel-fast' : 'ec-hoist-travel'
                  }`}
                  style={{ animationDelay: crane.hoistDelay }}
                />
              </span>

              {/* Active Work Pulsing Beacon */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1.5 left-2 w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                  isHovered
                    ? 'bg-[#FEF08A] shadow-[0_0_10px_#FEF08A] scale-125 opacity-100'
                    : isOpen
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
                    stroke="rgba(254, 202, 202, 0.92)"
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
                    'linear-gradient(180deg, transparent 0%, rgba(56, 8, 12, 0.9) 100%)',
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

      {/* Live Physical Spark Particle Canvas Overlay */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 w-full h-full"
      />

      {/* Delicate Crimson-Frost Hairlines & Ambient Sparkles Overlay */}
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
          {AMBIENT_SPARKLES.map((p, idx) => (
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
