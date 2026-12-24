import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../i18n';
import { useSiteSettings } from '../lib/usePublicData';
import { BrandLogo } from './BrandLogo';
import { HeaderCraneStrip } from './HeaderCraneStrip';
import { HamburgerIcon, PhoneIcon, WhatsAppIcon } from './Icons';
import {
  InteractiveContactLink,
  InteractiveIconLink,
  SocialMediaBar,
} from './InteractiveIcons';
import { useLanguageSwitch } from './LanguageRouter';
import { ThemeToggle } from './ThemeToggle';

interface HeaderProps {
  menuOpen: boolean;
  onOpenMenu: () => void;
  menuTriggerRef: React.RefObject<HTMLButtonElement | null>;
}

const LANG_SHORT: Record<SupportedLanguage, string> = {
  ar: 'AR',
  en: 'EN',
  zh: '中文',
};

export const Header: React.FC<HeaderProps> = ({
  menuOpen,
  onOpenMenu,
  menuTriggerRef,
}) => {
  const { t } = useTranslation();
  const { currentLang, switchLanguage, localizedPath } = useLanguageSwitch();
  const { settings } = useSiteSettings();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isLatin = currentLang === 'en';
  const whatsappUrl = `${settings.contact.whatsappHref}?text=${encodeURIComponent(
    t('whatsapp.prefill')
  )}`;

  return (
    <header
      className={`fixed top-0 inset-x-0 z-[var(--z-header)] transition-colors duration-300 ${
        scrolled
          ? 'bg-[var(--black)]/95 border-b border-[var(--line)]/30 backdrop-blur-sm'
          : 'bg-gradient-to-b from-[var(--black)]/75 to-transparent'
      }`}
    >
      <div className="w-full px-4 sm:px-8 lg:px-12 h-20 flex items-center justify-between gap-3 overflow-visible">
        {/* Start Edge (Right in AR, Left in EN/ZH): Sidebar Trigger + Brand Logo */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <button
            ref={menuTriggerRef}
            type="button"
            onClick={onOpenMenu}
            aria-label={t('nav.openMenu')}
            aria-expanded={menuOpen}
            aria-controls="off-canvas-menu"
            className="w-11 h-11 rounded-xl flex items-center justify-center border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-md text-[var(--white)] hover:border-[var(--accent-gold)]/80 hover:bg-[var(--accent-gold)]/10 hover:text-[var(--accent-gold)] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
          >
            <HamburgerIcon size={22} />
          </button>

          <Link
            to={localizedPath('/')}
            aria-label={t('brand.name')}
            className="focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] focus-visible:outline-offset-4 shrink-0 overflow-visible"
          >
            <BrandLogo animateOnSelect className="h-12 sm:h-14 lg:h-16" />
          </Link>
        </div>

        {/* Center Strip (between Brand Logo and LinkedIn / Contact icons) */}
        <HeaderCraneStrip className="hidden md:flex flex-1 min-w-[240px] max-w-[490px] mx-1 lg:mx-3" />

        {/* End Edge (Left in AR, Right in EN/ZH): Direct Contact, Social Media, Language, Book CTA */}
        <div className="flex items-center gap-2 sm:gap-3 lg:gap-4 shrink-0">
          {/* Animated Phone Contact Pill/Tile */}
          <div className="hidden xl:inline-flex">
            <InteractiveContactLink
              href={settings.contact.mobileHref}
              text={settings.contact.mobile}
              ariaLabel={`${t('common.call')}: ${settings.contact.mobile}`}
              icon="phone"
              accent="gold"
              dir="ltr"
              compact
            />
          </div>
          <div className="hidden lg:inline-flex xl:hidden">
            <InteractiveIconLink
              href={settings.contact.mobileHref}
              label={`${t('common.call')}: ${settings.contact.mobile}`}
              accent="gold"
              size="md"
            >
              <PhoneIcon size={15} className="text-[var(--accent-gold)]" />
            </InteractiveIconLink>
          </div>

          {/* Animated WhatsApp Button */}
          <div className="hidden lg:inline-flex">
            <InteractiveIconLink
              href={whatsappUrl}
              label={t('common.whatsapp')}
              accent="whatsapp"
              external
              size="md"
            >
              <WhatsAppIcon size={17} />
            </InteractiveIconLink>
          </div>

          {/* Animated Modern Social Media Cluster */}
          <SocialMediaBar size="sm" className="hidden sm:flex" />

          {/* Theme Toggle (White / Black Mode) */}
          <ThemeToggle />

          {/* Compact Header Language Switcher (AR | EN | 中文) */}
          <div
            role="group"
            aria-label={t('nav.languageLabel')}
            dir="ltr"
            className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-md text-[11px] shrink-0"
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
                  className={`px-1 py-0.5 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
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

          <Link
            to={localizedPath('/contact#book')}
            className={`hidden md:inline-flex items-center justify-center h-9 px-4 rounded-xl text-xs border border-[var(--white)]/75 text-[var(--white)] hover:border-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/10 hover:text-[var(--accent-gold)] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
              isLatin ? 'uppercase tracking-[0.14em]' : 'tracking-normal'
            }`}
          >
            {t('nav.bookCrane')}
          </Link>
        </div>
      </div>
    </header>
  );
};
