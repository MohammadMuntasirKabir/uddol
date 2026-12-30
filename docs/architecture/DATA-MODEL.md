# Uddol — Data Model

This document describes the entities the code actually stores, returns and
keeps in the browser. There is no database: the "schema" is the set of Python
dicts and dataclasses in `backend/app`, the TypeScript types in
`src/lib/types.ts`, and the storage keys used by the frontend.

Three rules apply throughout:

- money is in **major units** (takas, not poisha) with an explicit ISO currency
  string (`BDT` is the default);
- timestamps are ISO 8601 strings; flight times are **local wall-clock** times
  without an offset (`YYYY-MM-DDTHH:MM`), while session/booking timestamps are
  UTC;
- every generated inventory payload marks itself with `sampleData: true`.

---

## 1. Entity map

```mermaid
erDiagram
  COUNTRY ||--o{ CITY_NODE : "groups"
  COUNTRY ||--o{ AIRPORT : "contains"
  CITY_NODE ||--o{ AIRPORT : "serves"
  AIRLINE ||--o{ ITINERARY : "operates"

  SEARCH_CRITERIA ||--|| SEARCH_SESSION : "normalised into"
  SEARCH_SESSION ||--o{ ITINERARY : "holds outbound"
  SEARCH_SESSION ||--o{ ITINERARY : "holds return"
  SEARCH_SESSION ||--o{ ITINERARY_LEG : "multi-city legs"
  ITINERARY_LEG ||--o{ ITINERARY : "contains"
  ITINERARY ||--o{ ITINERARY_LEG : "legs[]"
  ITINERARY_LEG ||--o{ SEGMENT : "segments[]"
  ITINERARY ||--o{ FARE_FAMILY : "fareFamilies[]"
  FARE_FAMILY ||--|| FARE_RULES : "rules embedded"

  ACCOUNT ||--o{ TRAVELLER : "saved travellers"
  ACCOUNT ||--o{ BOOKING : "owns"
  BOOKING }o--|| SEARCH_SESSION : "created from"
  BOOKING ||--|| ITINERARY : "snapshot"
  BOOKING ||--o{ PASSENGER : "passengers[]"
  BOOKING ||--|| BOOKING_PRICE : "price"
  BOOKING ||--o{ BOOKING_ADDON : "addOns[]"
  BOOKING ||--o| PAYMENT : "payment"
  BOOKING ||--o| CONFIRMATION : "confirmation"
  CONFIRMATION ||--|| INVOICE : "invoice"
  BOOKING }o--o| ITINERARY : "returnItinerary snapshot"

  CONTENT_BUNDLE ||--o{ BANNER : "banners[]"
  CONTENT_BUNDLE ||--o{ OFFER : "offers[]"
  CONTENT_BUNDLE ||--o{ DESTINATION_CARD : "destinations[]"
  CONTENT_BUNDLE ||--o{ HOT_DEAL : "hotDeals[]"

  HOTEL ||--o{ ROOM : "rooms[]"
  TOUR ||--o{ ITINERARY_DAY : "itinerary[]"
  VISA_PRODUCT ||--o{ VISA_STEP : "steps[]"
  VISA_PRODUCT ||--o{ VISA_INQUIRY : "receives"
```

The diagram is conceptual: in code `SEARCH_CRITERIA`, `FARE_RULES`,
`BOOKING_PRICE`, `INVOICE` and `SEGMENT` are embedded objects, not separate
tables. The only true maps are the in-memory stores listed in §7.

---

## 2. Geography, catalog and airlines

### Country (`catalog_data.COUNTRIES`, 75 entries)

| Field | Type | Notes |
|---|---|---|
| `code` | string (2) | ISO 3166-1 alpha-2, e.g. `BD` |
| `name` | string | English name |
| `iso3` | string (3) | ISO 3166-1 alpha-3 |
| `dialCode` | string | ITU prefix, e.g. `+880` |
| `region` | string | Uddol region label ("South Asia", …) |

Invariant: `code` and `iso3` are unique. `COUNTRIES` is the source for
`GET /api/catalog/countries` and (projected to `code`, `name`, `iso3`,
`dialCode`) for `GET /api/catalog/geo/countries`.

### City node (`catalog_data.CITIES`, 236 entries)

| Field | Type | Notes |
|---|---|---|
| `id` | string | `{countryCode.lower()}-{slug(city)}` |
| `city` | string | Display name |
| `country` | string | Country name |
| `countryCode` | string (2) | FK to `Country.code` |
| `airportCodes` | string[] | Member airports (master codes) |
| `primaryCode` | string | Default airport for the group |
| `airportCount` | number | Length of `airportCodes` |
| `isSelectable` | boolean | True when the city groups ≥ 1 airport |
| `isPopular` | boolean? | Present on suggested cities |
| `airports` | Airport[] | Embedded master records for the group |

A city is a **grouping of airports**, not a separate searchable code. The
frontend picker submits the group's airport code; the server always searches
airport-to-airport. The legacy 26-airport table keeps its own `city` string.

### Airport

Two overlapping records exist and both are real:

- **Master** (`catalog_data.AIRPORTS`, 255): `code` (IATA), `name`, `city`,
  `cityCode` (city node id), `country`, `countryCode`, `domestic` (true iff
  country is BD), `lat`, `lon`, `timezone` (IANA), `utcOffsetMinutes`
  (standard, non-DST), `type: "airport"`, `isSelectable: true`, `updatedAt`.
  Exposed by `/api/catalog/airports/snapshot`, `/api/catalog/airports/{code}`,
  `/api/catalog/cities` and `/api/catalog/geo/cities`.
- **Legacy** (`catalog.AIRPORTS`, 26): `code`, `city`, `name`, `country`,
  `domestic`, `utcOffsetMinutes`, plus coordinates used by the original
  generator. Exposed by `GET /api/catalog/airports` and by
  `GET /api/catalog/airlines`.

`GET /api/catalog/airports/snapshot` returns the 255-record master with
`version: "2026-12-30.1"`, `updatedAt: "2026-12-30T00:00:00Z"`, a SHA-256-based
`ETag`, optional `since` filtering, gzip, and `304` on matching
`If-None-Match`.

Invariant: every legacy airport code is also a master airport code, so the
sample engine can serve the legacy 26 via the legacy path and the rest via the
master-data path. Not every master airport is guaranteed to be "flyable" in
the 26-airport legacy engine, but `flights_engine` accepts all 255 for search;
the README's "26 remain flyable" refers to the legacy generator/table.

### Geo (`catalog_data`, BD-specific)

`GET /api/catalog/geo/countries?q=` and
`GET /api/catalog/geo/cities?countryCode=BD&q=` return:
- 75 geo countries (`code`, `name`, `iso3`, `dialCode`; BD first);
- 72 Bangladesh city entries = 8 divisions + 64 districts, each
  `{id, name, countryCode}`, plus city lists for other countries keyed by
  `countryCode`.

The signup form's division/district lists are a separate static copy in
`src/lib/bd-geo.ts` (same 8/64 shape, uppercase names) — they are not fetched
from the API, so the two lists must be kept in sync by hand.

### Airline (`catalog.AIRLINES`, 20)

`code` (2-letter IATA), `name`, `color` (CSS colour used for the badge),
optional `iata`, `icao`, `logoUrl`, `country`, `countryCode`, `slug`,
`isPopular`. Used both as reference data and as the `airline` object embedded
in itineraries; `_AIRLINE_HOME` maps carrier code → home hub for routing.

---

## 3. Search: criteria, sessions, itineraries, fares

### Search criteria (normalised)

Produced by `flights_engine.normalize_criteria`, echoed to clients by
`public_criteria` (and stored on the session):

```json
{
  "tripType": "one_way | round_trip | multi_city",
  "legs": [{ "from": "DAC", "to": "CXB", "depart": "2027-01-14" }],
  "from": "DAC", "to": "CXB", "depart": "2027-01-14",
  "return": null, "returnDate": null,
  "adults": 1, "children": 0, "infants": 0,
  "cabin": "economy", "fareType": "regular",
  "preferredAirline": null, "currency": "BDT"
}
```

Invariants enforced before any generation:

| Rule | Failure |
|---|---|
| `tripType` in {`one_way`, `round_trip`, `multi_city`} | `422 VALIDATION_FAILED` |
| `from`/`to` are known 3-letter airport codes, `from != to` | `422` |
| `depart` ≥ today (Asia/Dhaka) and ≤ today + 330 days | `422` |
| `return` only for round trip; ≥ `depart`; within horizon | `422` |
| `adults` 1–9, `children` 0–8, `infants` 0–4, infants ≤ adults, total ≤ 9 | `422` |
| `cabin` ∈ {economy, premium_economy, business, first} | `422` |
| `fareType` ∈ {regular, student, umrah}; student forbids children/infants | `422` |
| multi-city: 2–3 legs, non-decreasing depart dates | `422` |

For a round trip, `legs` contains two entries: the outbound and the derived
return (`destination → origin`, date = return date). Currency defaults to BDT
and is only echoed; no conversion is performed.

### Search session

`FlightSessionStore` record:

| Field | Type | Notes |
|---|---|---|
| `searchId` | string | `uuid4().hex` (32 chars) |
| `criteria` | object | `public_criteria` |
| `results` | object | `build_search_data` output |
| `createdAt` | ISO UTC | |
| `expiresAt` | ISO UTC (`Z`) | `now + 900 s` |
| `expiresAtEpoch` | number | internal comparison value |
| `ttlSeconds` | number | 900 |

`results` shape:

- one-way/round-trip: `{query, currency, itineraries[], return_itineraries[],
  searchId, expiresAt, totalCount, filters, status, sampleData}`;
- multi-city: `{query, currency, itineraries: [], return_itineraries: [],
  legs: [{from, to, depart, itineraries[], return_itineraries: [],
  totalCount}], searchId, expiresAt, totalCount, filters, status, sampleData}`.

`status` is `complete` when items exist, `empty` otherwise; the TypeScript
union also allows `pending`, `partial`, `failed`, `expired` for API
compatibility, but the engine never emits them.

`filters` (`Facets`): `{price: {min, max}, stops[], airlines[{code, name, count,
minPrice}], departWindows[{key, count}], refundable[{value, count}],
baggage[{kg, count}]}`.

### Itinerary

| Field | Type | Notes |
|---|---|---|
| `id` | string | Unique within a session; prefixed by leg salt |
| `airline` | Airline | Embedded carrier record with `code`, `name`, `color` |
| `flightNumber` | string | Unique per session |
| `departure`, `arrival` | `{airport, city, at}` | `at` is local wall-clock, no offset |
| `durationMinutes` | integer | Includes layover |
| `stops` | 0 or 1 | Via a hub for the sample engine |
| `stopAirports` | string[] | |
| `cabin` | string | Requested cabin |
| `fareName` | string | One of Saver/Smart/Flex/Premium Flex |
| `refundable` | boolean | |
| `baggageKg` | number | Checked allowance of the primary fare |
| `fareBreakdown` | `{adults, children, infants}` buckets of `{count, unit, subtotal}` | |
| `price` | `{amount, currency}` | **per adult**, base fare |
| `totalPrice` | `{amount, currency}` | **whole party** (adults×price + children 75% + infants 10%, rounded to 10) |
| `segments[]` | see below | Built from the itinerary |
| `legs[]` | `ItineraryLeg[]` | Always at least one; `_ensure_legs` derives it for flat snapshots |
| `fareFamilies[]` | `FareFamily[]` | Four per itinerary |
| `seatsLeft` | number | 1–9, seeded |
| `searchId`, `expiresAt` | string | Stamped when the session is created |
| `refundableLabel` | string? | Display helper |

Segment: `{carrier, flightNumber, aircraft, from, to, departAt, arriveAt,
terminalFrom, terminalTo, durationMinutes, layoverMinutes}`. A one-stop
itinerary has two segments; layover is 60–105 minutes, clamped to the
itinerary duration minus 60.

Itinerary leg: `{departure, arrival, durationMinutes, stops, stopAirports,
segments?}`.

### Fare family

| Field | Type | Notes |
|---|---|---|
| `fareId` | string | `{itineraryId}-{slug}`, e.g. `...-premium-flex` |
| `brandName`, `fareName` | string | Saver / Smart / Flex / Premium Flex |
| `cabin`, `bookingCode`, `fareBasis` | string | Booking code Q/M/H/Y; fare basis includes cabin and `REG`/`STU` |
| `refundable`, `changeable` | boolean | Saver: neither; Smart: change only; Flex/Premium: both |
| `baggage` | `{carryOnKg: 7, checkedKg, pieces: 1}` | |
| `price` | `{amount, currency}` | Per adult |
| `totalPrice` | `{amount, currency}` | Party total |
| `fareBreakdown` | object | |
| `rules` | `{refund: {allowed, feeFrom}, change: {allowed, feeFrom}}` | Fee 0 on Premium/not-allowed; otherwise 10% of the fare rounded to 10 |
| `seatsLeft` | number | |
| `expiresAt` | string | Same as session |

Invariants: every itinerary has four families whose `fareId` is unique; the
family matching the itinerary's `fareName` reuses the itinerary's own price and
breakdown, the others are scaled by fixed mid-points and re-derived.

### Fare rules response

`build_fare_rules` returns `{fareId, itineraryId, fareBasis, bookingCode,
cabin, refundable, changeable, baggage[{segmentIndex, paxType, carryOnKg,
checkedKg, pieces}], penalties[{paxType, type, beforeDeparture, noShow,
currency}], breakdown[{paxType, base, tax, total, count}], source: "mock",
expiresAt}`. `paxType` is `ADT`/`CHD`/`INF`; penalties are derived from the
fare's `rules` scaled by the unit-to-adult price ratio; `noShow` equals the unit
price when the rule allows the action, otherwise `null`; the base/tax split is
85%/15% rounded to 10.

### Fare calendar

`{from, to, currency, days: [{date, minTotal, available}], sampleData}` — one
entry per date in the requested window (≤ 62 days), computed by generating the
winning itinerary per day, not by reading a cache.

---

## 4. Booking state machine

```mermaid
stateDiagram-v2
  [*] --> DRAFT : POST /api/bookings
  DRAFT --> CONFIRMED : POST /payment (mock, immediate)
  DRAFT --> CANCELLED : POST /cancel
  DRAFT --> EXPIRED : hold deadline 1800 s (lazy or sweeper)
  CONFIRMED --> [*]
  CANCELLED --> [*]
  EXPIRED --> [*]
```

Defined-but-unreachable states: `AWAITING_PAYMENT` (reserved, listed in
`ACTIVE_STATUSES` so a future async-payment flow can use it) and `FAILED`
(listed in `TERMINAL_STATUSES` for the same reason). No handler assigns either.
`CONFIRMED` is terminal in practice: `POST /cancel` only accepts
`ACTIVE_STATUSES`, so an already-paid booking answers `409 CONFLICT`.

Guard matrix:

| Action | `DRAFT` | `EXPIRED` | `CONFIRMED` | `CANCELLED` |
|---|---|---|---|---|
| `GET` booking | 200 | 200 with `status: EXPIRED` | 200 | 200 |
| `GET` confirmation | `409 NOT_CONFIRMED` | `409 NOT_CONFIRMED` | 200 | `409 NOT_CONFIRMED` |
| `GET` payment | `404` until paid | `404` | 200 | `404` |
| `PATCH`, passengers, add-ons | allowed | `410 HOLD_EXPIRED` | `409 CONFLICT` | `409 CONFLICT` |
| `POST /payment` | allowed | `410 HOLD_EXPIRED` | `409 CONFLICT` ("already confirmed") | `409 CONFLICT` |
| `POST /cancel` | allowed | `410 HOLD_EXPIRED` | `409 CONFLICT` | `409 CONFLICT` |

`GET` never returns 410/409 for an expired booking; it returns the booking with
its updated status so the UI can explain what happened. Mutation attempts
return `410 HOLD_EXPIRED` ("This booking hold has expired. Please search
again."). Unknown IDs and bookings owned by another user both return
`404 NOT_FOUND` — the API does not reveal whether an ID exists.

### Booking creation inputs

`POST /api/bookings` accepts:

```json
{
  "searchId": "…",
  "itineraryId": "…", "fareId": "…",
  "returnItineraryId": "…", "returnFareId": "…",
  "legs": [{ "legIndex": 0, "itineraryId": "…", "fareId": "…" }],
  "passengers": [], "contact": {}, "addOns": ["meal"],
  "idempotencyKey": "…"
}
```

Rules: `itineraryId` or one leg is required; more than one leg is rejected
("Multi-city booking is not supported yet."); `returnFareId` requires
`returnItineraryId`; the search session must exist and be unexpired (`410
SEARCH_EXPIRED`); the itinerary must belong to that session (`404`); the fare
must be one of its families or the itinerary's own fare name (`422` "Unknown
fare for this itinerary.").

### Booking record

| Field | Type | Notes |
|---|---|---|
| `bookingId` | string | `bkg_` + 16 hex |
| `status` | enum | `DRAFT`, `AWAITING_PAYMENT`, `CONFIRMED`, `FAILED`, `EXPIRED`, `CANCELLED` |
| `searchId` | string | Origin session (may be deleted later) |
| `itinerary` | Itinerary | Deep-copied snapshot merged with the chosen fare's price, breakdown, baggage, rules, brand |
| `returnItinerary`, `returnFareId` | object?, string? | Present only when a return leg was supplied |
| `passengers` | Passenger[] | Starts empty; replaced by `POST /passengers` |
| `contact` | Contact | Deep-copied, email lower-cased and validated if present |
| `addOns` | BookingAddOn[] | Selected add-ons |
| `price` | BookingPrice | `{base, tax, addOns, fees: 0, discount: 0, total, currency}` |
| `holdExpiresAt`, `expiresAt` | ISO UTC | Both `createdAt + 1800 s` |
| `payment` | PaymentIntent? | After payment |
| `confirmation` | Confirmation? | After payment |
| `cancellation` | `{reason, cancelledAt}`? | After cancel |
| `createdAt`, `updatedAt` | ISO UTC | |
| `sampleData` | `true` | |

`BookingPrice` invariant: `total = base + tax + addOns` (fees and discount are
always 0). `base` and `tax` come from the fare breakdown for the party —
summing adults/children/infants buckets when present, else `totalPrice`, else
`price × passengers`; tax is clipped to `[0, total]` and base is the
remainder. Repricing happens on fare change, add-on change and passenger
replacement.

Passenger invariants (also enforced by `PassengerIn`):

- `type` ∈ {adult, child, infant} (case-insensitive, normalised);
- `title` ∈ {MR, MRS, MS, DR};
- `firstName`/`lastName` 1–80 chars, non-blank after trim;
- `gender` ∈ {M, F, O, X} or omitted;
- `dateOfBirth` strict `YYYY-MM-DD`;
- `nationality` two-letter uppercase, default `BD`;
- optional `passport{number, expiry, issueCountry, issuePlace?, fileId?}`,
  `frequentFlyer`, `meal`, `wheelchair`, `seatPreference`, `mobile`;
- the list length and per-type counts must equal the search criteria
  (`_check_pax_count`); max 9 passengers.

Add-on catalogue (`_ADD_ON_CATALOG`): `extra_baggage` 1200 BDT, `meal` 450,
`seat` 350, `insurance` 700. Selection accepts a string code or
`{code, passengerIndex}`; codes are trimmed/lower-cased; `passengerIndex` must
be a non-negative integer (and within the passenger list when passengers are
present); duplicates by `(code, passengerIndex)` collapse.

### Payment

`POST /api/bookings/{id}/payment` with `{method}` where method ∈ {card, bkash,
nagad, rocket, bank, emi}. It mints:

- `paymentId` `pay_` + 12 hex, `status: "PAID"`, `amount` = booking price total,
  `currency`, `expiresAt = now + 900 s`;
- `pnr` `UD` + 6 uppercase alphanumerics, unique across the store;
- `invoice` `{id: "inv_"+12 hex, number: "UD-INV-YYYYMMDD-NNNN", issuedAt,
  total, currency}`;
- `confirmation` `{pnr, ticketNumbers: [], invoice, itinerary (copy),
  passengers (copy), baggage: []}` plus `returnItinerary` when present.

No PSP is called; every method succeeds. `payment.expiresAt` is stamped but no
code currently enforces it — it is informational in mock mode.

### Confirmation

`GET /api/bookings/{id}/confirmation` returns the confirmation object only when
status is `CONFIRMED`; otherwise `409 NOT_CONFIRMED`. `ticketNumbers` and
`baggage` are empty arrays by design (mock).

### Idempotency

`BookingStore` keeps `(ownerEmail, idempotencyKey) → bookingId`. A create with
a known pair returns the existing booking (after applying hold expiry) and does
not create a second one. Keys are per owner; the map is capped at twice the
booking cap. `POST /api/bookings` also checks `find_idempotent` before doing any
work, so a retried request is cheap.

---

## 5. Account, profile and travellers

### Mock identity

`MockProvider` stores users as:

```text
email → {
  profile: {email, title, firstName, lastName, companyName, mobile,
            accountType: "agency" | "individual", address?, phone?, createdAt},
  password_salt, password_hash (PBKDF2-HMAC-SHA256, 60 000 iterations),
  created_at
}
```

Public profile (`_public_profile`) exposes the seven base fields, optional
`address`/`phone`, and `createdAt`. Passwords are never returned. `update_user`
accepts `title`, `firstName`, `lastName`, `companyName`, `mobile`, `address`,
`phone` (and snake_case aliases for the first three); removing an optional
field deletes it.

The account API response wraps this as `{user, mobile?, phone?, address?,
geo?, agency?, createdAt?}` where `user` excludes the extra keys and defaults
`accountType` to `"agency"`. `geo` is
`{division, district, zone, zip}`; `agency` is
`{tradeLicenseNumber?, civilAviationLicenseNumber?, iataNumber?, currency?}`.
The current registration form does not populate `geo`/`agency`; they exist in
the shape and in `AccountProfile` for the account page.

### Session and token records

| Record | Key | Value | TTL |
|---|---|---|---|
| Access token | `"demo_" + token_urlsafe(24)` | `{email, expires_at, issued_at_iso, expires_at_iso}` | 3600 s |
| Refresh token | `"demo_refresh_" + token_urlsafe(24)` | `{email, expires_at}` | 30 days |
| Reset token | `"demo_reset_" + token_urlsafe(24)` | `{email, expires_at}` | 900 s (single use; requesting a new one revokes prior tokens for that email) |
| Pending signup | email | `{otp, expires_at, profile, password_salt, password_hash}` | 300 s |
| Login challenge | `"chal_" + token_urlsafe(18)` | `{email, otp, expires_at}` | 300 s |

Password reset revokes all access and refresh tokens for the email. Logout
revokes the presented token and all tokens for the user. `verify-otp` on a
mock account returns `{verified: true, email}` as `data`.

`AuthContext` (`deps.py`) is `{email, user, token}` — a frozen dataclass.

### Traveller (`AccountStore`)

| Field | Type | Notes |
|---|---|---|
| `travellerId` | string | `trv_` + 16 hex |
| `type` | adult/child/infant | |
| `title` | MR/MRS/MS/DR | |
| `firstName`, `lastName` | string | 1–80 |
| `gender` | M/F/O/X? | |
| `dateOfBirth` | `YYYY-MM-DD` | |
| `nationality` | string? | 2-letter uppercased when length 2 |
| `mobile` | string? | |
| `createdAt` | ISO UTC with `Z` | |

Bound: 50 per user, 2000 users, LRU by user. Travellers live for the process
lifetime (no TTL); `sweep()` only enforces bounds and empties. Travellers are
stored separately from booking passengers — nothing links a traveller to a
booking.

---

## 6. Content, verticals and inquiries

### Home content bundle (`GET /api/content/home`)

`{version: "2026-12-30.1", generatedAt, banners[3], offers[10], destinations[4],
topAirlines[12], hotDeals[4], trust{licences[], paymentMethods[]},
sampleData: true}`.

- Banner: `{id, imageUrl, targetUrl, alt, placement}`.
- Offer: `{id, slug?, type: flight|hotel|tour|visa|bank, title, body,
  promoCode?, validFrom?, validUntil?, imageUrl?, cta{label, href}, terms?,
  sampleData}`. (`imageUrl` is an optional type field; current offers do not
  set it.)
- Destination card: `{code, city, country, line, tone, fromPrice, from,
  currency, href}` (the `fromPrice`/`from` pair is the "sample from" price
  display; `tone` selects a card gradient).
- Hot deal: `{id, title, body?, cta, sampleData}`.

`trust.licences` is empty and `proofs` in `src/content/site.ts` is empty:
no licence numbers are claimed until verifiable ones exist. `paymentMethods`
lists the seven labels used in the footer/mock payment copy.

Offers are also paged through `GET /api/content/offers` with `type`
pattern-validated against `flight|hotel|tour|visa|bank` (anything else →
`422`) and a `sampleData: true` echo in the listing response.

Note the home page itself renders hero copy, destinations and sample offers
from `src/content/home.ts`; it does not fetch `/api/content/home`. The API
bundle exists for parity and is used by tests and the offers board
(`/api/content/offers`).

### Verticals

All three share a listing shape:

`{id, kind: "hotel"|"tour"|"visa", title, city?, country, nights?, rating?,
priceFrom: {amount, currency}, imageUrl?, href, tags[]}`.

- **Hotel** (14). Listing: `{id, kind, title, city, country, priceFrom,
  rating, imageUrl, href, tags}`. Detail adds `description`, `amenities[]`,
  `policies{checkIn, checkOut, cancellation}`, `reviewCount`, `address`,
  `rooms[{id, name, description, price, maxGuests, breakfastIncluded,
  refundable}]` and `sampleData`. (`starRating`, `guestRating`, `distanceKm`,
  `images`, `facilities` exist as optional TypeScript fields but are not
  emitted by the current data.)
- **Tour** (14, of which 4 Umrah). Listing: `{id, kind, title, city, country,
  nights, priceFrom, rating, imageUrl, href, tags}`. Detail adds `category`
  (`holiday`/`umrah`), `days`, `description`, `itinerary[{day, title,
  description}]`, `inclusions[]`, `exclusions[]`, `departures[{date, price,
  seatsLeft}]`, `reviewCount`, `sampleData`.
- **Visa** (10). Listing: `{id, kind, title, country, priceFrom, imageUrl,
  href, tags}`. Detail adds `countryCode`, `visaType`, `entryType`,
  `processingDays`, `stayDays`, `validityDays`, `requirements[]`,
  `documents[]`, `steps[]`, `fees{service, government}`, `price`,
  `sampleData`.

Listing filters: hotels by city, guests, nights (derived from dates), sort;
tours by category (`holiday`/`umrah`), country, nights, sort; visas by country,
type, sort. Pagination is 1-based with `limit` ≤ 100.

### Visa inquiry

`POST /api/visa/inquiries` records
`{inquiryId, visaId, name, email, mobile, travelDate, travellers, message,
consent: true, receivedAt}` in the module-level `_INQUIRIES` ordered map
(cap 500, oldest evicted) and returns
`{inquiryId: "VINQ-YYYYMMDD-NNNN", receivedAt, sampleData: true}`.

This is the one place the API retains raw personal data beyond an auth
identity. It is not persisted to disk, is not readable back through any
endpoint, and disappears on restart. Mobile numbers are normalised to
`+8801XXXXXXXXX` when they match the Bangladeshi pattern, otherwise accepted as
`+`-prefixed 7–15 digits. Consent is required and must be `true`.

---

## 7. Backend storage layout

Everything lives on `app.state` (or module globals for static data):

| Key | Type | Created by |
|---|---|---|
| `app.state.settings` | `Settings` | `create_app` |
| `app.state.flybooking` | `FlyBookingClient` | `create_app` |
| `app.state.mock` | `MockProvider` | `create_app` |
| `app.state.attempts` | `AttemptGuard` | `create_app` |
| `app.state.limiter` | `SlidingWindowLimiter` | `create_app` |
| `app.state.singleflight` | `SingleFlight` | `create_app` |
| `app.state.flight_sessions` | `FlightSessionStore` | lazy, `flights_engine.get_store` |
| `app.state.booking_store` | `BookingStore` | lazy, `booking_store.get_booking_store` |
| `app.state.account_store` | `AccountStore` | lazy, `account_store.get_account_store` |

Internal maps:

- `BookingStore`: `_bookings` (OrderedDict), `_meta` (owner, idempotency key,
  pax counts, fare base/tax, per-leg bases/taxes, currency, searchId, hold
  deadline, terminal timestamp), `_idempotency` (OrderedDict).
- `FlightSessionStore`: `_items`, `_expired`.
- `AccountStore`: `_travellers` (email → OrderedDict).
- `MockProvider`: `_pending`, `_users`, `_tokens`, `_refresh_tokens`, `_resets`,
  `_challenges`.
- `vertical_data`: `_INQUIRIES` (module global).
- `AttemptGuard`: `_records`, `_locks`.
- `SlidingWindowLimiter`: `_hits`, `_windows`.
- `SingleFlight`: `_inflight`.

Known aliasing caveat: `BookingStore.get()` returns the live dict and routers
mutate it in place before `store.save()`. That is intentional (single-threaded
event loop + `RLock`), but a future shared store must return copies or
transactions.

---

## 8. Browser storage keys

| Key | Storage | Value | Written by | Notes |
|---|---|---|---|---|
| `uddol.session.v1` | `localStorage` (remember me) or `sessionStorage` (tab only) | `{token, user{email, title?, firstName?, lastName?, companyName?, accountType?, emailVerified?}, expiresAt?, refreshToken?}` | `src/lib/session.ts` | Validated on read (`sanitizeSession`): token ≤ 8192 chars, email ≤ 254, names ≤ 200, expiry parseable. Invalid/expired entries are removed. |
| `uddol.session` | both | legacy unversioned session | — | Never read; removed on write/clear so old sessions cannot resurrect. |
| `uddol.session.ended` | `sessionStorage` | `"1"` | `session.ts` | Set when a session is found expired or a 401 clears it; lets the account page explain the sign-out after reload. |
| `uddol.selection.v3` | `sessionStorage` | `{query, outbound, returning?, searchId?, fareId?, returnFareId?, expiresAt?, priceSnapshot?}` | `src/lib/selection.ts` (`saveSelection`) | Runtime-validated (`isValidSelection`); additive itinerary fields tolerated; corrupt entries removed; expired entries are still returned so `/flights/book` can show its recovery state. |
| `uddol.selection.v2` | `sessionStorage` | previous selection shape | — | Read fallback only; removed on next save. |
| `uddol.booking.draft` | `sessionStorage` | `{bookingId, searchId, itineraryId, fareId?, returnItineraryId?, returnFareId?, ownerEmail?, step? 1–4, updatedAt?}` | `src/components/booking/draft-storage.ts` | Lets a reload resume the booking; validated on read; missing `bookingId`/`searchId`/`itineraryId` clears the draft. |
| `uddol.signup.pending` | `sessionStorage` | `{email, accountType?}` | `src/components/auth/pending-email.ts` | Survives navigation from signup to OTP verification. |

Window events (no storage): `uddol:session` (session changed), `uddol:session-ended`
(expiry noticed), `uddol:session-expired` (a 401 cleared the session). Cross-tab
changes are picked up from the `storage` event.

Invariants for browser storage:

- every reader is SSR-safe (`typeof window === "undefined"` → `null`/no-op) and
  swallows quota/security errors;
- stored JSON is treated as untrusted: shape checks run before use, and
  invalid entries are deleted;
- sessions and selections are separate: clearing a session does **not** clear a
  selection (so the booking page can still show "sign in to continue");

Selections can outlive the backend session (900 s) — the booking page treats
`expiresAt` in the past as a recovery state before calling the API.

---

## 9. Sample-data honesty and known shape gaps

What is sample, and what is not:

- **Flights, fares, fares rules, calendar** — generated by `flights_engine`
  from seeds, not from any provider or schedule. `sampleData: true` on every
  search result and calendar payload; `source: "mock"` on fare rules.
- **Bookings, payments, PNR, invoices** — fabricated locally. There is no PSP,
  no ticket issuance, `ticketNumbers` and `baggage` are empty, and the PNR is
  unique only within one process's `BookingStore`.
- **Catalog** — 255 real airports, 236 city groupings, 75 countries and 72
  Bangladesh geo entries curated from public knowledge (IATA codes, ISO
  3166, IANA zones). Coordinates, time zones and dial codes are real reference
  data; the **prices** are not.
- **Airlines** — 20 carriers with real names/codes but placeholder brand
  colours. They are not a claim of current partnership.
- **Stays, Tours/Umrah, Visa** — Uddol-owned sample inventory (14/14/10) with
  illustrative prices, ratings and policies. Not bookable: hotel/tour actions
  are disabled, and a visa "inquiry" is stored in memory only.
- **Content/offers** — sample copy; no live promotion or promo code exists.
- **Accounts** — mock identities exist only in memory, with passwords hashed
  with PBKDF2-HMAC-SHA256 and a random salt. They are not real accounts.
- **Testimonials/trust** — `src/content/site.ts` `proofs` is intentionally empty
  until verifiable licences exist; the UI hides the block when empty.

Deliberate shape differences from the parity contract (`docs/reverse-engineering/17-fastapi-parity-contract.md`),
documented rather than hidden:

- `POST /api/bookings/{id}/payment` returns `{payment, booking}`, not a bare
  payment intent.
- Round-trip booking covers the outbound and optionally one return leg via
  `returnItineraryId`; multi-city booking is rejected even though multi-city
  search works.
- `GET /api/auth/session` may omit `issuedAt` when the provider does not supply
  it (mock always supplies it).
- Payment `expiresAt` is informational; no expiry transition exists for
  payments.
- `AWAITING_PAYMENT` / `FAILED` booking states are reserved, not reachable.
- The "26 flyable airports" statement in the README refers to the legacy table
  and endpoint; `flights_engine` accepts all 255 master codes for search.
