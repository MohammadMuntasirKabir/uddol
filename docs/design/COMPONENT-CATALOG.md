# Component catalog

Source-verified 2026-12-31 from imports and exports under `src/components/**` and `src/app/**`. "Used by" is derived from actual imports (aliases and relative imports resolved). Components are grouped by directory; route files and pure logic modules are listed where they are imported as components.

Legend: **C** = `"use client"` module; **S** = server-compatible module (no directive, no client hooks); **L** = logic/data module (no JSX).

## 1. Directory map

| Directory | Files | Purpose |
|---|---|---|
| `src/components/` | 9 | Account view, icons, JSON-LD, legal page, page header, site footer/header, vertical placeholder, wordmark |
| `src/components/auth/` | 13 | Login/signup/forgot/reset forms, password/OTP fields, error summary, capability meta, cooldown, redirect helpers |
| `src/components/booking/` | 15 | Booking steps, sidebar, price ledger, hold countdown, draft storage, API failure mapping, field notices |
| `src/components/content/` | 5 | Accordion, help centre, offers board, offer normalisation, honesty stamp |
| `src/components/flights/` | 8 | Results orchestrator, flight card, filter panel, fare selector, details drawer, slip drawer, hold expiry, booking view |
| `src/components/home/` | 1 | Airline marquee strip |
| `src/components/search/` | 5 | Search widget, airport combobox, travellers popover, airline preference, nearby fares |
| `src/components/ui/` | 1 | Shared class strings |
| `src/components/verticals/stays/` | 6 | Stay explorer, detail view, server loader, query parsing, types, stamps |
| `src/components/verticals/trips/` | 6 | Tour/Umrah explorer, visa explorer, visa inquiry form, trip tabs, types, stamps |

## 2. Shell and chrome

| Component | Type | Purpose | Key props | Used by |
|---|---|---|---|---|
| `SiteHeader` | C | Sticky 70 px header: wordmark, primary nav (lg+), account/actions, mobile disclosure menu, sign-out | none; reads `usePathname`, `useRouter`, `useSession`, `useMeta` | `(site)/layout.tsx` |
| `SiteFooter` | S | Ink footer: statement, three link columns, placeholder contact block, payment-methods note | none; reads `content/site.ts` | `(site)/layout.tsx` |
| `Wordmark` | S | `uddol.` text logo with optional Bengali companion; links home | `tone?: "ink" \| "paper"` (default `ink`), `compact?: boolean` | `SiteHeader`, `SiteFooter`, `auth/layout.tsx`, `error.tsx`, `not-found.tsx` |
| `PageHeader` | S | Standard page header band: eyebrow, h1 (`ReactNode`), optional lead | `eyebrow`, `title`, `lead?` | `/about`, `/contact`, `/faq`, `/flights`, `/help`, `/holidays`, `/offers`, `/stays`, `/umrah`, `/visa`; `LegalPage`; `VerticalPlaceholder` |
| `LegalPage` | S | Legal document layout: draft notice, desktop TOC, sections with optional bullets, related links | `eyebrow`, `title`, `updated`, `sections[]` (`id`, `heading`, `body`, `points?`), `related?` | `/terms`, `/privacy`, `/policies/cancellation` |
| `VerticalPlaceholder` | S | Legacy preview placeholder (header + three notes + flight CTA) | `info: { title, kicker, body }` | **Unused** (no imports) |
| `Icon` set (`icons.tsx`) | S | 24 px stroke icons, `aria-hidden` default; 30 named exports incl. Plane, Arrow*, Swap, Calendar, Users, Search, Check, Chevron*, Filter, Close, Eye/EyeOff, Lock, Shield, Spark, Luggage, Mail, Phone, MapPin, Clock, Building, Info, Alert, Menu, X | `IconProps` = SVG props; named icon component | Nearly every component/page; full list available from exports |
| `JsonLd` + builders | S | Renders escaped `application/ld+json`; `faqPageJsonLd(items)`, `breadcrumbJsonLd(items)` | `data: Record<string, unknown>`; FAQ `{q,a}[]`; breadcrumb `{name,path}[]` | `app/layout.tsx`, `/faq`, `/help`, `/stays/[id]`, `/holidays/[id]`, `/visa/[id]` |
| `ui/styles.ts` | L | Shared Tailwind class strings and approved text-pair aliases | `inputClass`, `selectClass`, `labelClass`, `errorTextClass`, `primaryButtonClass`, `secondaryButtonClass`, `textLinkClass`, `cardClass`, `focusRingClass`, `focusRingOnInkClass`, `skipLinkClass`, plus text-pair constants | 30+ components/pages |
| `app/not-found-actions.tsx` | S | Shared 404/error action buttons and 3-card helpful-links nav | none | `not-found.tsx`, `(site)/not-found.tsx`, `error.tsx` |

## 3. Search

| Component | Type | Purpose | Key props | Used by |
|---|---|---|---|---|
| `SearchWidget` | C | Flight search ticket: Flights tab + links to stays/holidays/visa, trip type (one-way/round-trip/multi-city), fare type select + hint, preferred airline, From/To comboboxes, swap button, dates with formatted caption, multi-city leg fieldsets (2–3 legs, add/remove), travellers popover, search submit, nearby fares strip, quick routes; client validation and `router.push` to `/flights/search?...` | `initial?: Partial<SearchQuery>`, `showPopular?: boolean` (default true) | `/` (home), `/flights`, `FlightResults` (empty, invalid, and "Edit search" states) |
| `AirportCombobox` | C | ARIA combobox for city/airport lookup; grouped listbox by city with "All {city} airports" entries, keyboard navigation, debounced `GET /api/catalog/cities?q=`, retry on failure, module label cache, focus/blur/draft handling | `id`, `label`, `value`, `onChange(code, airport?)`, `placeholder?`, `invalid?`, `describedBy?` | `SearchWidget` |
| `TravellersPopover` | C | Travellers/cabin dialog: adults 1–9, children 0–8, infants 0–4 (infants ≤ adults, total ≤ 9), cabin select; inline popover ≥640 px, bottom-sheet dialog <640 px; Escape/focus return, mobile scroll lock + Tab trap | `value: { adults, children, infants, cabin }`, `onChange(patch)`, `triggerId?` | `SearchWidget` |
| `AirlinePreference` | C | Optional preferred-airline select populated from `GET /api/catalog/airlines`; keeps an unknown current code as an option | `id`, `value`, `onChange(code)`, `invalid?`, `describedBy?` | `SearchWidget` |
| `NearbyFares` | C | Seven-day indicative fare strip from `GET /api/flights/calendar`; selected day button, disabled days when no sample fare; caption "not a quote" | `from`, `to`, `depart`, `tripType`, `returnDate`, `adults`, `childCount`, `infants`, `cabin`, `fareType`, `today`, `onSelectDate(date)` | `SearchWidget` |

## 4. Flights and results

| Component | Type | Purpose | Key props | Used by |
|---|---|---|---|---|
| `FlightResults` | C | Results orchestrator: parses URL, validates, uses SSR snapshot, client refetch on query change, filters/sort, airline chips, leg sections, round-trip selection, empty/error/loading states, filter drawer, fare/details drawers, continue bar, booking selection save | `initialQuery`, `initialData`, `initialError`, `initialToday`, `searchId?`, `expiresAt?`, `facets?`, `fareType?`, `legs?` | `/flights/search` page |
| `ResultsLoading` | C | Full results-page skeleton with status text and `aria-busy` (Suspense fallback) | none | `/flights/search` page (`Suspense fallback`) |
| `FlightCard` | C | Flight result card: airline badge, times/airports, dashed route with plane, duration/stops, baggage/refundable/selected chips, price, "View fares"/"Change fare" and "Flight details" buttons | `itinerary`, `selected?`, `onViewFares(itinerary)`, `onViewDetails(itinerary)`, `ctaLabel?`, `paxNote`, `sample?` | `FlightResults` |
| `FlightCardSkeleton` | C | `aria-hidden` skeleton card | none | `FlightResults` loading |
| `airlineBadgeColors` | L | Chooses ink/paper text for a `#rrggbb` carrier colour by luminance; fallback ink | `rawColor: string` | `FlightCard`, `ItineraryCard`, `FareSelectorDrawer`, `FlightDetailsDrawer` |
| `FilterPanel` | C | Filter form (desktop rail / mobile drawer content): price min/max, stops, departure/arrival windows, airlines, refundable, checked baggage, layover, aircraft; `fieldset`/`legend` groups; reset | `filters`, `onChange(next)`, `facets`, `isActive`, `onReset`, `showHeader?` | `FlightResults` (sidebar and `SlipDrawer` mobile sheet) |
| Filter helpers (`filter-panel.tsx`) | L | `DEFAULT_FILTERS`, `parseFilters`, `writeFiltersToParams`, `activeFilterCount`, `layoverKeyOf`, `layoverMinutesOf`, `timeWindowOf`, `normalizeFacets`, types (`Filters`, `ResultsFacets`, `StopFilter`, `WindowFilter`, …) | — | `FlightResults` |
| `FareSelectorDrawer` | C | Fare-family chooser in `SlipDrawer`: radio group of families, per-family total, "View rules" disclosure loading `/api/flights/search/sessions/:id/fares/:fareId/rules` (baggage, penalties table, breakdown), confirm revalidates via `.../revalidate`, shows price-change alert before allowing confirm; fallback family when no families returned | `open`, `itinerary`, `searchId`, `paxNote`, `legLabel?`, `sample?`, `note?`, `onClose`, `onConfirm(itinerary, fare, {searchId, expiresAt})` | `FlightResults` |
| `FlightDetailsDrawer` | C | Segment timeline in `SlipDrawer`: carrier badge, per-segment times/airports/aircraft/operating carrier, layover chips, "segment detail isn't available" fallback | `open`, `itinerary`, `legLabel?`, `sample?`, `onClose` | `FlightResults` |
| `SlipDrawer` | C | Shared dialog primitive: mobile bottom sheet / desktop right slip; `role=dialog`, `aria-modal`, labelled title, focus trap, Escape, body scroll lock, focus return, optional footer | `open`, `onClose`, `eyebrow?`, `title`, `children`, `footer?` | `FlightResults` (filters), `FareSelectorDrawer`, `FlightDetailsDrawer` |
| `HoldExpiry` | C | Shows server-issued quote expiry: static Dhaka time until client timer starts, then countdown; expired status message. Renders nothing without a valid `expiresAt` | `expiresAt: string \| null \| undefined`, `className?` | `FlightResults` header |

## 5. Booking

| Component | Type | Purpose | Key props | Used by |
|---|---|---|---|---|
| `BookingView` | C | Booking orchestrator: session gate, selection read, draft resume/create via `/api/bookings` with idempotency key, 4-step flow, recovery/expired/invalid/error screens, step focus management, hold expiry handling, sign-out/auth-required handling | none | `/flights/book` page |
| `StepFolio` | C | Booking step indicator (`aria-current="step"`): mobile "Step n of 4", desktop numbered `<ol>` with done checks and dashed connectors | `current: 1 \| 2 \| 3 \| 4` | `BookingView` |
| `StepTravellers` | C | Step 1: per-passenger fieldsets (type, gender, names, DOB, nationality, passport fields; autocomplete for first adult), contact email/mobile, error summary, saves passengers then contact; validates ages/passport rules | `booking`, `session`, `counts`, `onContinue`, `onExpired`, `onAuthRequired` | `BookingView` |
| `StepAddOns` | C | Step 2: loads `/api/bookings/:id/add-ons`, checkbox line items, running total, save via PUT; "no extras" fallback; back/continue | `booking`, `onContinue`, `onBack`, `onExpired`, `onAuthRequired` | `BookingView` |
| `StepPayment` | C | Step 3: fare revalidation on mount, payment method radios (card, bKash, Nagad, Rocket, bank, EMI), demo notice, total, "Pay & confirm" POST `/payment`, error/conflict/expired handling, back | `booking`, `resultsHref`, `fareId?`, `onBack`, `onConfirmed`, `onExpired`, `onAuthRequired` | `BookingView` |
| `StepConfirmation` | C | Step 4: fetches `/confirmation` if not supplied; renders confirmed/demo-booking stamps, PNR, invoice number/status/total/issued/payment/fare grid, sample-booking note, travellers & ticket numbers, itinerary cards, "Go to your account"/"Search another flight" links | `booking`, `confirmation`, `returning?`, `onAuthRequired` | `BookingView` |
| `BookingSidebar` | C | Sticky right rail: itinerary card(s), round-trip fare lines, `PriceLedger`, fare-hold card with `role=timer`, sample/live stamp, calls `onHoldExpired` once | `outbound`, `returning?`, `booking`, `paxNote`, `confirmed`, `showItinerary?`, `onHoldExpired` | `BookingView` |
| `AuthGate` | C | Signed-out booking panel: explanation, sign-in (with `next=/flights/book`), create account, selected itinerary aside; keeps selection in storage | `selection: Selection \| null` | `BookingView` |
| `ItineraryCard` | C | Compact itinerary summary card (label, date, carrier, times, duration/stops, baggage/refundability, price) | `label`, `itinerary`, `compact?` | `AuthGate`, `BookingSidebar`, `StepConfirmation` |
| `PriceLedger` | S | `section aria-labelledby="fare-ledger-title"` price ledger: total, optional subtitle, base/tax/extras/fees/discount rows, total payable, extras list, paid stamp | `price: BookingPrice`, `addOns?`, `subtitle?`, `paid?` | `BookingSidebar` |
| `HonestyStamp` (booking) | C | Booking-scoped stamp: `sample`, `demo`, `confirmed`, `neutral` | `tone?`, `children` | `BookingSidebar`, `PriceLedger`, `StepAddOns`, `StepPayment`, `StepConfirmation` |
| `Notice` | C | Inline notice box with tones `info`, `demo`, `danger`, `success` | `id?`, `title?`, `tone?`, `className?`, `children` | `StepAddOns`, `StepPayment` |
| `FieldShell` | C | Label + control + hint/error wrapper for booking fields | `id`, `label`, `error?`, `hint?`, `className?` | `StepTravellers` |
| `BookingSkeleton` | C | `aria-busy` booking shell skeleton with sr-only status | none | `BookingView` |
| `useHoldCountdown` + helpers | C | Countdown from expiry; `remainingMs`, `expired`, `label`, spoken `ariaLabel`; `parseExpiryMillis`, `formatHoldTime` | `expiresAt?` | `BookingSidebar`, `BookingView` |
| `draft-storage.ts` | L | `BOOKING_DRAFT_KEY = "uddol.booking.draft"`; `readBookingDraft`, `writeBookingDraft`, `clearBookingDraft`; validates required ids and step 1–4 | — | `BookingView` |
| `api-failure.ts` | L | Maps `ApiResult` to `BookingFailure { kind: "auth" \| "expired" \| "not_found" \| "conflict" \| "other", message }` using status/code/messages | `failureOf(res)` | `BookingView`, `StepTravellers`, `StepAddOns`, `StepPayment`, `StepConfirmation` |
| `payment-methods.ts` | L | `PAYMENT_METHODS` (card, bkash, nagad, rocket, bank, emi) labels/hints; `paymentMethodLabel` | — | `StepPayment`, `StepConfirmation` |
| `dhaka-date.ts` | L | Dhaka date formatting helpers `dhakaIsoDate`, `formatDhakaDateWithWeekday` | — | `StepConfirmation` |

## 6. Auth

| Component | Type | Purpose | Key props | Used by |
|---|---|---|---|---|
| `LoginForm` | C | Sign-in form with email/password, remember-me, forgot link, Google demo button, `/api/meta` capability gating, optional OTP challenge step (`/api/auth/login/verify-otp`), cooldown, error summary, availability notice | `next?`, `initialEmail?` | `/auth/login` |
| `SignupForm` | C | Agency/individual registration: mode switch with preserved draft, agency licence fields + Bangladesh division/district/zone selects, individual six-field path, email OTP step with resend cooldown, password rules/gen, success state; endpoint `/api/auth/register` or `/register/individual` | `next?` | `/auth/signup` |
| `ForgotPasswordForm` | C | Email form, capability gating, generic success message, demo reset-token panel when API returns one, cooldown | `initialEmail?` | `/auth/forgot-password` |
| `ResetPasswordForm` | C | Token/email from `useSearchParams`; password + confirm with live checklist, invalid-token state, submit `/api/auth/reset-password` | none | `/auth/reset-password` |
| `PasswordField` | C | Password input with lock icon and 44 px show/hide toggle (`aria-pressed`), optional action slot, error state | `id`, `value`, `onChange(value)`, `placeholder?`, `error?`, `autoComplete?`, `action?`, `onBlur?`, `describedBy?`, `required?`, `disabled?`, `maxLength?`, `minLength?`, `visible?`, `onVisibleChange?` | `LoginForm`, `SignupForm`, `ResetPasswordForm` |
| `OtpField` | C | 4–6 digit code inputs; auto-advance, backspace, arrow keys, paste/autofill spread, per-digit labels, optional autoFocus | `value`, `onChange(value)`, `length?` (default 6), `error?`, `describedBy?`, `disabled?`, `autoFocus?`, `legend?`, `hintId?` | `LoginForm`, `SignupForm` |
| `ErrorSummary` | C | Focusable `role=alert` summary with links that focus target field ids and scroll into view; focuses itself when `focusToken` increments | `errors: {id,message}[]`, `focusToken`, `title?`, `className?` | `LoginForm`, `SignupForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `AccountView`, `StepTravellers`, `VisaInquiryForm` |
| `AvailabilityNotice` | S | Marigold `role=note` panel explaining a capability is unavailable | `id`, `title`, `children`, `className?` | `LoginForm`, `SignupForm`, `ForgotPasswordForm` |
| `useMeta` / `isRegistrationPaused` | C | Fetches `/api/meta` once on mount; exposes `meta`; registration paused only when `capabilities.registrationOpen === false` | none | `SiteHeader`, `LoginForm`, `SignupForm`, `ForgotPasswordForm` |
| `useCooldown` / `retryAfterSeconds` | C | Cooldown seconds with `start/reset`; derives retry delay from `retryAfter`/`retry_after` (fallback 60 s) | — | Auth forms |
| `next-url.ts` | L | `DEFAULT_NEXT_PATH = "/account"`; `firstParam`, `safeNextPath`, `optionalNextPath`, `withNext` — sanitises `?next=` to a same-origin path | — | Auth pages, `LoginForm`, `SignupForm` |
| `pending-email.ts` | C/L | Session-stored pending signup email/account type with `useSyncExternalStore`; `readPendingSignup`, `readPendingEmail`, `writePendingEmail`, `clearPendingEmail`, `usePendingSignup`, `usePendingEmail` | — | `SignupForm` |
| `password-rules.ts` | L | Five password rules (`PASSWORD_CHECKS`), `PASSWORD_MAX_LENGTH = 128`, `passwordIsStrong` | — | `SignupForm`, `ResetPasswordForm` |

## 7. Account

| Component | Type | Purpose | Key props | Used by |
|---|---|---|---|---|
| `AccountView` | C | Full account dashboard: client session check (`/api/auth/session`), parallel profile/bookings/travellers load, signed-out/expired/error/loading states, profile read + edit form with error summary, bookings list with status chips, saved travellers list + add/remove (two-step confirm), anchor nav (Profile/Bookings/Travellers), sign-out | none | `/account` page (which also renders a `<noscript>` fallback) |

Internal pieces of `account-view.tsx` are not separately exported: `AccountLoading`, `AccountSignedOut`, `AccountError`, field/select shells, `Field`, profile/traveller form state, `BookingRow`, status-chip helpers.

## 8. Verticals

### Stays

| Component | Type | Purpose | Key props | Used by |
|---|---|---|---|---|
| `StaysExplorer` | C | Stay search + list: city/check-in/check-out/guests form, date validation, fetches `/api/hotels` with query, city facets, sort (recommended/price/rating), quick filters (under BDT 5,000, top rated), loading/error/empty states, writes applied query to URL via `history.replaceState` | `initialCity`, `initialCheckIn`, `initialCheckOut`, `initialGuests`, `today` | `/stays` |
| `StayDetailView` | C | Stay detail body: title/rating/address, about, amenities, room radio cards with sample rates, policies, sticky price summary, disabled "Request to book" + not-connected note, room selection state | `hotel: StayDetail`, `context: StayDetailContext`, `backHref` | `/stays/[id]` |
| `loadStay` | S | Server-only cached loader for `/api/hotels/:id`; envelope + deep validation; 404 flag; timeout/error messages | `id` | `/stays/[id]` page (page + `generateMetadata`) |
| `stay-query.ts` | L | `STAY_HORIZON_DAYS = 330`, `STAY_MAX_GUESTS = 8` (API 20), `parseStaySearchParams`, `parseStayDetailParams`, `staysSearchHref`, `stayDetailHref`, `dhakaToday`, `stayHorizonEnd`, `defaultStayQuery` | — | `/stays`, `/stays/[id]`, `StaysExplorer`, `StayDetailView` |
| `types.ts` (stays) | L | `StayListing`, `StayListData`, `StayPolicies`, `StayRoom`, `StayDetail`, `StayQuery`, `StayDetailContext` | — | stays server/explorer/detail |
| `SampleStamp`, `NotConnectedStamp` | S | Stay stamps | `className?` | `StaysExplorer`, `StayDetailView` |

### Holidays, Umrah and visa

| Component | Type | Purpose | Key props | Used by |
|---|---|---|---|---|
| `TourExplorer` | C | Holiday/Umrah catalogue fetch `/api/tours?category=...`; country/nights filters (facets from a second limit=100 request), loading/error/empty states, cards with price/rating/duration/next departure, sample stamp | `category: "holiday" \| "umrah"` | `/holidays`, `/umrah` |
| `VisaExplorer` | C | Visa catalogue fetch `/api/visa`; country/visa-type filters, loading/error/empty states, cards with government fee/service charge/processing, sample stamp | none | `/visa` |
| `VisaInquiryForm` | C | Visa inquiry form: name, email, mobile, travel date, travellers, message, consent; validation + error summary; POST `/api/visa/inquiries`; success receipt | `visa: VisaDetail` | `/visa/[id]` |
| `TripTabs` | S | Holiday/Umrah link tabs with `aria-current="page"` | `active: "holiday" \| "umrah"` | `/holidays`, `/umrah` |
| `SampleStamp` (trips) | S | Small "Sample" stamp with optional label | `label?` (default "Sample") | `TourExplorer`, `VisaExplorer`, `holidays/[id]`, `visa/[id]` |
| `types.ts` (trips) | L | `TourListing`, `VisaListing`, `TourListData`, `VisaListData`, `TourItineraryDay`, `TourDeparture`, `TourDetail`, `VisaDetail`, `VisaInquiryReceipt` | — | trip/visa explorers, detail pages, inquiry form |

## 9. Content and home

| Component | Type | Purpose | Key props | Used by |
|---|---|---|---|---|
| `Accordion` | C | FAQ accordion: `<h3>` + button with `aria-expanded`/`aria-controls`, region panel, one or many open IDs | `items: {id,title,body}[]`, `defaultOpenIds?: string[]` | `/faq`, `HelpCentre` |
| `HelpCentre` | C | Help article search (term AND-match over q+a), category filter pills with counts, grouped accordion results, live count, empty state with reset; `role=search`, `aria-controls` results | `categories: FaqCategory[]`, `articles: FaqItem[]` | `/help` |
| `OffersBoard` | C | Offers tablist + filterable board: SSR initial props, client refetch on tab change, URL `type` update, keyboard tablist, loading/error/empty/ready states, offer cards with promo code "Not redeemable", sample stamp | `initialFilter`, `initialOffers`, `initialTotal`, `initialError` | `/offers` |
| `offer-types.ts` | L | Offer type union/filters, labels, `normalizeOffersPayload` (validates offers payload), `isOfferType`, `OFFER_FILTERS` | — | `/offers`, `OffersBoard` |
| `HonestyStamp` (content) | S | General honesty stamp with tones `sample`, `live`, `placeholder`, `not-connected`, `preview` | `tone`, `children` | `/flights`, `/offers`, `/help`, `/contact`, `OffersBoard` |
| `AirlineStrip` | C | Home carrier marquee: fallback carrier list, `GET /api/catalog/airlines`, duplicated track for seamless drift, pauses off-screen via IntersectionObserver, code badges with computed readable text | none | `/` |

## 10. Pure modules and route components worth knowing

| Module | Type | What it provides | Consumers |
|---|---|---|---|
| `lib/api.ts` | L | `apiFetch`, `postJson`, `putJson`, `patchJson`, `deleteJson`, `getStoredToken`, `API_BASE`, `ApiResult` | All client data components; server detail loaders |
| `lib/server-api.ts` | L | `resolveServerApiBase()` | SSR pages/loaders and `apiFetch` on server |
| `lib/search-query.ts` | L | `defaultSearchQuery`, `buildSearchParams`, `toApiQuery`, `parseSearchQuery`, `validateSearchQuery`, `CABIN_OPTIONS`, `FARE_TYPE_OPTIONS`, `SEARCH_HORIZON_DAYS`, `MIN/MAX_SEARCH_LEGS` | Search page, `FlightResults`, `SearchWidget`, `NearbyFares`, `Selection` |
| `lib/selection.ts` | L | `Selection`, `PriceSnapshot`, `saveSelection`, `readSelection`, deep validation, legacy key read | `FlightResults`, `BookingView` |
| `lib/session.ts` | L | `Session`, `getSession`, `setSession`, `clearSession`, `updateSessionUser`, `subscribeSession`, `hasEndedSession`, `subscribeSessionEnded`, `isSessionExpired` | `useSession`, `apiFetch`, header, account, login |
| `lib/use-session.ts` / `use-today.ts` | C | `useSession()` → `{session, ready}`; `useToday()` → browser-local ISO date or `""` pre-hydration | Header, account, booking, search widget |
| `lib/format.ts` | L | `formatMoney`, `formatDateShort`, `formatDateWithWeekday`, `formatDuration`, `timeOf`, `pluralize`, `addDays`, `dayOffset`, `isStrictIsoDate`, `todayISO`, etc. | Most components |
| `lib/bd-geo.ts` | L | `DIVISIONS`, `districtsOf`, `zonesOf` for signup | `SignupForm` |
| `lib/seo.ts` / `content/seo.ts` | L | `metadataFor`, `SITE_URL`, `IS_INDEXABLE`, SEO registry | All pages, sitemap, robots, root layout |
| `lib/schema.ts` | L | `siteGraph()` | Root layout |
| `content/site.ts`, `home.ts`, `pages.ts` | L | Nav/footer/contact/payment copy, home content, FAQ/legal/vertical copy | Shells and pages |
| `app/error.tsx`, `global-error.tsx`, `not-found.tsx`, `(site)/not-found.tsx`, `(site)/offers/loading.tsx` | C/S | Route boundaries, root 404, site 404, offers loading | App Router |

## 11. Duplication, dead code and ownership notes

- **Unused:** `VerticalPlaceholder` (no imports) and its `verticalNotes` copy are dead after the stays/holidays/visa/Umrah explorers landed. `.rise` (CSS) and `dateParts` in `lib/format.ts` have no call sites. (`formatDateLong` and `weekdayOf` are used.)
- **Two honesty-stamp families** (`content/honesty-stamp.tsx` and `booking/ui.tsx`) and **two SampleStamp files** (`verticals/stays/stamps.tsx`, `verticals/trips/stamps.tsx`). They are not interchangeable; tone names differ.
- **Two route-level stamps also inline** in `FlightCard`/`FlightDetails`/`FareSelector` (raw `Sample` spans) rather than using a shared stamp.
- **Search state duplication:** `SearchWidget` owns its own validation (`departIssue`, `returnIssue`, `paxIssue`) and the results page re-validates with `lib/search-query.ts`; both must be updated together.
- **Account is a single component** rather than sub-components; it imports `ErrorSummary` from the auth tree and `format*` helpers directly.
- **`"use client"` on pure modules** (`filter-panel.tsx`, `flight-card.tsx`, `availability-notice.tsx`) is redundant but safe; they are only imported by client trees. `booking/ui.tsx` is client because `FieldShell`/`Notice` are used in client steps, though `PriceLedger` is server-compatible.
- **`/flights` page** duplicates the "route cards" pattern rather than reusing the home destination cards; both are page-local markup.
- **Route pages embed a lot of one-off markup** (home, offers header, detail headers, legal); there is no generic `Section`, `Card`, or `Prose` component beyond `PageHeader`/`LegalPage` and the class strings in `ui/styles.ts`.
- **`icons.tsx` exports more icons than the app currently imports** (e.g. `BuildingIcon`, `ClockIcon`, `PhoneIcon`, `AlertIcon` used in places; some like `InfoIcon` may be unused) — tree-shaking keeps them out of bundles, but the file is the single icon source.

## 12. Import rules observed

- `@/` alias points to `src/` (`tsconfig.json`), used for cross-directory imports; same-folder imports use relative paths.
- Pages import `metadataFor` and content; client components never import server-only modules (`server-api.ts` is only imported by server pages/loaders and `api.ts`, which is used both sides).
- No component imports `next/server`, `fs`, or backend code.
- No barrel `index.ts` files; import each module directly.
