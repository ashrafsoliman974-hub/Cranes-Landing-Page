# Egypt Cranes Website — Standalone Sanity Studio

This folder contains the standalone Sanity Studio configuration for:

- **Project ID:** `3l3n1035`
- **Dataset:** `production`

## Recommended Local Folder Layout

When working outside this workspace, move this folder up one level so it sits as a sibling beside your application folder:

```text
parent-folder/
├── your-existing-app/              # This Vite + React + Express app
└── studio-egypt-cranes-website/    # Move this folder here
```

## Run Locally

```bash
cd studio-egypt-cranes-website
npm install
npm run dev
```

## Webhook Sync Setup

In Sanity Manage (`https://www.sanity.io/manage/project/3l3n1035/api#webhooks`), create a webhook pointing to your deployed app:

- **URL:** `https://<your-app-origin>/api/webhooks/sanity`
- **Dataset:** `production`
- **Trigger on:** Create, Update, Delete
- **Filter (GROQ):** `_type in ["project", "fleetItem", "fleet", "crane"]`
- **Secret:** Match the server-side `SANITY_WEBHOOK_SECRET` environment variable in your app.
- **Projection (optional, includes image asset URLs):**

```groq
{
  ...,
  "imageUrl": coalesce(imageUrl, mainImage.asset->url),
  "galleryUrls": coalesce(galleryUrls, [])
}
```
