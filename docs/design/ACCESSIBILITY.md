# Accessibility — implemented patterns, audit results, and manual checklist

Source-verified 2026-12-31 against `src/**` (layouts, pages, components, `globals.css`) and the Playwright suite, with contrast values computed from the token hex values. Not a live screen-reader session or an axe run in this pass; where this file says "verified" it means verified in source. `docs/understanding/15-a11y-lens.md` was used as a cross-check, and items that have since changed in code are noted.

Target: WCAG 2.2 AA, mobile-first (320 px reflow / 200 % text zoom / reduced motion).

## 1. What is implemented

### 1.1 Landmarks, headings, skip links

| Surface | Structure | Skip link | Evidence |
|---|---|---|---|
| Site shell (`(site)/layout.tsx`) | `<header>` banner + labelled `nav` ("Primary", "Mobile"), `<main id="main" tabIndex={-1}>` with `scroll-mt-[70px]`, `<footer>` contentinfo | First DOM child, `skipLinkClass` (`#main`), visible on focus | `src/app/(site)/layout.tsx`; `site-header.tsx`; `site-footer.tsx` |
| Auth shell (`auth/layout.tsx`) | Labelled `aside` ("About Uddol accounts"), `header` with wordmark/back link, `main#main tabIndex={-1}` | First DOM child, inline skip-link classes | `src/app/auth/layout.tsx` |
| Root 404 (`not-found.tsx`) | Own header/wordmark, `main#main tabIndex={-1}`, footer with `nav aria-label="Footer"` | Yes, `skipLinkClass` | `src/app/not-found.tsx` |
| Site 404 (`(site)/not-found.tsx`) | Content only, rendered inside site shell (no duplicate landmarks) | Inherited from site layout | `src/app/(site)/not-found.tsx` |
| Route error (`error.tsx`) | Own header/wordmark, `main#main tabIndex={-1}`, h1 focused on mount, `HelpfulLinks` nav | Yes, `skipLinkClass` | `src/app/error.tsx` |
| Root error (`global-error.tsx`) | Own `<html lang="en">`, `<head>` with viewport/theme-color/noindex, inline CSS, skip link, header, `main#main`, footer | Yes, `.gx-skip` visible on focus | `src/app/global-error.tsx` |
| Offers loading (`offers/loading.tsx`) | Skeleton header + `role="status" aria-live="polite"` section, `aria-hidden` skeletons | Inherited | `src/app/(site)/offers/loading.tsx` |

- One `<h1>` per steady-state page: home, search results, booking, account, auth, detail pages, 404/error, legal. `PageHeader` always emits one h1; detail pages emit their own h1; sections use h2/h3.
- The Account loading state has no h1 until profile data arrives (it uses `role=status`); once ready the greeting is h1 and Profile/Bookings/Travellers are h2.
- Site header nav: `aria-current="page"` on exact active pages; `isActive` only drives styling for `/#search-ticket` ("Flights"), so the visual Flights state has no `aria-current` (see §11).
- `TripTabs` uses `aria-current="page"`. Booking `StepFolio` uses `aria-current="step"` on the current step.
- Footer columns are `<ul aria-labelledby>` pointing at their heading; footer contact block is labelled by its heading; legal TOC is a labelled `nav`.

### 1.2 Focus management and skip links

| Interaction | Behaviour |
|---|---|
| Skip link | First tab stop on site, auth, 404, error, global-error and offers loading (via site layout); Enter moves focus to `main#main` (which is `tabIndex=-1` and `focus:outline-none`). `a11y-smoke.spec.ts` covers `/flights`, `/stays`, `/auth/login`, `/auth/signup`, `/account`, and an unknown URL. |
| Header mobile menu | Toggle has `aria-expanded`, `aria-controls="mobile-menu"`, and changing `aria-label` ("Open menu"/"Close menu"); Escape closes and returns focus to the toggle; route change closes the menu; links are 44+ px rows. |
| Account retry | `AccountLoading` accepts `focusOnMount`; the retry action focuses the loading status and announces "Checking your session…"/"Loading your account…". |
| Booking step changes | The step heading (`#booking-step-title`) is `tabIndex={-1}` and focused when the step changes; `BookingView` tracks previous step to avoid focusing on first paint. |
| Auth step changes | Login OTP step and signup OTP/done steps focus their new h1 via `headingRef`; wrong OTP increments a focus token that focuses and selects `otp-first`. Signup switching account type focuses the selected tab. |
| Error boundaries | `error.tsx` and `global-error.tsx` focus their h1 on mount (`preventScroll`); `error.tsx` shows `error.digest` when present. |
| Results error retry | **Gap:** clicking "Try again" sets loading state and unmounts the focused button; focus falls to body (see §11). |
| Edit search | **Gap:** opening the inline editor inserts it above the results but does not move focus to it (see §11). |
| Drawers | `SlipDrawer` and the mobile travellers sheet return focus to the opener on close (including Escape/backdrop). Desktop travellers outside-click does not explicitly restore focus (see §11). |
| Route changes | No global SPA route-change focus reset to the new `<h1>`; Next updates the document title only. Header closes its menu but focus is not moved (see §11). |

### 1.3 Dialogs, drawers, popovers and focus traps

**`SlipDrawer` (`components/flights/slip-drawer.tsx`)** — used by mobile filters, fare selector, flight details.

- `role="dialog"`, `aria-modal="true"`, `aria-labelledby` the drawer title, `tabIndex={-1}` panel.
- Focus moves to the close button (`[data-autofocus]`) on open; close button `aria-label="Close {title}"`, 44 px.
- Keydown listener in capture phase: Escape calls `onClose` (preventDefault/stopPropagation); Tab/Shift+Tab wraps within visible, enabled focusables; if none, focus stays on panel.
- Background scroll locked (`body.style.overflow = "hidden"`) and previous focus restored on close/unmount.
- Backdrop is `aria-hidden` and click-closes.
- Visual: desktop right slip (560 px max, full height) / mobile bottom sheet (max 90 dvh, rounded top). Same DOM and semantics at both sizes.
- No `inert` on the background page and no portal; virtual cursor in screen readers can still reach background content despite `aria-modal` (see §11).

**Travellers popover (`components/search/travellers-popover.tsx`)**

- Trigger: `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls` when open; trigger label includes total and cabin (screen-reader-only expansion of the visible summary).
- Panel: `role="dialog"`, `aria-labelledby` ("Travellers"), `tabIndex={-1}`, focus moves into panel on open.
- Escape closes and focuses the trigger. Close/Done buttons focus the trigger. Mobile backdrop closes and focuses trigger.
- Mobile (`max-width: 639px`): `aria-modal="true"`, fixed bottom sheet, Tab trap, body scroll lock, backdrop, safe-area padding.
- Desktop: positioned popover, no `aria-modal`, no Tab trap (by design); outside click closes but does not explicitly restore focus.
- Per-row groups `role="group" aria-label="{label}, {hint}"`; ± buttons 44 px with labels "Add one adult"/"Remove one adult"; values tabular; a sr-only `role="status"` summary updates as counts change.

**Header mobile menu** — inline disclosure, not a dialog: `aria-expanded`, `aria-controls`, Escape closes and refocuses toggle, no focus trap (links are in normal document order; the panel is under the header, not an overlay). No `aria-modal` is claimed.

**Accordion** — `<h3><button aria-expanded aria-controls>` + `role="region" aria-labelledby` panel with `hidden` when closed. It does not implement roving arrow-key navigation between headers (buttons remain in normal tab order).

### 1.4 Forms, labels and error handling

- Every input has a `<label htmlFor>` or an explicit `aria-label`; `PasswordField` has an associated label at the form level plus a labelled eye toggle (`aria-pressed`, "Show password"/"Hide password").
- Required fields use `required` where appropriate; error state uses `aria-invalid` and `aria-describedby` pointing at field error/hint ids; hints and errors are separate ids.
- `autocomplete` is set on identity fields (`email`, `name`, `current-password`, `new-password`, `one-time-code` on first OTP digit, `given-name`/`family-name` on first traveller, `bday`, `tel-national` on contact).
- **`ErrorSummary`** (`components/auth/error-summary.tsx`): `role="alert"`, `aria-live="assertive"`, `aria-atomic="true"`, `tabIndex={-1}`, labelled by its title; on mount/`focusToken` change it focuses itself. Each link calls `focus()` on the referenced field id and `scrollIntoView({block:"center"})`; classes give a minimum 24 px target height and row spacing. Used in auth forms, account profile/travellers, booking travellers, and visa inquiry.
- **Inline error panels** use `role="alert"` and receive focus where the error is the primary outcome (`login-form`, `forgot-password`, `reset-password`, `signup-form`, booking steps, steps payment, visa inquiry, explorers, account error). Several also include a `tabIndex={-1}` alert container focused by effect.
- **Error text** always names the problem and, where useful, the fix ("Choose a departure airport.", "Each leg must depart on or after the previous leg.", "Pick a departure date from today onwards."). Inline errors are not colour-only.
- **Error summary link targets:** signup district/zone selects are `disabled` until their parent select is chosen, yet validation can produce errors for them; summary links cannot focus a disabled control (see §11).
- **Capability gating:** login/signup/forgot fetch `/api/meta`; when a capability is off, forms show an `AvailabilityNotice` (`role="note"`) and disable submit controls (and for login/forgot the whole form). Disabled controls leave the tab order; the notice remains readable.
- **Password checklist:** five rules each show text "Met"/"Not met" plus a graphick check; a polite status reports "N of 5 password rules met"; a generate-password button (signup/reset) announces its note via `role=status`.
- **OTP:** 4–6 digits, per-digit `aria-label="Digit N of M"`, `inputMode="numeric"`, first digit `autoComplete="one-time-code"`, arrow/backspace/paste handling; error is described by an id on the fieldset; focus returns to digit 1 after a wrong code; resend cooldown is announced.
- **Booking travellers:** per-passenger `<fieldset>` with visually hidden legend and visible h3, contact fieldset, error summary + alert; `aria-busy` on the form while submitting.
- **Disabled CTAs are explained** with `aria-describedby`: signup/reset/login buttons point at availability/cooldown ids; booking Pay button points at `payment-demo` and `payment-status`; tour enquiry button points at `tour-enquiry-note`; stay "request to book" has a notice; result "Continue" explains its disabled reason in a live region/sr-only text.

### 1.5 Live regions and status announcements

| Area | Mechanism |
|---|---|
| Results | Count line `role="status" aria-live="polite" aria-atomic="true"`; loading line same pattern; round-trip bottom bar is a polite status with outbound/return summary and sr-only "Continue is enabled/disabled" explanation; errors are `role="alert"`; filter drawer footer button shows count |
| Search widget | Combobox lookup status (`role="status"` sr-only: "N cities found", "No cities found"); travellers summary sr-only status; form-level error `role="alert"`; validation error is focused via `focusId` on submit |
| Offers | Board count `role="status" aria-live="polite"` ("Showing N sample offers…"/"Loading sample offers…"/"Offers unavailable"); skeleton block has sr-only status; error panel `role="alert"` and is focused on error; loading panel `aria-busy` |
| Stays / tours / visa explorers | Result count/status lines, loading blocks `role="status" aria-busy="true"`, error panels `role="alert"` focused on error |
| Booking | `BookingSkeleton` sr-only status; each step has an sr-only polite status for saving/submitting; payment has visible `#payment-status role="status"` plus sr-only polite status; fare-check state is visible text; `BookingSidebar` hold uses `role="timer"` with an `aria-label` spelling minutes/seconds (no `aria-live`, so no per-second chatter); `HoldExpiry` announces only when expired (`role="status"`) |
| Auth | Error summary assertive; form-level alerts; password checklist polite; cooldown messages polite (updates every second — see §11); OTP step statuses; availability notices are `role="note"` |
| Account | Loading `role="status" aria-live="polite" aria-busy="true"`; profile/traveller form messages use `role="status"` for success/info and `role="alert"` for errors; traveller list status/alert messages; expired-session notice `role="status"` |
| Visa inquiry | Receipt `role="status" aria-live="polite" aria-busy="true"`; form `aria-busy`; error alert; success receipt is a status panel |
| Global errors | `error.tsx` focuses h1 (no dedicated live region; full-page replacement); `global-error.tsx` same |

Potential chatter: password count status updates on every keystroke (useful but verbose); login/forgot/reset/signup cooldown text is in a polite live region and re-renders each second (recommended to announce only start and end).

### 1.6 Keyboard interactions map

| Widget | Keys used / expected |
|---|---|
| Site header mobile menu | Enter/Space opens; Escape closes and returns focus; Tab moves through links; no trap |
| Search widget | Tab through category links, Flights pressed tab, trip-type buttons (Space/Enter), fare-type select, airline select, From/To comboboxes, swap button (md+), dates, travellers trigger, search submit, quick-route buttons; Enter in a field submits the form |
| Airport combobox | Opens on focus/click/typing; ArrowDown/ArrowUp moves active option; Home/End jump; Enter commits active option or resolves a typed IATA code; Escape closes and restores previous selection where available; Tab blurs, attempts to resolve typed code/city; options are not in tab order (`tabIndex=-1`) and use `aria-activedescendant` |
| Travellers popover | Enter/Space opens; Tab to ± buttons/select/Done; Escape closes and restores trigger; mobile traps Tab; desktop can Tab out to page while panel remains open |
| Nearby fares | Disabled days are skipped; buttons are pressed-state toggle-like (select date, no unselect); focus ring visible |
| Results sort/filter | Sort buttons are pressed buttons in a group; filters open `SlipDrawer` (trap/Escape); filter inputs are native number/checkbox/select/range? (min/max number inputs, checkboxes, selects; range slider uses accent); airline chips are pressed buttons; "View fares"/"Flight details" open dialogs |
| Fare selector | Native radio group (`role=radiogroup` wrapper) so arrow keys move between families; "View rules" button toggles a disclosure (`aria-expanded`/`aria-controls`); Escape closes drawer; confirm button `aria-busy` while checking |
| Offers board | Real tablist: Tab enters selected tab, ArrowLeft/Right wraps, Home/End jump, Enter/Space selects; tabpanel labelled; filter change moves focus to error only on failure |
| Help centre | Search input, clear button (44 px, labelled), category pressed buttons, accordion buttons; results count via polite status |
| FAQ accordion | Enter/Space toggles; no arrow-key roving |
| Signup mode | Real tablist: ArrowLeft/Right switches agency/individual and focuses the newly selected tab; Tab moves into tabpanel |
| Booking steps | Native radio/checkbox cards (full-row labels), select fields, buttons; step changes focus heading; back buttons disabled while paying/saving where applicable |
| Account | Anchor nav jumps to sections; traveller delete uses a two-step inline group (focus moves? Confirmation buttons are in DOM; no modal); forms use native controls |
| Legal TOC | Anchor links on `lg+`; absent on mobile (no disclosure) |

### 1.7 Target sizes

- Primary/secondary buttons: `min-h-12` = 48 px tall; compact buttons `h-11` = 44 px; icon buttons `h-11 w-11` = 44 px; mobile menu 44 px; skip link 44 px min-height.
- Search/trip pills: `h-11` mobile (44 px), `md:h-9` (36 px) on desktop; sort pills `h-11`/`md:h-9`; airline chips `h-11`/`md:h-10`; close buttons 44 px on mobile, signup tabs `h-11`.
- OTP boxes: `h-14 w-10` (56×40 px mobile), larger at `sm`.
- Error summary links: `min-h-6` (24 px) with `space-y-0.5` — meets WCAG 2.2 2.5.8 minimum but is dense; not 44 px.
- Footer/legal/inline links are text links (inline exception); footer links rely on line-height/spacing, not 44 px rows.
- `disabled` states use opacity 40–60 % and `cursor-not-allowed`; disabled controls are still labelled and described.

### 1.8 Colour and non-text contrast (audit results)

Computed from token hex values (see `docs/design/DESIGN-SYSTEM.md` §2 for the full table):

**Passing pairs used for text**
`ink/paper` 14.80, `ink/paper-soft` 15.71, `ink-soft/paper` 7.01, `ink-soft/paper-soft` 7.44, `ink-mute/paper` 4.91, `ink-mute/paper-soft` 5.21, `clay/paper` 5.25, `clay/paper-soft` 5.58, `clay/paper-deep` 4.60, `marigold-deep/paper` 4.76, `marigold-deep/paper-soft` 5.06, `moss/paper` 6.98, `moss/moss-soft` 6.22, `paper/ink` 14.80, `marigold/ink` 6.86, `ink/marigold` 6.86, `ink/marigold-soft` 12.35, `ink/paper-deep` 12.96, `paper/70,/75,/80 on ink` 7.85/8.81/9.82.

**Rejected pairs in the current system**
`marigold` text on paper 2.16; `paper` on marigold 2.16; `marigold-deep` on ink 3.11; `paper/45` on ink 4.05; `ink/60` on paper 4.28; `ink/60` on paper-soft 4.36; `ink/60` on marigold 3.16; `ink/55` on paper 3.65; `ink-mute` on paper-deep 4.30. None of these appear as active text classes in current components except the airline-badge exception below.

**Non-text contrast**
- Focus ring: `marigold-deep` on paper 4.76 and on paper-soft 5.06 (≥3:1); on ink surfaces components use inline `focus-visible:outline-marigold` classes (6.86). A global `:focus-visible` rule is `outline: 2px solid var(--color-focus)` with 2 px offset. (`focusRingOnInkClass` exists in `ui/styles.ts` but is not imported anywhere.)
- Input/control borders use `line-strong` (`#8c7b65`) at 3.60 on paper / higher on paper-soft; decorative card borders use `line` at 1.56 (not a control boundary).
- `line-strong` used for text underlines is 3.60 — underline links also have text colour differences.

**Residual contrast issues found**
1. **Airline code badges** — dynamic `airlineBadgeColors` picks the better of ink/paper; `#0B7FAB` yields 4.23 and `#C2571A` yields 4.20 at 11 px bold, below 4.5:1. The fallback airline strip includes `#0B7FAB`. (WGAC 1.4.3)
2. Some 10–11 px micro-labels use `text-ink-mute` on `paper` (4.91) — passes, but is at the lower edge; verify at 200 % zoom and in screenshots.
3. `text-paper/50` is 4.65 and is only used as a floor, not for 11 px labels (audited usages use `paper/70`+).

The prior audit items that are now resolved in code: footer/auth/offers eyebrow colours were moved to `paper/70`/`marigold`/`ink`; the 404 ghost is a CSS background with `aria-hidden`; auth/404/error shells now have skip links and focusable main; mobile filters use `SlipDrawer`; the error-summary links have a 24 px min height; `global-error.tsx` now sets viewport metadata.

### 1.9 Motion and media

- `prefers-reduced-motion: reduce` disables `.rise`, `.drift`, `.animate-pulse`, `.skeleton` animations, removes the skeleton gradient, and sets `scroll-behavior: auto`.
- Account loading placeholders add `motion-reduce:animate-none`.
- No autoplaying video, audio, or animated imagery. The only continuous motion is the home airline marquee (`.drift`, 38 s linear infinite), which pauses off-screen via `IntersectionObserver`; reduced-motion stops it, but there is **no visible pause/stop control** (WCAG 2.2.2 gap).
- Drawers/overlays appear without an entrance animation. Hover transitions remain under reduced motion (short, non-continuous).
- All icons are inline SVG with `aria-hidden` default; decorative art is `aria-hidden`; no raster content images. The OG image has alt text in metadata.
- Bengali text uses `lang="bn"` where present (wordmark companion, auth aside, hero stamp); the root document is `lang="en"`.

### 1.10 Tables, lists and structured data

- Fare rules table has a `<thead>` with column headers and `<tbody>`; no `scope` attributes (header cells are `<th>` in the first row; `scope="col"` would be a small improvement).
- `dl` structures use direct `dt`/`dd` (or `dl > div > dt/dd`) except the nested total rows noted in §11.
- Itinerary segments use an ordered list with `aria-label="Segment timeline"`; day itinerary is an `<ol>`; inclusion/exclusion lists are `<ul role="list">` (explicit role preserves list semantics when list-style is removed by Tailwind).
- Breadcrumb JSON-LD is visual-crumb-free; pages use back links instead of visible breadcrumb trails.
- Form errors and counts are text, never colour or icon-only.

## 2. Automated coverage in the repo

`e2e/a11y-smoke.spec.ts` (Playwright, mock API):
- Skip link is first tab stop and moves to `#main` on `/flights`, `/stays`, `/auth/login`, `/auth/signup`, `/account`, and an unknown route.
- Airport combobox selects with ArrowDown + Enter and closes the listbox.
- Travellers dialog closes on Escape; mobile sheet closes on Escape.
- Mobile menu opens/closes with Escape and toggles `aria-expanded`.
- A route walk asserts one visible h1, one `main#main`, one banner, expected contentinfo, and no console/page errors per route.

Other e2e specs exercise keyboard-accessible flows (offers tabs, flight details Escape, fare selection, booking, account, verticals). There is no axe-core/pa11y or screen-reader automation configured.

## 3. Known limitations (current source)

Severity is an estimate for WCAG 2.2 AA; each item is a candidate fix, not a shipped defect tracker.

| # | Criterion | Severity | Where | Issue |
|---|---|---|---|---|
| 1 | 2.4.3 Focus Order | Medium | `flight-results.tsx` (`Edit search` button/editor) | Opening the inline editor inserts it above the results but leaves focus on the toggle; Tab proceeds to filters/sort instead of the new form. Focus the editor heading/first field on open. |
| 2 | 2.4.3 / 4.1.3 | Medium | `flight-results.tsx` error panel "Try again" | Retry replaces the error panel with a loading block; the focused button unmounts and focus falls to body. Move focus to the loading status or results heading. |
| 3 | 3.3.1 / 2.4.3 | Medium | `signup-form.tsx` district/zone validation + `ErrorSummary` | Empty-submit can flag District/Zone while those selects are `disabled` (no parent division/district). Summary links cannot focus disabled controls; either validate in cascade order or focus the enabling parent and explain. |
| 4 | 2.2.2 Pause, Stop, Hide (A) | Medium | `home/airline-strip.tsx`, `.drift` | Continuous marquee has no visible pause control; reduced-motion and off-screen pause exist, which is not a user-operated mechanism on the page. Add a pause toggle or stop continuous motion. |
| 5 | 1.4.4 Resize Text / 1.4.10 Reflow | Medium | `search-widget.tsx` date captions (`h-[18px] truncate`), fixed-height pills/buttons (`h-11`, `h-12`, `md:h-9`) | Fixed heights + truncation can clip at 200 % text size or narrow widths. Prefer `min-h-*`, allow wrapping, remove caption truncation; test 320 px and 200 %. |
| 6 | 1.4.3 Contrast | Medium | `flight-card.tsx` `airlineBadgeColors`, `home/airline-strip.tsx` `readableTextOn` | Some carrier colours (e.g. `#0B7FAB` 4.23, `#C2571A` 4.20) still fail 4.5:1 at 11 px. Darken/outline badge backgrounds or choose ink/paper with a guaranteed threshold. |
| 7 | 2.4.3 Focus Order | Medium | Global SPA navigation (`site-header.tsx`, Next route change) | No focus reset to the new page h1/main on client-side navigation; menu close on route change does not move focus. `document.title` updates but screen-reader focus stays on the old control/body. Add an announcer/route-focus effect. |
| 8 | 2.4.3 | Low/Medium | `travellers-popover.tsx` desktop outside click | Panel hides on `mousedown` outside without restoring focus to the trigger; Escape/Close/Done do. Close via `close()` or focus the trigger when the pointer-dismissed panel held focus. |
| 9 | 4.1.3 Status Messages | Low | Auth cooldown elements (`login-cooldown`, `forgot-cooldown`, `reset-cooldown`, signup resend) | A polite live region re-renders remaining seconds every second; screen readers may chatter. Announce "too many attempts" once and the retry time, then stay silent until done. Password-rule count also updates per keystroke. |
| 10 | 1.3.1 / 4.1.2 | Low | `site-header.tsx` "Flights" nav item | Visual active state on `/#search-ticket` has no `aria-current` (exact-page check excludes hash links). Add `aria-current="page"` when the home/search section is active. |
| 11 | 1.3.1 / 2.4.1 | Low | `legal-page.tsx` | TOC is `hidden lg:block`; on mobile there is no table-of-contents disclosure. Add a `<details>`/sheet TOC for long legal pages. |
| 12 | 1.3.1 / 4.1.2 | Low | `flight-card.tsx` | Result cards are `<article>` elements with no accessible name/heading; screen-reader landmark navigation sees unnamed articles. Add a visually hidden heading or `aria-labelledby` from route/flight label. |
| 13 | 1.3.1 Landmark labels | Low | `about/page.tsx` aside; `help/page.tsx` aside; `booking/booking-sidebar.tsx` aside; `booking/auth-gate.tsx` aside; `account-view.tsx` safety aside | `<aside>` landmarks lack accessible names (`aria-label`/`aria-labelledby`). Add labels or use `<div>` where the content is not complementary. |
| 14 | 1.3.1 / valid markup | Low | `booking/price-ledger.tsx`, `booking/step-add-ons.tsx` | `<dl>` total rows nest `<div><div><dt>/<dd>`, which is invalid content model for `dl`; flatten to direct `dt`/`dd` or a single wrapping `div` only. |
| 15 | 4.1.2 / 1.3.1 | Low | `flight-results.tsx` carrier strip wrapper | `<div aria-label="Airlines in these results">` has no role; labels on generic divs are not reliably exposed. Use a labelled `<section>`/`role="group"`. |
| 16 | 2.4.3 / 1.3.2 | Low | `SlipDrawer`, mobile travellers sheet | Tab is trapped and background scroll locked, but the rest of the page is not marked `inert`/`aria-hidden`; screen-reader virtual cursor can browse behind the modal. `aria-modal` covers many ATs; add `inert` for stronger containment. |
| 17 | 2.4.3 | Low | `search-widget.tsx` quick routes | Invalid date on a quick-route click sets error + `focusId` but never calls `focus()` (the normal submit path does). Focus the departure field or error summary. |
| 18 | 2.4.3 | Low | `airport-combobox.tsx` | Typing clears the parent value immediately (`onChange("")`); Escape restores the previous code, but an interrupted/debounced lookup or Tab before results leaves the field empty/cleared. Preserve the prior selection until a new one is committed. |
| 19 | 1.4.11 Non-text Contrast | Low | `auth/layout.tsx` and auth components (15 inline `outline-[var(--color-focus,var(--color-marigold))]` usages) | The fallback uses `marigold`, which is only 2.16:1 on paper if `--color-focus` were missing; the token is defined today so the rendered ring is `marigold-deep`, but the inconsistency makes future changes risky. Standardise on `outline-focus`. Also `line` borders (1.56) are used on some clickable chips/cards; ensure a text/label or stronger boundary identifies the control. |
| 20 | 1.3.1 / 2.4.6 | Low | `account-view.tsx` loading | No h1 during the initial account skeleton; `role=status` announces loading but heading navigation sees none until profile data resolves. Render the page h1 shell early. |
| 21 | 1.4.3 / 1.4.11 | Low | `auth/*` notices, footer, others | `AvailabilityNotice` uses `border-marigold/50` on `bg-marigold-soft/60`; text is ink/ink-soft so readable; boundary may be under 3:1. Decorative/notice boundaries are not the only cue. Verify if treated as a control. |
| 22 | 2.4.4 Link purpose | Low | Footer "Contact page", "Help centre"; multiple "Try again" | Link text is understandable in context, but repeated "Try again"/"Edit search" controls across a page rely on context; add visually hidden context where needed in future content. |
| 23 | 4.1.3 | Low | `SiteHeader` sign-out | Busy state changes button text and `aria-busy`, but there is no live announcement; after sign-out `router.push("/")` moves focus? focus stays on removed button → body. Covered partly by global route-focus gap (#7). |

Not limitations (deliberate choices): no dark theme; no photos; no modal auth wall (auth gate is an inline panel); disabled payment methods are demo-labelled; `aria-pressed` tabs for search categories are buttons/links rather than a tablist because switching categories navigates to different routes; accordion does not implement arrow-key roving (not required when controls are standard buttons).

## 4. Manual testing checklist

Run against a dev server (`make api-mock` + `make dev`) with a keyboard and at least one screen reader (NVDA + Firefox/Chrome, VoiceOver + Safari, or TalkBack). Repeat key flows at 320 px wide and 200 % browser zoom.

### Keyboard and focus
- [ ] Tab from page load: first stop is "Skip to main content" on `/`, `/flights`, `/stays`, `/holidays`, `/visa`, `/umrah`, `/offers`, `/help`, `/faq`, `/account`, `/auth/login`, `/auth/signup`, `/auth/forgot-password`, `/auth/reset-password`, a 404 URL and a forced error route; Enter moves focus into `main`.
- [ ] On every page, Tab reaches all interactive controls in visual/logical order; no keyboard trap except inside open dialogs (where Escape exits).
- [ ] Header: mobile menu opens with Enter/Space, Escape closes and focus returns to the toggle; route change closes it; "Flights" active state is understandable without colour.
- [ ] Search widget: combobox opens on focus, Arrow/Home/End/Enter select, Escape restores previous airport; trip-type buttons reflect pressed state; quick-route with cleared date reports error and moves focus; multi-city add/remove works; swap button announces purpose; Submit goes to results.
- [ ] Results: Edit search opens and focus reaches the editor; filters open as a dialog (focus trapped, Escape closes, focus returns to Filters); sort buttons expose pressed state; "View fares" and "Flight details" open dialogs, Escape closes, focus returns; "Try again" on an induced error leaves focus in a sensible place; no-results state exposes "Clear filters".
- [ ] Fare drawer: radio families move with arrows; "View rules" expands; rules table is readable; confirm busy state is announced; price-change alert is focused/announced.
- [ ] Booking: auth gate sign-in preserves selection; each step heading is focused on transition; payment method radios work; disabled Pay button explains why; hold timer is not announced every second; back/forward between steps keeps focus visible.
- [ ] Auth: empty submit focuses the error summary; each summary link focuses a field (note district/zone limitation); OTP digits support arrow/backspace/paste; wrong code returns focus to digit 1; password checklist states are readable; cooldown announcement is tested for chatter.
- [ ] Account: loading status announces; error retry focuses the status; profile/traveller error summaries focus; remove-traveller confirmation is operable and labelled; sign-out works by keyboard.
- [ ] Offers board: arrow keys move tabs; tabpanel changes; error state focuses alert; empty category reset works.
- [ ] Accordion/FAQ: Enter/Space toggles; `aria-expanded` changes; hidden panel is not reachable.
- [ ] 404/error/global error: skip link, h1 focus, "Try again" (reset) and links operable.

### Screen reader smoke
- [ ] Landmarks: one banner, one main, one contentinfo (except auth/error pages where contentinfo is absent), labelled Primary/Mobile navs, labelled footer columns, labelled asides where present.
- [ ] Heading outline is h1 → h2 → h3 without skips on home, results, booking, account, legal, offer/help detail and vertical detail pages.
- [ ] Live regions: results count/loading, offers count/loading, form errors, booking status, account status, visa receipt are announced once and not duplicated.
- [ ] Dialog announcements include role/name; background content is not browsable while a modal drawer is open (test `aria-modal` behaviour; note no `inert`).
- [ ] Stamps/labels ("Sample", "Not connected", "Demo") are read as text and accompanied by explanation.
- [ ] Bengali text is announced appropriately / marked `lang="bn"`.

### Zoom, reflow and content
- [ ] 320 px width: no horizontal page scroll on home, search, results, booking, auth, account, offers, verticals, legal, 404/error.
- [ ] 200 % zoom: search controls, dates, chips/tabs, error summary, footer columns, booking steps and drawers remain usable without clipping (watch date captions, `h-11` buttons, `truncate`).
- [ ] Text spacing override (WCAG 1.4.12): line-height 1.5, paragraph spacing 2×, letter spacing 0.12em, word spacing 0.16em on main content — nothing clips.
- [ ] Reduced motion: airline marquee stops, skeleton shimmer stops, smooth scroll off; no other continuous motion.
- [ ] No content is conveyed by colour only (errors, statuses, selected states, charts).

### Forms and states
- [ ] Every field has a visible label; required/optional is clear; errors are text and linked.
- [ ] Disabled CTAs have an adjacent/described reason and are skipped in tab order with an accessible explanation.
- [ ] Loading, empty (unfiltered), filtered-empty, error and success states each have visible text and appropriate role; error states provide a retry path.
- [ ] Timeouts/expired holds: expired message is announced and recovery path is clear; no timer runs when no server expiry exists.
- [ ] Capability-off states (`/api/meta` flags) show notices and disabled actions explain themselves; toggling differs only by capability, not by layout breakage.

### Contrast and targets
- [ ] Spot-check computed token pairs in rendered UI with a contrast tool (especially 11 px text, stamps, airline badges, disabled states, focus rings on paper/ink/paper-soft).
- [ ] Verify focus indicator is visible on every interactive element, including inside drawers and on dark bands.
- [ ] Target size: 44 px minimum for primary controls, 24 px minimum for dense links; check error summary, legal TOC, footer links and OTP boxes.

### Automation
- [ ] `npm run test:e2e -- e2e/a11y-smoke.spec.ts` passes with mock API and dev server.
- [ ] Add axe-core (`@axe-core/playwright`) to the smoke spec for automated landmark/contrast/ARIA checks when adding a test dependency; currently none is installed.

## 5. Files to revisit when changing accessibility behaviour

| Concern | Files |
|---|---|
| Landmarks/skip/focus shells | `src/app/layout.tsx`, `(site)/layout.tsx`, `auth/layout.tsx`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `(site)/not-found.tsx`, `components/site-header.tsx`, `site-footer.tsx`, `not-found-actions.tsx` |
| Shared primitives | `src/components/ui/styles.ts`, `src/app/globals.css` (focus, reduced motion, tokens) |
| Dialogs/focus traps | `src/components/flights/slip-drawer.tsx`, `src/components/search/travellers-popover.tsx`, `src/components/search/airport-combobox.tsx` |
| Forms/errors | `src/components/auth/{error-summary,password-field,otp-field,login-form,signup-form,forgot-password-form,reset-password-form,availability-notice}.tsx`, `src/components/booking/step-*.tsx`, `src/components/verticals/trips/visa-inquiry-form.tsx`, `src/components/account-view.tsx` |
| Live regions/loading | `src/components/flights/flight-results.tsx`, `src/components/flights/hold-expiry.tsx`, `src/components/booking/{booking-sidebar,hold-countdown,ui}.tsx`, `src/components/content/{offers-board,help-centre,accordion}.tsx`, `src/components/verticals/**`, `src/app/(site)/offers/loading.tsx` |
| Content/labels | `src/content/{site,home,pages,seo}.ts`, stamps in `src/components/content/honesty-stamp.tsx`, `src/components/booking/ui.tsx`, `src/components/verticals/{stays,trips}/stamps.tsx` |
| Tests | `e2e/a11y-smoke.spec.ts` and the flow specs listed in `docs/architecture/FRONTEND.md` §10 |
