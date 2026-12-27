import React from 'react';
import { Link } from 'react-router-dom';
import type { FleetCategoryId } from '../lib/types';

interface MiniatureWorkingCraneProps {
  category: FleetCategoryId;
  categoryLabel: string;
  href: string;
  hovered: boolean;
  cycleKey: number;
  isRtl: boolean;
  onSelect?: () => void;
}

const CARGO_LOGO_SRC = '/assets/aistudio/cranes_logo_transparent.png';

const BOOM_TIPS: Record<FleetCategoryId, { x: number; y: number; hookColor: string }> = {
  crawler: { x: 106, y: 12, hookColor: '#DCAC3F' },
  'all-terrain': { x: 106, y: 12, hookColor: '#DCAC3F' },
  'lattice-boom': { x: 106, y: 11, hookColor: '#DCAC3F' },
  'truck-mounted': { x: 106, y: 16, hookColor: '#DCAC3F' },
  'rough-terrain': { x: 106, y: 16, hookColor: '#DC2626' },
};

const CraneModelSvg: React.FC<{ category: FleetCategoryId }> = ({ category }) => {
  const tip = BOOM_TIPS[category] ?? BOOM_TIPS.crawler;

  return (
    <svg
      viewBox="0 0 120 76"
      className="w-full h-full overflow-visible drop-shadow-[0_4px_8px_rgba(0,0,0,0.62)]"
      aria-hidden="true"
    >
      <defs>
        {/* 3D metallic & paint gradients */}
        <linearGradient id="ecMiniYellow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="48%" stopColor="#EAB308" />
          <stop offset="100%" stopColor="#A16207" />
        </linearGradient>
        <linearGradient id="ecMiniWhite" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E4E4E7" />
          <stop offset="100%" stopColor="#A1A1AA" />
        </linearGradient>
        <linearGradient id="ecMiniSteel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#52525B" />
          <stop offset="50%" stopColor="#27272A" />
          <stop offset="100%" stopColor="#09090B" />
        </linearGradient>
        <linearGradient id="ecMiniGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#334155" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id="ecMiniChrome" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#71717A" />
          <stop offset="50%" stopColor="#F4F4F5" />
          <stop offset="100%" stopColor="#52525B" />
        </linearGradient>
        <radialGradient id="ecMiniGroundShadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ecMiniTire" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#3F3F46" />
          <stop offset="70%" stopColor="#18181B" />
          <stop offset="100%" stopColor="#09090B" />
        </radialGradient>
      </defs>

      {/* Soft grounded 3D contact shadow */}
      <ellipse cx="52" cy="70.5" rx="42" ry="3.2" fill="url(#ecMiniGroundShadow)" />

      {/* ────────────────── 1. CRAWLER CRANE (DEMAG Yellow) ────────────────── */}
      {category === 'crawler' && (
        <g>
          {/* Heavy steel crawler tracks */}
          <rect x="14" y="58.5" width="58" height="11.5" rx="5.5" fill="url(#ecMiniSteel)" stroke="#09090B" strokeWidth="1" />
          <rect x="17" y="61" width="52" height="6.5" rx="3" fill="#18181B" stroke="#52525B" strokeWidth="0.7" />
          {[22, 31, 40, 49, 58, 66].map((cx) => (
            <circle key={cx} cx={cx} cy="64.2" r="2.2" fill="#3F3F46" stroke="#09090B" strokeWidth="0.6" />
          ))}
          {/* Slewing ring turret base */}
          <rect x="33" y="55" width="22" height="4" rx="1" fill="#27272A" stroke="#09090B" strokeWidth="0.7" />

          {/* Rear counterweight stack */}
          <rect x="12" y="42" width="10" height="13.5" rx="1.2" fill="#3F3F46" stroke="#09090B" strokeWidth="0.8" />
          <line x1="12" y1="46.5" x2="22" y2="46.5" stroke="#18181B" strokeWidth="0.8" />
          <line x1="12" y1="51" x2="22" y2="51" stroke="#18181B" strokeWidth="0.8" />
          {/* Hazard stripes bottom-rear */}
          <rect x="12" y="53" width="10" height="2.5" fill="#DC2626" />
          <path d="M14 55.5 L16 53 M18 55.5 L20 53" stroke="#FEF08A" strokeWidth="1" />

          {/* Yellow upper machinery house */}
          <path d="M21 41 L55 41 L59 55 L21 55 Z" fill="url(#ecMiniYellow)" stroke="#18181B" strokeWidth="0.9" />
          {/* Side CRANES crimson accent bar */}
          <rect x="25" y="47.5" width="18" height="3.2" rx="0.6" fill="#B91C1C" />
          <rect x="31" y="44.2" width="6" height="2.6" rx="0.5" fill="#18181B" />
          {/* Operator cab */}
          <path d="M51 42 L61 42 L64 53.5 L51 53.5 Z" fill="url(#ecMiniYellow)" stroke="#18181B" strokeWidth="0.8" />
          <path d="M53.5 43.8 L60.2 43.8 L62.2 50.2 L53.5 50.2 Z" fill="url(#ecMiniGlass)" />

          {/* A-Frame gantry mast & tension guy cables */}
          <path d="M35 41 L27 25 L41 41" fill="none" stroke="#EAB308" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M35 41 L27 25 L41 41" fill="none" stroke="#18181B" strokeWidth="0.6" strokeLinejoin="round" />
          <line x1="27" y1="25" x2="15" y2="42" stroke="#18181B" strokeWidth="1" />
          <line x1="27" y1="25" x2="104" y2="12" stroke="#D4D4D8" strokeWidth="1.05" />
          <line x1="27" y1="27" x2="104" y2="14" stroke="#52525B" strokeWidth="0.8" />

          {/* Yellow Lattice Boom with cross-bracing */}
          <g>
            <path d="M52 43 L103 10 L108 14 L57 48 Z" fill="rgba(234,179,8,0.18)" />
            <line x1="52" y1="43" x2="103" y2="10" stroke="url(#ecMiniYellow)" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="57" y1="48" x2="108" y2="14" stroke="url(#ecMiniYellow)" strokeWidth="2.2" strokeLinecap="round" />
            {/* Lattice X-bracing */}
            <path
              d="M57 48 L60 38 L66 42 L69 32 L75 36 L78 26 L84 30 L87 20 L93 24 L96 14 L102 18"
              fill="none"
              stroke="#FACC15"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <line x1="52" y1="43" x2="103" y2="10" stroke="#18181B" strokeWidth="0.55" />
            <line x1="57" y1="48" x2="108" y2="14" stroke="#18181B" strokeWidth="0.55" />
          </g>
        </g>
      )}

      {/* ────────────────── 2. ALL-TERRAIN CRANE (DEMAG White/Grey) ────────────────── */}
      {category === 'all-terrain' && (
        <g>
          {/* Deployed outrigger stabilizer legs */}
          <path d="M16 58 L9 69 M8 69 L15 69" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />
          <path d="M74 58 L81 69 M75 69 L82 69" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />
          {/* Dark charcoal carrier body */}
          <rect x="14" y="51.5" width="62" height="10" rx="1.6" fill="url(#ecMiniSteel)" stroke="#09090B" strokeWidth="0.85" />
          {/* Front driver cab tint */}
          <path d="M64 52 L75 52 L76 59 L64 59 Z" fill="url(#ecMiniGlass)" opacity="0.85" />
          {/* Giant all-terrain tires */}
          {[28, 60].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="62" r="7.5" fill="url(#ecMiniTire)" stroke="#09090B" strokeWidth="0.8" />
              <circle cx={cx} cy="62" r="3.4" fill="#71717A" stroke="#18181B" strokeWidth="0.7" />
              <circle cx={cx} cy="62" r="1.4" fill="#D4D4D8" />
            </g>
          ))}
          {/* Striped counterweight */}
          <rect x="15" y="40" width="12" height="10.5" rx="1" fill="#F4F4F5" stroke="#18181B" strokeWidth="0.8" />
          <path d="M17 40 L15 44 M21 40 L15 50.5 M26 40 L20 50.5 M27 46 L24 50.5" stroke="#B91C1C" strokeWidth="1.8" />
          {/* White superstructure cab */}
          <path d="M27 38.5 L57 38.5 L61 51 L27 51 Z" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.85" />
          <rect x="30" y="44.8" width="17" height="3" rx="0.5" fill="#B91C1C" />
          <path d="M48.5 40.5 L56.5 40.5 L58.5 47.5 L48.5 47.5 Z" fill="url(#ecMiniGlass)" />

          {/* Hydraulic luffing ram */}
          <line x1="47" y1="45" x2="67" y2="30" stroke="url(#ecMiniChrome)" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="47" y1="45" x2="58" y2="36.8" stroke="#3F3F46" strokeWidth="4" strokeLinecap="round" />

          {/* Heavy telescopic box boom */}
          <path d="M35 42 L102 9 L107 15 L41 48 Z" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.85" />
          <path d="M72 24 L102 9 L107 15 L76 30 Z" fill="url(#ecMiniSteel)" stroke="#09090B" strokeWidth="0.7" />
          <line x1="39" y1="43" x2="103" y2="11" stroke="#FFFFFF" strokeWidth="0.8" strokeOpacity="0.8" />
        </g>
      )}

      {/* ────────────────── 3. LATTICE-BOOM MOBILE (LIEBHERR White/Grey) ────────────────── */}
      {category === 'lattice-boom' && (
        <g>
          {/* Deployed outriggers */}
          <path d="M12 58 L7 69 M6 69 L12 69" stroke="#71717A" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M77 58 L82 69 M77 69 L83 69" stroke="#71717A" strokeWidth="1.9" strokeLinecap="round" />
          {/* Long dark multi-axle chassis */}
          <rect x="12" y="54" width="66" height="8.5" rx="1.2" fill="url(#ecMiniSteel)" stroke="#09090B" strokeWidth="0.85" />
          {/* Highway front cab */}
          <path d="M62 46 L77 46 L79 62 L62 62 Z" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.85" />
          <path d="M66 48.2 L76 48.2 L77.2 54.5 L66 54.5 Z" fill="url(#ecMiniGlass)" />
          {/* 4 axles */}
          {[20, 31, 49, 60].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="64" r="5.6" fill="url(#ecMiniTire)" stroke="#09090B" strokeWidth="0.7" />
              <circle cx={cx} cy="64" r="2.3" fill="#A1A1AA" />
            </g>
          ))}
          {/* White upper carrier & counterweight */}
          <rect x="14" y="42" width="12" height="12" rx="1" fill="#D4D4D8" stroke="#18181B" strokeWidth="0.8" />
          <rect x="14" y="45" width="12" height="2" fill="#B91C1C" />
          <path d="M25 41 L54 41 L56 54 L25 54 Z" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.85" />
          <rect x="28" y="47" width="16" height="2.8" rx="0.4" fill="#B91C1C" />
          <path d="M47 43 L53 43 L54 49 L47 49 Z" fill="url(#ecMiniGlass)" />

          {/* Rear derrick A-frame mast & pendant cables */}
          <path d="M35 42 L26 24 L42 42" fill="none" stroke="#E4E4E7" strokeWidth="1.9" strokeLinejoin="round" />
          <line x1="26" y1="24" x2="104" y2="11" stroke="#E4E4E7" strokeWidth="1" />
          <line x1="26" y1="24" x2="16" y2="42" stroke="#52525B" strokeWidth="0.95" />

          {/* Silver-white Lattice Boom */}
          <g>
            <path d="M47 44 L103 9 L108 13 L53 48 Z" fill="rgba(255,255,255,0.16)" />
            <line x1="47" y1="44" x2="103" y2="9" stroke="url(#ecMiniWhite)" strokeWidth="2.1" strokeLinecap="round" />
            <line x1="53" y1="48" x2="108" y2="13" stroke="url(#ecMiniWhite)" strokeWidth="2.1" strokeLinecap="round" />
            <path
              d="M53 48 L56 38 L62 42 L65 32 L71 36 L74 26 L80 30 L83 20 L89 24 L92 14 L98 18 L101 10"
              fill="none"
              stroke="#E4E4E7"
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <line x1="47" y1="44" x2="103" y2="9" stroke="#27272A" strokeWidth="0.5" />
            <line x1="53" y1="48" x2="108" y2="13" stroke="#27272A" strokeWidth="0.5" />
          </g>
        </g>
      )}

      {/* ────────────────── 4. TRUCK-MOUNTED CRANE (GROVE 5-Axle White) ────────────────── */}
      {category === 'truck-mounted' && (
        <g>
          {/* Long dark steel truck frame */}
          <rect x="11" y="54.5" width="76" height="8" rx="1.4" fill="url(#ecMiniSteel)" stroke="#09090B" strokeWidth="0.85" />
          {/* Hazard front bumper & chrome tank */}
          <rect x="79" y="57.5" width="8" height="4" rx="0.8" fill="#D4D4D8" />
          <rect x="44" y="56" width="8" height="5" rx="1" fill="#A1A1AA" stroke="#18181B" strokeWidth="0.6" />
          {/* Highway truck driver cab (right) */}
          <path d="M68 43 L83 43 L86 58 L68 58 Z" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.85" />
          <path d="M72 45 L82 45 L83.8 52 L72 52 Z" fill="url(#ecMiniGlass)" />
          {/* 5 highway axles */}
          {[19, 29, 39, 57, 73].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="64" r="5.3" fill="url(#ecMiniTire)" stroke="#09090B" strokeWidth="0.7" />
              <circle cx={cx} cy="64" r="2.2" fill="#E4E4E7" />
            </g>
          ))}
          {/* White rear crane turret & counterweight */}
          <rect x="12" y="42" width="12" height="12.5" rx="1" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.8" />
          <rect x="23" y="40.5" width="24" height="14" rx="1.2" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.85" />
          <rect x="26" y="47" width="16" height="3" rx="0.4" fill="#B91C1C" />
          <path d="M38 42.5 L45 42.5 L46 48 L38 48 Z" fill="url(#ecMiniGlass)" />
          {/* Hydraulic cylinder */}
          <line x1="42" y1="45" x2="62" y2="33" stroke="url(#ecMiniChrome)" strokeWidth="2.8" strokeLinecap="round" />
          {/* Bold white telescopic box boom */}
          <path d="M27 42 L103 12 L108 19 L34 48.5 Z" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.85" />
          <line x1="33" y1="43" x2="103" y2="14.5" stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.9" />
          {/* Red brand stripe along boom */}
          <line x1="53" y1="36.2" x2="71" y2="29" stroke="#B91C1C" strokeWidth="2.4" strokeLinecap="round" />
          {/* Collars */}
          <line x1="78" y1="22" x2="82" y2="29" stroke="#27272A" strokeWidth="1.8" />
          <line x1="90" y1="17" x2="94" y2="24" stroke="#27272A" strokeWidth="1.8" />
        </g>
      )}

      {/* ────────────────── 5. ROUGH-TERRAIN CRANE (LIEBHERR White + Giant Tires) ────────────────── */}
      {category === 'rough-terrain' && (
        <g>
          {/* Compact rough-terrain steel chassis */}
          <rect x="20" y="49" width="52" height="12" rx="2" fill="url(#ecMiniSteel)" stroke="#09090B" strokeWidth="0.9" />
          {/* Front & rear outrigger legs */}
          <rect x="16" y="51" width="4" height="12" rx="1" fill="#52525B" stroke="#09090B" strokeWidth="0.6" />
          <rect x="72" y="51" width="4" height="12" rx="1" fill="#52525B" stroke="#09090B" strokeWidth="0.6" />
          {/* Oversized aggressive-tread off-road tires */}
          {[31, 61].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="60.5" r="9.4" fill="url(#ecMiniTire)" stroke="#09090B" strokeWidth="0.9" />
              <circle cx={cx} cy="60.5" r="7.4" fill="none" stroke="#3F3F46" strokeWidth="1.2" strokeDasharray="2.5 2" />
              <circle cx={cx} cy="60.5" r="3.9" fill="#52525B" stroke="#09090B" strokeWidth="0.7" />
              <circle cx={cx} cy="60.5" r="1.5" fill="#D4D4D8" />
            </g>
          ))}
          {/* Boxy rear white counterweight */}
          <rect x="17" y="38.5" width="16" height="11" rx="1.2" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.85" />
          <rect x="19" y="43.5" width="12" height="2.6" rx="0.4" fill="#B91C1C" />
          {/* Elevated centered white operator cab */}
          <path d="M36 37 L53 37 L56 49.5 L36 49.5 Z" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.85" />
          <path d="M39 39.2 L51.5 39.2 L53.6 46 L39 46 Z" fill="url(#ecMiniGlass)" />
          {/* Hydraulic lift piston */}
          <line x1="48" y1="44" x2="68" y2="31" stroke="url(#ecMiniChrome)" strokeWidth="3" strokeLinecap="round" />
          {/* Thick chunky white rough-terrain telescopic boom */}
          <path d="M29 40 L102 12 L108 19 L36 47 Z" fill="url(#ecMiniWhite)" stroke="#18181B" strokeWidth="0.9" />
          <line x1="56" y1="33.5" x2="72" y2="27.2" stroke="#B91C1C" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="34" y1="41" x2="102" y2="14" stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.85" />
        </g>
      )}

      {/* Boom head block + pulley sheave wheel (shared exact anchor for hoist cable) */}
      <circle
        cx={tip.x}
        cy={tip.y}
        r="3.4"
        fill={category === 'rough-terrain' ? '#B91C1C' : '#18181B'}
        stroke="#FDE047"
        strokeWidth="1.2"
      />
      <circle cx={tip.x} cy={tip.y} r="1.2" fill="#FDE047" />
      {/* Pulsing aviation warning beacon */}
      <circle
        cx={tip.x + 1.5}
        cy={tip.y - 4.4}
        r="1.9"
        fill="#EF4444"
        className="ec-beacon-pulse"
      />
      <circle cx={tip.x + 1.5} cy={tip.y - 4.4} r="0.85" fill="#FEF08A" />
    </svg>
  );
};

/**
 * 3D-shaded miniature working crane placed directly beside the header photo frame.
 * Changes its silhouette, axles/tracks, colors, boom style, and hook block to match
 * the currently displayed Fleet crane category, rolling smoothly in and lowering the
 * transparent CRANES logo from its boom tip sheave pulley.
 */
export const MiniatureWorkingCrane: React.FC<MiniatureWorkingCraneProps> = ({
  category,
  categoryLabel,
  href,
  hovered,
  cycleKey,
  isRtl,
  onSelect,
}) => {
  const tip = BOOM_TIPS[category] ?? BOOM_TIPS.crawler;
  const tipLeftPct = `${(tip.x / 120) * 100}%`;
  const tipTopPct = `${(tip.y / 76) * 100}%`;

  return (
    <div
      key={`mini-${category}-${hovered ? 'hover' : cycleKey}`}
      className="relative w-[86px] h-[56px] lg:w-[120px] lg:h-[76px] shrink-0 overflow-visible"
    >
      {/* Subtle brushed-metal rail/ground track beneath the miniature crane */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1 bottom-[3px] h-[1.5px] rounded-full opacity-75"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(220,172,63,0.7) 25%, rgba(253,224,71,0.95) 55%, rgba(220,172,63,0.7) 85%, transparent 100%)',
        }}
      />

      {/* Driving/working miniature crane body */}
      <div
        className={`relative w-full h-full overflow-visible ${
          hovered ? 'opacity-100' : 'ec-mini-crane-drive'
        }`}
      >
        <CraneModelSvg category={category} />

        {/* Twin Wire Hoist Cable descending vertically from the exact boom tip pulley */}
        <div
          style={{ left: tipLeftPct, top: tipTopPct }}
          className={`pointer-events-none absolute -translate-x-1/2 w-[5px] h-[66px] ${
            hovered ? 'opacity-100' : 'ec-cargo-cable-drop'
          }`}
        >
          <svg
            viewBox="0 0 6 66"
            preserveAspectRatio="none"
            className="w-full h-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
            aria-hidden="true"
          >
            <line x1="1.8" y1="0" x2="1.8" y2="66" stroke="#E4E4E7" strokeWidth="1.05" />
            <line x1="4.2" y1="0" x2="4.2" y2="66" stroke="#A1A1AA" strokeWidth="1.05" />
          </svg>
        </div>

        {/* Hook Block + V-Spreader Slings + Suspended Transparent CRANES Logo + Category Label */}
        <Link
          to={href}
          onClick={onSelect}
          style={{
            left: tipLeftPct,
            top: `calc(${tipTopPct} + 63px)`,
          }}
          aria-label={`Specialized Contracting - CRANES — ${categoryLabel}`}
          className={`pointer-events-auto group/cargo absolute flex flex-col items-center focus-visible:outline-2 focus-visible:outline-[#DCAC3F] focus-visible:outline-offset-2 ${
            hovered ? 'ec-cargo-logo-rig-pinned' : 'ec-mini-cargo-drop'
          }`}
        >
          <svg
            viewBox="0 0 116 24"
            className="relative z-10 w-[88px] lg:w-[106px] h-[20px] lg:h-[22px] overflow-visible -mb-[9px]"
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
              fill={tip.hookColor}
              stroke="#18181B"
              strokeWidth="1.1"
            />
            <circle cx="58" cy="4.5" r="2" fill="#18181B" />
            <circle
              cx="58"
              cy="10.2"
              r="1.8"
              fill="#FDE047"
              stroke="#18181B"
              strokeWidth="0.9"
            />
            <circle
              cx="49"
              cy="23.5"
              r="1.6"
              fill="#FDE047"
              stroke="#18181B"
              strokeWidth="0.7"
            />
            <circle
              cx="67"
              cy="23.5"
              r="1.6"
              fill="#FDE047"
              stroke="#18181B"
              strokeWidth="0.7"
            />
          </svg>

          <img
            src={CARGO_LOGO_SRC}
            alt="CRANES"
            className="ec-cargo-logo-img w-[88px] lg:w-[106px] h-auto object-contain select-none transition-transform duration-200 group-hover/cargo:scale-105"
            draggable={false}
          />

          <span
            dir={isRtl ? 'rtl' : 'ltr'}
            className="ec-cargo-type-label mt-0.5 text-[10px] lg:text-[11px] font-bold tracking-wide leading-none whitespace-nowrap text-center"
          >
            {categoryLabel}
          </span>
        </Link>
      </div>
    </div>
  );
};
