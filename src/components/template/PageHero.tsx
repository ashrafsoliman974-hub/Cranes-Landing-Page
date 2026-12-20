import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MOTION_EASE } from '../../design-tokens/motion';
import { useLanguageSwitch } from '../LanguageRouter';

interface PageHeroProps {
  title: string;
}

export const PageHero: React.FC<PageHeroProps> = ({ title }) => {
  const { currentLang } = useLanguageSwitch();
  const shouldReduceMotion = useReducedMotion();
  const isArabic = currentLang === 'ar';
  const isLatin = currentLang === 'en';

  // Keep Arabic cursive letters connected by animating words; animate chars for EN/ZH
  const tokens = isArabic ? title.split(' ') : Array.from(title);

  return (
    <div className="relative z-[var(--z-panel)] px-4 lg:px-0 pt-28 lg:pt-0 lg:mt-[var(--page-title-top)] lg:ms-[var(--page-title-inset)] pointer-events-none select-none">
      <h1
        className={`font-bold text-[var(--white)] leading-none text-balance ${
          isLatin ? 'uppercase' : ''
        }`}
        style={{
          fontSize: 'var(--title-size)',
          letterSpacing: isLatin
            ? 'var(--title-tracking)'
            : currentLang === 'zh'
              ? 'var(--title-tracking-zh)'
              : 'var(--title-tracking-rtl)',
        }}
      >
        {tokens.map((token, idx) => (
          <motion.span
            key={`${token}-${idx}`}
            initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : {
                    duration: 0.45,
                    delay: 0.25 + idx * 0.045,
                    ease: MOTION_EASE.smooth,
                  }
            }
            className="inline-block"
          >
            {token === ' ' ? '\u00A0' : token}
            {isArabic && idx < tokens.length - 1 ? '\u00A0' : ''}
          </motion.span>
        ))}
      </h1>
    </div>
  );
};
