import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../lib/theme';

interface ThemeToggleProps {
  variant?: 'icon' | 'compact';
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'icon',
  className = '',
}) => {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const shouldReduceMotion = useReducedMotion();
  const isLight = theme === 'light';
  const label = isLight ? t('nav.switchToDark') : t('nav.switchToLight');

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        aria-pressed={isLight}
        title={label}
        className={`inline-flex items-center gap-2 h-8 px-2.5 rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] text-xs text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${className}`}
      >
        {isLight ? (
          <Moon size={14} strokeWidth={1.6} aria-hidden="true" />
        ) : (
          <Sun size={14} strokeWidth={1.6} aria-hidden="true" />
        )}
        <span>{isLight ? t('nav.themeDark') : t('nav.themeLight')}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isLight}
      title={label}
      className={`relative w-9 h-9 rounded-xl inline-flex items-center justify-center border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-md text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/10 transition-colors cursor-pointer shrink-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, rotate: -35, scale: 0.7 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, rotate: 35, scale: 0.7 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
          className="flex items-center justify-center"
        >
          {isLight ? (
            <Moon size={16} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <Sun size={16} strokeWidth={1.6} aria-hidden="true" />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
};
