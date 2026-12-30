# 28 — SEO / metadata verification after UI expansion

Date: 2026-12-31 · App: `http://127.0.0.1:3200` (Next dev) + `http://127.0.0.1:8000` (mock API)
Scope: crawl/metadata audit + safe fixes. Edited only `src/app/{robots,sitemap,manifest}.ts`, `src/content/seo.ts`, `src/components/json-ld.tsx`. No server restart, no build, no commit.

## 1. Indexability gate (dev) — verified as designed, not a bug

`IS_INDEXABLE = NODE_ENV === "production" && Boolean(NEXT_PUBLIC_SITE_URL)` (`src/lib/seo.ts:12-13`); dev has no `NEXT_PUBLIC_SITE_URL`.

| Check | Result |
|---|---|
| `GET /robots.txt` | `200 text/plain` → `User-Agent: *` / `Disallow: /` |
| `GET /sitemap.xml` | `200 application/xml` → empty `<urlset>` |
| `GET /manifest.webmanifest` | `200 application/manifest+json` → manifest JSON |
| Response headers | `X-Robots-Tag: noindex, nofollow` on `/`, metadata routes, assets |
| Page head | `<meta name="robots" content="noindex, nofollow">` on all 25 sampled routes (incl. content pages); canonical still emitted on indexable-intent pages (points at `http://localhost:3200`) |

In production with `NEXT_PUBLIC_SITE_URL`, `metadataFor()` flips content pages to `index,follow`, restores canonical, and `robots.txt` returns allow + sitemap + host.

## 2. Route metadata audit (dev heads; production index intent from registry/source)

| Route | Metadata source | Canonical in dev | Prod sitemap | Verdict |
|---|---|---|---|---|
| `/` `/offers` `/about` `/contact` `/faq` `/help` `/flights` `/holidays` `/visa` `/terms` `/privacy` `/policies/cancellation` | `metadataFor(key)` (`seo.ts`) | yes | yes (12 URLs) | OK, indexable |
| `/stays` | inline `metadata` (`stays/page.tsx:11-17`), hard-coded `noindex` | no | **no** (after fix) | **Gap P1**: listing is noindex despite being a listing; no per-page OG (falls back to home OG) |
| `/umrah` | inline `metadata` (`umrah/page.tsx:8-14`), hard-coded `noindex` | no | no | **Gap P1**: listing is noindex (same inconsistency); no per-page OG |
| `/flights/search`, `/flights/book`, `/account` | `metadataFor(...)`, noindex | no | no | OK (preserved) |
| `/auth/login`, `/auth/signup`, `/auth/forgot-password` | `metadataFor(...)`, noindex | no | no | OK (preserved) |
| `/auth/reset-password` | inline `metadata` (`reset-password/page.tsx:7-12`), noindex | no | no | OK noindex; no OG/Twitter (falls back to home) |
| `/stays/[id]`, `/holidays/[id]`, `/visa/[id]` | `generateMetadata`, `robots: noindex` | no | no | OK sample detail = noindex; lacks OG/Twitter/canonical |
| `/does-not-exist` | `not-found.tsx` `metadataFor("notFound")`, Next auto noindex | no | no | OK; single `robots noindex`, title `Page not found · Uddol` |

- All 24 `page.tsx` files export metadata; 25 sampled routes returned unique `<title>`s.
- `metadataFor` key audit: all 19 keys referenced in `src/app/**` exist in `seo.ts`; two registry keys (`stays`, `umrah`) were unused because those pages carry inline metadata. Added `resetPassword` key for registry completeness.
- `robots.ts` verified both branches (dev disallow; prod allow `/` + `sitemap` + `host`). No Disallow for noindex routes (deliberate — crawlers must be able to read `noindex`).

## 3. Prod-mode harness evidence (same modules, `NODE_ENV=production NEXT_PUBLIC_SITE_URL=https://uddol.example`)

- `sitemap()` → **12 URLs**, zero duplicates: `/`, `/offers`, `/about`, `/contact`, `/faq`, `/help`, `/flights`, `/holidays`, `/visa`, `/terms`, `/privacy`, `/policies/cancellation`.
- `robots()` → `User-Agent: * Allow: /`, `sitemap: https://uddol.example/sitemap.xml`, `host: https://uddol.example`.
- Dev harness (`NODE_ENV=development`, no URL) → `sitemap() = []`, `robots` disallow `/` (gate intact).
- Manifest `icons` unchanged honest state: only `/icon.svg` (`sizes:any`, `type:image/svg+xml`, `purpose:any`). `public/og/uddol-og.png` is confirmed `1200 x 630` (not square), so it was **not** mislabeled as a 512 icon.

## 4. Changes made

- `src/content/seo.ts`: marked `stays` `noindex: true` (mirrors the page's hard-coded robots meta so sitemap never submits a noindex URL); synced `stays`/`umrah` title+description to the copy actually rendered by their pages; added `resetPassword` key (`noindex`); comment notes to drop `noindex` when pages switch to `metadataFor`.
- `src/app/sitemap.ts`: dedupe guard by absolute URL; still registry-driven, noindex-filtered, `[]` when gated.
- `src/app/manifest.ts`: added `id:"/"`, `scope:"/"`, `dir:"ltr"`, `categories:["travel"]`, icon `purpose:"any"`; kept theme/background `#f6f0e4` and existing description.
- `src/components/json-ld.tsx`: kept `JsonLd` (Organization/WebSite root graph untouched in `src/lib/schema.ts`) and exported honest builders `faqPageJsonLd(items)` and `breadcrumbJsonLd(items)` (absolute URLs via `SITE_URL`), ready for page wiring.
- `src/app/robots.ts`: no change needed (verified).

## 5. Remaining issues (outside owned files)

1. **P1 — `/stays` and `/umrah` are listings marked noindex**: `src/app/(site)/stays/page.tsx:11-17` and `src/app/(site)/umrah/page.tsx:8-14` export inline metadata with `robots:{index:false,follow:false}` and no canonical/OG. Per policy (listings indexable, sample details noindex) switch both to `metadataFor("stays")` / `metadataFor("umrah")`, remove the `noindex` flags in `src/content/seo.ts`, then both return to the sitemap. Until then they are intentionally excluded from sitemap (previously `/stays` was listed while serving noindex — invalid combination).
2. **P2 — Detail pages lack social metadata**: `src/app/(site)/stays/[id]/page.tsx:22-40`, `holidays/[id]/page.tsx:41-65`, `visa/[id]/page.tsx:38-60` set only title/description/robots; OG/Twitter fall back to the home card (wrong title/url). They are noindex as intended, so keep `noindex`; add `openGraph`/`twitter` (e.g. shared helper) and optionally `alternates.canonical` omitted.
3. **P2 — FAQPage JSON-LD not yet rendered**: no page imports the new builder. Wire in `src/app/(site)/faq/page.tsx` (renders all `faqs` from `src/content/pages.ts`; use `<JsonLd data={faqPageJsonLd(faqs)} />`) and optionally `src/app/(site)/help/page.tsx` (same dataset via `HelpCentre`). Answers live in accordion panels (`hidden` when closed) — only ship if that UI counts as visible content; avoid duplicating the same FAQPage on both routes if you want one canonical FAQ surface.
4. **P2 — BreadcrumbList not yet rendered**: use `breadcrumbJsonLd([{name:"Home",path:"/"},{name:"Stays",path:"/stays"},{name:stay.title,path:`/stays/${id}`}])` (same for holidays/visa) inside the three detail page components. No fake `Offer`/`AggregateRating` was added anywhere; detail ratings from the sample API are deliberately not schema-marked.
5. **P3 — `/auth/reset-password`**: inline metadata predates the registry key; switching to `metadataFor("resetPassword")` would restore per-page OG/Twitter (file not owned).
6. **P3 — noindex pages use `follow:false`**: `src/lib/seo.ts:30-31` blocks crawlers from following links out of auth/account pages. Consider `follow:true` later; not changed (file not owned).
7. **P3 — manifest still has no 192/512 PNG or apple-touch-icon**: only `src/app/icon.svg` exists; new binary assets under `public/`/`src/app/` were outside ownership.
8. **P3 — sitemap has no `lastModified`**: registry carries no per-route dates; left absent rather than emitting a fake build-timestamp.
9. **P3 — `error.tsx`** soft-200 error screens still lack noindex (known from doc 02); not owned.

## 6. Checks run

- `npx tsc --noEmit` → exit 0, 0 errors (none in owned files).
- `npx eslint src/app/robots.ts src/app/sitemap.ts src/app/manifest.ts src/content/seo.ts src/components/json-ld.tsx` → exit 0.
- `curl` `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, and head/title/robots/canonical on 25 routes (section 2); `/does-not-exist` → 404 with `Page not found · Uddol` and one noindex meta.
- Root JSON-LD present once per page: Organization + WebSite `@graph` with `@id` refs (verified in `/` HTML).
