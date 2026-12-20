import React from 'react';
import { motion } from 'framer-motion';
import { MOTION_DURATION, MOTION_EASE } from '../../design-tokens/motion';
import { useLanguageSwitch } from '../LanguageRouter';

export interface TabItem {
  id: string;
  label: string;
}

interface VerticalTabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
}

/**
 * Desktop: Vertical rotated tabs along start edge (~72px from edge).
 * Mobile/Tablet (<1024px): Horizontal tabs above DarkPanel.
 */
export const VerticalTabs: React.FC<VerticalTabsProps> = ({
  tabs,
  activeTab,
  onChange,
}) => {
  const { currentLang } = useLanguageSwitch();
  const isRtl = currentLang === 'ar';
  const isLatin = currentLang === 'en';

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
    orientation: 'vertical' | 'horizontal'
  ) => {
    if (tabs.length === 0) return;
    let nextIdx: number | null = null;
    if (orientation === 'vertical') {
      if (e.key === 'ArrowDown') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    } else {
      if (e.key === 'ArrowRight') {
        nextIdx = isRtl
          ? (idx - 1 + tabs.length) % tabs.length
          : (idx + 1) % tabs.length;
      } else if (e.key === 'ArrowLeft') {
        nextIdx = isRtl
          ? (idx + 1) % tabs.length
          : (idx - 1 + tabs.length) % tabs.length;
      }
    }
    if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = tabs[nextIdx];
      onChange(targetTab.id);
      const selector = `[data-tab-orientation="${orientation}"][data-tab-id="${targetTab.id}"]`;
      document.querySelector<HTMLButtonElement>(selector)?.focus();
    }
  };

  return (
    <>
      {/* Desktop Vertical Rail (~72px from start edge) */}
      <div
        role="tablist"
        aria-orientation="vertical"
        className="hidden lg:flex absolute top-[184px] start-[var(--tabs-inset)] z-[var(--z-panel)] flex-col items-center gap-5 xl:gap-7"
      >
        {tabs.map((tab, idx) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              id={`tab-desktop-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              data-tab-orientation="vertical"
              data-tab-id={tab.id}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx, 'vertical')}
              style={{
                writingMode: 'vertical-rl',
                fontSize: 'var(--tab-size)',
                letterSpacing: isLatin ? 'var(--tab-tracking)' : '0.04em',
              }}
              className={`relative py-2 px-1 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
                isLatin ? 'rotate-180 uppercase font-medium' : 'font-medium'
              } ${
                active
                  ? 'text-[var(--accent-gold)]'
                  : 'text-[var(--white)] hover:text-[var(--accent-gold)]'
              }`}
            >
              {tab.label}
              {active && (
                <motion.span
                  layoutId="vertical-tab-underline"
                  transition={{
                    duration: MOTION_DURATION.tabCrossfade,
                    ease: MOTION_EASE.smooth,
                  }}
                  className={`absolute top-0 bottom-0 w-[1.5px] bg-[var(--accent-gold)] ${
                    isRtl ? 'end-0' : 'start-0'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Mobile / Tablet Horizontal Tabs */}
      <div
        role="tablist"
        aria-orientation="horizontal"
        className="flex lg:hidden items-center gap-6 px-4 mt-6 overflow-x-auto"
      >
        {tabs.map((tab, idx) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              id={`tab-mobile-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              data-tab-orientation="horizontal"
              data-tab-id={tab.id}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx, 'horizontal')}
              style={{
                fontSize: 'var(--tab-size)',
                letterSpacing: isLatin ? 'var(--tab-tracking)' : '0.02em',
              }}
              className={`relative py-2.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
                isLatin ? 'uppercase font-medium' : 'font-medium'
              } ${
                active
                  ? 'text-[var(--accent-gold)]'
                  : 'text-[var(--white)] hover:text-[var(--accent-gold)]'
              }`}
            >
              {tab.label}
              {active && (
                <motion.span
                  layoutId="mobile-tab-underline"
                  transition={{
                    duration: MOTION_DURATION.tabCrossfade,
                    ease: MOTION_EASE.smooth,
                  }}
                  className="absolute bottom-0 inset-x-0 h-[1.5px] bg-[var(--accent-gold)]"
                />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
};
