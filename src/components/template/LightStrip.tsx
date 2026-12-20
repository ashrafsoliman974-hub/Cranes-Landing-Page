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
      className={`pointer-events-none absolute top-0 start-6 lg:start-[100px] end-0 h-[155px] sm:h-[185px] bg-[var(--strip-light)] z-0 ${className}`}
    />
  );
};
