# Home page and flight search widget

## Purpose

`/` is Uddol's acquisition surface and default entry into `/flights/search`. It merges agency positioning, sample-data honesty, and a search ticket. That ticket is the shared `SearchWidget`, reused by `/flights/search` for empty, invalid, and "Edit search" states (`src/components/flights/flight-results.tsx:462,499,549`). Scope: composition, widget state, validation, URL serialization, time/hydration, accessibility, divergences. `selection.ts` and `bd-geo.ts` were inspected but not imported here: the former is the results→booking `sessionStorage` hand-off (`selection.ts:11,159-190`), the latter static signup geography (`bd-geo.ts:5-74`).

## How it works (with evidence)

### Home composition

`src/app/(site)/page.tsx` (metadata line 12) renders six main blocks:

1. **Hero + ticket** (`24-107`): decorative SVG paths (`25-52`), hero copy from `home.ts:3-15`, sample chip/note (`84-95`), `<SearchWidget />` (`94`), signup link (`97-105`).
2. **Trust** (`109-137`): three `trustPoints` cards (`home.ts:17-33`); `proofs` render only if non-empty (`124-135`), and `content/site.ts:32` exports `[]`, so nothing shows.
3. **Destinations** (`139-189`): four cards from `destinations` (`home.ts:35-48`), each href `/flights/search?from=DAC&to=${code}&tripType=one_way&adults=1` (`158`), "sample from" price via `formatBDT` (`177-179`). "Search all routes" is only `/#search-ticket` (`148`).
4. **Offers** (`191-235`): three static "Sample — not redeemable" cards (`home.ts:50-69`), link to `/offers`.
5. **Airlines** (`237-254`): "Sample carrier list" and `<AirlineStrip />`.
6. **CTA** (`256-281`): Find a flight → `/#search-ticket`; Agency sign-up → `/auth/signup`.

`AirlineStrip` starts with 10 hardcoded carriers, replaced only on a successful non-empty `/api/catalog/airlines` response (`airline-strip.tsx:8-36`); it duplicates the row `aria-hidden` (`61-80`), pauses offscreen via `IntersectionObserver` (`38-50`), and honours reduced motion (`globals.css:148-154`). It is the only page-level fetch; the widget separately queries the airport catalog.

### Widget state, trips, tabs

`SearchWidget` state: `tab`, `tripType`, `from`, `to`, `depart|null`, `returnDate|null`, `pax`, `error` (`search-widget.tsx:85-103`). Defaults: flight, `one_way`, `DAC`→`CXB`, 1 adult, economy (`86-101`). Props: `initial` (read once by `useState`) and `showPopular` (`76-82`). Derived: `effectiveDepart = depart ?? today+14`; `effectiveReturn = returnDate ?? (round_trip ? effectiveDepart+5 : "")`; `maxDate = today+330` (`114-117`). Dates are not state until edited, so defaults track `today`/`depart`; an explicit return earlier than a new departure is cleared (`133-138`).

Trip-type buttons form a labelled `role="group"` with `aria-pressed`: One way, Round trip, Multi city ("Soon") (`34-38,243-275`). Multi-city stays selectable; there is no leg editor—just one from/to/date set—and it shows an inline note (`277-281`) before failing at submit. Tabs (`204-231`) clear errors; non-flight tabs render `VerticalPanel` "Coming soon" from `verticals` (`pages.ts:100-116`) with links to `/stays`, `/holidays`, `/visa` (`463-479`). The widget exposes cabin only; there is no fare-type selector.

### Airport combobox

`AirportCombobox` is a code-value/draft-text combobox (`search-widget.tsx:285-308`; `airport-combobox.tsx`). Parent value is an IATA code; input text is `draft ?? label ?? raw code` (`63-65`), label `"City (CODE)"` (`14-16`). A value not in the module-level forever-cache (`10`) is resolved on mount via `/api/catalog/airports?q=CODE` (`18-29,81-91`), so default DAC/CXB show bare codes until two calls resolve.

Focus/click opens; a 160 ms debounce queries `/api/catalog/airports?q=<trimmed draft>`, with an empty draft listing everything (`93-113`). A request counter drops stale replies; the cache persists forever (`101,126-128`). Loading, failure, zero-result, and count text appear visibly and in `sr-only role="status"` (`66-79,256-313`). The input follows the combobox/listbox ARIA pattern (`223-251`). Keyboard (`172-214`): Up/Down open or move (Down clamps, Up wraps), Home/End jump, Enter commits the active option or resolves an exact 3-letter code or closes, Escape reverts/closes. Blur (`145-170`) commits a loaded code/label/city match, resolves a lone 3-letter token, clears empty input, or discards other text. Typing clears the parent value immediately (`243-249`).

### Dates, travellers, validation

Date inputs (`333-390`): labelled native `type="date"`, `min=today` (return: departure), `max=maxDate`, weekday caption, `aria-invalid`/`aria-describedby`. `departIssue`/`returnIssue` (`49-74`) require strict ISO (`format.ts:24-33`), reject before today/beyond 330 days, and reject return before departure. Error copy covers each case, including the 330-day limit with a formatted last date. Change handlers validate immediately; submit sets the first error and focuses `focusId` (`128-144,189-199`). `validate()` (`146-174`) checks airport code shape, `from ≠ to`, blocks `multi_city`, departure, and return-required/after-departure—nothing about travellers.

`TravellersPopover` (`travellers-popover.tsx`): adults 12+ (1–9), children 2–11 (0–8), infants <2 (0–4), per-row only (`13-24`). The trigger summarizes count+cabin with sr-only context (`49-55,151-173`). Panel is `role="dialog"` labelled "Travellers" (`182-190`). Under 640 px it is a bottom sheet with backdrop, `aria-modal`, body scroll lock, focus-in, trap, and Escape (`63-143`); on desktop it is a non-modal absolute popover that flips by measured space and takes focus on open (`117-134`). Cabin is a select over `CABIN_OPTIONS` (`search-query.ts:6-11`). Done/X/Escape restore focus.

### Submission and URL contract

`submit` validates then `go()` (`189-199`); `go(override)` builds `{tripType, from, to, depart: effectiveDepart, returnDate: round_trip ? effectiveReturn : "", ...pax, ...override}` and pushes `/flights/search?${buildSearchParams(q)}` (`176-187`). `buildSearchParams` (`search-query.ts:16-28`) writes exactly, in order: `from`, `to` (uppercased), `depart`, `tripType`, `return` (round trip only, when present), `adults`, `children`, `infants`, `cabin`—always including defaults. `router.push` adds history. Quick routes (`419-452`) check only the departure date, force one-way, then call `go`.

The search page parses the same params via `parseSearchQuery` (`search-query.ts:44-60`: uppercase 3-letter codes or empty, strict dates or empty, raw casts for enum/counts) and validates with `validateSearchQuery` (`62-120`) using Asia/Dhaka today (`flights/search/page.tsx:36-46,172-174`). That validator adds cabin membership, pax ranges, `infants ≤ adults`, and total ≤ 9, but does not cap return at 330 days. Failure renders "Let's fix that search." with a prefilled widget (`flight-results.tsx:468-507`).

### Time, hydration, accessibility

`useToday` returns `todayISO()` via `useSyncExternalStore` with a no-op subscription and `""` server snapshot (`use-today.ts:7-12`). `todayISO`/`isoDate` use browser-local date parts (`format.ts:131-149`). SSR/first render therefore has blank dates, "Choose a date" captions, no min/max; after hydration they jump to today+14/+5. The store never updates, so midnight and the 330-day ceiling go stale in an open tab.

Accessibility: labelled fields/groups, `aria-pressed`, focus-visible rings, `role="alert"` error, `aria-invalid` + `aria-describedby`, focus moved to the invalid field, `noValidate` (`search-widget.tsx:189-199,223-275,409-417`). Combobox follows the listbox pattern with status announcements; popover handles focus/Escape, mobile traps focus but desktop does not. Controls use 44 px targets; reduced-motion disables airline drift and skeleton shimmer (`globals.css:148-154`).

## Key facts / invariants

- Home is static apart from client catalog calls (airlines, airport labels); all prices/offers are hardcoded sample content labelled sample (`home.ts`, `page.tsx`).
- Defaults: one-way DAC→CXB, 1 adult, economy, depart today+14, round-trip return depart+5; horizon 330 days (`search-widget.tsx:46,86-100,114-117`).
- URL param set/order is fixed by `buildSearchParams`; server parsing tolerates missing params/order but requires code shape and depart (`search-query.ts:16-60`).
- Server validation is authoritative and stricter on pax/cabin; widget adds a return-horizon rule the server lacks (`search-query.ts:62-120` vs `search-widget.tsx:61-74`).
- `multi_city` never produces results (blocked only at submit); non-flight tabs are coming-soon panels.
- Airport codes are canonical; labels come from the catalog API.
- Client "today" is browser-local and frozen; server "today" is Asia/Dhaka.

## Gaps, risks, inconsistencies

- **Destination cards dead-end**: hrefs omit `depart` (`page.tsx:158`), so every card lands on the validation error "Pick a departure date." (`search-query.ts:79-83`; `flights/search/page.tsx:172-191`) instead of fares (prior PH-02).
- **Widget accepts pax the server rejects**: row caps permit 21 travellers and infants > adults (`travellers-popover.tsx:13-24`); `validate()` ignores pax (`search-widget.tsx:146-174`); `validateSearchQuery` rejects (`search-query.ts:104-117`). Quick routes bypass `validate()` entirely (`429-440`). Invalid queries round-trip through the error page and can be resubmitted unchanged.
- **Timezone/hydration drift**: local `todayISO` (`format.ts:147-149`) vs Dhaka server (`flights/search/page.tsx:36-46`); around midnight the widget can offer a date the server calls past (or exclude one it allows). SSR dates are blank and jump after hydration; an immediate pre-hydration submit reports a missing departure instead of using +14. No midnight refresh (`use-today.ts:7-12`). Prior CR-05.
- **Stale `initial`**: state initializes once (`search-widget.tsx:86-101`); reused editors after Back/URL changes can show and resubmit previous values. Prior CR-04.
- **Return-horizon asymmetry/trap**: widget blocks returns >330 days, server does not (`search-query.ts:92-100`); the default return `depart+5` can exceed `maxDate` near the ceiling, violating the input's own `max` and failing only on submit.
- **Multi-city inconsistency**: three wordings for one condition ("isn't connected yet" `277-281`, "coming soon" `160-166`, server "not connected yet" `search-query.ts:75-77`); enabled despite "Soon".
- **Quick routes and error UX**: handlers store `focusId` but only `submit` calls `.focus()` (`430-433` vs `194`) and silently discard round-trip state; only the first error surfaces and edits replace it (`133-144,146-174`); client/server horizon copy differs.
- **Combobox flash and races**: initial empty `optionState`/`query` makes `pending=false`, so the list momentarily shows "No airports match “<selected label>”" before the 160 ms timer sets loading (`66-79,93-113,277-281`). Blur matches against `options`, empty while pending, so fast Tab after typing a city name drops selection; non-code drafts are discarded, and failed async code lookup silently clears the field (`145-170`). Active options never scroll into view.
- **Popover**: no combined cap or infant/adult check; desktop dialog is non-modal with no focus trap while mobile traps (`71-115`); placement is measured only on open/resize (`117-134`); outside-click close doesn't restore focus on desktop (`77-80`).
- **Navigation/SEO**: "Search all routes" and "Find a flight" only scroll to the same-page ticket (`page.tsx:148,269`); nav/footer Flights also target the fragment (`site.ts:22,48`); no indexable flights hub.
- **Server parse laxness**: `tripType`/`cabin` are cast without membership checks (`search-query.ts:50,58`); validation catches them later.

## Open questions

1. Should missing `depart` be defaulted/redirected server-side (also fixing shared links), or should cards compute a client date?
2. Should the widget use a shared Asia/Dhaka "today" and refresh at midnight, closing the CR-05 class of bugs?
3. Is the traveller policy "9 total, with per-row maxima"? Should the popover disable add at the combined cap and block infants > adults inline?
4. Should multi-city be disabled with rationale, and which copy is canonical?
5. Is the 330-day limit intended for returns too? How should the default `depart+5` behave at the ceiling?
6. Should quick routes preserve trip type/pax and run full validation with focus move?
7. Should a failed combobox blur restore the prior airport or clear deliberately, and surface lookup failures inline?

## Files read

- `src/app/(site)/page.tsx`; `src/app/(site)/flights/search/page.tsx`
- `src/components/search/{search-widget,airport-combobox,travellers-popover}.tsx`
- `src/components/home/airline-strip.tsx` (only file in `components/home/`)
- `src/components/flights/flight-results.tsx` (partial: 1-120, 180-269, 430-569)
- `src/content/{home,site,pages}.ts`
- `src/lib/{search-query,selection,bd-geo,format,use-today,types,api}.ts`
- `src/components/ui/styles.ts`; `src/app/globals.css` (partial: 100-161)
- `e2e/{home-search,results-states,a11y-smoke}.spec.ts` (last partial: 55-93)
- `docs/audit/wave3/08-code-review/report.md` (partial: 70-124); `docs/audit/wave3/06-product-content/report.md` (search hits)
