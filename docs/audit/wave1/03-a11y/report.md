# 03 — Accessibility audit (WCAG 2.2 AA, axe + keyboard)

- **Role:** accessibility / keyboard expert (Wave 1, read-only)
- **Date:** 2026-12-29
- **App:** http://localhost:3200 (same app as http://127.0.0.1:3200 — see Method note), API :8000 live mode
- **Artifacts:** `findings.json` (15 findings), scratch probes and axe data in `docs/audit/scratch/03-a11y/` (`run-axe.js`, `manual-part1.js`, `manual-part2.js`, `manual-part3.js`, `axe-results.json`, `manual-part*.json`, screenshots)

## Method

- **axe-core 4.10.2** injected into Chromium 159 (headless, 1440×900; 390×844 mobile) and run against 18 states: home (desktop + mobile), home with airport combobox open, home with travellers popover open, results, results with filters, results loading (delayed API), booking (via a real Select), signup pristine, signup after empty submit, login, forgot-password, offers, faq, terms, account signed-out, 404, mobile menu open.
- **Manual keyboard / DOM probes** via Playwright: tab order, real Tab + Enter/Escape/Arrow keys, computed styles (`outline`, `box-shadow`, `animationName`, `::placeholder` colour), focus after Escape/close, live-region inventory, heading outline, landmarks, ARIA reference resolution, 768–1023 px header nav visibility, round-trip bar geometry, 320 px reflow on home/results/signup/book.
- **Contrast** was computed with the WCAG relative-luminance formula over the actual tokens, including alpha blends (placeholder, opacities) and brand badge colours.
- **OTP step** was inspected statically only (reaching it needs `POST /api/auth/register` against the live provider, which this wave forbids).
- **Important environment note:** on `http://127.0.0.1:3200` the Next dev server served SSR HTML without hydrating (no React fiber on inputs, handlers inert, no console error; HMR WebSocket also failed). The identical app on `http://localhost:3200` hydrated normally. All interactive results below were gathered on `localhost:3200`; axe comparisons on SSR-only markup matched except for dynamic states. This looks like a dev-server/dev-origin quirk, not a product bug — flag for QA.
- **No screen reader (NVDA/VoiceOver) was run**; ARIA/keyboard findings are based on DOM behaviour, axe, and computed styles. `vision_analyze` was not needed.

## 0 Executive summary

The core search → results → select journey is keyboard-operable and the custom combobox is genuinely well built (roving active descendant, Enter/Escape, aria-expanded, option roles). Landmarks exist on site pages, every form control has an accessible name, heading structure is clean on public pages, reduced-motion is honoured for the decorative `.rise`/`.drift` animations, and nothing overflows at 320 px.

But the build is **not yet WCAG 2.2 AA** for four systemic reasons:

1. **Form errors are visual-only** — signup's 17 empty-submit field errors are not bound to their inputs (only 5 of 18 controls have `aria-invalid`, none have `aria-describedby`), and required status is unmarked; login/search errors are announced but not linked to fields.
2. **Result controls are not distinguishable or announced** — ten buttons named "Select", zero live regions on results, filter/sort/round-trip selection updates are silent, and the loading container uses an `aria-label` on a role-less div (axe serious violation).
3. **Palette contrast failures recur on every page** — primary metadata (`ink-mute`) is 3.41–3.62:1, placeholders 2.32:1, footer headings 4.04:1, marigold numerals 2.29:1, focus outlines 2.16:1; 17 of 18 axe states fail `color-contrast`.
4. **Several structural gaps** — auth pages have no `<main>`/`<header>` landmarks and start with an H2, there is no skip link, primary nav disappears entirely at 768–1023 px, the travellers dialog drops focus to `<body>`, and both `role=tablist` widgets lack arrow-key/panel behaviour.

Totals: **8 P1, 7 P2, 0 P3** (15 findings). Automated axe catches 3 findings (03, 04, 07); the rest are manual DOM/keyboard or computed-style findings. Details and exact fixes are in `findings.json`.

## 1 What already works (evidence)

| Area | Evidence |
|---|---|
| **Combobox pattern** | `input[role=combobox]#…-from` has `aria-expanded`, `aria-controls`, `aria-autocomplete=list`, `aria-activedescendant`; typing "cox" → 1 option, ArrowDown selects option (`aria-selected=true`), Enter commits "Cox's Bazar (CXB)" and closes, Escape closes and restores the previous selection, option buttons `tabindex=-1` and mousedown-prevented. Keyboard focus stays in the input. (Findings 11 are lifecycle edge cases, not basic operation.) |
| **Accessible names** | No unnamed controls on home, results, signup, login, faq, terms, offers, account, 404 or book (`unnamed: []` in part3 probe). Every input/select has a `<label for>`; icon-only buttons have `aria-label` ("Show/Hide password", "Add/Remove one adult", "Swap departure and destination"); icons are `aria-hidden`. |
| **Landmarks/headings (site pages)** | Header/nav `[Primary]`, `<main>`, `<footer>` present on all `(site)` pages; exactly one H1 per page (home, results, offers, faq, terms, account, 404, book); legal pages have a labelled "On this page" nav; FAQ uses native `<details>/<summary>` with working keyboard toggle and 24 px-tall full-width summaries. |
| **Live error announcements** | Search validation, login validation, forgot-password errors render in `role=alert`; signup form-level error is `role=alert`; after an empty signup submit focus correctly moves to `#signup-title` (first invalid field). |
| **Password reveal / autogenerate buttons** | Show/Hide toggles input type and label ("Show password" → "Hide password"); Auto-generate fills both password and confirm fields (16 chars, all 5 rules met) — the problem is only that the status is not exposed (A11Y-05). |
| **Travellers popover (pointer)** | `aria-haspopup=dialog`, `aria-expanded`, dialog is labelled "Travellers and cabin class", outside click and Escape both close it; +/- buttons are 32×32 with explicit names; cabin select has a label. Focus management is the gap (A11Y-08). |
| **Reduced motion (decorative)** | With `prefers-reduced-motion: reduce`: `.rise` and `.drift` compute `animation-name: none`; `html` `scroll-behavior: auto` (globals.css:118–126). Only the Tailwind skeletons ignore the preference (A11Y-12). |
| **Reflow** | 320×640: home, results (also with filter `<details>` open), signup, empty and populated book all have `scrollWidth == clientWidth == 320` and zero out-of-viewport elements. (Text-spacing injection and 400% browser zoom were not run.) |
| **Target sizes** | axe `target-size` reports no violations; popover controls 32 px, search tabs 40+ px, sort/filter pills 32–40 px, menu links ~52 px, CTAs 40–48 px; 16 px checkboxes are wrapped in full-row labels. Small inline text links pass via spacing exception (measured examples: Reset 34×18, Back to results 117×20). |
| **Auth flows** | Signup has `autocomplete` (given-name, family-name, email, tel-national, new-password, organization, street-address, postal-code) and login has email/current-password; login-reveal + remember-me label work; signup required-field focus order matches DOM/visual order. |
| **Other** | Focus indicators are present on every control (custom `focus-visible` outlines or UA default `auto`); no keyboard traps; 404 has `<main>`, `<header>` and one H1; no duplicate IDs on any tested page; buttons/links all reachable in a sensible order. |

## 2 Findings

Method key: **A** = axe automated, **M** = manual DOM/keyboard, **C** = computed style/contrast. `S/M/L` effort.

| ID | Sev | Title | Evidence (selector-level) | Fix (summary) | Effort | Method |
|---|---|---|---|---|---|---|
| A11Y-01 | P1 | Bind signup/login/search errors to fields; mark required | Empty signup: 17 field errors (18 `p.text-clay` incl. alert), 0 `aria-describedby`; only 5 of 18 controls (`#signup-title,#signup-password,#signup-division,#signup-district,#signup-zone`) get `aria-invalid`; e.g. `#signup-firstName` has error text but no `aria-invalid`/`aria-describedby`; `#signup-terms` error `<p>` has no id. Login empty: `role=alert`, `#login-email` invalid=null, focus stays on submit. Search from==to: alert shown, both comboboxes invalid=null, focus stays. No signup field has `required`/`aria-required`. `signup-form.tsx:149-171,522-529,551-571,829-851`; `password-field.tsx:39`; `login-form.tsx:139-146`; `search-widget.tsx:114-123,283-292` | Stable error ids + `aria-invalid`/`aria-describedby` on every control (incl. checkbox/password); `required`/`aria-required` or explicit note; extend focus-first-invalid to login/search; keep a single live region | M | M |
| A11Y-02 | P1 | Flight-specific names for Select buttons | One-way results: 10 `article button` all accessible name "Select" (`aria-pressed=false`); selected state also "Selected". `flight-card.tsx:108-128` | `aria-label` or `aria-labelledby` with airline, flight no., times, price, pax total; keep visible text/`aria-pressed` | S | M |
| A11Y-03 | P1 | Announce results loading/filter/sort/round-trip; fix loader `aria-label`; bar overlap | axe serious `aria-prohibited-attr` on `div.mt-5.space-y-3[aria-busy=true][aria-label="Loading flights"]` (no role) `flight-results.tsx:301-307`. Results has zero live regions; count changes 10→8 silently (`292-298`); sort silent; error block no role (`309-333`). Round-trip bar updates silent (`373-406`); last Select rect y=808–848 vs fixed bar top 827 at 1440×900 (21 px covered). | `role=status` count + `aria-live=polite`; role=status/aria-busy loader (remove invalid aria-label); alert for errors; announce filters/sort/selection/Continue; `scroll-margin-bottom` ≥73 px on cards | M | A + M |
| A11Y-04 | P1 | Contrast: metadata, placeholders, focus rings, numerals, alerts, badges | axe `color-contrast` in 17/18 states: `ink-mute #7a847d` on paper **3.41** / paper-soft **3.62** (inactive `[role=tab]:nth-child(2..4)`, signup hints/tabs/checklist, book metadata, terms eyebrow, offers valid); `.text-paper/45` **4.04** (footer h2); `.text-[36px].text-marigold` **2.29** (home trust 01/02/03); signup alert `.border-clay/30` **4.09**; `+1d` `.bg-clay/10` **4.31**; airline badge white on `#C98A00` **2.94**; `.text-ink/60` on marigold **3.16**; `.text-paper/40` **3.46** (auth aside); `.font-bengali.opacity-55` **3.65**; 404 `.text-[clamp(5rem,16vw,11rem)]` **1.17**; placeholder `styles.ts:2` **2.32**; focus outline marigold on paper **2.16**, inputs `outline-none` + `ring-marigold/40` | New `--color-ink-meta:#5f6b63` (4.9/5.2) for text-mute + placeholders; footer `paper/65`; numerals `clay` or `#9c5a12`; solid bg for alerts/badge; luminance-based badge text; `aria-hidden` 404 watermark; ink/clay 2 px focus outlines; remove `outline-none` | M | A + C |
| A11Y-05 | P1 | Password-rule status is colour-only | `ul[aria-label="Password requirements"] li` toggles `text-ink-mute`→`text-moss` + aria-hidden check icon; li text is only the rule name, no live region (`signup-form.tsx:651-672`); autogenerate updates all 5 silently (`615-636`) | SR text "(met)/(not met)" per item, debounced `aria-live=polite` summary, `aria-describedby` link to password, announce autogenerate | S | M |
| A11Y-06 | P1 | Nav disappears at 768–1023 px | At 820×900: `nav[aria-label=Primary]` display:none (`hidden lg:flex`, site-header.tsx:42) and toggle display:none (`md:hidden`, :106); only wordmark + Sign in + Create account visible | Unify breakpoints: toggle `lg:hidden` (and hide desktop auth block until lg) or nav `md:flex`; test 768/820/1024 | S | M |
| A11Y-07 | P1 | Auth pages lack main/header, H2 before H1; no skip link | axe `landmark-one-main` + `region` (28–33 nodes) on signup/login/forgot; auth layout has only unlabelled `<aside>` and form; headings `H2 One account…` before `H1`; no `<main>`/`<header>` (`auth/layout.tsx:14-93`). Site: 8 Tab stops (wordmark + 5 nav + 2 auth) before content; no skip link | `<main id="main">` + `<header>` in auth layout; label aside; reorder H1 before aside H2; skip link first focusable on site layout; add `aria-current` | S | A + M |
| A11Y-08 | P1 | Travellers dialog loses focus, unlabelled trigger | Trigger name "1 traveller · Economy" (`Travellers` span not associated; no aria-label/aria-controls); focus stays on trigger when dialog opens; Escape from "Add one adult" closes dialog with `activeElement=BODY`; no live region for counts (`travellers-popover.tsx:30-43,47-54,64-69,87-89`) | id + aria-controls; aria-labelledby/aria-label; focus dialog/first control on open; Tab containment; Escape/Done/outside click restore focus to the trigger; live count | M | M |
| A11Y-09 | P2 | Tablists have no arrow keys, panels or roving tabindex | Search: 4 `role=tab` all tabindex=null, no aria-controls, no `role=tabpanel`; ArrowRight does nothing, Tab moves to Stays (`search-widget.tsx:128-152`). Signup: 2 `role=tab` "Account type", same, ArrowRight does nothing (`signup-form.tsx:467-498`) | Implement APG tabs (roving tabindex, arrows/Home/End, ids, tabpanel) or drop `role=tab` and use buttons + `aria-pressed` + labelled region | M | M |
| A11Y-10 | P2 | Mobile menu Escape broken; aria-controls missing target | 390×844: open menu, Escape → menu still shown, aria-expanded=true; when closed, `aria-controls="mobile-menu"` points to absent node (`site-header.tsx:100-113`) | Escape closes + refocuses toggle; keep menu mounted with `hidden` (or set aria-controls only when open) | S | M |
| A11Y-11 | P2 | Combobox ARIA lifecycle + unannounced status | `aria-controls` references absent listbox while closed; after Enter, aria-expanded=false but `aria-activedescendant` still points at removed option (`airport-combobox.tsx:104-110,162-165`); loading/empty/error `<li>` inside listbox are not role=option and have no role=status/live (`191-201`, measured `liveRegions:1` page-wide only) | Always-mounted hidden listbox or conditional aria-controls; clear active descendant on close; status live region with role=presentation li; `aria-haspopup=listbox`; ArrowUp selects last | M | M |
| A11Y-12 | P2 | Skeletons ignore prefers-reduced-motion | Under reduce: `.rise`/`.drift` none, scroll auto (good), but `.animate-pulse` skeleton still `animationName:pulse` ×5 on results (`flight-card.tsx:136`, `flight-results.tsx:301-307,482-495`); account/book loaders too (`account-view.tsx:18`, `booking-view.tsx:79`) | `motion-reduce:animate-none` on every pulse or a global reduced-motion rule | S | M |
| A11Y-13 | P2 | Bengali text has no `lang="bn"` | `<html lang="en">`; 3 `.font-bengali` spans on home (header/footer wordmark + hero stamp "উড়াল"), 2 on signup; all `lang=null` (`wordmark.tsx:23`, `(site)/page.tsx:69`) | Add `lang="bn"`; aria-hide decorative wordmark glyphs (link already labelled); keep stamp lang or aria-hidden | S | M |
| A11Y-14 | P2 | Booking passenger fields lack autocomplete/name | `#book-first/#book-last/#book-email/#book-phone`: `autocomplete=null`, `name=null` (`booking-view.tsx:148-193`); signup already sets these | given-name, family-name, email, tel-national + name attributes | S | M |
| A11Y-15 | P2 | OTP step error/status/focus (static only) | `signup-form.tsx:358-453`: OTP inputs no `aria-invalid`/`aria-describedby`; `infoMessage` no role=status; success/"Use a different email" don't move focus; error doesn't focus first box. Step unreachable without live POST | ids + describedby/invalid on 4 boxes; role=status info; focus first box on error; move focus to step H1 on transitions | M | M (static) |

> Note: the `role=tab` findings (A11Y-09) also apply to the *visual-only* active-tab underline; do not "fix" it by adding `aria-selected` without the panel wiring.

## 3 Quick wins

These are small, low-risk and mostly token-level; they can land in one pass before the larger fixes:

1. **Contrast tokens** (`globals.css` / `styles.ts`): add `--color-ink-meta: #5f6b63`; replace text uses of `ink-mute` and `placeholder:text-ink-mute/70`; footer `text-paper/45` → `text-paper/65`; trust numerals `text-marigold` → `text-clay`; `text-ink/60` on marigold → `text-ink`; alert bodies to `bg-paper-soft text-clay`; wordmark Bengali `opacity-55` → `text-ink-soft` (or `opacity-100` with `aria-hidden`).
2. **Aria-label on the 10 Select buttons** (one line in `flight-card.tsx`) — remove A11Y-02.
3. **Loading container**: `role="status"` on the `aria-busy` div immediately clears the only axe *serious* non-contrast violation.
4. **`aria-current="page"`** on active nav links; give the three home "Use it" links offer-specific `aria-label`s (or make each card's whole footer link).
5. **`lang="bn"`** on `.font-bengali` spans.
6. **`motion-reduce:animate-none`** on skeletons.
7. **Clear `aria-activedescendant`** on combobox close/commit.
8. **Mobile menu Escape** handler + always-mounted menu container.
9. **Booking autocomplete** attributes.
10. **Skip link** + `<main id="main">`.
11. **`aria-invalid`/`aria-describedby` ids** in signup `Field` helper (mechanical).

## 4 Verification steps for the fixes

Run after Wave 2 changes; all commands from the repo (`localhost:3200`, not `127.0.0.1`):

1. **axe re-run** — `node docs/audit/scratch/03-a11y/run-axe.js` (or a new inline runner) against the 17 states. Expected: **0** `color-contrast`, **0** `aria-prohibited-attr`, **0** `landmark-one-main`, **0** `region` violations. Keep `color-contrast` enabled; do not suppress.
2. **Contrast spot-checks** — computed values: placeholder ≥ 4.5:1; inactive tabs/metadata ≥ 4.5:1; 36 px trust numerals ≥ 3:1; alert text ≥ 4.5:1; footer h2 ≥ 4.5:1; focus outline ≥ 3:1 against paper and ink surfaces. The `ink-mute` token should no longer appear on any text node (`grep` source + computed audit).
3. **Signup empty submit** — click "Create my account" and assert for every control with an error: `aria-invalid="true"`, `aria-describedby` resolves to its error `<p>`, error has a non-empty id; `document.activeElement.id === 'signup-title'`; axe `aria-valid-attr-value` / manual check. Re-run axe on this state.
4. **Keyboard transcript (desktop + 390 px)** —
   - First Tab shows "Skip to main content"; Enter lands on `<main>`.
   - Mobile menu: Escape closes and focus returns to the toggle; open at 820 px has a visible nav or menu button (no dead zone).
   - Combobox: type "cox", ArrowDown/Up, Enter commits; inspect `aria-activedescendant` is absent after close/commit; no `aria-controls` dangling when closed.
   - Travellers: open → focus inside; Tab cycles inside; Escape/Done/outside click → focus returns to the trigger; count announced.
   - Tabs: ArrowRight moves focus and selection in both tablists; only the selected tab is in the Tab order; panel has `role=tabpanel` + name.
   - Results: focus "Non-stop" filter → `role=status` announces new count; sort → announcement; round-trip select → bar text announced; last card's Select is not overlapped by the fixed bar (`getBoundingClientRect` vs bar top).
   - Focus visible on every Tab stop (screenshot at least the search widget, results sort/filter, signup form, footer in light and dark).
5. **Reduced motion** — emulate `prefers-reduced-motion: reduce`, load results with a delayed API: every `.animate-pulse` has `animationName: none`; `.rise`/`.drift` none; scroll behavior auto.
6. **OTP flow (mock only)** — with a local mock backend (`FLYBOOKING_MODE=mock` on a throwaway port / QA harness), submit a valid registration, assert focus moves to `Digit 1 of 4`, wrong code produces `role=alert` + `aria-invalid` on all boxes + focus on first box, resend success announces via status, "Use a different email" returns focus to the email field. Never run this against the live provider.
7. **AT sanity** — once with NVDA/VoiceOver: signup empty submit announces field error on focus; password checklist announces met/not-met; results filter count announced; Select button names include flight details. Record the transcript in the wave-2 changelog.
8. **Regression guard for Wave 2** — add `@axe-core/playwright` checks for the 8 representative states (home, combobox open, results, results loading, signup pristine/errors, login, 404, mobile menu open) and a keyboard spec for combobox/travellers/tabs; fail on serious/critical + color-contrast.

## 5 Open questions / risks

- **OTP/done states not runtime-tested.** They require a registration POST; the live-mode rule forbids it. Static review only (A11Y-15); a mock backend run is needed to confirm focus/announcements.
- **127.0.0.1 dev hydration failure.** Reaching `http://127.0.0.1:3200` produced non-interactive SSR (no hydration, HMR WebSocket handshake error) while `http://localhost:3200` worked. If the client/QA URL is 127.0.0.1, this must be understood (possible `allowedDevOrigins`/dev-origin issue) before relying on keyboard tests; it is likely dev-only, but it also means any earlier E2E runs at 127.0.0.1 may have been testing static markup.
- **No real screen reader.** ARIA semantics and computed styles were verified; actual pronunciation/announcement timing (especially the double live region in the search error, password checklist and tab switching) needs NVDA/VoiceOver.
- **Gradient/overlay contrast.** axe could not resolve some text over gradients (`incomplete`): destination cards, auth aside (SVG background), overlapped hero items. Manual sampling of the card tones suggests ink/paper text passes, but the gradient extremes were not exhaustively measured; re-check after the palette token changes.
- **Reroute focus / page title announcements.** Client-side navigation (Next App Router) may use Next's route announcer; not verified with AT. After fixing landmarks, check that route changes announce the new page heading (dedicated route announcer test).
- **The results page renders two FilterPanels** (desktop aside + mobile `<details>`) in the DOM; CSS hides one. No duplicate IDs or axe violations today, but future ids/labels added to FilterPanel must stay unique or the panels should be conditionally rendered.
- **Auth page layout** has the aside heading as H2 before H1; simply changing the aside to an H1 is not the fix if both are present. Reordering or demoting is required.
- **Severity calibrations:** all contrast/a11y issues are P1 at most (no P0 legal/security blocker was found in this lens); A11Y-06 (tablet nav gap) is arguably a responsive/layout bug but was given P1 here because the primary nav is entirely absent for a common viewport range.
- **Not checked:** Windows High Contrast/forced-colors, browser zoom at 400% (only 320 px reflow), iOS VoiceOver rotor, motion sickness from `hover:-translate-y-1` on destination cards, form autofill rendering, and print styles.
