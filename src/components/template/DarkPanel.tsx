import React from 'react';

interface DarkPanelProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Near-black (#1A1A15 / rgba(0,0,0,0.85)) content panel starting at
 * 159px top / 121px start edge on desktop, overlapping slightly below the PageHero title.
 */
export const DarkPanel: React.FC<DarkPanelProps> = ({
  children,
  className = '',
}) => {
  return (
    <section
      className={`relative mx-4 lg:mx-0 lg:ms-[var(--panel-inset)] mt-6 lg:-mt-7 bg-[var(--panel-dark)]/82 backdrop-blur-[4px] border-t border-[#DCAC3F]/45 ${className}`}
      style={{ boxShadow: 'var(--panel-rim-glow)' }}
    >
      {/* Top horizontal golden light beam */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-[1px] h-[2px]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(220,172,63,0.75) 18%, rgba(253,224,71,0.95) 50%, rgba(220,172,63,0.75) 82%, transparent 100%)',
          boxShadow: '0 0 18px rgba(220, 172, 63, 0.5)',
        }}
      />
      {/* Subtle top-edge ambient spotlight wash */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-44"
        style={{
          background:
            'radial-gradient(65% 100% at 50% 0%, var(--ambient-gold) 0%, transparent 72%)',
        }}
      />
      <div className="relative z-[1]">{children}</div>
    </section>
  );
};
