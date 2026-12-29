import type { SupportedLanguage } from '../i18n';

export type TranslationStatus = 'draft' | 'reviewed';

export type PerLanguageStatus = Record<SupportedLanguage, TranslationStatus>;

export interface TrilingualText {
  ar: string;
  en: string;
  zh: string;
  status: PerLanguageStatus;
}

/**
 * Enforces the Phase 3 Translation Quality Control rule:
 * Machine/AI translations are ALWAYS saved as "draft" for the target language
 * and require explicit native-speaker review before public display.
 */
export function saveMachineDraftTranslation(
  existing: TrilingualText,
  targetLang: SupportedLanguage,
  translatedValue: string
): TrilingualText {
  return {
    ...existing,
    [targetLang]: translatedValue,
    status: {
      ...existing.status,
      [targetLang]: 'draft',
    },
  };
}

/**
 * Marks a single language translation as reviewed after native-speaker QA.
 */
export function markTranslationReviewed(
  existing: TrilingualText,
  targetLang: SupportedLanguage
): TrilingualText {
  return {
    ...existing,
    status: {
      ...existing.status,
      [targetLang]: 'reviewed',
    },
  };
}

/**
 * Returns ONLY "reviewed" translations publicly, falling back to English
 * when a requested language is still "draft" or empty.
 * Admin tools can pass includeDrafts = true to preview unreviewed drafts.
 */
export function resolvePublicText(
  field: TrilingualText | undefined,
  lang: SupportedLanguage,
  includeDrafts = false
): string {
  if (!field) return '';
  if (includeDrafts) {
    return field[lang] || field.en || field.ar || '';
  }
  if (field.status?.[lang] === 'reviewed' && field[lang]?.trim()) {
    return field[lang];
  }
  if (field.status?.en === 'reviewed' && field.en?.trim()) {
    return field.en;
  }
  return field.en || '';
}

export type PageKey =
  | 'home'
  | 'about'
  | 'fleet'
  | 'services'
  | 'projects'
  | 'sheq'
  | 'media'
  | 'blog'
  | 'careers'
  | 'contact';

export type FleetCategoryId =
  | 'crawler'
  | 'all-terrain'
  | 'lattice-boom'
  | 'truck-mounted'
  | 'rough-terrain';

export type FleetAvailability = 'available' | 'on-project' | 'maintenance';

export interface FleetCategoryMeta {
  id: FleetCategoryId;
  totalCount: number;
  capacityRange: string;
  title: TrilingualText;
  order?: number;
  translationStatus?: TranslationStatus;
}

export interface FleetItem {
  id: string;
  category: FleetCategoryId;
  brand: string;
  model: string;
  capacity: string;
  imageUrl: string;
  availability?: FleetAvailability;
  order: number;
  status: PerLanguageStatus;
  translationStatus?: TranslationStatus;
}

export interface ProjectSectorMeta {
  id: string;
  title: TrilingualText;
  order?: number;
  translationStatus?: TranslationStatus;
}

export interface ProjectItem {
  id: string;
  sector: string;
  name: TrilingualText;
  summary: TrilingualText;
  location?: TrilingualText;
  coordinates: {
    lat: number;
    lng: number;
  };
  imageUrl: string;
  galleryUrls?: string[];
  detailsPending?: boolean;
  order?: number;
  translationStatus?: TranslationStatus;
}

export interface ServiceItem {
  id: string;
  title: TrilingualText;
  description: TrilingualText;
  imageUrl?: string;
  order?: number;
  translationStatus?: TranslationStatus;
}

export interface GalleryItem {
  id: string;
  category:
    | 'crawler'
    | 'all-terrain'
    | 'lattice'
    | 'truck-mounted'
    | 'rough-terrain'
    | 'projects';
  imageUrl: string;
  aspectClass: string;
  widthPx: number;
  altKey?: string;
  alt: TrilingualText;
  order?: number;
  translationStatus?: TranslationStatus;
}

export interface ArticleItem {
  slug: string;
  category: TrilingualText;
  readTimeMinutes: number;
  imageUrl?: string;
  title: TrilingualText;
  excerpt: TrilingualText;
  body: TrilingualText;
  seoTitle?: TrilingualText;
  seoDescription?: TrilingualText;
  published?: boolean;
  order?: number;
  translationStatus?: TranslationStatus;
}

export interface TestimonialItem {
  id: string;
  author: string;
  role: TrilingualText;
  quote: TrilingualText;
  order?: number;
  translationStatus?: TranslationStatus;
}

export interface FaqItem {
  id: string;
  question: TrilingualText;
  answer: TrilingualText;
  order?: number;
  translationStatus?: TranslationStatus;
}

export interface HeroSlideItem {
  id: string;
  imageUrl: string;
  altKey?: string;
  alt: TrilingualText;
}

export interface CareerRoleItem {
  id: string;
  title: TrilingualText;
  location: TrilingualText;
  department: TrilingualText;
  summary: TrilingualText;
  active: boolean;
}

export interface MenuNavSubConfig {
  id: string;
  path: string;
  labelKey?: string;
  label?: TrilingualText;
}

export interface MenuNavConfigItem {
  id: string;
  path: string;
  labelKey?: string;
  label: TrilingualText;
  visible: boolean;
  order: number;
  children?: MenuNavSubConfig[];
}

export interface PageSeoEntry {
  title: TrilingualText;
  description: TrilingualText;
}

export interface SheqSettings {
  isoBody: TrilingualText;
  inspectionsBody: TrilingualText;
  policyBody: TrilingualText;
}

export interface CareersSettings {
  heading: TrilingualText;
  body: TrilingualText;
  roles: CareerRoleItem[];
}

export interface PublicSiteSettings {
  name: TrilingualText;
  legalName: TrilingualText;
  foundedYear: number;
  companyType: TrilingualText;
  stats: {
    cranes: string;
    projects: string;
    maxCapacity: string;
    years: string;
    availability: string;
  };
  quotationSla: TrilingualText;
  certifications: string[];
  brands: string[];
  contact: {
    mobile: string;
    mobileHref: string;
    whatsappHref: string;
    landline: string;
    landlineHref: string;
    email: string;
    address: TrilingualText;
    coordinates: {
      lat: number;
      lng: number;
    };
  };
  social: {
    facebook: string;
    linkedin: string;
    youtube: string;
    instagram: string;
  };
  heroSlides: HeroSlideItem[];
  heroBackground: string;
  pageBackgrounds?: Partial<Record<PageKey, string>>;
  sheq?: SheqSettings;
  careers?: CareersSettings;
  menuItems?: MenuNavConfigItem[];
  seoPages?: Partial<Record<PageKey, PageSeoEntry>>;
}

export interface BookingPayload {
  fullName: string;
  email: string;
  phone: string;
  company?: string;
  craneId: string;
  craneLabel?: string;
  projectLocation: string;
  startDate: string;
  rentalDuration?: string;
  maxLiftWeight?: string;
  maxLiftHeight?: string;
  additionalDetails?: string;
  locale: SupportedLanguage;
  honeypot?: string;
}

export interface BookingSubmissionResult {
  bookingId: string;
  emailSent: boolean;
}

export type BookingStatus = 'new' | 'contacted' | 'closed' | 'quoted' | 'archived';

export interface BookingRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  craneId: string;
  projectLocation: string;
  startDate: string;
  rentalDuration: string;
  maxLiftWeight: string;
  maxLiftHeight: string;
  additionalDetails: string;
  locale: SupportedLanguage;
  status: BookingStatus;
  notes?: string;
  createdAtMs: number;
}

export type CareerApplicationStatus =
  | 'new'
  | 'reviewing'
  | 'interview'
  | 'hired'
  | 'rejected';

export interface CareerApplicationPayload {
  fullName: string;
  email: string;
  phone: string;
  roleId?: string;
  roleTitle: string;
  experienceYears?: string;
  city?: string;
  portfolioUrl?: string;
  coverNote?: string;
  cvFileName: string;
  cvFileSize: number;
  cvMimeType: string;
  driveFolderId?: string;
  driveFolderUrl?: string;
  driveFileId?: string;
  driveFileUrl?: string;
  locale: SupportedLanguage;
  honeypot?: string;
}

export interface CareerApplicationSubmissionResult {
  applicationId: string;
  emailSent: boolean;
}

export interface CareerApplicationRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  roleId: string;
  roleTitle: string;
  experienceYears: string;
  city: string;
  portfolioUrl: string;
  coverNote: string;
  cvFileName: string;
  cvFileSize: number;
  cvMimeType: string;
  driveFolderId?: string;
  driveFolderUrl?: string;
  driveFileId?: string;
  driveFileUrl?: string;
  locale: SupportedLanguage;
  status: CareerApplicationStatus;
  notes?: string;
  createdAtMs: number;
}

export interface MediaAssetItem {
  id: string;
  fileName: string;
  storagePath: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  uploadedByEmail: string;
  createdAtMs: number;
}

export interface AuditLogItem {
  id: string;
  actorUid: string;
  actorEmail: string;
  action:
    | 'create'
    | 'update'
    | 'delete'
    | 'review'
    | 'publish'
    | 'translate'
    | 'status'
    | 'seed';
  module: string;
  targetId: string;
  summary: string;
  timestampMs: number;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  role: 'admin' | 'editor' | 'super_admin';
  displayName?: string;
}

