import 'dotenv/config';
import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  addSyncEvent,
  clearResolvedSyncEvents,
  createSampleTestEvent,
  deleteSyncEvent,
  getSyncStats,
  listSyncEvents,
  mapSanityPayloadToSyncEvent,
  updateSyncEventStatus,
  verifySanitySignature,
  type SanitySyncEntity,
  type SanitySyncOperation,
  type SanitySyncStatus,
} from './src/server/sanityWebhook.ts';
import {
  getCloudSqlCounts,
  getOrCreateUser,
  migrateSeedDataToPostgres,
} from './src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const firebaseAppletConfigPath = path.resolve(
  __dirname,
  'firebase-applet-config.json'
);
const FIREBASE_CONFIG = fs.existsSync(firebaseAppletConfigPath)
  ? (JSON.parse(fs.readFileSync(firebaseAppletConfigPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
      apiKey?: string;
    })
  : {};

const FIREBASE_PROJECT_ID =
  process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
  FIREBASE_CONFIG.projectId ||
  '';
const FIREBASE_DB_ID =
  process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID?.trim() ||
  FIREBASE_CONFIG.firestoreDatabaseId ||
  '(default)';
const FIREBASE_API_KEY =
  process.env.VITE_FIREBASE_API_KEY?.trim() ||
  FIREBASE_CONFIG.apiKey ||
  '';
const BOOTSTRAP_ADMIN_EMAIL = 'ashraf.soliman974@gmail.com';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null =
  null;

async function fetchFirebasePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${resp.status})`);
  }
  const cacheControl = resp.headers.get('cache-control') ?? '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = {
    certs,
    expiresAt: Date.now() + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(pad), 'base64');
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(
  token: string
): Promise<VerifiedFirebaseToken | null> {
  if (!FIREBASE_PROJECT_ID) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  };

  try {
    header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8'));
    payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;
  const certs = await fetchFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isValidSig = verifier.verify(cert, base64UrlToBuffer(signatureB64));
  if (!isValidSig) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300 ||
    (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300)
  ) {
    return null;
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: Boolean(payload.email_verified),
  };
}

async function isCallerAllowlistedAdmin(
  token: string,
  verified: VerifiedFirebaseToken
): Promise<boolean> {
  if (verified.emailVerified && verified.email === BOOTSTRAP_ADMIN_EMAIL) {
    return true;
  }
  if (!FIREBASE_PROJECT_ID) return false;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(
    FIREBASE_DB_ID
  )}/documents/admins/${encodeURIComponent(verified.uid)}`;

  try {
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return resp.ok;
  } catch {
    return false;
  }
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const rateBuckets = new Map<string, number[]>();

const TRANSLATE_WINDOW_MS = 5 * 60 * 1000;
const TRANSLATE_MAX_REQUESTS = 40;
const translateBuckets = new Map<string, number[]>();

const SANITY_WEBHOOK_WINDOW_MS = 60 * 1000;
const SANITY_WEBHOOK_MAX_REQUESTS = 60;
const sanityWebhookBuckets = new Map<string, number[]>();

const SANITY_ADMIN_WINDOW_MS = 60 * 1000;
const SANITY_ADMIN_MAX_REQUESTS = 120;
const sanityAdminBuckets = new Map<string, number[]>();

const FIREBASE_HEALTH_WINDOW_MS = 60 * 1000;
const FIREBASE_HEALTH_MAX_REQUESTS = 30;
const firebaseHealthBuckets = new Map<string, number[]>();

const SANITY_PROJECT_ID =
  process.env.SANITY_PROJECT_ID?.trim() || '3l3n1035';
const SANITY_DATASET =
  process.env.SANITY_DATASET?.trim() || 'production';

type RawBodyRequest = Request & { rawBody?: Buffer };

function isRateLimited(
  ip: string,
  buckets: Map<string, number[]> = rateBuckets,
  windowMs: number = RATE_WINDOW_MS,
  maxRequests: number = RATE_MAX_REQUESTS
): boolean {
  const now = Date.now();
  const windowStart = now - windowMs;
  const recent = (buckets.get(ip) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= maxRequests) {
    buckets.set(ip, recent);
    return true;
  }

  recent.push(now);
  buckets.set(ip, recent);

  // Periodically prune stale buckets to keep memory bounded
  if (buckets.size > 2000) {
    for (const [key, timestamps] of buckets.entries()) {
      const valid = timestamps.filter((ts) => ts > windowStart);
      if (valid.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, valid);
      }
    }
  }

  return false;
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

interface BookingNotificationInput {
  bookingId: string;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  craneId: string;
  craneLabel: string;
  projectLocation: string;
  startDate: string;
  rentalDuration: string;
  maxLiftWeight: string;
  maxLiftHeight: string;
  additionalDetails: string;
  locale: 'ar' | 'en' | 'zh';
}

const LOCALE_AUTO_REPLY: Record<
  'ar' | 'en' | 'zh',
  { subject: string; body: string }
> = {
  ar: {
    subject: 'طلب حجز وعرض سعر ونش - المقاولات التخصصية - كرينز',
    body: 'شكراً لتواصلكم مع شركة المقاولات التخصصية - كرينز. تم تسجيل طلبكم لتقديم عرض سعر في نفس اليوم وبحد أقصى 48 ساعة للرد.',
  },
  en: {
    subject: 'Crane Booking & Quotation Request - Specialized Contracting - CRANES',
    body: 'Thank you for contacting Specialized Contracting - CRANES. Your request has been logged for a same-day quotation and a maximum response time of 48 hours.',
  },
  zh: {
    subject: '起重机预订与报价申请 - 专业工程承包 - CRANES',
    body: '感谢联系专业工程承包 - CRANES。您的需求已登记，我们将提供当日报价，最长响应时间不超过 48 小时。',
  },
};

function buildNotificationHtml(data: BookingNotificationInput): string {
  const rows: [string, string][] = [
    ['Booking Reference', data.bookingId || 'N/A'],
    ['Language', data.locale.toUpperCase()],
    ['Full Name', data.fullName],
    ['Email', data.email],
    ['Phone', data.phone],
    ['Company', data.company || '—'],
    ['Requested Crane', data.craneLabel || data.craneId],
    ['Project Location', data.projectLocation],
    ['Start Date', data.startDate],
    ['Rental Duration', data.rentalDuration || '—'],
    ['Max Lift Weight (tons)', data.maxLiftWeight || '—'],
    ['Max Lift Height (m)', data.maxLiftHeight || '—'],
    ['Additional Details', data.additionalDetails || '—'],
  ];

  const rowsHtml = rows
    .map(
      ([label, value]) =>
        `<tr>
          <td style="padding:8px 12px;border:1px solid #d4d4d4;font-weight:600;background:#f5f5f5;width:220px;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border:1px solid #d4d4d4;white-space:pre-wrap;">${escapeHtml(value)}</td>
        </tr>`
    )
    .join('');

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#111;max-width:680px;margin:0 auto;">
      <h2 style="margin:0 0 12px;color:#111;">New Crane Booking &amp; Quotation Request — Specialized Contracting - CRANES</h2>
      <p style="margin:0 0 16px;color:#555;font-size:13px;">
        SLA: Same-day quotation, and a maximum response time of 48 hours.
      </p>
      <table style="border-collapse:collapse;width:100%;font-size:14px;">
        ${rowsHtml}
      </table>
    </div>
  `;
}

async function sendBookingEmail(
  data: BookingNotificationInput
): Promise<{ sent: boolean; reason?: string }> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const notifyTo =
    process.env.BOOKING_NOTIFY_EMAIL?.trim() || 'info@egyptcranes.com';
  const fromAddress = process.env.SMTP_FROM?.trim() || user || notifyTo;

  if (!host || !user || !pass) {
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  const safeName = sanitizeHeaderValue(data.fullName);
  const safeCrane = sanitizeHeaderValue(data.craneLabel || data.craneId);
  const safeReplyTo = sanitizeHeaderValue(data.email);

  await transporter.sendMail({
    from: fromAddress,
    to: notifyTo,
    replyTo: safeReplyTo,
    subject: `[CRANES Booking] ${safeCrane} — ${safeName}`,
    html: buildNotificationHtml(data),
    text: [
      `New Crane Booking & Quotation Request`,
      `Reference: ${data.bookingId}`,
      `Name: ${data.fullName}`,
      `Email: ${data.email}`,
      `Phone: ${data.phone}`,
      `Company: ${data.company || '-'}`,
      `Crane: ${data.craneLabel || data.craneId}`,
      `Location: ${data.projectLocation}`,
      `Start Date: ${data.startDate}`,
      `Duration: ${data.rentalDuration || '-'}`,
      `Max Lift Weight: ${data.maxLiftWeight || '-'}`,
      `Max Lift Height: ${data.maxLiftHeight || '-'}`,
      `Details: ${data.additionalDetails || '-'}`,
    ].join('\n'),
  });

  // Optional auto-reply confirmation to customer in their active language
  const replyCopy = LOCALE_AUTO_REPLY[data.locale] || LOCALE_AUTO_REPLY.en;
  await transporter
    .sendMail({
      from: fromAddress,
      to: safeReplyTo,
      replyTo: notifyTo,
      subject: replyCopy.subject,
      text: `${replyCopy.body}\n\nRef: ${data.bookingId || '-'}\nCrane: ${safeCrane}`,
    })
    .catch(() => {
      // Non-fatal if customer auto-reply fails after admin notification succeeds
    });

  return { sent: true };
}

interface CareerNotificationInput {
  applicationId: string;
  fullName: string;
  email: string;
  phone: string;
  roleTitle: string;
  experienceYears: string;
  city: string;
  portfolioUrl: string;
  coverNote: string;
  cvFileName: string;
  cvFileSize: number;
  driveFolderUrl: string;
  driveFileUrl: string;
  locale: 'ar' | 'en' | 'zh';
}

const CAREER_AUTO_REPLY: Record<
  'ar' | 'en' | 'zh',
  { subject: string; body: string }
> = {
  ar: {
    subject: 'تم استلام طلب التوظيف - المقاولات التخصصية - كرينز',
    body: 'شكراً لتقدمك للانضمام إلى فريق شركة المقاولات التخصصية - كرينز. تم تسجيل طلبك بنجاح وسيقوم فريق الموارد البشرية بمراجعته والتواصل معك.',
  },
  en: {
    subject: 'Job Application Received - Specialized Contracting - CRANES',
    body: 'Thank you for applying to join Specialized Contracting - CRANES. Your application has been received and will be reviewed by our HR team.',
  },
  zh: {
    subject: '已收到您的求职申请 - 专业工程承包 - CRANES',
    body: '感谢申请加入专业工程承包 - CRANES。我们已收到您的申请，人力资源团队将尽快审核并与您联系。',
  },
};

function sanitizeSafeHttpUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, 600);
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

function buildCareerNotificationHtml(data: CareerNotificationInput): string {
  const sizeKb = `${Math.max(1, Math.round((data.cvFileSize || 0) / 1024))} KB`;
  const rows: [string, string][] = [
    ['Application Ref', data.applicationId || 'N/A'],
    ['Language', data.locale.toUpperCase()],
    ['Full Name', data.fullName],
    ['Email', data.email],
    ['Phone / WhatsApp', data.phone],
    ['Position', data.roleTitle],
    ['Experience', data.experienceYears || '—'],
    ['City', data.city || '—'],
    ['Portfolio / LinkedIn', data.portfolioUrl || '—'],
    ['CV File Name', `${data.cvFileName} (${sizeKb})`],
    ['Google Drive Folder', data.driveFolderUrl || 'Not uploaded via Drive'],
    ['Google Drive CV Link', data.driveFileUrl || 'Not uploaded via Drive'],
    ['Cover Note', data.coverNote || '—'],
  ];

  const rowsHtml = rows
    .map(([label, value]) => {
      const safeHref =
        label === 'Google Drive Folder' ||
        label === 'Google Drive CV Link' ||
        label === 'Portfolio / LinkedIn'
          ? sanitizeSafeHttpUrl(value)
          : '';
      const cellHtml = safeHref
        ? `<a href="${escapeHtml(safeHref)}" style="color:#9a3034;text-decoration:underline;">${escapeHtml(safeHref)}</a>`
        : escapeHtml(value);
      return `<tr>
          <td style="padding:8px 12px;border:1px solid #d4d4d4;font-weight:600;background:#f5f5f5;width:220px;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border:1px solid #d4d4d4;white-space:pre-wrap;">${cellHtml}</td>
        </tr>`;
    })
    .join('');

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#111;max-width:680px;margin:0 auto;">
      <h2 style="margin:0 0 12px;color:#111;">New Job Application — Specialized Contracting - CRANES</h2>
      <table style="border-collapse:collapse;width:100%;font-size:14px;">
        ${rowsHtml}
      </table>
    </div>
  `;
}

async function sendCareerEmail(
  data: CareerNotificationInput
): Promise<{ sent: boolean; reason?: string }> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const notifyTo =
    process.env.CAREERS_NOTIFY_EMAIL?.trim() ||
    process.env.BOOKING_NOTIFY_EMAIL?.trim() ||
    'info@egyptcranes.com';
  const fromAddress = process.env.SMTP_FROM?.trim() || user || notifyTo;

  if (!host || !user || !pass) {
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  const safeName = sanitizeHeaderValue(data.fullName);
  const safeRole = sanitizeHeaderValue(data.roleTitle);
  const safeReplyTo = sanitizeHeaderValue(data.email);

  await transporter.sendMail({
    from: fromAddress,
    to: notifyTo,
    replyTo: safeReplyTo,
    subject: `[CRANES Careers] ${safeRole} — ${safeName}`,
    html: buildCareerNotificationHtml(data),
    text: [
      `New Job Application — Specialized Contracting - CRANES`,
      `Ref: ${data.applicationId}`,
      `Name: ${data.fullName}`,
      `Email: ${data.email}`,
      `Phone: ${data.phone}`,
      `Position: ${data.roleTitle}`,
      `Experience: ${data.experienceYears || '-'}`,
      `City: ${data.city || '-'}`,
      `CV File: ${data.cvFileName}`,
      `Drive Folder: ${data.driveFolderUrl || '-'}`,
      `Drive CV: ${data.driveFileUrl || '-'}`,
      `Note: ${data.coverNote || '-'}`,
    ].join('\n'),
  });

  const replyCopy = CAREER_AUTO_REPLY[data.locale] || CAREER_AUTO_REPLY.en;
  await transporter
    .sendMail({
      from: fromAddress,
      to: safeReplyTo,
      replyTo: notifyTo,
      subject: replyCopy.subject,
      text: `${replyCopy.body}\n\nRef: ${data.applicationId || '-'}\nPosition: ${safeRole}`,
    })
    .catch(() => {
      // Non-fatal auto-reply failure
    });

  return { sent: true };
}

const TRANSLATION_SYSTEM_PROMPT = `You are a technical heavy-lifting and crane engineering translator for Specialized Contracting - CRANES (The Specialized Contracting Company "CRANES" — المقاولات التخصصية - كرينز).
Translate the provided source text accurately across Arabic (ar), English (en), and Simplified Chinese (zh), preserving formatting (such as Markdown headings or bullet lists if present).

STRICT TERMINOLOGY GLOSSARY:
- Arabic technical terms:
  - crane / cranes -> ونش / أوناش
  - crawler crane -> ونش زاحف
  - all-terrain crane -> ونش جميع التضاريس
  - lattice boom crane -> ونش بذراع شبكي
  - truck-mounted crane -> ونش محمول على شاحنة
  - rough terrain crane -> ونش للطرق الوعرة
  - lift planning -> تخطيط الرفع
- Simplified Chinese technical terms:
  - crane rental -> 起重机租赁
  - crane sales -> 起重机销售
  - crawler crane -> 履带式起重机
  - all-terrain crane -> 全地形起重机
  - lattice boom crane -> 格构臂起重机
  - truck-mounted crane -> 汽车起重机
  - rough terrain crane -> 越野轮胎式起重机
  - lift planning -> 吊装方案
  - nuclear power plant -> 核电站
  - wastewater station -> 污水处理/排水泵站
  - Egypt -> 埃及
  - Cairo -> 开罗

MANDATORY NON-TRANSLATION RULES:
1. NEVER translate or alter manufacturer brand names: DEMAG, LIEBHERR, GROVE, HITACHI, KRUPP, Sumitomo, GOTTWALD.
2. NEVER translate model numbers (e.g., CC 2800-1, LTM 1500, AC 500-2), ISO codes (ISO 9001:2015, ISO 14001:2015, ISO 45001:2018), phone numbers, URLs, or email addresses.
3. ALWAYS use Western ASCII digits (0-9) in all three languages including Arabic.
4. Keep the original source language text unchanged for the source language key unless fixing spacing, and provide accurate draft translations for all missing or target languages.`;

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(
    express.json({
      limit: '128kb',
      verify: (req, _res, buf) => {
        if (req.url && req.url.startsWith('/api/webhooks/sanity')) {
          (req as RawBodyRequest).rawBody = Buffer.from(buf);
        }
      },
    })
  );

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl =
      process.env.SITE_URL?.trim().replace(/\/+$/, '') ||
      `${req.protocol}://${req.get('host') || 'egyptcranes.com'}`;
    res.type('text/plain; charset=utf-8');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl =
      process.env.SITE_URL?.trim().replace(/\/+$/, '') ||
      `${req.protocol}://${req.get('host') || 'egyptcranes.com'}`;
    const locales = ['ar', 'en', 'zh'] as const;
    const staticRoutes = [
      '',
      '/about',
      '/fleet',
      '/services',
      '/projects',
      '/sheq',
      '/media',
      '/blog',
      '/careers',
      '/contact',
    ];

    let articleSlugs: string[] = [];
    try {
      const seedPath = path.resolve(__dirname, 'src/data/content.seed.json');
      const seedRaw = JSON.parse(fs.readFileSync(seedPath, 'utf8')) as {
        articles?: { slug?: string }[];
      };
      articleSlugs = (seedRaw.articles ?? [])
        .map((a) => (typeof a.slug === 'string' ? a.slug.trim() : ''))
        .filter((s) => /^[a-zA-Z0-9_-]+$/.test(s))
        .map((s) => `/blog/${s}`);
    } catch {
      articleSlugs = [];
    }

    const allSubPaths = [...staticRoutes, ...articleSlugs];
    const urlEntries: string[] = [];

    for (const subPath of allSubPaths) {
      for (const locale of locales) {
        const loc = `${baseUrl}/${locale}${subPath}`;
        const alternates = locales
          .map(
            (altLang) =>
              `    <xhtml:link rel="alternate" hreflang="${altLang}" href="${escapeHtml(
                `${baseUrl}/${altLang}${subPath}`
              )}" />`
          )
          .join('\n');
        const xDefault = `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeHtml(
          `${baseUrl}/ar${subPath}`
        )}" />`;
        urlEntries.push(
          [
            '  <url>',
            `    <loc>${escapeHtml(loc)}</loc>`,
            alternates,
            xDefault,
            `    <changefreq>${subPath === '' ? 'weekly' : 'monthly'}</changefreq>`,
            `    <priority>${subPath === '' ? '1.0' : '0.8'}</priority>`,
            '  </url>',
          ].join('\n')
        );
      }
    }

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
      ...urlEntries,
      '</urlset>',
      '',
    ].join('\n');

    res.type('application/xml; charset=utf-8');
    res.send(xml);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/firebase/health', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (
      isRateLimited(
        clientIp,
        firebaseHealthBuckets,
        FIREBASE_HEALTH_WINDOW_MS,
        FIREBASE_HEALTH_MAX_REQUESTS
      )
    ) {
      res.status(429).json({ ok: false, error: 'rate_limited' });
      return;
    }

    if (!FIREBASE_PROJECT_ID || !FIREBASE_API_KEY) {
      res.status(500).json({ ok: false, configError: true });
      return;
    }

    const targetDb = FIREBASE_DB_ID || '(default)';
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIREBASE_PROJECT_ID
    )}/databases/${encodeURIComponent(
      targetDb
    )}/documents:runQuery?key=${encodeURIComponent(FIREBASE_API_KEY)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(url, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'fleet' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'translationStatus' },
                op: 'EQUAL',
                value: { stringValue: 'reviewed' },
              },
            },
            limit: 1,
          },
        }),
        signal: controller.signal,
      });

      if (response.ok) {
        res.json({ ok: true, reachable: true });
        return;
      }

      const text = await response.text().catch(() => '');
      if (
        response.status === 403 &&
        text.includes('PERMISSION_DENIED') &&
        !text.includes('API_KEY_INVALID')
      ) {
        res.json({ ok: true, reachable: true });
        return;
      }

      res.json({ ok: false, configError: true, status: response.status });
    } catch {
      res.json({ ok: false, unreachable: true });
    } finally {
      clearTimeout(timer);
    }
  });

  app.post('/api/admin/translate', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization ?? '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    if (!token) {
      res.status(401).json({ ok: false, error: 'missing_auth_token' });
      return;
    }

    let verified: VerifiedFirebaseToken | null = null;
    try {
      verified = await verifyFirebaseIdToken(token);
    } catch {
      res.status(503).json({ ok: false, error: 'auth_verification_unavailable' });
      return;
    }
    if (!verified) {
      res.status(401).json({ ok: false, error: 'invalid_auth_token' });
      return;
    }

    const isAdmin = await isCallerAllowlistedAdmin(token, verified);
    if (!isAdmin) {
      res.status(403).json({ ok: false, error: 'forbidden' });
      return;
    }

    const rateKey = `${verified.uid}:${req.ip || 'unknown'}`;
    if (
      isRateLimited(
        rateKey,
        translateBuckets,
        TRANSLATE_WINDOW_MS,
        TRANSLATE_MAX_REQUESTS
      )
    ) {
      res.status(429).json({ ok: false, error: 'rate_limited' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({ ok: false, error: 'gemini_not_configured' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawSource = safeStr(body.sourceLang, 5);
    const sourceLang: 'ar' | 'en' | 'zh' =
      rawSource === 'ar' || rawSource === 'zh' ? rawSource : 'en';
    const rawText = (body.textByLang ?? {}) as Record<string, unknown>;
    const sourceText = safeStr(rawText[sourceLang], 15000);
    const contextHint = safeStr(body.context, 240);

    if (!sourceText) {
      res.status(400).json({ ok: false, error: 'empty_source_text' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          `Source language: ${sourceLang}`,
          contextHint ? `Field context: ${contextHint}` : '',
          `Source content:\n${sourceText}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        config: {
          systemInstruction: TRANSLATION_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ar: { type: Type.STRING, description: 'Arabic translation' },
              en: { type: Type.STRING, description: 'English translation' },
              zh: {
                type: Type.STRING,
                description: 'Simplified Chinese translation',
              },
            },
            required: ['ar', 'en', 'zh'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}') as {
        ar?: string;
        en?: string;
        zh?: string;
      };

      res.json({
        ok: true,
        translations: {
          ar: sourceLang === 'ar' ? sourceText : String(parsed.ar ?? '').trim(),
          en: sourceLang === 'en' ? sourceText : String(parsed.en ?? '').trim(),
          zh: sourceLang === 'zh' ? sourceText : String(parsed.zh ?? '').trim(),
        },
        note: 'draft_only',
      });
    } catch (error) {
      console.error(
        '[admin/translate] AI translation error:',
        error instanceof Error ? error.message : 'Unknown error'
      );
      res.status(502).json({ ok: false, error: 'translation_failed' });
    }
  });

  app.post('/api/bookings/notify', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'rate_limited' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const honeypot = safeStr(body.honeypot, 100);
    if (honeypot.length > 0) {
      res.status(400).json({ ok: false, error: 'rejected' });
      return;
    }

    const fullName = safeStr(body.fullName, 150);
    const email = safeStr(body.email, 200);
    const phone = safeStr(body.phone, 40);
    const company = safeStr(body.company, 150);
    const craneId = safeStr(body.craneId, 128);
    const craneLabel = safeStr(body.craneLabel, 200);
    const projectLocation = safeStr(body.projectLocation, 250);
    const startDate = safeStr(body.startDate, 40);
    const rentalDuration = safeStr(body.rentalDuration, 80);
    const maxLiftWeight = safeStr(body.maxLiftWeight, 40);
    const maxLiftHeight = safeStr(body.maxLiftHeight, 40);
    const additionalDetails = safeStr(body.additionalDetails, 2000);
    const bookingId = safeStr(body.bookingId, 128);
    const rawLocale = safeStr(body.locale, 5);
    const locale: 'ar' | 'en' | 'zh' =
      rawLocale === 'ar' || rawLocale === 'zh' ? rawLocale : 'en';

    if (
      fullName.length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      phone.length < 5 ||
      !/^[a-zA-Z0-9_\-]+$/.test(craneId) ||
      projectLocation.length < 2 ||
      startDate.length < 4
    ) {
      res.status(400).json({ ok: false, error: 'invalid_payload' });
      return;
    }

    try {
      const result = await sendBookingEmail({
        bookingId,
        fullName,
        email,
        phone,
        company,
        craneId,
        craneLabel,
        projectLocation,
        startDate,
        rentalDuration,
        maxLiftWeight,
        maxLiftHeight,
        additionalDetails,
        locale,
      });

      res.json({
        ok: true,
        emailSent: result.sent,
        ...(result.reason ? { reason: result.reason } : {}),
      });
    } catch (error) {
      console.error(
        '[bookings/notify] Failed to send email notification:',
        error instanceof Error ? error.message : 'Unknown error'
      );
      res.status(502).json({
        ok: false,
        emailSent: false,
        reason: 'smtp_delivery_failed',
      });
    }
  });

  app.post('/api/careers/notify', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'rate_limited' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const honeypot = safeStr(body.honeypot, 100);
    if (honeypot.length > 0) {
      res.status(400).json({ ok: false, error: 'rejected' });
      return;
    }

    const applicationId = safeStr(body.applicationId, 128);
    const fullName = safeStr(body.fullName, 150);
    const email = safeStr(body.email, 200);
    const phone = safeStr(body.phone, 40);
    const roleTitle = safeStr(body.roleTitle, 200);
    const experienceYears = safeStr(body.experienceYears, 40);
    const city = safeStr(body.city, 120);
    const portfolioUrl = sanitizeSafeHttpUrl(safeStr(body.portfolioUrl, 500));
    const coverNote = safeStr(body.coverNote, 2000);
    const cvFileName = safeStr(body.cvFileName, 250);
    const cvFileSize = Math.max(
      0,
      Math.min(10485760, Number(body.cvFileSize) || 0)
    );
    const driveFolderUrl = sanitizeSafeHttpUrl(safeStr(body.driveFolderUrl, 600));
    const driveFileUrl = sanitizeSafeHttpUrl(safeStr(body.driveFileUrl, 600));
    const rawLocale = safeStr(body.locale, 5);
    const locale: 'ar' | 'en' | 'zh' =
      rawLocale === 'ar' || rawLocale === 'zh' ? rawLocale : 'en';

    if (
      fullName.length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      phone.length < 5 ||
      roleTitle.length < 2 ||
      cvFileName.length < 1
    ) {
      res.status(400).json({ ok: false, error: 'invalid_payload' });
      return;
    }

    try {
      const result = await sendCareerEmail({
        applicationId,
        fullName,
        email,
        phone,
        roleTitle,
        experienceYears,
        city,
        portfolioUrl,
        coverNote,
        cvFileName,
        cvFileSize,
        driveFolderUrl,
        driveFileUrl,
        locale,
      });

      res.json({
        ok: true,
        emailSent: result.sent,
        ...(result.reason ? { reason: result.reason } : {}),
      });
    } catch (error) {
      console.error(
        '[careers/notify] Failed to send email notification:',
        error instanceof Error ? error.message : 'Unknown error'
      );
      res.status(502).json({
        ok: false,
        emailSent: false,
        reason: 'smtp_delivery_failed',
      });
    }
  });

  async function requireAdmin(
    req: Request,
    res: Response
  ): Promise<{ verified: VerifiedFirebaseToken } | null> {
    const authHeader = req.headers.authorization ?? '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    if (!token) {
      res.status(401).json({ ok: false, error: 'missing_auth_token' });
      return null;
    }

    let verified: VerifiedFirebaseToken | null = null;
    try {
      verified = await verifyFirebaseIdToken(token);
    } catch {
      res.status(503).json({ ok: false, error: 'auth_verification_unavailable' });
      return null;
    }
    if (!verified) {
      res.status(401).json({ ok: false, error: 'invalid_auth_token' });
      return null;
    }

    const isAdmin = await isCallerAllowlistedAdmin(token, verified);
    if (!isAdmin) {
      res.status(403).json({ ok: false, error: 'forbidden' });
      return null;
    }

    const rateKey = `${verified.uid}:${req.ip || 'unknown'}`;
    if (
      isRateLimited(
        rateKey,
        sanityAdminBuckets,
        SANITY_ADMIN_WINDOW_MS,
        SANITY_ADMIN_MAX_REQUESTS
      )
    ) {
      res.status(429).json({ ok: false, error: 'rate_limited' });
      return null;
    }

    return { verified };
  }

  app.post('/api/webhooks/sanity', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (
      isRateLimited(
        clientIp,
        sanityWebhookBuckets,
        SANITY_WEBHOOK_WINDOW_MS,
        SANITY_WEBHOOK_MAX_REQUESTS
      )
    ) {
      res.status(429).json({ ok: false, error: 'rate_limited' });
      return;
    }

    const webhookSecret = process.env.SANITY_WEBHOOK_SECRET?.trim() ?? '';
    if (!webhookSecret) {
      res
        .status(503)
        .json({ ok: false, error: 'sanity_webhook_secret_not_configured' });
      return;
    }

    const rawBody = (req as RawBodyRequest).rawBody;
    if (!rawBody || rawBody.length === 0) {
      res.status(400).json({ ok: false, error: 'missing_raw_body' });
      return;
    }

    const sigHeader = req.header('sanity-webhook-signature');
    const verification = verifySanitySignature(rawBody, sigHeader, webhookSecret);
    if (!verification.valid) {
      res.status(401).json({
        ok: false,
        error: verification.reason || 'invalid_signature',
      });
      return;
    }

    const mapped = mapSanityPayloadToSyncEvent({
      body: req.body,
      operationHeader: req.header('sanity-operation'),
      signatureVerified: true,
      source: 'webhook',
    });
    if (!mapped.ok) {
      res.status(400).json({ ok: false, error: mapped.error });
      return;
    }

    const saved = addSyncEvent(mapped.event);
    res.status(202).json({
      ok: true,
      eventId: saved.id,
      entity: saved.entity,
      operation: saved.operation,
      targetDocId: saved.targetDocId,
      status: saved.status,
    });
  });

  app.get('/api/admin/sanity-sync/events', async (req: Request, res: Response) => {
    const authCtx = await requireAdmin(req, res);
    if (!authCtx) return;

    const configured = Boolean(process.env.SANITY_WEBHOOK_SECRET?.trim());
    res.json({
      ok: true,
      configured,
      projectId: SANITY_PROJECT_ID,
      dataset: SANITY_DATASET,
      webhookPath: '/api/webhooks/sanity',
      events: listSyncEvents(),
      stats: getSyncStats(),
    });
  });

  app.post(
    '/api/admin/sanity-sync/events/:id/status',
    async (req: Request, res: Response) => {
      const authCtx = await requireAdmin(req, res);
      if (!authCtx) return;

      const id = safeStr(req.params.id, 80);
      if (!/^syn_[a-zA-Z0-9_]+$/.test(id)) {
        res.status(400).json({ ok: false, error: 'invalid_event_id' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawStatus = safeStr(body.status, 20);
      if (
        rawStatus !== 'pending' &&
        rawStatus !== 'synced' &&
        rawStatus !== 'failed' &&
        rawStatus !== 'dismissed'
      ) {
        res.status(400).json({ ok: false, error: 'invalid_status' });
        return;
      }

      const updated = updateSyncEventStatus(id, {
        status: rawStatus as SanitySyncStatus,
        error: safeStr(body.error, 400),
        syncedByEmail: authCtx.verified.email ?? '',
      });
      if (!updated) {
        res.status(404).json({ ok: false, error: 'event_not_found' });
        return;
      }

      res.json({ ok: true, event: updated, stats: getSyncStats() });
    }
  );

  app.post('/api/admin/sanity-sync/test', async (req: Request, res: Response) => {
    const authCtx = await requireAdmin(req, res);
    if (!authCtx) return;

    const body = (req.body ?? {}) as Record<string, unknown>;
    const entity: SanitySyncEntity =
      body.entity === 'fleet' ? 'fleet' : 'project';
    const rawOp = safeStr(body.operation, 20).toLowerCase();
    const operation: SanitySyncOperation =
      rawOp === 'update' || rawOp === 'delete' ? rawOp : 'create';

    const event = createSampleTestEvent(entity, operation);
    res.status(201).json({ ok: true, event, stats: getSyncStats() });
  });

  app.post(
    '/api/admin/sanity-sync/clear-resolved',
    async (req: Request, res: Response) => {
      const authCtx = await requireAdmin(req, res);
      if (!authCtx) return;

      const removed = clearResolvedSyncEvents();
      res.json({ ok: true, removed, stats: getSyncStats() });
    }
  );

  app.delete(
    '/api/admin/sanity-sync/events/:id',
    async (req: Request, res: Response) => {
      const authCtx = await requireAdmin(req, res);
      if (!authCtx) return;

      const id = safeStr(req.params.id, 80);
      if (!/^syn_[a-zA-Z0-9_]+$/.test(id)) {
        res.status(400).json({ ok: false, error: 'invalid_event_id' });
        return;
      }

      const deleted = deleteSyncEvent(id);
      if (!deleted) {
        res.status(404).json({ ok: false, error: 'event_not_found' });
        return;
      }

      res.json({ ok: true, stats: getSyncStats() });
    }
  );

  app.get('/api/admin/cloudsql/status', async (req: Request, res: Response) => {
    const authCtx = await requireAdmin(req, res);
    if (!authCtx) return;

    try {
      await getOrCreateUser(authCtx.verified.uid, authCtx.verified.email ?? '');
      const counts = await getCloudSqlCounts();
      res.json({ ok: true, counts });
    } catch (error: unknown) {
      console.error('Failed to read Cloud SQL status:', error);
      const message =
        error instanceof Error ? error.message : 'Database query failed.';
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.post('/api/admin/cloudsql/migrate', async (req: Request, res: Response) => {
    const authCtx = await requireAdmin(req, res);
    if (!authCtx) return;

    try {
      await getOrCreateUser(authCtx.verified.uid, authCtx.verified.email ?? '');
      const migrated = await migrateSeedDataToPostgres();
      const counts = await getCloudSqlCounts();
      res.json({ ok: true, migrated, counts });
    } catch (error: unknown) {
      console.error('Failed to migrate data to Cloud SQL:', error);
      const message =
        error instanceof Error ? error.message : 'Database migration failed.';
      res.status(500).json({ ok: false, error: message });
    }
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'not_found' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Specialized Contracting - CRANES server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
