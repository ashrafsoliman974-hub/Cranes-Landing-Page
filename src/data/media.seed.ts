import type { TrilingualText } from '../lib/types';

export type GalleryCategoryFilter =
  | 'all'
  | 'crawler'
  | 'all-terrain'
  | 'lattice'
  | 'truck-mounted'
  | 'rough-terrain'
  | 'projects';

export interface MediaGalleryPlaceholder {
  id: string;
  category: Exclude<GalleryCategoryFilter, 'all'>;
  imageUrl: string;
  aspectClass: string;
  widthPx: number;
  altKey: string;
  alt: TrilingualText;
}

export const MEDIA_HERO_BG =
  '/src/assets/images/crane_media_hero_1795666344039.webp';

export const MEDIA_GALLERY_ITEMS: MediaGalleryPlaceholder[] = [
  {
    id: 'gal-crawler-girder',
    category: 'crawler',
    imageUrl: '/src/assets/images/crane_gallery_crawler_1795666344572.webp',
    aspectClass: 'aspect-[3/4]',
    widthPx: 273,
    altKey: 'media.alts.gallery1',
    alt: {
      ar: 'ونش زاحف يرفع كمرات فولاذية عند الغسق',
      en: 'Crawler crane lifting steel bridge girders at dusk',
      zh: '履带式起重机暮色中吊装钢桥箱梁',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-allterrain-power',
    category: 'all-terrain',
    imageUrl: '/src/assets/images/crane_gallery_allterrain_1795666345053.webp',
    aspectClass: 'aspect-[4/3]',
    widthPx: 288,
    altKey: 'media.alts.gallery2',
    alt: {
      ar: 'ونش جميع التضاريس في موقع محطة طاقة',
      en: 'All-terrain crane rigged at a power station site',
      zh: '全地形起重机在发电站工地作业',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-lattice-hook',
    category: 'lattice',
    imageUrl: '/src/assets/images/crane_gallery_rigging_1795666344959.webp',
    aspectClass: 'aspect-[3/4]',
    widthPx: 276,
    altKey: 'media.alts.gallery3',
    alt: {
      ar: 'ونش بذراع شبكي وخطاف رفع ثقيل',
      en: 'Lattice boom crane and heavy-lift hoist block against dusk sky',
      zh: '格构臂起重机与重型吊钩特写',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-marine-projects',
    category: 'projects',
    imageUrl: '/src/assets/images/crane_gallery_port_1795666345523.webp',
    aspectClass: 'aspect-[4/3]',
    widthPx: 288,
    altKey: 'media.alts.gallery4',
    alt: {
      ar: 'أعمال رفع ثقيل في مشروع رصيف بحري',
      en: 'Twin heavy cranes operating on a coastal marine jetty project',
      zh: '双台重型起重机在海运码头项目协同吊装',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-night-crawler',
    category: 'crawler',
    imageUrl: '/src/assets/images/crane_media_hero_1795666344039.webp',
    aspectClass: 'aspect-[16/10]',
    widthPx: 284,
    altKey: 'media.alts.gallery5',
    alt: {
      ar: 'عمليات الرفع الليلية بونش زاحف في موقع إنشائي كبير',
      en: 'Night heavy lifting operations with a crawler crane at a major construction site',
      zh: '大型建筑工地夜间履带式起重机重型吊装作业',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
];
