# WS7 — SEO infrastructure

## Findings addressed

- SEO-01 (metadataBase + canonical helper)
- SEO-02 (17 unique per-route titles/descriptions, placeholder wording removed from meta)
- SEO-03 (`robots.ts`, `sitemap.ts`)
- SEO-04 (utility/auth noindex via `metadataFor`)
- SEO-05 (OG/Twitter metadata + branded `public/og/uddol-og.png`)
- SEO-06 (`schema.ts` Organization + WebSite `@graph`, safe `JsonLd`)
- SEO-07 (env gate `IS_INDEXABLE`/`X-Robots-Tag`, `NEXT_PUBLIC_SITE_URL` docs)
- SEO-11 (manifest + theme-color viewport; partial — see deviations)
- SEO-12 (meta/key standpoint only: `lang="en"`, no fake hreflang; `lang="bn"` is WS3's)
- SEO-15 (key `notFound` available via `metadataFor("notFound")`)
- SEC-04 (poweredByHeader off, security headers, pragmatic CSP, frame denial)
- FE-02 / PERF-10 (`allowedDevOrigins: ["127.0.0.1", "localhost"]`)
- DVO-04 next.config portion (headers, `.env.production.example`, `API_INTERNAL_URL` docs)

SEO-08/09/13/14 are other workstreams' files (headings/footer/FAQ/new `/flights` route) and were not touched. SEO-10 stays a product decision; all verticals currently remain indexable when `IS_INDEXABLE` is on.

## What changed

- `src/content/seo.ts` — 17-entry `seo` map (`SeoRoute`: `path`, `title`, `description`, optional `absoluteTitle`/`noindex`) typed via `as const satisfies`. Indexable static pages: `home, offers, about, contact, faq, stays, holidays, visa, terms, privacy`. Utility/auth + 404: `flightsSearch, flightsBook, account, signup, login, forgotPassword, notFound`. Indexable-page descriptions are 141–151 chars; no "Placeholder" wording.
- `src/lib/seo.ts` — `SITE_URL` (`NEXT_PUBLIC_SITE_URL` stripped of trailing slash, fallback `http://localhost:3200`), `IS_INDEXABLE = NODE_ENV === "production" && Boolean(NEXT_PUBLIC_SITE_URL)`, `metadataFor(key)`.
- `src/lib/schema.ts` + `src/components/json-ld.tsx` — Organization/WebSite `@graph` (`@id` cross-references, logo `/icon.svg`, areaServed BD, `inLanguage: en-BD`; no sameAs/contactPoint/ratings) rendered once in root layout; `JsonLd` escapes `<` to `\u003c`.
- `src/app/layout.tsx` — `metadataBase`, title default/template, manifest link, default OG/Twitter with explicit `/og/uddol-og.png` 1200×630, `viewport` themeColor `#f6f0e4` / `colorScheme: light`, `JsonLd` in body. Fonts: Instrument Serif + Manrope kept via `next/font/google`; `Noto_Sans_Bengali` replaced by `localFont({ src: "./fonts/noto-sans-bengali-subset.woff2", weight: "500", variable: "--font-noto-bengali", display: "swap" })` (file supplied by WS8, 1212 bytes).
- `src/app/robots.ts` — `force-static`; non-indexable → `Disallow: /`; indexable → allow all + sitemap + host. No route Disallow for noindex pages.
- `src/app/sitemap.ts` — `force-static`; `[]` when not indexable; otherwise 10 non-noindex entries as absolute `SITE_URL` URLs.
- `src/app/manifest.ts` — name/short_name/description, `start_url: "/"`, standalone, `#f6f0e4` colors, `lang: en-BD`, `/icon.svg` (`sizes: any`).
- `public/og/uddol-og.png` — 1200×630 paper-and-ink card generated from scratch HTML (`docs/audit/scratch/07-seo-infra/og.html` + local font copies) via headless Chromium; 82,552 bytes. Visual check passed (Bengali glyph renders, no clipping).
- `next.config.ts` — `allowedDevOrigins`, `poweredByHeader: false`, `headers()` for `/:path*`: CSP (`default-src 'self'`; script/style `'self' 'unsafe-inline'`; `'unsafe-eval'` dev only; `img-src 'self' data: blob:`; `font-src 'self' data:`; `connect-src 'self'` + API origin(s) + `ws: wss:` dev only; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'`; `object-src 'none'`; `upgrade-insecure-requests` prod only), nosniff, referrer, X-Frame-Options DENY, COOP same-origin, Permissions-Policy, HSTS prod only, `X-Robots-Tag: noindex, nofollow` when not indexable. Dev CSP fallback allows `http://localhost:8000` and `http://127.0.0.1:8000` when `NEXT_PUBLIC_API_BASE_URL` is unset.
- `.env.example` — documents `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SITE_URL`, `API_INTERNAL_URL`.
- `.env.production.example` (new) — documented production contract (`NEXT_PUBLIC_SITE_URL`, same-origin `NEXT_PUBLIC_API_BASE_URL=`, `API_INTERNAL_URL`; backend vars noted).

## Files changed (13 including this notes file)

1. `.env.example`
2. `.env.production.example` (new)
3. `next.config.ts`
4. `src/app/layout.tsx`
5. `src/app/robots.ts` (new)
6. `src/app/sitemap.ts` (new)
7. `src/app/manifest.ts` (new)
8. `src/lib/seo.ts` (new)
9. `src/lib/schema.ts` (new)
10. `src/content/seo.ts` (new)
11. `src/components/json-ld.tsx` (new)
12. `public/og/uddol-og.png` (new)
13. `docs/audit/wave2/07-seo-infra.md` (new)

## metadataFor usage (for integration)

```ts
// in any route page.tsx or layout.tsx
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("offers");
```

Keys (`SeoKey`): `home`, `offers`, `about`, `contact`, `faq`, `stays`, `holidays`, `visa`, `terms`, `privacy`, `flightsSearch`, `flightsBook`, `account`, `signup`, `login`, `forgotPassword`, `notFound`.

Mapping: `/`→`home`, `/offers`, `/about`, `/contact`, `/faq`, `/stays`, `/holidays`, `/visa`, `/terms`, `/privacy`, `/flights/search`→`flightsSearch`, `/flights/book`→`flightsBook`, `/account`→`account`, `/auth/signup`→`signup`, `/auth/login`→`login`, `/auth/forgot-password`→`forgotPassword`, 404→`notFound`.

## Checks run + exact results

- `npx tsc --noEmit` → **0 errors in `src/` and `next.config.ts`** (0 WS7 errors). Remaining errors are only in `docs/audit/scratch/qa/app-copy/**` (another workstream's scratch copy picked up by tsconfig `**/*.ts`).
- `npx eslint src/lib/seo.ts src/lib/schema.ts src/content/seo.ts src/components/json-ld.tsx src/app/layout.tsx src/app/robots.ts src/app/sitemap.ts src/app/manifest.ts next.config.ts` → **exit 0**.
- Compiled-runtime harness for `metadataFor` + `robots()` + `sitemap()` (tsc-compiled copies in scratch, dev/prod env):
  - dev (`NODE_ENV` unset, no site URL): `IS_INDEXABLE=false`, 17 keys, canonical on 10, noindex on 17, `robots()` → `Disallow: /`, sitemap count 0.
  - prod (`NODE_ENV=production NEXT_PUBLIC_SITE_URL=https://example.test/`): `SITE_URL=https://example.test` (trailing slash stripped), `IS_INDEXABLE=true`, canonical on 10, noindex on 7 (6 utility/auth + notFound), `robots()` → allow `/` + `sitemap: https://example.test/sitemap.xml` + `host: https://example.test`, sitemap 10 URLs (`/`, `/offers`, `/about`, `/contact`, `/faq`, `/stays`, `/holidays`, `/visa`, `/terms`, `/privacy`).
- `curl -I http://localhost:3200/` → `200`, `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' http://localhost:8000 http://127.0.0.1:8000 ws: wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`; `X-Content-Type-Options: nosniff`; `Referrer-Policy: strict-origin-when-cross-origin`; `X-Frame-Options: DENY`; `Cross-Origin-Opener-Policy: same-origin`; `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`; `X-Robots-Tag: noindex, nofollow` (dev gated); no `X-Powered-By`; no HSTS in dev (prod-only by code).
- `GET /robots.txt` → `200 text/plain`, body `User-Agent: *\nDisallow: /` (non-indexable dev gate).
- `GET /sitemap.xml` → `200 application/xml`, empty `<urlset>` (non-indexable dev gate).
- `GET /manifest.webmanifest` → `200 application/manifest+json`, body matches manifest.ts (name Uddol, start_url `/`, display standalone, colors `#f6f0e4`, lang `en-BD`, icon `/icon.svg`).
- `GET /og/uddol-og.png` → `200 image/png`, 82,552 bytes; `file` confirms `PNG image data, 1200 x 630`.
- `GET /icon.svg` → `200 image/svg+xml`.
- `GET /does-not-exist` → `404`, `<title>Page not found · Uddol</title>`, single `<meta name="robots" content="noindex"/>` (Next automatic).
- Head of `/` (dev): title `Uddol — flights, stays and visas from Bangladesh`, unique description, `theme-color`, `manifest`, full OG/Twitter tags with absolute `og:image`, JSON-LD `@graph` present and parseable (`ldOk: true`).
- Playwright headless Chromium on `/` at both `http://localhost:3200` and `http://127.0.0.1:3200`: status 200, `h1` present, date input hydrated (`2027-01-12`), JSON-LD parses, manifest+theme-color links present, fonts loaded (`Instrument Serif`, `Manrope`, `bengali`), **0 console errors, 0 page errors**; API catalog requests to `localhost:8000` succeed under CSP; HMR/hydration healthy at both origins.
- All 16 public/utility routes return 200 (one transient 500 on `/auth/signup` during another agent's edit; retried → 200).

## Deviations / left for superbrain

- **Per-page metadata exports not added** to route `page.tsx` files (WS7 must not edit them). Superbrain: add `export const metadata = metadataFor("<key>")` to each of the 16 pages + `notFound` as appropriate. Until then, utility/auth pages in a *production* build with `NEXT_PUBLIC_SITE_URL` set would lack their noindex meta / canonical.
- `metadataFor` noindex uses `index: false, follow: false` per PLAN's "noindex,nofollow" wording (wave-1 SEO-04 had suggested `follow: true`).
- Manifest has no 192/512 PNG icons and no `apple-icon.tsx` — those files were not in WS7's ownership list; only `/icon.svg` is referenced.
- `.env.production.example` exists on disk but is currently ignored by `.gitignore` (` .env*` with only `!.env.example`). Superbrain/WS10 must add `!.env.production.example` (or force-add) so it is committed.
- Production-only branches (HSTS, prod CSP without `'unsafe-eval'`, `X-Robots-Tag` absent when indexable, `upgrade-insecure-requests`) were verified by code + compiled-env harness, not via a production server (`next build` forbidden in wave 2).
- `public/og/uddol-og.png` was rendered from a scratch HTML using locally copied Instrument Serif/Manrope woff2 and system Noto Sans Bengali Medium; it is a static asset with no runtime font/network dependency.

## Risks

- Indexing is decided at build time for `robots.ts`/`sitemap.ts` (`force-static`) and `NEXT_PUBLIC_*` is inlined: a production build without `NEXT_PUBLIC_SITE_URL` at build time ships noindex/no-robots; a build with it commits canonical/OG host. Chosen per frozen contract.
- CSP keeps `'unsafe-inline'` scripts/styles (accepted trade-off in PLAN); nonce-based tightening deferred.
- Dev CSP API origins default to `localhost:8000`/`127.0.0.1:8000` only when `NEXT_PUBLIC_API_BASE_URL` is unset; a different dev API origin needs the env var set before `next dev`.
- Single static OG card for all routes (per-section cards can come later).
