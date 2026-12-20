import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { SocialMediaBar } from './InteractiveIcons';
import { useLanguageSwitch } from './LanguageRouter';

export const Footer: React.FC = () => {
  const { t } = useTranslation();
  const { localizedPath } = useLanguageSwitch();

  return (
    <footer className="relative z-[var(--z-panel)] bg-[var(--black)] border-t border-[var(--line)]/40 text-[var(--white)] pb-14 md:pb-0">
      <div className="w-full px-4 sm:px-8 lg:px-12 py-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
        <p className="text-neutral-400 text-center md:text-start">
          {t('brand.copyright')}
        </p>

        <nav
          aria-label={t('nav.sitemap')}
          className="flex flex-wrap items-center justify-center gap-5 text-neutral-300"
        >
          <Link
            to={localizedPath('/about')}
            className="hover:text-[var(--accent-gold)] transition-colors whitespace-nowrap"
          >
            {t('nav.about')}
          </Link>
          <Link
            to={localizedPath('/fleet')}
            className="hover:text-[var(--accent-gold)] transition-colors whitespace-nowrap"
          >
            {t('nav.equipment')}
          </Link>
          <Link
            to={localizedPath('/projects')}
            className="hover:text-[var(--accent-gold)] transition-colors whitespace-nowrap"
          >
            {t('nav.projects')}
          </Link>
          <Link
            to={localizedPath('/media')}
            className="hover:text-[var(--accent-gold)] transition-colors whitespace-nowrap"
          >
            {t('nav.media')}
          </Link>
          <Link
            to={localizedPath('/contact')}
            className="hover:text-[var(--accent-gold)] transition-colors whitespace-nowrap"
          >
            {t('nav.contact')}
          </Link>
        </nav>

        <SocialMediaBar size="sm" showDirectContacts />
      </div>
    </footer>
  );
};
