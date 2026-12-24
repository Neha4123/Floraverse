# Floraverse — Deployment & Operations Guide

## 1. Hosting Architecture
Floraverse is a **full-stack Node.js + Express + React (Vite)** application. **Do not** deploy it as a static-only site—it requires a Node.js backend to serve:
- Public botanical APIs (`/api/species`, `/api/map`, `/api/facets`, `/api/stats`, `/api/sources/wfo`)
- Protected admin APIs (`/api/admin/*`)
- Authenticated Supabase Storage upload proxy (`/api/uploads/photo`, `/api/uploads/model`)
- Dynamic `/robots.txt`, `/sitemap.xml`, health check (`/api/health`), and SPA route fallback (`/species/:id`, `/privacy`, etc.)

### Recommended Hosting Platform
1. **Google AI Studio Publish** *(simplest, matches current runtime directly — runs on Cloud Run with automatic HTTPS and secret injection).*
2. **Alternative (self-hosted — Render Blueprint included in `render.yaml`):** **Render** (or Google Cloud Run / Railway / Fly.io) running Node **20+** (22 recommended) with:
   - Build command: `npm install && npm run build` *(builds React frontend to `dist/` and compiles `server.ts` to `server.js` via `esbuild`)*
   - Start command: `npm start` *(runs `NODE_ENV=production node server.js`)*
   - Port: `PORT` env var (defaults to `3000`, bound to `0.0.0.0`)
   - Health check path: `/api/health`

*(Note: Hosting/Firebase costs depend on live traffic and active plan tiers. Firebase Spark is $0/month for Auth/Firestore free quotas; Supabase Free includes 1 GB Storage; verify current Cloud Run/Firebase/Supabase pricing pages before scaling.)*

---

## 2. Required Production Environment Variables
Configure these strictly in your hosting platform's **Secrets / Environment Variables** panel (never commit to Git or paste into client code):

| Variable | Required | Notes |
|---|---|---|
| `NODE_ENV` | Yes (prod) | Set to `production` to serve `dist/`, enable HSTS, and enforce HTTPS redirects |
| `PORT` | Optional | Defaults to `3000` (injected automatically by Cloud Run / AI Studio) |
| `APP_URL` | Recommended | Your final public `https://` URL (used by `/robots.txt` and `/sitemap.xml`) |
| `SUPABASE_URL` | For uploads | `https://cfgxijcznrcvwzdptgnb.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | For uploads | **Newly rotated** Supabase Secret key (`sb_secret_...` or legacy `service_role`) |
| `SUPABASE_STORAGE_BUCKET` | For uploads | `floraverse-uploads` (Public bucket, RLS enabled with no anon upload policy) |

Public botanical APIs (WFO and GBIF) require **no** API keys or admin credentials.

---

## 3. Firebase Production Checklist
- **Project ID:** `gen-lang-client-0241365426`
- **Firestore DB ID:** `ai-studio-89bb7b91-d41b-4b73-88d9-440b03a08ee1`
- **Authorized Domains:** Add your published custom domain under *Authentication → Settings → Authorized domains*.
- **Sign-in Methods:** Google (enabled). Enable **Email/Password** if you want email signup active.
- **Rules Deployment:** If rules change later, lint with `npx eslint firestore.rules` and deploy `firestore.rules`. (If you later upgrade Firebase to Blaze and switch from Supabase to Firebase Storage, deploy `storage.rules` as well.)

---

## 4. Deployment & Verification Steps
1. Rotate the previously chat-shared Supabase secret key and save the new key in Secrets.
2. Run locally / in CI before publishing:
   ```bash
   npm run lint
   npx eslint firestore.rules
   npx tsx --test server/*.test.ts src/**/*.test.ts
   npm run build
   ```
3. Publish via **AI Studio Publish** (or push to Cloud Run with the build/start commands above).
4. Verify live on the published HTTPS URL:
   - `GET /api/health` returns `200` with `ok: true`, `indexedSpecies: 523`, `storageProvider: "supabase"`.
   - `GET /robots.txt` and `GET /sitemap.xml` return `200`.
   - Homepage, `/encyclopedia`, `/atlas`, `/species/nelumbo-nucifera`, `/privacy`, `/terms`, `/contact`, and `/does-not-exist` (404) all load with 0 console errors.
   - Sign in with `neha.r.connect@gmail.com` -> `/admin` opens and `/admin → Submissions` works.
   - Upload a small test photo on `/submit` and confirm it saves as *Pending* and renders in Supabase Storage.

---

## 5. Logging, Backups, & Rollback
- **Monitoring / Logs:** View server logs and HTTP health checks in Cloud Run / AI Studio logs; uptime monitors should poll `GET /api/health`.
- **Database Backups:** Enable scheduled Firestore exports (or periodic Cloud Console backups) to Google Cloud Storage; back up `data/species.json` via version control / release artifacts. (Note: server audit/analytics JSON files in `data/` are ephemeral on stateless containers unless mounted to persistent storage — Firestore remains the durable system of record for users, favorites, submissions, and admin audit logs.)
- **Rollback:** In Cloud Run / AI Studio Publish, roll back immediately to the previous healthy revision/deployment. Never delete Firestore collections or Storage buckets during rollback.
