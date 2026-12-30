# ADR 0001 — Next.js 16 App Router as the frontend

- **Status:** Accepted
- **Date:** 2026-12-31
- **Scope:** `src/app`, `src/components`, `src/lib`, `next.config.ts`

## Context

Uddol needs a public, SEO-aware travel storefront with a stateful booking and
account flow, built quickly by a small team against a Python API that already
owns all provider communication. The reference study (`docs/research/`,
`docs/reverse-engineering/`) showed the regional competitors are
server-rendered, search-led sites with deep client interactivity only after a
search is submitted.

The constraints that mattered:

- search-result and detail pages must be crawlable and fast on first paint,
  with per-route metadata, sitemap and JSON-LD;
- the search widget, filters, fare selector and four-step booking flow are
  highly interactive and need URL-shareable state;
- the API is FastAPI, not Node — any Next.js server code would be a second
  runtime to deploy and secure;
- the team wanted a single language for UI state and API contracts, and a
  design system that does not look like a stock template.

## Decision

Use **Next.js 16 App Router** (React 19, TypeScript, Tailwind CSS v4) as a
frontend-only application:

1. **Server Components for first paint.** Page files under `src/app` are
   Server Components. Dynamic pages (`export const dynamic = "force-dynamic"`)
   fetch the API on the server with a 6 s timeout and pass the validated result
   to client components as initial props.
2. **No Next.js API routes or server actions.** The frontend owns no backend
   logic; it calls FastAPI directly. This keeps the provider boundary in one
   process and avoids a second place where secrets or upstream URLs could
   appear.
3. **Client Components for interaction.** `"use client"` is applied at the
   smallest boundary that needs state (`search-widget`, `flight-results`,
   `fare-selector`, `booking-view`, auth forms, account view). They use
   `apiFetch` from `src/lib/api.ts`, which normalises transport failures into
   the API envelope.
4. **Route groups.** `(site)` wraps public pages with the header/footer and
   skip link; `auth/` has its own split layout. `error.tsx`,
   `global-error.tsx`, `not-found.tsx` and `(site)/not-found.tsx` handle
   failures without leaking stack traces.
5. **URL as state.** Search criteria live in the query string
   (`src/lib/search-query.ts`), are validated before any fetch, and are
   re-serialised for the API; the results page hydrates from the URL.
6. **Copy and SEO in content modules.** `src/content/*` holds all swappable
   copy; `src/lib/seo.ts` builds metadata from a registry and gates indexing on
   `NEXT_PUBLIC_SITE_URL` in production only.
7. **Security headers at the framework edge.** `next.config.ts` sets CSP,
   `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, COOP,
   Permissions-Policy and conditional HSTS. CSP `connect-src` is widened only
   for a configured API origin (or the dev localhost fallback).
8. **Two API origins, one resolver.** Browser code uses
   `NEXT_PUBLIC_API_BASE_URL` (empty in production → same-origin `/api/*`);
   server code uses `resolveServerApiBase()` (`API_INTERNAL_URL`, then an
   absolute public base, then a dev fallback; `null` in production otherwise).

## Consequences

Positive:

- Search and detail pages are server-rendered with real HTML and metadata, and
  still hydrate into an interactive client without a second data shape.
- No Node-side secret handling: the API is the only process that knows the
  provider.
- Route groups and `src/content` make copy/brand swaps a content edit; the
  honesty stamps and disclaimers travel with the content.
- The Playwright suite can test both SSR HTML (detail pages, metadata) and
  browser flows (booking, auth) against the same app.

Negative / accepted:

- Two API base variables are required in production and a mis-set
  `API_INTERNAL_URL` shows up as a per-page configuration error, not a startup
  failure. The SSR pages deliberately return a clear error instead of guessing
  from request headers.
- Server and client error handling are duplicated in shape: pages validate the
  envelope themselves on the server, while client code uses `apiFetch`.
- There is no Next.js middleware for auth; the account page is a client view
  and non-JavaScript users get a `<noscript>` fallback.
- The CSP allows `'unsafe-inline'` for scripts and styles (no nonce). This is
  documented as a pragmatic trade-off in `docs/SECURITY.md`.
- `next build` fetches Instrument Serif and Manrope from Google Fonts; an
  offline build requires moving them to `next/font/local` (Noto Sans Bengali
  is already local).

## Alternatives considered

- **Pages Router.** Mature but no Server Components; would push all data
  fetching into `getServerSideProps` and lose the App Router's nested layouts
  and streaming primitives. Rejected.
- **Vite + React SPA with a separate static host.** Simpler deployment, but
  search and detail pages would be client-rendered; SEO would depend on
  prerendering infrastructure we do not have.
- **Remix / React Router framework.** Good data-loading model, but a smaller
  ecosystem overlap with the team's Next experience and a second routing
  convention to document.
- **Next.js API routes as a BFF.** Would let the browser call same-origin
  everything and hide FastAPI, but duplicates the gateway role, doubles the
  places provider credentials could live, and adds a Node → Python hop with no
  product benefit. Rejected; the reverse proxy already gives same-origin
  `/api/*`.
- **Static export.** Impossible: search pages are dynamic and read the API
  (also noted in `DEPLOYMENT.md`).
