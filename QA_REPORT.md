# Floraverse — Production QA & Security Audit Report

**Audit Date:** December 24, 2026  
**Release Gate Classification:** **READY WITH CONDITIONS** *(all automated code, build, security, and UI checks pass; a few external console/legal/secret-rotation actions remain before public launch)*

---

## 1. Summary of Architecture Inspected
- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, lazy-loaded Three.js / `@react-three/fiber` procedural 3D viewer, `d3-geo` + `world-atlas` SVG world map.
- **Backend:** Node.js v22.24.0 + Express 4 (`server.ts`, runs natively via `node server.ts`).
- **Authentication & Database:** Firebase Authentication (Google Sign-In + Email/Password UI) and Cloud Firestore (`ai-studio-89bb7b91-d41b-4b73-88d9-440b03a08ee1` in project `gen-lang-client-0241365426`).
- **File Storage:** Server-side **Supabase Storage** integration (`POST /api/uploads/photo`, `POST /api/uploads/model`) verified active (`storageProvider: "supabase"`). Firebase Storage rules (`storage.rules`) remain in repo for Blaze-plan fallback.
- **Botanical Data:** Public read-only World Flora Online (WFO) & GBIF integrations; pre-indexed `data/species.json` with **523** accepted Angiosperms (zero API keys required for public data).
- **Visual Theme Note:** Preserved the active warm botanical light/dark theme (`#faf8f4` / `#0f1311`, `#1f4e3d` / `#79b89f`) with the light green (`#4ADE80`) and dark bold gold (`#FFD700` / `#FFB800`) cursor spotlight. The earlier React Bits / purple-blue Aurora background was previously reverted at user request and was intentionally **not** re-added.

---

## 2. Actual Test Results

### Automated Checks
| Check | Result | Details |
|---|---|---|
| TypeScript (`npm run lint`) | **PASS** | `tsc --noEmit` — 0 errors |
| Production build (`npm run build`) | **PASS** | Built in `1.81s` (`dist/index.html` 2.55 kB gzip 0.94 kB; CSS 44.30 kB gzip 8.71 kB; lazy `Flower3D` 1,136.04 kB gzip 307.96 kB; main bundle 1,491.83 kB gzip 430.48 kB) |
| Node native TS compatibility | **PASS** | Node v22.24.0 imports all `server/*.ts` modules cleanly without `tsx` |
| Unit tests (`tsx --test`) | **PASS** | **39/39 passed** across 7 test suites (`botanicalUtils`, `security`, `supabaseStorage`, `catalog`, `validation`, `rbac`, `flowerSpecs`) |
| Firestore rules lint | **PASS** | `npx eslint firestore.rules` — 0 errors |
| Secret scan | **PASS** | 0 real keys or private tokens found in repo source files |

### Live Server & API Verification (`127.0.0.1:3000`)
- `GET /api/health` -> **200** `{"ok":true,"indexedSpecies":523,"syncRunning":false,"storageProvider":"supabase"}`
- `GET /api/uploads/status` -> **200** `{"provider":"supabase","configured":true}`
- `POST /api/uploads/photo` (unauthenticated) -> **401**
- `POST /api/uploads/model` (unauthenticated) -> **401**
- `GET /api/does-not-exist` -> **404** JSON (`{"error":"API endpoint not found."}`)
- **11/11** negative auth tests on `/api/admin/*` routes returned **401**
- `GET /robots.txt` -> **200** `text/plain` (disallows `/admin`, `/profile`, `/login`, `/api/`)
- `GET /sitemap.xml` -> **200** `application/xml` (**530** URLs: 7 public pages + 523 species pages)
- `GET /favicon.svg` -> **200** `image/svg+xml`
- Security headers confirmed: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-DNS-Prefetch-Control: off`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`; `X-Powered-By` removed; `Strict-Transport-Security` enabled when `NODE_ENV=production`.

### Live Browser Checks (Headless Chromium via Playwright CLI)
- **Console errors:** **0** across verified routes (`/`, `/species/nelumbo-nucifera`, `/submit`, `/login`, `/does-not-exist`, `/privacy`, `/terms`, `/contact`). One harmless deprecation warning from Three.js (`THREE.Clock` -> `THREE.Timer`) on 3D pages.
- **Responsive overflow:** **0** horizontal overflow across 10 tested widths (`320px` through `1920px`).
- **Legal/SEO DOM checks:** Confirmed dynamic `<title>`, `<h1>`, `<link rel="canonical">`, `og:url`, and `application/ld+json` structured data.
- **Modal keyboard support:** Confirmed `Escape` closes the Sign-In modal and admin confirmation dialogs.
- **Dataset integrity:** 523 species, 59 countries, 129 families, 411 genera, 6 inhabited continents, 0 duplicates, 0 missing/non-HTTPS photos, 0 missing attributions, 0 invalid coordinates, 10 3D models. (15/15 sampled photo URLs returned HTTP 200; 86 species have no summary description and are left honestly empty.)

---

## 3. Bugs Discovered & Fixed
1. **API 404 fallback:** Unknown `/api/*` routes returned `200 text/html`. Fixed with a dedicated JSON `404` handler before SPA middleware.
2. **Missing security headers / exposed `X-Powered-By`:** Disabled `x-powered-by` and added `Permissions-Policy`, `X-DNS-Prefetch-Control`, `Cross-Origin-Opener-Policy`, `trust proxy`, and production HSTS + HTTP->HTTPS redirect behind reverse proxies.
3. **3D model URL validation:** Added `isAllowedExternalUrl()` check on `PATCH /api/admin/species/:id/model`.
4. **Supabase `sb_secret_...` 403 error:** Opaque Supabase secret keys are not JWTs; sending them in `Authorization: Bearer` triggered HTTP 403. Fixed to send `sb_secret_...` only in `apikey` (keeping `Authorization: Bearer` for legacy `eyJ...` JWT keys), added automatic S3 URL normalization, and added redacted error details.
5. **Silent Submit button UX:** Validation errors, upload errors, and success banners rendered far above the Submit button with no spinner or scroll feedback. Fixed with stage spinner (`Uploading photograph…`, `Uploading 3D model…`, `Saving submission…`), inline error/success boxes beside the button, scroll-to-error, 30s upload timeout, and photo thumbnails under **Your submissions**.
6. **Routing, 404, & SEO gaps:** Added shareable `/species/:id` URLs with browser back/forward history, custom **404** page, dynamic per-route `<title>`, canonical & `og:url` tags, SVG favicon, complete OG/Twitter metadata, JSON-LD, `/robots.txt`, and dynamic `/sitemap.xml` (530 URLs).
7. **Sample submission fallback removed:** Removed `SAMPLE_PENDING_SUBMISSIONS` fallback so users only see real Firestore submissions.
8. **Accessibility fixes:** `/login` now renders a semantic `<h1>`; `Escape` closes `AuthModal` and `ConfirmDialog`.
9. **Legal/launch pages added:** Added draft `/privacy`, `/terms`, and `/contact` pages linked from the footer.

---

## 4. Files Created / Modified
- **Created:** `server/supabaseStorage.ts`, `server/supabaseStorage.test.ts`, `public/favicon.svg`, `src/components/LegalPagesView.tsx`, `QA_REPORT.md`, `DEPLOYMENT_GUIDE.md`, `PRODUCTION_CHECKLIST.md`
- **Modified:** `server.ts`, `index.html`, `.env.example`, `src/types/flower.ts`, `src/App.tsx`, `src/lib/firebase.ts`, `src/components/SubmitFlowerView.tsx`, `src/components/AuthModal.tsx`, `src/components/Footer.tsx`, `src/components/admin/ConfirmDialog.tsx`

---

## 5. Features Not Implemented / Not Tested
- **Not implemented:** AI chatbot / AI image identification, account deletion UI, profile avatar upload, flower passport / digital garden.
- **Not tested:** Lighthouse CLI (not installed — no numeric Lighthouse score claimed), non-Chromium browsers (Firefox, Safari, Edge), physical mobile devices, and `npm audit` (no `package-lock.json` present; project uses `bun.lock`).
- **Known performance warning:** Vite reports `index` (1.49 MB raw / 430 kB gzip) and `Flower3D` (1.14 MB raw / 308 kB gzip) exceed the default 500 kB chunk warning. `Flower3D` is already lazy-loaded; further manual chunk splitting can be done post-launch if desired.
- **Manual end-to-end verified by owner:** Owner confirmed a real image upload to Supabase Storage and pending submission record in Firestore succeeded.

---

## 6. Remaining Manual Actions Before Public Launch
1. **Rotate the Supabase secret key** that was pasted into chat earlier, and update `SUPABASE_SERVICE_ROLE_KEY` in the platform Secrets panel with the newly generated key.
2. **Confirm Firebase Auth providers & authorized domains:** Ensure **Email/Password** is enabled if you want email registration active, and add your final public domain under *Authentication → Settings → Authorized domains*.
3. **Review draft legal pages:** Review `/privacy`, `/terms`, and `/contact` and update contact/jurisdiction details before public launch.
4. **Verify admin approval workflow:** Approve or delete the test pending submission inside `/admin → Submissions`.
