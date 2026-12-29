import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowIcon } from '../Icons';
import { useLanguageSwitch } from '../LanguageRouter';

interface CardCarouselProps {
  children: React.ReactNode;
  ariaLabel?: string;
}

/**
 * Horizontal drag, arrow, and wheel carousel with 27px gaps.
 * Mirrors scroll direction automatically in RTL.
 */
export const CardCarousel: React.FC<CardCarouselProps> = ({
  children,
  ariaLabel,
}) => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const isRtl = currentLang === 'ar';

  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragState = useRef({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const scrollByStep = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const step = 315;
    const delta = direction === 'next' ? step : -step;
    el.scrollBy({
      left: isRtl ? -delta : delta,
      behavior: 'smooth',
    });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    dragState.current = {
      active: true,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el || !dragState.current.active) return;
    const dx = e.clientX - dragState.current.startX;
    if (Math.abs(dx) > 6) {
      dragState.current.moved = true;
    }
    el.scrollLeft = dragState.current.scrollLeft - dx;
  };

  const onPointerUp = () => {
    dragState.current.active = false;
    setDragging(false);
  };

  return (
    <div
      className="relative z-10"
      role="region"
      aria-label={ariaLabel || t('common.carousel')}
    >
      {/* Track */}
      <div
        ref={trackRef}
        onWheel={handleWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onClickCapture={(e) => {
          if (dragState.current.moved) {
            e.stopPropagation();
            e.preventDefault();
            dragState.current.moved = false;
          }
        }}
        className={`flex items-start gap-[27px] overflow-x-auto pt-5 pb-10 ps-4 pe-4 lg:ps-[36px] lg:pe-12 select-none scrollbar-none ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{ scrollbarWidth: 'none' }}
      >
        {children}
      </div>

      {/* Thin-line Prev / Next Controls */}
      <div className="flex items-center justify-end gap-3 px-4 lg:px-12 mt-6">
        <button
          type="button"
          onClick={() => scrollByStep('prev')}
          aria-label={t('common.previous')}
          className="w-11 h-11 flex items-center justify-center border border-[var(--line)] text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
        >
          <ArrowIcon direction="start" isRtl={isRtl} size={16} />
        </button>
        <button
          type="button"
          onClick={() => scrollByStep('next')}
          aria-label={t('common.next')}
          className="w-11 h-11 flex items-center justify-center border border-[var(--line)] text-[var(--white)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
        >
          <ArrowIcon direction="end" isRtl={isRtl} size={16} />
        </button>
      </div>
    </div>
  );
};
