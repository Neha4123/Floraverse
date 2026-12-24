# Floraverse — Final Production Release Checklist

**Release Gate Status:** **READY WITH CONDITIONS**

| Item | Status | Notes |
|---|---|---|
| Production build | **PASS** | `npm run build` succeeded in 1.81s; `dist/` verified |
| TypeScript & tests | **PASS** | `tsc --noEmit` clean; 39/39 unit tests passing |
| Authentication | **BLOCKED (manual)** | Google Sign-In works; enable **Email/Password** in Firebase Console if desired and authorize final public domain |
| Admin security | **PASS** | Server-side verification + 11/11 negative auth tests return 401; `/admin` hidden/blocked for non-admins |
| Firestore rules | **PASS** | Default deny, owner/admin scoping, `eslint firestore.rules` clean |
| Storage rules & uploads | **READY WITH CONDITIONS** | Supabase Storage active & verified (`configured: true`, unauth returns 401, owner tested upload); **rotate previously shared secret key** before launch |
| API security | **PASS** | Rate limiting, input validation, JSON 404s, `X-Powered-By` removed, security headers active |
| Botanical data integrity | **PASS** | 523 WFO-indexed species, 0 duplicates, 0 broken sampled images, 10 3D specs |
| Responsive design | **PASS** | 0 horizontal overflow across 10 viewports (320px–1920px) |
| Accessibility | **PASS** | Semantic `<h1>` on `/login`, keyboard `Escape` on dialogs, labeled controls |
| SEO | **PASS** | Favicon, OG/Twitter tags, JSON-LD, dynamic titles/canonicals, `/robots.txt`, dynamic `/sitemap.xml` (530 URLs) |
| Performance | **PASS (with note)** | Gzipped CSS 8.7 kB; `Flower3D` lazy-split; Vite warns on chunk >500 kB; Lighthouse CLI unavailable in container |
| Privacy policy | **BLOCKED (review)** | Draft live at `/privacy` — owner must review & customize before public launch |
| Terms of service | **BLOCKED (review)** | Draft live at `/terms` — owner must review & customize before public launch |
| Contact & attribution | **PASS** | Live at `/contact` with WFO, GBIF, Wikipedia attributions & maintainer email |
| Error handling & 404 | **PASS** | ErrorBoundary, custom `/not-found` page, JSON API 404s, clear submit progress/errors |
| HTTPS | **PASS** | Reverse-proxy HTTPS redirect + HSTS enabled when `NODE_ENV=production` |
| Environment variables | **BLOCKED (manual)** | Rotate `SUPABASE_SERVICE_ROLE_KEY` in Secrets; set `APP_URL` to final production URL |
| Monitoring | **PASS** | `/api/health` endpoint ready (`ok`, `indexedSpecies`, `syncRunning`, `storageProvider`) |
| Backup and recovery | **BLOCKED (manual)** | Configure scheduled Firestore backups before scaling production traffic |
| Deployment configuration | **PASS** | Full-stack `node server.ts` verified on Node v22.24.0; `DEPLOYMENT_GUIDE.md` written |
| Public URL readiness | **READY WITH CONDITIONS** | Ready to publish via AI Studio Publish once the manual items above are completed |
