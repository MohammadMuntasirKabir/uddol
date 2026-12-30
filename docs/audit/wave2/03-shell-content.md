# WS3 — shell-content (header, footer, wordmark, home, static pages, content, error boundaries)

## Findings addressed

- **PROD-01** — removed "Licensed & accountable" / "accredited airlines"; trust points rewritten to three factual process promises; added an empty typed `proofs` slot (`src/content/site.ts`) rendered on home only when populated.
- **PROD-03** — agency-first positioning: header/mobile/bottom CTAs read "Agency sign-up"; hero blurb + line under the search card state what is live today (sample search, agency registration) and what is rolling out; Stays/Holidays/Visa nav items carry a visible "Soon" chip.
- **PROD-05 (home part)** — visible "Sample fares" chip + "Illustrative sample inventory — nothing is bookable or charged yet." above the search widget (first screen, before the fold on mobile); destination cards read "sample from ৳…".
- **PROD-06** — removed "people who pick up the phone" / "A human on the line"; honest "Fare rules in plain words" trust point; contact page states the phone line and inbox are placeholders and not staffed.
- **PROD-11** — destination "from" prices aligned to the sample generator minima (4,690 / 4,480 / 34,350 / 53,050) and labelled "sample from".
- **PROD-14** — offers are now illustrative: coupon codes removed from content/cards, no "Use it" link, every card reads "Sample — not redeemable"; home links to `/offers` instead.
- **PROD-15 (FAQ + site pages part)** — removed "flybookingbd" and "final content will replace these entries" from FAQ; rewrote FAQ/About/Contact/Vertical copy. Auth-layout and signup-form mentions remain for WS6.
- **A11Y-06 / FE-01** — one breakpoint: desktop nav ≥ `lg`, hamburger and mobile panel < `lg`, auth cluster `lg:flex`. Verified 800 px and 1024 px.
- **A11Y-07 (site part)** — skip link as first focusable element in `(site)/layout`, `<main id="main" tabIndex={-1}>`, `aria-current="page"` on active non-hash nav links.
- **A11Y-10** — mobile panel stays mounted (hidden by class) so `aria-controls="mobile-menu"` always resolves; Escape closes and returns focus to the toggle.
- **A11Y-13 (site part)** — `lang="bn"` on the wordmark glyphs (also `aria-hidden`, link has an aria-label), hero stamp, and About page "উড়াল".
- **FE-10 (site-chrome part)** — footer note / contact note / vertical notes moved into `src/content`; `src/content/site.ts` holds the contact object; hard-coded marketing line removed from `site-footer.tsx`.
- **FE-11** — added `src/app/error.tsx` and `src/app/global-error.tsx` with calm retry UI.
- **UI-07 (hero part only)** — mobile hero spacing/heading clamp compressed; remaining fold position is governed by the search widget (WS4).
- **UI-12 (offers/home part)** — no enabled control on offers implies a working coupon; "Use it" removed.
- **PERF-05** — `prefetch={false}` on footer links and the wordmark link (header + footer).
- **PERF-09** — `.rise` removed from the hero wrapper (opacity animation no longer excludes the H1 from LCP).
- **PERF-13 (part)** — hero blur circle → radial-gradient background; header `bg-paper/90 backdrop-blur-md` → opaque `bg-paper`; airline marquee pauses when offscreen (IntersectionObserver) and the duplicate row is `aria-hidden`.
- **SEO-14** — footer column headings are `<p id>` + `aria-labelledby` lists (0 footer `<h2>`), FAQ questions are `<h2>` with always-visible answers (no `<details>`), stable anchors (`#sample-fares` etc.).
- **SEO-15** — `not-found.tsx` exports placeholder metadata ("Page not found").
- **QA-15** — no `tel:` link anywhere; email is plain text until `site.contact.emailHref` is set (placeholder address is not a working inbox, so no `mailto:` either).

## What changed

- **Content** (`home.ts`, `site.ts`, `pages.ts`): honest hero/trust/offers/destination copy; typed `NavItem` with `soon`; `site.footer.note` + `contactNote`; `Contact` type with optional `emailHref`/`phoneHref`; FAQ items get `id`s and a new "Are the fares on this site real?" entry; `verticalNotes` moved out of the component.
- **Header**: breakpoint fix, Escape handling + focus return, always-mounted panel, `aria-current`, "Soon" chips, "Agency sign-up" CTA, opaque background.
- **Footer**: `<p>` headings with labelled lists, `prefetch={false}`, conditional contact links, placeholder note, "Planned payment methods".
- **Home**: sample chip + note above the widget, audience line + "Register an agency" link, no `.rise`, radial-gradient glow, "sample from" prices, offers without codes/"Use it", compressed mobile hero.
- **Wordmark**: `prefetch={false}`, `lang="bn"` + `aria-hidden` on the Bengali glyphs.
- **Airline strip**: IntersectionObserver-driven `animation-play-state`, `aria-hidden` on the cloned row.
- **Static pages**: Offers (no codes/"Use it", "Sample — not redeemable" on each card), About (no placeholder note, "Open today/Next/Later" facts, `lang="bn"`), Contact (no `tel:`/`mailto:` while placeholders; `Channel` wrapper renders `<a>` only when a real href exists), FAQ (heading semantics, always-visible answers).
- **New**: `error.tsx` (Wordmark + "Try again" `reset()` + home link, logs to console) and `global-error.tsx` (own `<html><body>`, inline paper/ink styles, `Link` home).

## Files changed (17)

Modified: `src/app/(site)/layout.tsx`, `src/app/(site)/page.tsx`, `src/app/not-found.tsx`, `src/components/site-header.tsx`, `src/components/site-footer.tsx`, `src/components/wordmark.tsx`, `src/components/vertical-placeholder.tsx`, `src/components/home/airline-strip.tsx`, `src/content/home.ts`, `src/content/site.ts`, `src/content/pages.ts`, `src/app/(site)/offers/page.tsx`, `src/app/(site)/about/page.tsx`, `src/app/(site)/contact/page.tsx`, `src/app/(site)/faq/page.tsx`.
New: `src/app/error.tsx`, `src/app/global-error.tsx`.
Not touched (owned, no change needed): `page-header.tsx`, `legal-page.tsx`, `terms/page.tsx`, `privacy/page.tsx`, `stays/page.tsx`, `holidays/page.tsx`, `visa/page.tsx`.

## Checks run + exact results

1. `npx tsc --noEmit` → 0 errors in WS3 files. 19 errors total, all outside ownership: 16 in the stale gitignored copy `docs/audit/scratch/qa/app-copy/**` and 3 from concurrent edits in `src/components/flights/{booking-view,flight-card}.tsx` (`seatsLeft`) and `src/components/auth/login-form.tsx` (line 95 arg count). Re-run later showed the earlier WS4/WS6 errors (search-widget `isStrictIsoDate`, forgot-password `resetAvailable`) already resolved by their owners.
2. `npx eslint` on all 23 owned paths → exit 0, no warnings/errors.
3. Playwright (Chromium `/usr/sbin/chromium`, headless, `docs/audit/scratch/shell-content/check*.cjs`) against `http://localhost:3200`:
   - **1440×900 `/`**: nav display `flex`, toggle `none`, h1 100.8 px, 0 `.rise` elements, skip link "Skip to main content", `main#main` present, 3 `[lang="bn"]` nodes, "Sample fares" chip present, "sample from" text present, "Agency sign-up" link present, no `tel:` links, `scrollWidth == innerWidth` (1440). Status 200.
   - **800×900 `/`** (previously dead range): nav `none`, toggle `flex`; open → `aria-expanded="true"`, panel display `block`; Escape → `aria-expanded="false"`, panel `none`, focus returned to toggle. No horizontal overflow (800 == 800).
   - **390×844 `/`**: same menu results; h1 40.95 px; no horizontal overflow (390 == 390).
   - **1024×800 `/offers`**: nav `flex`, toggle `none`, `aria-current="page"` on Offers, 3 "Soon" chips.
   - `/offers`: 0 "Use it" links, 0 code chips (FIRSTLIFT/WEEKENDER/STEADY absent), "Sample — not redeemable" present.
   - `/contact`: 0 `tel:` links, 0 `mailto:` links, phone placeholder text present.
   - `/faq`: 5 `<h2>` questions, 0 `<details>`, `#sample-fares` anchor exists, no "flybooking" text.
   - `/about`: 1 `[lang="bn"]`, no "placeholder copy/final content" text.
   - `/does-not-exist-r7`: HTTP 404, `<title>Page not found · Uddol</title>`.
   - `/` footer: 0 `<h2>`, 4 `ul[aria-labelledby]`.
   - Skip link: first Tab focuses "Skip to main content" (`position: fixed`); Enter → `location.hash === "#main"`, `document.activeElement` is `<main>`.
   - Console: 0 console errors and 0 `pageerror` on home at 390/375/1440. 0 `_rsc=` requests observed on home in dev (prefetch savings only realisable in a production build; not verified here).
   - Mobile fold (UI-07): "Search flights" button bottom = 937 px at 390×844 (was 842 pre-wave), 954 px at 375×667. Chip row adds ~36 px and the concurrent WS4 widget rewrite is taller; fold target not met.

4. 320×720 reflow probe (`check4.cjs`): `/`, `/faq`, `/offers`, `/contact`, `/about`, `/stays` → all 200, `scrollWidth - innerWidth = 0` on each.

## Deviations / left for superbrain

- **UI-07 fold target not met** on mobile: hero chrome was trimmed (padding, gaps, heading clamp) but the search widget height (WS4) now dominates. Needs a joint pass or explicit acceptance.
- **Contact email is not a link** (no `mailto:`) because `hello@uddol.example` is a placeholder; when the client supplies a staffed inbox/line, set `site.contact.emailHref` / `phoneHref` — the UI then renders links automatically.
- **Metadata**: route pages keep their simple `export const metadata = { title }`; `not-found.tsx` carries placeholder metadata matching `seo.notFound`. Superbrain to swap all for `metadataFor(...)`.
- **`proofs`** in `src/content/site.ts` is an empty array; populate only with issuer-backed licence/registration rows (renders on home when non-empty).
- **tsconfig includes `docs/audit/scratch/**`**: the stale QA app copy produces 16 `tsc` errors even with no source changes. Excluding `docs/audit` from `tsconfig.json` (not owned by WS3) would clean `npx tsc --noEmit`.
- **Not verified in production build** (no `next build` allowed): RSC prefetch reduction from `prefetch={false}`, and LCP improvement from dropping `.rise`.
- **Error boundaries** are type-checked/linted only; not exercised at runtime (no deliberate throw path added).
- Terms/Privacy legal copy was left as clearly-labelled drafts; WS6's consent line (PROD-02) is still required.

## Risks

- Destination `from` prices are static numbers aligned to the current sample generator; if WS1 changes base prices/factors they drift again (label says "sample from", so honesty is preserved, but numbers may differ from results).
- `<h2>` FAQ questions plus `<p>` footer headings change heading outlines; a11y/SEO re-check in wave 3 should confirm no regressions.
- Mobile menu now stays in the DOM (display:none) — duplicate nav links for screen readers? display:none is ignored by AT, so no duplicate announcements; worth confirming in wave 3.
- Removing `backdrop-blur` from the sticky header changes its look very slightly (opaque paper bar); check against design intent.
