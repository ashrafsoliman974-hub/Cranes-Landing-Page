import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MOTION_EASE } from '../../design-tokens/motion';
import { ArrowIcon, CloseIcon } from '../Icons';
import { useLanguageSwitch } from '../LanguageRouter';

interface PageHeroProps {
  title: string;
}

export const PageHero: React.FC<PageHeroProps> = ({ title }) => {
  const { t } = useTranslation();
  const { currentLang, localizedPath } = useLanguageSwitch();
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const isArabic = currentLang === 'ar';
  const isLatin = currentLang === 'en';

  // Keep Arabic cursive letters connected by animating words; animate chars for EN/ZH
  const tokens = isArabic ? title.split(' ') : Array.from(title);

  const handleBack = () => {
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate(localizedPath('/'));
    }
  };

  return (
    <div className="relative z-20 flex flex-wrap items-center justify-between gap-4 px-4 lg:px-0 lg:pe-12 pt-28 lg:pt-0 lg:mt-[var(--page-title-top)] lg:ms-[var(--page-title-inset)]">
      <h1
        className={`ec-hero-title-glow font-bold text-[var(--white)] leading-none text-balance pointer-events-none select-none ${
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

      <motion.div
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 0.35, delay: 0.2, ease: MOTION_EASE.smooth }
        }
        className="flex items-center gap-2 shrink-0 lg:self-start lg:-mt-2"
      >
        <button
          type="button"
          onClick={handleBack}
          aria-label={t('nav.backToPrevious')}
          className="inline-flex h-10 items-center gap-2 px-3.5 whitespace-nowrap shrink-0 border border-[var(--line)]/60 bg-[var(--black)]/55 backdrop-blur-sm text-xs font-medium text-[var(--white)] transition-colors duration-200 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] cursor-pointer"
        >
          <ArrowIcon direction="start" isRtl={isArabic} size={16} />
          <span className={isLatin ? 'uppercase tracking-[0.14em]' : ''}>
            {t('nav.backToPrevious')}
          </span>
        </button>

        <Link
          to={localizedPath('/')}
          aria-label={t('nav.closePage')}
          title={t('nav.closePage')}
          className="inline-flex h-10 w-10 items-center justify-center shrink-0 border border-[var(--line)]/60 bg-[var(--black)]/55 backdrop-blur-sm text-[var(--white)] transition-colors duration-200 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
        >
          <CloseIcon size={18} />
        </Link>
      </motion.div>
    </div>
  );
};
