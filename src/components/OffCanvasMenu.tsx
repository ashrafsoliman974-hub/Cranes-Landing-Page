import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { MAIN_NAV_ITEMS, type NavItem } from '../data/navigation';
import { resolvePublicText, type TrilingualText } from '../lib/types';
import { useSiteSettings } from '../lib/usePublicData';
import {
  MENU_VARIANTS,
  MOTION_DURATION,
  MOTION_EASE,
} from '../design-tokens/motion';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../i18n';
import { ArrowIcon, ChevronIcon, CloseIcon } from './Icons';
import { InteractiveContactLink, SocialMediaBar } from './InteractiveIcons';
import { useLanguageSwitch } from './LanguageRouter';
import { ThemeToggle } from './ThemeToggle';

interface OffCanvasMenuProps {
  open: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

const LANG_SHORT: Record<SupportedLanguage, string> = {
  ar: 'AR',
  en: 'EN',
  zh: '中文',
};

interface ResolvedMenuItem {
  id: string;
  path: string;
  label: string;
  children?: { id: string; path: string; label: string }[];
}

function resolveMenuLabel(
  label: TrilingualText | undefined,
  lang: SupportedLanguage,
  labelKey: string | undefined,
  fallbackId: string,
  t: (key: string) => string
): string {
  const langValue = label?.[lang]?.trim();
  const langStatus = label?.status?.[lang] ?? 'reviewed';
  if (langValue && langStatus === 'reviewed') {
    return langValue;
  }
  if (labelKey) {
    return t(labelKey);
  }
  return (label ? resolvePublicText(label, lang) : '') || fallbackId;
}

export const OffCanvasMenu: React.FC<OffCanvasMenuProps> = ({
  open,
  onClose,
  triggerRef,
}) => {
  const { t } = useTranslation();
  const { currentLang, switchLanguage, localizedPath } = useLanguageSwitch();
  const { settings } = useSiteSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const isRtl = currentLang === 'ar';
  const isLatin = currentLang === 'en';

  const defaultNavById = useMemo(
    () => new Map(MAIN_NAV_ITEMS.map((item) => [item.id, item])),
    []
  );

  const resolvedNavItems = useMemo<ResolvedMenuItem[]>(() => {
    if (settings.menuItems && settings.menuItems.length > 0) {
      return [...settings.menuItems]
        .filter((m) => m.visible !== false)
        .sort((a, b) => a.order - b.order)
        .map((m) => {
          const defaultItem = defaultNavById.get(m.id);
          const effectiveLabelKey = m.labelKey ?? defaultItem?.labelKey;
          const customChildren = m.children?.length
            ? m.children.map((sub) => {
                const defaultSub = defaultItem?.children?.find(
                  (d) => d.id === sub.id
                );
                const subKey = sub.labelKey ?? defaultSub?.labelKey;
                return {
                  id: sub.id,
                  path: sub.path,
                  label: resolveMenuLabel(
                    sub.label,
                    currentLang,
                    subKey,
                    sub.id,
                    t
                  ),
                };
              })
            : defaultItem?.children?.map((sub) => ({
                id: sub.id,
                path: sub.path,
                label: t(sub.labelKey),
              }));

          return {
            id: m.id,
            path: m.path,
            label: resolveMenuLabel(
              m.label,
              currentLang,
              effectiveLabelKey,
              m.id,
              t
            ),
            children: customChildren,
          };
        });
    }
    return MAIN_NAV_ITEMS.map((item: NavItem) => ({
      id: item.id,
      path: item.path,
      label: t(item.labelKey),
      children: item.children?.map((sub) => ({
        id: sub.id,
        path: sub.path,
        label: t(sub.labelKey),
      })),
    }));
  }, [settings.menuItems, defaultNavById, currentLang, t]);

  const [drillItemId, setDrillItemId] = useState<string | null>(null);
  const drillItem = useMemo(
    () =>
      drillItemId
        ? resolvedNavItems.find((item) => item.id === drillItemId) ?? null
        : null,
    [resolvedNavItems, drillItemId]
  );

  const panelRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      setDrillItemId(null);
    }
  }, [open]);

  // Restore focus to hamburger trigger only when closing (not on language change)
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      prevOpenRef.current = true;
      const focusTimer = window.setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 50);
      return () => {
        window.clearTimeout(focusTimer);
      };
    }
    if (!open && prevOpenRef.current) {
      prevOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open, triggerRef]);

  // Body scroll lock, Esc key, and Tab focus trap
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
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
  }, [open]);

  const handleNavigate = (path: string) => {
    onClose();
    navigate(localizedPath(path));
  };

  const isPathActive = (itemPath: string) => {
    const [rawBase, rawHash] = itemPath.split('#');
    const fullBase = localizedPath(rawBase || '/');
    if (rawBase === '/' || rawBase === '') {
      return (
        location.pathname === fullBase &&
        (!rawHash || location.hash === `#${rawHash}`)
      );
    }
    const baseMatch =
      location.pathname === fullBase ||
      location.pathname.startsWith(`${fullBase}/`);
    if (!baseMatch) return false;
    if (rawHash) {
      return location.hash === `#${rawHash}`;
    }
    return true;
  };

  const whatsappUrl = `${settings.contact.whatsappHref}?text=${encodeURIComponent(
    t('whatsapp.prefill')
  )}`;

  const listWidthClass = 'w-full lg:max-w-[310px]';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[var(--z-menu)]"
          role="dialog"
          aria-modal="true"
          aria-label={t('nav.openMenu')}
          id="off-canvas-menu"
        >
          {/* Dim Overlay (rgba(0,0,0,0.40)) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.fade }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--overlay)]"
            aria-hidden="true"
          />

          {/* Pure Black Off-Canvas Panel (start-0: Right in AR RTL, Left in EN/ZH LTR) */}
          <motion.aside
            key={isRtl ? 'menu-panel-rtl' : 'menu-panel-ltr'}
            ref={panelRef}
            custom={isRtl}
            variants={MENU_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="hidden"
            className="fixed top-0 bottom-0 start-0 w-full lg:w-[var(--menu-width-desktop)] bg-[var(--black)] text-[var(--white)] border-e border-[var(--line)]/40 flex flex-col justify-between shadow-2xl"
          >
            {/* Close Button "×" */}
            <motion.button
              ref={closeBtnRef}
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: MOTION_DURATION.fade, delay: 0.1 }}
              onClick={onClose}
              aria-label={t('nav.closeMenu')}
              className="absolute top-[28px] lg:top-[44px] end-[24px] lg:end-[32px] w-11 h-11 flex items-center justify-center text-[var(--white)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer z-10 focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
            >
              <CloseIcon size={20} />
            </motion.button>

            {/* Menu List + Quick Access */}
            <div className="flex-1 overflow-y-auto pt-20 lg:pt-24 pb-6 ps-6 pe-6 lg:ps-[60px] lg:pe-8">
              {/* Quick Access Row: Home & Book a Crane */}
              <div
                className={`${listWidthClass} flex flex-wrap items-center gap-3 pb-4 mb-2 border-b border-[var(--line)]/50`}
              >
                <button
                  type="button"
                  onClick={() => handleNavigate('/')}
                  className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
                    isLatin
                      ? 'uppercase tracking-[0.14em]'
                      : 'tracking-normal'
                  } ${
                    isPathActive('/')
                      ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]'
                      : 'border-[var(--line)]/70 text-[var(--white)]/90 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)]'
                  }`}
                >
                  {t('nav.home')}
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('/contact#book')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[var(--accent-gold)] text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[var(--black)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
                    isLatin
                      ? 'uppercase tracking-[0.14em]'
                      : 'tracking-normal'
                  }`}
                >
                  <span>{t('nav.bookCrane')}</span>
                  <ArrowIcon direction="end" isRtl={isRtl} size={12} />
                </button>
              </div>

              <AnimatePresence mode="wait">
                {!drillItem ? (
                  <motion.ul
                    key="main-level"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className={listWidthClass}
                  >
                    {resolvedNavItems.map((item, idx) => {
                      const active = isPathActive(item.path);
                      const hasChildren = Boolean(item.children?.length);

                      return (
                        <motion.li
                          key={item.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: MOTION_DURATION.fade,
                            delay: idx * MOTION_DURATION.staggerStep,
                            ease: MOTION_EASE.smooth,
                          }}
                          className="min-h-[60px] lg:min-h-[72px] py-3 flex items-center justify-between gap-3 border-b border-[var(--line)]"
                        >
                          <button
                            type="button"
                            onClick={() => handleNavigate(item.path)}
                            className={`text-start flex-1 cursor-pointer underline underline-offset-4 decoration-1 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
                              isLatin
                                ? 'uppercase tracking-[0.12em] font-medium'
                                : 'tracking-normal font-medium leading-snug'
                            } ${
                              active
                                ? 'text-[var(--accent-gold)]'
                                : 'text-[var(--white)] hover:text-[var(--accent-gold)]'
                            }`}
                            style={{ fontSize: 'var(--menu-item-size)' }}
                          >
                            {item.label}
                          </button>

                          {hasChildren && (
                            <button
                              type="button"
                              onClick={() => setDrillItemId(item.id)}
                              aria-label={`${item.label} ${t('nav.submenu')}`}
                              aria-expanded={false}
                              className="w-11 h-11 shrink-0 flex items-center justify-end text-[var(--white)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
                            >
                              <ChevronIcon
                                direction="end"
                                isRtl={isRtl}
                                size={18}
                              />
                            </button>
                          )}
                        </motion.li>
                      );
                    })}
                  </motion.ul>
                ) : (
                  <motion.div
                    key={`sub-${drillItem.id}`}
                    initial={{ opacity: 0, x: isRtl ? -16 : 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: isRtl ? 16 : -16 }}
                    transition={{ duration: 0.25, ease: MOTION_EASE.smooth }}
                    className={listWidthClass}
                  >
                    <button
                      type="button"
                      onClick={() => setDrillItemId(null)}
                      className="flex items-center gap-2 text-xs text-[var(--accent-gold)] hover:text-[var(--white)] transition-colors mb-4 cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
                    >
                      <ChevronIcon direction="start" isRtl={isRtl} size={16} />
                      <span
                        className={
                          isLatin
                            ? 'uppercase tracking-[0.15em]'
                            : 'tracking-normal'
                        }
                      >
                        {t('nav.backToMenu')}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNavigate(drillItem.path)}
                      className={`w-full text-start pb-4 border-b border-[var(--line)] text-sm font-semibold text-[var(--accent-gold)] hover:text-[var(--white)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
                        isLatin
                          ? 'uppercase tracking-[0.18em]'
                          : 'tracking-normal'
                      }`}
                    >
                      {drillItem.label}
                    </button>

                    <ul>
                      {drillItem.children?.map((sub, sIdx) => {
                        const subActive = isPathActive(sub.path);
                        return (
                          <motion.li
                            key={sub.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: MOTION_DURATION.fade,
                              delay: sIdx * MOTION_DURATION.staggerStep,
                            }}
                            className="min-h-[60px] lg:min-h-[68px] py-3 flex items-center border-b border-[var(--line)]"
                          >
                            <button
                              type="button"
                              onClick={() => handleNavigate(sub.path)}
                              className={`text-start w-full cursor-pointer underline underline-offset-4 decoration-1 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
                                isLatin
                                  ? 'uppercase tracking-[0.1em]'
                                  : 'tracking-normal leading-snug'
                              } ${
                                subActive
                                  ? 'text-[var(--accent-gold)]'
                                  : 'text-[var(--white)] hover:text-[var(--accent-gold)]'
                              }`}
                              style={{ fontSize: 'var(--menu-item-size)' }}
                            >
                              {sub.label}
                            </button>
                          </motion.li>
                        );
                      })}
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bottom Menu Bar: Language Switcher + Contact Channels */}
            <div className="border-t border-[var(--line)]/60 px-6 lg:ps-[60px] lg:pe-8 py-4 space-y-3 bg-[var(--black)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label={t('nav.languageLabel')}
                  dir="ltr"
                  className="flex items-center gap-3 text-xs w-fit"
                >
                  {SUPPORTED_LANGUAGES.map((code, idx) => (
                    <React.Fragment key={code}>
                      {idx > 0 && (
                        <span className="text-[var(--line)]" aria-hidden="true">
                          |
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => switchLanguage(code)}
                        aria-pressed={code === currentLang}
                        className={`px-1.5 py-1 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
                          code === currentLang
                            ? 'text-[var(--accent-gold)] underline underline-offset-4 font-semibold'
                            : 'text-[var(--white)]/80 hover:text-[var(--white)]'
                        }`}
                      >
                        {LANG_SHORT[code]}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
                <ThemeToggle variant="compact" />
              </div>

              <div className="flex flex-wrap gap-2">
                <InteractiveContactLink
                  href={settings.contact.mobileHref}
                  text={settings.contact.mobile}
                  ariaLabel={`${t('common.call')}: ${settings.contact.mobile}`}
                  icon="phone"
                  accent="gold"
                  dir="ltr"
                  compact
                />
                <InteractiveContactLink
                  href={whatsappUrl}
                  text={t('common.whatsapp')}
                  icon="whatsapp"
                  accent="whatsapp"
                  external
                  compact
                />
                <InteractiveContactLink
                  href={`mailto:${settings.contact.email}`}
                  text={settings.contact.email}
                  icon="mail"
                  accent="gold"
                  dir="ltr"
                  compact
                />
              </div>

              <SocialMediaBar size="sm" className="pt-1" />
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
