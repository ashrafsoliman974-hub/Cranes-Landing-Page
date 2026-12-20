# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Storage Upload Path & Access Control | `storage.rules` & `src/admin/adminService.ts` | 73 / 1450 | Client WebP uploads targeted `uploads/` which fell through to Storage deny-all, creating mismatch between client code and rules. | Medium | Fixed | Aligned client uploads to `public/` and added explicit admin-only write + `image/*` size-capped rules for `uploads/` as well. |
| Audit Trail Immutability & Schema Alignment | `src/admin/adminService.ts` & `firestore.rules` | 123 / 287 | Client audit log helper omitted required `id`, used `timestamp` instead of `createdAt`, and lacked `'translate'` in rule enum, risking silent audit drop. | Medium | Fixed | Pre-allocated document `id`, set `createdAt: serverTimestamp()`, clamped `targetId` to 150 chars, and synced `'translate'` action in rules and blueprint. |
| Booking PII Protection & Notes Update | `firestore.rules` | 373 | Public booking creation lacked explicit exclusion of admin `notes` and `updatedAt` fields, while admin status/notes updates were blocked by strict `hasOnly(['status'])`. | Medium | Fixed | Blocked `notes` and `updatedAt` on public `create`, restricted public `create` to `status == 'new'`, and permitted verified admins only to update `status`, `notes`, and `updatedAt`. |
| Admin Allowlist & Role Enforcement | `src/admin/adminService.ts` & `firestore.rules` | 1640 / 51 | `saveAdminUser` omitted immutable `uid` and `createdAt`, while rules omitted `'editor'` and `displayName`/`updatedAt`. | Medium | Fixed | Enforced `uid`, immutable `createdAt` preservation, and strict `createdAt`/`updatedAt` checks in rules alongside `'admin' | 'editor' | 'super_admin'` allowlist roles. |
| Server Security Response Headers | `server.ts` | 393 | Express did not suppress `X-Powered-By` or send baseline `X-Content-Type-Options` and `Referrer-Policy` headers. | Low | Fixed | Disabled `x-powered-by` and added `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` middleware. |
| Lightbox Focus Trap & Keyboard Listener | `src/components/template/Lightbox.tsx` | 46 | Keyboard/scroll-lock hook lacked a dependency array and focus trap, allowing keyboard Tab escape behind modal dialog. | Low | Fixed | Added full dependency array, initial close-button focus, circular `Tab`/`Shift+Tab` focus trap, and trigger focus restoration. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Server-Side AI Translation Auth | `server.ts` (`POST /api/admin/translate`) | Verifies Firebase RS256 ID token against Google public X.509 certs, checks `aud`/`iss`/`exp` and `/admins/{uid}` allowlist (401/403 on missing/forged/non-admin tokens), and enforces per-admin rate limiting (`429`). |
| Booking Notification Validation & Anti-Spam | `server.ts` (`POST /api/bookings/notify`) & `src/components/BookingForm.tsx` | Enforces honeypot rejection (`400`), strict regex/length validation, HTML escaping + CRLF header stripping, 60-second client cooldown, and IP-based sliding-window rate limiting (`429` after 5 requests / 10 min). |
| Public Booking PII Isolation | `firestore.rules` (`match /bookings/{bookingId}`) | Public users have write-only `create` with `status == 'new'` and `createdAt == request.time`; all `get`, `list`, `update`, and `delete` operations require verified admin membership. |
| API Keys & Environment Secrets | `.env.example`, `server.ts`, `src/lib/firebase.ts` | `GEMINI_API_KEY` and SMTP credentials stay strictly server-side in `process.env`; client code only loads public Firebase web config and browser-restricted Google Maps public key. |
| Safe Rendering (No Raw HTML Injection) | `src/components/RichTextView.tsx` | Parses Markdown-style headings, lists, and paragraphs into React text nodes without raw HTML injection; validates `https://` links only. |
| Dependency Vulnerability Scan | `package.json`, `bun.lock` | `bun audit` found zero direct vulnerabilities (only 2 indirect transitive advisories inside `@grpc/grpc-js@1.9.16` under `@firebase/firestore`, which is gRPC/Node-only and unused in browser bundle or Express handlers). |

---

## PoC Verification

### Unauthenticated / Forged Token Access on `/api/admin/translate`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Access Control on Privileged AI Endpoint |
| Impact | High |
| Affected File | `server.ts:399-425` |
| Test Scenario | Send `POST /api/admin/translate` with (a) no `Authorization` header and (b) a forged `Bearer forged.invalid.jwt` token. |

#### How It Was Fixed
The endpoint extracts the Bearer token, cryptographically verifies the RS256 JWT signature against Google Secure Token public X.509 certificates, checks `aud`, `iss`, and `exp`, and verifies the caller is either the bootstrapped verified admin or listed in `/admins/{uid}` before reading `GEMINI_API_KEY`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/admin/translate` arrives at `server.ts:400` without a valid Bearer token or with `forged.invalid.jwt`. | Token check or `verifyFirebaseIdToken(token)` executes. |
| 2 | Missing header hits `if (!token)` (`server.ts:404`); malformed/forged JWT fails signature/JSON decode at `server.ts:94-110` returning `null`. | HTTP `401` `{ ok: false, error: "missing_auth_token" \| "invalid_auth_token" }` returned immediately. |
| 3 | Even for a valid non-admin Firebase token, `isCallerAllowlistedAdmin()` checks Firestore `/admins/{uid}` (`server.ts:133-155`). | HTTP `403` `{ ok: false, error: "forbidden" }` returned before Gemini SDK is ever called. |

#### Conclusion
**Fix Verified** — Unauthenticated, forged, and non-admin callers cannot invoke Gemini translations or trigger API quota usage.

---

### Automated Spam / Rate-Limit Bypass & Injection on `/api/bookings/notify`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Rate Limit / Input & Header Validation |
| Impact | Medium |
| Affected File | `server.ts:516-593` & `firestore.rules:371-385` |
| Test Scenario | Send (a) payload with populated `honeypot: "http://spam.example"`, (b) invalid email `"bad-email"`, and (c) 6 consecutive valid POST requests from the same IP. |

#### How It Was Fixed
`POST /api/bookings/notify` runs sliding-window IP rate limiting (`5` requests / 10 min) first, rejects non-empty honeypots with `400`, validates all required fields and lengths, strips `\r`/`\n` from email headers, and escapes HTML before SMTP relay; Firestore simultaneously blocks unauthenticated writes containing `notes` or non-`new` statuses.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request reaches `server.ts:517` `isRateLimited(clientIp)`. Requests 1–5 pass; request 6 returns `true`. | HTTP `429` `{ ok: false, error: "rate_limited" }`. |
| 2 | Non-empty `honeypot` triggers `server.ts:525` `if (honeypot.length > 0)`. | HTTP `400` `{ ok: false, error: "rejected" }`. |
| 3 | Invalid email fails `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` at `server.ts:549`. | HTTP `400` `{ ok: false, error: "invalid_payload" }`. |

#### Conclusion
**Fix Verified** — Automated bots, malformed payloads, and rapid request bursts are rejected cleanly at both API and Firestore boundaries.
