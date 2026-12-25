import { sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from './index.ts';
import {
  articles,
  bookings,
  faqs,
  fleetCategories,
  fleetItems,
  galleryItems,
  projects,
  projectSectors,
  sanitySyncEvents,
  services,
  siteSettings,
  testimonials,
  users,
} from './schema.ts';
import { MEDIA_GALLERY_ITEMS } from '../data/media.seed.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface TrilingualSeed {
  ar?: string;
  en?: string;
  zh?: string;
}

interface FleetCategorySeed {
  id: string;
  totalCount?: number;
  capacityRange?: string;
  title?: TrilingualSeed;
}

interface FleetItemSeed {
  id: string;
  category: string;
  brand: string;
  model: string;
  capacity: string;
  imageUrl?: string;
  availability?: string;
  order?: number;
}

interface ProjectSectorSeed {
  id: string;
  title?: TrilingualSeed;
}

interface ProjectSeed {
  id: string;
  sector: string;
  name?: TrilingualSeed;
  summary?: TrilingualSeed;
  location?: TrilingualSeed;
  coordinates?: { lat?: number; lng?: number };
  imageUrl?: string;
  galleryUrls?: string[];
  detailsPending?: boolean;
  order?: number;
}

interface ServiceSeed {
  id: string;
  title?: TrilingualSeed;
  description?: TrilingualSeed;
}

interface ArticleSeed {
  slug: string;
  category?: TrilingualSeed;
  readTimeMinutes?: number;
  imageUrl?: string;
  title?: TrilingualSeed;
  excerpt?: TrilingualSeed;
  body?: TrilingualSeed;
  seoTitle?: TrilingualSeed;
  seoDescription?: TrilingualSeed;
  published?: boolean;
}

interface TestimonialSeed {
  id: string;
  author: string;
  role?: TrilingualSeed;
  quote?: TrilingualSeed;
}

interface FaqSeed {
  id: string;
  question?: TrilingualSeed;
  answer?: TrilingualSeed;
}

interface ContentSeedFile {
  services?: ServiceSeed[];
  articles?: ArticleSeed[];
  testimonials?: TestimonialSeed[];
  faqs?: FaqSeed[];
}

export interface MigrationSummary {
  settings: number;
  fleetCategories: number;
  fleetItems: number;
  projectSectors: number;
  projects: number;
  services: number;
  galleryItems: number;
  articles: number;
  testimonials: number;
  faqs: number;
}

export interface DatabaseTableCounts {
  users: number;
  siteSettings: number;
  fleetCategories: number;
  fleetItems: number;
  projectSectors: number;
  projects: number;
  services: number;
  galleryItems: number;
  articles: number;
  testimonials: number;
  faqs: number;
  bookings: number;
  sanitySyncEvents: number;
}

function readJsonSeed<T>(relativePath: string): T {
  const fullPath = path.resolve(__dirname, relativePath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
}

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function getCloudSqlCounts(): Promise<DatabaseTableCounts> {
  try {
    const [
      usersRow,
      settingsRow,
      catsRow,
      fleetRow,
      sectorsRow,
      projectsRow,
      servicesRow,
      galleryRow,
      articlesRow,
      testimonialsRow,
      faqsRow,
      bookingsRow,
      syncRow,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(siteSettings),
      db.select({ count: sql<number>`count(*)::int` }).from(fleetCategories),
      db.select({ count: sql<number>`count(*)::int` }).from(fleetItems),
      db.select({ count: sql<number>`count(*)::int` }).from(projectSectors),
      db.select({ count: sql<number>`count(*)::int` }).from(projects),
      db.select({ count: sql<number>`count(*)::int` }).from(services),
      db.select({ count: sql<number>`count(*)::int` }).from(galleryItems),
      db.select({ count: sql<number>`count(*)::int` }).from(articles),
      db.select({ count: sql<number>`count(*)::int` }).from(testimonials),
      db.select({ count: sql<number>`count(*)::int` }).from(faqs),
      db.select({ count: sql<number>`count(*)::int` }).from(bookings),
      db.select({ count: sql<number>`count(*)::int` }).from(sanitySyncEvents),
    ]);

    return {
      users: usersRow[0]?.count ?? 0,
      siteSettings: settingsRow[0]?.count ?? 0,
      fleetCategories: catsRow[0]?.count ?? 0,
      fleetItems: fleetRow[0]?.count ?? 0,
      projectSectors: sectorsRow[0]?.count ?? 0,
      projects: projectsRow[0]?.count ?? 0,
      services: servicesRow[0]?.count ?? 0,
      galleryItems: galleryRow[0]?.count ?? 0,
      articles: articlesRow[0]?.count ?? 0,
      testimonials: testimonialsRow[0]?.count ?? 0,
      faqs: faqsRow[0]?.count ?? 0,
      bookings: bookingsRow[0]?.count ?? 0,
      sanitySyncEvents: syncRow[0]?.count ?? 0,
    };
  } catch (error) {
    console.error('Failed to read Cloud SQL table counts:', error);
    throw new Error('Database query failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function migrateSeedDataToPostgres(): Promise<MigrationSummary> {
  try {
    const companyData = readJsonSeed<Record<string, unknown>>('../data/company.json');
    const fleetSeed = readJsonSeed<{
      categories: FleetCategorySeed[];
      items: FleetItemSeed[];
    }>('../data/fleet.seed.json');
    const projectsSeed = readJsonSeed<{
      sectors: ProjectSectorSeed[];
      projects: ProjectSeed[];
    }>('../data/projects.seed.json');
    const contentSeed = readJsonSeed<ContentSeedFile>('../data/content.seed.json');

    await db
      .insert(siteSettings)
      .values({
        key: 'company',
        payload: companyData,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: {
          payload: companyData,
          updatedAt: new Date(),
        },
      });

    for (let i = 0; i < fleetSeed.categories.length; i += 1) {
      const cat = fleetSeed.categories[i];
      await db
        .insert(fleetCategories)
        .values({
          id: cat.id,
          totalCount: Number(cat.totalCount) || 0,
          capacityRange: cat.capacityRange ?? '',
          titleAr: cat.title?.ar ?? '',
          titleEn: cat.title?.en ?? '',
          titleZh: cat.title?.zh ?? '',
          displayOrder: i + 1,
          translationStatus: 'reviewed',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: fleetCategories.id,
          set: {
            totalCount: Number(cat.totalCount) || 0,
            capacityRange: cat.capacityRange ?? '',
            titleAr: cat.title?.ar ?? '',
            titleEn: cat.title?.en ?? '',
            titleZh: cat.title?.zh ?? '',
            displayOrder: i + 1,
            updatedAt: new Date(),
          },
        });
    }

    for (let i = 0; i < fleetSeed.items.length; i += 1) {
      const item = fleetSeed.items[i];
      await db
        .insert(fleetItems)
        .values({
          id: item.id,
          categoryId: item.category,
          brand: item.brand,
          model: item.model,
          capacity: item.capacity,
          imageUrl: item.imageUrl ?? '',
          availability: item.availability ?? 'available',
          displayOrder: Number(item.order) || i + 1,
          translationStatus: 'reviewed',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: fleetItems.id,
          set: {
            categoryId: item.category,
            brand: item.brand,
            model: item.model,
            capacity: item.capacity,
            imageUrl: item.imageUrl ?? '',
            availability: item.availability ?? 'available',
            displayOrder: Number(item.order) || i + 1,
            updatedAt: new Date(),
          },
        });
    }

    for (let i = 0; i < projectsSeed.sectors.length; i += 1) {
      const sector = projectsSeed.sectors[i];
      await db
        .insert(projectSectors)
        .values({
          id: sector.id,
          titleAr: sector.title?.ar ?? '',
          titleEn: sector.title?.en ?? '',
          titleZh: sector.title?.zh ?? '',
          displayOrder: i + 1,
          translationStatus: 'reviewed',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: projectSectors.id,
          set: {
            titleAr: sector.title?.ar ?? '',
            titleEn: sector.title?.en ?? '',
            titleZh: sector.title?.zh ?? '',
            displayOrder: i + 1,
            updatedAt: new Date(),
          },
        });
    }

    for (let i = 0; i < projectsSeed.projects.length; i += 1) {
      const proj = projectsSeed.projects[i];
      await db
        .insert(projects)
        .values({
          id: proj.id,
          sectorId: proj.sector,
          nameAr: proj.name?.ar ?? '',
          nameEn: proj.name?.en ?? '',
          nameZh: proj.name?.zh ?? '',
          summaryAr: proj.summary?.ar ?? '',
          summaryEn: proj.summary?.en ?? '',
          summaryZh: proj.summary?.zh ?? '',
          locationAr: proj.location?.ar ?? '',
          locationEn: proj.location?.en ?? '',
          locationZh: proj.location?.zh ?? '',
          lat: Number(proj.coordinates?.lat) || 30.0444,
          lng: Number(proj.coordinates?.lng) || 31.2357,
          imageUrl: proj.imageUrl ?? '',
          galleryUrls: Array.isArray(proj.galleryUrls) ? proj.galleryUrls : [],
          detailsPending: Boolean(proj.detailsPending),
          displayOrder: Number(proj.order) || i + 1,
          translationStatus: 'reviewed',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: projects.id,
          set: {
            sectorId: proj.sector,
            nameAr: proj.name?.ar ?? '',
            nameEn: proj.name?.en ?? '',
            nameZh: proj.name?.zh ?? '',
            summaryAr: proj.summary?.ar ?? '',
            summaryEn: proj.summary?.en ?? '',
            summaryZh: proj.summary?.zh ?? '',
            locationAr: proj.location?.ar ?? '',
            locationEn: proj.location?.en ?? '',
            locationZh: proj.location?.zh ?? '',
            lat: Number(proj.coordinates?.lat) || 30.0444,
            lng: Number(proj.coordinates?.lng) || 31.2357,
            imageUrl: proj.imageUrl ?? '',
            galleryUrls: Array.isArray(proj.galleryUrls) ? proj.galleryUrls : [],
            detailsPending: Boolean(proj.detailsPending),
            displayOrder: Number(proj.order) || i + 1,
            updatedAt: new Date(),
          },
        });
    }

    const serviceSeeds = contentSeed.services ?? [];
    for (let i = 0; i < serviceSeeds.length; i += 1) {
      const svc = serviceSeeds[i];
      await db
        .insert(services)
        .values({
          id: svc.id,
          titleAr: svc.title?.ar ?? '',
          titleEn: svc.title?.en ?? '',
          titleZh: svc.title?.zh ?? '',
          descriptionAr: svc.description?.ar ?? '',
          descriptionEn: svc.description?.en ?? '',
          descriptionZh: svc.description?.zh ?? '',
          displayOrder: i + 1,
          translationStatus: 'reviewed',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: services.id,
          set: {
            titleAr: svc.title?.ar ?? '',
            titleEn: svc.title?.en ?? '',
            titleZh: svc.title?.zh ?? '',
            descriptionAr: svc.description?.ar ?? '',
            descriptionEn: svc.description?.en ?? '',
            descriptionZh: svc.description?.zh ?? '',
            displayOrder: i + 1,
            updatedAt: new Date(),
          },
        });
    }

    for (let i = 0; i < MEDIA_GALLERY_ITEMS.length; i += 1) {
      const item = MEDIA_GALLERY_ITEMS[i];
      await db
        .insert(galleryItems)
        .values({
          id: item.id,
          category: item.category,
          imageUrl: item.imageUrl,
          aspectClass: item.aspectClass,
          widthPx: Number(item.widthPx) || 288,
          altAr: item.alt.ar ?? '',
          altEn: item.alt.en ?? '',
          altZh: item.alt.zh ?? '',
          displayOrder: i + 1,
          translationStatus: 'reviewed',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: galleryItems.id,
          set: {
            category: item.category,
            imageUrl: item.imageUrl,
            aspectClass: item.aspectClass,
            widthPx: Number(item.widthPx) || 288,
            altAr: item.alt.ar ?? '',
            altEn: item.alt.en ?? '',
            altZh: item.alt.zh ?? '',
            displayOrder: i + 1,
            updatedAt: new Date(),
          },
        });
    }

    const articleSeeds = contentSeed.articles ?? [];
    for (let i = 0; i < articleSeeds.length; i += 1) {
      const art = articleSeeds[i];
      const hasBody = Boolean(art.body?.en?.trim());
      await db
        .insert(articles)
        .values({
          slug: art.slug,
          categoryAr: art.category?.ar ?? '',
          categoryEn: art.category?.en ?? '',
          categoryZh: art.category?.zh ?? '',
          readTimeMinutes: Number(art.readTimeMinutes) || 5,
          imageUrl: art.imageUrl ?? '',
          titleAr: art.title?.ar ?? '',
          titleEn: art.title?.en ?? '',
          titleZh: art.title?.zh ?? '',
          excerptAr: art.excerpt?.ar ?? '',
          excerptEn: art.excerpt?.en ?? '',
          excerptZh: art.excerpt?.zh ?? '',
          bodyAr: art.body?.ar ?? '',
          bodyEn: art.body?.en ?? '',
          bodyZh: art.body?.zh ?? '',
          seoTitleAr: art.seoTitle?.ar ?? '',
          seoTitleEn: art.seoTitle?.en ?? '',
          seoTitleZh: art.seoTitle?.zh ?? '',
          seoDescriptionAr: art.seoDescription?.ar ?? '',
          seoDescriptionEn: art.seoDescription?.en ?? '',
          seoDescriptionZh: art.seoDescription?.zh ?? '',
          published: Boolean(art.published ?? hasBody),
          displayOrder: i + 1,
          translationStatus: hasBody ? 'reviewed' : 'draft',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: articles.slug,
          set: {
            categoryAr: art.category?.ar ?? '',
            categoryEn: art.category?.en ?? '',
            categoryZh: art.category?.zh ?? '',
            readTimeMinutes: Number(art.readTimeMinutes) || 5,
            imageUrl: art.imageUrl ?? '',
            titleAr: art.title?.ar ?? '',
            titleEn: art.title?.en ?? '',
            titleZh: art.title?.zh ?? '',
            excerptAr: art.excerpt?.ar ?? '',
            excerptEn: art.excerpt?.en ?? '',
            excerptZh: art.excerpt?.zh ?? '',
            bodyAr: art.body?.ar ?? '',
            bodyEn: art.body?.en ?? '',
            bodyZh: art.body?.zh ?? '',
            seoTitleAr: art.seoTitle?.ar ?? '',
            seoTitleEn: art.seoTitle?.en ?? '',
            seoTitleZh: art.seoTitle?.zh ?? '',
            seoDescriptionAr: art.seoDescription?.ar ?? '',
            seoDescriptionEn: art.seoDescription?.en ?? '',
            seoDescriptionZh: art.seoDescription?.zh ?? '',
            displayOrder: i + 1,
            updatedAt: new Date(),
          },
        });
    }

    const testimonialSeeds = contentSeed.testimonials ?? [];
    for (let i = 0; i < testimonialSeeds.length; i += 1) {
      const tm = testimonialSeeds[i];
      await db
        .insert(testimonials)
        .values({
          id: tm.id,
          author: tm.author,
          roleAr: tm.role?.ar ?? '',
          roleEn: tm.role?.en ?? '',
          roleZh: tm.role?.zh ?? '',
          quoteAr: tm.quote?.ar ?? '',
          quoteEn: tm.quote?.en ?? '',
          quoteZh: tm.quote?.zh ?? '',
          displayOrder: i + 1,
          translationStatus: 'reviewed',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: testimonials.id,
          set: {
            author: tm.author,
            roleAr: tm.role?.ar ?? '',
            roleEn: tm.role?.en ?? '',
            roleZh: tm.role?.zh ?? '',
            quoteAr: tm.quote?.ar ?? '',
            quoteEn: tm.quote?.en ?? '',
            quoteZh: tm.quote?.zh ?? '',
            displayOrder: i + 1,
            updatedAt: new Date(),
          },
        });
    }

    const faqSeeds = contentSeed.faqs ?? [];
    for (let i = 0; i < faqSeeds.length; i += 1) {
      const fq = faqSeeds[i];
      await db
        .insert(faqs)
        .values({
          id: fq.id,
          questionAr: fq.question?.ar ?? '',
          questionEn: fq.question?.en ?? '',
          questionZh: fq.question?.zh ?? '',
          answerAr: fq.answer?.ar ?? '',
          answerEn: fq.answer?.en ?? '',
          answerZh: fq.answer?.zh ?? '',
          displayOrder: i + 1,
          translationStatus: 'reviewed',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: faqs.id,
          set: {
            questionAr: fq.question?.ar ?? '',
            questionEn: fq.question?.en ?? '',
            questionZh: fq.question?.zh ?? '',
            answerAr: fq.answer?.ar ?? '',
            answerEn: fq.answer?.en ?? '',
            answerZh: fq.answer?.zh ?? '',
            displayOrder: i + 1,
            updatedAt: new Date(),
          },
        });
    }

    return {
      settings: 1,
      fleetCategories: fleetSeed.categories.length,
      fleetItems: fleetSeed.items.length,
      projectSectors: projectsSeed.sectors.length,
      projects: projectsSeed.projects.length,
      services: serviceSeeds.length,
      galleryItems: MEDIA_GALLERY_ITEMS.length,
      articles: articleSeeds.length,
      testimonials: testimonialSeeds.length,
      faqs: faqSeeds.length,
    };
  } catch (error) {
    console.error('Cloud SQL seed migration failed:', error);
    throw new Error('Database migration failed. Please try again later.', {
      cause: error,
    });
  }
}
