# 01 — Product / BD OTA domain audit

**Uddol (উড়াল) · superbrain quality pass, wave 1 · 2026-12-29**
Read-only product review of the running build (`http://localhost:3200`, FastAPI on `:8000`, live mode). No source edits, no POSTs to registration/login/booking. Browser evidence + screenshots in `docs/audit/scratch/01-product-ota/` (`walk2.json`, `debug10.js` output, `home.jpg`, `results-oneway.jpg`, `results-roundtrip.jpg`, `book.jpg`, `signup.jpg`, `login.jpg`, `offers.jpg`, `404.jpg`, mobile shots).

---

## 0. Executive summary

Uddol has a strong, distinctive shell and unusually honest *disabled* states — the booking page and the login page both say plainly that they are not connected. But as a **product**, this build is currently an agency-registration front door wearing consumer travel-site promises, and its single live funnel (agency signup → OTP) ends at a sign-in page that says it is not connected. Two claims are not just premature but unverifiable (`Licensed & accountable`, and a privacy/terms page that is a placeholder while the live signup collects NID, passport and licences). Sample-fare disclosure exists but is visually quiet exactly where prices are shown. The fare model only has `Saver`/`Smart`, **zero refundable fares in 450 sampled itineraries**, a `Refundable fares only` filter that can never match, no fare breakdown, and multi-traveller totals that hide per-person/child pricing. None of the conversion patterns that define a BD OTA (fare-per-date strip, recent searches, fare rules/families) are on the page yet.

**Verdict:** visually ready, product-honest in patches, not yet a coherent v1. The cheapest high-impact work is content/state change (mostly S), not provider work. Do **not** add fake live features; fix the promises and make the sample inventory self-consistent first.

**Top 5 to fix first**

1. **PROD-01 (P0)** — Remove `Licensed & accountable` / “accredited airlines… licensed travel partners”; no licence number, issuer or legal entity exists anywhere.
2. **PROD-02 (P0)** — Live signup collects NID/passport/licence data while Terms and Privacy say “placeholder draft · final legal text pending”. Publish minimum privacy notice or gate the form.
3. **PROD-04 (P1)** — Signup success → “Go to sign in” → login says “not connected yet”; login/forgot forms still accept credentials and POST to a 501.
4. **PROD-03 (P1)** — Consumer copy + “Create account” leads to a travel-agency-only form (Individual = coming soon); Stays/Holidays/Visa sit in primary nav as “coming soon”.
5. **PROD-05 (P1)** — Sample-fare label is a 12.5px suffix on results and a 12px note at y=843 on home (below the 390×844 fold); destination “from” prices are unlabelled.

---

## 1. What already works (evidence)

**Flows (walked at 1440×900 and 390×844, Chromium via Playwright on `localhost:3200`)**

- Home loads hydrated; default `DAC → CXB`, depart `today+14` (2027-01-12); popular-route chip searches in one click.
- One-way `DAC → CXB` → 10 result cards; round-trip → 10 outbound + 6 return, two labelled sections (`Outbound`, `Returning flights`), sticky bar gated until both legs are picked, Continue navigates to `/flights/book`.
- Sort pills (`Cheapest` / `Fastest` / `Best value`) work; airline filter counts (Biman 3, US-Bangla 3, Air Astra 2, Novoair 2) sum to the result count; filter-empty state shows “No flights match these filters” + Reset.
- Selecting a fare stores selection and lands on `/flights/book` with the itinerary; a fresh context on `/flights/book` shows the designed “No flight selected yet” state with CTAs (verified in a new browser context).
- `/flights/search?from=ZZZ…` returns a designed error card (“We could not fetch these flights. Unknown airport code…”) with Try again / Edit search / Start over. Same for `from=to`.
- Auth: signup empty-submit shows the form-level alert + 18 field messages and moves focus to `signup-title`; Individual tab shows “Coming soon” + “Register a travel agency”; login empty-submit shows “Enter the email address you registered with.”; login page displays the `Sign-in is not connected yet` banner driven by `/api/meta` (`loginAvailable:false`).
- 404 returns HTTP 404 with brand, “This page never made it to the gate.” and two CTAs; no footer/nav (deliberate dead-end escape).
- No horizontal overflow on home or signup at 390×844 (`scrollWidth === innerWidth === 390`); home primary CTA sits at y≈794–842 (above the 844px fold, by 2px).
- All 20 routes loaded with exactly one `<h1>`, no broken images; footer legal anchors resolve (`/terms#refunds` exists).

**Honesty already present (keep it)**

- `/flights/book`: “Booking is not connected yet.” banner, disabled `Continue to payment` with title, fare-summary note “Sample fare for this preview build — not a ticket and not charged.” (`src/components/flights/booking-view.tsx:138-142,195-203,231-234`). Verified in `book.jpg`.
- Offers (home + `/offers`), airline strip, Stays/Holidays/Visa, Individual-tab and legal pages all carry visible “sample/coming soon/placeholder” labels.
- `/auth/login` banner (`login-form.tsx:81-87`) and API `/api/meta` exposing `mode` + `loginAvailable` — the right mechanism already exists to drive states.
- FAQ explicitly answers “Is Uddol a live booking platform?” and terms say fares are sample data; no fake reviews, no countdowns, no “secure” badges, no reference-site copy/logos.

**What does not count as working:** the 127.0.0.1 origin. On `http://127.0.0.1:3200` Next 16 blocks `/_next/hmr` as a cross-origin dev resource, no hydration happens (date input empty, buttons dead, `/flights/search` stuck on skeletons). All walks above were on `http://localhost:3200`. See §5.

---

## 2. Findings

| ID | Sev | Title | Evidence | Fix (summary — full text in `findings.json`) | Effort |
|---|---|---|---|---|---|
| PROD-01 | **P0** | Unverifiable `Licensed & accountable` / “accredited airlines… licensed partners” claim | `src/content/home.ts:27-28`; company details “pending” in `src/content/pages.ts:45`; no licence/ATAB/TOAB/entity anywhere (grep); DOM home trust row | Replace with factual process promise; add optional typed proof rows (label/value/issuer/verifiedOn) rendered only when supplied; never claim licence without proof | S |
| PROD-02 | **P0** | Live signup collects NID/passport/licence data under placeholder Terms & Privacy | `signup-form.tsx:112-147` → live `/api/auth/register`; `/api/meta` mode=live; `pages.ts:67,72-82` (“final … pending”, no controller, named processor or retention); `login-form.tsx:169-178` agrees to placeholder terms | Publish minimum privacy notice (entity, data categories, purpose, flybookingbd as processor, transfers, retention, rights, contact); name provider on signup; or gate form behind config/meta flag | M |
| PROD-03 | **P1** | Consumer positioning around an agency-only, mostly “coming soon” product | `home.ts:7-8`; header CTA `Create account` → agency form; `signup-form.tsx:462-464,500-510`; primary nav includes Stays/Holidays/Visa (`site.ts:7-13`) all “coming soon” (`pages.ts:87-103`); `account-view.tsx:32-33` | Position as agency desk: “Agency sign in / Register agency”, explainer under search, move coming-soon verticals to footer or add “Soon” chips, agency wording on /account | M |
| PROD-04 | **P1** | Live signup funnel dead-ends at unavailable sign-in; login/reset forms remain active | `signup-form.tsx:334-345` success CTA `Go to sign in`; `login-form.tsx:81-87` banner but submit enabled → `/api/auth/login` 501; `forgot-password-form.tsx:26` POSTs 501; `account-view.tsx:31-33` promises profile + bookings; DOM: submit not disabled | Success step explains next steps without linking to disabled login; when `loginAvailable=false` disable inputs/submit on login & forgot with reason; trim /account promises | S |
| PROD-05 | **P1** | Sample-fare labelling too quiet where prices are shown | Results only marker: 12.5px `10 of 10 flights · sample fares` (`flight-results.tsx:292-297`); home note 12px at y=843–863/900 (`page.tsx:82-85`, `home.ts:11`); destination `from ৳…` cards unlabelled; `results-oneway.jpg` looks live | `SampleNotice` banner above results/sort/filters incl. mobile first viewport; “sample” chip in price blocks; move home note into/with search card; render when `sampleData` | S |
| PROD-06 | **P1** | “People who pick up the phone” promise vs placeholder support; broken tel link | `home.ts:8,22-24`; invented hours `pages.ts:16`; placeholders `site.ts:45-49`; `contact/page.tsx:31` renders `tel:+8801` from `+880 1XXX-XXXXXX` (DOM verified); footer phone plain text `site-footer.tsx:52`; `account-view.tsx:131-133` says “get in touch with support” with no link | Single `support` content object rendered in footer/contact/FAQ/account/error states; only emit `tel:`/`mailto:` for valid real values; align copy/hours with channels that exist or label planned | S |
| PROD-07 | **P1** | No fare breakdown; multi-traveller totals hide per-person and child pricing | `search-widget.tsx:154` static “Taxes and fees included in every fare”; `booking-view.tsx:226-229` “Taxes & fees: Included” no amount; `catalog.py:207-208` only price/totalPrice; 2 adults+1 child shows `৳12,600 · total for 2 adults, 1 child` (child at 0.75, infant 0.1 invisible, `catalog.py:154`) | Add per-pax fare breakdown + base/taxes/fees to API and UI; card shows per-person + total; book summary itemises; label “sample breakdown” until provider data | M |
| PROD-08 | **P1** | Fare families cosmetic; 0 refundable sample fares; dead `Refundable fares only` filter; no fare rules/baggage detail | `catalog.py:101,184-205`; 8 routes × 5 dates = 450 itineraries, **0 refundable**, `{Saver:265, Smart:185}`; filter yields `0 of 10 flights` (DOM); cards show only `20 kg · Non-refundable`; no change/cancel/cabin-bag/rules | Generate 2–3 fare families per itinerary with baggage/change/refund terms; fix family mapping so Flex/refundable exist; family comparison + fare-details sheet; do **not** fake Student/Umrah until provider exposes fare types | L |
| PROD-09 | **P2** | No fare-per-date strip | No calendar endpoint/UI (`routers/catalog.py:33-46`, `flight-results.tsx`); `SYNTHESIS.md §3` P2; results DOM has no date strip | Add `/api/flights/fare-calendar` (±3 days, same generator, `sampleData`) + 7-chip strip under search summary; click updates `depart` | M |
| PROD-10 | **P2** | No recent searches; filters/sort lost on reload/back | `flight-results.tsx:140-147` state-only; only query in URL (`search-query.ts:16-30`); no recent store (`src/lib`); references all lose filters on reload (`SYNTHESIS.md`) | URL-serialise filters+sort with parse/format helpers; localStorage last 5 searches (no PII) as chips on home with Clear | M |
| PROD-11 | **P2** | Home `from` prices don't match sample inventory | `home.ts:41-44`: 5,600 / 5,100 / 39,000 / 62,000; API min for 2027-01-12: **4,690 / 4,480 / 34,350 / 53,050**; no per-card sample label | Derive from sample API for the default date, or relabel “sample fares from” consistently; add consistency test | S |
| PROD-12 | **P2** | Fabricated scarcity `N seats left` on every sample flight | `catalog.py:206` `rng.randint(2,9)`; `flight-card.tsx:97`; `booking-view.tsx:60`; results show 7/4/4… | Gate seat counts on `availabilitySample`; hide or show “Sample availability” in sample mode | S |
| PROD-13 | **P2** | Past dates accepted, pax silently clamped, 422 errors offer futile retry | `catalog.py:216-241` no past-date check; `depart=2026-01-01` returns 10 flights & renders “Thu, 1 Jan 2026”; `search-query.ts:38-42` clamps adults 0→1; `from=ZZZ` h1 `ZZZ → CXB` with primary “Try again” | Server 422 with field codes (past date, return<depart, unknown airport, pax); client 4xx input-fix state with Edit search primary, retry only for 5xx; friendly invalid-airport heading | M |
| PROD-14 | **P2** | Offers are coupon-shaped but not redeemable; no terms/validity/path | `offers/page.tsx:31,41`; `home.ts:47-69` codes FIRSTLIFT/WEEKENDER/STEADY, “terms to be confirmed”; third card has no code; home “Use it” → `/#search-ticket` (`page.tsx:193-198`); nothing on `/flights/book` | Either single “Offers open with live booking” explainer (no codes) or real offer model `{code, eligibility, validity, terms, redemptionPath}` + disabled promo row on book; drop `Use it` | S |
| PROD-15 | **P2** | Internal placeholder note + provider brand shown to users on auth/FAQ | `src/app/auth/layout.tsx:53` “Sample copy… final wording arrives with your content pack.” visible in desktop auth sidebar; `layout.tsx:8`; `pages.ts:22`; `signup-form.tsx:507-508` name flybookingbd | Remove internal notes from UI (keep in docs / gate by env); replace provider name with configurable “our booking partner”; keep specifics in docs | S |

---

## 3. Quick wins (S effort, no provider dependency)

1. **Content honesty sweep (PROD-01, 05, 06, 11, 12, 15).** Remove the licence claim; strip “pick up the phone” or label as planned; fix `tel:+8801`; delete the internal “content pack” note and `flybookingbd` mentions from customer UI; add the sample banner and per-card sample chips; hide `seats left` in sample mode; align or relabel home `from` prices. These are all copy/content/conditionals in files already centralised (`src/content/*`, `flight-results.tsx`, `flight-card.tsx`, `contact/page.tsx`, `auth/layout.tsx`).
2. **Honest auth states (PROD-04).** Use the existing `/api/meta` `loginAvailable` flag to render login/forgot as disabled-unavailable states and rewrite the signup success step without the `Go to sign in` trap. Mock mode keeps working via the same flag.
3. **Agency framing (PROD-03, first slice).** One-line “For travel agencies” explainer under the home search card, CTA copy on header/account, and a “Soon” chip on Stays/Holidays/Visa in nav/search tabs — no IA rework needed for this first slice.
4. **Offers (PROD-14).** Either relabel as non-redeemable examples and drop the code chips/`Use it`, or hide the section until the real offers pack arrives.
5. **Legal gating decision (PROD-02).** Minimum privacy block or a config flag that pauses live signup. Cheapest safe path is the flag plus a short, accurate notice; the client must supply entity/retention for launch.

---

## 4. Verification steps for the fixes

Run with `http://localhost:3200` (never `127.0.0.1` — see §5). Do not POST live registration/OTP/booking/payment during verification; use backend `mock` mode or the contract-enforcing test upstream for auth flows.

**Static / content**
- `grep -rn "Licensed & accountable\|accredited" src` → 0 matches until proof data exists (PROD-01).
- `grep -rn "content pack\|final wording\|flybookingbd" src/app src/components src/content` → 0 customer-facing matches; render `/auth/signup`, `/auth/login`, `/faq` and assert body text has none (PROD-15).
- `curl -s localhost:8000/api/meta` still returns `{"mode":"live","loginAvailable":false}`; `/auth/login` DOM: banner present, all form inputs + submit disabled, no `POST` fires when clicking submit (PROD-04). With a mock backend (`loginAvailable:true`) the same form is enabled and signs in (regression check).
- `/privacy` contains named controller, processor (flybookingbd/FarhanTrip), retention and rights contact; or `/auth/signup` shows paused state, and no request is sent to `/api/auth/register` (PROD-02).

**Browser / DOM assertions (Playwright, 1440×900 and 390×844)**
- Home: sample note/banner is visible inside the search card and above the fold; every destination price card has a sample marker or is derived + labelled; no “pick up the phone” claim without a real channel; `document.querySelector('a[href^="tel:"]')` is null or matches `/^tel:\+8801\d{9}$/` (PROD-05/06/11).
- Results (`/flights/search?from=DAC&to=CXB&depart=2027-01-15&tripType=one_way&adults=1`): a sample notice appears above the first card at both viewports, readable (`fontSize >= 13`, contrast AA); count line no longer carries the only sample disclosure; no “seats left” text; `Refundable fares only` returns ≥1 result on every tested route/date (PROD-05/08/12).
- Results reload: change sort to Fastest, apply airline + stop filters → URL contains `sort`, `stops`, `airlines`; reload restores identical card order and checked filters; back button restores search (PROD-10).
- Book (`/flights/book` after selecting): summary shows per-passenger lines whose sum equals the displayed total; multi-pax search (2 adults, 1 child) shows per-person from-price on card and itemised total on book; blank context still shows the designed empty state (PROD-07).
- API sweep: loop 8 routes × 5 dates; assert every itinerary has ≥2 fare options, ≥1 refundable option, refundable filter count matches, and no `seatsLeft` visible in UI for sample payloads (PROD-08/12).
- `curl -s 'localhost:8000/api/flights/search?from=DAC&to=CXB&depart=2026-01-01&tripType=one_way&adults=1'` → HTTP 422 with field code; page renders an input-fix state with `Edit search` primary and no `Try again`; `adults=0` returns validation; the from=ZZZ state's heading does not read `ZZZ → CXB` (PROD-13).
- Date strip: 7 chips equal the API minima for those dates; selecting changes URL `depart` and the first card price; horizontal scroll at 390 with no body overflow (PROD-09).
- Recommendations: add these as a `tests/e2e/product-honesty.spec.ts` once the E2E harness exists; keep screenshots for `home`, `results`, `book`, `signup-success`, `login` at both viewports.

---

## 5. Open questions / risks

1. **Who is the customer of this release — travellers, travel agencies, or both?** This determines IA, header CTA, trust copy, nav, and whether `Create account` should exist at all. Current copy addresses travellers while the only live account is an agency licence form. Getting a decision before wave 2 avoids churn in PROD-03.
2. **Is live agency signup intentional while sign-in is unavailable?** If yes, the client needs to accept “users can create an account but not use it yet” and the success step must say so; otherwise gate `/api/auth/register` at the config level until the login endpoint lands (PROD-02/04).
3. **Support reality:** the invented `Sat–Thu 9:00–21:00 BST` hours and “pick up the phone” promise need a client answer. If they cannot operate a phone line at launch, write email-only launch support; if they can, supply number + hours and make them verifiable (PROD-06).
4. **Compliance inputs:** registered entity name/address, trade licence, ATAB/TOAB/IATA membership (if any), privacy contact, retention policy, terms jurisdiction. Without these, PROD-01 and PROD-02 can only be mitigated, not completed.
5. **Provider dependencies:** login endpoint + auth scheme; fare rules/baggage/change-fee data; fare-type (Student/Umrah/Senior) API; individual signup endpoint; real availability (seats). Anything modelled on sample data must carry `sampleData`/`availabilitySample` until the provider contract supplies it — do not guess provider fee semantics (especially child/infant pricing and taxes).
6. **Dev-environment risk (not a product finding):** the README says the app is at `127.0.0.1:3200`, but Next 16.5's dev origin protection blocks `/_next/hmr` there (`Blocked cross-origin request to Next.js dev resource /_next/hmr from "127.0.0.1"` in `.next/dev/logs/next-development.log`). Result: **the page never hydrates on 127.0.0.1** — date input stays empty, buttons are inert, `/flights/search` hangs on skeletons. `localhost:3200` works. QA/DevOps must add `allowedDevOrigins` for `127.0.0.1` or update README/test URLs; otherwise every automated audit that follows the brief will report false “broken app” findings.
7. **Financial expectations risk:** presenting “fares”, “taxes included”, coupon codes and “seats left” without real booking may still read as live to skimming users even with labels. The sample banner and price-block chips (PROD-05) are the mitigation; legal wording (“illustrative sample data, not a booking”) should be part of the privacy/terms content pack.
8. **SEO route pages:** not a code gap yet — route/airline landing pages (`/flights/dhaka-to-coxs-bazar`, `/airlines/biman`) need unique content (schedule, baggage, FAQs, licence/proof) to avoid thin/duplicate templates. Park the template work until the content pack and provider data exist; the SEO agent owns the technical side.

---

## Appendix A — Focused v1.1 scope (own sample inventory, no live pretence)

**Guiding rule:** everything below runs on Uddol's own deterministic sample API, keeps `sampleData: true`, and never claims live inventory, licences, reviews, support lines or payment capability. Items are grouped so each has a testable acceptance criterion.

### A1. Honesty & trust pass — *do first (PROD-01, 02, 04, 05, 06, 15)*
- Remove unverifiable licence/accreditation claims; add typed proof slots that render only when the content pack provides value + issuer + verification date.
- Minimum privacy notice or signup gate; name the registration provider; make signup state explicit (“registration live; sign-in not yet available”).
- Honest auth states driven by `/api/meta`: disabled login/forgot when unavailable; success step without a dead CTA; account copy without bookings promise.
- `SampleNotice` banner on results + price chips on home; support content block in footer/contact/FAQ/account; valid-only `tel:`/`mailto:`; remove internal notes/provider brand from UI.
- **Acceptance:** the PROD checks in §4 pass; a first-time user sees who the product is for, what is live, and that fares are sample before the first price; no P0/P1 claims are backable-untested.

### A2. Fare clarity & fare families on sample data — *v1.1 centrepiece (PROD-07, 08)*
- API returns per-pax breakdown and 2–3 fare families per itinerary with baggage (cabin + checked), change fee, refundability and plain-language rules; fix sample generator so Flex/refundable exist; refundable filter works.
- Results: per-person from-price + total; `Fare details` expandable; family comparison on `/flights/book`; itemised summary with sample label.
- **Acceptance:** every search returns ≥2 families and ≥1 refundable option on every route/date; filter counts match; totals reconcile; a user can state the baggage, change and refund rules of the selected fare without leaving the booking page. **Do not** add Student/Umrah/Senior labels — deferred to provider fare types.

### A3. Conversion patterns — *sample-native (PROD-09, 10)*
- Fare-per-date strip (±3 days, live-linked to URL `depart`), recent searches (localStorage, max 5, no PII, Clear), filters/sort serialised in URL.
- **Acceptance:** strip prices equal API minima; selection refetches and updates URL; reload/back restores filters/sort; recent chips replay a search; keyboard and 390px behaviour verified.

### A4. Search edges & pricing consistency (PROD-11, 12, 13, 14)
- Server-side date/pax/airport validation with field codes; 4xx vs 5xx error-state split; friendly invalid-airport heading.
- Home `from` prices derived from sample API (or consistently labelled); hide/label `seats left`; offers reduced to non-redeemable explainer or real structured offers.
- **Acceptance:** past-date URL is an input-fix state; adults=0 validates; home price equals min API fare for the stated date; no sample seat-count urgency; offers never show an unusable code.

### A5. Audience/IA decision (PROD-03)
- Apply the client's answer on agency-first vs traveller-first: header/account CTA wording, one-line explanation, nav “Soon” chips or move coming-soon verticals to footer.
- **Acceptance:** at 1440/390 a 5-second test identifies who accounts are for and which products are live; no unmarked “coming soon” primary nav destination.

### Explicitly waits for the provider (do not fake)
- Real flight search, fare rules/URLs from airlines, taxes/fees, seat availability.
- Login + session/auth scheme, password reset, booking, payment, ticketing, cancellation/refund, bookings history on `/account`.
- Individual traveller accounts (needs provider endpoint/field policy).
- Student / Umrah / Senior fare types (needs provider fare-type API; show nothing until then).
- Multi-city search; Stays/Holidays/Visa transactions and inventory.
- Any “live”, “secure payment”, “instant confirmation” or licence/accreditation claim.

### Explicitly waits for the content/legal pack
- Brand confirmation (Uddol is a working name), company entity/address, licence/ATAB/TOAB/IATA details, support channels + hours, real terms/privacy, offer rules, final copy/media, route/airline SEO page content, real reviews/testimonials (only if genuine and verifiable).

### Success definition for v1.1 (product)
A stranger lands on the home page and, before entering any personal data, can tell: (1) Uddol is a Bangladesh travel platform currently building flights with sample fares, (2) who accounts are for and which services are live, (3) that no price is bookable yet, (4) how to get help. In the flight flow they get a coherent sample fare picture — per-person price, families, baggage/rules, date-by-date comparison — with no dead filters, no fake scarcity, no dead-end sign-in, and no claim that cannot be backed in writing.
