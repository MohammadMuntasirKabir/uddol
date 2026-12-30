# 25 — Runtime performance QA (key routes, desktop + mobile)

Measured 2026-12-31, ~00:13–00:32 +06, against the already-running stack:

- Web: `http://127.0.0.1:3200` — Next.js 16.5.3 **dev** server (`next-server`, PID 344328)
- API: `http://127.0.0.1:8000` — FastAPI mock (`uvicorn`, PID 344174, `FLYBOOKING_MODE=mock`)
- Browser: local `playwright-core` 1.66.1 + `/usr/sbin/chromium` (Chromium 159.0.8154.112), headless
- Read-only QA: this pass made no source edits, did not stop/restart servers, and issued no API writes. No screenshots were needed; raw data/scripts are in the gitignored `docs/reverse-engineering/scratch/perf/` folder.

## 1. Scope and method

Routes measured (11):

| key | path |
|---|---|
| home | `/` |
| results | `/flights/search?from=DAC&to=CXB&depart=2027-01-15&tripType=one_way&adults=1&children=0&infants=0&cabin=economy` |
| results_filtered | same + `&stops=0&airlines=BG%2CBS&sort=fastest` |
| book | `/flights/book` |
| signup | `/auth/signup` |
| stays | `/stays` |
| holidays | `/holidays` |
| visa | `/visa` |
| offers | `/offers` |
| help | `/help` |
| account | `/account` |

Conditions:

- **Desktop:** 1440×900, DPR 1, desktop Chrome; CPU 1×.
- **Mobile:** 390×844, DPR 1, `isMobile`, `hasTouch`, Android Pixel 7 UA; **CDP CPU throttling 4×**.
- Fresh browser context per load, CDP `Network.setCacheDisabled(true)`, cold cache. Local loopback only (no added network latency in the main run).
- **66 measured loads** = 11 routes × 2 viewports × 3 repeats. 22 warm-up loads (two passes over every route) were run first to exclude one-time Next dev route compilation.
- Metrics captured from a `PerformanceObserver` installed before any page script:
  - LCP: last `largest-contentful-paint` entry (element + text recorded).
  - CLS: `layout-shift` entries without recent input, computed with the standard 1 s gap / 5 s session-window rule; sources and rects recorded.
  - TBT-ish: `longtask` entries; `Σ max(0, duration − 50 ms)` for tasks starting at/after FCP. Long-task count/total/max also reported.
  - TTFB/FCP/DCL/load: Navigation Timing and Paint Timing.
  - Bytes: CDP `Network.loadingFinished.encodedDataLength` (headers + compressed body on the wire), classified by MIME/CDP type. Request counts from Playwright `request` events.
  - RSC/prefetch: any URL containing `_rsc` or `Next-Router-Prefetch` / `Next-Router-Segment-Prefetch` header.
  - Console/page/HTTP errors: Playwright `console` error, `pageerror`, responses ≥400.
- Interaction probes (desktop, fresh context): results filter chip → sidebar Non-stop → Fastest sort; `/offers` Flights/Banking tabs; home full-page scroll + hover of 20 link targets.
- Supplementary diagnostic (desktop): 100 ms RTT, 5 Mbps down / 1 Mbps up via CDP; labeled separately, not part of the main table.
- Averages below are medians of 3 runs unless a range is shown. **These are Next dev numbers, not production metrics** — see §7.

## 2. Per-route results

### 2.1 Timing, layout stability, main-thread work

`LT` = long tasks: count / total duration / TBT-ish. `CLS` cell = median (r0 / r1 / r2). LCP cell = median (min–max).

| VP | Route | TTFB ms | FCP ms | LCP ms | CLS (per-run) | LT n / total ms / TBT ms | Reqs | API calls |
|---|---|---:|---:|---|---|---|---:|---:|
| desktop | home | 37.1 | 100 | 100 (100–104) | 0.0008 (0.0008 / 0.0008 / 0.0008) | 1 / 54 / 0 | 36 | 9 |
| desktop | results | 36.3 | 100 | 164 (100–420) | 0.0004 (0.1749 / 0.0004 / 0.0004) | 1 / 59 / 9 | 27 | 0 |
| desktop | results_filtered | 33.5 | 92 | 392 (104–396) | 0.1245 (0.0004 / 0.1245 / 0.1245) | 1 / 53 / 3 | 27 | 0 |
| desktop | book | 31.8 | 80 | 280 (240–384) | 0.0004 (0.0004 / 0.0266 / 0.0004) | 1 / 54 / 4 | 27 | 0 |
| desktop | signup | 29.8 | 88 | 88 (76–100) | 0.0000 (0 / 0 / 0) | 1 / 54 / 0 | 30 | 2 |
| desktop | stays | 33.5 | 88 | 88 (84–88) | 0.0006 (0.0006 / 0.0006 / 0.0006) | 1 / 53 / 0 | 31 | 4 |
| desktop | holidays | 35.4 | 84 | 84 (80–84) | 0.0007 (0.0007 / 0.0007 / 0.0007) | 1 / 52 / 0 | 31 | 4 |
| desktop | visa | 34.1 | 80 | 368 (80–400) | 0.0545 (0.0545 / 0.0545 / 0.0007) | 1 / 55 / 0 | 31 | 4 |
| desktop | offers | 35.4 | 92 | 104 (92–380) | 0.0004 (0.0004 / 0.0004 / 0.1749) | 1 / 54 / 0 | 27 | 0 |
| desktop | help | 46.0 | 124 | 124 (96–128) | 0.0004 (0.0004 / 0.0004 / 0.0004) | 1 / 62 / 0 | 27 | 0 |
| desktop | account | 40.5 | 88 | 344 (292–428) | 0.0612 (0.0612 / 0.0612 / 0.0664) | 1 / 61 / 11 | 27 | 0 |
| mobile | home | 43.5 | 228 | 228 (208–240) | 0.0000 | 4 / 464 / 210 | 36 | 9 |
| mobile | results | 30.9 | 136 | 504 (476–508) | 0.0000 | 2 / 277 / 177 | 27 | 0 |
| mobile | results_filtered | 32.2 | 132 | 504 (476–528) | 0.0000 | 2 / 273 / 173 | 27 | 0 |
| mobile | book | 32.3 | 120 | 752 (732–808) | 0.0000 | 1 / 238 / 188 | 27 | 0 |
| mobile | signup | 29.1 | 148 | 148 (144–152) | 0.0000 | 1 / 234 / 177 | 30 | 2 |
| mobile | stays | 38.3 | 140 | 488 (472–576) | 0.0000 | 2 / 284 / 184 | 31 | 4 |
| mobile | holidays | 31.4 | 136 | 136 (128–160) | 0.0015 | 1 / 223 / 170 | 31 | 4 |
| mobile | visa | 28.9 | 144 | 144 (140–148) | 0.0057 | 1 / 214 / 157 | 31 | 4 |
| mobile | offers | 35.6 | 136 | 460 (452–476) | 0.0000 | 2 / 270 / 170 | 27 | 0 |
| mobile | help | 35.2 | 148 | 148 (148–156) | 0.0000 | 2 / 272 / 167 | 27 | 0 |
| mobile | account | 32.9 | 136 | 756 (708–756) | 0.3116 (0.3116 / 0.3116 / 0.3116) | 1 / 227 / 163 | 27 | 0 |

Notes:

- **LCP elements are all text**, no image LCP. Home H1 `A little lift for every journey.`; results H1 `Dhaka → Cox's Bazar`; book H1 `Sign in to continue your booking.`; account H1 `You're not signed in.`; offers LCP is the lead paragraph; signup LCP is the left-aside paragraph.
- Streaming makes the first paints race-y on loopback: results/filtered/visa/offers sometimes paint real content at FCP (median low) and sometimes paint the skeleton first then the real H1 ~300 ms later. That race drives the bimodal LCP and CLS in those rows.
- Desktop long-task count was always 1, 51–66 ms total, TBT 0–16 ms. Mobile 4× CPU: 1–5 tasks, 207–508 ms total, largest single task 207–284 ms, per-route median TBT 157–210 ms (two anomalous runs reported TBT 0/13 despite 4×; medians unaffected).
- Mobile LCP is 0.48–0.81 s on results/book/stays/offers/account because content is streamed, API-loaded, or only appears after hydration; signup/help/holidays/visa are 0.14–0.15 s.

### 2.2 Transferred bytes and request counts

Bytes are identical across viewports for the same route (same cold-cache assets/API responses; only request timing differs). JS/CSS/font are exact transferred bytes (`encodedDataLength`); total includes document, API, and icon bytes. Baseline is 27 requests = 19 JS chunks + 1 CSS + 4 fonts + 1 HTML + 2 `/icon.svg`.

| Route | Requests | JS bytes | CSS bytes | Font bytes | Total KiB | API calls (dev) |
|---|---:|---:|---:|---:|---:|---:|
| home | 36 | 907,176 | 16,711 | 59,914 | 1000 | 9 |
| results | 27 | 944,736 | 16,711 | 59,914 | 1024 | 0 |
| results_filtered | 27 | 944,736 | 16,711 | 59,914 | 1024 | 0 |
| book | 27 | 912,352 | 16,711 | 59,914 | 984 | 0 |
| signup | 30 | 883,781 | 16,711 | 59,914 | 957 | 2 |
| stays | 31 | 878,413 | 16,711 | 59,914 | 971 | 4 |
| holidays | 31 | 873,454 | 16,711 | 59,914 | 954 | 4 |
| visa | 31 | 872,955 | 16,711 | 59,914 | 952 | 4 |
| offers | 27 | 873,490 | 16,711 | 59,914 | 953 | 0 |
| help | 27 | 870,431 | 16,711 | 59,914 | 951 | 0 |
| account | 27 | 884,651 | 16,711 | 59,914 | 958 | 0 |

- CSS is a single 16,711 B transfer (95,929 B uncompressed from curl) shared by every route.
- Fonts are 4 files / 59,914 B transferred on every route: 25,322 + 15,926 + 16,570 + 2,096 B. Largest is 24.7 KiB.
- No content images are loaded. Only `/icon.svg` (1,214 B) is fetched twice per load; `public/og/uddol-og.png` (82,552 B) is metadata only and never requested by these pages.
- HTML document transfer is 13.9–26.1 KiB (results 24.1 KiB compressed from 206,033 B decoded; home 26.1 KiB).
- The dev JS baseline contains dev-only code: e.g. `next-devtools` 270,372 B, React DOM development 183,899 B, Next client development 196,078 B — roughly 650 KiB of the ~870 KiB baseline. Route-relative deltas are more meaningful: **results +74 KiB over help**, **book +42 KiB**, **home +37 KiB**.

## 3. Response headers and API checks (curl)

Pages (all 11 tested): HTTP 200, `Cache-Control: no-store`, CSP + usual security headers, `X-Robots-Tag: noindex, nofollow` (dev gating), `Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding`, and a `Link` header preloading all 4 fonts. `/auth/signup` additionally preloads the CSS.

| Endpoint class | Cache-Control | Content-Encoding / size | Local API time (total) |
|---|---|---|---:|
| `/api/meta`, `/api/catalog/*`, `/api/content/*` | `public, max-age=300, stale-while-revalidate=600` | none; meta 468 B, airlines 1,169 B, cities 548 B, offers 5,695 B | 0.4–0.8 ms |
| `/api/flights/search?...` | `no-store` | none; **36,334 B** uncompressed JSON | 3.8 ms |
| `/api/flights/calendar?...` | **(missing)** | none; 510 B | 1.7 ms |
| `/api/hotels?...`, `/api/tours?...`, `/api/visa?...` | **(missing)** | none; 4,000 / 3,236 / 2,569 B | 0.5–0.7 ms |
| Dev static JS/CSS/font chunks | `no-cache, must-revalidate` + ETag | compressed | — |

- No API endpoint returned `Content-Encoding` even when curl sent `Accept-Encoding: gzip, br` (no `GZipMiddleware` in the mock API). Page HTML is compressed (206,033 B decoded → 24.1 KiB transferred). See §7 for why this is mostly a dev-stack finding.
- No slow API calls on localhost: all endpoints answered in 0.35–3.77 ms; search (36 KB JSON) was the slowest at 3.8 ms. TTFB for SSR pages that await the API (`results` 36 ms, `offers` 35 ms) is only ~10 ms above client-only routes.
- Simulated 100 ms RTT / 5 Mbps: TTFB 100.6–101.2 ms; LCP home 400 ms, results 376 ms, signup 368 ms, stays 360 ms, holidays 372 ms, visa 368 ms, offers 380 ms, help 356 ms — but **book 2,212 ms and account 2,148 ms**, consistent with their primary UI being hydration-gated. The footer/loading race did not reproduce under this profile (desktop CLS only 0.0004–0.0008 except account 0.0612).

## 4. Ranked findings

Severity is for the live dev stack and user-visible risk; production magnitude must be re-measured after a production build.

### F1 — HIGH — Client-hydrated auth state causes `/account` CLS and delayed primary content on `/account` and `/flights/book`

Evidence:

- `/account`: deterministic **CLS 0.0612–0.0664 desktop**, **0.3116 mobile (all 3 runs)**. The initial skeleton (`Loading your account…`) swaps to `You're not signed in.`; layout-shift source is the footer moving from y=707.5/h=192.5 to y=506.98/h=393.0 on desktop (footer grows into view), and from rect 0 to y=439.4/h=404.6 on mobile (footer appears at the bottom). Header auth placeholder also shifts width 160→240.6 px (0.0004 CLS) on every route.
- `/account` LCP H1 (`You're not signed in.`): 292–428 ms desktop, 708–756 ms mobile local; **2,148 ms** in the 100 ms/5 Mbps diagnostic.
- `/flights/book`: `BookingSkeleton` → `AuthGate` (because `useSession` is not ready and selection is undefined client-side); CLS up to 0.0266 (one desktop run; others 0.0004); LCP H1 240–384 ms desktop / 732–808 ms mobile; **2,212 ms** in the throttled diagnostic.
- Cause: `ready` is always false on the server (`src/lib/use-session.ts:9-15`), so both pages render a loading skeleton during SSR/first paint. `/account` branches on `!ready` before the signed-out state (`src/components/account-view.tsx:262-301,593-599`); book branches on `!ready || selection === undefined` (`src/components/flights/booking-view.tsx:165-171,465-471`); header uses `!ready` for its auth placeholder (`src/components/site-header.tsx:89-90`). Anonymous users never need client storage to know they are signed out.

Suggested direction (not fixed): render the signed-out/auth-gate primary content in the server HTML (cookie-based session or an SSR-safe default), and keep the same shell height while client confirmation happens. If a skeleton must remain, reserve the height of both the signed-out and signed-in states and give the header auth slot a fixed width.

### F2 — MEDIUM — Site-wide `loading.tsx` skeleton-to-content swap can push the footer offscreen (CLS 0.1245–0.1749)

Evidence:

- 6 of 30 desktop non-account route runs ≥0.05 CLS: results r0 **0.1749**, results_filtered r1/r2 **0.1245**, visa r0/r1 0.0545, offers r2 **0.1749**. An earlier probe run also recorded home 0.1753. All these shifts are the footer: prev rect x=0,y=742.78,w=1440,h=157.22 → current rect 0,0,0,0, i.e. the full-width footer was visible in the first viewport under the short fallback and then pushed below the fold when real content arrived.
- The same runs also show LCP jumping from FCP ~72–100 ms to the real H1 at ~368–420 ms; in runs where the streamed content parses before first paint, the shift does not appear (hence `0.0004` runs). Mobile runs (4× CPU) and the 100 ms/5 Mbps diagnostic did not show this footer shift, so it is a timing race rather than a deterministic failure on every load.
- Structure: every `(site)` route (20 `page.tsx` files) is wrapped by `src/app/(site)/loading.tsx:3-43` (a 43-line generic skeleton), while `src/app/(site)/layout.tsx:11-19` places the 718 px footer immediately after `<main>`. The fallback is ~672 px high on desktop, leaving the footer visible at y≈743.
- Rerun in a production build before scoring CWV; the dev stream timing is not production. The layout risk is in source, though.

Suggested direction: remove the global segment `loading.tsx` for pages that are already SSR-resolved, or make the fallback at least viewport-height and lay it out so the footer cannot enter the first viewport; keep route-local skeleton boundaries only for genuinely asynchronous subtrees. This also avoids spending first paint on a skeleton only to replace it.

### F3 — MEDIUM — Stays / Holidays / Visa fetch the same catalogue twice and have no SSR listings

Evidence (dev includes StrictMode double-effects):

- `/stays`: **4** `/api/hotels` requests — 2× `?checkIn=...&checkOut=...&guests=2&page=1&limit=100` (8,998 B total) and 2× `?limit=100&page=1` (8,690 B). Production should halve these to 2, but the two calls still fetch overlapping full inventory: a search query and a facets query.
- `/holidays`: **4** requests — 2× `/api/tours?category=holiday&limit=50`, 2× `...&limit=100` (one of each often aborted by StrictMode cleanup); production still makes the two distinct full-catalogue calls.
- `/visa`: **4** requests — 2× `/api/visa?limit=50`, 2× `...&limit=100`.
- All three pages render page headers in SSR but only skeletons where the listings belong; cards require JS + API. On 4× CPU mobile their LCP is 488/136/144 ms (header/H1), and on localhost the duplicated API bytes are 17.7 KB (hotels), 7.1 KB (tours), 5.8 KB (visa) across the pair.
- Source: `src/components/verticals/stays/stays-explorer.tsx:284-314` (two effects: search, then full-list for city facets), `src/components/verticals/trips/tour-explorer.tsx:50-87` (list effect + facet effect), `src/components/verticals/trips/visa-explorer.tsx:53-90` (same pattern).
- `apiFetch` fires immediately and does not dedupe concurrent GETs (`src/lib/api.ts:65-103`).

Suggested direction: one request per page (large enough limit) should feed both list and facets; ideally SSR the list from the same data (the page already receives `searchParams`) and drop the facet refetch. Add in-flight request dedupe/shared cache so StrictMode and quick remounts do not double-fire.

### F4 — MEDIUM — Cache policy gaps on catalogue endpoints; `/offers` SSR bypasses its own public cache

Evidence:

- `curl` shows **no `Cache-Control` at all** on `/api/flights/calendar`, `/api/hotels*`, `/api/tours*`, and `/api/visa*` (all 200). `_cache_control` in `backend/app/main.py:53-69` returns `PUBLIC_CACHE` only for `/api/meta`, `/api/catalog/*`, `/api/content/*`, `no-store` for `/api/flights/search` and account/auth/bookings, and an empty string for everything else; empty means the header is omitted (`backend/app/main.py:245-247`).
- `/api/content/offers` sends `public, max-age=300, stale-while-revalidate=600`, but `/offers` declares `force-dynamic` and fetches it with `cache: "no-store"` (`src/app/(site)/offers/page.tsx:12,33-36`, same pattern in `src/app/(site)/flights/search/page.tsx:94-97`). The offers response's public cache is therefore never used server-side; every `/offers` request pays an API round trip inside TTFB. A 300 s revalidate/cached SSR loader would fit this content.
- Local API is fast (0.5–3.8 ms), so this is not causing user-visible slowness today; it removes a safety net when traffic or inventory grows.

Suggested direction: add verticals + calendar to the public-cache policy (or document why they must be fresh), and use a data-cache/revalidate policy for `/offers` (and consider it for search only if inventory staleness is acceptable).

### F5 — LOW–MEDIUM — Home makes 9 client API calls in dev (5 expected in production), including duplicate catalogue lookups

Evidence (`home`, both viewports, all 3 runs = 9):

- `/api/catalog/airlines` **4×** (6,312 B): `AirlinePreference` (`src/components/search/airline-preference.tsx:26-44`) and `AirlineStrip` (`src/components/home/airline-strip.tsx:51-61`) each fetch it; React StrictMode doubles each in dev. **Production still makes 2 identical calls** (one per component).
- `/api/catalog/cities?q=DAC` **2×** and `?q=CXB` **2×** (956/959 B each): `AirportCombobox` resolves its two default labels via `lookupCityLabel` (`src/components/search/airport-combobox.tsx:53-72,194-206`). Production likely makes 1 each; dev doubles because the effect has no abort/in-flight dedupe, only a `cancelled` flag.
- `/api/flights/calendar?...` 1×: `NearbyFares` (`src/components/search/nearby-fares.tsx:123-140`); expected feature work, not a duplicate.
- These requests start after hydration and did not delay home LCP (H1 at 100 ms desktop / 228 ms mobile), but they add four extra client requests and ~5.1 KB of avoidable API traffic over the production-expected five calls. In production the avoidable duplicate is the second airlines call (and the two city label lookups remain cold on first visit).

Suggested direction: render the default city labels and airline list from server data or a shared cached hook/store; dedupe in-flight `apiFetch` GETs. A single `/api/catalog/airlines` call per page load is sufficient.

### F6 — LOW (needs production build) — Mobile 4× CPU hydration cost is high; results and book are the heaviest page bundles

Evidence:

- Desktop unthrottled: 1 long task (51–66 ms), TBT 0–16 ms. Mobile 4× CPU: per-route median TBT 157–210 ms, largest single long task 207–284 ms, 4–464 ms median total long-task time; home worst (4 tasks / 464 ms total / 210 ms TBT median, 235 ms in r0).
- JS transfer is 870–945 KiB across 19 chunks; results is heaviest at 944,736 B (74 KiB more than help), then book 912,352 B, home 907,176 B.
- Dev-only code dominates the baseline (see §2.2), so absolute values cannot be projected to production. The relative page deltas point at eagerly imported page components: `FlightResults` imports fare/details/slip drawers unconditionally (`src/components/flights/flight-results.tsx:34-38`); `BookingView` imports all four step components and the sidebar even for the anonymous auth-gate/empty state (`src/components/flights/booking-view.tsx:7-23`). The signup route loads an extra script chunk (20 scripts).

Suggested direction: measure a `next build` + `next start` run first; then dynamically import drawers (`next/dynamic`) and conditionally load booking steps so the empty/anonymous `/flights/book` does not ship the whole wizard.

### F7 — LOW — All four webfonts are preloaded on every route; no large images

- Every route preloads and downloads 4 font files: 25,322 + 15,926 + 16,570 + 2,096 B = **59,914 B** (`Link: rel=preload as=font` for all four in every page response). Two display faces (normal + italic Instrument Serif), Manrope, and the Bengali subset come from `src/app/layout.tsx:11-30`. The Bengali file is only 2.1 KiB transferred, so the win is modest; the italic face (16.6 KiB) is the main optional preload.
- There are no large content images at all; LCP is text on every route. `public/og/uddol-og.png` is 82.6 KB but is only referenced in metadata. `/icon.svg` is 1,214 B, requested twice per load and once more on each results filter/sort URL update (dev no-cache/metadata revalidation artifact, not a production concern).

Suggested direction: preload only the faces used above the fold (e.g. Manrope + regular display face), set `preload: false` for italic/Bengali or load the Bengali face only where needed; keep `display: swap`.

### F8 — Observation — RSC prefetch duplicates: none observable in dev; results filters do not refetch

- **0 `_rsc` / `Next-Router-Prefetch` requests** across all 66 measured loads, even though home has 49 `<a>` elements with many repeated targets (`/stays` ×4, `/holidays` ×4, `/visa` ×4, `/umrah` ×4, `/offers` ×4, `/help` ×4, `/auth/signup` ×4). A full home scroll + hover over 20 distinct links also produced 0 RSC requests. Next dev does not issue Link prefetch requests here, so production prefetch volume/deduplication is unverified. If production prefetch is active, verify Next's href cache dedupes those repeated targets or mark secondary card/footer links `prefetch={false}`.
- **Results filter/sort does not refetch**: three desktop interactions (carrier chip → Non-stop → Fastest) produced **0 API calls and 0 RSC calls**, 0 long tasks, and only 1 `/icon.svg` GET per history replace. The URL updates via `history.replaceState`; results update client-side. Direct filtered URL also has 0 client API calls (SSR data passed in). This is a clean result.
- `/offers`: initial load is SSR (10 offers, 0 client API calls); clicking a tab issues exactly 1 `/api/content/offers?...&type=...` request per tab (4 offers for Flights, 2 for Banking), no duplication. Expected, not a defect.
- `/results` direct filtered URL: filters (`stops`, `airlines`, `sort`) are applied only client-side; SSR calls `toApiQuery(parsed)` without them (`src/app/(site)/flights/search/page.tsx:208`, `src/components/flights/flight-results.tsx:267-270`). At 10 sample itineraries the cost is negligible (23.6 vs 24.1 KiB document transfer, same 944,736 B JS); re-evaluate at real result counts, where a filtered deep link would still embed the full result set.

## 5. Page-specific notes

- **Home:** H1 LCP 100 ms desktop / 228 ms mobile; 36 requests, 9 API calls (4 airlines, 2 DAC, 2 CXB, 1 calendar); 0 RSC; 0 errors; heaviest long-task profile on mobile (4 tasks, 464 ms total, TBT 210 ms median). All API calls are post-hydration effects, so they do not block first paint here.
- **Results (unfiltered and filtered):** heaviest JS (944,736 B) and largest HTML (24.1 KiB compressed from 206 KB decoded); no client API on load; 0 errors. LCP is the route H1 (`Dhaka → Cox's Bazar`); intermittent footer CLS 0.1749/0.1245 on desktop. Mobile LCP ~504 ms, TBT ~173–177 ms.
- **Book:** 0 API calls for anon/empty; `BookingSkeleton` → AuthGate; LCP 2.2 s under 100 ms/5 Mbps (752–808 ms at 4× CPU local); CLS mostly ~0, one 0.0266 run; 912,352 B JS.
- **Signup:** static shell is fast (LCP 88 ms desktop / 148 ms mobile), 0 CLS; `/api/meta` called twice in dev (once expected in production); 20 JS chunks; no content-image cost; form itself is large but no main-thread long task beyond the shared one.
- **Stays / Holidays / Visa:** header LCPs are fast (desktop 84–88 ms; mobile 136–488 ms) but listings are client-only and request the catalogue twice (F3); mobile TBT 157–184 ms; 0 errors. Visa intermittently shows the footer shift (0.0545 desktop).
- **Offers:** SSR including the API fetch (TTFB 35 ms); 0 client API on first load; 0 errors; footer CLS 0.1749 in 1 of 3 desktop runs. Tabs fetch one API call each (expected). LCP is the lead paragraph (104 ms desktop median / 460 ms mobile).
- **Help:** lightest JS (870,431 B), no API, 0 CLS, 0 errors; LCP 124 ms desktop / 148 ms mobile.
- **Account:** anonymous only; no API call; deterministic CLS (0.061 desktop / 0.312 mobile); LCP 2.15 s under throttle; `noscript` fallback exists but JS users get skeleton first. This is the clearest source-level fix.

## 6. Verified passes / non-issues

- All 11 routes returned HTTP 200 with the expected key content; **0 console errors, 0 page errors, 0 HTTP ≥400** across all 66 measured runs and the interaction probes.
- No unexpected API failures and no slow API calls on localhost; all completed API requests returned 200 in ≤3.8 ms; TTFB 30–46 ms desktop and 29–44 ms mobile in the main run. (The only `FAILED` entries are StrictMode-cancelled duplicate GETs in dev, listed in F3/F5.)
- Results SSR data is passed into the client (`initialEntry` in `flight-results.tsx:218-229,272-279`) and does not re-fetch on load or on filter/sort interactions.
- No image LCP, no huge images; only 4 font files (59.9 KiB total), 1 CSS file (16.7 KiB), and 19 dev JS chunks on the baseline.
- Open questions / gaps:
  - Production build (`next build`/`next start`) was not run and would write the shared `.next` directory while dev is serving; do not run it on this live server without coordination. All absolute JS/LCP/TBT numbers are dev figures.
  - Next dev issued no RSC prefetch requests, so production Link prefetch dedupe could not be measured.
  - Anonymous flows only; authenticated `/account`, `/flights/book` wizard steps, OTP/login/reset pages, and detail pages were not exercised.
  - Local loopback only in the main run; the 100 ms/5 Mbps pass is a single desktop diagnostic, not a full mobile network profile. No real upstream (flybookingbd) latency was involved; the mock API is local.
  - No Lighthouse/WebPageTest run, no INP/CLS field data, no WebSocket/HMR consideration beyond ignoring it in request counts.

## 7. Next dev vs production caveats

- This is a **dev server**: JS served includes Next dev tooling/HMR, React development builds, and development source mapping; every page is ~870–945 KiB JS and TS/source maps are not representative. `Cache-Control: no-cache, must-revalidate` on static chunks is dev behaviour (production hashed assets are normally immutable).
- Dev browser calls `http://localhost:8000` cross-origin (`NEXT_PUBLIC_API_BASE_URL` is unset; default in `src/lib/api.ts:4-6`), and the FastAPI mock does not compress. The documented production topology is same-origin `/api/*` behind Caddy with `encode zstd gzip` (`DEPLOYMENT.md:27-30,63-77`), so the lack of API `Content-Encoding` and extra cross-origin connection setup in this report should mostly disappear in production. Missing Cache-Control headers and duplicate/extra API fetches are source-level and remain relevant behind the proxy.
- Dev pages all return `Cache-Control: no-store`; production static routes may be prerendered/cacheable and dynamic/SSR routes will behave differently. `/offers` and `/flights/search` are explicitly dynamic; `/stays` is also `force-dynamic`; static-ish pages should be validated after a build.
- Streaming/fallback timing is much more optimistic on loopback than on real networks. The account/book client-only LCP is already 2.1–2.2 s at 100 ms RTT/5 Mbps; the site-wide footer-shift CLS is a race on loopback and may appear more (or less) often in production. Re-run §4's F1, F2 and F6 against a production server with real WebPageTest/Lighthouse before prioritizing further fixes.
- GoZayaan-style upstream latencies are irrelevant here: `/api/flights/search` is the local mock; its 6 s/25 s client timeouts (`search/page.tsx:97`, `api.ts:8`) and no-store policy are untested with a slow provider.

## 8. Reproduction artifacts (gitignored)

- `docs/reverse-engineering/scratch/perf/perf_harness.js` — 3-repeat route harness, writes `measure.jsonl`
- `docs/reverse-engineering/scratch/perf/interactions.js` — results filter/offers tab/home prefetch probes, writes `interactions.json`
- `docs/reverse-engineering/scratch/perf/throttle_cls.js` — 100 ms RTT / 5 Mbps desktop diagnostic, writes `throttle_cls.json`
- `docs/reverse-engineering/scratch/perf/aggregate.js`, `inspect_results.py`, `stats.py`, `probe_api.py` — aggregation/inspection helpers
- Raw outputs: `measure.jsonl` (66 rows), `measure.log`, `aggregate.out`, `inspect.out`, `stats.out`, `interactions.log`, `throttle_cls.log`, `probe.out`, `timeline.out`
