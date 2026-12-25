import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Plus,
  X,
  ZoomIn,
} from 'lucide-react';

interface IconProps {
  className?: string;
  size?: number;
}

const STROKE = 1.25;

export const HamburgerIcon: React.FC<IconProps> = ({
  className = '',
  size = 24,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={STROKE}
    strokeLinecap="square"
    aria-hidden="true"
    className={className}
  >
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({
  className = '',
  size = 20,
}) => <X size={size} strokeWidth={STROKE} aria-hidden="true" className={className} />;

export const ChevronIcon: React.FC<
  IconProps & { direction?: 'start' | 'end' | 'up' | 'down'; isRtl?: boolean }
> = ({ direction = 'end', isRtl = false, className = '', size = 18 }) => {
  if (direction === 'up') {
    return <ChevronUp size={size} strokeWidth={STROKE} aria-hidden="true" className={className} />;
  }
  if (direction === 'down') {
    return <ChevronDown size={size} strokeWidth={STROKE} aria-hidden="true" className={className} />;
  }
  const pointsRight =
    (direction === 'end' && !isRtl) || (direction === 'start' && isRtl);
  return pointsRight ? (
    <ChevronRight size={size} strokeWidth={STROKE} aria-hidden="true" className={className} />
  ) : (
    <ChevronLeft size={size} strokeWidth={STROKE} aria-hidden="true" className={className} />
  );
};

export const ArrowIcon: React.FC<
  IconProps & { direction?: 'start' | 'end'; isRtl?: boolean }
> = ({ direction = 'end', isRtl = false, className = '', size = 18 }) => {
  const pointsRight =
    (direction === 'end' && !isRtl) || (direction === 'start' && isRtl);
  return pointsRight ? (
    <ArrowRight size={size} strokeWidth={STROKE} aria-hidden="true" className={className} />
  ) : (
    <ArrowLeft size={size} strokeWidth={STROKE} aria-hidden="true" className={className} />
  );
};

export const ZoomIcon: React.FC<IconProps> = ({ className = '', size = 20 }) => (
  <ZoomIn size={size} strokeWidth={STROKE} aria-hidden="true" className={className} />
);

export const PhoneIcon: React.FC<IconProps> = ({ className = '', size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.65}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M5.4 3.5h3.1c.6 0 1.1.4 1.25 1l.7 2.9c.12.5-.07 1.03-.48 1.34l-1.5 1.15a13.2 13.2 0 0 0 5.64 5.64l1.15-1.5c.31-.41.84-.6 1.34-.48l2.9.7c.6.15 1 .65 1 1.25v3.1a1.5 1.5 0 0 1-1.64 1.5C9.96 19.6 4.4 14.04 3.9 5.14A1.5 1.5 0 0 1 5.4 3.5Z" />
  </svg>
);

export const MailIcon: React.FC<IconProps> = ({ className = '', size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.65}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <rect x="2.5" y="4.5" width="19" height="15" rx="3.5" />
    <path d="m4.5 7 6.3 4.65a2 2 0 0 0 2.4 0L19.5 7" />
  </svg>
);

export const WhatsAppIcon: React.FC<IconProps> = ({
  className = '',
  size = 18,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={`text-[#25D366] shrink-0 ${className}`.trim()}
  >
    <path
      d="M20.5 11.8a8.5 8.5 0 0 1-12.56 7.46L3.5 20.5l1.28-4.3A8.5 8.5 0 1 1 20.5 11.8Z"
      fill="#25D366"
      fillOpacity={0.14}
      stroke="#25D366"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9.45 8.35c-.22-.48-.45-.49-.66-.5h-.56c-.2 0-.52.07-.79.37-.27.3-1.03 1.01-1.03 2.46s1.06 2.86 1.2 3.05c.15.2 2.04 3.26 5.03 4.44 2.49.98 3 .79 3.54.74.54-.05 1.74-.71 1.98-1.4.25-.69.25-1.28.17-1.4-.07-.12-.27-.2-.56-.34-.3-.15-1.74-.86-2.01-.96-.27-.1-.47-.15-.66.15-.2.3-.76.96-.93 1.15-.17.2-.35.22-.64.08-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.04-.17-.3-.02-.46.13-.6.13-.14.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.64-1.6-.9-2.18Z"
      fill="#25D366"
    />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ className = '', size = 16 }) => (
  <Plus size={size} strokeWidth={STROKE} aria-hidden="true" className={className} />
);

/* Modern bold social icons with subtle brand depth */
export const LinkedInIcon: React.FC<IconProps> = ({
  className = '',
  size = 18,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <rect
      x="2"
      y="2"
      width="20"
      height="20"
      rx="5"
      fill="currentColor"
      fillOpacity={0.16}
      stroke="currentColor"
      strokeWidth={1.8}
    />
    <path
      d="M7.8 10.6v6.2"
      stroke="currentColor"
      strokeWidth={2.05}
      strokeLinecap="round"
    />
    <circle cx="7.8" cy="7.45" r="1.2" fill="currentColor" />
    <path
      d="M11.7 16.8v-6.2m0 2.55c0-1.55 1.15-2.6 2.55-2.6 1.45 0 2.45 1.05 2.45 2.65v3.6"
      stroke="currentColor"
      strokeWidth={2.05}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const YouTubeIcon: React.FC<IconProps> = ({
  className = '',
  size = 18,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <rect
      x="1.75"
      y="4.25"
      width="20.5"
      height="15.5"
      rx="5.2"
      fill="currentColor"
      fillOpacity={0.16}
      stroke="currentColor"
      strokeWidth={1.8}
    />
    <path
      d="M10.1 8.85a.65.65 0 0 1 .98-.55l5.1 3.15a.65.65 0 0 1 0 1.1l-5.1 3.15a.65.65 0 0 1-.98-.55V8.85Z"
      fill="currentColor"
    />
  </svg>
);

export const FacebookIcon: React.FC<IconProps> = ({
  className = '',
  size = 18,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <rect
      x="2"
      y="2"
      width="20"
      height="20"
      rx="5"
      fill="currentColor"
      fillOpacity={0.16}
      stroke="currentColor"
      strokeWidth={1.8}
    />
    <path
      d="M15.7 7.5h-1.7a2 2 0 0 0-2 2v10.5M9.4 13.1h5.8"
      stroke="currentColor"
      strokeWidth={2.05}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const InstagramIcon: React.FC<IconProps> = ({
  className = '',
  size = 18,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <defs>
      <linearGradient id="ec-ig-brand-grad" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F58529" />
        <stop offset="48%" stopColor="#DD2A7B" />
        <stop offset="100%" stopColor="#8134AF" />
      </linearGradient>
    </defs>
    <rect
      x="2"
      y="2"
      width="20"
      height="20"
      rx="5.8"
      fill="url(#ec-ig-brand-grad)"
      fillOpacity={0.18}
      stroke="url(#ec-ig-brand-grad)"
      strokeWidth={1.85}
    />
    <circle
      cx="12"
      cy="12"
      r="4.3"
      stroke="url(#ec-ig-brand-grad)"
      strokeWidth={1.9}
    />
    <circle cx="17.5" cy="6.5" r="1.25" fill="#F58529" />
  </svg>
);

