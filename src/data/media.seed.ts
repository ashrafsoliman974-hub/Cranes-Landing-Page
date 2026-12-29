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
  altKey?: string;
  alt: TrilingualText;
}

export const MEDIA_HERO_BG =
  '/src/assets/images/crane_media_hero_1795666344039.webp';

export const MEDIA_GALLERY_ITEMS: MediaGalleryPlaceholder[] = [
  {
    id: 'gal-rental-fleet-cairo',
    category: 'all-terrain',
    imageUrl: '/src/assets/images/service_crane_rental_1798576124278.jpg',
    aspectClass: 'aspect-[4/3]',
    widthPx: 300,
    alt: {
      ar: 'أسطول أوناش كرينز في ساحة التجهيز بالقاهرة مع مهندسي التشغيل بفيستات وخوذات الشركة',
      en: 'CRANES dispatch fleet yard in Cairo with engineers wearing branded vests and helmets',
      zh: 'CRANES 开罗调度车队与佩戴统一标识反光背心及安全帽的工程师团队',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-tandem-lift-planning',
    category: 'lattice',
    imageUrl: '/src/assets/images/service_lift_planning_1798576108535.jpg',
    aspectClass: 'aspect-[4/3]',
    widthPx: 300,
    alt: {
      ar: 'عملية رفع مزدوج لكمرة كوبري فولاذية بإشراف مهندسي تخطيط الرفع بشعار كرينز',
      en: 'Tandem lift of a steel bridge girder supervised by CRANES lift-planning engineers',
      zh: 'CRANES 吊装规划工程师指挥双机抬吊钢桥箱梁',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-mostorod-refinery',
    category: 'projects',
    imageUrl: '/src/assets/images/proj_mostorod_refinery_real_1798576108070.jpg',
    aspectClass: 'aspect-[4/3]',
    widthPx: 300,
    alt: {
      ar: 'أعمال رفع وصيانة ثقيلة بشعار كرينز داخل مصفاة مسطرد للبترول بالقاهرة',
      en: 'Heavy turnaround lifting with branded CRANES equipment and crew at Mostorod Refinery',
      zh: '莫斯托罗德炼油厂内 CRANES 统一标识设备与团队重型检修吊装',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-sukari-gold-mine',
    category: 'crawler',
    imageUrl: '/src/assets/images/proj_sukari_gold_mine_real_1798576107414.jpg',
    aspectClass: 'aspect-[4/3]',
    widthPx: 300,
    alt: {
      ar: 'ونش زاحف يحمل شعار كرينز يرفع معدات التعدين في منجم السكري للذهب بالصحراء الشرقية',
      en: 'Branded CRANES crawler crane lifting mining mill equipment at Sukari open-pit gold mine',
      zh: '印有 CRANES 标识的履带式起重机在苏卡里露天金矿吊装选矿设备',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-ain-sokhna-jetty',
    category: 'projects',
    imageUrl: '/src/assets/images/proj_mostorod_v2_1798206330850.jpg',
    aspectClass: 'aspect-[4/3]',
    widthPx: 300,
    alt: {
      ar: 'عمليات الرفع البحري على أرصفة ميناء العين السخنة باستخدام أوناش كرينز',
      en: 'Coastal heavy lifting operations along Ain Sokhna marine jetty with branded CRANES fleet',
      zh: 'CRANES 起重机车队在苏赫奈泉港海运码头执行重型吊装作业',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-heavy-transport-haul',
    category: 'truck-mounted',
    imageUrl: '/src/assets/images/service_heavy_transport_1798576107616.jpg',
    aspectClass: 'aspect-[4/3]',
    widthPx: 300,
    alt: {
      ar: 'النقل الثقيل للأذرع الشبكية والأثقال ومرافقة فرق السلامة بشعار كرينز',
      en: 'Multi-axle heavy boom transport and route supervision by CRANES crew',
      zh: 'CRANES 团队护送多轴平板拖车运输大型桁架臂与配重',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-certified-handover',
    category: 'rough-terrain',
    imageUrl: '/src/assets/images/service_crane_sales_v2_1798576137938.jpg',
    aspectClass: 'aspect-[4/3]',
    widthPx: 300,
    alt: {
      ar: 'فحص وتسليم الأوناش المعتمدة من مهندسي المبيعات بفيستات وخوذات كرينز',
      en: 'Certified crane inspection and handover conducted by CRANES engineers',
      zh: 'CRANES 工程师执行认证起重机检验与交付',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-sheq-inspection',
    category: 'all-terrain',
    imageUrl: '/src/assets/images/article_safety_tips_1798576108772.jpg',
    aspectClass: 'aspect-[3/4]',
    widthPx: 273,
    alt: {
      ar: 'فحص السلامة اليومي للخطافات والوايرات ومعدات الربط بشعار كرينز',
      en: 'Daily SHEQ rigging, hook block, and shackle safety inspection by CRANES inspectors',
      zh: 'CRANES 安全检验员开展吊钩、钢丝绳与卸扣日常巡检',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
  {
    id: 'gal-giza-fleet-lineup',
    category: 'crawler',
    imageUrl: '/src/assets/images/article_rental_guide_1798576107521.jpg',
    aspectClass: 'aspect-[3/4]',
    widthPx: 273,
    alt: {
      ar: 'اصطفاف أوناش كرينز أمام أهرامات الجيزة مع مهندسي الفحص بفيستات وخوذات الشركة',
      en: 'CRANES crawler and mobile cranes lined up near Giza Pyramids with branded engineers',
      zh: 'CRANES 履带式与移动式起重机车队在吉萨金字塔背景下整齐列阵',
      status: { ar: 'reviewed', en: 'reviewed', zh: 'reviewed' },
    },
  },
];
