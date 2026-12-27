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
          className="w-full h-full object-cover transition-transform duration-[600ms] ease-out group-hover:scale-[1.06]"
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

      {/* Subtle gradient scrim for bracket contrast */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20 pointer-events-none"
      />

      {/* Top-Start L Bracket (inset ~15px start, ~30px top; arms ~200px x 70px) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-[30px] start-[15px] w-[min(200px,72%)] h-[min(70px,38%)] border-t border-s border-white/60 transition-transform duration-500 ease-out ${
          isRtl
            ? 'group-hover:translate-x-[6px] group-hover:-translate-y-[6px]'
            : 'group-hover:-translate-x-[6px] group-hover:-translate-y-[6px]'
        }`}
      />

      {/* Bottom-End Mirrored L Bracket (inset ~15px end, ~30px bottom) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-[30px] end-[15px] w-[min(200px,72%)] h-[min(70px,38%)] border-b border-e border-white/60 transition-transform duration-500 ease-out ${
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
          <span className="w-11 h-11 flex items-center justify-center border border-white/60 bg-black/60 text-white">
            <ZoomIcon size={18} />
          </span>
        </span>
      )}
    </div>
  );
};
