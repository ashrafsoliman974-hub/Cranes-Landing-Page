import crypto from 'crypto';

export type SanitySyncEntity = 'project' | 'fleet';
export type SanitySyncOperation = 'create' | 'update' | 'delete';
export type SanitySyncStatus = 'pending' | 'synced' | 'failed' | 'dismissed';
export type TranslationStatus = 'draft' | 'reviewed';
export type FleetCategoryId =
  | 'crawler'
  | 'all-terrain'
  | 'lattice-boom'
  | 'truck-mounted'
  | 'rough-terrain';
export type FleetAvailability = 'available' | 'on-project' | 'maintenance';

export interface MappedTrilingualText {
  ar: string;
  en: string;
  zh: string;
  status: {
    ar: TranslationStatus;
    en: TranslationStatus;
    zh: TranslationStatus;
  };
}

export interface MappedFleetPayload {
  id: string;
  category: FleetCategoryId;
  brand: string;
  model: string;
  capacity: string;
  imageUrl: string;
  availability: FleetAvailability;
  order: number;
  status: {
    ar: TranslationStatus;
    en: TranslationStatus;
    zh: TranslationStatus;
  };
  translationStatus: TranslationStatus;
}

export interface MappedProjectPayload {
  id: string;
  sector: string;
  name: MappedTrilingualText;
  summary: MappedTrilingualText;
  location: MappedTrilingualText;
  coordinates: {
    lat: number;
    lng: number;
  };
  imageUrl: string;
  galleryUrls: string[];
  detailsPending: boolean;
  order: number;
  translationStatus: TranslationStatus;
}

export interface SanitySyncEvent {
  id: string;
  receivedAt: string;
  sanityDocumentId: string;
  sanityType: string;
  sanityRevision?: string;
  entity: SanitySyncEntity;
  operation: SanitySyncOperation;
  targetDocId: string;
  label: string;
  signatureVerified: boolean;
  source: 'webhook' | 'test';
  status: SanitySyncStatus;
  payload: MappedProjectPayload | MappedFleetPayload | null;
  syncedAt?: string;
  syncedByEmail?: string;
  error?: string;
}

export interface SanitySyncStats {
  total: number;
  pending: number;
  synced: number;
  failed: number;
  dismissed: number;
}

const MAX_EVENTS = 200;
const SIGNATURE_TOLERANCE_MS = 5 * 60 * 1000;

const VALID_FLEET_CATEGORIES = new Set<FleetCategoryId>([
  'crawler',
  'all-terrain',
  'lattice-boom',
  'truck-mounted',
  'rough-terrain',
]);

const VALID_AVAILABILITIES = new Set<FleetAvailability>([
  'available',
  'on-project',
  'maintenance',
]);

const events: SanitySyncEvent[] = [];

function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function clampNum(val: unknown, fallback: number, min: number, max: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function sanitizeSanityId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .replace(/^drafts\./, '')
    .replace(/[^a-zA-Z0-9_\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
  if (!cleaned || !/^[a-zA-Z0-9_\-]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function sanitizeSafeUrl(raw: unknown, maxLen = 1000): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

function extractImageUrl(raw: unknown, fallbackObj?: unknown): string {
  const direct = sanitizeSafeUrl(raw, 1000);
  if (direct) return direct;
  if (fallbackObj && typeof fallbackObj === 'object') {
    const obj = fallbackObj as Record<string, unknown>;
    const asset = obj.asset as Record<string, unknown> | undefined;
    if (asset && typeof asset.url === 'string') {
      return sanitizeSafeUrl(asset.url, 1000);
    }
    if (typeof obj.url === 'string') {
      return sanitizeSafeUrl(obj.url, 1000);
    }
  }
  return '';
}

function extractTrilingual(
  raw: unknown,
  maxLen: number,
  flatFallbacks?: { ar?: unknown; en?: unknown; zh?: unknown }
): MappedTrilingualText {
  let ar = '';
  let en = '';
  let zh = '';

  if (typeof raw === 'string') {
    en = clampStr(raw, maxLen);
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    ar = clampStr(obj.ar, maxLen);
    en = clampStr(obj.en, maxLen);
    zh = clampStr(obj.zh, maxLen);
  }

  if (!ar && flatFallbacks?.ar) ar = clampStr(flatFallbacks.ar, maxLen);
  if (!en && flatFallbacks?.en) en = clampStr(flatFallbacks.en, maxLen);
  if (!zh && flatFallbacks?.zh) zh = clampStr(flatFallbacks.zh, maxLen);

  // Never mark machine/external draft content as reviewed automatically;
  // admins review translations inside the existing dashboard workflow.
  return {
    ar,
    en,
    zh,
    status: {
      ar: 'draft',
      en: 'draft',
      zh: 'draft',
    },
  };
}

function safeTimingEqual(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies Sanity's `sanity-webhook-signature` header (`t=<ms>,v1=<hmac>`).
 * Supports both base64url (Sanity @sanity/webhook default) and hex HMAC-SHA256
 * digests, with a 5-minute replay-attack window.
 */
export function verifySanitySignature(
  rawBody: Buffer,
  headerValue: string | undefined,
  secret: string
): { valid: boolean; reason?: string } {
  if (!secret) {
    return { valid: false, reason: 'secret_not_configured' };
  }
  if (!headerValue || typeof headerValue !== 'string') {
    return { valid: false, reason: 'missing_signature_header' };
  }

  const parts = headerValue.split(',').map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith('t='));
  const signaturePart = parts.find((p) => p.startsWith('v1='));
  if (!timestampPart || !signaturePart) {
    return { valid: false, reason: 'malformed_signature_header' };
  }

  const rawTs = timestampPart.slice(2).trim();
  const providedSig = signaturePart.slice(3).trim();
  if (!/^\d+$/.test(rawTs) || !providedSig) {
    return { valid: false, reason: 'invalid_signature_fields' };
  }

  const timestampMs = Number(rawTs);
  if (!Number.isFinite(timestampMs)) {
    return { valid: false, reason: 'invalid_timestamp' };
  }
  if (Math.abs(Date.now() - timestampMs) > SIGNATURE_TOLERANCE_MS) {
    return { valid: false, reason: 'signature_expired' };
  }

  const signedPayload = Buffer.concat([
    Buffer.from(`${rawTs}.`, 'utf8'),
    rawBody,
  ]);
  const expectedDigest = crypto
    .createHmac('sha256', secret)
    .update(signedPayload)
    .digest();

  // Compare against base64url (unpadded or padded) or hex digest
  const expectedBase64Url = expectedDigest
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  const expectedBase64 = expectedDigest.toString('base64');
  const expectedHex = expectedDigest.toString('hex');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const match =
    safeTimingEqual(providedBuf, Buffer.from(expectedBase64Url, 'utf8')) ||
    safeTimingEqual(providedBuf, Buffer.from(expectedBase64, 'utf8')) ||
    safeTimingEqual(providedBuf, Buffer.from(expectedHex, 'utf8'));

  if (!match) {
    return { valid: false, reason: 'signature_mismatch' };
  }
  return { valid: true };
}

function normalizeFleetCategory(raw: unknown): FleetCategoryId {
  const val = clampStr(raw, 40).toLowerCase();
  if (VALID_FLEET_CATEGORIES.has(val as FleetCategoryId)) {
    return val as FleetCategoryId;
  }
  if (val === 'lattice') return 'lattice-boom';
  if (val === 'all_terrain' || val === 'allterrain') return 'all-terrain';
  if (val === 'rough_terrain' || val === 'roughterrain') return 'rough-terrain';
  if (val === 'truck' || val === 'truck_mounted') return 'truck-mounted';
  return 'crawler';
}

function normalizeAvailability(raw: unknown): FleetAvailability {
  const val = clampStr(raw, 40).toLowerCase();
  if (VALID_AVAILABILITIES.has(val as FleetAvailability)) {
    return val as FleetAvailability;
  }
  if (val === 'on_project' || val === 'deployed') return 'on-project';
  return 'available';
}

export function mapSanityPayloadToSyncEvent(params: {
  body: unknown;
  operationHeader?: string;
  signatureVerified: boolean;
  source?: 'webhook' | 'test';
}): { ok: true; event: SanitySyncEvent } | { ok: false; error: string } {
  if (!params.body || typeof params.body !== 'object') {
    return { ok: false, error: 'invalid_json_object' };
  }

  const doc = params.body as Record<string, unknown>;
  const sanityType = clampStr(doc._type, 60);
  const rawId =
    typeof doc.slug === 'object' && doc.slug !== null
      ? (doc.slug as Record<string, unknown>).current ?? doc._id
      : typeof doc.slug === 'string' && doc.slug.trim()
      ? doc.slug
      : doc._id;

  const targetDocId = sanitizeSanityId(rawId);
  const sanityDocumentId = clampStr(doc._id, 160) || targetDocId || '';
  if (!targetDocId) {
    return { ok: false, error: 'missing_or_invalid_document_id' };
  }

  let entity: SanitySyncEntity | null = null;
  if (sanityType === 'project') {
    entity = 'project';
  } else if (
    sanityType === 'fleetItem' ||
    sanityType === 'fleet' ||
    sanityType === 'crane'
  ) {
    entity = 'fleet';
  }

  if (!entity) {
    return { ok: false, error: 'unsupported_document_type' };
  }

  const headerOp = clampStr(params.operationHeader, 20).toLowerCase();
  let operation: SanitySyncOperation = 'update';
  if (headerOp === 'delete' || doc._deleted === true) {
    operation = 'delete';
  } else if (headerOp === 'create') {
    operation = 'create';
  } else {
    operation = 'update';
  }

  const sanityRevision = clampStr(doc._rev, 120) || undefined;
  const eventId = `syn_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const receivedAt = new Date().toISOString();

  if (operation === 'delete') {
    const deleteLabel =
      entity === 'fleet'
        ? [clampStr(doc.brand, 80), clampStr(doc.model, 120)]
            .filter(Boolean)
            .join(' ') || targetDocId
        : clampStr(
            typeof doc.name === 'object' && doc.name !== null
              ? (doc.name as Record<string, unknown>).en ??
                  (doc.name as Record<string, unknown>).ar
              : doc.name ?? doc.title ?? doc.nameEn,
            200
          ) || targetDocId;

    return {
      ok: true,
      event: {
        id: eventId,
        receivedAt,
        sanityDocumentId,
        sanityType,
        sanityRevision,
        entity,
        operation,
        targetDocId,
        label: deleteLabel,
        signatureVerified: params.signatureVerified,
        source: params.source ?? 'webhook',
        status: 'pending',
        payload: null,
      },
    };
  }

  if (entity === 'fleet') {
    const brand = clampStr(doc.brand ?? doc.manufacturer, 80) || 'DEMAG';
    const model = clampStr(doc.model ?? doc.title ?? doc.name, 120);
    const capacity = clampStr(doc.capacity ?? doc.maxCapacity, 40);
    if (!model || !capacity) {
      return { ok: false, error: 'missing_required_fleet_fields' };
    }

    const payload: MappedFleetPayload = {
      id: targetDocId,
      category: normalizeFleetCategory(doc.category),
      brand,
      model,
      capacity,
      imageUrl: extractImageUrl(doc.imageUrl, doc.mainImage ?? doc.image),
      availability: normalizeAvailability(doc.availability),
      order: clampNum(doc.order, 1, 1, 9999),
      status: {
        ar: 'draft',
        en: 'draft',
        zh: 'draft',
      },
      translationStatus: 'draft',
    };

    return {
      ok: true,
      event: {
        id: eventId,
        receivedAt,
        sanityDocumentId,
        sanityType,
        sanityRevision,
        entity: 'fleet',
        operation,
        targetDocId,
        label: `${brand} ${model} (${capacity})`,
        signatureVerified: params.signatureVerified,
        source: params.source ?? 'webhook',
        status: 'pending',
        payload,
      },
    };
  }

  const name = extractTrilingual(doc.name ?? doc.title, 200, {
    ar: doc.nameAr,
    en: doc.nameEn,
    zh: doc.nameZh,
  });
  const summary = extractTrilingual(doc.summary ?? doc.description, 1000, {
    ar: doc.summaryAr,
    en: doc.summaryEn,
    zh: doc.summaryZh,
  });
  const location = extractTrilingual(doc.location, 200, {
    ar: doc.locationAr,
    en: doc.locationEn,
    zh: doc.locationZh,
  });

  if (!name.en && !name.ar && !name.zh) {
    return { ok: false, error: 'missing_required_project_name' };
  }

  const coordsObj =
    doc.coordinates && typeof doc.coordinates === 'object'
      ? (doc.coordinates as Record<string, unknown>)
      : doc;
  const lat = clampNum(coordsObj.lat, 30.0444, -90, 90);
  const lng = clampNum(coordsObj.lng, 31.2357, -180, 180);

  const rawGallery = Array.isArray(doc.galleryUrls)
    ? doc.galleryUrls
    : Array.isArray(doc.gallery)
    ? doc.gallery
    : [];
  const galleryUrls = rawGallery
    .map((entry) => extractImageUrl(entry, entry))
    .filter(Boolean)
    .slice(0, 12);

  const sector = clampStr(doc.sector, 80) || 'energy';

  const payload: MappedProjectPayload = {
    id: targetDocId,
    sector,
    name,
    summary,
    location,
    coordinates: { lat, lng },
    imageUrl: extractImageUrl(doc.imageUrl, doc.mainImage ?? doc.image),
    galleryUrls,
    detailsPending: Boolean(doc.detailsPending),
    order: clampNum(doc.order, 1, 1, 9999),
    translationStatus: 'draft',
  };

  return {
    ok: true,
    event: {
      id: eventId,
      receivedAt,
      sanityDocumentId,
      sanityType,
      sanityRevision,
      entity: 'project',
      operation,
      targetDocId,
      label: name.en || name.ar || name.zh || targetDocId,
      signatureVerified: params.signatureVerified,
      source: params.source ?? 'webhook',
      status: 'pending',
      payload,
    },
  };
}

export function addSyncEvent(event: SanitySyncEvent): SanitySyncEvent {
  events.unshift(event);
  if (events.length > MAX_EVENTS) {
    events.length = MAX_EVENTS;
  }
  return event;
}

export function listSyncEvents(): SanitySyncEvent[] {
  return [...events];
}

export function getSyncStats(): SanitySyncStats {
  const stats: SanitySyncStats = {
    total: events.length,
    pending: 0,
    synced: 0,
    failed: 0,
    dismissed: 0,
  };
  for (const ev of events) {
    if (ev.status === 'pending') stats.pending += 1;
    else if (ev.status === 'synced') stats.synced += 1;
    else if (ev.status === 'failed') stats.failed += 1;
    else if (ev.status === 'dismissed') stats.dismissed += 1;
  }
  return stats;
}

export function updateSyncEventStatus(
  id: string,
  updates: {
    status: SanitySyncStatus;
    syncedByEmail?: string;
    error?: string;
  }
): SanitySyncEvent | null {
  const idx = events.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const current = events[idx];
  const updated: SanitySyncEvent = {
    ...current,
    status: updates.status,
    error: updates.status === 'failed' ? clampStr(updates.error, 400) : undefined,
    syncedAt:
      updates.status === 'synced' ? new Date().toISOString() : current.syncedAt,
    syncedByEmail:
      updates.status === 'synced' && updates.syncedByEmail
        ? clampStr(updates.syncedByEmail, 160)
        : current.syncedByEmail,
  };
  events[idx] = updated;
  return updated;
}

export function deleteSyncEvent(id: string): boolean {
  const idx = events.findIndex((e) => e.id === id);
  if (idx === -1) return false;
  events.splice(idx, 1);
  return true;
}

export function clearResolvedSyncEvents(): number {
  let removed = 0;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (events[i].status === 'synced' || events[i].status === 'dismissed') {
      events.splice(i, 1);
      removed += 1;
    }
  }
  return removed;
}

export function createSampleTestEvent(
  entity: SanitySyncEntity,
  operation: SanitySyncOperation = 'create'
): SanitySyncEvent {
  const stamp = Date.now().toString().slice(-6);
  const body =
    entity === 'fleet'
      ? {
          _id: `sanity-test-crane-${stamp}`,
          _type: 'fleetItem',
          _rev: `rev-${stamp}`,
          slug: { current: `sanity-demo-ltm-1350-${stamp}` },
          category: 'all-terrain',
          brand: 'LIEBHERR',
          model: `LTM 1350-6.1 (Sync Test ${stamp})`,
          capacity: '350 Ton',
          availability: 'available',
          order: 99,
          imageUrl: '/images/cranes/all-terrain-placeholder.webp',
        }
      : {
          _id: `sanity-test-project-${stamp}`,
          _type: 'project',
          _rev: `rev-${stamp}`,
          slug: { current: `sanity-demo-project-${stamp}` },
          sector: 'energy',
          name: {
            ar: `مشروع اختبار مزامنة Sanity ${stamp}`,
            en: `Sanity Sync Test Project ${stamp}`,
            zh: `Sanity 同步测试项目 ${stamp}`,
          },
          summary: {
            ar: 'مشروع تجريبي للتحقق من تدفق المزامنة الحية من Sanity Studio.',
            en: 'Sample payload generated from the admin sync monitor to verify end-to-end synchronization.',
            zh: '由管理后台同步监控器生成的示例数据，用于验证端到端同步流程。',
          },
          location: {
            ar: 'العين السخنة، مصر',
            en: 'Ain Sokhna, Egypt',
            zh: '埃及艾因苏赫纳',
          },
          coordinates: { lat: 29.5997, lng: 32.3372 },
          order: 99,
        };

  const mapped = mapSanityPayloadToSyncEvent({
    body,
    operationHeader: operation,
    signatureVerified: true,
    source: 'test',
  });
  if (!mapped.ok) {
    throw new Error(`Failed to generate test event: ${mapped.error}`);
  }
  return addSyncEvent(mapped.event);
}
