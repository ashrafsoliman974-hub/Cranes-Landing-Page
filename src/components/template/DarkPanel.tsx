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
      className={`relative mx-4 lg:mx-0 lg:ms-[var(--panel-inset)] mt-6 lg:-mt-7 bg-[var(--panel-dark)]/90 backdrop-blur-[2px] border-t border-[var(--line)]/25 ${className}`}
    >
      {children}
    </section>
  );
};
