import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import companyData from '../data/company.json';
import contentSeed from '../data/content.seed.json';
import fleetSeed from '../data/fleet.seed.json';
import { MEDIA_GALLERY_ITEMS, MEDIA_HERO_BG } from '../data/media.seed';
import projectsSeed from '../data/projects.seed.json';
import { canReachFirestoreFromBrowser, db, storage } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import type {
  ArticleItem,
  BookingPayload,
  BookingSubmissionResult,
  CareerApplicationPayload,
  CareerApplicationSubmissionResult,
  FaqItem,
  FleetCategoryMeta,
  FleetItem,
  GalleryItem,
  PerLanguageStatus,
  ProjectItem,
  ProjectSectorMeta,
  PublicSiteSettings,
  ServiceItem,
  TestimonialItem,
  TranslationStatus,
  TrilingualText,
} from './types';

const mediaUrlCache = new Map<string, string>();

/**
 * Resolves gs:// or relative Firebase Storage paths to HTTPS download URLs,
 * passing local bundled asset URLs (/src/assets/...) and https:// URLs straight through.
 */
export async function resolveMediaUrl(rawUrl: string): Promise<string> {
  const url = (rawUrl ?? '').trim();
  if (!url) return '';
  if (
    url.startsWith('/') ||
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:')
  ) {
    return url;
  }

  const cached = mediaUrlCache.get(url);
  if (cached) return cached;

  try {
    const resolved = await getDownloadURL(ref(storage, url));
    mediaUrlCache.set(url, resolved);
    return resolved;
  } catch {
    return url;
  }
}

function normalizeStatus(
  fallbackStatus: TranslationStatus,
  raw?: Partial<PerLanguageStatus>
): PerLanguageStatus {
  return {
    ar: raw?.ar ?? fallbackStatus,
    en: raw?.en ?? fallbackStatus,
    zh: raw?.zh ?? fallbackStatus,
  };
}

function buildTrilingual(
  ar: unknown,
  en: unknown,
  zh: unknown,
  docStatus: TranslationStatus,
  rawStatus?: Partial<PerLanguageStatus>
): TrilingualText {
  return {
    ar: String(ar ?? ''),
    en: String(en ?? ''),
    zh: String(zh ?? ''),
    status: normalizeStatus(docStatus, rawStatus),
  };
}

function parseTrilingualObj(
  raw: unknown,
  fallback?: TrilingualText
): TrilingualText {
  if (!raw || typeof raw !== 'object') {
    return (
      fallback ?? {
        ar: '',
        en: '',
        zh: '',
        status: { ar: 'draft', en: 'draft', zh: 'draft' },
      }
    );
  }
  const obj = raw as Record<string, unknown>;
  const statusObj = (obj.status ?? {}) as Partial<PerLanguageStatus>;
  return {
    ar: String(obj.ar ?? fallback?.ar ?? ''),
    en: String(obj.en ?? fallback?.en ?? ''),
    zh: String(obj.zh ?? fallback?.zh ?? ''),
    status: normalizeStatus('reviewed', statusObj),
  };
}

export function getDefaultSiteSettings(): PublicSiteSettings {
  return {
    name: companyData.name as TrilingualText,
    legalName: companyData.legalName as TrilingualText,
    foundedYear: companyData.foundedYear,
    companyType: companyData.companyType as TrilingualText,
    stats: companyData.stats,
    quotationSla: companyData.quotationSla as TrilingualText,
    certifications: companyData.certifications,
    brands: companyData.brands,
    contact: {
      mobile: companyData.contact.mobile,
      mobileHref: companyData.contact.mobileHref,
      whatsappHref: companyData.contact.whatsappHref,
      landline: companyData.contact.landline,
      landlineHref: companyData.contact.landlineHref,
      email: companyData.contact.email,
      address: companyData.contact.address as TrilingualText,
      coordinates: companyData.contact.coordinates,
    },
    social: companyData.social,
    heroSlides: contentSeed.heroSlides as PublicSiteSettings['heroSlides'],
    heroBackground: MEDIA_HERO_BG,
    pageBackgrounds: {
      home: MEDIA_HERO_BG,
      about: MEDIA_HERO_BG,
      fleet: MEDIA_HERO_BG,
      services: MEDIA_HERO_BG,
      projects: MEDIA_HERO_BG,
      sheq: MEDIA_HERO_BG,
      media: MEDIA_HERO_BG,
      blog: MEDIA_HERO_BG,
      careers: MEDIA_HERO_BG,
      contact: MEDIA_HERO_BG,
    },
  };
}

export async function fetchPublicSiteSettings(): Promise<PublicSiteSettings> {
  const defaults = getDefaultSiteSettings();
  if (!(await canReachFirestoreFromBrowser())) {
    return defaults;
  }
  try {
    const snap = await getDoc(doc(db, 'settings', 'public'));
    if (!snap.exists()) {
      return defaults;
    }
    const data = snap.data();
    if (!data.isPublic) {
      return defaults;
    }

    const rawHeroSlides = Array.isArray(data.heroSlides)
      ? await Promise.all(
          data.heroSlides.map(async (slide: Record<string, unknown>, idx: number) => ({
            id: String(slide.id ?? `hero-${idx + 1}`),
            imageUrl: await resolveMediaUrl(String(slide.imageUrl ?? '')),
            altKey: typeof slide.altKey === 'string' ? slide.altKey : undefined,
            alt: buildTrilingual(
              slide.altAr ?? (slide.alt as Record<string, unknown> | undefined)?.ar,
              slide.altEn ?? (slide.alt as Record<string, unknown> | undefined)?.en,
              slide.altZh ?? (slide.alt as Record<string, unknown> | undefined)?.zh,
              'reviewed',
              (slide.altStatus ??
                (slide.alt as Record<string, unknown> | undefined)?.status) as
                | Partial<PerLanguageStatus>
                | undefined
            ),
          }))
        )
      : defaults.heroSlides;

    const backgrounds = (data.backgrounds ?? {}) as Record<string, unknown>;
    const heroBackground =
      typeof backgrounds.hero === 'string' && backgrounds.hero.trim()
        ? await resolveMediaUrl(backgrounds.hero)
        : defaults.heroBackground;

    const pageKeys = [
      'home',
      'about',
      'fleet',
      'services',
      'projects',
      'sheq',
      'media',
      'blog',
      'careers',
      'contact',
    ] as const;
    const resolvedPageBackgrounds: PublicSiteSettings['pageBackgrounds'] = {};
    await Promise.all(
      pageKeys.map(async (key) => {
        const rawBg = backgrounds[key];
        resolvedPageBackgrounds[key] =
          typeof rawBg === 'string' && rawBg.trim()
            ? await resolveMediaUrl(rawBg)
            : heroBackground;
      })
    );

    const stats = (data.stats ?? {}) as Record<string, unknown>;
    const contact = (data.contact ?? {}) as Record<string, unknown>;
    const social = (data.social ?? {}) as Record<string, unknown>;
    const coords = (contact.coordinates ?? {}) as Record<string, unknown>;

    const rawSheq = (data.sheq ?? null) as Record<string, unknown> | null;
    const sheq = rawSheq
      ? {
          isoBody: parseTrilingualObj(rawSheq.isoBody),
          inspectionsBody: parseTrilingualObj(rawSheq.inspectionsBody),
          policyBody: parseTrilingualObj(rawSheq.policyBody),
        }
      : undefined;

    const rawCareers = (data.careers ?? null) as Record<string, unknown> | null;
    const careers = rawCareers
      ? {
          heading: parseTrilingualObj(rawCareers.heading),
          body: parseTrilingualObj(rawCareers.body),
          roles: Array.isArray(rawCareers.roles)
            ? rawCareers.roles.map((r: Record<string, unknown>, idx: number) => ({
                id: String(r.id ?? `role-${idx + 1}`),
                title: parseTrilingualObj(r.title),
                location: parseTrilingualObj(r.location),
                department: parseTrilingualObj(r.department),
                summary: parseTrilingualObj(r.summary),
                active: r.active !== false,
              }))
            : [],
        }
      : undefined;

    const menuItems = Array.isArray(data.menuItems)
      ? data.menuItems.map((m: Record<string, unknown>, idx: number) => ({
          id: String(m.id ?? `menu-${idx + 1}`),
          path: String(m.path ?? '/'),
          labelKey: typeof m.labelKey === 'string' ? m.labelKey : undefined,
          label: parseTrilingualObj(m.label),
          visible: m.visible !== false,
          order: Number(m.order ?? idx + 1),
          children: Array.isArray(m.children)
            ? m.children.map((sub: Record<string, unknown>, sIdx: number) => ({
                id: String(sub.id ?? `sub-${sIdx + 1}`),
                path: String(sub.path ?? '/'),
                labelKey:
                  typeof sub.labelKey === 'string' ? sub.labelKey : undefined,
                label: sub.label ? parseTrilingualObj(sub.label) : undefined,
              }))
            : undefined,
        }))
      : undefined;

    const rawSeoPages = (data.seoPages ?? null) as Record<
      string,
      Record<string, unknown>
    > | null;
    const seoPages: PublicSiteSettings['seoPages'] = rawSeoPages
      ? Object.fromEntries(
          pageKeys
            .filter((k) => rawSeoPages[k])
            .map((k) => [
              k,
              {
                title: parseTrilingualObj(rawSeoPages[k].title),
                description: parseTrilingualObj(rawSeoPages[k].description),
              },
            ])
        )
      : undefined;

    const parsedLegalName = data.legalName
      ? parseTrilingualObj(data.legalName, defaults.legalName)
      : defaults.legalName;
    const normalizedLegalName = {
      ...parsedLegalName,
      ar:
        parsedLegalName.ar.includes('الشركة المتخصصة للمقاولات') ||
        parsedLegalName.ar.includes('المقالات التخصصية')
          ? defaults.legalName.ar
          : parsedLegalName.ar,
    };

    const parsedName = data.name
      ? parseTrilingualObj(data.name, defaults.name)
      : defaults.name;
    const normalizedName = {
      ...parsedName,
      ar:
        parsedName.ar.includes('إيجيبت كرينز') ||
        parsedName.ar.includes('ايجبت كرينز') ||
        parsedName.ar.includes('المقالات التخصصية')
          ? defaults.name.ar
          : parsedName.ar,
      en:
        parsedName.en.trim().toLowerCase() === 'egypt cranes'
          ? defaults.name.en
          : parsedName.en,
      zh:
        parsedName.zh.trim().toLowerCase() === 'egypt cranes'
          ? defaults.name.zh
          : parsedName.zh,
    };

    return {
      ...defaults,
      name: normalizedName,
      legalName: normalizedLegalName,
      companyType: data.companyType
        ? parseTrilingualObj(data.companyType, defaults.companyType)
        : defaults.companyType,
      quotationSla: data.quotationSla
        ? parseTrilingualObj(data.quotationSla, defaults.quotationSla)
        : defaults.quotationSla,
      foundedYear: Number(data.foundedYear ?? defaults.foundedYear),
      stats: {
        cranes: String(stats.cranes ?? defaults.stats.cranes),
        projects: String(stats.projects ?? defaults.stats.projects),
        maxCapacity: String(stats.maxCapacity ?? defaults.stats.maxCapacity),
        years: String(stats.years ?? defaults.stats.years),
        availability: String(stats.availability ?? defaults.stats.availability),
      },
      certifications: Array.isArray(data.certifications)
        ? data.certifications.map(String)
        : defaults.certifications,
      brands: Array.isArray(data.brands)
        ? data.brands.map(String)
        : defaults.brands,
      contact: {
        mobile: String(contact.mobile ?? defaults.contact.mobile),
        mobileHref: String(contact.mobileHref ?? defaults.contact.mobileHref),
        whatsappHref: String(contact.whatsappHref ?? defaults.contact.whatsappHref),
        landline: String(contact.landline ?? defaults.contact.landline),
        landlineHref: String(contact.landlineHref ?? defaults.contact.landlineHref),
        email: String(contact.email ?? defaults.contact.email),
        address: contact.address
          ? parseTrilingualObj(contact.address, defaults.contact.address)
          : defaults.contact.address,
        coordinates: {
          lat: Number(coords.lat ?? defaults.contact.coordinates.lat),
          lng: Number(coords.lng ?? defaults.contact.coordinates.lng),
        },
      },
      social: {
        facebook: String(social.facebook ?? defaults.social.facebook),
        linkedin: String(social.linkedin ?? defaults.social.linkedin),
        youtube: String(social.youtube ?? defaults.social.youtube),
        instagram: String(social.instagram ?? defaults.social.instagram),
      },
      heroSlides: rawHeroSlides.length > 0 ? rawHeroSlides : defaults.heroSlides,
      heroBackground,
      pageBackgrounds: resolvedPageBackgrounds,
      ...(sheq ? { sheq } : {}),
      ...(careers ? { careers } : {}),
      ...(menuItems ? { menuItems } : {}),
      ...(seoPages ? { seoPages } : {}),
    };
  } catch {
    return defaults;
  }
}

export async function fetchReviewedFleetCategories(): Promise<FleetCategoryMeta[]> {
  if (!(await canReachFirestoreFromBrowser())) {
    return fleetSeed.categories as FleetCategoryMeta[];
  }
  try {
    const q = query(
      collection(db, 'fleet_categories'),
      where('translationStatus', '==', 'reviewed')
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return fleetSeed.categories as FleetCategoryMeta[];
    }
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus: TranslationStatus =
          data.translationStatus === 'draft' ? 'draft' : 'reviewed';
        return {
          id: d.id as FleetCategoryMeta['id'],
          totalCount: Number(data.totalCount ?? 0),
          capacityRange: String(data.capacityRange ?? ''),
          title: buildTrilingual(
            data.titleAr,
            data.titleEn,
            data.titleZh,
            docStatus,
            data.titleStatus
          ),
          order: Number(data.order ?? idx + 1),
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch {
    return fleetSeed.categories as FleetCategoryMeta[];
  }
}

export async function fetchReviewedFleet(): Promise<FleetItem[]> {
  if (!(await canReachFirestoreFromBrowser())) {
    return fleetSeed.items as FleetItem[];
  }
  const path = 'fleet';
  try {
    const q = query(
      collection(db, path),
      where('translationStatus', '==', 'reviewed')
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return fleetSeed.items as FleetItem[];
    }
    const items = await Promise.all(
      snap.docs.map(async (d) => {
        const data = d.data();
        const docStatus: TranslationStatus =
          data.translationStatus === 'draft' ? 'draft' : 'reviewed';
        const seedMatch = (fleetSeed.items as FleetItem[]).find(
          (item) => item.id === d.id
        );
        const rawImageUrl = String(data.imageUrl ?? '').trim();
        return {
          id: d.id,
          category: data.category,
          brand: String(data.brand ?? ''),
          model: String(data.model ?? ''),
          capacity: String(data.capacity ?? ''),
          imageUrl: rawImageUrl
            ? await resolveMediaUrl(rawImageUrl)
            : seedMatch?.imageUrl ?? '',
          availability:
            data.availability === 'on-project' || data.availability === 'maintenance'
              ? data.availability
              : 'available',
          order: Number(data.order ?? 0),
          status: normalizeStatus(docStatus, data.status),
          translationStatus: docStatus,
        };
      })
    );
    return items.sort((a, b) => a.order - b.order);
  } catch {
    return fleetSeed.items as FleetItem[];
  }
}

export async function fetchReviewedProjectSectors(): Promise<ProjectSectorMeta[]> {
  if (!(await canReachFirestoreFromBrowser())) {
    return projectsSeed.sectors as ProjectSectorMeta[];
  }
  try {
    const q = query(
      collection(db, 'sectors'),
      where('translationStatus', '==', 'reviewed')
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return projectsSeed.sectors as ProjectSectorMeta[];
    }
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus: TranslationStatus =
          data.translationStatus === 'draft' ? 'draft' : 'reviewed';
        return {
          id: d.id,
          title: buildTrilingual(
            data.titleAr,
            data.titleEn,
            data.titleZh,
            docStatus,
            data.titleStatus
          ),
          order: Number(data.order ?? idx + 1),
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch {
    return projectsSeed.sectors as ProjectSectorMeta[];
  }
}

export async function fetchReviewedProjects(): Promise<ProjectItem[]> {
  if (!(await canReachFirestoreFromBrowser())) {
    return projectsSeed.projects as ProjectItem[];
  }
  const path = 'projects';
  try {
    const q = query(
      collection(db, path),
      where('translationStatus', '==', 'reviewed')
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return projectsSeed.projects as ProjectItem[];
    }
    const projects: ProjectItem[] = await Promise.all(
      snap.docs.map(async (d, idx) => {
        const data = d.data();
        const docStatus: TranslationStatus =
          data.translationStatus === 'draft' ? 'draft' : 'reviewed';
        const rawGalleryUrls = Array.isArray(data.galleryUrls)
          ? await Promise.all(
              data.galleryUrls.map((u: unknown) => resolveMediaUrl(String(u ?? '')))
            )
          : [];
        const seedMatch = (projectsSeed.projects as ProjectItem[]).find(
          (p) => p.id === d.id
        );
        const rawImageUrl = String(data.imageUrl ?? '').trim();
        const isStaleMismatchedPhoto =
          (d.id === 'mostorod-refinery' &&
            rawImageUrl.includes('proj_mostorod_v2_1798206330850')) ||
          (d.id === 'sukari-gold-mine' &&
            rawImageUrl.includes('proj_sukari_1798206311471'));
        const resolvedImageUrl =
          rawImageUrl && !isStaleMismatchedPhoto
            ? await resolveMediaUrl(rawImageUrl)
            : seedMatch?.imageUrl ?? '';

        const firestoreSummary = buildTrilingual(
          data.summaryAr,
          data.summaryEn,
          data.summaryZh,
          docStatus,
          data.summaryStatus
        );
        const isPlaceholderSummary =
          Boolean(data.detailsPending) ||
          firestoreSummary.ar.includes('التفاصيل قيد الإضافة') ||
          firestoreSummary.en.includes('details to be added') ||
          firestoreSummary.zh.includes('详细信息待补充');

        const firestoreLocation = buildTrilingual(
          data.locationAr,
          data.locationEn,
          data.locationZh,
          docStatus,
          data.locationStatus
        );
        const hasLocation =
          Boolean(firestoreLocation.ar.trim()) ||
          Boolean(firestoreLocation.en.trim());

        return {
          id: d.id,
          sector: String(data.sector ?? ''),
          name: buildTrilingual(
            data.nameAr,
            data.nameEn,
            data.nameZh,
            docStatus,
            data.nameStatus
          ),
          summary:
            isPlaceholderSummary && seedMatch?.summary
              ? seedMatch.summary
              : firestoreSummary,
          location: hasLocation ? firestoreLocation : seedMatch?.location,
          coordinates: {
            lat: Number(data.lat ?? seedMatch?.coordinates.lat ?? 30.0444),
            lng: Number(data.lng ?? seedMatch?.coordinates.lng ?? 31.2357),
          },
          imageUrl: resolvedImageUrl,
          galleryUrls: rawGalleryUrls.filter(Boolean),
          detailsPending: isPlaceholderSummary && !seedMatch ? true : false,
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
    );
    const existingIds = new Set(projects.map((p) => p.id));
    for (const seedProject of projectsSeed.projects as ProjectItem[]) {
      if (!existingIds.has(seedProject.id)) {
        projects.push({
          ...seedProject,
          order: seedProject.order ?? projects.length + 1,
        });
      }
    }
    return projects.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch {
    return projectsSeed.projects as ProjectItem[];
  }
}

export async function fetchReviewedServices(): Promise<ServiceItem[]> {
  if (!(await canReachFirestoreFromBrowser())) {
    return contentSeed.services as ServiceItem[];
  }
  try {
    const q = query(
      collection(db, 'services'),
      where('translationStatus', '==', 'reviewed')
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return contentSeed.services as ServiceItem[];
    }
    const items = await Promise.all(
      snap.docs.map(async (d, idx) => {
        const data = d.data();
        const docStatus: TranslationStatus =
          data.translationStatus === 'draft' ? 'draft' : 'reviewed';
        const seedMatch = (contentSeed.services as ServiceItem[]).find(
          (s) => s.id === d.id
        );
        const rawImageUrl = String(data.imageUrl ?? '').trim();
        return {
          id: d.id,
          title: buildTrilingual(
            data.titleAr,
            data.titleEn,
            data.titleZh,
            docStatus,
            data.titleStatus
          ),
          description: buildTrilingual(
            data.descriptionAr,
            data.descriptionEn,
            data.descriptionZh,
            docStatus,
            data.descriptionStatus
          ),
          imageUrl: rawImageUrl
            ? await resolveMediaUrl(rawImageUrl)
            : seedMatch?.imageUrl,
          order: Number(data.order ?? idx + 1),
        };
      })
    );
    return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch {
    return contentSeed.services as ServiceItem[];
  }
}

export async function fetchReviewedGallery(): Promise<GalleryItem[]> {
  if (!(await canReachFirestoreFromBrowser())) {
    return MEDIA_GALLERY_ITEMS as GalleryItem[];
  }
  try {
    const q = query(
      collection(db, 'gallery'),
      where('translationStatus', '==', 'reviewed')
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return MEDIA_GALLERY_ITEMS as GalleryItem[];
    }
    const items = await Promise.all(
      snap.docs.map(async (d, idx) => {
        const data = d.data();
        const docStatus: TranslationStatus =
          data.translationStatus === 'draft' ? 'draft' : 'reviewed';
        return {
          id: d.id,
          category: (data.category ?? 'crawler') as GalleryItem['category'],
          imageUrl: await resolveMediaUrl(String(data.imageUrl ?? '')),
          aspectClass: String(data.aspectClass ?? 'aspect-[3/4]'),
          widthPx: Number(data.widthPx ?? 276),
          alt: buildTrilingual(
            data.altAr,
            data.altEn,
            data.altZh,
            docStatus,
            data.altStatus
          ),
          order: Number(data.order ?? idx + 1),
        };
      })
    );
    return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch {
    return MEDIA_GALLERY_ITEMS as GalleryItem[];
  }
}

export async function fetchReviewedArticles(): Promise<ArticleItem[]> {
  if (!(await canReachFirestoreFromBrowser())) {
    return contentSeed.articles as ArticleItem[];
  }
  try {
    const q = query(
      collection(db, 'articles'),
      where('translationStatus', '==', 'reviewed'),
      where('published', '==', true)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return contentSeed.articles as ArticleItem[];
    }
    const items = await Promise.all(
      snap.docs.map(async (d, idx) => {
        const data = d.data();
        const slug = String(data.slug ?? d.id);
        const seedMatch = (contentSeed.articles as ArticleItem[]).find(
          (a) => a.slug === slug
        );
        const docStatus: TranslationStatus =
          data.translationStatus === 'draft' ? 'draft' : 'reviewed';
        const excerpt = buildTrilingual(
          data.excerptAr,
          data.excerptEn,
          data.excerptZh,
          docStatus,
          data.excerptStatus
        );
        const body = buildTrilingual(
          data.bodyAr,
          data.bodyEn,
          data.bodyZh,
          docStatus,
          data.bodyStatus
        );
        const seoTitle = buildTrilingual(
          data.seoTitleAr,
          data.seoTitleEn,
          data.seoTitleZh,
          docStatus,
          data.seoTitleStatus
        );
        const seoDescription = buildTrilingual(
          data.seoDescriptionAr,
          data.seoDescriptionEn,
          data.seoDescriptionZh,
          docStatus,
          data.seoDescriptionStatus
        );
        return {
          slug,
          category: buildTrilingual(
            data.categoryAr,
            data.categoryEn,
            data.categoryZh,
            docStatus,
            data.categoryStatus
          ),
          readTimeMinutes: Number(
            data.readTimeMinutes ?? seedMatch?.readTimeMinutes ?? 4
          ),
          imageUrl: data.imageUrl
            ? await resolveMediaUrl(String(data.imageUrl))
            : seedMatch?.imageUrl,
          title: buildTrilingual(
            data.titleAr,
            data.titleEn,
            data.titleZh,
            docStatus,
            data.titleStatus
          ),
          excerpt:
            excerpt.ar.trim() || excerpt.en.trim()
              ? excerpt
              : seedMatch?.excerpt ?? excerpt,
          body:
            body.ar.trim() || body.en.trim() ? body : seedMatch?.body ?? body,
          seoTitle:
            seoTitle.ar.trim() || seoTitle.en.trim()
              ? seoTitle
              : seedMatch?.seoTitle,
          seoDescription:
            seoDescription.ar.trim() || seoDescription.en.trim()
              ? seoDescription
              : seedMatch?.seoDescription,
          published: Boolean(data.published),
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
    );
    return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch {
    return contentSeed.articles as ArticleItem[];
  }
}

export async function fetchReviewedArticleBySlug(
  slug: string
): Promise<ArticleItem | undefined> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return undefined;
  if (!(await canReachFirestoreFromBrowser())) {
    return (contentSeed.articles as ArticleItem[]).find((a) => a.slug === cleanSlug);
  }
  try {
    const snap = await getDoc(doc(db, 'articles', cleanSlug));
    if (snap.exists()) {
      const data = snap.data();
      if (data.translationStatus === 'reviewed' && data.published === true) {
        const slug = String(data.slug ?? snap.id);
        const seedMatch = (contentSeed.articles as ArticleItem[]).find(
          (a) => a.slug === slug
        );
        const excerpt = buildTrilingual(
          data.excerptAr,
          data.excerptEn,
          data.excerptZh,
          'reviewed',
          data.excerptStatus
        );
        const body = buildTrilingual(
          data.bodyAr,
          data.bodyEn,
          data.bodyZh,
          'reviewed',
          data.bodyStatus
        );
        const seoTitle = buildTrilingual(
          data.seoTitleAr,
          data.seoTitleEn,
          data.seoTitleZh,
          'reviewed',
          data.seoTitleStatus
        );
        const seoDescription = buildTrilingual(
          data.seoDescriptionAr,
          data.seoDescriptionEn,
          data.seoDescriptionZh,
          'reviewed',
          data.seoDescriptionStatus
        );
        return {
          slug,
          category: buildTrilingual(
            data.categoryAr,
            data.categoryEn,
            data.categoryZh,
            'reviewed',
            data.categoryStatus
          ),
          readTimeMinutes: Number(
            data.readTimeMinutes ?? seedMatch?.readTimeMinutes ?? 4
          ),
          imageUrl: data.imageUrl
            ? await resolveMediaUrl(String(data.imageUrl))
            : seedMatch?.imageUrl,
          title: buildTrilingual(
            data.titleAr,
            data.titleEn,
            data.titleZh,
            'reviewed',
            data.titleStatus
          ),
          excerpt:
            excerpt.ar.trim() || excerpt.en.trim()
              ? excerpt
              : seedMatch?.excerpt ?? excerpt,
          body:
            body.ar.trim() || body.en.trim() ? body : seedMatch?.body ?? body,
          seoTitle:
            seoTitle.ar.trim() || seoTitle.en.trim()
              ? seoTitle
              : seedMatch?.seoTitle,
          seoDescription:
            seoDescription.ar.trim() || seoDescription.en.trim()
              ? seoDescription
              : seedMatch?.seoDescription,
          published: true,
          order: Number(data.order ?? 1),
          translationStatus: 'reviewed',
        };
      }
    }
  } catch {
    // Fallback to seed below
  }
  return (contentSeed.articles as ArticleItem[]).find((a) => a.slug === cleanSlug);
}

export async function fetchReviewedTestimonials(): Promise<TestimonialItem[]> {
  if (!(await canReachFirestoreFromBrowser())) {
    return contentSeed.testimonials as TestimonialItem[];
  }
  try {
    const q = query(
      collection(db, 'testimonials'),
      where('translationStatus', '==', 'reviewed')
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return contentSeed.testimonials as TestimonialItem[];
    }
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus: TranslationStatus =
          data.translationStatus === 'draft' ? 'draft' : 'reviewed';
        return {
          id: d.id,
          author: String(data.author ?? ''),
          role: buildTrilingual(
            data.roleAr,
            data.roleEn,
            data.roleZh,
            docStatus,
            data.roleStatus
          ),
          quote: buildTrilingual(
            data.quoteAr,
            data.quoteEn,
            data.quoteZh,
            docStatus,
            data.quoteStatus
          ),
          order: Number(data.order ?? idx + 1),
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch {
    return contentSeed.testimonials as TestimonialItem[];
  }
}

export async function fetchReviewedFaqs(): Promise<FaqItem[]> {
  if (!(await canReachFirestoreFromBrowser())) {
    return contentSeed.faqs as FaqItem[];
  }
  try {
    const q = query(
      collection(db, 'faqs'),
      where('translationStatus', '==', 'reviewed')
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return contentSeed.faqs as FaqItem[];
    }
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus: TranslationStatus =
          data.translationStatus === 'draft' ? 'draft' : 'reviewed';
        return {
          id: d.id,
          question: buildTrilingual(
            data.questionAr,
            data.questionEn,
            data.questionZh,
            docStatus,
            data.questionStatus
          ),
          answer: buildTrilingual(
            data.answerAr,
            data.answerEn,
            data.answerZh,
            docStatus,
            data.answerStatus
          ),
          order: Number(data.order ?? idx + 1),
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch {
    return contentSeed.faqs as FaqItem[];
  }
}

export async function submitBookingRequest(
  payload: BookingPayload
): Promise<BookingSubmissionResult> {
  if (payload.honeypot && payload.honeypot.trim().length > 0) {
    throw new Error('Rejected submission');
  }

  const sanitizedCraneId = payload.craneId
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .slice(0, 128);

  const normalized = {
    fullName: payload.fullName.trim().slice(0, 150),
    email: payload.email.trim().slice(0, 200),
    phone: payload.phone.trim().slice(0, 40),
    company: (payload.company ?? '').trim().slice(0, 150),
    craneId: sanitizedCraneId,
    projectLocation: payload.projectLocation.trim().slice(0, 250),
    startDate: payload.startDate.trim().slice(0, 40),
    rentalDuration: (payload.rentalDuration ?? '').trim().slice(0, 80),
    maxLiftWeight: (payload.maxLiftWeight ?? '').trim().slice(0, 40),
    maxLiftHeight: (payload.maxLiftHeight ?? '').trim().slice(0, 40),
    additionalDetails: (payload.additionalDetails ?? '').trim().slice(0, 2000),
    locale: payload.locale,
    status: 'new' as const,
    createdAt: serverTimestamp(),
  };

  const path = 'bookings';
  let bookingId = '';
  try {
    const docRef = await addDoc(collection(db, path), normalized);
    bookingId = docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  let emailSent = false;
  try {
    const resp = await fetch('/api/bookings/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingId,
        fullName: normalized.fullName,
        email: normalized.email,
        phone: normalized.phone,
        company: normalized.company,
        craneId: normalized.craneId,
        craneLabel: payload.craneLabel ?? normalized.craneId,
        projectLocation: normalized.projectLocation,
        startDate: normalized.startDate,
        rentalDuration: normalized.rentalDuration,
        maxLiftWeight: normalized.maxLiftWeight,
        maxLiftHeight: normalized.maxLiftHeight,
        additionalDetails: normalized.additionalDetails,
        locale: normalized.locale,
        honeypot: '',
      }),
    });
    if (resp.ok) {
      const json = (await resp.json()) as { emailSent?: boolean };
      emailSent = Boolean(json.emailSent);
    }
  } catch {
    // Booking is persisted in Firestore; email relay failure is non-blocking for caller
  }

  return { bookingId, emailSent };
}

export async function submitCareerApplication(
  payload: CareerApplicationPayload
): Promise<CareerApplicationSubmissionResult> {
  if (payload.honeypot && payload.honeypot.trim().length > 0) {
    throw new Error('Rejected submission');
  }

  const safeOptionalUrl = (raw?: string, maxLen = 600): string => {
    const trimmed = (raw ?? '').trim().slice(0, maxLen);
    if (!trimmed) return '';
    return /^(https?:\/\/|\/)/i.test(trimmed) ? trimmed : '';
  };

  const normalized: Record<string, unknown> = {
    fullName: payload.fullName.trim().slice(0, 150),
    email: payload.email.trim().slice(0, 200),
    phone: payload.phone.trim().slice(0, 40),
    roleId: (payload.roleId ?? 'general').trim().slice(0, 128),
    roleTitle: payload.roleTitle.trim().slice(0, 200),
    experienceYears: (payload.experienceYears ?? '').trim().slice(0, 40),
    city: (payload.city ?? '').trim().slice(0, 120),
    portfolioUrl: safeOptionalUrl(payload.portfolioUrl, 500),
    coverNote: (payload.coverNote ?? '').trim().slice(0, 2000),
    cvFileName: payload.cvFileName.trim().slice(0, 250) || 'resume.pdf',
    cvFileSize: Math.max(0, Math.min(10485760, Math.round(payload.cvFileSize || 0))),
    cvMimeType:
      payload.cvMimeType.trim().slice(0, 150) || 'application/octet-stream',
    driveFolderId: (payload.driveFolderId ?? '').trim().slice(0, 150),
    driveFolderUrl: safeOptionalUrl(payload.driveFolderUrl, 600),
    driveFileId: (payload.driveFileId ?? '').trim().slice(0, 150),
    driveFileUrl: safeOptionalUrl(payload.driveFileUrl, 600),
    locale: payload.locale,
    status: 'new' as const,
    createdAt: serverTimestamp(),
  };

  const path = 'career_applications';
  let applicationId = '';
  try {
    const docRef = await addDoc(collection(db, path), normalized);
    applicationId = docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  let emailSent = false;
  try {
    const resp = await fetch('/api/careers/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        applicationId,
        fullName: normalized.fullName,
        email: normalized.email,
        phone: normalized.phone,
        roleTitle: normalized.roleTitle,
        experienceYears: normalized.experienceYears,
        city: normalized.city,
        portfolioUrl: normalized.portfolioUrl,
        coverNote: normalized.coverNote,
        cvFileName: normalized.cvFileName,
        cvFileSize: normalized.cvFileSize,
        driveFolderUrl: normalized.driveFolderUrl,
        driveFileUrl: normalized.driveFileUrl,
        locale: normalized.locale,
        honeypot: '',
      }),
    });
    if (resp.ok) {
      const json = (await resp.json()) as { emailSent?: boolean };
      emailSent = Boolean(json.emailSent);
    }
  } catch {
    // Non-blocking: application record is saved in Firestore
  }

  return { applicationId, emailSent };
}

