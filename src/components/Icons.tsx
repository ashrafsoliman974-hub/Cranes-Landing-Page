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

/* Modern clean social icons */
export const LinkedInIcon: React.FC<IconProps> = ({
  className = '',
  size = 16,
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
      x="2.5"
      y="2.5"
      width="19"
      height="19"
      rx="5"
      stroke="currentColor"
      strokeWidth={1.6}
    />
    <path
      d="M8.1 10.6v5.9"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
    />
    <circle cx="8.1" cy="7.7" r="1.05" fill="currentColor" />
    <path
      d="M11.9 16.5v-5.9m0 2.4c0-1.45 1.1-2.45 2.45-2.45 1.4 0 2.35 1 2.35 2.55v3.4"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const YouTubeIcon: React.FC<IconProps> = ({
  className = '',
  size = 16,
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
      y="4.5"
      width="20"
      height="15"
      rx="5"
      stroke="currentColor"
      strokeWidth={1.6}
    />
    <path
      d="M10.4 9.15a.6.6 0 0 1 .9-.51l4.75 2.85a.6.6 0 0 1 0 1.02l-4.75 2.85a.6.6 0 0 1-.9-.51V9.15Z"
      fill="currentColor"
    />
  </svg>
);

export const FacebookIcon: React.FC<IconProps> = ({
  className = '',
  size = 16,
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
      x="2.5"
      y="2.5"
      width="19"
      height="19"
      rx="5"
      stroke="currentColor"
      strokeWidth={1.6}
    />
    <path
      d="M15.4 7.75h-1.6a1.8 1.8 0 0 0-1.8 1.8v9.95M9.5 13h5.4"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const InstagramIcon: React.FC<IconProps> = ({
  className = '',
  size = 16,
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
      x="2.5"
      y="2.5"
      width="19"
      height="19"
      rx="5.5"
      stroke="currentColor"
      strokeWidth={1.6}
    />
    <circle
      cx="12"
      cy="12"
      r="4.1"
      stroke="currentColor"
      strokeWidth={1.65}
    />
    <circle cx="17.25" cy="6.75" r="1.05" fill="currentColor" />
  </svg>
);
