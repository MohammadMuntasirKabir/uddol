# Wave 1 · 02 · UI/UX & visual design critique

**Lens:** senior UI/UX designer — hierarchy, typography, colour/contrast, spacing, alignment, component consistency, state design, motion, mobile ergonomics, distinctiveness vs the five references.
**Scope:** read-only review of the running site (Next dev on `http://localhost:3200`, API on `:8000`, live mode), 2026-12-29. 1440×900 and 390×844 (plus 375×667 and 360×640 for fold checks). Screenshots and probes: `docs/audit/scratch/02-uiux/`.
**Deliverables:** this report + `findings.json` (15 findings: 6 × P1, 9 × P2; no P0 in the UI domain).

## 0 Executive summary

The foundation has a genuinely ownable art direction — cream paper, ink line-work, Instrument Serif display, a ticket-folio search card, a 43/57 ink/paper auth split — and the core flows are structurally complete. It reads as a considered editorial travel product, not one of the five reference OTAs. The problems are concentrated in **state design and mobile finishing**, not in the concept.

Six P1 issues should be fixed in this pass:

1. **Honesty state gap:** `/auth/forgot-password` is fully enabled with no "not connected" notice (unlike login); live-mode users submit an email to hit a 501.
2. **Developer text in a customer error panel:** results network errors render "Could not reach the Uddol API. Is the FastAPI backend running on port 8000?".
3. **Broken mobile overlay:** the travellers popover opens at y=786 in an 844px viewport — only the Adults row is visible; Done/Children/Infants/Cabin are off-screen.
4. **Loading state fails its job:** skeleton blocks are 1.21:1 against the card, 5 skeletons are 122px tall while 10 loaded cards are 146px (desktop) / 255px (mobile).
5. **Ambiguous date field:** label reads "Departure · 12 Jan 2027" while the native input shows "01/12/2027"; for a DD/MM reader that is 1 December.
6. **Contrast system:** `ink-mute` (3.41–3.62:1), `/70` placeholders (2.32:1), alpha-white eyebrows/copyright (3.46–4.05:1) and white-on-gold carrier badges (2.95–3.25:1) fail AA at their used sizes.

The P2s are refinements: a mobile first fold that pushes the CTA below 667/640px screens, no real typographic scale (26 arbitrary px sizes, 12 clamp variants) with 92–105-character reading lines, a tall/mislabelled mobile filter accordion, 32–40px touch targets, selection and primary-action styles colliding in the same black fill, inconsistent preview disclosures, engineering jargon in customer copy, a stretched signup split panel, and under-wired form error states.

**Verdict:** strong identity, good bones, uneven last mile. Fix the six P1s and the mobile fold/filter/target cluster, then tokenise type and state colours; the product will read as finished rather than "beautiful prototype".

## 1 What already works (evidence)

- **Distinctive palette and type are real, not a skin.** `globals.css` defines paper `#f6f0e4`, ink `#142019`, marigold `#e8922e`, clay `#b04e2a`; home H1 measures 100.8px Instrument Serif with a clay italic second line (`home-d2.jpg`). None of the five references uses a serif display, cream canvas or 43/57 ink auth split (see `docs/research/SYNTHESIS.md` §1–2).
- **Ticket-folio search card** with 7px hard offset shadow, perforation-like tabs, stamp badge, popular-route chips and a labelled "Search flights" CTA — clear sign of a bespoke system (`src/components/search/search-widget.tsx:126`).
- **Search ergonomics:** labelled fields, accessible combobox (role/aria, city + airport + country rows, loading/empty/error copy), travellers stepper with age hints, inline validation alert, 4 vertical tabs (not a 12-tab row).
- **Results structure:** 10 cards with clear scan order (airline → times/duration/stops → baggage/refundable/seats → price/Select); sort tabs; filter rail with airline counts; working empty state ("No flights match these filters." + Reset, 151px); round-trip explicit Outbound/Returning sections with a sticky summary bar; URL-addressable query; no horizontal overflow at 390px on any sampled page (document scrollWidth 390).
- **Booking honesty:** prominent amber "Booking is not connected yet." notice, disabled "Continue to payment", "Sample fare … not charged" callout, sticky fare summary with hard shadow (`book-d.jpg`).
- **Auth craft:** numbered folio section headings (01/02/03), password rule checklist, auto-generate + reveal, OTP design, focus moves to the first invalid field, submit loading labels ("Creating your account…"), and an honest `Individual` tab with a well-designed "coming soon" panel.
- **Consistent page shell & long-form:** shared `PageHeader`, legal page TOC, FAQ accordion with `group-open` chevron, account signed-out state, warm 404 copy.
- **Tooling/verification:** fonts load (Instrument Serif/Manrope/Noto Sans Bengali); zero page errors in interactive runs; `results-ow-d2.jpg`, `results-rt-d.jpg`, `signup-errors-d.jpg`, `book-d.jpg` etc. captured.

### Distinctiveness vs GoZayaan / ShareTrip / Firsttrip / TakeoffBD / FlyGhuri

- **Ownable:** typography genre (serif display + humanist sans), surface (paper, ink outlines, hard offset shadows), motifs (ticket folio, numbered folios, Bengali stamp, dashed route lines), auth architecture (ink split panel vs their centred white card), and voice ("A little lift for every journey", "Open your Uddol desk"). Palette and type are different from all five reference palettes in the synthesis. No copied assets/copy/DTOs were observed.
- **Leakage:** on the results page the identity thins out into a generic two-column filter + rounded-card list with pill segmented controls; 52 `rounded-full` usages across 17 files make the UI feel more "modern SaaS" than editorial; the 404 is a generic ghost-"404" + gradient blob + two pills. Carry the ticket/perforation/folio language into FlightCard, results headers and 404 (see UI-09), and reduce pill reliance.
- **Bengali is decorative today:** "উড়াল" renders at 13px / `opacity-55` (3.65:1) next to the 30px Latin wordmark (`wordmark.tsx:19-24`). For a Bangladesh-first brand that reads as an ornament; give it a deliberate lockup (size, contrast, spacing) rather than a faint suffix.

## 2 Findings

Severity: P1 = major quality issue to fix this pass; P2 = valuable improvement. Full implementation detail is in `findings.json`.

| ID | Sev | Title | Evidence | Fix (short) | Effort |
|---|---|---|---|---|---|
| UI-01 | P1 | Forgot-password is enabled with no "not connected" notice | `forgot-password-form.tsx:45-81` no `/api/meta` check; backend `auth.py:72-77` returns 501; login has the notice (`login-form.tsx:84-90`) | Read `/api/meta`; show the login-style notice; disable submit + aria-describedby; skip POST; share a notice component | S |
| UI-02 | P1 | Results error state shows developer instructions | `api.ts:57-64` "Is the FastAPI backend running on port 8000?" rendered at `flight-results.tsx:309-333` (reproduced by aborting the request) | User-safe messages in `api.ts`; log technical detail; keep retry | S |
| UI-03 | P1 | Travellers popover opens off-screen on mobile | `travellers-popover.tsx:46,64-68` absolute top-full; measured {y:786,h:345} at 390×844; only Adults row visible (`popover-m.jpg`) | Portal + fixed bottom sheet <sm; flip/clamp ≥sm; scroll lock + focus management | M |
| UI-04 | P1 | Skeleton invisible and mismatched to loaded cards | `flight-card.tsx:134-151`: `#ECE1CC` on `#FBF7EE` = 1.21:1, container opacity pulse; 5×122px vs 10×146px (desktop) / 255px (mobile) | Match card anatomy/heights; visible skeleton token; shimmer inner blocks; 10 rows; visible status text | M |
| UI-05 | P1 | Date shown twice in conflicting formats | `search-widget.tsx:229-246` label "12 Jan 2027" vs input `01/12/2027` (`home-m2.jpg`); misread as 1 Dec in DD/MM | Single visible format ("Tue, 12 Jan 2027"); hide native mm/dd text via overlay/showPicker; no duplicate label date | M |
| UI-06 | P1 | Secondary/placeholder/alpha/badge text fails AA | Computed: ink-mute 3.41–3.62:1; `/70` placeholder 2.32:1; paper/45 4.05:1; paper/40 3.46:1; ink/60 on marigold 3.16:1; clay on clay/10 4.09–4.33:1; white on VQ/SQ/GF badges 2.95/3.25/3.14:1; marigold on paper 2.16:1 | Darken ink-mute to ~#5F6B63; no opacity for text; fix token/alpha usage; luminance-aware badge text; never marigold text on paper | M |
| UI-07 | P2 | Homepage CTA at/below the mobile fold | 390×844: CTA bottom 842 (2px margin); 375×667/360×640: bottom 842, below fold; `page.tsx:50-86` | Tighten hero/card at <md; 2-col Departure/Travellers ≥380px; target CTA bottom ≤780 at 390×844 | S |
| UI-08 | P2 | No type scale; prose lines 92–105 chars | 26 unique `text-[Npx]`, 12 unique clamps; measured about 92–95, terms 96–105, FAQ 97–104, book 100 chars/line at `max-w-2xl` | Type tokens (5 steps + 3 displays); prose `max-w-[65ch]`; 15.5–16px legal/FAQ | M |
| UI-09 | P2 | Active/primary states collide; radius/elevation drift; identity thins on results | Black fill for selected pills, sort, filters, quick routes, Select ×10, primary CTAs; 52 rounded-full vs 33 2xl + 28/22px one-offs; hard shadows vs soft blur popovers | Role tokens (primary/selected/hover); demote per-card Select; radius tokens; one elevation rule; extend ticket motif to cards/results | M |
| UI-10 | P2 | Mobile filter accordion mislabelled, 610px, no count/apply; sort scrolls away | `flight-results.tsx:265-291` summary "Filters & sorting" only filters; opened details h=610 bottom=918 in 844; page 4251px | Rename "Filters" + count badge; sticky sort/filter sub-header; in-panel count + sticky "Show N flights"/Reset; max-h + scroll; one FilterPanel instance | M |
| UI-11 | P2 | 32–40px touch targets with 4px gaps | Trip pills 32px (`search-widget.tsx:175`), sort/filter pills 32px (`flight-results.tsx:284`, `filter-panel.tsx:50`), steppers 32px, Select 40px, reveal 32px | h-11 at mobile, md:h-8/9; ≥8px gaps; verify ≥44×44 at 390px | S |
| UI-12 | P2 | Preview/unavailable actions look enabled; sample-fare label low-salience | Multi city selectable then errors (`search-widget.tsx:32-36,93`); offer "Use it" active (`page.tsx:193-198`); results label 12.5px beside count (`flight-results.tsx:292-298`); payment reason remote from disabled CTA (`booking-view.tsx:195-203`) | Disable Multi city/Sample-only offers; dedicated sample-fare chip/notice; reason under Continue button with aria-describedby | S |
| UI-13 | P2 | Engineering jargon in customer copy; booking H1 promises take-off | "provider's booking endpoints", "flybookingbd's … endpoints" (`booking-view.tsx:125-142`), login `84-90`, signup `504-509`, `auth/layout.tsx:8` | Rewrite in brand voice while staying explicit; move endpoint/API detail to docs; H1 "Review your trip." | S |
| UI-14 | P2 | Signup split panel stretched to 1534px with ~450px void | Aside height 1534, logo y=56, headline y=568, benefits y=1306 (`auth/layout.tsx:15,33-78`) | `lg:sticky lg:top-0 lg:h-screen` panel; keep content within 900px | S |
| UI-15 | P2 | Error states: generic summary, inconsistent aria wiring, weak alert contrast | 16 errors, 1 generic alert (`signup-form.tsx:221-231,522-530`); aria-invalid only 5 controls; login alert after Remember me (`login-form.tsx:139-146`) | Focusable error summary with field links; aria-invalid/describedby on every control; inline login errors; ≥4.5:1 banners | M |

## 3 Quick wins (small, beyond the 15 findings)

1. **404 polish** (`src/app/not-found.tsx:6-43`): add a minimal site footer/nav (or at least FAQ/Contact links); make "Search flights" the primary action and "Back to home" secondary; drop the right-arrow after "Back"; add route metadata (currently inherits the home `<title>`). Arrow/copy sizes are fine.
2. **Auto-generate overlaps the password text area:** `pr-[7.5rem]` = 120px but the 100px button + 32px reveal + gaps start 147px from the right edge (input ends x=1022, buttons start x=875; content safe edge x=902). Increase padding-right to ~140px or move "Generate" below the field (`password-field.tsx:45`, `signup-form.tsx:622-630`).
3. **Airline marquee has no pause:** `drift` runs 38s infinitely with 20 duplicated chips and no pause on hover/focus (`airline-strip.tsx:36-57`, `globals.css:101-116`). Add hover/focus pause + an explicit pause control, or switch mobile to a wrapped static grid; mark the duplicate set `aria-hidden`.
4. **Sort row sits above the "Departing flights" heading** (`flight-results.tsx:272-299` before `411-444`); move the sort/count row under the leg heading so the user reads the section title first.
5. **Signup password checklist grid is 3-left/2-right and default items use `ink-mute`** (`signup-form.tsx:652-671`); use one column or 5 even rows, and ink-soft for unmet rules.
6. **Login "Remember me" is noise while login is disconnected** (`login-form.tsx:129-137`); hide it behind the `loginAvailable` meta flag until sign-in actually works.
7. **Dual FilterPanel mounting:** desktop `<aside>` and mobile `<details>` both render FilterPanel in the DOM (`flight-results.tsx:260-270`); render one instance to avoid duplicate controls/scroll cost.
8. **Signup sentence references "the provider mails you"** (`signup-form.tsx:463-464`): say "we email your sign-in details" once the login endpoint exists; until then align with the honest state.

## 4 Verification steps for the fixes

- **UI-01:** in live mode open `/auth/forgot-password`; assert the notice text and a disabled submit with `aria-describedby`; assert no `POST /api/auth/forgot-password` fires on click; with a mock meta (`loginAvailable:true`) assert the form enables and validates.
- **UI-02:** Playwright route-abort `/api/flights/search*` → error panel must not contain "FastAPI", "8000", "API", "backend"; "Try again" retries and loads cards. grep `api.ts` and flight components for those tokens.
- **UI-03:** at 390×844 and 375×667 open the travellers trigger; assert the dialog bounding box is inside the viewport (or is a fixed bottom sheet with scrollable body and visible Done); Tab cycles inside; Escape restores focus to trigger. Screenshot `popover-m-fixed.jpg`.
- **UI-04:** delay `/api/flights/search*`; compare skeleton card height to loaded card height at 1440 (146px) and 390 (255px), count 10 vs 10; skeleton block contrast vs card ≥1.5:1 (or visible shimmer); assert an aria-live status string is present. Re-run at 320px for reflow.
- **UI-05:** at 390px assert label text has no date and the visible control reads "Tue, 12 Jan 2027"; no `/^\d{2}\/\d{2}\/\d{4}$/` visible in the date control; selecting a date updates both the visible label and state.
- **UI-06:** run a contrast assertion script over token pairs (ink-mute/paper, ink-mute/paper-soft, placeholder, paper/45, paper/40, ink/60 on marigold, clay on clay/10, white on each carrier colour) — all ≥4.5:1 for normal text or ≥3:1 for large; then axe-core color-contrast on `/`, `/flights/search`, `/flights/book`, `/auth/login`, `/auth/signup` = 0 violations.
- **UI-07:** script at 390×844, 375×667, 360×640 measures the Search flights button bottom; assert ≤780 at 390×844 and fully within viewport at 375×667 (and ideally 360×640); re-check no horizontal overflow.
- **UI-08:** grep asserts ≤8 distinct `text-[Npx]` values and ≤3 unique clamp declarations; measured chars/line on `/about`, `/terms`, `/faq` ≤75; visual check of heading hierarchy on home/auth/results.
- **UI-09:** review screenshot set for exactly one solid-ink primary per view; selected pills use paper+ink border+marigold mark; count `rounded-full` and confirm only chips/pills remain; popover/combobox shadows replaced by border + hard offset; results cards include a ticket motif without height regression.
- **UI-10:** at 390px the summary reads "Filters" with count; sort remains visible while scrolled 1500px (sticky); opening filters shows "N of M flights" and a visible "Show N flights" action; the panel closes and the list count matches; no duplicate `[role=group]` controls in DOM.
- **UI-11:** script lists all buttons/inputs on home search + results at 390px; each interactive target ≥44×44 (or documented inline exception) with ≥8px sibling gap.
- **UI-12:** assert Multi city is disabled with visible "Soon"; offer cards expose no active "Use it" link; results show a dedicated sample-fare chip in the summary card; book shows the reason beneath the disabled Continue button and it is reachable by keyboard (`aria-describedby`).
- **UI-13:** grep visible JSX strings for `endpoint|flybookingbd|FastAPI|provider`; review book/login/signup-individual copy; booking H1 no longer promises take-off; honesty statements remain (sample fare / not connected).
- **UI-14:** at 1440×900 compute aside child positions; all within 0–900px; scrolling the form keeps the panel with headline + points visible (`position:sticky`).
- **UI-15:** empty-submit signup → summary lists each invalid field as links; count matches visible errors; every invalid control has `aria-invalid="true"` and `aria-describedby`; focus lands on summary; login empty-submit shows field-level errors; axe on error states = 0 violations; alert contrast ≥4.5:1.
- **Regression sweep:** all sampled routes at 390/1440: `scrollWidth === clientWidth`, zero page errors; re-shoot `docs/audit/scratch/02-uiux/`.

## 5 Open questions / risks

- **Vision limits:** `vision_analyze` timed out repeatedly and hit 429 mid-session; screenshots are saved for human review, but visual judgments above are anchored in DOM/computed-style measurements (rects, font sizes, contrast math). Pixel-level polish (e.g. shadow glyph alignment, icon weight) should be re-checked visually by the implementer.
- **Dev-server hydration quirk:** at `http://127.0.0.1:3200` Chromium failed the `/_next/hmr` WebSocket (`ERR_INVALID_HTTP_RESPONSE`) and the App Router never hydrated (no React fiber, click handlers dead, results stuck on the skeleton). Everything worked at `http://localhost:3200`. All interactive testing used `localhost`. This is dev-only (likely `allowedDevOrigins`/host mismatch) but worth fixing or documenting — anyone using the brief's `127.0.0.1` URL will see a dead, non-hydrating UI.
- **Not reachable without real writes:** OTP step, success step, signed-in `/account`, and booking confirmation cannot be reached in live mode without submitting registration (forbidden) or login (501). Their UI is unreviewed; OTP markup was reviewed statically only (4 boxes, resend/change-email links).
- **Content placeholder:** `Sample copy …` strings and "provider" naming are intentional placeholders per the brief; UI-13 is about tone where the honesty message is user-facing, not about the placeholder policy. Final copy should retain the honest states.
- **Product decisions hidden in quick wins:** whether offers should be removed vs disabled, whether Multi-city should be hidden vs disabled, and how to re-express "sample fare" prominence are product choices; the recommendations follow the project's honesty rule (disable with reason).
- **Airline badge colours** come from catalog/sample data (`GET /api/catalog/airlines`); final carrier brand colours may change the badge-contrast fix; the luminance-aware approach handles either.
- **Auth aside sticky** changes the scroll experience on signup; verify no double scrollbar / clipped panel at 1024×768 and with keyboard zoom (200%).
- **Type consolidation** touches most components; schedule it as a single owner pass and re-screenshot all routes to avoid regressions.
- **Reference evidence:** distinctiveness judgments rely on `docs/research/SYNTHESIS.md` and the wave-0 reports rather than re-visiting the five live reference sites in this pass.
