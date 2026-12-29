# 09 — Web performance / Web Vitals audit

Auditor: `09-performance` · Date: 2026-12-29 · Scope: read-only runtime measurement + build-artifact inspection.

**What was measured**
- Pages: `/`, `/flights/search?from=DAC&to=CXB&depart=2027-01-20&tripType=one_way&adults=1&children=0&infants=0&cabin=economy`, `/flights/book` (with a real sample itinerary seeded in `sessionStorage`), `/auth/signup`, `/auth/login`, `/offers`, `/faq`.
- Profiles: desktop 1440×900 (no throttle) and mobile 390×844, DSF 2, CDP `Network.emulateNetworkConditions` 1.6 Mbps down / 750 kbps up / 150 ms RTT plus `Emulation.setCPUThrottlingRate` 4. Fresh browser context per page (cold cache). Chromium (`/usr/sbin/chromium`) via playwright-core.
- Metrics: Navigation Timing, resource count/transfer by bucket (script/CSS/font/image/fetch), font files, LCP element/time (PerformanceObserver), CLS session window (layout-shift), long tasks/TBT, DOM node count, `document.fonts`, computed styles/animations, 120-frame scripted scroll.
- Artifacts: `docs/audit/scratch/09-performance/` (scripts `measure.js`, `exp-font.js`, `anim-probe.js`, raw JSON, JPEG screenshots, `home.html`, `results.html`). Existing production build under `.next` inspected directly; **no `next build`, no installs, no source edits**.

**Two measurement paths (important for reading the numbers)**
1. `:3200` is `next dev`. At the documented `http://127.0.0.1:3200` the dev server **does not hydrate** in this environment (PERF-10); dev metrics were therefore re-taken at `http://localhost:3200`, where HMR is allowed and the app hydrates. Dev numbers are inflated by unminified dev JS (~965 KB vs ~343 KB prod) and are shown only for the dev/prod contrast.
2. Representative numbers come from the existing production build (`.next`, BUILD_ID at 21:00) served read-only with `next start -p 3210` for this audit and stopped afterwards. Because `:3210` is not in backend `FRONTEND_ORIGINS`, browser→API calls in the prod pass were fulfilled by a Playwright route handler (GET only, `Access-Control-Allow-Origin: *`) that proxies to `:8000`; this bypasses CDP throttling for API calls (local API time ~5 ms, mobile API durations shown are therefore optimistic vs a real 150 ms-RTT remote API). No backend or source change was made, no auth/registration POSTs were sent.

---

## 0. Executive summary

The production build is genuinely lean for this stage: no third-party scripts/fonts/analytics, no raster images (LCP is text), one 14.6 KB gz CSS file, 150–179 KB gz of route JS, 19–38 requests, FCP 0.83–0.86 s on a throttled phone, TBT 30–36 ms on most pages, and near-zero CLS on static pages. The static caching headers (HTML `s-maxage=31536000`; chunks/fonts `immutable`) are correct.

Three **P1** issues hold it back:

1. **PERF-01 — 80 KB Bengali webfont for five glyphs.** `Noto Sans Bengali` is 79,996 B and is downloaded on every page only to render `উড়াল` in the wordmark/hero stamp. All fonts total 136,356 B = **43.5%** of the 313,180 B subresource transfer on throttled mobile home; blocking the Bengali file in a controlled experiment saved **61 KB** and moved hydration/API start **285 ms earlier**.
2. **PERF-02 — `/flights/book` CLS 0.21 desktop / 0.46 mobile.** The booking view shows a `h-64` skeleton until `useEffect` reads `sessionStorage`, then swaps in a much taller page and shoves the footer; this fails Core Web Vitals on the main funnel. Mobile LCP is the late hydration block at 2.10 s.
3. **PERF-03 — `/flights/search` is client-rendered.** The SSR HTML is only a skeleton; throttled-mobile LCP is **2.09 s** because it waits for hydration (main JS ends ~1.84 s) and then a client `/api/flights/search` round-trip (starts 1.998 s). Making the page a Server Component that passes initial results to the client view removes the post-hydration waterfall (expected LCP ≈ FCP, ≤0.9 s).

Systemic patterns behind the rest: status/catalog data is always fetched **after hydration** (home 3 calls at ~2.0 s, login meta at 1.92 s, results search at 2.0 s); **header + footer each prefetch the same routes**, producing 15–25 RSC requests per page (half duplicates); every page preloads **four fonts / 136 KB** before critical JS; API GETs are explicitly `no-store` and send no `Cache-Control`; and the dev server at `127.0.0.1:3200` is non-interactive due to a missing `allowedDevOrigins`.

### Measured page metrics (production build)

Subresource transfer excludes the HTML document (`home` HTML is 13,070 B gz). KB = 1024 B.

| Page | Profile | TTFB ms | FCP ms | LCP ms | CLS | TBT ms | Req | Transfer | JS | CSS | Fonts | RSC req (KB) | DOM |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | desktop | 5 | 76 | 76* | 0.0004 | 0 | 35 | 343 KB | 167 | 15 | 133 | 15 (28) | 465 |
| `/flights/search` | desktop | 3 | 36 | 116 | 0.014 | 0 | 34 | 354 KB | 179 | 15 | 133 | 15 (28) | 583 |
| `/flights/book` | desktop | 4 | 40 | 40 | **0.2076** | 0 | 36 | 348 KB | 171 | 15 | 133 | 18 (29) | 185 |
| `/auth/signup` | desktop | 3 | 40 | 40 | 0 | 0 | 19 | 319 KB | 163 | 15 | 133 | 3 (8) | 243 |
| `/auth/login` | desktop | 5 | 60 | 60 | 0.0065 | 0 | 30 | 340 KB | 170 | 15 | 133 | 11 (21) | 127 |
| `/offers` | desktop | 3 | 44 | 44 | 0.0004 | 0 | 36 | 349 KB | 167 | 15 | 133 | 19 (33) | 156 |
| `/faq` | desktop | 3 | 40 | 40 | 0.0004 | 0 | 38 | 352 KB | 167 | 15 | 133 | 21 (36) | 146 |
| `/` | mobile | 153 | 860 | 908 | 0 | 110 | 20 | 306 KB | 150 | 15 | 133 | 3 (8) | 462 |
| `/flights/search` | mobile | 153 | 844 | **2092** | 0.0032 | 36 | 19 | 317 KB | 161 | 15 | 133 | 3 (8) | 580 |
| `/flights/book` | mobile | 152 | 860 | **2096** | **0.4609** | 69 | 21 | 311 KB | 153 | 15 | 133 | 6 (10) | 182 |
| `/auth/signup` | mobile | 153 | 836 | 836 | 0 | 32 | 19 | 319 KB | 163 | 15 | 133 | 3 (8) | 243 |
| `/auth/login` | mobile | 152 | 828 | **1952** | **0.0628** | 30 | 30 | 340 KB | 170 | 15 | 133 | 11 (21) | 127 |
| `/offers` | mobile | 152 | 864 | 864 | 0 | 36 | 17 | 306 KB | 150 | 15 | 133 | 3 (8) | 153 |
| `/faq` | mobile | 152 | 864 | 864 | 0 | 31 | 19 | 309 KB | 150 | 15 | 133 | 5 (11) | 143 |

\* Desktop home LCP is under-reported as a 6,868 px paragraph because the hero's `.rise` opacity animation hides the 112,439 px H1 from LCP (PERF-09); with reduced motion the LCP is the H1 at 116 ms. Mobile `/` LCP is the blurb paragraph (22,555 px) at 908 ms.

**Dev (`next dev`, `localhost:3200`) for contrast:** 949–998 KB transfer, 799–825 KB JS, home LCP 2,200 ms / results LCP 6,348 ms / login LCP 5,956 ms on throttled mobile with TBT ~200 ms; CLS reproduces (`/flights/book` 0.205 desktop / 0.461 mobile). Dev numbers are not a fair production verdict; see PERF-10 for why `127.0.0.1:3200` cannot be used for interactive checks at all.

---

## 1. What already works (evidence)

- **Lean, self-hosted asset graph.** No third-party origins, analytics, tag managers, icon packs or chart/date libraries; prod pages fetch only 8–12 JS chunks, 1 CSS file, 4 woff2 files and one 242–315 B SVG icon/favicon. Route JS is 150–179 KB transfer (536–589 KB decoded) including React 19 + Next 16 runtime; no page exceeds 354 KB subresource transfer on desktop or 340 KB on throttled mobile.
- **Static rendering and cache headers.** HTML responses carry `Cache-Control: s-maxage=31536000` with `x-nextjs-prerender`; hashed chunks/CSS/fonts carry `public, max-age=31536000, immutable`; gzip is active (e.g. 229,533 B main chunk → 72,558 B transfer).
- **Fonts are self-hosted with metric-adjusted fallbacks and `font-display: swap`.** `next/font` generated 26 `@font-face` rules but the browser only downloads the 4 faces it needs (Instrument Serif normal 15,040 B + italic 15,684 B, Manrope variable 24,436 B, Noto Bengali 79,996 B); text CLS measured **0** on signup/offers/faq and 0.0004–0.014 elsewhere; only the relevant Latin/Bengali unicode subsets load.
- **Good baseline Web Vitals on static routes (throttled mobile).** FCP 828–864 ms, TBT 30–36 ms, CLS 0; DOM 127–246 nodes; results-page CLS only 0.014 desktop / 0.0032 mobile despite the skeleton→data swap.
- **No LCP image dependency.** LCP is text on every page (H1/H2/hero paragraph); images are limited to a tiny inline/static SVG. There is no hero raster, carousel or webfont icon blocking paint.
- **Skeleton/empty/error states are implemented and measured.** Results renders `aria-busy="true"` skeletons (flight-results.tsx:302, 484); the home hero `h1` + email/CTA are readable before JS.
- **Reduced motion is respected.** `prefers-reduced-motion` disables `.rise` and `.drift` and smooth scrolling (globals.css:118-126).
- **Animations are compositor-friendly in practice.** 120-frame scroll test on prod home: p50 16.7 ms, p95 16.8 ms, 0 frames > 33 ms on desktop and under 4× CPU/throttled mobile; the only running animation is the transform-based marquee; no `will-change` overuse, 6 box-shadows, 1 `blur` layer, 1 `backdrop-filter`.
- **No runtime console/page errors in production flows** (all 7 pages: `pageErrors: []`, no failed asset requests, no hydration warnings).

---

## 2. Findings

| ID | Severity | Title | Evidence (summary) | Fix (summary) | Effort |
|---|---|---|---|---|---:|
| PERF-01 | **P1** | Replace the 80 KB Bengali webfont used for five glyphs with a subset or SVG wordmark | 2e926…woff2 = 79,996 B on every page; fonts = 136,356 B / 313,180 B (43.5%) on mobile home; only used for `উড়াল` (wordmark.tsx:23, page.tsx:69); blocking it saved 61 KB and 285 ms to hydration/API | Subset to U+0989 U+09A1 U+09BC U+09BE U+09B2 via pyftsubset + `next/font/local` single 400 weight, or inline SVG mark with aria-label; delete 3-weight Google font declaration | M |
| PERF-02 | **P1** | Reserve booking-page height so the sessionStorage skeleton swap stops causing CLS 0.21–0.46 | booking-view.tsx:71-82; prod CLS 0.2076 desktop (t=98 ms, footer shift) / 0.4609 mobile (t=2,071 ms); mobile LCP 2,096 ms is late hydration block | `min-h-[calc(100svh-70px)]` on loading state/main, layout-matched skeletons, drop `setTimeout(…,0)`, `useSyncExternalStore` for selection | S |
| PERF-03 | **P1** | Server-render flight results so LCP no longer waits for hydration + client fetch | search/page.tsx client-only Suspense; SSR HTML has `aria-busy=true` and no results; mobile API fetch starts 1,998 ms, LCP 2,092 ms | Async Server Component reads `searchParams`, fetches sample API server-side, passes `initialData` to `FlightResults`; client only refetches on edits | M |
| PERF-04 | **P2** | Render login availability notice before hydration or reserve its space | login-form.tsx:24-32 `/api/meta` at 1,917 ms → LCP 1,952 ms is notice DIV, CLS 0.0628 (FORM) | Server-fetch `/api/meta` and pass meta prop, or fixed-height notice slot | S |
| PERF-05 | **P2** | Stop duplicate RSC prefetches from header + footer Link sets | 15 RSC req / 7 unique routes (home, results), 25 / 12 (book), 21 / 10 (faq); 28–43 KB transfer, 85–119 KB decoded; SignupForm chunk 9.5 KB gz pulled on every page | `prefetch={false}` on footer links, duplicate brand link and secondary links; keep prefetch on header nav only | S |
| PERF-06 | **P2** | Preload only above-the-fold fonts; drop unused italic preload and unused Bengali weights | 4 font preloads (136,356 B) in head on every route; results doesn't use italic but fetches e63b… 15,684 B; layout.tsx declares Bengali 400/500/600 but all map to one 79,996 B file | Split Instrument Serif normal (preload) / italic (preload:false), remove 500/600 from Bengali, keep Manrope + Instrument normal preloads | S |
| PERF-07 | **P2** | Server-render airline strip and initial airport labels instead of post-hydration fetches | home `/api/catalog/airlines` + 2 `/api/catalog/airports` at 1,996–1,998 ms mobile; airline-strip.tsx:24-34 swaps 10→20 airlines; combobox resolves DAC/CXB labels after mount | Server component data source for airline strip + initial `airportsByCode` props; keep API for typing | M |
| PERF-08 | **P2** | Allow GET caching for catalog/meta; remove blanket `cache:no-store` | api.ts:23 `cache:"no-store"`; FastAPI catalog/meta/search responses have no Cache-Control/ETag; home repeats 3 calls per visit | `cache` option in `apiFetch`; FastAPI `Cache-Control`/`ETag` for catalog (`max-age=3600`, SWR) and meta (`max-age=30`); `Access-Control-Max-Age: 600` on CORS | S |
| PERF-09 | **P2** | Remove opacity:0 hero entrance; it excludes H1 from LCP and delays headline 650 ms | globals.css:90-111 + page.tsx:52; default desktop LCP = P 6,868 px @76 ms; reduced-motion LCP = H1 112,439 px @116 ms | Animate transform only / keep opacity 1; drop `.rise` above the fold; keep reduced-motion rules | S |
| PERF-10 | **P2** | Add 127.0.0.1 to `allowedDevOrigins` — dev never hydrates at documented URL | `.next/dev/logs/next-development.log` warns blocked `/_next/hmr` from 127.0.0.1; 127.0.0.1: date blank, no React root, 0 fetches on results; localhost:3200 works | `allowedDevOrigins: ["127.0.0.1","localhost"]` in next.config.ts + hydration smoke check on both hosts | S |
| PERF-11 | **P2** | Emit default search dates in SSR HTML instead of filling after hydration | use-today.ts:8-11 server snapshot `""` → HTML `input[type=date] value=""`; filled to 2027-01-12 only after hydration (~1.8 s mobile); flight-results.tsx:81-85 `today=null` + setTimeout(0) gates `apiQuery` when depart absent | Server-compute `todayISO()` and pass as prop; remove `setTimeout(…,0)` wrappers in widget/results | S |
| PERF-12 | **P3** | Reuse one `Intl.NumberFormat` instead of constructing per fare | format.ts:25-27 `new Intl.NumberFormat("en-IN")`; called 10× per results render, 4× home, 3× book | Module-level singleton `BDT` | S |
| PERF-13 | **P3** | Pause offscreen marquee; replace backdrop-blur/blur-3xl decorations | Home: 1 blur filter (460 px circle), 1 backdrop-filter (sticky header), 6 shadows, 1 infinite `uddol-drift` never paused; 20 duplicated marquee pills; scroll p95 16.8 ms / 0 dropped frames (no jank measured) | IntersectionObserver pause / fewer duplicate nodes; opaque header or remove blur; radial-gradient hero glow; keep reduced-motion | S |
| PERF-14 | **P3** | Split static header shell from session-aware client island; remove auth placeholder shift | site-header.tsx `use client`, chunk 010-22iy6t8lq.js 6,466 B gz on all pages; lines 61-62 empty 160 px placeholder → 0.0004 CLS shift (DIV.hidden…) | Server component for wordmark/nav; client island only for session links + mobile menu; fixed-width slot | M |

### Selected detail

**PERF-01 — the Bengali font.** Every route loads the whole 79,996 B Noto Sans Bengali (Bengali block U+0980–09FE etc.) while the only rendered string is `উড়াল` (5 codepoints counting the nukta) at 13 px in the wordmark and 28 px in the home stamp. The font is preloaded in the head at high priority; on the 1.6 Mbps profile it ties up half a second of bandwidth alongside the 72.6 KB main JS chunk. Blocking just that file (Playwright `page.route` abort) on `:3210` mobile home gave baseline→blocked: LCP 920→900 ms, TBT 78→48 ms, hydration/main-JS end 1,822→1,537 ms, API start 1,961→1,676 ms, load 1,914→1,627 ms, total transfer 313,180→251,728 B. An SVG wordmark or a 5-glyph woff2 subset also removes the entire 500/600 weight declarations and a `--font-bengali` dependency; if the client later supplies Bengali body copy, add a proper subset subset per weight and preload only used faces.

**PERF-02 — booking CLS.** `BookingView` initially renders only `<div className="h-64 … animate-pulse">` (booking-view.tsx:76-82); after hydration its effect reads `sessionStorage` and replaces this with the itinerary card + passenger form (~900+ px). The footer (which was visible at ~400 px) is pushed down; Layout Instability reported 0.2076 (desktop, single shift at 98 ms) and 0.4609 (mobile, t=2,071 ms) with source `FOOTER.mt-auto bg-ink text-paper`, both above the 0.1 "good" threshold; the mobile LCP element is the late "Booking is not connected yet" block at 2,096 ms. Fix has two parts: (a) start the booking page at least one viewport tall (`min-h-[calc(100svh-70px)]`) and render a skeleton matching the final layout's block heights so the footer never starts inside the viewport, (b) read the selection via `useSyncExternalStore` (or lift into a small client store) instead of `setTimeout(…, 0)`, so the first client render is already correct. Note: this page inherently needs client storage for the selection, so full SSR of the content is not required; the shift is fixable by reservation alone.

**PERF-03 — results LCP.** `src/app/(site)/flights/search/page.tsx` wraps a client component using `useSearchParams` in Suspense; all data fetching (`useEffect` + `setTimeout(0)` + `apiFetch("/api/flights/search…")`) runs after hydration. On the throttled phone, FCP paints the page chrome at 844 ms, main JS finishes ~1,836 ms, the API call starts 1,998 ms (route handler is local so 5 ms), and the H2 "Departing flights / Dhaka → Cox's Bazar" paints as LCP at 2,092 ms. Priority is valuable: the route already knows `searchParams` on the server; fetching the deterministic sample inventory server-side (the endpoint is ~30 ms local; add a short revalidate/`cache: 'force-cache'` or per-query memo) and passing `initialData` to the client component moves the results into the initial stream. Keep `FlightResults` interactive for filters/sort/two-leg selection; skip the initial client fetch when `initialData` matches the current `apiQuery` (and refetch on hash/search edits). Expected mobile LCP ≈ FCP (≤0.9 s) and removes the post-hydration API RTT from every results view; desktop LCP 116→~40 ms.

**PERF-05 — duplicate prefetch evidence.** On prod desktop, every linked GET path shows two `?_rsc=` requests with different `_rsc` ids (one per `<Link>` instance): header nav + footer both link to `/holidays`, `/stays`, `/visa`, `/offers`, `/auth/login`, `/auth/signup`; `/about`, `/contact`, `/faq`, `/terms`, `/privacy` appear twice from footer+header; `/` appears 3 times (header wordmark, footer brand, maybe home link). Home: 15 requests / 7 unique (28,198 B transfer). Results: 15 / 7 (28,198 B). Book: 25 / 12 (43,134 B, 119,014 B decoded). FAQ: 21 / 10 (37,276 B). In addition, route JS chunks are pre-fetched for linked routes: home loads `1mh-964xf30ha.js` (SignupForm, 9,566 B gz), `2-ue40fbvxqhl.js` (3,658 B) and `3gbne0h0ane6w.js` (4,658 B) starting at 134–135 ms, even though those forms are never rendered; FAQ pulls `39b5f27wi8i7n.js` (SearchWidget, 7,869 B gz) and the same login/signup chunks. Setting `prefetch={false}` on footer/duplicate links removes the duplicate RSC requests and most of the idle route-JS prefetch without hurting primary navigation (header nav remains prefetched). Trade-off: secondary navigation becomes a normal click (RSC fetch on click); measured cost of keeping all prefetches is 15–25 requests + 30–45 KB on every page load and mobile bandwidth contention with the results/API requests.

**PERF-06 — font preload hygiene.** Head preloads (all routes): `2e926…` 79,996 B, `82450…` 24,436 B, `d902bc…` 15,040 B, `e63b65…` 15,684 B. `document.fonts` on results lists Instrument Serif normal, Manrope, Noto Bengali (no italic) yet the italic file is fetched because the italic face is preloaded from layout. Same for pages without `<em>` display text. On slow links those 4 preloads start at t≈171–182 ms together with the 72,558 B runtime chunk; the main chunk finishes at ~1.8 s. Splitting the italic face out of the preload path and removing the unused Bengali weights (all three weights share one file, so only CSS/declaration overhead today) cleans up the critical path and saves ~15.7 KB on 5 of 7 audited routes.

**PERF-07/08 — home data waterfall & caching.** Home's SSR HTML has no airline list (the client renders a hard-coded 10-airline fallback and replaces it with the API's 20 after mount) and airport inputs show `DAC`/`CXB` codes until two `/api/catalog/airports?q=` calls resolve to city labels. On throttled mobile all three fetches start at 1,996–1,998 ms (LCP was 908 ms) — after users can already see and interact with the widget. `apiFetch` hardcodes `cache: "no-store"` (api.ts:23) and the FastAPI handlers set no `Cache-Control`/`ETag`, so every visit repeats these calls; static asset caching, by contrast, is already correct (`immutable`, one-year). Server-render the airline data and initial airport labels, and let GET catalog/meta use HTTP caching (`Cache-Control` + `ETag`) with client `cache` default; keep `no-store` only for auth/booking POSTs.

**PERF-09 — hero animation hides LCP.** Default desktop home produced only one LCP entry: `<p>` "Sample fares on this site…" 6,868 px attempt at 76 ms. With `MOTION=reduce` (`.rise` disabled via `prefers-reduced-motion`), the same page reported `<h1>` "A little lift for every journey." 112,439 px at 116 ms. The difference is the `.rise` keyframe starting at `opacity: 0` on the wrapper around eyebrow/H1/blurb (page.tsx:52, globals.css:90-111). Chrome excludes opacity-0 content from LCP, so the reported 76 ms is not the real hero paint and the real headline fades in over 0.65 s. Animating only `transform` (opacity 1 from the start) keeps the design intent and makes the metric honest; on mobile the H1 remains smaller than the blurb paragraph by layout, so the blurb is legitimately the LCP there.

---

## 3. Quick wins

In order of value per effort:

1. **PERF-10** — add `allowedDevOrigins: ["127.0.0.1","localhost"]` to `next.config.ts` (1 line, restart dev). Restores interactivity at the URL everyone is using; unblocks QA/E2E and perf checks.
2. **PERF-01** — subset the Bengali mark to 5 glyphs or inline SVG; remove 3-weight Google font. ~−76 KB on every page, ~0.3 s earlier hydration on 1.6 Mbps mobile (measured via block experiment).
3. **PERF-02** — `min-h-[calc(100svh-70px)]` on the booking loading shell + layout-matched skeleton. Drops `/flights/book` CLS from 0.21/0.46 to near zero.
4. **PERF-05** — `prefetch={false}` on footer links, the duplicate wordmark link and secondary auth/nav links. Cuts RSC requests roughly in half (15→7 etc.) and stops unrelated form/route JS loading on every page.
5. **PERF-09** — remove `opacity: 0` from the hero rise keyframes (transform-only). Real H1 becomes the LCP candidate; removes 650 ms fade-in of the headline.
6. **PERF-06** — stop preloading the italic cut and drop unused Bengali weights (fold into PERF-01 if SVG). Saves 15.7 KB + one preload on pages with no italic.
7. **PERF-12** — hoist `Intl.NumberFormat` singleton in `src/lib/format.ts`. One-line; removes per-fare allocations during hydration/sort.
8. **PERF-08** — add `Cache-Control`/`ETag` to FastAPI catalog/meta and a `cache` option to `apiFetch`; removes 3 requests on repeat home visits.
9. **PERF-04 / PERF-11** — server-provide `/api/meta` and today's date; removes login CLS 0.063 and the blank-date flash.

---

## 4. Verification steps for the fixes

Re-run the audit harness (scripts are in `docs/audit/scratch/09-performance/`; no installs needed):

```bash
cd /home/rownak/Projects/uddol
# 1) dev check at BOTH hosts (requires PERF-10 fix + dev restart)
BASE=http://127.0.0.1:3200 MODE=desktop PAGES=home,results,book OUT=docs/audit/scratch/09-performance/verify-dev-127.json node docs/audit/scratch/09-performance/measure.js
# expect: results fetches contain /api/flights/search, book shows booking content, no HMR errors

# 2) production build on a spare port (do not disturb :3200); restart between source changes
node_modules/.bin/next start -p 3210   # after the implementation wave has built .next
BASE=http://127.0.0.1:3210 PROXY_API=1 MODE=mobile PAGES=home,results,book,signup,login,offers,faq OUT=docs/audit/scratch/09-performance/verify-prod-mobile.json node docs/audit/scratch/09-performance/measure.js
BASE=http://127.0.0.1:3210 PROXY_API=1 MODE=desktop PAGES=home,results,book,signup,login,offers,faq OUT=docs/audit/scratch/09-performance/verify-prod-desktop.json node docs/audit/scratch/09-performance/measure.js
```

Targets / assertions (throttled mobile 390×844, 1.6 Mbps / 150 ms / 4× CPU):

| Finding | Check | Before | Target |
|---|---|---|---|
| PERF-01 | font bytes in `resources.buckets.font.transfer` and Bengali file absence in `fontFiles` | 136,356 B (79,996 B Bengali) | ≤ 60,000 B total; no >30 KB woff2 |
| PERF-02 | `/flights/book` CLS (desktop & mobile), LCP element | 0.2076 / 0.4609; LCP 2,096 ms | CLS ≤ 0.02 both; LCP ≤ 1.2 s |
| PERF-03 | `/flights/search` mobile LCP + `fetches` timestamps; SSR HTML contains "Departing flights" | LCP 2,092 ms; fetch at 1,998 ms; SSR has `aria-busy=true` only | LCP ≤ 950 ms; no client `/api/flights/search` on first load; `curl :3210/flights/search?...` contains result heading |
| PERF-04 | login LCP element + CLS | LCP 1,952 ms notice; CLS 0.0628 | LCP ≤ 950 ms; CLS ≤ 0.01 |
| PERF-05 | count `?_rsc=` fetches & unique paths; count JS chunks on home | 15–25 RSC / 7–12 unique; SignupForm chunk on home | ≤ unique count (no duplicate paths); home no SignupForm/LoginForm chunks |
| PERF-06 | number of font preloads in `curl -s :3210/ \| grep -c 'rel="preload".*font'`; italic file not fetched on results | 4 preloads; e63b65 in results `fontFiles` | 2–3 preloads; results has no e63b65 |
| PERF-07/08 | home non-RSC API fetches; response headers | 3 fetches at ~2.0 s; no Cache-Control | 0 fetches on home; `Cache-Control` + `ETag` present; repeat visit 0 catalog requests |
| PERF-09 | desktop home LCP element | P 6,868 px @76 ms (with .rise) | H1 "A little lift for every journey." (112,439 px) at ~FCP |
| PERF-11 | `curl -s :3210/ \| grep -o 'type="date"[^>]*value="[^"]*"'` | `value=""` | `value="<today+14>"` present |
| PERF-13 | `anim-probe.js` + computed animation play state | 1 infinite running animation | paused when out of viewport; no scroll regression (p95 ≤ 16.8 ms) |

Also:
- Confirm production flows stay error-free: `pageErrors=[]`, no console errors, no failed requests in the verify JSON.
- After implementation: `npm run typecheck`, `npm run lint`, `npm run build` (superbrain/integration, not during this audit), then re-run the harness against the new build.
- Screenshots for visual diff at 1440×900 and 390×844 are produced by `measure.js` when `SCREEN_DIR` is set (JPEG, viewport only).

---

## 5. Open questions / risks

- **Measurement environment.** All timings are Chromium only, single run per page; server is a loopback `next start` (HTTP/1.1, no CDN/HTTP2/Brotli edge). Mobile throttling emulates the network + 4× CPU but localStorage/sessionStorage/disk are local. In the prod pass, API calls were fulfilled in-process by the Playwright route (CORS workaround for the non-allow-listed `:3210`), so API RTTs are optimistic; a remote API over 150 ms RTT would make PERF-03/04/07's client-fetch LCPs worse by ~150–300 ms. The P1 fixes (SSR data, font subset) reduce dependence on that RTT either way.
- **Dev server anomaly.** PERF-10 is inferred from the Next dev log plus hydration probes on both hostnames; I did not restart the shared dev server (forbidden in this wave). After adding `allowedDevOrigins`, someone should confirm a clean `next dev` boot hydrates from 127.0.0.1; a `next dev` restart is required.
- **Vision not used.** `vision_analyze` was not needed; visual state was verified through DOM text, computed styles and screenshots saved in scratch. If design wants the Italic preload retained for FOUT/visual reasons, PERF-06's saving is only 15.7 KB and can be accepted as a trade-off; PERF-01 remains the main font win.
- **SSR results/book decisions affect architecture.** PERF-03 changes `/flights/search` from a statically prerendered shell to a dynamic/server-fetched route (needs a caching decision for the sample API; must keep working if the provider later becomes remote/slow, and preserve the `sampleData`/honest-state labelling). PERF-02 can be solved purely in CSS/skeleton layout; do not make the booking selection server-authoritative just for CLS.
- **Server Component for `AirlineStrip`** interacts with the honesty requirement ("sample carrier list"): the server must not call the live provider for this; use the same local catalog/sample source. If the catalog stays client-fetched, add a persistent client cache/HTTP cache rather than re-fetching on every mount.
- **Prefetch trade-off.** PERF-05's `prefetch={false}` on footer links slightly increases click-to-navigate time for those secondary pages. Proposed rule: keep prefetch on primary header nav and the primary search/auth CTAs; disable on footer/legal/duplicate brand links. Re-measure navigation timing after change.
- **Caching + freshness.** PERF-08's `Cache-Control` on `/api/meta` and catalog must not mask changes to availability flags/airline inventory in demos; short max-age (30–300 s) + ETag keeps it fresh while eliminating repeat traffic. Keep auth POSTs strictly `no-store`.
- **Not checked:** memory usage/heap growth, service-worker/offline behavior (none exists), 404 page, secondary routes (`/stays`, `/holidays`, `/visa`, `/about`, `/contact`, `/terms`, `/privacy`, `/account`, `/auth/forgot-password`), real mobile devices/Safari, Lighthouse/WebPageTest scores (no installs allowed), and production CDN/TLS behaviour. `/account` is auth-dependent and was not exercised; `book` was seeded with a real API itinerary in `sessionStorage` rather than clicking through, which may miss navigation-specific cost.
