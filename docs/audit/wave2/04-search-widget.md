# WS4 — `search-widget` (search-widget.tsx, airport-combobox.tsx, travellers-popover.tsx)

Owner: WS4. Files changed (3): `src/components/search/search-widget.tsx`,
`src/components/search/airport-combobox.tsx`, `src/components/search/travellers-popover.tsx`.
No lib/home/results files touched; only existing lib exports (`isStrictIsoDate`, `formatDateWithWeekday`,
`formatDateShort`, `addDays`, `pluralize`, `CABIN_OPTIONS`, `buildSearchParams`, `useToday`) are consumed.

## Findings addressed

- **UI-03** — travellers popover no longer opens off-screen: fixed bottom sheet with backdrop < 640 px,
  anchored popover ≥ 640 px that flips above the trigger when space below is short, capped to available
  height and clamped to the viewport width.
- **UI-05** — labels stay "Departure" / "Return" (no inline date); a caption below each field shows
  `formatDateWithWeekday(...)` (e.g. "Tue, 12 Jan 2027") in `text-ink-mute`.
- **UI-07 (widget)** — `Departure` and `Travellers` sit side by side from 380 px (per the finding's own
  fix); at 390×844 the Search CTA bottom moved from 937 px to 840 px (visible in the first viewport).
- **UI-11** — ≥44 px targets: tabs 44, trip pills 44 (md 36), quick routes 44 (md 36), travellers
  steppers/close 44×44 (sm 36 for close), Done 44, swap 44, inputs h-12 (48).
- **UI-12 (widget)** — Multi city carries a visible "Soon" tag, an inline note when selected, and keeps
  its validation message (not disabled, per the WS4 instruction).
- **A11Y-01 (search)** — validation errors are one `role="alert"` element (`id`), bound to the offending
  field via `aria-invalid` + `aria-describedby` (comboboxes, dates, trip button); focus moves to the
  first invalid control (from/to/depart/return/multi-city).
- **A11Y-08** — travellers trigger: accessible name includes "Travellers and cabin class: N traveller(s),
  cabin"; `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls` only while open; dialog has
  `aria-labelledby`; focus moves into the panel and returns to the trigger on Escape / close / Done /
  backdrop; Tab trap-lite on the mobile sheet; outside click + Escape close; scroll lock while sheet
  open; `role="status"` live summary of counts; `role="group"` per traveller row.
- **A11Y-09 (search)** — `role="tablist"`/`role="tab"` removed (0 in DOM). Booking verticals are buttons
  with `aria-pressed` in a labelled `role="group"`, each `aria-controls` the always-present
  `role="region"` panel labelled by the active button.
- **A11Y-11** — combobox: `aria-haspopup="listbox"`; `aria-controls` set only while open (listbox is
  mounted only while open); `aria-activedescendant` cleared on close/commit and only points at a real
  option; `role="status"` announces "N airports found." / "Searching airports." / failures; non-option
  rows are `role="presentation"`; ArrowUp from none selects last; Home/End supported.
- **FE-04** — an exact 3-letter code typed then blurred (or Entered) is resolved asynchronously via the
  airport endpoint/cache and committed (verified: "BKK" + Tab → "Bangkok (BKK)"); request ids ignore
  stale/out-of-order responses and a cancelled search no longer leaves the spinner stuck.
- **FE-05 (widget)** — strict date validation (`isStrictIsoDate`) on change and submit.
- **QA-05** — past departures / >330-day dates / return-before-depart are rejected in the widget (also
  from quick-route clicks); no navigation happens.
- **PROD-05 (widget) / PROD-13 (widget)** — helper line reads "Sample inventory — taxes and fees
  included."; "Is the API running?" developer copy replaced with user-safe "Could not load airports.
  Check your connection and try again."; unverifiable "Popular right now" renamed "Quick routes".

## What changed

- `search-widget.tsx`: `role=tab` → `aria-pressed` group + labelled region; trip pills get `aria-pressed`,
  44 px mobile heights, "Soon" badge on Multi city + note; date labels/captions split, `min`/`max`
  (today .. today+330) attributes, `aria-invalid`/`aria-describedby`, per-field validation with focus
  to the invalid field, single `role="alert"`; `FormError` carries `field`/`focusId`; quick routes
  validate the date; helper line; `FOCUS_RING` uses `outline-focus`; accent eyebrow `text-marigold-deep`;
  desktop row alignment via `lg:pb-6` spacers so inputs/CTA share the 737–785 px baseline while the
  caption hangs below dates; 2-col Departure/Travellers grid at `min-[380px]`; tighter mobile gaps.
- `airport-combobox.tsx`: `lookupAirport` cache helper (+ `resolveTypedCode`), `blurRef` token, request
  id guard, `aria-controls` only when open, `aria-haspopup`, `aria-activedescendant` only when an option
  is active, `role="status"` count, presentation status rows, `describedBy` prop, keyboard model
  (ArrowDown/Up, Home, End, Enter commit/resolve, Escape resets), 44 px option rows, user-safe failure
  copy, listbox capped at `min(18rem,55vh)`.
- `travellers-popover.tsx`: rewritten as responsive dialog — mobile bottom sheet (fixed, backdrop,
  scroll lock, `aria-modal`, Tab cycle) and desktop anchored popover (position measured on open/resize,
  flips above when short, `maxHeight` capped to available space); focus into panel on open and back to
  trigger on close paths; Escape/outside/backdrop/Done/close; singular aria-labels ("Add one adult");
  44 px steppers, 44 px Done, 44/36 px close; visible summary hides cabin below `sm` (kept in accessible
  name) so the 2-col mobile trigger reads "1 traveller" without mid-word truncation; wrapper width now
  owned by the parent in `search-widget.tsx`.

## Files changed

- `src/components/search/search-widget.tsx`
- `src/components/search/airport-combobox.tsx`
- `src/components/search/travellers-popover.tsx`

## Checks run + exact results

- `npx eslint src/components/search` → exit 0, no output (clean).
- `npx tsc --noEmit` → **17 errors, all in `docs/audit/scratch/qa/app-copy/**`** (another agent's scratch
  copy of the app: 6 in `src/app`, 9 in `login-form.tsx`, 1 each in `booking-view.tsx`/`flight-card.tsx`).
  **0 errors in `src/components/search`**; `src/` is otherwise clean at the time of writing.
- Playwright (headless `/usr/sbin/chromium`, scratch scripts in `docs/audit/scratch/04-search-widget/`):
  - **1440×900** (`probe-desktop.js` → `desktop-result.json`): `role=tab` count 0, `role=tablist` count 0;
    vertical buttons all `aria-pressed` with `aria-controls` = panel id; captions `["Tue, 12 Jan 2027"]`;
    date `min=2026-12-29`, `max=2027-11-24` (today+330); past date → alert "Pick a departure date from
    today onwards." with `aria-invalid=true`, `aria-describedby` = caption + error id; today+400 → "We
    can search up to 330 days ahead — choose a departure date on or before 24 Nov 2027."; return 3 days
    after depart → "The return date must be on or after departure." + `aria-describedby`; Multi city
    submit → alert, URL unchanged, focus on `…-trip-multi_city`; travellers dialog `aria-labelledby`
    "Travellers", `aria-controls` set while open / null after Escape, 6 steppers 44×44, dialog in
    viewport, focus inside, Escape → focus back on trigger; outside click closes; with trigger at the
    bottom of the viewport the panel flips above (`flippedAbove: true`, `inViewport: true`); combobox:
    listbox exists + `aria-controls` set while open, status "1 airport found.", ArrowDown →
    `aria-activedescendant=…-opt-0`, option `aria-selected=true`, Enter → value "Cox's Bazar (CXB)",
    `aria-expanded=false`, `aria-controls=null`, `aria-activedescendant=null`, listbox gone; fast blur
    "BKK" + Tab → "Bangkok (BKK)"; 0 console/page errors.
  - **390×844** (`probe-mobile.js` → `mobile-result.json`): `scrollWidth == clientWidth == 390`; caption
    displayed, 18 px high, colour `rgb(95, 107, 99)`; labels only `["Departure"]` (no inline date);
    targets: trip pills 79/91/135×44, tabs 44 high, quick routes ×44, trigger 316×48, submit 316×48,
    steppers 44×44, Done 44; sheet box `{top:413,bottom:844,left:0,right:390}`, `position: fixed`,
    `aria-modal="true"`, backdrop visible, `body overflow: hidden`, focus inside; 14 Tabs all stayed
    inside the dialog; Escape → dialog gone, focus on trigger, overflow restored, backdrop gone;
    backdrop click closes; Done closes + focus on trigger; combobox status "1 airport found.", list
    in viewport; 0 console/page errors.
  - **Final probe** (`probe-final.js` → `final-result.json`): keyboard focus outline = `rgb(156, 90, 18)`
    (`--color-focus` = marigold-deep), 2 px solid, offset 2 px; at 1440×1300 the popover renders below
    the trigger (793–1209 vs trigger 737–785, in viewport); Return `min` equals Departure value;
    320×640 reflow `scrollWidth == clientWidth == 320`, sheet spans 0–320.
  - **Row alignment** (`probe-align.js`): at 1440×900 From/To/Departure/Travellers/Submit all 737–785,
    caption 791–809.
  - Screenshots reviewed with vision: `widget-390.png` (clean 2-col, "1 traveller" untruncated, caption
    intact, SOON badge) and `sheet-390.jpg` (bottom sheet pinned, backdrop, all rows + Done visible).
- HTTP: `GET /` → 200, `GET /flights/search?...` → 200 on :3200 after the changes.

## Deviations / left for superbrain

- **UI-07 target not fully met**: CTA bottom at 390×844 is 840 px (was 937 px); the ≤780 px target
  needs the home hero/card tightened (WS3) — the widget card starts at y = 378 px on the current home.
- Multi city is **not disabled** (WS4 instruction says tag + keep message) — this differs from UI-12's
  "disable" wording; selecting it shows the inline note and submitting shows the alert.
- "Popular right now" was renamed "Quick routes" (no demand data backs "popular").
- Travellers trigger hides "· Economy" visually below 640 px (still in the accessible name) to avoid
  truncation in the 2-col mobile row.
- `isStrictIsoDate` landed from WS2 while this workstream was running; the widget imports it from
  `@/lib/format` (compiles clean now).
- No axe run from WS4 (not in its toolset); ARIA verified by DOM/keyboard probes and computed styles.
- No automated spec added here — WS9's `home-search.spec.ts` / `a11y-smoke.spec.ts` cover these flows.

## Risks

- Desktop popover position is measured on open and window resize only; scrolling the page while the
  popover is open moves it with the trigger (absolutely positioned) without re-flipping.
- The 380 px 2-col breakpoint wasn't probed exactly (tested 320, 390); at ~380 px the date input is
  ~148 px wide and relies on the native date text fitting after the 40 px icon inset.
- Popover/dialog behaviour depends on `matchMedia` (sheet < 640 px); viewport resize while open only
  re-runs placement, not the sheet/trap switch until the media-query listener fires (it does fire on
  resize).
- Other workstreams' concurrent edits can change the home hero height and therefore the CTA fold
  numbers measured above.
