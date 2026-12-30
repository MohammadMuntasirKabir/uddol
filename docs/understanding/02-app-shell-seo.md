# 02 — App shell, route tree, metadata/SEO infrastructure, design system

## Purpose

Document the shell, per-route metadata, crawl control and the "paper & ink" token layer so later work (live inventory, traveller auth, bn locale) extends existing conventions. Scope: `src/app/**`, `src/content/{seo,site}.ts`, head/chrome primitives, `globals.css`.

## How it works (with evidence)

### Root layout, fonts, global metadata

`src/app/layout.tsx` is the only html/body owner. Three `next/font` instances bind CSS vars: Instrument Serif 400 normal+italic latin (`layout.tsx:11-17`), Manrope latin variable (`:19-23`), and a **local** 1212-byte woff2 Noto Sans Bengali subset, weight 500 (`:25-30`, `src/app/fonts/noto-sans-bengali-subset.woff2`) — all `display:"swap"`. Vars go on `<html className="… h-full antialiased">` (`:72-75`) and map to `--font-sans|display|bengali` in `globals.css:21-23`. `body.flex.min-h-full.flex-col` (`:76`) plus `main.flex-1` and footer `mt-auto` gives a sticky footer.

Metadata (`layout.tsx:39-63`): `metadataBase` from `SITE_URL`, `title.default` + `template:"%s · Uddol"`, home description, `applicationName`, `manifest:"/manifest.webmanifest"`, default OG (website, `locale:"en_BD"`, url `/`) and Twitter `summary_large_image`. `viewport` (`:65-68`): `themeColor:#f6f0e4`, `colorScheme:"light"`. Shared `OG_IMAGE` (`:32-37`) → `/og/uddol-og.png` (verified 1200×630 PNG). `siteGraph()` JSON-LD is injected once in body on **every** route (`:77`).

### Route tree and rendering modes

No page touches cookies/headers/draft, so everything prerenders except one route; no `loading.tsx`, `template.tsx`, `generateMetadata`, `opengraph-image.tsx`, `notFound()` or `redirect()` exists (verified by find/grep). Every route uses `export const metadata = metadataFor(key)`.

| Route(s) | Evidence | Mode / note |
|---|---|---|
| `/` | `(site)/page.tsx:12,84` | static; hero + `SearchWidget` + `#search-ticket` anchor |
| `/offers` `/about` `/contact` `/faq` | `(site)/*/page.tsx` (`offers:9`, `about:9`, `contact:11`, `faq:7`) | static; `PageHeader` h1, 51–72 lines |
| `/terms` `/privacy` | `terms/page.tsx:5`, `privacy/page.tsx:5` | static; `LegalPage` + TOC; `/terms#refunds` exists (`content/pages.ts:66`) |
| `/stays` `/holidays` `/visa` | `{stays,holidays,visa}/page.tsx:5` | static; thin `VerticalPlaceholder` (`components/vertical-placeholder.tsx:15`) |
| `/flights/search` | `flights/search/page.tsx:12-13,150-155` | **`dynamic="force-dynamic"`**; `await searchParams`; server fetch `${API_ORIGIN}/api/flights/search`, `cache:"no-store"`, 6 s `AbortSignal.timeout` (`:79-83`); `FlightResults` wrapped in `Suspense` (`:161,182,195`) |
| `/flights/book`, `/account` | `flights/book/page.tsx:4`, `account/page.tsx:4` | static page wrapping a client view (`BookingView`, `AccountView`) |
| `/auth/{signup,login,forgot-password}` | `auth/*/page.tsx:4` | static page wrapping a client form |
| 404 / error | `not-found.tsx:7`, `error.tsx` | 404 exports `metadataFor("notFound")`; `error.tsx` logs via `console.error` (`:18`) |

### Chrome: skip link, header, footer

`(site)/layout.tsx`: skip link (`:7-12`, `sr-only focus:not-sr-only`, fixed pill top-left) → `<SiteHeader/>` → `<main id="main" tabIndex={-1} className="flex-1 focus:outline-none">` (`:14`) → `<SiteFooter/>`. `auth/layout.tsx` is a separate shell: ink 43 % `aside` on `lg+` with decorative route SVG and three roadmap bullets (`:15-77`), slim header with Wordmark/"Back to home" (`:80-98`), own `main#main` (`:99-104`, no `tabIndex`, no skip link).

`SiteHeader` (`components/site-header.tsx`, `"use client"`) is `sticky top-0 z-40` on `bg-paper`, 70 px `wrap` row (`:57-58`). `isActive` treats `/#…` items as active on `/` or `/flights*` (`:42-45`); `aria-current="page"` only for exact paths (`:47-48`, used at `:66` and `:146`). `site.nav` items with `soon:true` get a "Soon" chip (`:73`). Session comes from `useSession()` (`lib/use-session.ts:12-15`): `useSyncExternalStore`, server snapshot `null`/`ready=false`, so SSR paints an `aria-hidden` `h-10 w-40` placeholder (`:84-85`) then swaps to "Hello, {firstName}" + Sign out (`:86-103`) or Sign in + "Agency sign-up" CTA (`:104-119`). Sign-out = `clearSession()` + `router.push("/")` (`:50-54`). Mobile menu is a disclosure (`hidden`/`block`, `:136-195`): toggle has `aria-expanded`/`aria-controls` (`:127-128`), Escape closes and refocuses the toggle (`:30-40`), route change closes during render (`:25-28`); desktop session links are hidden below `lg` and repeated in the panel (`:157-192`).

`SiteFooter` (`components/site-footer.tsx`) is inverted ink/paper (`:11`), grid 1.1fr/1.6fr, statement + three link columns + "Say hello". Column headings are `<p id>` referenced by `ul aria-labelledby` (`:26-33,49-53`) with no `<nav>` landmark. Footer links and `Wordmark` set `prefetch={false}` (`:37`, `wordmark.tsx:16`). Contact values are placeholders with a disclosure note (`content/site.ts:13-19,42-43`); `emailHref`/`phoneHref` are deliberately absent, so footer renders plain text (`:57-66`) and `contact/page.tsx:13-26` falls back to a non-link card.

### Metadata pipeline, structured data, crawl control

`content/seo.ts:11-121` is the single registry: 16 keys of `{path,title,description,absoluteTitle?,noindex?}`. `metadataFor(key)` (`lib/seo.ts:22-48`) emits title (absolute vs template-relative), description, `alternates.canonical` only when indexable, `robots:{index,follow}` = `IS_INDEXABLE` or `{index:false,follow:false}` for noindex (`:29-32`), plus `openGraph` + `twitter` with the shared image. `IS_INDEXABLE = NODE_ENV==="production" && Boolean(NEXT_PUBLIC_SITE_URL)` (`:12-13`); `SITE_URL` defaults to `http://localhost:3200` (`:7-10`). That predicate also gates `robots.ts` (`:7-16`: disallow `/` when false, else allow + sitemap + `host`), `sitemap.ts` (`:9`: `[]` when false; else all non-noindex keys → 10 URLs, no `lastModified`/`priority`), and `X-Robots-Tag: noindex, nofollow` in `next.config.ts` (alongside CSP, HSTS on https, `poweredByHeader:false`, `allowedDevOrigins`). All three metadata routes declare `dynamic="force-static"`.

`JsonLd` (`components/json-ld.tsx:1-8`) escapes `<` to `\u003c` and is used only at `layout.tsx:77`. `siteGraph()` (`lib/schema.ts:3-31`) emits `Organization` (`@id /#organization`, `alternateName:"উড়াল"`, `logo:/icon.svg`, `areaServed` Bangladesh) and `WebSite` (`inLanguage:"en-BD"`, publisher ref); no `sameAs`, `contactPoint`, logo dimensions or `SearchAction`. No route emits its own schema. `manifest.ts` is `force-static`: `lang:"en-BD"`, standalone, paper theme/background, one `any` SVG icon (`:17`). Icons: `src/app/icon.svg` (64×64 ink rounded square, marigold plane) + `src/app/favicon.ico`; no apple-icon, no 192/512 PNG.

### Design tokens, type scale, utilities

`globals.css:3-24` holds 16 colours in `@theme inline`: paper `#f6f0e4/#fbf7ee/#ece1cc`, ink `#142019/#47544c/#5f6b63`, line `#cfc1a8/#e4d8c3/#8c7b65`, marigold `#e8922e/#f7d9a8/#9c5a12`, clay `#a64624`, moss `#2c5a43/#dbe7dd`, and `--color-focus: var(--color-marigold-deep)` (`:19`) — making `outline-focus` (`components/ui/styles.ts:11,14`) a real utility. Base layer (`:26-61`): paper bg/ink text, marigold `::selection`, global `:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}`, smooth scroll, and a full-hit-area transparent date picker indicator (`:48-60`). Utilities (`:63-96`): `wrap` (max 78rem, 1.25/2rem padding; 53 uses), `eyebrow` (0.6875rem/700/0.18em uppercase; 55 uses), `dashed-rule` (7), `ticket-edge` (0). Motion: `rise` (0 uses), `drift` (1), `skeleton` (25), all neutralised under `prefers-reduced-motion` (`:148-161`). Display sizes are per-heading `clamp()` literals (`home/page.tsx:61`, `page-header.tsx:14`, `legal-page.tsx:40`); body sizes are ad-hoc `text-[Npx]`. `ui/styles.ts` centralises input/select/label/error/button/link/card class strings. `icons.tsx` = 19 stroke-1.7 currentColor SVGs, `aria-hidden` by default (`:13`). `Wordmark` = display-serif "uddol" + marigold dot + aria-hidden `lang="bn"` "উড়াল", `aria-label="Uddol — home"`, `tone` ink/paper.

### Error surfaces

`not-found.tsx` and `error.tsx` sit at the root and render **without** `(site)` chrome, each supplying a `Wordmark` header and `main#main` (`not-found.tsx:16-19`, `error.tsx:23-26`). `not-found` adds a ghost "404", CTAs to `/` and `/#search-ticket`, and metadata. `global-error.tsx` writes its own html/body with inline styles only (hard-coded `#f6f0e4/#142019/#47544c/#b04e2a`), no `<head>`/viewport, and uses `next/link`.

## Key facts / invariants

- One registry (`content/seo.ts`) + one builder (`lib/seo.ts`); every route's `metadata` is `metadataFor(key)`.
- Indexability is build-time env: `NODE_ENV=production` **and** `NEXT_PUBLIC_SITE_URL` must both be set for `robots`, `sitemap`, page `robots` meta and `X-Robots-Tag` to allow crawling.
- `metadataBase`, canonicals, OG URLs and schema `@id`s all derive from `SITE_URL`; a missing env var leaks `http://localhost:3200` into all of them.
- Sitemap = all `seo` keys minus `noindex` (10 URLs): no `/flights/*`, `/account`, `/auth/*`, `/404`.
- Every page is static except `/flights/search`, which is always dynamic and noindex.
- Session is client-only (`localStorage` via `useSyncExternalStore`); no server session or route guard; the header is a client island in a static layout.
- Colour/font tokens live only in `@theme inline`; hex literals survive in `auth/layout.tsx:26-38`, `home/page.tsx:38-46`, `global-error.tsx`.
- Skip link, `scroll-mt-28` and smooth scroll assume a 70 px sticky header — repeated in `site-header.tsx:58`, `error.tsx:23`, `not-found.tsx:16`.

## Gaps, risks, inconsistencies

1. **Bengali coverage.** The local subset is 1.2 KB (wordmark glyphs only). `about/page.tsx:46` renders `<span lang="bn">উড়াল</span>` **without** `font-bengali`, so it falls through to Latin-only Manrope and will likely show tofu; `--font-bengali` chains to Manrope (`globals.css:23`). Any bn copy beyond the logotype has no glyphs.
2. **Contrast.** Measured: `text-marigold-deep` on ink = 3.11:1, used for the 11 px eyebrow at `auth/layout.tsx:50` and the home Offers eyebrow/italic at `home/page.tsx:195-197`. `text-paper/45` on ink = 4.05:1, used for 11 px footer eyebrows (`site-footer.tsx:29,49`). Focus ring (marigold-deep) on ink is 3.11:1 — borderline for 2.4.11.
3. **No skip link** in `auth/layout.tsx`, `error.tsx`, `not-found.tsx`; auth's `main#main` (`:99-101`) has no `tabIndex={-1}`, so it isn't focusable as a target.
4. **Mobile menu is not modal**: no focus move/trap, no `inert`, no scroll lock; tabbing escapes behind it. The panel is only `hidden` (`:138`).
5. **`global-error.tsx`**: no viewport meta (≈980 px mobile layout), references `Manrope` after the layout that loads it is gone, hard-codes `#b04e2a` instead of `clay #a64624`, and uses `next/link` where Next docs recommend a plain `<a>`.
6. **`error.tsx`** answers with HTTP 200 soft errors and no `noindex`; a failing route can be indexed.
7. **Thin pages are indexed.** `/stays`, `/holidays`, `/visa` are nav-marked "Soon" yet indexable and in the sitemap; `/offers` and both legal pages are placeholder copy (`legal-page.tsx:47`).
8. **Metadata gaps**: `OG_IMAGE` duplicated (`layout.tsx:32-37` vs `lib/seo.ts:15-20`); no per-route OG images, no `twitter.site/creator`, no `alternates.languages`/`hreflang`; locale spelled three ways (`html lang="en"`, `og:locale en_BD`, manifest/schema `en-BD`); `robots` sets `follow:false` on every noindex route (`lib/seo.ts:31`), so crawlers won't follow on-site links from auth pages.
9. **Sitemap hygiene**: no `lastModified`/`priority`; built from the metadata registry, so a new page missing a `seo` key is silently absent from sitemap and typing.
10. **Manifest/PWA**: SVG-only `any` icon (`manifest.ts:17`), no 192/512 PNG or maskable, no service worker or `appleWebApp` — "standalone" is a label, not an installable PWA.
11. **Landmarks/headings**: footer columns lack a `nav` landmark; `LegalPage` TOC is `hidden lg:block` (`legal-page.tsx:21`); FAQ answers are `<p>` not `<dl>` and emit no `FAQPage` JSON-LD.
12. **Dead tokens**: `ticket-edge` and `.rise` have zero call sites, `drift` one; type scale is ad-hoc per component, so sizes drift between `PageHeader`, home and auth.
13. **Header state**: `Flights` (`/#search-ticket`) highlights on `/` and `/flights/search` while `aria-current` is withheld for hash links (`:47-48`) — visual and programmatic state diverge; "Soon" items highlight despite being placeholders.

## Open questions

- Is `NEXT_PUBLIC_SITE_URL` guaranteed at build? Failure mode is site-wide `noindex` + empty sitemap; should `SITE_URL` hard-fail in production instead of defaulting to localhost?
- Should placeholder verticals and legal/offers pages be `noindex` until real content ships?
- Is `follow:false` on auth/account intended, or should it be `noindex, follow`?
- Is a full bn locale planned (routing, `lang`, full Noto Bengali, hreflang), and should `html lang` stay `en`?
- Should `Organization` become `TravelAgency` with `contactPoint`/`sameAs` once real details land, plus `BreadcrumbList`/`FAQPage`? Is a real PWA intended, or is the manifest decorative?

## Files read

`src/app/{layout.tsx,globals.css,error.tsx,global-error.tsx,not-found.tsx,icon.svg,manifest.ts,robots.ts,sitemap.ts}`, `src/app/(site)/layout.tsx`, `src/app/auth/layout.tsx`, all 17 `page.tsx` under `src/app`, `src/lib/{seo,schema,use-session}.ts`, `src/components/{json-ld,page-header,site-header,site-footer,wordmark,icons,legal-page,vertical-placeholder,account-view}.tsx`, `src/components/ui/styles.ts`, `src/content/{seo,site,pages}.ts`, `src/app/fonts/noto-sans-bengali-subset.woff2` (size), `public/og/uddol-og.png` (dimensions), `next.config.ts`.
