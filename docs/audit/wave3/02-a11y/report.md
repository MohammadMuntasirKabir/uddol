# 02 — Accessibility cross-review (Wave 3)

- **Role:** W3-02 `a11y-review` (WCAG 2.2 AA + keyboard), read-only
- **Build under test:** production build `npm run start` at http://localhost:3200 (HEAD `d031037`); FastAPI live mode at :8000 (meta `loginAvailable:false`, `resetAvailable:false`); no servers touched.
- **Artifacts:** `findings.json` (7 findings); scratch probes + raw axe data in `docs/audit/scratch/wave3-02-a11y/` (`static-4103.json`, `interactive-4103.json`, `states-4103.json`, `manual1-3.json`, `extra.json`, `focus*.json`, `final-probe.json`, runner scripts).
- **Tooling:** axe-core **4.10.2** (wave-1 bundle) and **4.10.3** (downloaded from jsDelivr) injected via `addScriptTag`; both produced identical violations. Tags: `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, best-practice`. Viewports 1440×900 and 390×844, plus 768/820/1024 nav probes and 320 reflow. 38 axe states + manual keyboard/DOM probes.

## 0 Executive summary

The wave-2 a11y work largely landed. **14 of 15 wave-1 a11y findings are FIXED** (verified at runtime, including the OTP step against route-mocked register/verify — no live POST was made). The keyboard model is genuinely complete: skip link lands on `<main>`, combobox ArrowDown/Enter/Escape lifecycle is clean, travellers dialog traps focus and returns it on Escape, date/search/signup errors bind `aria-invalid` + `aria-describedby` and move focus, the error summary is focusable with working links, reduced-motion and Bengali `lang` are handled, and every route has one H1, sound landmarks and no duplicate IDs. Target sizes and reflows (320 px) are clean outside one new issue.

What remains is mostly **residual contrast tokens that wave 2 missed in unowned/edge files** plus **two new semantics defects introduced by wave-2 components**:

1. **Residual contrast (P1)** — footer headings `text-paper/45` (4.04:1) on every page, two home eyebrows on dark/marigold bands (3.10 / 3.16:1), auth-aside eyebrow on ink (3.11:1), wordmark glyph `opacity-55` (3.65:1) — axe `color-contrast` is still red on 17 of 38 states.
2. **Signup error-summary links (P1, NEW)** fail WCAG 2.2 AA 2.5.8 `target-size` (18 px tall, 23 px safe spacing).
3. **Booking fare-summary `<dl>` (P2, NEW)** is invalid HTML (`definition-list` + `dlitem` ×2, axe serious).
4. **Airline badge (P2)** can still be <4.5:1 (2A 4.23:1, AI 4.20:1), and **404 watermark (P2)** is exposed to AT and 1.17:1.

Totals: **2 P1, 3 P2, 2 P3** (0 P0). No regression in any previously fixed behaviour.

## 1 Verified FIXED from wave 1 / wave 2

| Wave-1 ID | Status | Runtime evidence |
|---|---|---|
| A11Y-01 | **FIXED** | Signup empty submit: 17/17 invalid controls have `aria-invalid="true"` and a resolving `aria-describedby` (0 missing); 17-link `role="alert"` summary focused (`activeElement` = summary, `tabIndex=-1`); clicking a link focuses the field (`#signup-firstName`, invalid=true). Search past date/return-before-depart: alert in `role="alert"`, date input `aria-invalid=true` + `aria-describedby`, focus moves to the date field. Login/forgot: submit `aria-describedby` → notice id. |
| A11Y-02 | **FIXED** | Results Select names are flight-specific: `Select VQ 265, 06:36–09:41, ৳ 4,730 per traveller`; `aria-pressed` kept. |
| A11Y-03 | **FIXED** | Results `role="status" aria-live="polite"` "Showing 10 of 10 flights · Sorted by Cheapest"; loading wrapper `role=status`/`aria-busy` (no invalid aria-label); errors `role=alert`; Select has `scroll-mt-28 scroll-mb-40`; round-trip bar `role=status` ("Continue is enabled.") and Continue really enables after both legs (measured `continueEnabled: true`). |
| A11Y-04 | **REMAINING** | Most tokens fixed (ink-mute 4.91, placeholders, focus rings 4.76, alerts, badges mostly). Residuals → A11Y-01/02/03 in findings. |
| A11Y-05 | **FIXED** | Checklist items read "... Met"/"Not met"; live region `#signup-password-status` `role=status` announces "1 of 5 → 5 of 5 password rules met."; auto-generate note is a `role=status`. (Minor: the `<ul>` has no id and is not in `aria-describedby`, only the status line is.) |
| A11Y-06 | **FIXED** | 768/820: `nav[aria-label=Primary]` display:none, menu toggle `display:flex` visible; 1024: nav flex, toggle hidden. No dead range. |
| A11Y-07 | **FIXED** | Auth pages: `main` + `header` + labelled `aside[About Uddol accounts]`, single H1 first. Skip link is first Tab stop (179×44 visible on focus, `position:fixed`), Enter → `#main`, focus on `<main id="main">`; `aria-current="page"` present on nav. |
| A11Y-08 | **FIXED** | Trigger has `aria-haspopup=dialog`, `aria-controls` only while open; dialog `aria-labelledby` resolves "Travellers"; focus moves inside on open; `role=status` summary updates ("1 adult…" → "2 adults…"); Escape closes and focus returns to trigger; mobile sheet fixed at bottom (413–844), `aria-modal=true`, body scroll locked. |
| A11Y-09 | **FIXED** | 0 `[role=tab]` / `[role=tablist]` in DOM; verticals are `aria-pressed` buttons in a labelled group. |
| A11Y-10 | **FIXED** | Mobile menu: `aria-expanded=true`, `#mobile-menu` resolves and shows; Escape → expanded=false, display:none, focus back on "Open menu". |
| A11Y-11 | **FIXED** | Combobox: type "cox" → listbox open, `aria-controls` resolves, 1 option, live status "1 airport found."; ArrowDown sets `aria-activedescendant` to an `aria-selected=true` option; Enter commits "Cox's Bazar (CXB)", clears activedescendant, removes controls, closes listbox; Escape reverts and closes with no dangling ARIA. |
| A11Y-12 | **FIXED** | With `prefers-reduced-motion: reduce`: `.drift` animation-name none / paused, `.skeleton` animation none, logged `.animate-pulse` none, `scroll-behavior: auto`. |
| A11Y-13 | **FIXED** | Every Bengali span (wordmark ×2, hero stamp, auth aside, about) has `lang="bn"`; wordmark glyphs `aria-hidden`. |
| A11Y-14 | **FIXED** | Booking inputs: `book-first` name=firstName autocomplete=given-name, `book-last` family-name, `book-email` email, `book-phone` tel. |
| A11Y-15 | **FIXED** | Route-mocked register/verify (all `/api/**` intercepted, log shows only mocked endpoints): form → OTP moves focus to H1 "Check your inbox."; wrong code → `role=alert` error, all 4 boxes `aria-invalid=true` + `aria-describedby=signup-otp-error`, focus on "Digit 1 of 4"; correct code → done step, H1 "You're all set." focused, honest no-login copy when `loginAvailable:false`. |

Additional checks: heading outline and landmarks clean on all 14 routes + `/flights/book` (1 H1 each, no skipped levels, no duplicate IDs, no horizontal overflow at 320 px on home/results/signup/login); signup pristine, login, forgot-password, account, offers, faq, contact, terms, privacy, stays, 404 axe-clean except the contrast items above; focus outlines resolve to `#9c5a12` (2 px, offset 2) after the 150 ms transition on primary buttons, inputs, selects and links; results/round-trip/confirm and mobile filters-open states have no non-contrast axe violations; mobile targets are ≥44 px for interactive controls (footer inline links pass via spacing exception).

## 2 Findings (new / remaining)

Method: **A** = axe automated (4.10.3), **M** = manual keyboard/DOM, **C** = computed style / contrast maths.

| ID | Sev | Label | Title | Evidence (summary) | Fix | Method |
|---|---|---|---|---|---|---|
| A11Y-01 | P1 | REMAINING | Residual contrast: footer headings, home eyebrows, auth aside eyebrow, wordmark | axe `color-contrast` on 17/38 states: `#footer-explore/…/say-hello` `text-paper/45` 4.04:1 (site-footer.tsx:29,49); home `.eyebrow.text-marigold-deep` on ink 3.10:1 (page.tsx:195); home `.eyebrow.text-ink/60` on marigold 3.16:1 (page.tsx:263); wordmark `.opacity-55` 3.65:1 (wordmark.tsx:27); auth aside `.eyebrow.text-marigold-deep` on ink 3.11:1 (auth/layout.tsx:50, axe incomplete over SVG). | `text-paper/65` (6.92), `text-marigold` on ink (6.86), `text-ink/80` on marigold (4.85), wordmark `opacity-80`. | A + C |
| A11Y-02 | P2 | REMAINING | Airline badge contrast below 4.5 for 2A and AI | axe results: `article:nth-child(6) … .rounded-lg` 2A `#0B7FAB`/`#fbf7ee` = 4.23:1 (also #10); Air India `#C2571A` = 4.20:1. `airlineBadgeColors()` only picks higher of ink/paper (flight-card.tsx:25-33). | Darken bg when max contrast <4.5 (verified #096E95 5.34, #A84A15 5.37). | A + C |
| A11Y-03 | P2 | REMAINING | 404 watermark not aria-hidden, 1.17:1 | axe 404 `color-contrast` `.text-[clamp(5rem,16vw,11rem)]` 1.17:1; not-found.tsx:20 `<p>` has no aria-hidden (`ariaHiddenAncestor:false`) → AT reads "404". | `aria-hidden` + render as SVG/pseudo-element (or accepted exemption documented). | A + M |
| A11Y-04 | P2 | NEW | Booking fare summary invalid `<dl>` | axe `definition-list` (serious, `div > div`) + `dlitem` ×2 on Total payable dt/dd; booking-view.tsx:327-350. | Flatten total row to direct `<dl>` child. | A |
| A11Y-05 | P1 | NEW | Signup error-summary links fail 2.5.8 target size | axe `target-size` (serious) ×4 at both viewports: links 136.4×18, 23 px safe diameter (<24); `ul.space-y-1` + inline links (error-summary.tsx:40-52). | `inline-flex min-h-6 items-center` / `py-1 leading-6`, `space-y-1.5`. | A |
| A11Y-06 | P3 | NEW | Unlabelled `<aside>` inside `<main>` on /about (also /flights/book) | axe `landmark-complementary-is-top-level` moderate on about aside (about/page.tsx:24); book aside unlabelled (booking-view.tsx:317). | `<section aria-label>` or plain div, or move outside main. | A |
| A11Y-07 | P3 | NEW | Travellers trigger name duplicates cabin | Accessible name "… 1 traveller · Economy, Economy" (travellers-popover.tsx:162-168). | Drop the extra sr-only cabin span. | M |

No **REGRESSION** items: all wave-1 fixes held; A11Y-04/05/06 are wave-2 additions (error summary, fare breakdown, Forgot/Signup aside).

## 3 Must-fix list

1. **A11Y-01 (P1)** — residual contrast tokens: site-footer headings, home `.text-marigold-deep`/`.text-ink/60`, auth aside eyebrow, wordmark opacity. (\~6 class edits; clears axe `color-contrast` on every route.)
2. **A11Y-05 (P1)** — signup error-summary link target size (add `min-h-6`/padding + list gap).
3. **A11Y-02 (P2)** — airline badge luminance fix for 2A / AI.
4. **A11Y-04 (P2)** — flatten booking `<dl>`.
5. **A11Y-03 (P2)** — 404 watermark `aria-hidden`/decorative rendering.

Quick wins: A11Y-06 (rename about/book aside), A11Y-07 (remove one sr-only span).

## 4 Verification steps

1. `AXE_FILE=<your axe> node docs/audit/scratch/wave3-02-a11y/run-static.cjs` (12 routes × 2 viewports), `run-results.cjs` (one-way, book via UI, round-trip + confirm, mobile filters), `run-states.cjs` (signup pristine/errors, combobox, travellers desktop/mobile, mobile menu) — expect **0 color-contrast**, 0 `target-size`, 0 `definition-list`/`dlitem`, 0 `landmark-complementary-is-top-level`.
2. Re-check `/auth/signup` empty submit: every summary link height/width ≥24 px and axe `target-size` 0 at 390×844 and 1440×900.
3. `/flights/book` after a real Select click: axe serious = 0.
4. Keyboard smoke (`manual1.cjs`, `manual2.cjs`): skip → main; combobox type/ArrowDown/Enter/Escape; travellers Escape focus return; OTP mocked wrong→right; reduced-motion `.skeleton`/`.drift` none.

## 5 Method notes / limitations

- **OTP/registration** was exercised only with `page.route('**/api/**')` fulfilling every API call; request log confirms zero live calls left the browser (meta, register, verify-otp all mocked). No signup was submitted to :8000.
- **Login/forgot** used the real live-mode meta (`loginAvailable:false`, `resetAvailable:false`) from :8000; notice + disabled submit + `aria-describedby` verified.
- **No screen reader** (NVDA/VoiceOver) was available; ARIA/keyboard judgments rest on DOM/computed styles + axe. Axe `color-contrast` returned "incomplete" on the auth aside (SVG overlay) and home gradients; the auth eyebrow was verified by computed style/maths (3.11:1), gradient extremes not exhaustively sampled.
- Screenshots were not needed; findings rest on DOM/axe/computed measurements. Servers untouched; no git commit; only `docs/audit/` written.
