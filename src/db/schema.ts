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
