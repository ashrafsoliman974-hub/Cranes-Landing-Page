# Egypt Cranes (إيجيبت كرينز) — Official Website

Trilingual (`ar` RTL default, `en` LTR, `zh` Simplified Chinese LTR) full-stack web application for **Egypt Cranes — The Specialized Contracting Company "CRANES"**.

## Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, React Router v7, `react-i18next`
- **Maps**: Google Maps Platform (`@vis.gl/react-google-maps`)
- **Backend**: Node.js + Express (`server.ts`) serving Vite middleware in dev, static `dist/` in production, and `POST /api/bookings/notify`
- **Database, Auth & Media**: Firebase Authentication, Cloud Firestore, Firebase Storage
- **Email Relay**: `nodemailer` SMTP transport on the backend

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (or configure the keys in AI Studio Secrets):

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `VITE_GOOGLE_MAPS_API_KEY` | Client | Public Google Maps JavaScript API key |
| `VITE_FIREBASE_*` | Client | Optional overrides for `firebase-applet-config.json` |
| `BOOKING_NOTIFY_EMAIL` | Server | Recipient email for booking notifications (defaults to `info@egyptcranes.com`) |
| `SMTP_HOST` | Server | SMTP server hostname (e.g., `smtp.gmail.com` or your mail provider) |
| `SMTP_PORT` | Server | SMTP port (`587` STARTTLS or `465` SSL) |
| `SMTP_SECURE` | Server | `"true"` for port 465, `"false"` for port 587 |
| `SMTP_USER` | Server | SMTP username (never prefix with `VITE_`) |
| `SMTP_PASS` | Server | SMTP password / app password (never prefix with `VITE_`) |
| `SMTP_FROM` | Server | Sender address (defaults to `SMTP_USER`) |
| `SEED_ADMIN_EMAIL` | CLI Seed | Optional verified admin email for CLI seeding |
| `SEED_ADMIN_PASSWORD` | CLI Seed | Optional admin password if Email/Password Auth is enabled |

> **Security note**: Keep `SMTP_*` credentials strictly in server-side environment variables. Never expose mail secrets with `VITE_`.

### 3. Run Development Server (Port 3000)
```bash
npm run dev
```
Express starts on `http://0.0.0.0:3000` with Vite middleware mounted.

### 4. Type-Check, Build, and Run Production Server
```bash
npm run lint
npm run build
npm start
```

---

## Firebase Setup & Security Rules

1. **Firestore Configuration**: Connection settings are loaded from `firebase-applet-config.json` (or `VITE_FIREBASE_*` environment overrides).
2. **Firestore Security Rules (`firestore.rules`)**:
   - Public `get`/`list` allowed only on published/reviewed CMS collections (`fleet_categories`, `fleet`, `sectors`, `projects`, `services`, `gallery`, `articles`, `testimonials`, `faqs`) and single-doc public `get` on `settings/public`.
   - `bookings` collection is **write-only for the public** (`create` with field/length validation, `status == "new"`, and `createdAt == request.time`) and readable/updatable/deletable **only by verified administrators**.
   - Lint rules locally before deploying:
     ```bash
     npx eslint firestore.rules
     ```
3. **Firebase Storage Rules (`storage.rules`)**:
   - Public read on published media prefixes (`fleet/`, `projects/`, `gallery/`, `articles/`, `backgrounds/`, `brand/`, `public/`).
   - Admin-only writes with `image/*` MIME validation and `< 10 MB` size cap.
   - Deploy Storage rules using Firebase CLI:
     ```bash
     firebase deploy --only storage
     ```

---

## Seeding Initial Firestore Content

All public pages automatically read live reviewed content from Firestore and gracefully fall back to the local seed JSONs (`src/data/*.json`, `src/data/media.seed.ts`) when collections are empty.

To populate Firestore with the initial seed catalog:
- **Option A (CLI with Email/Password Auth enabled)**:
  Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env`, then run:
  ```bash
  npm run seed
  ```
  Pass `--overwrite` to refresh existing documents (`npm run seed -- --overwrite`).
- **Option B (Google Auth via Admin Dashboard)**:
  Call `seedFirestoreDatabase(db)` from `src/lib/seedContent.ts` while signed in as a verified administrator.

---

## Trilingual & Translation QA Workflow

- URL routes use language prefixes: `/ar/...` (RTL default), `/en/...` (LTR), `/zh/...` (Simplified Chinese LTR).
- Public translation helper `resolvePublicText()` only displays entries marked `"reviewed"`, falling back to reviewed English otherwise.
- See `TRANSLATION_REVIEW_CHECKLIST.md` for outstanding native-speaker review items.
