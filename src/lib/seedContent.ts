import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import companyData from '../data/company.json';
import contentSeed from '../data/content.seed.json';
import fleetSeed from '../data/fleet.seed.json';
import { MEDIA_GALLERY_ITEMS, MEDIA_HERO_BG } from '../data/media.seed';
import projectsSeed from '../data/projects.seed.json';

export interface SeedSummary {
  created: number;
  skipped: number;
}

async function writeIfMissingOrOverwrite(
  db: Firestore,
  collectionPath: string,
  docId: string,
  data: Record<string, unknown>,
  overwrite: boolean,
  summary: SeedSummary
): Promise<void> {
  const ref = doc(db, collectionPath, docId);
  if (!overwrite) {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      summary.skipped += 1;
      return;
    }
  }
  await setDoc(ref, data);
  summary.created += 1;
}

/**
 * Idempotently seeds all initial Egypt Cranes collections into Firestore
 * conforming strictly to firebase-blueprint.json & firestore.rules.
 */
export async function seedFirestoreDatabase(
  db: Firestore,
  options: { overwrite?: boolean } = {}
): Promise<SeedSummary> {
  const overwrite = Boolean(options.overwrite);
  const summary: SeedSummary = { created: 0, skipped: 0 };

  await writeIfMissingOrOverwrite(
    db,
    'settings',
    'public',
    {
      key: 'public',
      isPublic: true,
      foundedYear: companyData.foundedYear,
      stats: companyData.stats,
      contact: companyData.contact,
      social: companyData.social,
      brands: companyData.brands,
      certifications: companyData.certifications,
      heroSlides: contentSeed.heroSlides.map((slide) => ({
        id: slide.id,
        imageUrl: slide.imageUrl,
        altKey: slide.altKey,
        altAr: slide.alt.ar,
        altEn: slide.alt.en,
        altZh: slide.alt.zh,
        altStatus: slide.alt.status,
      })),
      backgrounds: {
        hero: MEDIA_HERO_BG,
      },
      updatedAt: serverTimestamp(),
    },
    overwrite,
    summary
  );

  for (let i = 0; i < fleetSeed.categories.length; i += 1) {
    const cat = fleetSeed.categories[i];
    await writeIfMissingOrOverwrite(
      db,
      'fleet_categories',
      cat.id,
      {
        id: cat.id,
        totalCount: cat.totalCount,
        capacityRange: cat.capacityRange,
        titleAr: cat.title.ar,
        titleEn: cat.title.en,
        titleZh: cat.title.zh,
        titleStatus: cat.title.status,
        order: i + 1,
        translationStatus: 'reviewed',
        updatedAt: serverTimestamp(),
      },
      overwrite,
      summary
    );
  }

  for (const item of fleetSeed.items) {
    await writeIfMissingOrOverwrite(
      db,
      'fleet',
      item.id,
      {
        id: item.id,
        category: item.category,
        brand: item.brand,
        model: item.model,
        capacity: item.capacity,
        imageUrl: item.imageUrl,
        order: item.order,
        status: item.status,
        translationStatus: 'reviewed',
        updatedAt: serverTimestamp(),
      },
      overwrite,
      summary
    );
  }

  for (let i = 0; i < projectsSeed.sectors.length; i += 1) {
    const sec = projectsSeed.sectors[i];
    await writeIfMissingOrOverwrite(
      db,
      'sectors',
      sec.id,
      {
        id: sec.id,
        titleAr: sec.title.ar,
        titleEn: sec.title.en,
        titleZh: sec.title.zh,
        titleStatus: sec.title.status,
        order: i + 1,
        translationStatus: 'reviewed',
        updatedAt: serverTimestamp(),
      },
      overwrite,
      summary
    );
  }

  for (let i = 0; i < projectsSeed.projects.length; i += 1) {
    const p = projectsSeed.projects[i];
    await writeIfMissingOrOverwrite(
      db,
      'projects',
      p.id,
      {
        id: p.id,
        sector: p.sector,
        nameAr: p.name.ar,
        nameEn: p.name.en,
        nameZh: p.name.zh,
        nameStatus: p.name.status,
        summaryAr: p.summary.ar,
        summaryEn: p.summary.en,
        summaryZh: p.summary.zh,
        summaryStatus: p.summary.status,
        lat: p.coordinates.lat,
        lng: p.coordinates.lng,
        imageUrl: p.imageUrl,
        detailsPending: Boolean(p.detailsPending),
        order: i + 1,
        translationStatus: 'reviewed',
        updatedAt: serverTimestamp(),
      },
      overwrite,
      summary
    );
  }

  for (let i = 0; i < contentSeed.services.length; i += 1) {
    const svc = contentSeed.services[i];
    await writeIfMissingOrOverwrite(
      db,
      'services',
      svc.id,
      {
        id: svc.id,
        titleAr: svc.title.ar,
        titleEn: svc.title.en,
        titleZh: svc.title.zh,
        titleStatus: svc.title.status,
        descriptionAr: svc.description.ar,
        descriptionEn: svc.description.en,
        descriptionZh: svc.description.zh,
        descriptionStatus: svc.description.status,
        order: i + 1,
        translationStatus: 'reviewed',
        updatedAt: serverTimestamp(),
      },
      overwrite,
      summary
    );
  }

  for (let i = 0; i < MEDIA_GALLERY_ITEMS.length; i += 1) {
    const g = MEDIA_GALLERY_ITEMS[i];
    await writeIfMissingOrOverwrite(
      db,
      'gallery',
      g.id,
      {
        id: g.id,
        category: g.category,
        imageUrl: g.imageUrl,
        aspectClass: g.aspectClass,
        widthPx: g.widthPx,
        altAr: g.alt.ar,
        altEn: g.alt.en,
        altZh: g.alt.zh,
        altStatus: g.alt.status,
        order: i + 1,
        translationStatus: 'reviewed',
        updatedAt: serverTimestamp(),
      },
      overwrite,
      summary
    );
  }

  for (let i = 0; i < contentSeed.articles.length; i += 1) {
    const art = contentSeed.articles[i];
    const thumb = MEDIA_GALLERY_ITEMS[i % MEDIA_GALLERY_ITEMS.length];
    await writeIfMissingOrOverwrite(
      db,
      'articles',
      art.slug,
      {
        slug: art.slug,
        categoryAr: art.category.ar,
        categoryEn: art.category.en,
        categoryZh: art.category.zh,
        categoryStatus: art.category.status,
        readTimeMinutes: art.readTimeMinutes,
        imageUrl: thumb.imageUrl,
        titleAr: art.title.ar,
        titleEn: art.title.en,
        titleZh: art.title.zh,
        titleStatus: art.title.status,
        excerptAr: art.excerpt.ar,
        excerptEn: art.excerpt.en,
        excerptZh: art.excerpt.zh,
        excerptStatus: art.excerpt.status,
        bodyAr: art.body.ar,
        bodyEn: art.body.en,
        bodyZh: art.body.zh,
        bodyStatus: art.body.status,
        order: i + 1,
        translationStatus: 'reviewed',
        published: true,
        updatedAt: serverTimestamp(),
      },
      overwrite,
      summary
    );
  }

  for (let i = 0; i < contentSeed.testimonials.length; i += 1) {
    const t = contentSeed.testimonials[i];
    await writeIfMissingOrOverwrite(
      db,
      'testimonials',
      t.id,
      {
        id: t.id,
        author: t.author,
        roleAr: t.role.ar,
        roleEn: t.role.en,
        roleZh: t.role.zh,
        roleStatus: t.role.status,
        quoteAr: t.quote.ar,
        quoteEn: t.quote.en,
        quoteZh: t.quote.zh,
        quoteStatus: t.quote.status,
        order: i + 1,
        translationStatus: 'reviewed',
        updatedAt: serverTimestamp(),
      },
      overwrite,
      summary
    );
  }

  for (let i = 0; i < contentSeed.faqs.length; i += 1) {
    const f = contentSeed.faqs[i];
    await writeIfMissingOrOverwrite(
      db,
      'faqs',
      f.id,
      {
        id: f.id,
        questionAr: f.question.ar,
        questionEn: f.question.en,
        questionZh: f.question.zh,
        questionStatus: f.question.status,
        answerAr: f.answer.ar,
        answerEn: f.answer.en,
        answerZh: f.answer.zh,
        answerStatus: f.answer.status,
        order: i + 1,
        translationStatus: 'reviewed',
        updatedAt: serverTimestamp(),
      },
      overwrite,
      summary
    );
  }

  return summary;
}
