import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import type { SupportedLanguage } from '../i18n';
import { getDefaultSiteSettings } from '../lib/dataService';
import { auth, db, storage } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import type {
  AdminUserRecord,
  ArticleItem,
  AuditLogItem,
  BookingRecord,
  BookingStatus,
  CareerApplicationRecord,
  CareerApplicationStatus,
  FaqItem,
  FleetCategoryMeta,
  FleetItem,
  GalleryItem,
  MediaAssetItem,
  PageKey,
  PerLanguageStatus,
  ProjectItem,
  ProjectSectorMeta,
  PublicSiteSettings,
  ServiceItem,
  TestimonialItem,
  TranslationStatus,
  TrilingualText,
} from '../lib/types';

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function emptyStatus(initial: TranslationStatus = 'draft'): PerLanguageStatus {
  return { ar: initial, en: initial, zh: initial };
}

export function normalizeTrilingual(
  raw: Partial<TrilingualText> | undefined,
  fallbackStatus: TranslationStatus = 'draft'
): TrilingualText {
  return {
    ar: String(raw?.ar ?? ''),
    en: String(raw?.en ?? ''),
    zh: String(raw?.zh ?? ''),
    status: {
      ar: raw?.status?.ar ?? fallbackStatus,
      en: raw?.status?.en ?? fallbackStatus,
      zh: raw?.status?.zh ?? fallbackStatus,
    },
  };
}

function normalizeDocStatus(raw: unknown): TranslationStatus {
  return raw === 'reviewed' ? 'reviewed' : 'draft';
}

function readTrilingualFromDoc(
  data: Record<string, unknown>,
  prefix: string,
  docStatus: TranslationStatus
): TrilingualText {
  return {
    ar: String(data[`${prefix}Ar`] ?? ''),
    en: String(data[`${prefix}En`] ?? ''),
    zh: String(data[`${prefix}Zh`] ?? ''),
    status: {
      ar:
        (data[`${prefix}Status`] as Partial<PerLanguageStatus> | undefined)
          ?.ar ?? docStatus,
      en:
        (data[`${prefix}Status`] as Partial<PerLanguageStatus> | undefined)
          ?.en ?? docStatus,
      zh:
        (data[`${prefix}Status`] as Partial<PerLanguageStatus> | undefined)
          ?.zh ?? docStatus,
    },
  };
}

function timestampToMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

// ============================================================================
// Audit Logging
// ============================================================================

export async function logAdminAction(input: {
  action: AuditLogItem['action'];
  module: string;
  targetId: string;
  summary: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const logRef = doc(collection(db, 'audit_logs'));
    await setDoc(logRef, {
      id: logRef.id,
      actorUid: user.uid,
      actorEmail: clampStr(user.email || 'admin', 200),
      action: input.action,
      module: clampStr(input.module, 80),
      targetId: clampStr(input.targetId, 150) || 'item',
      summary: clampStr(input.summary, 500) || 'Admin update',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal so audit log failures never block primary edits
  }
}

export async function fetchAuditLogs(maxRows = 120): Promise<AuditLogItem[]> {
  const path = 'audit_logs';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorUid: String(data.actorUid ?? ''),
        actorEmail: String(data.actorEmail ?? ''),
        action: (data.action ?? 'update') as AuditLogItem['action'],
        module: String(data.module ?? ''),
        targetId: String(data.targetId ?? ''),
        summary: String(data.summary ?? ''),
        timestampMs: timestampToMs(data.createdAt ?? data.timestamp),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ============================================================================
// Server-Side AI Translation (always saves returned text as "draft" in client)
// ============================================================================

export async function requestAiTranslation(input: {
  textByLang: { ar?: string; en?: string; zh?: string };
  sourceLang: SupportedLanguage;
  context?: string;
}): Promise<{ ar: string; en: string; zh: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }
  const token = await user.getIdToken();
  const resp = await fetch('/api/admin/translate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    translations?: { ar: string; en: string; zh: string };
  };
  if (!resp.ok || !json.ok || !json.translations) {
    throw new Error(json.error || `Translation failed (${resp.status})`);
  }
  return json.translations;
}

// ============================================================================
// Site Settings (Hero Slides, Page Backgrounds, Stats, SHEQ, Careers, Menu, SEO)
// ============================================================================

export async function fetchAdminSiteSettings(): Promise<PublicSiteSettings> {
  const defaults = getDefaultSiteSettings();
  const path = 'settings/public';
  try {
    const snap = await getDoc(doc(db, 'settings', 'public'));
    if (!snap.exists()) return defaults;
    const data = snap.data();

    const parseObj = (raw: unknown, fallback?: TrilingualText): TrilingualText => {
      if (!raw || typeof raw !== 'object') {
        return fallback ? { ...fallback } : normalizeTrilingual(undefined, 'draft');
      }
      const o = raw as Record<string, unknown>;
      return normalizeTrilingual(
        {
          ar: String(o.ar ?? fallback?.ar ?? ''),
          en: String(o.en ?? fallback?.en ?? ''),
          zh: String(o.zh ?? fallback?.zh ?? ''),
          status: (o.status as Partial<PerLanguageStatus>) ?? fallback?.status,
        } as TrilingualText,
        'reviewed'
      );
    };

    const rawHeroSlides = Array.isArray(data.heroSlides)
      ? data.heroSlides.map((s: Record<string, unknown>, idx: number) => ({
          id: String(s.id ?? `hero-${idx + 1}`),
          imageUrl: String(s.imageUrl ?? ''),
          altKey: typeof s.altKey === 'string' ? s.altKey : undefined,
          alt: normalizeTrilingual(
            {
              ar: String(s.altAr ?? (s.alt as Record<string, unknown> | undefined)?.ar ?? ''),
              en: String(s.altEn ?? (s.alt as Record<string, unknown> | undefined)?.en ?? ''),
              zh: String(s.altZh ?? (s.alt as Record<string, unknown> | undefined)?.zh ?? ''),
              status: (s.altStatus ??
                (s.alt as Record<string, unknown> | undefined)?.status) as PerLanguageStatus,
            },
            'reviewed'
          ),
        }))
      : defaults.heroSlides;

    const backgrounds = (data.backgrounds ?? {}) as Record<string, string>;
    const pageKeys: PageKey[] = [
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
    ];
    const pageBackgrounds: Partial<Record<PageKey, string>> = {};
    pageKeys.forEach((k) => {
      pageBackgrounds[k] = backgrounds[k] || backgrounds.hero || defaults.heroBackground;
    });

    const stats = (data.stats ?? {}) as Record<string, unknown>;
    const contact = (data.contact ?? {}) as Record<string, unknown>;
    const social = (data.social ?? {}) as Record<string, unknown>;
    const coords = (contact.coordinates ?? {}) as Record<string, unknown>;

    return {
      ...defaults,
      name: data.name ? parseObj(data.name, defaults.name) : defaults.name,
      legalName: data.legalName
        ? parseObj(data.legalName, defaults.legalName)
        : defaults.legalName,
      companyType: data.companyType
        ? parseObj(data.companyType, defaults.companyType)
        : defaults.companyType,
      quotationSla: data.quotationSla
        ? parseObj(data.quotationSla, defaults.quotationSla)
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
          ? parseObj(contact.address, defaults.contact.address)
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
      heroSlides: rawHeroSlides,
      heroBackground: backgrounds.hero || defaults.heroBackground,
      pageBackgrounds,
      sheq: data.sheq
        ? {
            isoBody: parseObj((data.sheq as Record<string, unknown>).isoBody),
            inspectionsBody: parseObj(
              (data.sheq as Record<string, unknown>).inspectionsBody
            ),
            policyBody: parseObj(
              (data.sheq as Record<string, unknown>).policyBody
            ),
          }
        : defaults.sheq,
      careers: data.careers
        ? {
            heading: parseObj((data.careers as Record<string, unknown>).heading),
            body: parseObj((data.careers as Record<string, unknown>).body),
            roles: Array.isArray((data.careers as Record<string, unknown>).roles)
              ? ((data.careers as Record<string, unknown>).roles as Record<
                  string,
                  unknown
                >[]).map((r, idx) => ({
                  id: String(r.id ?? `role-${idx + 1}`),
                  title: parseObj(r.title),
                  location: parseObj(r.location),
                  department: parseObj(r.department),
                  summary: parseObj(r.summary),
                  active: r.active !== false,
                }))
              : [],
          }
        : defaults.careers,
      menuItems: Array.isArray(data.menuItems)
        ? data.menuItems.map((m: Record<string, unknown>, idx: number) => ({
            id: String(m.id ?? `menu-${idx + 1}`),
            path: String(m.path ?? '/'),
            labelKey: typeof m.labelKey === 'string' ? m.labelKey : undefined,
            label: parseObj(m.label),
            visible: m.visible !== false,
            order: Number(m.order ?? idx + 1),
            children: Array.isArray(m.children)
              ? m.children.map((sub: Record<string, unknown>, sIdx: number) => ({
                  id: String(sub.id ?? `sub-${sIdx + 1}`),
                  path: String(sub.path ?? '/'),
                  labelKey:
                    typeof sub.labelKey === 'string' ? sub.labelKey : undefined,
                  label: sub.label ? parseObj(sub.label) : undefined,
                }))
              : undefined,
          }))
        : defaults.menuItems,
      seoPages: data.seoPages
        ? Object.fromEntries(
            pageKeys
              .filter(
                (k) =>
                  (data.seoPages as Record<string, unknown>)[k] &&
                  typeof (data.seoPages as Record<string, unknown>)[k] === 'object'
              )
              .map((k) => {
                const entry = (
                  data.seoPages as Record<string, Record<string, unknown>>
                )[k];
                return [
                  k,
                  {
                    title: parseObj(entry.title),
                    description: parseObj(entry.description),
                  },
                ];
              })
          )
        : defaults.seoPages,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAdminSiteSettings(
  settings: PublicSiteSettings,
  summary: string
): Promise<void> {
  const path = 'settings/public';
  try {
    const cleanPayload: Record<string, unknown> = {
      key: 'public',
      isPublic: true,
      name: settings.name,
      legalName: settings.legalName,
      companyType: settings.companyType,
      quotationSla: settings.quotationSla,
      foundedYear: Number(settings.foundedYear) || 1990,
      stats: {
        cranes: clampStr(settings.stats.cranes, 40),
        projects: clampStr(settings.stats.projects, 40),
        maxCapacity: clampStr(settings.stats.maxCapacity, 40),
        years: clampStr(settings.stats.years, 40),
        availability: clampStr(settings.stats.availability, 40),
      },
      certifications: settings.certifications
        .map((c) => clampStr(c, 80))
        .filter(Boolean)
        .slice(0, 20),
      brands: settings.brands
        .map((b) => clampStr(b, 80))
        .filter(Boolean)
        .slice(0, 30),
      contact: {
        mobile: clampStr(settings.contact.mobile, 40),
        mobileHref: clampStr(settings.contact.mobileHref, 60),
        whatsappHref: clampStr(settings.contact.whatsappHref, 120),
        landline: clampStr(settings.contact.landline, 40),
        landlineHref: clampStr(settings.contact.landlineHref, 60),
        email: clampStr(settings.contact.email, 200),
        address: settings.contact.address,
        coordinates: {
          lat: Number(settings.contact.coordinates.lat) || 30.091,
          lng: Number(settings.contact.coordinates.lng) || 31.326,
        },
      },
      social: {
        facebook: clampStr(settings.social.facebook, 300),
        linkedin: clampStr(settings.social.linkedin, 300),
        youtube: clampStr(settings.social.youtube, 300),
        instagram: clampStr(settings.social.instagram, 300),
      },
      heroSlides: settings.heroSlides.slice(0, 20).map((slide) => ({
        id: clampStr(slide.id, 80),
        imageUrl: clampStr(slide.imageUrl, 1000),
        ...(slide.altKey ? { altKey: clampStr(slide.altKey, 80) } : {}),
        altAr: clampStr(slide.alt.ar, 400),
        altEn: clampStr(slide.alt.en, 400),
        altZh: clampStr(slide.alt.zh, 400),
        altStatus: slide.alt.status ?? emptyStatus('draft'),
      })),
      backgrounds: {
        hero: clampStr(settings.heroBackground, 1000),
        ...(settings.pageBackgrounds ?? {}),
      },
      ...(settings.sheq ? { sheq: settings.sheq } : {}),
      ...(settings.careers ? { careers: settings.careers } : {}),
      ...(settings.menuItems ? { menuItems: settings.menuItems } : {}),
      ...(settings.seoPages ? { seoPages: settings.seoPages } : {}),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'settings', 'public'), cleanPayload, { merge: true });
    await logAdminAction({
      action: 'update',
      module: 'settings',
      targetId: 'public',
      summary,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// Fleet Categories & Fleet Items
// ============================================================================

export async function fetchAllFleetCategories(): Promise<FleetCategoryMeta[]> {
  const path = 'fleet_categories';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus = normalizeDocStatus(data.translationStatus);
        return {
          id: d.id as FleetCategoryMeta['id'],
          totalCount: Number(data.totalCount ?? 0),
          capacityRange: String(data.capacityRange ?? ''),
          title: readTrilingualFromDoc(data, 'title', docStatus),
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFleetCategory(
  cat: FleetCategoryMeta,
  docStatus: TranslationStatus
): Promise<void> {
  const path = `fleet_categories/${cat.id}`;
  try {
    await setDoc(doc(db, 'fleet_categories', cat.id), {
      id: cat.id,
      totalCount: Number(cat.totalCount) || 0,
      capacityRange: clampStr(cat.capacityRange, 80),
      titleAr: clampStr(cat.title.ar, 150),
      titleEn: clampStr(cat.title.en, 150),
      titleZh: clampStr(cat.title.zh, 150),
      titleStatus: cat.title.status,
      order: Number(cat.order) || 1,
      translationStatus: docStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: docStatus === 'reviewed' ? 'publish' : 'update',
      module: 'fleet_categories',
      targetId: cat.id,
      summary: `Saved category ${cat.title.en || cat.id} (${docStatus})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllFleet(): Promise<FleetItem[]> {
  const path = 'fleet';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const docStatus = normalizeDocStatus(data.translationStatus);
        return {
          id: d.id,
          category: data.category as FleetItem['category'],
          brand: String(data.brand ?? ''),
          model: String(data.model ?? ''),
          capacity: String(data.capacity ?? ''),
          imageUrl: String(data.imageUrl ?? ''),
          availability:
            data.availability === 'on-project' ||
            data.availability === 'maintenance'
              ? data.availability
              : 'available',
          order: Number(data.order ?? 1),
          status: (data.status as PerLanguageStatus) ?? emptyStatus(docStatus),
          translationStatus: docStatus,
        };
      })
      .sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFleetItem(
  item: FleetItem,
  isNew = false
): Promise<void> {
  const docId = clampStr(item.id, 128);
  const path = `fleet/${docId}`;
  const docStatus: TranslationStatus = item.translationStatus ?? 'draft';
  try {
    await setDoc(doc(db, 'fleet', docId), {
      id: docId,
      category: item.category,
      brand: clampStr(item.brand, 80),
      model: clampStr(item.model, 120),
      capacity: clampStr(item.capacity, 40),
      imageUrl: clampStr(item.imageUrl, 1000),
      availability: item.availability ?? 'available',
      order: Number(item.order) || 1,
      status: item.status ?? emptyStatus(docStatus),
      translationStatus: docStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: isNew ? 'create' : 'update',
      module: 'fleet',
      targetId: docId,
      summary: `${isNew ? 'Created' : 'Updated'} crane ${item.brand} ${item.model}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFleetItem(id: string, label: string): Promise<void> {
  const path = `fleet/${id}`;
  try {
    await deleteDoc(doc(db, 'fleet', id));
    await logAdminAction({
      action: 'delete',
      module: 'fleet',
      targetId: id,
      summary: `Deleted crane ${label}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Sectors & Projects
// ============================================================================

export async function fetchAllSectors(): Promise<ProjectSectorMeta[]> {
  const path = 'sectors';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus = normalizeDocStatus(data.translationStatus);
        return {
          id: d.id,
          title: readTrilingualFromDoc(data, 'title', docStatus),
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSector(
  sec: ProjectSectorMeta,
  docStatus: TranslationStatus
): Promise<void> {
  const docId = clampStr(sec.id, 128);
  const path = `sectors/${docId}`;
  try {
    await setDoc(doc(db, 'sectors', docId), {
      id: docId,
      titleAr: clampStr(sec.title.ar, 200),
      titleEn: clampStr(sec.title.en, 200),
      titleZh: clampStr(sec.title.zh, 200),
      titleStatus: sec.title.status,
      order: Number(sec.order) || 1,
      translationStatus: docStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'update',
      module: 'sectors',
      targetId: docId,
      summary: `Saved sector ${sec.title.en || docId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSector(id: string): Promise<void> {
  const path = `sectors/${id}`;
  try {
    await deleteDoc(doc(db, 'sectors', id));
    await logAdminAction({
      action: 'delete',
      module: 'sectors',
      targetId: id,
      summary: `Deleted sector ${id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllProjects(): Promise<ProjectItem[]> {
  const path = 'projects';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus = normalizeDocStatus(data.translationStatus);
        return {
          id: d.id,
          sector: String(data.sector ?? ''),
          name: readTrilingualFromDoc(data, 'name', docStatus),
          summary: readTrilingualFromDoc(data, 'summary', docStatus),
          location: readTrilingualFromDoc(data, 'location', docStatus),
          coordinates: {
            lat: Number(data.lat ?? 30.0444),
            lng: Number(data.lng ?? 31.2357),
          },
          imageUrl: String(data.imageUrl ?? ''),
          galleryUrls: Array.isArray(data.galleryUrls)
            ? data.galleryUrls.map(String).filter(Boolean)
            : [],
          detailsPending: Boolean(data.detailsPending),
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProject(
  project: ProjectItem,
  isNew = false
): Promise<void> {
  const docId = clampStr(project.id, 128);
  const path = `projects/${docId}`;
  const docStatus: TranslationStatus = project.translationStatus ?? 'draft';
  try {
    await setDoc(doc(db, 'projects', docId), {
      id: docId,
      sector: clampStr(project.sector, 80),
      nameAr: clampStr(project.name.ar, 200),
      nameEn: clampStr(project.name.en, 200),
      nameZh: clampStr(project.name.zh, 200),
      nameStatus: project.name.status,
      summaryAr: clampStr(project.summary.ar, 1000),
      summaryEn: clampStr(project.summary.en, 1000),
      summaryZh: clampStr(project.summary.zh, 1000),
      summaryStatus: project.summary.status,
      locationAr: clampStr(project.location?.ar ?? '', 200),
      locationEn: clampStr(project.location?.en ?? '', 200),
      locationZh: clampStr(project.location?.zh ?? '', 200),
      locationStatus: project.location?.status ?? emptyStatus(docStatus),
      lat: Number(project.coordinates.lat) || 30.0444,
      lng: Number(project.coordinates.lng) || 31.2357,
      imageUrl: clampStr(project.imageUrl, 1000),
      galleryUrls: (project.galleryUrls ?? [])
        .map((u) => clampStr(u, 1000))
        .filter(Boolean)
        .slice(0, 12),
      detailsPending: Boolean(project.detailsPending),
      order: Number(project.order) || 1,
      translationStatus: docStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: isNew ? 'create' : 'update',
      module: 'projects',
      targetId: docId,
      summary: `${isNew ? 'Created' : 'Updated'} project ${
        project.name.en || docId
      }`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProject(id: string, label: string): Promise<void> {
  const path = `projects/${id}`;
  try {
    await deleteDoc(doc(db, 'projects', id));
    await logAdminAction({
      action: 'delete',
      module: 'projects',
      targetId: id,
      summary: `Deleted project ${label}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Services
// ============================================================================

export async function fetchAllServices(): Promise<ServiceItem[]> {
  const path = 'services';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus = normalizeDocStatus(data.translationStatus);
        return {
          id: d.id,
          title: readTrilingualFromDoc(data, 'title', docStatus),
          description: readTrilingualFromDoc(data, 'description', docStatus),
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveService(
  svc: ServiceItem,
  isNew = false
): Promise<void> {
  const docId = clampStr(svc.id, 128);
  const path = `services/${docId}`;
  const docStatus: TranslationStatus = svc.translationStatus ?? 'draft';
  try {
    await setDoc(doc(db, 'services', docId), {
      id: docId,
      titleAr: clampStr(svc.title.ar, 200),
      titleEn: clampStr(svc.title.en, 200),
      titleZh: clampStr(svc.title.zh, 200),
      titleStatus: svc.title.status,
      descriptionAr: clampStr(svc.description.ar, 2000),
      descriptionEn: clampStr(svc.description.en, 2000),
      descriptionZh: clampStr(svc.description.zh, 2000),
      descriptionStatus: svc.description.status,
      order: Number(svc.order) || 1,
      translationStatus: docStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: isNew ? 'create' : 'update',
      module: 'services',
      targetId: docId,
      summary: `${isNew ? 'Created' : 'Updated'} service ${svc.title.en || docId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteService(id: string, label: string): Promise<void> {
  const path = `services/${id}`;
  try {
    await deleteDoc(doc(db, 'services', id));
    await logAdminAction({
      action: 'delete',
      module: 'services',
      targetId: id,
      summary: `Deleted service ${label}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Gallery (with Bulk Upload + Drag-and-Drop Reorder)
// ============================================================================

export async function fetchAllGallery(): Promise<GalleryItem[]> {
  const path = 'gallery';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus = normalizeDocStatus(data.translationStatus);
        return {
          id: d.id,
          category: (data.category ?? 'crawler') as GalleryItem['category'],
          imageUrl: String(data.imageUrl ?? ''),
          aspectClass: String(data.aspectClass ?? 'aspect-[3/4]'),
          widthPx: Number(data.widthPx ?? 276),
          alt: readTrilingualFromDoc(data, 'alt', docStatus),
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveGalleryItem(
  item: GalleryItem,
  isNew = false
): Promise<void> {
  const docId = clampStr(item.id, 128);
  const path = `gallery/${docId}`;
  const docStatus: TranslationStatus = item.translationStatus ?? 'draft';
  try {
    await setDoc(doc(db, 'gallery', docId), {
      id: docId,
      category: item.category,
      imageUrl: clampStr(item.imageUrl, 1000),
      aspectClass: clampStr(item.aspectClass || 'aspect-[3/4]', 60),
      widthPx: Number(item.widthPx) || 276,
      altAr: clampStr(item.alt.ar, 300),
      altEn: clampStr(item.alt.en, 300),
      altZh: clampStr(item.alt.zh, 300),
      altStatus: item.alt.status,
      order: Number(item.order) || 1,
      translationStatus: docStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: isNew ? 'create' : 'update',
      module: 'gallery',
      targetId: docId,
      summary: `${isNew ? 'Added' : 'Updated'} gallery item ${docId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function reorderGalleryItems(items: GalleryItem[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    items.forEach((item, idx) => {
      batch.update(doc(db, 'gallery', item.id), {
        order: idx + 1,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    await logAdminAction({
      action: 'update',
      module: 'gallery',
      targetId: 'batch-order',
      summary: `Reordered ${items.length} gallery items`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'gallery');
  }
}

export async function deleteGalleryItem(id: string): Promise<void> {
  const path = `gallery/${id}`;
  try {
    await deleteDoc(doc(db, 'gallery', id));
    await logAdminAction({
      action: 'delete',
      module: 'gallery',
      targetId: id,
      summary: `Deleted gallery item ${id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Articles (Rich Text, Cover Image, SEO Fields, Draft/Publish)
// ============================================================================

export async function fetchAllArticles(): Promise<ArticleItem[]> {
  const path = 'articles';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus = normalizeDocStatus(data.translationStatus);
        return {
          slug: String(data.slug ?? d.id),
          category: readTrilingualFromDoc(data, 'category', docStatus),
          readTimeMinutes: Number(data.readTimeMinutes ?? 4),
          imageUrl: data.imageUrl ? String(data.imageUrl) : '',
          title: readTrilingualFromDoc(data, 'title', docStatus),
          excerpt: readTrilingualFromDoc(data, 'excerpt', docStatus),
          body: readTrilingualFromDoc(data, 'body', docStatus),
          seoTitle: readTrilingualFromDoc(data, 'seoTitle', docStatus),
          seoDescription: readTrilingualFromDoc(data, 'seoDescription', docStatus),
          published: Boolean(data.published),
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveArticle(
  article: ArticleItem,
  isNew = false
): Promise<void> {
  const slug = clampStr(article.slug, 128)
    .toLowerCase()
    .replace(/[^a-z0-9\-]/g, '-');
  const path = `articles/${slug}`;
  const docStatus: TranslationStatus = article.translationStatus ?? 'draft';
  try {
    await setDoc(doc(db, 'articles', slug), {
      slug,
      categoryAr: clampStr(article.category.ar, 150),
      categoryEn: clampStr(article.category.en, 150),
      categoryZh: clampStr(article.category.zh, 150),
      categoryStatus: article.category.status,
      readTimeMinutes: Math.max(1, Number(article.readTimeMinutes) || 4),
      imageUrl: clampStr(article.imageUrl ?? '', 1000),
      titleAr: clampStr(article.title.ar, 250),
      titleEn: clampStr(article.title.en, 250),
      titleZh: clampStr(article.title.zh, 250),
      titleStatus: article.title.status,
      excerptAr: clampStr(article.excerpt.ar, 1000),
      excerptEn: clampStr(article.excerpt.en, 1000),
      excerptZh: clampStr(article.excerpt.zh, 1000),
      excerptStatus: article.excerpt.status,
      bodyAr: clampStr(article.body.ar, 20000),
      bodyEn: clampStr(article.body.en, 20000),
      bodyZh: clampStr(article.body.zh, 20000),
      bodyStatus: article.body.status,
      seoTitleAr: clampStr(article.seoTitle?.ar ?? '', 200),
      seoTitleEn: clampStr(article.seoTitle?.en ?? '', 200),
      seoTitleZh: clampStr(article.seoTitle?.zh ?? '', 200),
      seoTitleStatus: article.seoTitle?.status ?? emptyStatus(docStatus),
      seoDescriptionAr: clampStr(article.seoDescription?.ar ?? '', 500),
      seoDescriptionEn: clampStr(article.seoDescription?.en ?? '', 500),
      seoDescriptionZh: clampStr(article.seoDescription?.zh ?? '', 500),
      seoDescriptionStatus:
        article.seoDescription?.status ?? emptyStatus(docStatus),
      published: Boolean(article.published),
      order: Number(article.order) || 1,
      translationStatus: docStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: isNew ? 'create' : article.published ? 'publish' : 'update',
      module: 'articles',
      targetId: slug,
      summary: `${isNew ? 'Created' : 'Saved'} article "${article.title.en || slug}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteArticle(slug: string): Promise<void> {
  const path = `articles/${slug}`;
  try {
    await deleteDoc(doc(db, 'articles', slug));
    await logAdminAction({
      action: 'delete',
      module: 'articles',
      targetId: slug,
      summary: `Deleted article ${slug}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Testimonials & FAQs
// ============================================================================

export async function fetchAllTestimonials(): Promise<TestimonialItem[]> {
  const path = 'testimonials';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus = normalizeDocStatus(data.translationStatus);
        return {
          id: d.id,
          author: String(data.author ?? ''),
          role: readTrilingualFromDoc(data, 'role', docStatus),
          quote: readTrilingualFromDoc(data, 'quote', docStatus),
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTestimonial(
  item: TestimonialItem,
  isNew = false
): Promise<void> {
  const docId = clampStr(item.id, 128);
  const path = `testimonials/${docId}`;
  const docStatus: TranslationStatus = item.translationStatus ?? 'draft';
  try {
    await setDoc(doc(db, 'testimonials', docId), {
      id: docId,
      author: clampStr(item.author, 150),
      roleAr: clampStr(item.role.ar, 150),
      roleEn: clampStr(item.role.en, 150),
      roleZh: clampStr(item.role.zh, 150),
      roleStatus: item.role.status,
      quoteAr: clampStr(item.quote.ar, 2000),
      quoteEn: clampStr(item.quote.en, 2000),
      quoteZh: clampStr(item.quote.zh, 2000),
      quoteStatus: item.quote.status,
      order: Number(item.order) || 1,
      translationStatus: docStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: isNew ? 'create' : 'update',
      module: 'testimonials',
      targetId: docId,
      summary: `${isNew ? 'Created' : 'Updated'} testimonial by ${item.author}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTestimonial(id: string): Promise<void> {
  const path = `testimonials/${id}`;
  try {
    await deleteDoc(doc(db, 'testimonials', id));
    await logAdminAction({
      action: 'delete',
      module: 'testimonials',
      targetId: id,
      summary: `Deleted testimonial ${id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllFaqs(): Promise<FaqItem[]> {
  const path = 'faqs';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((d, idx) => {
        const data = d.data();
        const docStatus = normalizeDocStatus(data.translationStatus);
        return {
          id: d.id,
          question: readTrilingualFromDoc(data, 'question', docStatus),
          answer: readTrilingualFromDoc(data, 'answer', docStatus),
          order: Number(data.order ?? idx + 1),
          translationStatus: docStatus,
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFaq(item: FaqItem, isNew = false): Promise<void> {
  const docId = clampStr(item.id, 128);
  const path = `faqs/${docId}`;
  const docStatus: TranslationStatus = item.translationStatus ?? 'draft';
  try {
    await setDoc(doc(db, 'faqs', docId), {
      id: docId,
      questionAr: clampStr(item.question.ar, 500),
      questionEn: clampStr(item.question.en, 500),
      questionZh: clampStr(item.question.zh, 500),
      questionStatus: item.question.status,
      answerAr: clampStr(item.answer.ar, 3000),
      answerEn: clampStr(item.answer.en, 3000),
      answerZh: clampStr(item.answer.zh, 3000),
      answerStatus: item.answer.status,
      order: Number(item.order) || 1,
      translationStatus: docStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: isNew ? 'create' : 'update',
      module: 'faqs',
      targetId: docId,
      summary: `${isNew ? 'Created' : 'Updated'} FAQ ${docId}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFaq(id: string): Promise<void> {
  const path = `faqs/${id}`;
  try {
    await deleteDoc(doc(db, 'faqs', id));
    await logAdminAction({
      action: 'delete',
      module: 'faqs',
      targetId: id,
      summary: `Deleted FAQ ${id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Bookings Inbox + Safe CSV Export
// ============================================================================

export async function fetchAllBookings(): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawLocale = String(data.locale ?? 'en');
      const locale: SupportedLanguage =
        rawLocale === 'ar' || rawLocale === 'zh' ? rawLocale : 'en';
      return {
        id: d.id,
        fullName: String(data.fullName ?? ''),
        email: String(data.email ?? ''),
        phone: String(data.phone ?? ''),
        company: String(data.company ?? ''),
        craneId: String(data.craneId ?? ''),
        projectLocation: String(data.projectLocation ?? ''),
        startDate: String(data.startDate ?? ''),
        rentalDuration: String(data.rentalDuration ?? ''),
        maxLiftWeight: String(data.maxLiftWeight ?? ''),
        maxLiftHeight: String(data.maxLiftHeight ?? ''),
        additionalDetails: String(data.additionalDetails ?? ''),
        locale,
        status: (data.status ?? 'new') as BookingStatus,
        notes: typeof data.notes === 'string' ? data.notes : '',
        createdAtMs: timestampToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateBookingRecord(
  id: string,
  updates: { status?: BookingStatus; notes?: string }
): Promise<void> {
  const path = `bookings/${id}`;
  try {
    await updateDoc(doc(db, 'bookings', id), {
      ...(updates.status ? { status: updates.status } : {}),
      ...(typeof updates.notes === 'string'
        ? { notes: clampStr(updates.notes, 2000) }
        : {}),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'update',
      module: 'bookings',
      targetId: id,
      summary: `Updated booking ${id}${
        updates.status ? ` status -> ${updates.status}` : ''
      }`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBookingRecord(id: string): Promise<void> {
  const path = `bookings/${id}`;
  try {
    await deleteDoc(doc(db, 'bookings', id));
    await logAdminAction({
      action: 'delete',
      module: 'bookings',
      targetId: id,
      summary: `Deleted booking ${id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Career Applications (/career_applications/{applicationId})
// ============================================================================

export async function fetchAllCareerApplications(): Promise<
  CareerApplicationRecord[]
> {
  const path = 'career_applications';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawLocale = String(data.locale ?? 'ar');
      const locale: SupportedLanguage =
        rawLocale === 'en' || rawLocale === 'zh' ? rawLocale : 'ar';
      const rawStatus = String(data.status ?? 'new');
      const status: CareerApplicationStatus =
        rawStatus === 'reviewing' ||
        rawStatus === 'interview' ||
        rawStatus === 'hired' ||
        rawStatus === 'rejected'
          ? rawStatus
          : 'new';
      return {
        id: d.id,
        fullName: String(data.fullName ?? ''),
        email: String(data.email ?? ''),
        phone: String(data.phone ?? ''),
        roleId: String(data.roleId ?? 'general'),
        roleTitle: String(data.roleTitle ?? ''),
        experienceYears: String(data.experienceYears ?? ''),
        city: String(data.city ?? ''),
        portfolioUrl: String(data.portfolioUrl ?? ''),
        coverNote: String(data.coverNote ?? ''),
        cvFileName: String(data.cvFileName ?? ''),
        cvFileSize: Number(data.cvFileSize ?? 0),
        cvMimeType: String(data.cvMimeType ?? ''),
        driveFolderId:
          typeof data.driveFolderId === 'string' && data.driveFolderId
            ? data.driveFolderId
            : undefined,
        driveFolderUrl:
          typeof data.driveFolderUrl === 'string' && data.driveFolderUrl
            ? data.driveFolderUrl
            : undefined,
        driveFileId:
          typeof data.driveFileId === 'string' && data.driveFileId
            ? data.driveFileId
            : undefined,
        driveFileUrl:
          typeof data.driveFileUrl === 'string' && data.driveFileUrl
            ? data.driveFileUrl
            : undefined,
        locale,
        status,
        notes: typeof data.notes === 'string' ? data.notes : '',
        createdAtMs: timestampToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCareerApplicationRecord(
  id: string,
  updates: {
    status?: CareerApplicationStatus;
    notes?: string;
    driveFolderId?: string;
    driveFolderUrl?: string;
    driveFileId?: string;
    driveFileUrl?: string;
  }
): Promise<void> {
  const path = `career_applications/${id}`;
  try {
    await updateDoc(doc(db, 'career_applications', id), {
      ...(updates.status ? { status: updates.status } : {}),
      ...(typeof updates.notes === 'string'
        ? { notes: clampStr(updates.notes, 2000) }
        : {}),
      ...(typeof updates.driveFolderId === 'string'
        ? { driveFolderId: clampStr(updates.driveFolderId, 150) }
        : {}),
      ...(typeof updates.driveFolderUrl === 'string'
        ? { driveFolderUrl: clampStr(updates.driveFolderUrl, 600) }
        : {}),
      ...(typeof updates.driveFileId === 'string'
        ? { driveFileId: clampStr(updates.driveFileId, 150) }
        : {}),
      ...(typeof updates.driveFileUrl === 'string'
        ? { driveFileUrl: clampStr(updates.driveFileUrl, 600) }
        : {}),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'update',
      module: 'career_applications',
      targetId: id,
      summary: `Updated career application ${id}${
        updates.status ? ` status -> ${updates.status}` : ''
      }${updates.driveFileUrl ? ' (linked Drive CV)' : ''}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCareerApplicationRecord(id: string): Promise<void> {
  const path = `career_applications/${id}`;
  try {
    await deleteDoc(doc(db, 'career_applications', id));
    await logAdminAction({
      action: 'delete',
      module: 'career_applications',
      targetId: id,
      summary: `Deleted career application ${id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function csvSafeCell(value: unknown): string {
  let str = String(value ?? '').replace(/\r\n/g, '\n');
  // Guard against spreadsheet CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportBookingsCsv(rows: BookingRecord[]): void {
  const headers = [
    'ID',
    'CreatedAt',
    'Status',
    'Locale',
    'FullName',
    'Email',
    'Phone',
    'Company',
    'CraneId',
    'ProjectLocation',
    'StartDate',
    'RentalDuration',
    'MaxLiftWeightTons',
    'MaxLiftHeightMeters',
    'AdditionalDetails',
    'AdminNotes',
  ];
  const csvLines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.id,
        r.createdAtMs ? new Date(r.createdAtMs).toISOString() : '',
        r.status,
        r.locale,
        r.fullName,
        r.email,
        r.phone,
        r.company,
        r.craneId,
        r.projectLocation,
        r.startDate,
        r.rentalDuration,
        r.maxLiftWeight,
        r.maxLiftHeight,
        r.additionalDetails,
        r.notes ?? '',
      ]
        .map(csvSafeCell)
        .join(',')
    ),
  ];

  // Include UTF-8 BOM so Excel opens Arabic & Chinese characters cleanly
  const blob = new Blob([`\uFEFF${csvLines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `egypt-cranes-bookings-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// Media Library (WebP Conversion, Canvas Crop, Storage Upload, Replace, Delete, Usage Tracker)
// ============================================================================

export interface CropRectNormalized {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export async function processImageToWebp(
  file: File,
  options: {
    crop?: CropRectNormalized;
    maxWidth?: number;
    quality?: number;
  } = {}
): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file'));
      el.src = bitmapUrl;
    });

    const crop = options.crop ?? { x: 0, y: 0, width: 1, height: 1 };
    const sx = Math.max(0, Math.round(crop.x * img.naturalWidth));
    const sy = Math.max(0, Math.round(crop.y * img.naturalHeight));
    const sw = Math.max(
      1,
      Math.min(img.naturalWidth - sx, Math.round(crop.width * img.naturalWidth))
    );
    const sh = Math.max(
      1,
      Math.min(img.naturalHeight - sy, Math.round(crop.height * img.naturalHeight))
    );

    const maxWidth = options.maxWidth ?? 1920;
    const scale = sw > maxWidth ? maxWidth / sw : 1;
    const targetWidth = Math.max(1, Math.round(sw * scale));
    const targetHeight = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);

    const quality = options.quality ?? 0.84;
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('WebP conversion failed'));
        },
        'image/webp',
        quality
      );
    });

    return { blob, width: targetWidth, height: targetHeight };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function fetchAllMediaAssets(): Promise<MediaAssetItem[]> {
  const path = 'media_assets';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        fileName: String(data.fileName ?? ''),
        storagePath: String(data.storagePath ?? ''),
        url: String(data.url ?? ''),
        mimeType: String(data.mimeType ?? 'image/webp'),
        sizeBytes: Number(data.sizeBytes ?? 0),
        width: Number(data.width ?? 0),
        height: Number(data.height ?? 0),
        uploadedByEmail: String(data.uploadedByEmail ?? ''),
        createdAtMs: timestampToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function uploadMediaWebp(input: {
  file: File;
  crop?: CropRectNormalized;
  maxWidth?: number;
  quality?: number;
}): Promise<MediaAssetItem> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required');

  const { blob, width, height } = await processImageToWebp(input.file, {
    crop: input.crop,
    maxWidth: input.maxWidth,
    quality: input.quality,
  });

  const baseName = input.file.name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .slice(0, 60);
  const stamp = Date.now();
  const assetId = `asset-${stamp}-${Math.random().toString(36).slice(2, 7)}`;
  const fileName = `${baseName || 'crane-media'}-${stamp}.webp`;
  const storagePath = `public/${fileName}`;

  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, blob, {
    contentType: 'image/webp',
    cacheControl: 'public,max-age=31536000',
  });
  const url = await getDownloadURL(storageRef);

  const path = `media_assets/${assetId}`;
  try {
    await setDoc(doc(db, 'media_assets', assetId), {
      id: assetId,
      fileName,
      storagePath,
      url,
      mimeType: 'image/webp',
      sizeBytes: blob.size,
      width,
      height,
      uploadedByEmail: clampStr(user.email || 'admin', 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'create',
      module: 'media_assets',
      targetId: assetId,
      summary: `Uploaded WebP media ${fileName} (${width}x${height})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return {
    id: assetId,
    fileName,
    storagePath,
    url,
    mimeType: 'image/webp',
    sizeBytes: blob.size,
    width,
    height,
    uploadedByEmail: user.email || 'admin',
    createdAtMs: Date.now(),
  };
}

export async function replaceMediaWebp(input: {
  existing: MediaAssetItem;
  file: File;
  crop?: CropRectNormalized;
}): Promise<MediaAssetItem> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required');

  const { blob, width, height } = await processImageToWebp(input.file, {
    crop: input.crop,
  });

  const storageRef = ref(storage, input.existing.storagePath);
  await uploadBytes(storageRef, blob, {
    contentType: 'image/webp',
    cacheControl: 'public,max-age=31536000',
  });
  const freshUrl = await getDownloadURL(storageRef);

  const path = `media_assets/${input.existing.id}`;
  try {
    await updateDoc(doc(db, 'media_assets', input.existing.id), {
      url: freshUrl,
      sizeBytes: blob.size,
      width,
      height,
      uploadedByEmail: clampStr(user.email || 'admin', 200),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'update',
      module: 'media_assets',
      targetId: input.existing.id,
      summary: `Replaced file for ${input.existing.fileName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    ...input.existing,
    url: freshUrl,
    sizeBytes: blob.size,
    width,
    height,
  };
}

export async function deleteMediaAsset(asset: MediaAssetItem): Promise<void> {
  if (asset.storagePath) {
    try {
      await deleteObject(ref(storage, asset.storagePath));
    } catch {
      // Proceed to remove Firestore record if Storage object was already cleaned
    }
  }
  const path = `media_assets/${asset.id}`;
  try {
    await deleteDoc(doc(db, 'media_assets', asset.id));
    await logAdminAction({
      action: 'delete',
      module: 'media_assets',
      targetId: asset.id,
      summary: `Deleted media asset ${asset.fileName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function computeMediaUsageMap(input: {
  settings: PublicSiteSettings | null;
  fleet: FleetItem[];
  projects: ProjectItem[];
  gallery: GalleryItem[];
  articles: ArticleItem[];
}): Record<string, string[]> {
  const usage: Record<string, string[]> = {};
  const addUse = (rawUrl: string | undefined, label: string) => {
    const clean = (rawUrl ?? '').trim();
    if (!clean) return;
    const base = clean.split('?')[0];
    for (const key of [clean, base]) {
      if (!usage[key]) usage[key] = [];
      if (!usage[key].includes(label)) {
        usage[key].push(label);
      }
    }
  };

  if (input.settings) {
    addUse(input.settings.heroBackground, 'Page Background: Default Hero');
    Object.entries(input.settings.pageBackgrounds ?? {}).forEach(([k, u]) =>
      addUse(u, `Page Background: ${k}`)
    );
    input.settings.heroSlides.forEach((s, i) =>
      addUse(s.imageUrl, `Hero Slide #${i + 1}`)
    );
  }
  input.fleet.forEach((f) =>
    addUse(f.imageUrl, `Fleet: ${f.brand} ${f.model}`)
  );
  input.projects.forEach((p) => {
    addUse(p.imageUrl, `Project Cover: ${p.name.en || p.id}`);
    (p.galleryUrls ?? []).forEach((g) =>
      addUse(g, `Project Gallery: ${p.name.en || p.id}`)
    );
  });
  input.gallery.forEach((g, idx) =>
    addUse(g.imageUrl, `Gallery #${idx + 1} (${g.category})`)
  );
  input.articles.forEach((a) =>
    addUse(a.imageUrl, `Article Cover: ${a.title.en || a.slug}`)
  );

  return usage;
}

// ============================================================================
// Admin Allowlist Management (/admins/{uid})
// ============================================================================

export async function fetchAdminUsers(): Promise<AdminUserRecord[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => {
      const data = d.data();
      const role: AdminUserRecord['role'] =
        data.role === 'editor' || data.role === 'super_admin'
          ? data.role
          : 'admin';
      return {
        uid: d.id,
        email: String(data.email ?? ''),
        role,
        displayName:
          typeof data.displayName === 'string' ? data.displayName : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAdminUser(record: AdminUserRecord): Promise<void> {
  const uid = clampStr(record.uid, 128);
  const path = `admins/${uid}`;
  try {
    const refDoc = doc(db, 'admins', uid);
    const existingSnap = await getDoc(refDoc);
    const basePayload = {
      uid,
      email: clampStr(record.email, 200),
      role: record.role,
      ...(record.displayName
        ? { displayName: clampStr(record.displayName, 120) }
        : {}),
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(refDoc, {
        email: basePayload.email,
        role: basePayload.role,
        ...(record.displayName
          ? { displayName: clampStr(record.displayName, 120) }
          : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    await logAdminAction({
      action: existingSnap.exists() ? 'update' : 'create',
      module: 'admins',
      targetId: uid,
      summary: `Allowlisted ${record.email} (${record.role})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAdminUser(uid: string, email: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
    await logAdminAction({
      action: 'delete',
      module: 'admins',
      targetId: uid,
      summary: `Removed admin ${email || uid}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
