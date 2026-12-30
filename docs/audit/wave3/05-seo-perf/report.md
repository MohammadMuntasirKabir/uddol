# W3-05 — SEO + web performance cross-review (wave 3)

**Role:** `seo-perf-review` · **Date:** 2026-12-30 · **Target:** production build at `http://localhost:3200` (HEAD `d031037`, `NEXT_PUBLIC_SITE_URL` unset → intentionally non-indexable), FastAPI live mode at `http://127.0.0.1:8000`. Read-only: no rebuilds, no server restarts, no source edits (only `docs/audit/wave3/05-seo-perf/` + `docs/audit/scratch/wave3-seo-perf/` written).

---

## 0. Executive summary

**No P0 or P1 issues.** Every wave-1 SEO P1 (SEO-01…07) and every wave-1 performance P1 (PERF-01…03) is **verified fixed** on the integrated production build; the indexable-path harness confirms canonical/robots/sitemap/noindex logic is correct when `NEXT_PUBLIC_SITE_URL` is set at build time.

**9 findings: 0 P0, 0 P1, 5 P2, 4 P3** (`findings.json`). The P2s are five wave-1 P2 items that remain (PERF-04/05/06/07/11), one of which (PERF-04 family) now also affects `/auth/signup` as a **new CLS regression (0.0941 mobile)**. The P3s are one new 404 metadata defect (duplicate robots meta / `og:url=/404`), three minor remaining SEO/perf items, and the unchanged header placeholder shift.

Top must-fix: **SEP-03** — auth availability notices are still inserted after a client `/api/meta` fetch (login mobile LCP 1,840 ms + CLS 0.0875; signup CLS 0.0941 vs 0 in wave 1). Then SEP-01 (duplicate header RSC prefetches, 15/7), SEP-02 (italic font preload/fetch 15,984 B everywhere), SEP-04 (empty SSR dates), SEP-05 (home catalog waterfall).

Measured metrics (cold context, single run; desktop 1440×900 unthrottled; mobile 390×844 DSF2, 1.6 Mbps/750 kbps/150 ms RTT, CPU 4×; transfer excludes HTML):

| Page | Profile | TTFB ms | FCP ms | LCP ms (element) | CLS | TBT ms | Transfer KB | JS KB | CSS KB | Fonts KB | DOM |
|---|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|
| `/` | desktop | 3 | 80 | 80 (H1) | 0.0004 | 0 | 291.3 | 187.0 | 16.3 | 56.2 | 536 |
| `/flights/search?…DAC→CXB` | desktop | 11 | 68 | 68 (H1) | 0.0004 | 0 | 309.4 | 205.1 | 16.3 | 56.2 | 611 |
| `/flights/book` (reload w/ selection) | desktop | 3 | 36 | 56 (DIV notice) | 0.0004 | 0 | — | — | — | — | 255 |
| `/auth/signup` | desktop | 2 | 52 | 52 (P) | **0.0247** | 0 | 262.5 | 180.5 | 16.3 | 56.2 | 285 |
| `/offers` | desktop | 2 | 40 | 40 (H1) | 0.0004 | 0 | 291.3 | 187.0 | 16.3 | 56.2 | 216 |
| `/` | mobile | 151 | 924 | 924 (P blurb) | 0 | 116 | 258.2 | 180.5 | 16.3 | 56.2 | 535 |
| `/flights/search?…DAC→CXB` | mobile | 151 | 944 | 944 (P sample banner) | 0 | 42 | 243.8 | 170.7 | 16.3 | 56.2 | 605 |
| `/flights/book` (reload w/ selection) | mobile | 151 | 232 | no entry* | 0 | 0 | 21.1 (warm) | — | — | — | 249 |
| `/auth/signup` | mobile | 151 | 908 | 908 (P) | **0.0941** | 39 | 262.5 | 180.5 | 16.3 | 56.2 | 285 |
| `/offers` | mobile | 151 | 904 | 904 (P) | 0 | 44 | 225.6 | 152.6 | 16.3 | 56.2 | 210 |

\* Mobile `/flights/book` warm reload reported FCP 232 ms and CLS 0; no LCP entry was captured by the observer on that reload (noted as a measurement gap, not a failure). TBT = Σ(max(0, longtask − 50 ms)) computed from `PerformanceObserver('longtask')`; 0 console errors, 0 page errors, 0 failed requests on every measured page.

---

## 1. Technical SEO — verified state

### 1.1 Sweep of all 17 routes (+ `/flights/search` without params)

Script: `docs/audit/scratch/wave3-seo-perf/seo_sweep.mjs` → `seo_sweep.json` (raw HTML via `fetch` on `:3200`).

| Check | Result |
|---|---|
| Status / routing | 16 content routes 200; `/does-not-exist-w3-05` → **404**; `/robots.txt` 200 `text/plain`; `/sitemap.xml` 200 `application/xml`; `/manifest.webmanifest` 200 `application/manifest+json` |
| Titles | Unique across all 17 keys. Indexable: 22–48 chars (`Uddol — flights, stays and visas from Bangladesh` 48 → `Privacy policy · Uddol` 22). Utility: 15–32. Only `/flights/search` (with and without query) repeats, same key by design (noindex). No "Placeholder copy" wording anywhere. |
| Descriptions | Unique across all 17 keys. Indexable: 141–151 chars; utility 81–131; 404 111. No placeholder wording. |
| Canonical | Present on all 10 indexable routes (`http://localhost:3200<path>` in this gated build); absent on all 6 utility/auth routes and 404. |
| Robots meta | Every route in this gated build carries `noindex` (indexable pages because `IS_INDEXABLE=false`, utility/auth `noindex, nofollow`); `X-Robots-Tag: noindex, nofollow` on all responses. 404 has two robots meta tags (**SEP-06**). |
| OG / Twitter | All 17 routes: `og:title/description/url/type/site_name/locale`, `og:image` absolute `http://localhost:3200/og/uddol-og.png` + `width=1200 height=630 alt`, `twitter:card=summary_large_image` + title/description/image. `GET /og/uddol-og.png` → 200, 82,552 B, `PNG 1200 x 630`. |
| JSON-LD | One `application/ld+json` block on every route, parses OK: `@graph` = `Organization` + `WebSite` only (`@id` cross-ref, `logo` → `/icon.svg` 200, `areaServed` Bangladesh, `inLanguage en-BD`); no `sameAs`/rating/offer/contact claims. Host is `localhost:3200` because `SITE_URL` falls back (expected gated build; harness confirms substitution). |
| Language | `<html lang="en">` on all routes; `lang="bn"` on Bengali spans (home 3, offers/flights-search 2, signup/about 3); no fake `hreflang` (0 alternate hreflang links). |
| Headings | Every public page exactly 1 `<h1>`, no level skips, first heading is the H1. `/auth/*` H1 first (SEO-09 fixed); footer 0 headings (SEO-14 fixed); FAQ 5 `<h2>` questions; results single `<h2>Filters</h2>` plus `<h2>Departing flights…</h2>`. `/flights/book` and `/account` SSR have 0 `<h1>` (hydrated H1 present) — **SEP-08**. |
| Landmarks | One `<main>` per route (all 17). |
| Internal links | 19 unique internal `href`s across the 17 pages; all resolve 200; 2 fragment links (`/#search-ticket`, `/terms#refunds`) both targets present in SSR HTML. No dead anchors. |
| Gated crawl files | `robots.txt` = `User-Agent: *\nDisallow: /`; `sitemap.xml` = valid `<urlset>` with 0 URLs; manifest name/short_name/start_url/display/colors/lang + `/icon.svg`; head has manifest link + `theme-color #f6f0e4`; favicon + icon.svg links present. Expected for non-indexable build. |

### 1.2 Indexable path — isolated harness (no rebuild)

Copies of `src/lib/seo.ts`, `src/content/seo.ts`, `src/app/robots.ts`, `src/app/sitemap.ts` with relative imports run under Node 26 type-stripping (`docs/audit/scratch/wave3-seo-perf/harness/`), outputs `prod.json`, `prod-nosite.json`, `dev.json`:

- **`NODE_ENV=production` + `NEXT_PUBLIC_SITE_URL=https://example.test`:** `SITE_URL=https://example.test` (trailing slash stripped), `IS_INDEXABLE=true`. `robots()` → `{userAgent:"*", allow:"/"}` + `sitemap: https://example.test/sitemap.xml` + `host: https://example.test`. `sitemap()` → exactly 10 URLs (`/`, `/offers`, `/about`, `/contact`, `/faq`, `/stays`, `/holidays`, `/visa`, `/terms`, `/privacy`), all absolute, no utility/auth/404 entries. All 10 indexable keys: canonical present, `robots {index:true, follow:true}`. All 7 noindex keys (`flightsSearch`, `flightsBook`, `account`, `signup`, `login`, `forgotPassword`, `notFound`): no canonical, `robots {index:false, follow:false}`. 17/17 titles and descriptions unique.
- **`NODE_ENV=production`, no site URL:** `SITE_URL=http://localhost:3200`, `IS_INDEXABLE=false`, robots `Disallow: /`, sitemap `[]`, robots meta index:false/follow:false on every key, canonical still emitted on the 10 indexable keys (harmless alongside noindex).
- **`NODE_ENV=development` + site URL:** same non-indexable result (`IS_INDEXABLE=false`).
- Note: `metadataFor` noindex uses `follow:false` (matches PLAN's noindex,nofollow wording; wave-1 SEO-04 had suggested `follow:true`). Not a defect given the frozen contract, but if link equity matters on `/flights/search`, flipping to follow:true is a one-line policy choice.

### 1.3 Wave-1 SEO item status

| Wave-1 | Status | Evidence |
|---|---|---|
| SEO-01 canonicals/metadataBase | **FIXED** | 10 canonicals + metadataBase; harness absolute host substitution |
| SEO-02 unique titles/descriptions | **FIXED** | 17 unique keys, indexable desc 141–151, no placeholder text |
| SEO-03 robots/sitemap | **FIXED** | both 200 with correct content types; gated + indexable harness verified |
| SEO-04 utility noindex | **FIXED** (minor SSR H1 gap SEP-08) | all 6 utility/auth routes `noindex, nofollow`, canonical omitted, excluded from sitemap |
| SEO-05 OG/Twitter + OG image | **FIXED** | tags on 17 routes; image 200, 1200×630, 82,552 B |
| SEO-06 JSON-LD | **FIXED** | Organization + WebSite parse, no fake claims |
| SEO-07 env gate | **FIXED** | `IS_INDEXABLE`, `X-Robots-Tag`, robots/sitemap gated (static env inlined at build time — documented risk) |
| SEO-08 search H1/headings | **FIXED** | no-param H1 "Start a flight search"; query H1 "Dhaka → Cox's Bazar"; one Filters H2; SSR cards |
| SEO-09 auth H2→H1/main | **FIXED** | first heading H1, one `<main>` on all three auth pages |
| SEO-10 thin verticals | **REMAINING (accepted)** | still indexable when gate on; product decision listed in PLAN |
| SEO-11 manifest/icons | **PARTIAL** | manifest/theme-color/link done; raster icons + apple-touch-icon missing (**SEP-07**) |
| SEO-12 Bangla lang/hreflang | **PARTIAL (accepted)** | `lang="bn"` present; Bangla locale/hreflang still open decision |
| SEO-13 `/flights` hub | **REMAINING (backlog)** | no indexable flights hub; nav Flights is `/#search-ticket` |
| SEO-14 footer H2/FAQ headings | **FIXED** | footer 0 headings; FAQ H2 questions, always visible |
| SEO-15 404 metadata | **FIXED** (new duplicate robots meta SEP-06) | title "Page not found · Uddol", description present |

---

## 2. Web performance — measured results

Scripts/artifacts: `docs/audit/scratch/wave3-seo-perf/perf_measure.cjs` → `perf_results.json`; `perf_focus.cjs` → `perf_focus.json`; `signup_cls_probe.cjs`; summary in `perf_summary.txt`.

### 2.1 Fonts (PERF-01 fixed, PERF-06 remaining)

- 4 font files requested on every route, **56.2 KB total transfer**: Manrope 24,736 B, Instrument Serif normal 15,340 B, Instrument Serif italic 15,984 B, **Noto Sans Bengali subset 1,512 B transfer / 1,212 B encoded** (was 79,996 B). Bengali subset confirmed tiny and preloaded.
- Font preloads: still 4 `<link rel="preload" as="font">` in every route head, including italic. `/flights/search` never loads the italic face (`document.fonts` = Instrument Serif 400 normal, Manrope, bengali) yet downloads e63b65…woff2 (15,984 B) → **SEP-02 (REMAINING PERF-06)**.
- Wave-1 total font transfer 136,356 B → now 57,572 B (−58%); mobile home subresource transfer 306 KB → 258.2 KB.

### 2.2 Results SSR (PERF-03 fixed)

- `curl` of `/flights/search?from=DAC&to=CXB&depart=2027-01-21&tripType=one_way&adults=1&children=0&infants=0&cabin=economy` → 109,984 B HTML containing **10 `aria-label="Select …"` result buttons** and H1 "Dhaka → Cox's Bazar".
- Browser network on load: **0 requests to `/api/flights/search`** on desktop and mobile (no duplicate results fetch; client skips initial fetch). `api=[]` in `perf_results.json` for results-desktop/mobile.
- Mobile LCP dropped **2,092 ms → 944 ms** (≈ FCP); desktop 116 ms → 68 ms. TBT mobile 42 ms.

### 2.3 Booking (PERF-02 fixed)

- **Client navigation results → book** (click first Select): desktop click→URL 44 ms, click→booking content 62 ms, CLS since click 0.0004 (header only), 0 long tasks; mobile click→URL 436 ms, click→content 515 ms, CLS 0.
- **Same-tab reload of `/flights/book` with selection in sessionStorage** (`uddol.selection.v2`, flight BS 312): desktop FCP 36 ms, LCP 56 ms (DIV "Online booking isn't connected yet…"), **CLS 0.0004** (was 0.2076), H1 "Review your trip.", passenger form present. Mobile FCP 232 ms, **CLS 0** (was 0.4609), H1 + form present, 249 DOM nodes. Min-height reservation works; no footer shift.

### 2.4 Auth availability notices (PERF-04 remaining / new signup regression)

- `/auth/login` mobile: FCP 888 ms, **LCP 1,840 ms** = late notice paragraph "Agency registration and email verification already work. Sign…", **CLS 0.0875** at t=1,836 ms (source `FORM.mt-6 space-y-4`); desktop CLS 0.0089. Almost identical to wave-1 PERF-04 (1,952 ms / 0.0628).
- `/auth/signup` mobile: **CLS 0.0941** at t=1,890 ms (desktop 0.0247 at 88 ms); wave-1 signup CLS was 0. Causal probe: with `/api/meta` mocked to `loginAvailable:true` (notice absent) CLS = 0; live meta (`loginAvailable:false`, notice rendered) CLS = 0.0941. **SEP-03**.

### 2.5 Prefetch / RSC (PERF-05 remaining)

- Desktop home, results, offers: **15 `?_rsc=` requests / 7 unique paths** (unchanged from wave-1 15/7) — every nav/auth route is fetched twice because `SiteHeader` renders desktop nav (lines 61–80) and always-mounted mobile nav (lines 136–155), both default `<Link prefetch>`. Footer and Wordmark `prefetch={false}` are in place but don't cover header duplicates.
- On throttled mobile only 0–3 RSC requests were observed within the wait window (prefetch deprioritised); desktop is the clear regression target. **SEP-01**.

### 2.6 Other measured items

- **Home catalog waterfall (PERF-07 remaining):** 3 post-hydration API calls on desktop and mobile (`/api/catalog/airports?q=DAC`, `?q=CXB`, `/api/catalog/airlines`); SSR has no airline list. **SEP-05**.
- **SSR dates (PERF-11 remaining):** home HTML `type="date" … value=""`; DOM after hydration `2027-01-13`. **SEP-04**.
- **Caching (PERF-08 fixed):** `apiFetch` only forces `no-store` for non-GET (api.ts:67); FastAPI `GET /api/catalog/airlines` and `/api/meta` return `Cache-Control: public, max-age=300, stale-while-revalidate=600` (verified 200 headers).
- **Hero LCP (PERF-09 fixed):** desktop home LCP is the H1 (112,439 px) at 80 ms, not the paragraph.
- **Dev origins (PERF-10 fixed in config):** `next.config.ts:57` has `allowedDevOrigins: ["127.0.0.1","localhost"]`; runtime dev-mode hydration not re-tested (no dev server restart allowed).
- **Intl formatter (PERF-12 fixed):** `src/lib/format.ts:17` module-level `Intl.NumberFormat`.
- **Marquee/blur (PERF-13, code-verified):** header uses opaque `bg-paper`, hero glow is radial-gradient (page.tsx), airline strip has IntersectionObserver play-state pause (`airline-strip.tsx`); runtime scroll test not re-run.
- **Hydration/console:** 0 console errors, 0 page errors, 0 failed requests across 12 page loads (desktop + mobile, including booking/reload/login).
- **DOM size:** 536 home, 611 results, 285 signup, 216 offers, 255 booking, 158 login (desktop); mobile similar (−1). No page above 611 nodes.
- **JS growth observation:** route JS 187 KB (home) / 205 KB (results) transfer vs wave-1 167/179 KB (+~20 KB, +12%) — still lean; not filed as a finding. CSS unchanged 16.3 KB.

### 2.7 Wave-1 performance item status

| Wave-1 | Status | Evidence |
|---|---|---|
| PERF-01 Bengali font | **FIXED** | 1,512 B transfer subset vs 79,996 B; total fonts 57.6 KB vs 136.4 KB |
| PERF-02 booking CLS | **FIXED** | reload CLS 0.0004 desktop / 0 mobile (was 0.2076 / 0.4609); LCP no longer late hydration block |
| PERF-03 results SSR | **FIXED** | 10 Select buttons in SSR HTML; 0 client search fetch; mobile LCP 944 ms (was 2,092) |
| PERF-04 login notice | **REMAINING** | mobile LCP 1,840 ms notice, CLS 0.0875 (**SEP-03**) |
| PERF-05 duplicate prefetch | **PARTIAL** | footer/wordmark fixed; header duplicates remain 15/7 (**SEP-01**) |
| PERF-06 italic preload | **REMAINING** | 4 preloads, italic 15,984 B fetched on routes that don't use it (**SEP-02**) |
| PERF-07 home SSR data | **REMAINING** | 3 catalog fetches after hydration (**SEP-05**) |
| PERF-08 caching | **FIXED** | apiFetch GET default cache; FastAPI Cache-Control present |
| PERF-09 hero opacity | **FIXED** | desktop LCP = H1 at 80 ms |
| PERF-10 dev origin | **FIXED (config)** | allowedDevOrigins both hosts (runtime not re-tested) |
| PERF-11 SSR dates | **REMAINING** | `value=""` in home HTML (**SEP-04**) |
| PERF-12 Intl singleton | **FIXED** | format.ts:17 |
| PERF-13 marquee/blur | **FIXED (code-verified)** | opaque header, radial gradient, IO pause |
| PERF-14 header client island | **REMAINING** | 0.0004 CLS header placeholder (**SEP-09**) |

---

## 3. New / remaining issues (full detail in `findings.json`)

| ID | Sev | Label | Title | Evidence (short) | Fix (short) | Files |
|---|---|---|---|---|---|---|
| SEP-01 | P2 | REMAINING PERF-05 | Header duplicates every nav-link RSC prefetch | 15 `?_rsc=` / 7 unique on home/results/offers desktop; desktop + always-mounted mobile nav both `<Link>` prefetch | `prefetch={false}` on mobile-panel links (or single nav DOM) | site-header.tsx |
| SEP-02 | P2 | REMAINING PERF-06 | Italic font still preloaded/fetched everywhere | 4 preloads, italic 15,984 B fetched on results where italic isn't loaded | split italic `next/font` with preload:false, apply only where used | layout.tsx, globals.css |
| SEP-03 | P2 | REMAINING PERF-04 + NEW REGRESSION | Auth notice after client `/api/meta`: login LCP 1,840 ms/CLS 0.0875, signup CLS 0.0941 | mock meta → signup CLS 0; live → 0.0941; login LCP is notice P | server-fetch meta in login/signup Server Components or fixed-height slot | login-form.tsx, signup-form.tsx, auth pages |
| SEP-04 | P2 | REMAINING PERF-11 | Home dates empty in SSR | `value=""` in curl HTML; filled to 2027-01-13 after hydration | server-compute today, pass prop | use-today.ts, search-widget.tsx, page.tsx |
| SEP-05 | P2 | REMAINING PERF-07 | Home still fetches 3 catalog endpoints post-hydration | airports?q=DAC, ?q=CXB, airlines on desktop+mobile | server-render airline strip + initial airport labels | airline-strip.tsx, airport-combobox.tsx, search-widget.tsx, page.tsx |
| SEP-06 | P3 | NEW | 404 emits two robots meta tags + og:url=/404 | `<meta name="robots" content="noindex"/>` and `noindex, nofollow`; og:url `/404` | skip robots/og:url for `notFound` metadata | seo.ts, content/seo.ts, not-found.tsx |
| SEP-07 | P3 | REMAINING SEO-11 | Manifest has only SVG 'any' icon; no 192/512 PNG, no apple-touch-icon | manifest icons array; head only favicon + icon.svg | generate PNG icons + apple-icon, add to manifest | manifest.ts, public/icons/*, apple-icon.tsx |
| SEP-08 | P3 | REMAINING SEO-04 minor | `/flights/book` and `/account` SSR have 0 H1 / no content | curl shows aria-busy skeleton only; hydrated H1 exists | render sr-only shell H1 in Server Component | booking-view.tsx, account-view.tsx, book/page.tsx, account/page.tsx |
| SEP-09 | P3 | REMAINING PERF-14 | Header auth placeholder 0.0004 CLS on every page | `DIV.hidden items-center gap-4 lg:flex` shift t≈78–118 ms | fixed-width SSR slot / split static header | site-header.tsx |

---

## 4. Must-fix list (ordered)

1. **SEP-03 (P2)** — server-fetch `/api/meta` for login + signup (or reserve the notice slot). Login mobile LCP 1,840 ms / CLS 0.0875; signup mobile CLS 0.0941 (regression from 0).
2. **SEP-01 (P2)** — stop duplicate header prefetches (15 requests / 7 routes on home/results/offers desktop).
3. **SEP-02 (P2)** — stop preloading/fetching Instrument Serif italic where unused (15,984 B on every route; results doesn't render italic).
4. **SEP-04 (P2)** — emit today+14 dates in SSR HTML on home.
5. **SEP-05 (P2)** — server-render home airline strip + initial airport labels (remove 3 post-hydration API calls).
6. **SEP-06 (P3)** — single robots meta + no `og:url=/404` on 404.
7. **SEP-07 (P3)** — add 192/512 PNG manifest icons + apple-touch-icon.
8. **SEP-08 / SEP-09 (P3)** — SSR shell H1 on book/account; fixed-width header auth slot.

---

## 5. Verification steps for the fixes

1. **Auth CLS/LCP:** `node docs/audit/scratch/wave3-seo-perf/signup_cls_probe.cjs` (after fix expect live-meta CLS < 0.01 and notice present in SSR HTML); re-run `perf_focus.cjs` for login (LCP should drop to static H2 ~0.9 s, CLS < 0.01).
2. **Prefetch:** fresh desktop context on `/`, count `?_rsc=` requests: expect ≤7 and no duplicated path; repeat on `/flights/search?...` and `/offers`.
3. **Italic font:** `curl -s localhost:3200/flights/search?... | grep -c 'rel="preload".*font'` → expect 3 (Manrope, Instrument normal, Bengali subset); browser network on results should show no `e63b65…woff2` request.
4. **SSR dates:** `curl -s localhost:3200/ | grep -o 'type="date"[^>]*value="[^"]*"'` → both inputs non-empty (today+14, today+21).
5. **Home APIs:** browser network on `/` should contain 0 `/api/catalog/*` requests; airline pills and "Dhaka (DAC)" labels present in `curl` HTML.
6. **404:** `curl -s localhost:3200/does-not-exist | grep -o '<meta name="robots"[^>]*>'` → exactly one tag; no `og:url` pointing to `/404`.
7. **Manifest/icons:** `curl -s localhost:3200/manifest.webmanifest | jq .icons` → 192/512 PNG entries returning 200; `<link rel="apple-touch-icon">` in head.
8. **Regression sweep:** re-run `node docs/audit/scratch/wave3-seo-perf/seo_sweep.mjs > /dev/null` and `summarize_seo.mjs`; confirm same unique titles/descriptions, no new CSR-only headings.

---

## 6. Limitations / not checked

- Single measurement run per page; loopback `next start` (HTTP/1.1, no CDN/Brotli edge) — absolute timings are optimistic vs real networks; CLS/LCP are stable and reproducible (signup CLS reproduced 0.0941 in two runs; login 0.0875).
- No `next build`, no rebuilds, no server restarts, no source edits. `allowedDevOrigins` and `PERF-13` marquee pause were verified by reading config/source, not by running `next dev`; `NEXT_PUBLIC_SITE_URL` indexable rendering was verified by an isolated Node harness against the real `seo.ts`/`robots.ts`/`sitemap.ts`, not by rebuilding the app.
- Mobile `/flights/book` warm reload did not yield an LCP observer entry (FCP 232 ms and CLS 0 captured); mobile booking LCP from the cold-context run was not applicable because the selection was seeded in the same context.
- Not measured: Lighthouse scores, real mobile devices/Safari, `/auth/login` booking/account flows beyond CLS/H1, secondary routes besides offers, API latency under remote hosting (API is the live local `:8000`, sample search only).
- Rich Results Test / Google Search Console not accessible; structured data validated by JSON parsing and schema-shape inspection only.

---

## Artifacts

- `docs/audit/wave3/05-seo-perf/report.md` (this file), `findings.json`
- `docs/audit/scratch/wave3-seo-perf/`: `seo_sweep.mjs` / `seo_sweep.json`, `summarize_seo.mjs`, `summarize_harness.mjs`, `harness/` (`content-seo.ts`, `seo.ts`, `robots.ts`, `sitemap.ts`, `harness.mts`, `prod.json`, `prod-nosite.json`, `dev.json`), `perf_measure.cjs`, `perf_results.json`, `summarize_perf.mjs`, `perf_summary.txt`, `perf_focus.cjs`, `perf_focus.json`, `perf_focus.txt`, `signup_cls_probe.cjs`, `summarize_rsc.mjs`, `results.html`.
