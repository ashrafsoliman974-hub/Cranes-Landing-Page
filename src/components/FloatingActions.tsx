import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useSiteSettings } from '../lib/usePublicData';
import { PhoneIcon, WhatsAppIcon } from './Icons';
import { InteractiveIconLink } from './InteractiveIcons';
import { useLanguageSwitch } from './LanguageRouter';

export const FloatingActions: React.FC = () => {
  const { t } = useTranslation();
  const { localizedPath } = useLanguageSwitch();
  const { settings } = useSiteSettings();
  const shouldReduceMotion = useReducedMotion();

  const whatsappUrl = `${settings.contact.whatsappHref}?text=${encodeURIComponent(
    t('whatsapp.prefill')
  )}`;

  return (
    <>
      {/* Desktop/Tablet Floating Modern WhatsApp Button */}
      <div className="hidden md:block fixed bottom-6 end-6 z-[var(--z-floating)]">
        <InteractiveIconLink
          href={whatsappUrl}
          label={t('common.whatsapp')}
          accent="whatsapp"
          external
          size="lg"
          className="shadow-[0_0_26px_rgba(37,211,102,0.22)]"
        >
          <WhatsAppIcon size={24} />
        </InteractiveIconLink>
      </div>

      {/* Mobile Sticky Action Bar (Call | WhatsApp | Quote) — <= 48px (<15% viewport height) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-[var(--z-floating)] h-12 bg-[var(--black)]/95 backdrop-blur-md border-t border-white/15 grid grid-cols-3 text-xs text-[var(--white)]">
        <motion.a
          href={settings.contact.mobileHref}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
          className="flex items-center justify-center gap-1.5 hover:text-[var(--accent-gold)] transition-colors border-e border-white/10"
        >
          <PhoneIcon size={15} className="text-[var(--accent-gold)]" />
          <span className="whitespace-nowrap">{t('common.call')}</span>
        </motion.a>
        <motion.a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
          className="flex items-center justify-center gap-1.5 text-[#25D366] hover:bg-[#25D366]/10 transition-colors border-e border-white/10"
        >
          <WhatsAppIcon size={16} />
          <span className="whitespace-nowrap">{t('common.whatsapp')}</span>
        </motion.a>
        <Link
          to={localizedPath('/contact#book')}
          className="flex items-center justify-center text-[var(--accent-gold)] font-medium hover:text-[var(--white)] transition-colors"
        >
          <span className="whitespace-nowrap">{t('common.quote')}</span>
        </Link>
      </div>
    </>
  );
};
