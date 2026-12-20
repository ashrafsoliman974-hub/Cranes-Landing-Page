import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { MOTION_DURATION, MOTION_EASE } from '../../design-tokens/motion';
import { ChevronIcon, CloseIcon } from '../Icons';
import { useLanguageSwitch } from '../LanguageRouter';

export interface LightboxSlide {
  id: string;
  imageUrl: string;
  caption: string;
}

interface LightboxProps {
  slides: LightboxSlide[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export const Lightbox: React.FC<LightboxProps> = ({
  slides,
  activeIndex,
  onClose,
  onChangeIndex,
}) => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const isRtl = currentLang === 'ar';
  const isOpen = activeIndex !== null && slides.length > 0;

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handlePrev = React.useCallback(() => {
    if (activeIndex === null) return;
    onChangeIndex((activeIndex - 1 + slides.length) % slides.length);
  }, [activeIndex, slides.length, onChangeIndex]);

  const handleNext = React.useCallback(() => {
    if (activeIndex === null) return;
    onChangeIndex((activeIndex + 1) % slides.length);
  }, [activeIndex, slides.length, onChangeIndex]);

  // Initial focus + restore focus on close
  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      const timer = window.setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 40);
      prevOpenRef.current = true;
      return () => {
        window.clearTimeout(timer);
      };
    }
    if (!isOpen && prevOpenRef.current) {
      prevOpenRef.current = false;
      previousFocusRef.current?.focus();
    }
  }, [isOpen]);

  // Keyboard navigation, Tab focus trap, and body scroll lock
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isRtl) handlePrev();
        else handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isRtl) handleNext();
        else handlePrev();
      } else if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isRtl, handlePrev, handleNext]);

  const currentSlide =
    activeIndex !== null && slides[activeIndex] ? slides[activeIndex] : null;

  const formattedCounter =
    activeIndex !== null ? String(activeIndex + 1).padStart(2, '0') : '01';
  const formattedTotal = String(slides.length).padStart(2, '0');

  return (
    <AnimatePresence>
      {isOpen && currentSlide && (
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={currentSlide.caption}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: MOTION_DURATION.fade }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(dx) < 40) return;
            if (dx < 0) {
              if (isRtl) handlePrev();
              else handleNext();
            } else {
              if (isRtl) handleNext();
              else handlePrev();
            }
          }}
          className="fixed inset-0 z-[var(--z-lightbox)] bg-[var(--black)] text-[var(--white)] flex flex-col justify-between p-6 md:p-10"
        >
          {/* Top Bar: Counter "01" & Close "×" */}
          <div className="flex items-center justify-between">
            <div className="text-xs tracking-[0.2em] tabular-nums text-[var(--white)]/80" dir="ltr">
              <span className="text-[var(--accent-gold)]">{formattedCounter}</span>
              <span className="mx-2 text-[var(--line)]">/</span>
              <span>{formattedTotal}</span>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="w-11 h-11 flex items-center justify-center text-[var(--white)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
            >
              <CloseIcon size={22} />
            </button>
          </div>

          {/* Center Image + Thin Chevrons */}
          <div className="relative flex-1 flex items-center justify-center my-4">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={t('common.previous')}
              className="absolute start-0 md:start-4 z-10 w-12 h-12 flex items-center justify-center text-[var(--white)]/80 hover:text-[var(--accent-gold)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
            >
              <ChevronIcon direction="start" isRtl={isRtl} size={28} />
            </button>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id}
                initial={{ opacity: 0, x: isRtl ? -24 : 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: isRtl ? 24 : -24 }}
                transition={{ duration: 0.4, ease: MOTION_EASE.smooth }}
                className="max-w-[86vw] max-h-[74vh] flex items-center justify-center"
              >
                <img
                  src={currentSlide.imageUrl}
                  alt={currentSlide.caption}
                  width={1200}
                  height={900}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-[74vh] object-contain"
                />
              </motion.div>
            </AnimatePresence>

            <button
              type="button"
              onClick={handleNext}
              aria-label={t('common.next')}
              className="absolute end-0 md:end-4 z-10 w-12 h-12 flex items-center justify-center text-[var(--white)]/80 hover:text-[var(--accent-gold)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
            >
              <ChevronIcon direction="end" isRtl={isRtl} size={28} />
            </button>
          </div>

          {/* Caption */}
          <div className="text-center text-xs text-neutral-400 max-w-2xl mx-auto">
            {currentSlide.caption}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
