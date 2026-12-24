import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useSiteSettings } from '../lib/usePublicData';
import {
  FacebookIcon,
  InstagramIcon,
  LinkedInIcon,
  MailIcon,
  PhoneIcon,
  WhatsAppIcon,
  YouTubeIcon,
} from './Icons';

export type BrandAccent =
  | 'gold'
  | 'whatsapp'
  | 'linkedin'
  | 'youtube'
  | 'facebook'
  | 'instagram';

const ACCENT_CLASSES: Record<
  BrandAccent,
  {
    base: string;
    hover: string;
    ring: string;
    icon: string;
  }
> = {
  gold: {
    base: 'border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--white)]/90',
    hover:
      'hover:border-[var(--accent-gold)]/80 hover:bg-[var(--accent-gold)]/15 hover:text-[var(--accent-gold)] hover:shadow-[0_6px_20px_-4px_rgba(220,172,63,0.3)]',
    ring: 'border-[var(--accent-gold)]',
    icon: 'text-[var(--accent-gold)]',
  },
  whatsapp: {
    base: 'border-[#25D366]/45 bg-[#25D366]/10 text-[#1DA851]',
    hover:
      'hover:border-[#25D366] hover:bg-[#25D366]/20 hover:shadow-[0_6px_22px_-4px_rgba(37,211,102,0.4)]',
    ring: 'border-[#25D366]',
    icon: 'text-[#1DA851]',
  },
  linkedin: {
    base: 'border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--white)]/85',
    hover:
      'hover:border-[#0A66C2]/80 hover:bg-[#0A66C2]/15 hover:text-[#0A66C2] hover:shadow-[0_6px_20px_-4px_rgba(10,102,194,0.35)]',
    ring: 'border-[#0A66C2]',
    icon: 'text-current',
  },
  youtube: {
    base: 'border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--white)]/85',
    hover:
      'hover:border-[#FF0033]/80 hover:bg-[#FF0033]/15 hover:text-[#E11D48] hover:shadow-[0_6px_20px_-4px_rgba(255,0,51,0.3)]',
    ring: 'border-[#E11D48]',
    icon: 'text-current',
  },
  facebook: {
    base: 'border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--white)]/85',
    hover:
      'hover:border-[#1877F2]/80 hover:bg-[#1877F2]/15 hover:text-[#1877F2] hover:shadow-[0_6px_20px_-4px_rgba(24,119,242,0.35)]',
    ring: 'border-[#1877F2]',
    icon: 'text-current',
  },
  instagram: {
    base: 'border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--white)]/85',
    hover:
      'hover:border-[#E1306C]/80 hover:bg-gradient-to-tr hover:from-[#F58529]/15 hover:via-[#DD2A7B]/15 hover:to-[#8134AF]/15 hover:text-[#DB2777] hover:shadow-[0_6px_20px_-4px_rgba(225,48,108,0.3)]',
    ring: 'border-[#DB2777]',
    icon: 'text-current',
  },
};

interface InteractiveIconLinkProps {
  href: string;
  label: string;
  accent?: BrandAccent;
  external?: boolean;
  size?: 'sm' | 'md' | 'lg';
  dir?: 'ltr' | 'rtl';
  className?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-12 h-12 rounded-2xl',
};

/**
 * Modern glassmorphic interactive icon link with spring hover lift,
 * tactile press compression, and expanding selection ring pulse.
 */
export const InteractiveIconLink: React.FC<InteractiveIconLinkProps> = ({
  href,
  label,
  accent = 'gold',
  external = false,
  size = 'md',
  dir,
  className = '',
  children,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [pulseKey, setPulseKey] = useState<number>(0);

  useEffect(() => {
    if (pulseKey === 0) return;
    const timer = window.setTimeout(() => setPulseKey(0), 550);
    return () => window.clearTimeout(timer);
  }, [pulseKey]);

  const theme = ACCENT_CLASSES[accent];

  return (
    <motion.a
      href={href}
      dir={dir}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      aria-label={label}
      onClick={() => {
        if (!shouldReduceMotion) {
          setPulseKey((prev) => prev + 1);
        }
      }}
      whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.07 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 440, damping: 24 }}
      className={`relative inline-flex items-center justify-center border backdrop-blur-md transition-colors duration-200 cursor-pointer overflow-visible focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${SIZE_CLASSES[size]} ${theme.base} ${theme.hover} ${className}`}
    >
      <span className="relative z-10 flex items-center justify-center">
        {children}
      </span>

      <AnimatePresence>
        {pulseKey > 0 && !shouldReduceMotion && (
          <motion.span
            key={pulseKey}
            initial={{ opacity: 0.85, scale: 0.9 }}
            animate={{ opacity: 0, scale: 1.48 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 rounded-[inherit] border-2 ${theme.ring}`}
          />
        )}
      </AnimatePresence>
    </motion.a>
  );
};

interface InteractiveContactTileProps {
  href: string;
  text: string;
  ariaLabel?: string;
  icon: 'phone' | 'whatsapp' | 'mail';
  accent?: BrandAccent;
  external?: boolean;
  dir?: 'ltr' | 'rtl';
  compact?: boolean;
  className?: string;
}

/**
 * Modern horizontal contact chip/row with animated icon frame on hover & selection.
 */
export const InteractiveContactLink: React.FC<InteractiveContactTileProps> = ({
  href,
  text,
  ariaLabel,
  icon,
  accent = icon === 'whatsapp' ? 'whatsapp' : 'gold',
  external = icon === 'whatsapp',
  dir,
  compact = false,
  className = '',
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [selectedPulse, setSelectedPulse] = useState(0);

  useEffect(() => {
    if (selectedPulse === 0) return;
    const timer = window.setTimeout(() => setSelectedPulse(0), 550);
    return () => window.clearTimeout(timer);
  }, [selectedPulse]);

  const theme = ACCENT_CLASSES[accent];
  const iconNode =
    icon === 'whatsapp' ? (
      <WhatsAppIcon size={compact ? 15 : 16} />
    ) : icon === 'mail' ? (
      <MailIcon size={compact ? 14 : 15} className={theme.icon} />
    ) : (
      <PhoneIcon size={compact ? 14 : 15} className={theme.icon} />
    );

  return (
    <motion.a
      href={href}
      dir={dir}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      aria-label={ariaLabel || text}
      onClick={() => {
        if (!shouldReduceMotion) {
          setSelectedPulse((prev) => prev + 1);
        }
      }}
      whileHover={shouldReduceMotion ? undefined : { y: -1.5, scale: 1.02 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 420, damping: 25 }}
      className={`group relative inline-flex items-center gap-2.5 rounded-xl border backdrop-blur-md transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
        compact ? 'h-9 px-2.5 xl:px-3 text-xs' : 'px-3 py-2 text-xs sm:text-sm'
      } ${theme.base} ${theme.hover} ${className}`}
    >
      <motion.span
        whileHover={shouldReduceMotion ? undefined : { rotate: -6, scale: 1.08 }}
        transition={{ type: 'spring', stiffness: 400, damping: 18 }}
        className="flex items-center justify-center shrink-0"
      >
        {iconNode}
      </motion.span>
      <span className="tabular-nums whitespace-nowrap">{text}</span>

      <AnimatePresence>
        {selectedPulse > 0 && !shouldReduceMotion && (
          <motion.span
            key={selectedPulse}
            initial={{ opacity: 0.8, scale: 0.96 }}
            animate={{ opacity: 0, scale: 1.18 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 rounded-[inherit] border-2 ${theme.ring}`}
          />
        )}
      </AnimatePresence>
    </motion.a>
  );
};

interface SocialMediaBarProps {
  size?: 'sm' | 'md';
  showDirectContacts?: boolean;
  className?: string;
}

export const SocialMediaBar: React.FC<SocialMediaBarProps> = ({
  size = 'sm',
  showDirectContacts = false,
  className = '',
}) => {
  const { t } = useTranslation();
  const { settings } = useSiteSettings();

  const whatsappUrl = `${settings.contact.whatsappHref}?text=${encodeURIComponent(
    t('whatsapp.prefill')
  )}`;

  const iconSize = size === 'sm' ? 15 : 16;

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {showDirectContacts && (
        <>
          <InteractiveIconLink
            href={settings.contact.mobileHref}
            label={`${t('common.call')}: ${settings.contact.mobile}`}
            accent="gold"
            size={size}
          >
            <PhoneIcon size={iconSize - 1} className="text-[var(--accent-gold)]" />
          </InteractiveIconLink>

          <InteractiveIconLink
            href={whatsappUrl}
            label={t('common.whatsapp')}
            accent="whatsapp"
            external
            size={size}
          >
            <WhatsAppIcon size={iconSize} />
          </InteractiveIconLink>

          <InteractiveIconLink
            href={`mailto:${settings.contact.email}`}
            label={settings.contact.email}
            accent="gold"
            size={size}
          >
            <MailIcon size={iconSize - 1} className="text-[var(--accent-gold)]" />
          </InteractiveIconLink>

          <span
            className="h-5 w-px bg-[var(--line)]/40 mx-0.5"
            aria-hidden="true"
          />
        </>
      )}

      <InteractiveIconLink
        href={settings.social.linkedin}
        label="LinkedIn"
        accent="linkedin"
        external
        size={size}
      >
        <LinkedInIcon size={iconSize} />
      </InteractiveIconLink>

      <InteractiveIconLink
        href={settings.social.youtube}
        label="YouTube"
        accent="youtube"
        external
        size={size}
      >
        <YouTubeIcon size={iconSize} />
      </InteractiveIconLink>

      <InteractiveIconLink
        href={settings.social.facebook}
        label="Facebook"
        accent="facebook"
        external
        size={size}
      >
        <FacebookIcon size={iconSize} />
      </InteractiveIconLink>

      <InteractiveIconLink
        href={settings.social.instagram}
        label="Instagram"
        accent="instagram"
        external
        size={size}
      >
        <InstagramIcon size={iconSize} />
      </InteractiveIconLink>
    </div>
  );
};
