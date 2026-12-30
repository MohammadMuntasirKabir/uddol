# 19 — Design adaptation guide: reference capabilities in Uddol's own hand

Read-only synthesis, 2026-12-30. Scope: the capabilities the five references have and Uddol lacks (per `10-parity-baseline.md`), re-expressed as Uddol screens. The rule is capability parity, not visual parity: every pattern below is re-authored in the paper & ink system — warm paper, ink rules, dashed tear lines, serif display, one marigold action per view — with Uddol's own nouns (ticket, slip, ledger, almanac, folio). Reference labels ("Select Your Fare", "Explore Fares", "Best Deal", deal ribbons, yellow circles) are not reused, nor are their layouts, iconography or copy.

## Principles & non-negotiables

- **Capability yes, costume no.** A missing feature arrives with Uddol structure, density, typography and voice; only the underlying function (choosing a fare family, reading rules, picking a date by price) is shared.
- **Paper, not dashboard.** Results and booking read as printed matter: `bg-paper`, `border-line` rules, `dashed-rule` tear lines, `font-display` headings, Manrope for data. One ink primary action per view; marigold is a marker, hover fill and selection underline; clay is for cost/policy emphasis; moss for verified/refundable.
- **Tokens only.** Use the 16 `@theme` colours and the primitives in `src/components/ui/styles.ts`. Never put `marigold-deep` text on ink (3.1:1) or `paper/45` small text (4.04:1); clay on paper (5.25:1), ink-soft (6.95:1) and moss pairs are the safe text choices.
- **Honesty is a design element, not a footnote.** Anything not live carries a stamp and a sentence. A timer, a price, a "from" figure or a support channel that is not real is a design defect.
- **No false urgency, no dark patterns.** No "hurry" copy, no fabricated seats-left, no forced modal that traps Escape on auth, no fake scarcity in deal cards.
- **Mobile is the same page.** Not a reduced one: controls stay ≥44 px, sheets gain dialog semantics, the document order remains the reading order.
- **Rebuild the interaction contract while rebuilding the look.** Reference behaviour that would reproduce known Uddol bugs (blank filter-empty state, un-closable panels, focus dropped to body, re-fetch on every filter click) is explicitly not copied.

## Screen-by-screen adaptation plan (home/search/results/fare/booking/auth/verticals/account/content)

### Home (`/`)

Keep the hero ticket widget, three-point trust strip, destination cards, offers band on `bg-ink`, carrier strip and closing CTA. Additions: a **Fare type** select beside cabin (Regular / Student / Senior / Umrah, each with a plain-language Uddol hint line, never reference tooltips); an optional **Airline** preference field in the widget or travellers sheet; feed destination cards a `depart` date so they stop dead-ending (PH-02); give the carrier marquee a visible pause (a11y A12). Convert the three static offers into a filtered notice board only when offer data exists; until then the existing "Sample" stamp stands.

### Search widget (`/` and the `/flights/search` editor)

- **Date almanac** replaces the bare `type=date` (UIX-01) with a two-month paper calendar: weekday caps in `eyebrow`, each enabled day a button showing the day number over an indicative lowest fare in tabular Manrope, selected day as an ink block with paper text, round-trip range in `marigold-soft`, legend "Indicative lowest fare · sample" where data is sample. The field keeps a typed fallback and a formatted visible value (no raw `mm/dd/yyyy`). Build as a keyboard grid with arrows, Home/End, Escape returning focus.
- **Airport picker**: group the listbox by city — a non-selectable city header plus "All airports in {city}", with nested airport options (`role=group`, labelled). Keep the existing combobox ARIA, fix Escape draft loss (A10) and, on lookup failure, show "Couldn't load airports — Retry" instead of silently clearing.
- **Multi-city**: leg slips. Each leg is a bordered slip with From / To / Depart and a Remove control on legs two onward; "Add another flight" to a cap of four; one shared travellers control; per-leg error summary and focus to first invalid leg. Enable only once the backend accepts `multi_city` (currently 422); the "Soon" explanation stays meanwhile.
- **Preferred airline and fare type** become optional URL parameters (`airline`, `fareType`), written last in the existing serializer, never defaults.

### Results (`/flights/search`)

Keep the summary ticket header, 270 px rail, sticky sort pill group, card column, round-trip bar and mobile filter sheet. Changes:

- **Layout contract**: Edit search closes on submit and after navigation (UIX-02); filter/sort changes must not trigger a fresh SSR search (CR-02/03 — write the URL without re-running the server fetch).
- **Sorts**: keep Cheapest / Fastest / Best value; add Earliest only when departure time is present. Pills stay `rounded-full`, pressed via `aria-pressed`.
- **Airline strip**: a row of stamp-like chips (carrier code + "from BDT …") under the summary that toggle the airline filter, replacing the reference's logo strip.
- **Nearby dates roll**: seven date stubs above the list (date + lowest fare, current day underlined in marigold, "See all dates" opens the almanac in a sheet). Every figure labelled indicative.
- **Filters**: same rail, new groups in `fieldset`/`legend` (eyebrow): price band (min/max numeric inputs, optional `accent-marigold-deep` slider), layover buckets (0–5h, 5–10h, 10h+), arrival windows, 2+ stops, baggage minimum, aircraft only when data exists. Filtered-empty must render an EmptyState with "Clear filters", never a blank column.
- **Card**: keeps airline badge, dotted route line, times, stops, overnight chip, price and one Select. Add a **View fares** disclosure (`aria-expanded`) that opens the FareTierLedger inline, and a **Details** link that opens SlipDrawer with the segment timeline.

### Fare selection, rules and breakdown

- **FareTierLedger** replaces "one card, one hidden fare". Four families (Saver / Smart / Flex / Premium Flex) sit in a comparison ledger on paper: rows are Baggage, Changes, Refunds, Seat, Meals; columns on ≥md, stacked radio cards on mobile. The chosen column gets an ink header bar and marigold underline. Facts only — weights, BDT amounts, "not permitted" — not adjectives. Choose is one radio group, not four buttons.
- **Fare rules slip** (SlipDrawer): Baggage (per segment, per passenger type) → Rules (cancel/change tables with "Before departure / No-show" rows) → Breakdown (Base + Tax + Fees = total per adult/child/infant). Dashed rules between sections, a "Keep this slip" print action, and the standing line "Fares can change until the ticket is issued." No data → "The carrier hasn't published rules for this fare" with a link to ask support, not an empty drawer.
- **Flight details** shares SlipDrawer: vertical segment timeline joining the existing dashed route motif, terminals, aircraft, layover chips, operating carrier.

### Booking (`/flights/book`)

- **Auth gate as a document panel.** Signed out: an inline "Sign in to continue" panel (email, password, forgot link, sign up) above the review, not a blocking modal; selection stays in `uddol.selection.v2`. Signed in, the panel collapses to "Booking as {name}".
- **StepFolio** replaces any chevron strip: `01 Review · 02 Travellers · 03 Extras · 04 Pay` as an `<ol>` with `aria-current="step"`; mobile shows "1 of 4".
- **Review**: itinerary ticket plus a fare-summary ledger (base, tax, fees, per-pax subtotals, total). **Travellers**: one `fieldset` per traveller with legend, "same as contact" checkbox, saved-traveller choice; passport/document fields wait for real storage and a published privacy notice (PH-01). **Extras**: a step of optional line items only for what the backend can price — baggage, seat, insurance — each a toggle with price and an explicit "Not included"; omit the step otherwise. **Pay**: method rows (cards, bKash, Nagad, bank transfer) marked "available soon" until a PSP exists; the current disabled CTA copy stays until then. A hold countdown appears only when the server issues a real hold; otherwise no timer.

### Auth (`/auth/signup`, `/auth/login`, `/auth/forgot-password`, new `/auth/reset-password`, `/auth/verify`)

- **Signup**: keep the agency/individual switch, but make the individual tab a real six-field form (first, last, email, phone, password, confirm) built from the existing field primitives; the agency path stays one numbered application, adding a review step only when uploads are real. Use `role=tablist`, and keep a draft when switching (the reference discards it).
- **OTP**: extract one OTPField used at the server's code length (4–6), same auto-advance, paste and arrow behaviour as today; resend countdown in tabular numerals; announce "code sent", not every tick (A18).
- **Login**: add a "Verify with a code" step for 2FA, "use a different account", a proper labelled Remember me, and social buttons only when configured. **Forgot**: when the flag turns on, success reads "If an account exists for {email}, a reset link is on its way." **Reset**: `?token=` page with new/confirm password and the existing checklist; invalid or missing token shows a static message with the form disabled. Auth shell gains the skip link it lacks.

### Verticals (`/stays`, `/holidays`, `/visa`, new `/umrah`)

Until an inventory source exists, `VerticalPlaceholder` stays. When one opens, the page keeps its PageHeader but replaces the three notes with a small vertical search form (same tokens), a list of editorial VerticalCards (text-first listing, price band, terms, no stock-photo grid) and a detail page with an enquiry or booking path only if real. Order of opening: stays, holidays, umrah (also available as a flight fare type), visa — the last as a guided "visa file" checklist plus enquiry, never instant booking. "Register interest" is acceptable only with a staffed inbox and promise-free copy.

### Account (`/account`, later `/account/bookings`, `/account/travellers`, `/account/support`)

The account becomes a ledger: one `h1`, a text tab bar (Overview · Bookings · Travellers · Support) with an ink underline, and honest empty states that say what will appear and what to do now. Bookings rows carry PNR, route, date and a status stamp (moss Confirmed, marigold-soft Pending, clay Cancelled), expanding to a timeline and e-ticket. Travellers reuse the booking fieldset. Support lists requests and a "New request" form only once a backend exists; until then `/contact` keeps its not-staffed wording (PH-03) and no new channel is advertised.

### Content and route pages (`/offers`, new `/flights/[route]`, `/airlines/[code]`)

Offers become a gazette notice board: filter chips, and each entry with code, expiry date, eligibility and terms link, "Sample" stamped until live; detail at `/offers/[slug]`. Route pages are an editorial "route atlas" — a short essay, indicative fare almanac, FAQ and a search link that prefills `depart`; no "from" price that the generator cannot produce (PH-05). Airline pages wait for the catalog to be authoritative. Neither page type is indexed while its data is sample.

## New component patterns needed (with existing design tokens)

- **SlipDrawer** — one dialog primitive for fare rules, flight details, mobile filters and the almanac. Desktop right-side paper slip (`bg-paper`, `border-line`, `ticket-edge` shadow), mobile bottom sheet (`rounded-t-2xl`, ink/45 backdrop as already used by the filter sheet). Must add what the current mobile filter sheet lacks (A6): `role=dialog`, `aria-modal`, labelled title, focus trap/inert, Escape, focus return. Replaces ad-hoc overlays.
- **FareTierLedger** — `cardClass` surface, `dashed-rule` row separators, `bg-ink text-paper` selected header, marigold tick; `role=radiogroup` with arrow keys; stacks on mobile.
- **FareAlmanac** — day buttons ≥44 px, `rounded-lg`, `bg-paper-soft`, selected `bg-ink text-paper`, range `bg-marigold-soft`, fare caption `text-[11px] text-ink-soft`; keyboard grid; legend in `eyebrow`.
- **HonestyStamp** — variants Sample / Preview / Demo / Not connected: `rounded-full border px-2 text-[11px] font-bold`; sample `border-ink/30 text-ink-soft`, preview `border-marigold-deep text-marigold-deep` (paper only), not-connected `border-clay/40 bg-clay/5 text-clay`. Text always present, never colour-only.
- **StepFolio** — `<ol>` with `font-display` numerals and a `dashed-rule` connector.
- **OTPField** — N inputs from `inputClass`, `inputMode=numeric`, paste spreads; extracted from `signup-form.tsx`.
- **ChoiceGroup** — the existing pressed pill formalised (`role=group`, `aria-pressed`, ≥44 px mobile) with a radio variant for single-select.
- **FareCountdown** — tabular numerals, `role=timer`, no `aria-live`, static under reduced motion; only with a real hold.
- **PriceRange** — min/max numeric `inputClass` fields plus optional slider, `aria-valuetext` in BDT.
- **SegmentedTabs** — `role=tablist` ink-underline switcher for account, offers and auth mode; replaces ad-hoc pressed buttons.
- **EmptyState / NoticeInline / RetryBlock** — serif heading + one primary and one text link; `role=status` or `alert` as appropriate; retry returns focus to the loading status (A8).

## States, honesty labels & a11y contracts

**State set** for every new surface: loading (skeleton + `role=status` + `aria-busy`), empty, filtered-empty (always with a reset), error with retry and focus management, partial/sample, success. Async submits expose `aria-busy` and a live status (A17); cooldowns announce once, not per tick (A18).

**Honesty**: sample fares, indicative calendar prices, preview bookings and "not connected" payments each carry a stamp plus a sentence; the hold timer appears only with a server-issued expiry and says what happens at zero; "preferred airline" is described as a preference, not a guarantee of results; rules and baggage shown only when returned by data; payment methods are labelled planned until a PSP is live; no "from" price that is not generated; missing rules and zero-result fare types say so plainly.

**A11y contracts**: all overlays are dialogs with trap, Escape and focus return; tabs are real tablists; fare and filter choices are radio groups or pressed buttons with visible state; the almanac is a keyboard grid; counts are polite live regions, errors assertive; focus never falls to body on submit, retry or route change; targets ≥44 px on mobile and never below 24 px; error summaries link to focusable fields — do not point at disabled ones (A5); every disabled CTA is explained via `aria-describedby`; text uses only approved contrast pairs; skip links on auth, 404 and error pages; continuous motion has a pause and respects reduced motion (A12); the form footer's legal copy links only to published documents (PH-01). Preview sessions stay labelled "not server-verified", and a 401 during booking re-authenticates inline without dropping the selection.

## Prioritized build order

0. **Repair before adding**: PH-01 gate/notice, PH-02, UIX-01/02/03, A11Y-01, A6, A8, A9; fix filter URL re-search; extract HonestyStamp, EmptyState, SlipDrawer, SegmentedTabs, StepFolio.
1. **Fare parity on existing sample data**: FareTierLedger, rules/breakdown slip, airline strip, expanded filters and Earliest sort. Needs backend fare-family, segment and rule fields first.
2. **Booking funnel**: auth gate, steps, traveller fieldsets, fare ledger, add-ons shell (hidden until priceable), payment placeholder; hold timer only with a hold API.
3. **Auth variants**: OTP length from server, 2FA step, forgot/reset, individual signup, session verification — each behind `meta` flags.
4. **Search inputs**: almanac, city-grouped picker, fare type, preferred airline; multi-city last, once the backend accepts it.
5. **Verticals**: stays → holidays → umrah → visa, each only when an inventory source exists; account bookings and support after booking exists.
6. **Growth/content**: offers gazette, route atlas, airline pages, loyalty.

## Sources

`docs/reverse-engineering/01-gozayaan-home-search.md`, `02-gozayaan-results-booking.md`, `03-sharetrip-home-search.md`, `04-sharetrip-results-booking-auth.md`, `05-firsttrip-full.md`, `06-takeoffbd-full.md`, `07-flyghuri-site-search.md`, `08-flyghuri-auth-deep.md`, `10-parity-baseline.md`; `docs/understanding/00-MASTER-GUIDE.md`, `03-home-search.md`, `04-results-booking.md`, `05-auth-frontend.md`, `09-audit-state.md`, `15-a11y-lens.md`, `10-routes-content-matrix.md`; `src/components/ui/styles.ts`, `src/app/globals.css`, `src/components/flights/*`, `src/components/search/*`, `src/components/vertical-placeholder.tsx`, `src/components/account-view.tsx`.
