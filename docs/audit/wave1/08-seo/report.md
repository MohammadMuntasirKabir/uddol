# 08 — Technical SEO & structured data

**Role:** technical SEO specialist · **Date:** 2026-12-29 · **App:** http://127.0.0.1:3200 (Next.js 16.5.3 dev, 20 routes) · **Scope:** rendered HTML/head for every route, crawl/index controls, structured data, heading semantics, URL structure. Read-only on source; no submissions to auth forms; no builds.

---

## 0. Executive summary

No **P0** ship-blockers. **6 × P1, 7 × P2, 2 × P3** findings (`findings.json`).

The SEO foundation is a *skeleton only*. What exists is clean: sensible lowercase URLs, unique page `<title>`s through a working `%s · Uddol` template, correct `404` status codes with auto-noindex, server-rendered marketing copy, one `<h1>` per public page, favicon + SVG icon, `<html lang="en">` and a viewport meta. What is missing is everything that turns that skeleton into an indexable, shareable product:

- **No `<link rel="canonical">` on any of the 17 routes** and no `metadataBase` anywhere (SEO-01).
- **Every route ships the identical meta description** — “Uddol is a Bangladesh-based travel platform … *Placeholder copy — final content pending.*” — while page metadata exports carry only a one-word title (SEO-02).
- **`/robots.txt` and `/sitemap.xml` both return HTML 404s**; there is no `robots.ts`, `sitemap.ts` or `manifest.ts` (SEO-03, SEO-11).
- **All utility routes are indexable**: `/flights/search` (infinite `from/to/depart` query space) returns 200 with no robots meta; `/flights/book` and `/account` return 200 with only a skeleton in the HTML (no `<h1>`, no text); `/auth/*` is indexable with sidebar marketing copy (SEO-04).
- **Zero Open Graph / Twitter tags and zero OG images** on every route (SEO-05); **zero JSON-LD** — no Organization, WebSite, FAQPage or BreadcrumbList (SEO-06).
- **No environment gate**: the dev/preview server is indexable and there is no `NEXT_PUBLIC_SITE_URL` envar (SEO-07).
- **Heading defects**: auth pages put an `<h2>` before the `<h1>` and have no `<main>`; `/flights/search` renders `<h1>→</h1>` with no query params and raw `DAC → CXB` codes in SSR; four footer `<h2>`s appear on every page; FAQ questions have no heading semantics (SEO-08, SEO-09, SEO-14).
- **Strategy gaps for a Bangladesh-first brand**: no indexable flights landing page (primary nav “Flights” is `/#search-ticket`), no Bangla language signals / hreflang plan, thin “coming soon” verticals indexable as-is (SEO-10, SEO-12, SEO-13).

The highest-impact work is small and centralised: one `src/content/seo.ts` map + one `src/lib/seo.ts` helper, four new App Router metadata files (`robots.ts`, `sitemap.ts`, `manifest.ts`, plus `not-found` metadata), one OG image, and one JSON-LD component. Implement SEO-01 → SEO-07 first; they fix the majority of the visible damage.

> **Environment caveat (verified twice):** in this session headless Chromium did not complete React hydration on the running dev server — the HMR WebSocket handshake fails (`ws://127.0.0.1:3200/_next/hmr … ERR_INVALID_HTTP_RESPONSE`), no React fiber keys attach, no API requests fire, and `/account` / `/flights/book` stay on skeletons. All findings above are based on **server-rendered HTML/head**, source inspection, and `curl`; they do not depend on hydration. Client-only states should be re-verified by QA once the dev server/hydration is confirmed healthy.

---

## 1. What already works (evidence)

| Area | Evidence |
|---|---|
| Route coverage | 16 content routes + custom 404 all return the expected status: 16 × `200`, `/does-not-exist` → `404`. |
| Unique page titles | 16/16 route titles are unique; root template `%s · Uddol` (`src/app/layout.tsx:29`) produces e.g. `Offers · Uddol`, `FAQ · Uddol`; home default title is 51 chars. Only the 404 reuses the home title (SEO-15). |
| Correct 404 behaviour | `curl -I /does-not-exist` → `404` with custom page, H1 “This page never made it to the gate.”, automatic `<meta name="robots" content="noindex"/>`. Missing `/robots.txt` and `/sitemap.xml` also return real `404`s (not soft 200s). |
| URL structure | Clean, lowercase, no IDs: `/flights/search`, `/flights/book`, `/auth/signup`, `/offers`, `/stays`, `/holidays`, `/visa`, `/about`, `/contact`, `/faq`, `/terms`, `/privacy`. Trailing slash normalises via `308` (`/offers/` → `/offers`). No duplicate host/path variants observed. |
| Internal links & anchors | Every internal `href` crawled resolves `200`; `/#search-ticket` exists (`id="search-ticket"`, `src/app/(site)/page.tsx:78`); `/terms#refunds` exists; terms/privacy TOC anchors (`#about`, `#bookings`, `#refunds`, `#accounts`, `#collect`, `#use`, `#rights`) have matching IDs (`src/components/legal-page.tsx:33`). |
| Semantic landmarks (public pages) | `(site)/layout.tsx` renders `<header>`, `<nav aria-label="Primary">`, `<main>`, `<footer>`. One `<h1>` on every public page including 404; marketing pages are fully server-rendered (home 2,411 chars of main text, /about 1,013, /faq 1,008, /offers 751). |
| Server-rendered content | Auth pages render full forms + H1 in SSR; `/flights/search` renders its shell and H1 in SSR (results are client-fetched). No fake content or hidden cloaking. |
| Basic head plumbing | `<html lang="en">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`, `<link rel="icon" href="/favicon.ico" sizes="48x48">`, `<link rel="icon" href="/icon.svg" sizes="any">` present on all routes. |
| Honesty guardrails | No fake `AggregateRating`/`Review`/`Offer` schema, no fabricated review counts, sample-fare labels visible in page copy. Nothing in the head makes a false live-service claim. |
| Not-found experience | Custom 404 retains headerless Wordmark, H1, two recovery links (`/`, `/#search-ticket`) and noindex. |

---

## 2. Findings

| ID | Severity | Title | Evidence | Fix (summary — full text in `findings.json`) | Effort |
|---|---|---|---|---|---|
| SEO-01 | **P1** | Add self-referencing canonicals and `metadataBase` on every route | 0 `<link rel="canonical">` across 17 routes; `src/app/layout.tsx:26-33` has title + description only; no `metadataBase` in repo | Per-page `alternates: { canonical: path }` via a `pageMetadata()` helper; `metadataBase` from `NEXT_PUBLIC_SITE_URL` in root layout; never set canonical in root layout | M |
| SEO-02 | **P1** | Replace shared placeholder description and one-word titles with unique per-route metadata | Same 132-char description (incl. “Placeholder copy — final content pending.”) on every route; metadata exports set `title` only (`faq/page.tsx:7`, `offers/page.tsx:8`, `visa/page.tsx:4`); titles `Offers · Uddol`, `Visa · Uddol` | Create `src/content/seo.ts` lookup (unique titles 50–60 chars, descriptions 140–158 chars, no placeholder wording); consume via helper; home title `{ absolute: … }`; suggested titles in findings.json | M |
| SEO-03 | **P1** | Serve `robots.txt` and `sitemap.xml` (currently 404 HTML) | `curl /robots.txt` → `404 text/html`; `/sitemap.xml` → `404 text/html`; no `src/app/robots.ts` / `sitemap.ts`; no `public/` | `src/app/robots.ts` (allow all + sitemap + host when indexable; disallow all when not); `src/app/sitemap.ts` (10 indexable marketing routes only, absolute URLs, exclude search/book/account/auth) | S |
| SEO-04 | **P1** | Noindex the utility and dynamic pages (search, booking, account, auth) | All routes 200 with no robots meta; `/flights/search?from=ZZZ&to=QQQ&depart=notadate` → 200; `/flights/book` and `/account` 200 with SSR skeleton only (0 text chars, no H1); `/auth/*` 200 and indexable | `robots: { index: false, follow: true }` on `/flights/search`, `/flights/book`, `/account`, `/auth/{signup,login,forgot-password}`; exclude from sitemap; do **not** Disallow them in robots.txt | S |
| SEO-05 | **P1** | Add Open Graph/Twitter metadata and a branded 1200×630 OG image | 0 `og:*` and 0 `twitter:*` tags on 17 URLs; no OG/Twitter image files | Root OG/Twitter base fields + per-page title/description/url; explicit `images` pointing to static `public/og/uddol-og.png` (paper & ink, no external assets) so child `openGraph` cannot drop it; twitter `summary_large_image` | M |
| SEO-06 | **P1** | Add site-wide Organization + WebSite JSON-LD and safe `JsonLd` component | 0 `application/ld+json` blocks across all routes; no schema helper | `src/lib/schema.ts` `@graph` (Organization: Uddol / উড়াল, url, logo, areaServed BD; WebSite: inLanguage `en-BD`, publisher ref); `src/components/json-ld.tsx` escaping `<`; render once in root layout; no fake sameAs/contactPoint/ratings | M |
| SEO-07 | **P2** | Gate indexing by environment and add `NEXT_PUBLIC_SITE_URL` | `.env.example` only holds `NEXT_PUBLIC_API_BASE_URL`; `grep NEXT_PUBLIC_SITE_URL` → nothing; dev server is indexable (no robots meta, no X-Robots-Tag) | Add `NEXT_PUBLIC_SITE_URL` + `NEXT_PUBLIC_SITE_INDEXABLE` (default off); centralise `SITE_URL`/`IS_INDEXABLE`; when off: robots disallow `/`, global noindex, `X-Robots-Tag` header via `next.config.ts`; document in `.env.example`/README | S |
| SEO-08 | **P2** | Fix empty search H1, raw-code SSR heading, duplicated Filters H2 and missing no-param state | SSR `/flights/search` (no params) → `<h1>→</h1>`, no message/empty state; with params H1 `DAC → CXB` (city names only after fetch); `<h2>Filters</h2>` twice (`flight-results.tsx:220-269`, `filter-panel.tsx:85`) | Fallback H1 “Search flights” / city names from query; proper no-param empty state; single Filters heading; keep page noindex; future indexable route pages need server rendering + `generateMetadata` | M |
| SEO-09 | **P2** | Auth pages start with an H2 and have no `<main>` landmark | Heading order on `/auth/signup`, `/auth/login`, `/auth/forgot-password`: `<h2>` sidebar tagline (`src/app/auth/layout.tsx:48`) then `<h1>`; no `<main>` (right column plain `<div>`, lines 71–91) | Sidebar tagline `<h2>` → `<p>`; wrap right column content in `<main>` (`auth/layout.tsx:89`); optional `<header>`/`<aside aria-label>`; verify H1 is first heading | S |
| SEO-10 | **P2** | Decide index status of placeholder verticals and sample offers | SSR main text: `/stays` 663, `/holidays` 672, `/visa` 632, `/offers` 751 chars; all indexable with one-word titles; offers are explicitly sample codes | Expand to useful content (300–500+ words) before launch or `noindex, follow` + remove from sitemap; never add Offer/Product schema for sample promos | S |
| SEO-11 | **P2** | Add web manifest, apple-touch-icon and theme-color | `/manifest.webmanifest` → 404; head has only favicon 48×48 + `icon.svg` (`sizes=any`, 64×64 viewBox); no manifest link, apple-touch-icon, theme-color; no `viewport` export | `src/app/manifest.ts` (name, short_name, start_url, display, colors #F6F0E4, lang en-BD, SVG + 192/512 PNG icons); `src/app/apple-icon.tsx`; `viewport` export with `themeColor`; generate PNGs from `icon.svg` | S |
| SEO-12 | **P2** | Mark Bengali text `lang="bn"` and settle Bangla/English locale + hreflang strategy | `<html lang="en">` everywhere; `উড়াল` without lang tag in `wordmark.tsx:22-23` and home stamp (`content/home.ts:8`); no `alternates.languages`/hreflang, no `/bn`; Noto Sans Bengali loaded (`layout.tsx:19-24`) | Add `lang="bn"` to Bangla spans now; do not fake hreflang; open question: `/bn/...` prefix with reciprocal `en-BD`/`bn-BD`/`x-default`, translated metadata and sitemap alternates, or accept English-only | M |
| SEO-13 | **P2** | No indexable flights hub: primary nav “Flights” is a fragment and search is utility-only | `src/content/site.ts:8` nav Flights → `/#search-ticket`; footer same; no `/flights` route; home destination cards link to noindex `/flights/search?from=DAC&to=…` | Add indexable `/flights` landing page (H1 “Flights from Bangladesh”, honest sample note, search entry, popular routes/FAQ), point nav/footer there, add to sitemap; programmatic route pages only once live inventory + unique content exist | M |
| SEO-14 | **P3** | Remove footer H2 noise and give FAQ questions heading semantics | 4 footer `<h2>` on every public page (`site-footer.tsx:26,42`); `/faq` questions only inside `<summary>` (`faq/page.tsx:25-35`) | Footer labels → styled `<p>` + `aria-labelledby`/labelled `<nav>`; FAQ → `<h3>` + button/region disclosure or always-visible `<h3>Q</h3><p>A</p>` | S |
| SEO-15 | **P3** | Custom 404 page inherits homepage title/description | `/does-not-exist` → 404 but `<title>Uddol — flights, stays and visas, arranged with care</title>` + home description; `not-found.tsx` exports no metadata (noindex auto present) | Add `export const metadata = { title: "Page not found", description: …, alternates: { canonical: null } }` in `src/app/not-found.tsx`; verify title `Page not found · Uddol`, 404 status, noindex | S |

### 2.1 Route audit matrix (server-rendered head)

`Desc` is identical for all routes: “Uddol is a Bangladesh-based travel platform for flights, stays, holidays and visas. Placeholder copy — final content pending.” No route has canonical, OG/Twitter tags, JSON-LD or `robots` meta; the 404 has auto `noindex`. Recommended index column is the target state.

| Route | `<title>` | HTTP | Canonical | OG/Twitter | Recommended index |
|---|---|---|---|---|---|
| `/` | Uddol — flights, stays and visas, arranged with care | 200 | missing | none | index |
| `/flights/search` (+ any query string) | Flight results · Uddol | 200 | missing | none | **noindex, follow** |
| `/flights/book` | Passenger details · Uddol | 200 | missing | none | **noindex, follow** |
| `/auth/signup` | Create your account · Uddol | 200 | missing | none | **noindex, follow** |
| `/auth/login` | Sign in · Uddol | 200 | missing | none | **noindex, follow** |
| `/auth/forgot-password` | Forgot password · Uddol | 200 | missing | none | **noindex, follow** |
| `/account` | Your account · Uddol | 200 | missing | none | **noindex, follow** |
| `/offers` | Offers · Uddol | 200 | missing | none | index (thin — see SEO-10) |
| `/stays` | Stays · Uddol | 200 | missing | none | index if expanded, else noindex |
| `/holidays` | Holidays · Uddol | 200 | missing | none | index if expanded, else noindex |
| `/visa` | Visa · Uddol | 200 | missing | none | index if expanded, else noindex |
| `/about` | About · Uddol | 200 | missing | none | index |
| `/contact` | Contact · Uddol | 200 | missing | none | index |
| `/faq` | FAQ · Uddol | 200 | missing | none | index |
| `/terms` | Terms & conditions · Uddol | 200 | missing | none | index |
| `/privacy` | Privacy policy · Uddol | 200 | missing | none | index |
| 404 | Uddol — flights, stays and visas, arranged with care | 404 | missing | none | noindex (automatic, keep) |
| `/robots.txt` | — (404 HTML) | 404 | — | — | must become 200 `text/plain` |
| `/sitemap.xml` | — (404 HTML) | 404 | — | — | must become 200 XML |
| `/manifest.webmanifest` | — (404 HTML) | 404 | — | — | must become 200 JSON |

### 2.2 Implementation blueprint

**New files**

```
src/content/seo.ts              # per-route title/description/noindex/inSitemap/updated (placeholders, swappable)
src/lib/seo.ts                  # SITE_URL, IS_INDEXABLE, pageMetadata(key), absoluteUrl(path)
src/app/robots.ts               # MetadataRoute.Robots
src/app/sitemap.ts              # MetadataRoute.Sitemap
src/app/manifest.ts             # MetadataRoute.Manifest
src/app/apple-icon.tsx          # 180x180 ImageResponse (or apple-icon.png)
src/lib/schema.ts               # organisationGraph(), faqPage(), breadcrumbList()
src/components/json-ld.tsx      # <JsonLd data={...} />
public/og/uddol-og.png          # static 1200x630 OG card (generated from brand tokens)
public/icons/icon-192.png, icon-512.png
.env.example                    # NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_SITE_INDEXABLE
```

**Environment / metadata base (`src/lib/seo.ts`, `src/app/layout.tsx`)**

```ts
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3200").replace(/\/$/, "");
export const IS_INDEXABLE = process.env.NEXT_PUBLIC_SITE_INDEXABLE === "true";
```
Root layout:
```ts
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Uddol — flights, stays and visas from Bangladesh", template: "%s · Uddol" },
  description: seo.home.description,
  applicationName: "Uddol",
  manifest: "/manifest.webmanifest",
  openGraph: { type: "website", siteName: "Uddol", locale: "en_BD" },
  twitter: { card: "summary_large_image" },
  // NO alternates.canonical here — it would be inherited by every page.
};
export const viewport: Viewport = { themeColor: "#F6F0E4", colorScheme: "light" };
```
Do not set `openGraph.title/description/url/images` only at root if child `openGraph` objects replace them — always build the complete `openGraph` in the per-page helper.

**Per-page metadata helper**

```ts
// src/content/seo.ts
export const seo = {
  home:    { path: "/", title: "Uddol — flights, stays and visas from Bangladesh", description: "…", absoluteTitle: true },
  offers:  { path: "/offers", title: "Launch offers & rewards (sample)", description: "…" },
  faq:     { path: "/faq", title: "Flight, booking & account FAQs", description: "…" },
  search:  { path: "/flights/search", title: "Flight search", description: "Search sample fares…", noindex: true, inSitemap: false },
  // … one entry per route
} as const;
```
```ts
// src/lib/seo.ts
export function pageMetadata(key: SeoKey): Metadata {
  const e = seo[key];
  const ogTitle = `${e.title} · Uddol`;
  return {
    title: "absoluteTitle" in e && e.absoluteTitle ? { absolute: e.title } : e.title,
    description: e.description,
    alternates: e.noindex ? undefined : { canonical: e.path },
    openGraph: {
      type: "website", siteName: "Uddol", locale: "en_BD", url: e.path,
      title: ogTitle, description: e.description,
      images: [{ url: "/og/uddol-og.png", width: 1200, height: 630, alt: "Uddol — flights, stays and visas" }],
    },
    twitter: {
      card: "summary_large_image", title: ogTitle, description: e.description,
      images: ["/og/uddol-og.png"],
    },
    robots: e.noindex ? { index: false, follow: true } : { index: IS_INDEXABLE, follow: IS_INDEXABLE },
  };
}
```
Use `export const metadata = pageMetadata("faq")` in every page. For `/flights/search`, do **not** read `searchParams` into canonical/title; keep it noindex. If route pages become indexable later, switch to `generateMetadata({ searchParams })` and server-side data.

**`src/app/robots.ts`**
```ts
import type { MetadataRoute } from "next";
import { IS_INDEXABLE, SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  if (!IS_INDEXABLE) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/" }], // do not Disallow the noindex routes
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
```
Staging belt-and-braces: `next.config.ts` → `headers()` adds `X-Robots-Tag: noindex, nofollow` for `/:path*` when `!IS_INDEXABLE`. (NEXT_PUBLIC_* is inlined at build time; server-only `SITE_INDEXABLE` is an alternative if runtime toggling is required.)

**`src/app/sitemap.ts`** — iterate the `seo` entries where `inSitemap !== false`; emit `{ url: ${SITE_URL}${path} }` only. Exclude `/flights/search`, `/flights/book`, `/account`, `/auth/*`. No `priority`/`changefreq` (ignored by Google); add `lastModified` only when a real content date exists. Add `/flights` when SEO-13 lands.

**OG image strategy (no external assets)**
- Generate one static 1200×630 PNG from Uddol tokens (paper background, ink rule, marigold accent, `uddol.` wordmark + `উড়াল` if a Bengali font is bundled, tagline, dashed route arc) and commit `public/og/uddol-og.png`. Use a one-off Node script with `next/og`'s `ImageResponse` (OFL TTFs committed under `src/assets/fonts/`) or a Chromium screenshot of a static HTML card. No network fetch at request time, no stock assets.
- Reference it explicitly from `pageMetadata` (as above) so the OG image survives any child `openGraph` override. Optionally add per-section cards later (`public/og/offers.png`), or colocated `opengraph-image.tsx` routes, and verify with `curl` + Sharing Debugger / X Card validator.
- `og:image` must be absolute in output — guaranteed by `metadataBase` + relative `images` entries.

**Structured data**
```ts
// src/lib/schema.ts — emit one @graph in root layout
export function organisationGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Uddol",
        alternateName: "উড়াল", url: SITE_URL,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.svg` },
        areaServed: { "@type": "Country", name: "Bangladesh" } },
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: "Uddol",
        inLanguage: "en-BD", publisher: { "@id": `${SITE_URL}/#organization` } },
    ],
  };
}
```
- `src/components/json-ld.tsx` renders `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />` once in root layout (server component).
- **No** `sameAs`, `contactPoint`, `address`, ratings, offers or credentials until real data exists; `hello@uddol.example` / `+880 1XXX-XXXXXX` are placeholders and must not be published as schema. Upgrade Organization to `TravelAgency` once verified NAP + licence details arrive.
- **FAQPage**: defer until FAQ copy is final. It is *eligible* (all Q&A are in the DOM inside `<details>`, answers visible when expanded), but Google restricts FAQ rich results mostly to authoritative gov/health sites, and placeholder answers are not worth marking up. When added, generate from the same `faqs` array rendered visibly, exactly matching text.
- **BreadcrumbList**: skip for now — the IA is flat and there is no visible breadcrumb; add only together with a visible trail (e.g. `PageHeader` gains a `crumbs` prop) and matching JSON-LD on subpages.

**Heading restructure**
1. `auth/layout.tsx`: sidebar `<h2>` → `<p>`; wrap the right column (`line 89`) in `<main>`; optional `<header>` for the back link, `<aside aria-label>` for the panel. Result: H1 first on `/auth/signup`, `/auth/login`, `/auth/forgot-password`.
2. `flights/flight-results.tsx`: H1 = `Flights from {originCity} to {destinationCity}` once known, fallback `Search flights` (never `→` / raw codes on empty); render a proper no-param empty state with search CTA. Only one `<h2>Filters</h2>` in the DOM.
3. `site-footer.tsx`: footer labels from `<h2>` to styled `<p id>` + `aria-labelledby` on lists (or wrapped in labelled `<nav>`); removes 4 `<h2>`s per page from the outline.
4. `faq/page.tsx`: render each question as `<h3>` (either disclosure with `<button aria-expanded aria-controls>` + region, or always-visible `<h3>Q</h3><p>A</p>`); FAQ answers are short so always-visible is the most crawlable.
5. Home: keep one H1; with the final content pack make it carry route intent (e.g. “Flights, stays and visas, arranged with care”) while retaining the editorial voice; the current hero headline is brand poetry only.

**Bangladesh-market language notes**
- `lang="bn"` on every Bengali run (`উড়াল` in `Wordmark`, home stamp) — cheap, correct.
- Do not publish `hreflang` until a translated page exists. If a Bangla edition is planned: path prefix (`/bn/...`), one `<html lang="bn-BD">` document per locale, reciprocal `alternates.languages: { "en-BD": "/...", "bn-BD": "/bn/...", "x-default": "/..." }`, translated titles/descriptions and sitemap `alternates`. Query-param or cookie locale switching is not indexable.
- `og:locale` `en_BD` (with `og:locale:alternate` `bn_BD` only when `/bn` exists).
- Bangla content is likely a significant organic demand gap in BD; flag to product/content, not a technical blocker.

---

## 3. Quick wins (in order)

1. **Stop indexation leaks (SEO-04, S):** add `robots: { index: false, follow: true }` to `/flights/search`, `/flights/book`, `/account`, `/auth/signup`, `/auth/login`, `/auth/forgot-password`. One helper + six metadata lines.
2. **Crawl files (SEO-03, S):** `src/app/robots.ts` + `src/app/sitemap.ts`; verify `/robots.txt` and `/sitemap.xml` become 200 with correct content types.
3. **Root metadata (SEO-01/02/05, M):** `metadataBase`, OG/Twitter base, `src/content/seo.ts` + `src/lib/seo.ts` helper, per-page canonical/title/description; remap all 16 page metadata exports.
4. **Small structural fixes (SEO-09/14/15, S):** `auth/layout.tsx` h2→p + `<main>`; footer h2→p; 404 metadata; `lang="bn"` on Bangla spans.
5. **OG image + JSON-LD (SEO-05/06, M):** generate `public/og/uddol-og.png`; add `JsonLd` + Organization/WebSite `@graph` in root layout.
6. **Env hygiene (SEO-07, S):** add `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SITE_INDEXABLE` to `.env.example` + README; `X-Robots-Tag` when off.
7. **Manifest/icons (SEO-11, S):** `manifest.ts`, `apple-icon.tsx`, `viewport` themeColor; generate 192/512 PNGs from `icon.svg`.

---

## 4. Verification steps for the fixes

Run against a dev server after wave-2 changes (do not run `next build` while the shared dev server is up; the superbrain runs integration gates).

1. **robots/sitemap/manifest**
   ```bash
   for p in /robots.txt /sitemap.xml /manifest.webmanifest; do
     curl -s -o /dev/null -w "$p %{http_code} %{content_type}\n" http://127.0.0.1:3200$p
   done
   ```
   Expect `200 text/plain`, `200 application/xml` (or `text/xml`), `200 application/manifest+json`. Sitemap contains exactly the 10 indexable routes (plus `/flights` when added), all absolute `SITE_URL` URLs, no `/flights/search`, `/flights/book`, `/account`, `/auth/*`.

2. **Head sweep (all routes)** — script like `docs/audit/scratch/08-seo/inspect.js` or:
   ```bash
   for r in / /offers /stays /holidays /visa /about /contact /faq /terms /privacy; do
     curl -s http://127.0.0.1:3200$r | grep -oE '<link rel="canonical"[^>]*>|<meta name="robots"[^>]*>|<meta property="og:[^"]*"[^>]*>|<meta name="twitter:[^"]*"[^>]*>'
   done
   ```
   Expect: one absolute self-canonical per indexable route; no canonical or `noindex, follow` on utility routes; `og:title/description/url/image`, `og:image` absolute 1200×630, `twitter:card=summary_large_image`; zero occurrences of “Placeholder copy — final content pending.” in any `description`.

3. **Utility noindex**
   ```bash
   for r in "/flights/search?from=DAC&to=CXB&depart=2026-12-29" /flights/book /account /auth/signup /auth/login /auth/forgot-password; do
     curl -s "http://127.0.0.1:3200$r" | grep -o '<meta name="robots"[^>]*>'
   done
   ```
   Expect `index:false, follow:true` on all six; `/does-not-exist` still 404 with automatic noindex.

4. **Env gate** — restart/build with `NEXT_PUBLIC_SITE_INDEXABLE=false`: `/robots.txt` returns `Disallow: /`, pages carry noindex (or `X-Robots-Tag: noindex, nofollow`), sitemap empty/absent; with `true` + `NEXT_PUBLIC_SITE_URL=https://example.test`: canonicals/OG URLs use the absolute host; no `metadataBase` warning in build output.

5. **JSON-LD** — extract every `script[type="application/ld+json"]` and `json.loads` it (must parse after HTML unescape); check Organization/WebSite `@id`s reference each other, logo URL is absolute and 200; run Rich Results Test (no FAQPage/BreadcrumbList until content/visible crumbs exist); confirm no `sameAs`/contact placeholders.

6. **Heading outline (Playwright)** — assert on every route: exactly one `h1`; first heading in DOM is the `h1` on `/auth/*`; no `<h2>` inside `<footer>`; no heading-level skip; `/flights/search` with no params has an `h1` other than `→` and an explicit empty state; `document.querySelectorAll('h2').filter(h => h.textContent === 'Filters').length === 1`.
   ```js
   const heads = await page.$$eval('h1,h2,h3', els => els.map(e => [e.tagName, e.innerText.slice(0,40), !!e.closest('footer')]));
   ```

7. **404 / URL normalisation** — `/does-not-exist` status 404, title `Page not found · Uddol`, noindex; `/offers/` still 308 → `/offers`; all internal anchors from the crawl (`/#search-ticket`, `/terms#refunds`, TOC ids) resolve.

8. **Build & lint** — `npm run typecheck && npm run lint`; superbrain runs `next build`; verify route output lists `robots.txt`, `sitemap.xml`, `manifest.webmanifest` (and `opengraph-image` if used) and that build logs contain no `metadataBase` warnings. After deploy, verify with Google Search Console URL Inspection + Rich Results Test, and check social cards with Facebook Sharing Debugger / X Card validator.

9. **Manual client-side check** — re-run Playwright hydration probes (mobile menu, `Edit search`) once the dev server is confirmed healthy; see caveat in §0.

---

## 5. Open questions / risks

1. **Production domain & brand:** “Uddol” is a working name; `NEXT_PUBLIC_SITE_URL` cannot be set until the domain is confirmed. All canonical/OG/sitemap URLs depend on it. Until known, guard with a loud build-time warning in production and never ship `localhost` as `metadataBase`.
2. **Bangla edition / hreflang:** is a Bengali-language site planned (`/bn/...`)? If yes, budget translation of metadata + page copy; hreflang only makes sense with real translated URLs. If no, accept English-only and set `lang="en"`/`en-BD` consciously. Flagged, not assumed.
3. **Legal/NAP data for schema:** real legal entity name, registered address, support email/phone and licences are pending; do **not** publish placeholder contact data in Organization/TravelAgency JSON-LD. Upgrade schema only when the content pack arrives.
4. **Placeholder verticals & offers (`/stays`, `/holidays`, `/visa`, `/offers`):** indexable thin pages vs. noindex until launch is a product decision (SEO-10). Whichever is chosen, do not add Offer/Product schema for sample codes.
5. **Flight landing pages:** an indexable `/flights` hub (SEO-13) and later route/airline pages are the main organic play for an OTA; they need real (or clearly labelled) inventory and unique content. Keep query-param results noindex in the meantime.
6. **Env semantics:** `NEXT_PUBLIC_*` is build-time inlined; if staging and production share one build artifact, use a server-only `SITE_INDEXABLE` (plus `X-Robots-Tag`) instead so indexing is decided at runtime. Pick one approach and document it.
7. **FAQPage:** rich results are limited for commercial sites; treat as optional and only after copy freeze. Any FAQ schema must mirror visible answers exactly.
8. **OG asset generation:** bundling fonts requires OFL-licensed TTF files in the repo (same families already used via `next/font`); avoid remote font/image fetches at request time. Keep `public/og/uddol-og.png` under 1 MB and 1200×630.
9. **Audit limitation:** headless Chromium hydration failed in this session (HMR WebSocket handshake error; no React fiber, no API calls, skeletons on `/account` and `/flights/book`). Findings are SSR/head/source-based; re-check post-hydration DOM, client-side `<title>` changes and real browser network once QA confirms hydration. Vision was not used for this audit.

---

### Evidence artefacts (gitignored)

`docs/audit/scratch/08-seo/inspect.ndjson` (route head/heading crawl), `inspect2.ndjson` (4 s post-JS probe), `inspect.js`/`inspect2.js`/`inspect3.js`/`inspect4.js`/`inspect5.js` (Playwright probes), plus `curl` status/header logs reproduced in the report.
