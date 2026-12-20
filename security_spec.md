# Security Specification — Egypt Cranes

## 1. Data Invariants
1. All document IDs (`fleetId`, `categoryId`, `sectorId`, `projectId`, `serviceId`, `galleryId`, `articleId`, `testimonialId`, `faqId`, `bookingId`, `settingId`, `mediaId`, `logId`, `adminId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
2. Publicly listed content (`fleet_categories`, `fleet`, `sectors`, `projects`, `services`, `gallery`, `articles`, `testimonials`, `faqs`) must only return documents where `translationStatus == 'reviewed'` (and `published == true` for articles). Drafts (`translationStatus == 'draft'`) are never exposed to unauthenticated users.
3. Public site metadata (`/settings/public`) is readable by single-document `get` only when `isPublic == true`; listing `/settings` is restricted strictly to verified administrators.
4. Booking requests (`/bookings/{bookingId}`) can be created publicly with strict key/type/length validation, `status == 'new'`, and `createdAt == request.time`. Reading, updating (`status` in `new | contacted | closed`), or deleting bookings is restricted exclusively to verified administrators (PII protection).
5. Admin privileges cannot be self-assigned. Only verified administrators (`admins` allowlist or bootstrapped verified admin email `ashraf.soliman974@gmail.com`) can modify CMS content, media assets, or admin records.
6. Audit log entries (`/audit_logs/{logId}`) are append-only by verified administrators (`actorUid == request.auth.uid`, `createdAt == request.time`) and cannot be edited or deleted once written.
7. Every string field enforces `.size()` limits and strict `hasAll` / `hasOnly` key allowlists on `create` and `affectedKeys().hasOnly(...)` on `update`.
8. Firebase Storage objects under public media prefixes are publicly readable; uploads, overwrites, and deletes are restricted to verified administrators with image MIME type and 10 MB size bounds.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Shadow field injection on `/bookings` create (`{ ...validBooking, isAdmin: true }`).
2. Oversized string DoS on `/bookings` create (`fullName` > 150 chars or `additionalDetails` > 2000 chars).
3. Spoofed server timestamp on `/bookings` create (`createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`).
4. Forged initial booking status (`status: "contacted"` instead of `"new"`).
5. Unauthenticated `get` or `list` on `/bookings` (PII exfiltration attempt).
6. Authenticated non-admin `list` on `/bookings` or `/audit_logs`.
7. Unverified email admin spoof (`email: "ashraf.soliman974@gmail.com"`, `email_verified: false`).
8. Non-admin write to `/fleet/{id}`, `/services/{id}`, `/faqs/{id}`, `/media_assets/{id}`, or `/projects/{id}`.
9. Self-escalation write to `/admins/{uid}` by a regular authenticated user.
10. Public `get` of a draft document (`translationStatus: "draft"`) in `/articles` or `/projects`.
11. ID poisoning with oversized path ID (`1500` chars) on `/fleet/{longId}`.
12. Tampering with `/audit_logs/{id}` via `update` or `delete`, or spoofing another `actorUid` on `create`.
