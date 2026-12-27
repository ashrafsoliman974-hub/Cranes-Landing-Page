import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { resolvePublicText, type FleetCategoryId } from '../lib/types';
import { useFleetData } from '../lib/usePublicData';
import { useLanguageSwitch } from './LanguageRouter';
import { MiniatureWorkingCrane } from './MiniatureWorkingCrane';

interface HeaderCraneStripProps {
  className?: string;
}

interface FleetShowcaseSlide {
  id: string;
  src: string;
  objectPosition: string;
  category: FleetCategoryId;
  hash: string;
  brand: string;
  model: string;
  capacity: string;
  categoryLabel: string;
  motionClass: string;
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

const CATEGORY_MOTION: Record<FleetCategoryId, string> = {
  crawler: 'ec-crane-work-crawler',
  'all-terrain': 'ec-crane-work-allterrain',
  'lattice-boom': 'ec-crane-work-crawler',
  'truck-mounted': 'ec-crane-work-telescopic',
  'rough-terrain': 'ec-crane-work-allterrain',
};

const CATEGORY_ORDER: FleetCategoryId[] = [
  'crawler',
  'all-terrain',
  'lattice-boom',
  'truck-mounted',
  'rough-terrain',
];

const HEADER_PANORAMIC_MEDIA: Partial<
  Record<FleetCategoryId, { src: string; objectPosition: string }>
> = {
  crawler: {
    src: '/src/assets/images/header_crawler_wide_1798392444047.jpg',
    objectPosition: '50% 54%',
  },
  'all-terrain': {
    src: '/src/assets/images/header_allterrain_wide_1798392444943.jpg',
    objectPosition: '50% 56%',
  },
  'lattice-boom': {
    src: '/src/assets/images/header_lattice_wide_1798392445258.jpg',
    objectPosition: '50% 56%',
  },
  'truck-mounted': {
    src: '/src/assets/images/header_truck_wide_1798392445590.jpg',
    objectPosition: '50% 54%',
  },
  'rough-terrain': {
    src: '/src/assets/images/header_rough_wide_1798392446591.jpg',
    objectPosition: '50% 48%',
  },
};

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
 * Full-frame single-crane header showcase pulling exactly one flagship 3:4 photo
 * per Fleet category. Displays each crane alone with zero slider controls or
 * indicators while preserving its exact 3:4 proportions via a feathered full-bleed
 * ambient backdrop, keeping the live working crane animation, top-exit telescoping
 * boom, hoist cables, suspended CRANES logo, and active category label underneath.
 */
export const HeaderCraneStrip: React.FC<HeaderCraneStripProps> = ({
  className = '',
}) => {
  const { currentLang, localizedPath } = useLanguageSwitch();
  const { categories, items } = useFleetData();

  const slides = useMemo<FleetShowcaseSlide[]>(() => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const picked: FleetShowcaseSlide[] = [];
    const seenUrls = new Set<string>();

    // Exactly one flagship photo per fleet category in canonical order
    for (const catId of CATEGORY_ORDER) {
      const candidate = items.find(
        (it) =>
          it.category === catId &&
          it.imageUrl &&
          !seenUrls.has(it.imageUrl)
      );
      if (!candidate) continue;
      const panoramic = HEADER_PANORAMIC_MEDIA[catId];
      const resolvedSrc = panoramic?.src ?? candidate.imageUrl;
      if (!resolvedSrc || seenUrls.has(resolvedSrc)) continue;
      seenUrls.add(resolvedSrc);
      const catMeta = catMap.get(catId);
      picked.push({
        id: candidate.id,
        src: resolvedSrc,
        objectPosition: panoramic?.objectPosition ?? '50% 50%',
        category: catId,
        hash: `#${catId}`,
        brand: candidate.brand,
        model: candidate.model,
        capacity: candidate.capacity,
        categoryLabel: catMeta
          ? resolvePublicText(catMeta.title, currentLang)
          : catId,
        motionClass: CATEGORY_MOTION[catId] ?? 'ec-crane-work-telescopic',
      });
    }

    // Fallback if none matched canonical category order
    if (picked.length === 0) {
      for (const candidate of items) {
        const panoramic = HEADER_PANORAMIC_MEDIA[candidate.category];
        const resolvedSrc = panoramic?.src ?? candidate.imageUrl;
        if (!resolvedSrc || seenUrls.has(resolvedSrc)) continue;
        seenUrls.add(resolvedSrc);
        const catMeta = catMap.get(candidate.category);
        picked.push({
          id: candidate.id,
          src: resolvedSrc,
          objectPosition: panoramic?.objectPosition ?? '50% 50%',
          category: candidate.category,
          hash: `#${candidate.category}`,
          brand: candidate.brand,
          model: candidate.model,
          capacity: candidate.capacity,
          categoryLabel: catMeta
            ? resolvePublicText(catMeta.title, currentLang)
            : candidate.category,
          motionClass:
            CATEGORY_MOTION[candidate.category] ?? 'ec-crane-work-telescopic',
        });
        if (picked.length >= 5) break;
      }
    }

    return picked;
  }, [categories, items, currentLang]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [stripHovered, setStripHovered] = useState(false);
  const [cycleKey, setCycleKey] = useState(1);

  const stripRef = useRef<HTMLAnchorElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<SparkParticle[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTrailAtRef = useRef<number>(0);
  const reducedMotionRef = useRef<boolean>(false);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const activeSlide = slides[safeIndex];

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

  const emitCenterSparks = useCallback(
    (count = 12, power = 0.85) => {
      const strip = stripRef.current;
      if (!strip || strip.clientWidth === 0) return;
      emitSparks(strip.clientWidth / 2, 4, count, power);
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
    if (stripHovered || slides.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
      setCycleKey((prev) => prev + 1);
      window.setTimeout(() => emitCenterSparks(12, 0.85), 220);
    }, 5400);
    return () => window.clearInterval(id);
  }, [stripHovered, slides.length, emitCenterSparks]);

  const handleStripPointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const strip = stripRef.current;
    if (!strip) return;
    const now = performance.now();
    if (now - lastTrailAtRef.current > 64) {
      lastTrailAtRef.current = now;
      const rect = strip.getBoundingClientRect();
      emitSparks(e.clientX - rect.left, e.clientY - rect.top, 2, 0.55);
    }
  };

  if (!activeSlide) {
    return null;
  }

  return (
    <div
      dir="ltr"
      onMouseEnter={() => setStripHovered(true)}
      onMouseLeave={() => setStripHovered(false)}
      className={`relative h-14 lg:h-[76px] items-center justify-center overflow-visible select-none ${className}`}
    >
      {/* Photo frame paired beside its matching 3D working miniature crane */}
      <div className="flex items-center justify-center gap-2 lg:gap-3 h-full overflow-visible">
        <div className="relative w-[162px] lg:w-[224px] h-full shrink-0 overflow-visible">
          <Link
            ref={stripRef}
            to={localizedPath(`/fleet${activeSlide.hash}`)}
            onClick={() => emitCenterSparks(18, 1.15)}
            onPointerMove={handleStripPointerMove}
            aria-label={`${activeSlide.categoryLabel} — ${activeSlide.brand} ${activeSlide.model}`}
            title={`${activeSlide.categoryLabel} · ${activeSlide.brand} ${activeSlide.model} (${activeSlide.capacity})`}
            className="ec-strip-iris-open group/frame relative block w-full h-full rounded-2xl overflow-hidden border backdrop-blur-md focus-visible:outline-2 focus-visible:outline-[#FDE047]"
            style={{
              background: 'var(--crane-strip-bg)',
              borderColor: 'var(--crane-strip-border)',
              boxShadow: 'var(--crane-strip-glow)',
            }}
          >
          {/* Single active crane photo in razor-sharp undistorted panoramic proportions */}
          <div
            key={`crane-${activeSlide.id}`}
            className="relative z-[2] w-full h-full overflow-hidden ec-crane-fullframe-enter"
          >
            <img
              src={activeSlide.src}
              alt={`${activeSlide.brand} ${activeSlide.model}`}
              width={1344}
              height={768}
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="async"
              style={{ objectPosition: activeSlide.objectPosition }}
              className={`w-full h-full object-cover contrast-[1.06] saturate-[1.08] brightness-[1.03] transition-transform duration-500 ${activeSlide.motionClass} group-hover/frame:scale-[1.04]`}
            />
          </div>

          {/* Outer golden corner L-brackets framing the live showcase */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-20 top-1.5 start-2 w-2.5 h-2.5 border-t border-s border-[#FDE047]/80"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-20 top-1.5 end-2 w-2.5 h-2.5 border-t border-e border-[#FDE047]/80"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-20 bottom-1.5 start-2 w-2.5 h-2.5 border-b border-s border-[#FDE047]/80"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-20 bottom-1.5 end-2 w-2.5 h-2.5 border-b border-e border-[#FDE047]/80"
          />

          {/* Live Spark Particle Canvas Overlay */}
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 w-full h-full"
          />

          {/* Delicate Ambient Sparkles */}
          <svg
            viewBox="0 0 400 54"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 w-full h-full"
          >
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
            className="ec-frost-sweep pointer-events-none absolute z-10 inset-y-0 left-0 w-20"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(254,226,226,0.18) 50%, transparent 100%)',
            }}
          />
          </Link>
        </div>

        {/* Matching 3D miniature crane driving beside the photo frame and carrying the CRANES logo */}
        <MiniatureWorkingCrane
          category={activeSlide.category}
          categoryLabel={activeSlide.categoryLabel}
          href={localizedPath(`/fleet${activeSlide.hash}`)}
          hovered={stripHovered}
          cycleKey={cycleKey}
          isRtl={currentLang === 'ar'}
          onSelect={() => emitCenterSparks(18, 1.15)}
        />
      </div>
    </div>
  );
};
