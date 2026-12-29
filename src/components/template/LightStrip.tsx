import React from 'react';

interface LightStripProps {
  className?: string;
}

/**
 * Decorative light-gray (#F0F0F0) offset block behind the card row.
 * Desktop reference offset: 221px from start edge (100px inside DarkPanel) and
 * 223px from top (64px below DarkPanel top).
 */
export const LightStrip: React.FC<LightStripProps> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 start-6 lg:start-[100px] end-0 h-[155px] sm:h-[185px] overflow-hidden z-0 ${className}`}
      style={{
        background: 'var(--strip-glow-bg)',
        boxShadow: 'var(--strip-rim-shadow)',
      }}
    >
      {/* Top golden edge glow bar */}
      <span
        className="absolute inset-x-0 top-0 h-[2px]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(220,172,63,0.85) 20%, #FDE047 50%, rgba(220,172,63,0.85) 80%, transparent 100%)',
          boxShadow: '0 0 14px rgba(253, 224, 71, 0.7)',
        }}
      />
      {/* Moving specular light beam sweep */}
      <span
        className="ec-light-strip-sweep absolute inset-y-0 left-0 w-1/3"
        style={{
          background:
            'linear-gradient(105deg, transparent 0%, rgba(253,224,71,0.22) 38%, rgba(255,255,255,0.65) 50%, rgba(253,224,71,0.18) 62%, transparent 100%)',
        }}
      />
      {/* Bottom ambient gold wash */}
      <span
        className="absolute inset-x-0 bottom-0 h-[2px]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(220,172,63,0.6) 30%, rgba(253,224,71,0.9) 55%, rgba(185,28,28,0.45) 80%, transparent 100%)',
        }}
      />
    </div>
  );
};
