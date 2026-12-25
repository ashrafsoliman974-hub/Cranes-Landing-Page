import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const fleetCategories = pgTable('fleet_categories', {
  id: text('id').primaryKey(),
  totalCount: integer('total_count').notNull().default(0),
  capacityRange: text('capacity_range').notNull().default(''),
  titleAr: text('title_ar').notNull().default(''),
  titleEn: text('title_en').notNull().default(''),
  titleZh: text('title_zh').notNull().default(''),
  displayOrder: integer('display_order').notNull().default(1),
  translationStatus: text('translation_status').notNull().default('reviewed'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const fleetItems = pgTable('fleet_items', {
  id: text('id').primaryKey(),
  categoryId: text('category_id')
    .references(() => fleetCategories.id, { onDelete: 'restrict' })
    .notNull(),
  brand: text('brand').notNull(),
  model: text('model').notNull(),
  capacity: text('capacity').notNull(),
  imageUrl: text('image_url').notNull().default(''),
  availability: text('availability').notNull().default('available'),
  displayOrder: integer('display_order').notNull().default(1),
  translationStatus: text('translation_status').notNull().default('reviewed'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projectSectors = pgTable('project_sectors', {
  id: text('id').primaryKey(),
  titleAr: text('title_ar').notNull().default(''),
  titleEn: text('title_en').notNull().default(''),
  titleZh: text('title_zh').notNull().default(''),
  displayOrder: integer('display_order').notNull().default(1),
  translationStatus: text('translation_status').notNull().default('reviewed'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projects = pgTable('projects', {
  id: text('id').primaryKey(),
  sectorId: text('sector_id')
    .references(() => projectSectors.id, { onDelete: 'restrict' })
    .notNull(),
  nameAr: text('name_ar').notNull().default(''),
  nameEn: text('name_en').notNull().default(''),
  nameZh: text('name_zh').notNull().default(''),
  summaryAr: text('summary_ar').notNull().default(''),
  summaryEn: text('summary_en').notNull().default(''),
  summaryZh: text('summary_zh').notNull().default(''),
  locationAr: text('location_ar').notNull().default(''),
  locationEn: text('location_en').notNull().default(''),
  locationZh: text('location_zh').notNull().default(''),
  lat: doublePrecision('lat').notNull().default(30.0444),
  lng: doublePrecision('lng').notNull().default(31.2357),
  imageUrl: text('image_url').notNull().default(''),
  galleryUrls: jsonb('gallery_urls').$type<string[]>().notNull().default([]),
  detailsPending: boolean('details_pending').notNull().default(false),
  displayOrder: integer('display_order').notNull().default(1),
  translationStatus: text('translation_status').notNull().default('reviewed'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sanitySyncEvents = pgTable('sanity_sync_events', {
  id: text('id').primaryKey(),
  receivedAt: timestamp('received_at').defaultNow().notNull(),
  sanityDocumentId: text('sanity_document_id').notNull(),
  sanityType: text('sanity_type').notNull(),
  sanityRevision: text('sanity_revision'),
  entity: text('entity').notNull(),
  operation: text('operation').notNull(),
  targetDocId: text('target_doc_id').notNull(),
  label: text('label').notNull(),
  signatureVerified: boolean('signature_verified').notNull().default(false),
  source: text('source').notNull().default('webhook'),
  status: text('status').notNull().default('pending'),
  payload: jsonb('payload').$type<Record<string, unknown> | null>(),
  syncedAt: timestamp('synced_at'),
  syncedByEmail: text('synced_by_email'),
  error: text('error'),
});

export const services = pgTable('services', {
  id: text('id').primaryKey(),
  titleAr: text('title_ar').notNull().default(''),
  titleEn: text('title_en').notNull().default(''),
  titleZh: text('title_zh').notNull().default(''),
  descriptionAr: text('description_ar').notNull().default(''),
  descriptionEn: text('description_en').notNull().default(''),
  descriptionZh: text('description_zh').notNull().default(''),
  displayOrder: integer('display_order').notNull().default(1),
  translationStatus: text('translation_status').notNull().default('reviewed'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const galleryItems = pgTable('gallery_items', {
  id: text('id').primaryKey(),
  category: text('category').notNull(),
  imageUrl: text('image_url').notNull(),
  aspectClass: text('aspect_class').notNull().default('aspect-[4/3]'),
  widthPx: integer('width_px').notNull().default(288),
  altAr: text('alt_ar').notNull().default(''),
  altEn: text('alt_en').notNull().default(''),
  altZh: text('alt_zh').notNull().default(''),
  displayOrder: integer('display_order').notNull().default(1),
  translationStatus: text('translation_status').notNull().default('reviewed'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const articles = pgTable('articles', {
  slug: text('slug').primaryKey(),
  categoryAr: text('category_ar').notNull().default(''),
  categoryEn: text('category_en').notNull().default(''),
  categoryZh: text('category_zh').notNull().default(''),
  readTimeMinutes: integer('read_time_minutes').notNull().default(5),
  imageUrl: text('image_url').notNull().default(''),
  titleAr: text('title_ar').notNull().default(''),
  titleEn: text('title_en').notNull().default(''),
  titleZh: text('title_zh').notNull().default(''),
  excerptAr: text('excerpt_ar').notNull().default(''),
  excerptEn: text('excerpt_en').notNull().default(''),
  excerptZh: text('excerpt_zh').notNull().default(''),
  bodyAr: text('body_ar').notNull().default(''),
  bodyEn: text('body_en').notNull().default(''),
  bodyZh: text('body_zh').notNull().default(''),
  seoTitleAr: text('seo_title_ar').notNull().default(''),
  seoTitleEn: text('seo_title_en').notNull().default(''),
  seoTitleZh: text('seo_title_zh').notNull().default(''),
  seoDescriptionAr: text('seo_description_ar').notNull().default(''),
  seoDescriptionEn: text('seo_description_en').notNull().default(''),
  seoDescriptionZh: text('seo_description_zh').notNull().default(''),
  published: boolean('published').notNull().default(false),
  displayOrder: integer('display_order').notNull().default(1),
  translationStatus: text('translation_status').notNull().default('draft'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const testimonials = pgTable('testimonials', {
  id: text('id').primaryKey(),
  author: text('author').notNull(),
  roleAr: text('role_ar').notNull().default(''),
  roleEn: text('role_en').notNull().default(''),
  roleZh: text('role_zh').notNull().default(''),
  quoteAr: text('quote_ar').notNull().default(''),
  quoteEn: text('quote_en').notNull().default(''),
  quoteZh: text('quote_zh').notNull().default(''),
  displayOrder: integer('display_order').notNull().default(1),
  translationStatus: text('translation_status').notNull().default('reviewed'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const faqs = pgTable('faqs', {
  id: text('id').primaryKey(),
  questionAr: text('question_ar').notNull().default(''),
  questionEn: text('question_en').notNull().default(''),
  questionZh: text('question_zh').notNull().default(''),
  answerAr: text('answer_ar').notNull().default(''),
  answerEn: text('answer_en').notNull().default(''),
  answerZh: text('answer_zh').notNull().default(''),
  displayOrder: integer('display_order').notNull().default(1),
  translationStatus: text('translation_status').notNull().default('reviewed'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookings = pgTable('bookings', {
  id: text('id').primaryKey(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  company: text('company').notNull().default(''),
  craneId: text('crane_id').notNull(),
  projectLocation: text('project_location').notNull(),
  startDate: text('start_date').notNull(),
  rentalDuration: text('rental_duration').notNull().default(''),
  maxLiftWeight: text('max_lift_weight').notNull().default(''),
  maxLiftHeight: text('max_lift_height').notNull().default(''),
  additionalDetails: text('additional_details').notNull().default(''),
  locale: text('locale').notNull().default('en'),
  status: text('status').notNull().default('new'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

