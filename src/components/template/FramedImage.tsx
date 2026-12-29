import React, { useState } from 'react';
import { ZoomIcon } from '../Icons';
import { useLanguageSwitch } from '../LanguageRouter';

interface FramedImageProps {
  src: string;
  alt: string;
  aspectClass?: string;
  showZoomHint?: boolean;
  className?: string;
}

/**
 * FlowTex-style framed image:
 * - Thin 1px white (50% opacity) corner "L" brackets inset ~15px horizontally / ~30px vertically
 * - Arm proportions ~200px x 70px (responsive max clamps for smaller cards)
 * - Hover animates brackets via transform + slow image zoom 1.00 -> 1.06 (600ms)
 * - Mirrored automatically in RTL via logical start/end classes
 */
export const FramedImage: React.FC<FramedImageProps> = ({
  src,
  alt,
  aspectClass = 'aspect-[3/4]',
  showZoomHint = false,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const { currentLang } = useLanguageSwitch();
  const isRtl = currentLang === 'ar';

  const [dimW, dimH] = aspectClass.includes('4/3')
    ? [800, 600]
    : aspectClass.includes('16/10')
      ? [1280, 800]
      : aspectClass.includes('16/9')
        ? [1280, 720]
        : [600, 800];

  return (
    <div
      data-photo-overlay
      className={`group relative overflow-hidden bg-[var(--surface-cad)] ${aspectClass} ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          width={dimW}
          height={dimH}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover brightness-[1.05] contrast-[1.06] saturate-[1.08] transition-[transform,filter] duration-[600ms] ease-out group-hover:scale-[1.06] group-hover:brightness-[1.13] group-hover:contrast-[1.08] group-hover:saturate-[1.15]"
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center p-6 text-center"
          style={{
            background:
              'linear-gradient(135deg, var(--surface-fallback-a), var(--surface-fallback-c))',
          }}
        >
          <span className="text-xs text-neutral-400">{alt || 'المقاولات التخصصية - كرينز'}</span>
        </div>
      )}

      {/* Lighter gradient scrim so photography stays bright and vivid */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/32 via-transparent to-black/10 pointer-events-none transition-opacity duration-500 group-hover:opacity-65"
      />

      {/* Specular diagonal light sheen sweeping across photo on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -start-1/2 w-1/2 opacity-0 skew-x-[-20deg] transition-[transform,opacity] duration-700 ease-out group-hover:opacity-100 group-hover:translate-x-[340%] rtl:group-hover:-translate-x-[340%]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(254,249,195,0.28) 48%, rgba(255,255,255,0.42) 52%, transparent 100%)',
        }}
      />

      {/* Top-Start L Bracket (inset ~15px start, ~30px top; illuminates gold on hover) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-[30px] start-[15px] w-[min(200px,72%)] h-[min(70px,38%)] border-t border-s border-white/70 group-hover:border-[#FDE047] transition-[transform,border-color,box-shadow] duration-500 ease-out group-hover:shadow-[-2px_-2px_14px_rgba(253,224,71,0.5)] ${
          isRtl
            ? 'group-hover:translate-x-[6px] group-hover:-translate-y-[6px]'
            : 'group-hover:-translate-x-[6px] group-hover:-translate-y-[6px]'
        }`}
      />

      {/* Bottom-End Mirrored L Bracket (illuminates gold on hover) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-[30px] end-[15px] w-[min(200px,72%)] h-[min(70px,38%)] border-b border-e border-white/70 group-hover:border-[#FDE047] transition-[transform,border-color,box-shadow] duration-500 ease-out group-hover:shadow-[2px_2px_14px_rgba(253,224,71,0.5)] ${
          isRtl
            ? 'group-hover:-translate-x-[6px] group-hover:translate-y-[6px]'
            : 'group-hover:translate-x-[6px] group-hover:translate-y-[6px]'
        }`}
      />

      {/* Optional Gallery Hover Zoom Icon */}
      {showZoomHint && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        >
          <span className="w-11 h-11 flex items-center justify-center border border-[#FDE047]/80 bg-black/60 text-[#FDE047] shadow-[0_0_20px_rgba(253,224,71,0.4)]">
            <ZoomIcon size={18} />
          </span>
        </span>
      )}
    </div>
  );
};
