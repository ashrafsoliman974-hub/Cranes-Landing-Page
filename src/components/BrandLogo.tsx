import React from 'react';

export interface BrandLogoProps {
  /**
   * Kept for backwards compatibility with callers.
   * Renders the official Egypt Cranes logo asset.
   */
  variant?: 'original' | 'white';
  accentRed?: boolean;
  className?: string;
}

const ATTACHED_LOGO_SRC =
  '/assets/aistudio/egypt-cranes-logo-CKfYhkQt_d61f4e0c.webp';

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = '' }) => {
  const hasHeightClass = /\bh-\d/.test(className);

  return (
    <span className="inline-flex items-center select-none shrink-0">
      <img
        src={ATTACHED_LOGO_SRC}
        alt="Egypt Cranes"
        width={800}
        height={501}
        loading="eager"
        decoding="async"
        className={`${hasHeightClass ? '' : 'h-14 sm:h-16'} w-auto object-contain drop-shadow-[0_1px_10px_rgba(0,0,0,0.65)] ${className}`.trim()}
      />
    </span>
  );
};
