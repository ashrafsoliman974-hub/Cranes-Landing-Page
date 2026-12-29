import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { MOTION_DURATION, MOTION_EASE } from '../design-tokens/motion';
import { useSiteSettings } from '../lib/usePublicData';
import type { PageKey } from '../lib/types';
import { FloatingActions } from './FloatingActions';
import { Footer } from './Footer';
import { Header } from './Header';
import { useLanguageSwitch } from './LanguageRouter';
import { OffCanvasMenu } from './OffCanvasMenu';

interface LayoutShellProps {
  backgroundImage: string;
  backgroundAlt?: string;
  pageKey?: PageKey;
  children: React.ReactNode;
}

export const LayoutShell: React.FC<LayoutShellProps> = ({
  backgroundImage,
  backgroundAlt = '',
  pageKey,
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const location = useLocation();
  const { currentLang } = useLanguageSwitch();
  const { settings } = useSiteSettings();
  const shouldReduceMotion = useReducedMotion();
  const isRtl = currentLang === 'ar';

  const handleOpenMenu = useCallback(() => {
    setMenuOpen(true);
  }, []);

  const handleCloseMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  const resolvedBg =
    (pageKey ? settings.pageBackgrounds?.[pageKey] : undefined) ||
    backgroundImage;

  // Scroll restoration: scroll to matching element ID (#book, #home-book) or top of page
  useEffect(() => {
    const hashId = location.hash.replace(/^#/, '');
    if (hashId) {
      const raf = window.requestAnimationFrame(() => {
        const target = document.getElementById(hashId);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      });
      return () => window.cancelAnimationFrame(raf);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  return (
    <div className="relative min-h-screen flex flex-col bg-[var(--black)] text-[var(--white)] overflow-x-hidden">
      {/* Page Transition Dark Curtain Wipe (600ms) */}
      {!shouldReduceMotion && (
        <motion.div
          key={`curtain-${location.pathname}`}
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{
            duration: MOTION_DURATION.pageCurtain,
            ease: MOTION_EASE.menu,
          }}
          style={{ transformOrigin: isRtl ? 'left center' : 'right center' }}
          className="fixed inset-0 z-[var(--z-curtain)] bg-[var(--black)] pointer-events-none"
          aria-hidden="true"
        />
      )}

      {/* Full-bleed Background Photograph (1.05 -> 1 fade/scale) + Dark Overlay */}
      <div className="fixed inset-0 z-[var(--z-bg)] pointer-events-none overflow-hidden">
        {resolvedBg ? (
          <motion.img
            key={resolvedBg}
            src={resolvedBg}
            alt={backgroundAlt}
            width={1376}
            height={768}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0.4, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : {
                    duration: MOTION_DURATION.bgReveal,
                    ease: MOTION_EASE.smooth,
                  }
            }
            className="w-full h-full object-cover object-center brightness-[1.06] contrast-[1.05] saturate-[1.08]"
          />
        ) : (
          <div
            className="w-full h-full"
            style={{
              background:
                'linear-gradient(135deg, var(--surface-fallback-a), var(--surface-fallback-b), var(--surface-fallback-c))',
            }}
          />
        )}
        <div
          className="absolute inset-0 transition-colors duration-300"
          style={{
            background:
              'linear-gradient(180deg, var(--scrim-top) 0%, var(--scrim-mid) 50%, var(--scrim-bottom) 100%)',
          }}
          aria-hidden="true"
        />
        {/* Ambient Volumetric Golden & Crimson Spotlights */}
        <div
          aria-hidden="true"
          className="ec-ambient-breathe pointer-events-none absolute -top-28 start-1/4 w-[68vw] h-[52vh] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse at center, var(--ambient-gold-strong) 0%, var(--ambient-gold) 42%, transparent 74%)',
          }}
        />
        <div
          aria-hidden="true"
          className="ec-ambient-breathe-slow pointer-events-none absolute top-1/3 -end-24 w-[48vw] h-[58vh] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse at center, var(--ambient-red) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Transparent -> Solid Black Header */}
      <Header
        menuOpen={menuOpen}
        onOpenMenu={handleOpenMenu}
        menuTriggerRef={menuTriggerRef}
      />

      {/* Off-Canvas Navigation Panel */}
      <OffCanvasMenu
        open={menuOpen}
        onClose={handleCloseMenu}
        triggerRef={menuTriggerRef}
      />

      {/* Main Content Sitting Above Background */}
      <main className="relative z-[var(--z-panel)] flex-1 flex flex-col">
        {children}
      </main>

      <Footer />
      <FloatingActions />
    </div>
  );
};
