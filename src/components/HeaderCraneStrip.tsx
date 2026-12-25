import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SupportedLanguage } from '../i18n';
import { useLanguageSwitch } from './LanguageRouter';

interface HeaderCraneStripProps {
  className?: string;
}

interface CraneShowcaseItem {
  id: 'telescopic' | 'crawler' | 'all-terrain';
  src: string;
  hash: string;
  labels: Record<SupportedLanguage, string>;
  motionClass: string;
  objectPosition: string;
  boomDirection: 'right' | 'left';
  boomExitLeftPct: string;
  boomExitRatio: number;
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

const CARGO_LOGO_SRC = '/assets/aistudio/cranes_logo_transparent.png';

// Sequential order matching user request: تليسكوبي → كاتينة → جميع التضاريس
const CRANE_SHOWCASE: CraneShowcaseItem[] = [
  {
    id: 'telescopic',
    src: '/src/assets/images/telescopic_crane_3d_1798149759991.jpg',
    hash: '#truck-mounted',
    labels: {
      ar: 'تليسكوبي',
      en: 'Telescopic',
      zh: '伸缩臂',
    },
    motionClass: 'ec-crane-work-telescopic',
    objectPosition: '50% 42%',
    boomDirection: 'right',
    boomExitLeftPct: '81%',
    boomExitRatio: 0.81,
  },
  {
    id: 'crawler',
    src: '/src/assets/images/crawler_crane_3d_1798149760095.jpg',
    hash: '#crawler',
    labels: {
      ar: 'كاتينة',
      en: 'Crawler',
      zh: '履带式',
    },
    motionClass: 'ec-crane-work-crawler',
    objectPosition: '50% 46%',
    boomDirection: 'right',
    boomExitLeftPct: '82%',
    boomExitRatio: 0.82,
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
    objectPosition: '50% 44%',
    boomDirection: 'left',
    boomExitLeftPct: '19%',
    boomExitRatio: 0.19,
  },
];

const SPARK_COLORS = ['#FEF08A', '#FDE047', '#FBBF24', '#FCA5A5', '#EF4444'];
const MAX_SPARKS = 84;

const AMBIENT_SPARKLES = [
  { cx: 22, cy: 10, r: 1.0, delay: '0s', dur: '3.2s' },
  { cx: 104, cy: 12, r: 0.9, delay: '0.7s', dur: '4.0s' },
  { cx: 186, cy: 8, r: 1.1, delay: '1.3s', dur: '3.5s' },
  { cx: 268, cy: 14, r: 0.85, delay: '0.4s', dur: '3.9s' },
  { cx: 342, cy: 9, r: 1.05, delay: '1.8s', dur: '3.1s' },
  { cx: 384, cy: 13, r: 0.9, delay: '0.9s', dur: '3.8s' },
];

/**
 * Full-width sequential crane showcase header strip.
 * Cycles one crane at a time spanning 100% of the capsule width (تليسكوبي → كاتينة → جميع التضاريس).
 * Only the final telescoping boom section exits straight from the top edge of the image frame,
 * paying out the twin steel wire with the transparent CRANES logo and active crane type label below.
 */
export const HeaderCraneStrip: React.FC<HeaderCraneStripProps> = ({
  className = '',
}) => {
  const { currentLang, localizedPath } = useLanguageSwitch();
  const [activeIndex, setActiveIndex] = useState(0);
  const [stripHovered, setStripHovered] = useState(false);
  const [cycleKey, setCycleKey] = useState(1);

  const stripRef = useRef<HTMLDivElement | null>(null);
  const linkRef = useRef<HTMLAnchorElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<SparkParticle[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTrailAtRef = useRef<number>(0);
  const reducedMotionRef = useRef<boolean>(false);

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
        p.vy = p.vy * drag + 68 * dt;
        const prevX = p.x;
        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;

        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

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

  const emitExitSparks = useCallback(
    (idx: number, count = 12, power = 0.85) => {
      const strip = stripRef.current;
      if (!strip) return;
      emitSparks(strip.clientWidth * CRANE_SHOWCASE[idx].boomExitRatio, 4, count, power);
    },
    [emitSparks]
  );

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (stripHovered) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % CRANE_SHOWCASE.length;
        window.setTimeout(() => emitExitSparks(next, 12, 0.85), 220);
        return next;
      });
      setCycleKey((prev) => prev + 1);
    }, 5400);
    return () => window.clearInterval(id);
  }, [stripHovered, emitExitSparks]);

  const selectCrane = (idx: number, e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveIndex(idx);
    setCycleKey((prev) => prev + 1);
    emitExitSparks(idx, 14, 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const el = linkRef.current;
    const strip = stripRef.current;
    if (!el || !strip) return;

    const rect = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const nx = (px - 0.5) * 2;
    const ny = (py - 0.5) * 2;

    el.style.setProperty('--tilt-x', `${(-ny * 6).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${(nx * 8).toFixed(2)}deg`);
    el.style.setProperty('--shift-x', `${(nx * 6).toFixed(2)}px`);
    el.style.setProperty('--shift-y', `${(ny * 2.5 - 1.5).toFixed(2)}px`);
    el.style.setProperty('--cursor-x', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--cursor-y', `${(py * 100).toFixed(1)}%`);

    const now = performance.now();
    if (now - lastTrailAtRef.current > 52) {
      lastTrailAtRef.current = now;
      const stripRect = strip.getBoundingClientRect();
      emitSparks(
        e.clientX - stripRect.left,
        e.clientY - stripRect.top,
        2,
        0.6
      );
    }
  };

  const resetPointerPhysics = () => {
    const el = linkRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    el.style.setProperty('--shift-x', '0px');
    el.style.setProperty('--shift-y', '0px');
    el.style.setProperty('--cursor-x', '50%');
    el.style.setProperty('--cursor-y', '50%');
  };

  const activeCrane = CRANE_SHOWCASE[activeIndex];
  const activeLabel = activeCrane.labels[currentLang];
  const isMirroredBoom = activeCrane.boomDirection === 'left';

  return (
    <div
      dir="ltr"
      onMouseEnter={() => setStripHovered(true)}
      onMouseLeave={() => {
        resetPointerPhysics();
        setStripHovered(false);
      }}
      className={`relative h-14 lg:h-[76px] overflow-visible select-none ${className}`}
    >
      {/* Inner clipped capsule displaying ONE crane at a time across the entire frame */}
      <div
        ref={stripRef}
        className="ec-strip-iris-open relative w-full h-full rounded-full overflow-hidden border backdrop-blur-md"
        style={{
          background: 'var(--crane-strip-bg)',
          borderColor: 'var(--crane-strip-border)',
          boxShadow: 'var(--crane-strip-glow)',
        }}
      >
        <Link
          ref={linkRef}
          to={localizedPath(`/fleet${activeCrane.hash}`)}
          aria-label={activeLabel}
          title={activeLabel}
          onPointerMove={handlePointerMove}
          onPointerLeave={resetPointerPhysics}
          onClick={() => emitExitSparks(activeIndex, 20, 1.2)}
          style={{ perspective: '420px' }}
          className="group relative z-10 block w-full h-full focus-visible:outline-2 focus-visible:outline-[#DCAC3F] focus-visible:outline-offset-[-2px]"
        >
          {/* Full-width edge-to-edge crane image spanning 100% of the capsule frame */}
          <span
            key={`frame-${activeCrane.id}`}
            className="ec-crane-fullframe-enter relative z-10 block w-full h-full transition-transform duration-150 ease-out will-change-transform"
            style={{
              transform: stripHovered
                ? 'translate3d(var(--shift-x, 0px), var(--shift-y, 0px), 8px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg)) scale(1.04)'
                : undefined,
            }}
          >
            <img
              src={activeCrane.src}
              alt={activeLabel}
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="async"
              className={`${activeCrane.motionClass} w-full h-full object-fill transition-all duration-500 ease-out`}
              style={{
                filter: stripHovered
                  ? 'saturate(1.22) contrast(1.08) brightness(1.06)'
                  : 'saturate(1.1) contrast(1.05)',
              }}
            />
          </span>

          {/* Subtle edge vignette so the full-width photo integrates smoothly with the crimson-gold rim */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background:
                'linear-gradient(90deg, rgba(45, 8, 12, 0.34) 0%, transparent 12%, transparent 88%, rgba(45, 8, 12, 0.34) 100%), linear-gradient(180deg, rgba(15, 23, 34, 0.22) 0%, transparent 25%, transparent 72%, rgba(0, 0, 0, 0.42) 100%)',
            }}
          />

          {/* Cursor spotlight sheen */}
          {stripHovered && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle 72px at var(--cursor-x, 50%) var(--cursor-y, 50%), rgba(254, 240, 138, 0.24) 0%, rgba(248, 113, 113, 0.1) 50%, transparent 100%)',
              }}
            />
          )}

          {/* Subtle corner beacon dot synced with active crane */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-2 ${
              isMirroredBoom ? 'right-3.5' : 'left-3.5'
            } w-1.5 h-1.5 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FDE047] ec-beacon-pulse`}
          />
        </Link>

        {/* Minimal clickable 3-segment sequential indicator at the lower edge */}
        <div
          role="tablist"
          aria-label={activeLabel}
          className="absolute bottom-1 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5"
        >
          {CRANE_SHOWCASE.map((crane, idx) => {
            const isActive = idx === activeIndex;
            const segLabel = crane.labels[currentLang];
            return (
              <button
                key={crane.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={segLabel}
                title={segLabel}
                onClick={(e) => selectCrane(idx, e)}
                className={`h-1 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-1 focus-visible:outline-[#FDE047] ${
                  isActive
                    ? 'w-6 bg-[#FDE047] shadow-[0_0_6px_rgba(253,224,71,0.9)]'
                    : 'w-2.5 bg-white/45 hover:bg-white/80'
                }`}
              />
            );
          })}
        </div>

        {/* Live Spark Particle Canvas Overlay */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 w-full h-full"
        />

        {/* Delicate Crimson-Frost Hairlines & Ambient Sparkles */}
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

      {/* Top-Exit Final Boom Section Only: clipped cleanly at the top frame border so only the last section emerges */}
      <div
        key={`boom-${activeCrane.id}-${stripHovered ? 'hover' : cycleKey}`}
        aria-hidden={false}
        style={{
          left: activeCrane.boomExitLeftPct,
          transition: 'left 480ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="pointer-events-none absolute top-0 -translate-x-1/2 z-30 w-0 h-0 overflow-visible"
      >
        {/* Clip slot whose bottom edge sits flush on the capsule's top border (y=0) */}
        <div className="pointer-events-none absolute bottom-0 left-[-68px] w-[136px] h-[52px] overflow-hidden">
          {/* Only the LAST telescoping boom section (آخر وصلة) sliding upward out of the top rim */}
          <div
            className={`pointer-events-none absolute -bottom-[2px] ${
              isMirroredBoom ? 'left-[54px]' : 'left-[18px]'
            } w-[64px] h-[34px] overflow-visible ${
              stripHovered
                ? 'opacity-100'
                : isMirroredBoom
                ? 'ec-boom-tip-out-left'
                : 'ec-boom-tip-out'
            }`}
          >
            <svg
              viewBox="0 0 64 34"
              className="w-full h-full overflow-visible drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]"
              style={
                isMirroredBoom
                  ? { transform: 'scaleX(-1)', transformOrigin: 'center center' }
                  : undefined
              }
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="ecBoomTipGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FEF08A" />
                  <stop offset="48%" stopColor="#DCAC3F" />
                  <stop offset="100%" stopColor="#854D0E" />
                </linearGradient>
              </defs>

              {/* Final inner telescoping box section emerging straight from behind the top border */}
              <path
                d="M8 34 L46 9 L51 17 L18 34 Z"
                fill="url(#ecBoomTipGrad)"
                stroke="#18181B"
                strokeWidth="0.9"
              />
              {/* Metallic top highlight bevel along the final section */}
              <line
                x1="12"
                y1="32"
                x2="45"
                y2="11"
                stroke="#FEF9C3"
                strokeWidth="0.9"
                strokeOpacity="0.8"
              />
              {/* Dark hazard band near boom head */}
              <path d="M35 16 L41 12 L45 19 L39 23 Z" fill="#18181B" opacity="0.85" />
              <line x1="37" y1="15" x2="41" y2="21.5" stroke="#FDE047" strokeWidth="1" strokeOpacity="0.85" />

              {/* Boom head pulley housing (x=50, y=13 maps directly to left:0 of outer anchor) */}
              <path
                d="M43 7 L56 9 L55 20 L43 17.5 Z"
                fill="#18181B"
                stroke="#FDE047"
                strokeWidth="1"
              />
              <circle
                cx="50"
                cy="13"
                r="4.2"
                fill="#27272A"
                stroke="#FDE047"
                strokeWidth="1.25"
              />
              <circle cx="50" cy="13" r="1.4" fill="#FDE047" />
              {/* Top warning beacon */}
              <circle
                cx="50"
                cy="5.5"
                r="2.2"
                fill="#EF4444"
                className="ec-beacon-pulse"
              />
              <circle cx="50" cy="5.5" r="1" fill="#FEF08A" />
            </svg>
          </div>
        </div>

        {/* Twin Wire Hoist Cable paying out vertically from the final tip's sheave wheel (94px total) */}
        <div
          className={`pointer-events-none absolute -top-[19px] left-0 -translate-x-1/2 w-[6px] h-[94px] ${
            stripHovered ? 'opacity-100' : 'ec-cargo-cable-drop'
          }`}
        >
          <svg
            viewBox="0 0 6 94"
            preserveAspectRatio="none"
            className="w-full h-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]"
            aria-hidden="true"
          >
            <line x1="1.8" y1="0" x2="1.8" y2="94" stroke="#E4E4E7" strokeWidth="1.05" />
            <line x1="4.2" y1="0" x2="4.2" y2="94" stroke="#A1A1AA" strokeWidth="1.05" />
          </svg>
        </div>

        {/* Hook Block + V-Spreader Slings + Transparent CRANES Logo + Active Crane Type Label right below */}
        <Link
          to={localizedPath(`/fleet${activeCrane.hash}`)}
          aria-label={`Egypt Cranes — ${activeLabel}`}
          className={`pointer-events-auto group/cargo absolute top-[72px] left-0 flex flex-col items-center focus-visible:outline-2 focus-visible:outline-[#DCAC3F] focus-visible:outline-offset-2 ${
            stripHovered ? 'ec-cargo-logo-rig-pinned' : 'ec-cargo-logo-rig'
          }`}
        >
          <svg
            viewBox="0 0 116 24"
            className="relative z-10 w-[106px] lg:w-[122px] h-[24px] overflow-visible -mb-[11px]"
            aria-hidden="true"
          >
            <line
              x1="58"
              y1="9"
              x2="49"
              y2="24"
              stroke="#E4E4E7"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <line
              x1="58"
              y1="9"
              x2="67"
              y2="24"
              stroke="#E4E4E7"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <rect
              x="52"
              y="0"
              width="12"
              height="9"
              rx="2"
              fill="#DCAC3F"
              stroke="#18181B"
              strokeWidth="1.1"
            />
            <circle cx="58" cy="4.5" r="2" fill="#18181B" />
            <circle cx="58" cy="10.2" r="1.8" fill="#FDE047" stroke="#18181B" strokeWidth="0.9" />
            <circle cx="49" cy="23.5" r="1.6" fill="#FDE047" stroke="#18181B" strokeWidth="0.7" />
            <circle cx="67" cy="23.5" r="1.6" fill="#FDE047" stroke="#18181B" strokeWidth="0.7" />
          </svg>

          <img
            src={CARGO_LOGO_SRC}
            alt="CRANES"
            className="ec-cargo-logo-img w-[106px] lg:w-[122px] h-auto object-contain select-none transition-transform duration-200 group-hover/cargo:scale-105"
            draggable={false}
          />

          {/* Active crane type label suspended cleanly directly beneath the transparent CRANES logo */}
          <span
            dir={currentLang === 'ar' ? 'rtl' : 'ltr'}
            className="ec-cargo-type-label mt-1 text-[11px] lg:text-xs font-bold tracking-wide leading-none whitespace-nowrap text-center"
          >
            {activeLabel}
          </span>
        </Link>
      </div>
    </div>
  );
};
