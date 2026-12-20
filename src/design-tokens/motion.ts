/**
 * Framer Motion equivalents of the CSS design tokens in tokens.css.
 * [VERIFY] Durations and easings against FlowTex original behavior.
 */

export const MOTION_EASE = {
  menu: [0.77, 0, 0.18, 1] as const,
  smooth: [0.16, 1, 0.3, 1] as const,
};

export const MOTION_DURATION = {
  menu: 0.45,
  fade: 0.3,
  staggerStep: 0.07,
  imageZoom: 0.6,
  pageCurtain: 0.6,
  tabCrossfade: 0.4,
  bgReveal: 1.0,
} as const;

export const MENU_VARIANTS = {
  hidden: (isRtl: boolean) => ({
    x: isRtl ? '100%' : '-100%',
    transition: {
      duration: MOTION_DURATION.menu,
      ease: MOTION_EASE.menu,
    },
  }),
  visible: {
    x: 0,
    transition: {
      duration: MOTION_DURATION.menu,
      ease: MOTION_EASE.menu,
    },
  },
};

export const PAGE_CURTAIN_VARIANTS = {
  initial: { scaleX: 1 },
  animate: {
    scaleX: 0,
    transition: {
      duration: MOTION_DURATION.pageCurtain,
      ease: MOTION_EASE.menu,
    },
  },
  exit: {
    scaleX: 1,
    transition: {
      duration: MOTION_DURATION.pageCurtain,
      ease: MOTION_EASE.menu,
    },
  },
};
