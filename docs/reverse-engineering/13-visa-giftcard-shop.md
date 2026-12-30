# 13 — Visa, gift card, shop and corporate ancillaries (live teardown)

## Scope & method

Anonymous, public-only capture of GoZayaan, ShareTrip, FirstTrip, TakeoffBD and FlyGhuri on **30 Dec 2026, 22:50–23:20 +06**, plus Uddol source reads. No account, login, personal data, application, contact form, gift-card purchase or payment was submitted; forms were inspected to the submit/login/payment gate. Playwright-core + `/usr/sbin/chromium` (headless, one browser, 1440×900), **26 page loads** plus `curl` status/API probes. Raw JSON/API bodies, scripts and JPEGs are in `docs/reverse-engineering/13-visa-giftcard-shop/{raw,shots,scripts}` (gitignored). Prior reports were context only.

## Functional spec (visa flow, gift card/shop, extras)

### GoZayaan — visa (`/visa`)

- `/visa` is a standalone landing, distinct from the home widget tab `/?search=visa` (which only rewrites the query — prior). A Vue country selector (`#visa-country`) offers **5 destinations** from `GET /api/visa/country_list`: Sri Lanka, China, Thailand, Malaysia, Singapore. Default **Thailand**; choosing another swaps all copy on the same URL.
- **Thailand:** “Thailand Visa”, **Visa Required**; Visa Details = **Tourist – Single Entry**, stay **up to 30 days**, validity **90 days**, processing **21 days**. Screen says `REQUIRED (5)` but only four required items render — a count/content mismatch. Occupation tabs: Job Holder, Business Owner, Other, Student, Retired.
- **Documents (Job Holder):** required — Passport (≥6 months validity); Photographs (last 3 months, no glasses, white background, visible ears, JPEG/PNG, 600×750–4000×5000 px, 50 KB–10 MB); Bank Statement (6 months, min BDT 80,000/applicant, BDT 160,000 family); No Objection Certificate (description shown is “Bank Solvency Certificate”). Optional (5) — visiting card, organisation ID, occupational verification, marriage certificate (notarised English translation if spouse not named), old passport/previous visas with entry-exit stamps.
- **Apply state:** “Processed by our visa partner **Propellus**” — fill application on the Propellus site → pay on GoZayaan → track in My Bookings. Button is **“Sign In to Apply”**; clicking anonymously showed no visible change. No application form or upload exists on GoZayaan; it is a sign-in-gated partner hand-off.

### GoZayaan — gift card (`/giftcard`) and corporate

- **Gift cards:** “Choose a Gift Card”; **8 designs** (Best Regards, Eid Mubarak, 6 more) as clickable tiles. Clicking Best Regards opens **`/giftcard/booking/74`**.
- **Booking page:** “Complete Booking to Earn **20 points**”; summary defaults **BDT 500 × 1**, Sub-Total **BDT 500**, **Convenience Charge BDT 11**, **You Pay BDT 511**. Form: amount, quantity, **Who is it for?** (myself / someone else), background, coupon, message, **Review Details**; “someone else” reveals recipient fields (not captured). Card API (id 74): title Best Regards, description, coupon prefix **GC**, currency **BDT**, **min 500 / max 100,000**, expiry **365 days**, category BEST_REGARDS.
- **Corporate:** footer “Corporate Solutions” → `/corporatesolutions`, a **GoZayaan PRO** marketing page (“Future-Proof Your Corporate Travel”; “Trusted by 200+ companies”; cut costs up to 15%): audience, four benefit blocks, a savings estimator (monthly spend; employee band 11–50 → “30,00,000+” annual savings, “100+ hrs”), testimonials, **Book a Free Demo**. Demo DOM: name, company, work email, phone, amount, five checkboxes, message, optional file, Submit.
- **Corporate portal:** `corporate.gozayaan.com` redirects to `/login` (“Welcome to GoZayaan Corporate! 👋 … Please sign-in”): email, password, Forgot Password, Sign in.

### ShareTrip — visa (`/visa`, guide, transit, on-arrival)

- Header **Visa** menu: Visa Application `/visa`, Visa Guide `/visa-guide`, Transit Visa `/transit-visa`, On Arrival `/on-arrival-visa`.
- `/visa` reuses the home shell with the **Visa tab** active in the 12-tab service widget. Search fields: **Country** (default TH; 5 options TH, SG, US, AE, GB via `/api/v1/visa/country/search?keyword=`), **entry/exit dates** (default today+`visaPrepMinDays` to +30 days: 11 Jan → 10 Feb 2027), **Travellers** 01, **nationality** Bangladeshi. Search pushes `/visa-details?visaCountryCode=…&entryDate=…&exitDate=…&nationality=BD&destinationCountry=Thailand&travellers=1`. Prep minimums: TH 12, SG 10, AE 7, GB 30, US 300 days.
- **`/visa-details`:** “Tourist Visa Only”, “Visa Required”, currency THB, local time GMT+7; required-document checklists by occupation (Job Holder, Businessman, Govt Job Holder, Doctor, Advocate/Lawyer…); FAQ; **Select Offer**; **REQUEST NOW** → `/visa/custom-request?destination=Thailand&countryCode=…`. Product API: **“E visa (Thailand)”**, E-Visa, currency BDT, **visa fee 5,325**, **processing fee 675**, cancel charge 675, max stay 30 days, validity 90 days, prep 12 days; `requiredDocs` structured per applicant type. Client exposes traveller/payment steps and `/v1/visa/booking/{upload,retryPayment,history,detail,cancel}`; booking is login-gated.
- **`/visa/custom-request`:** “Request a Custom Visa Service”. Fields: **Preferred Destination*** (country autocomplete, prefilled), **When do you want to go?*** (date picker), **First Name***, **Last name***, **Phone Number*** with country code (+880, placeholder `01812-345678`), **Email***, **Requirements*** (textarea), **Submit Request**.
- **`/visa-guide`** (and `/visa-guide/<Country>`): from `GET /api/v1/visa/visa-guide?name=Thailand` — timezone, `1 USD = 35.88 THB`, telephone code, bank hours, embassy address, requirement HTML by applicant type, **Visa Fee BDT 6,000 (non-refundable)**, processing 30–45 days, validity 3 months single entry, TDAC note. CTA → custom request.
- **`/transit-visa`** and **`/on-arrival-visa`** are static guides, no application form. Transit: 15 countries, fees (Australia free; Canada 40 SGD; Japan 700 JPY; NZ 12 NZD; Schengen 80 EUR; Singapore/US free), docs, FAQ, guide links. On-arrival: visa-free, VoA (Nepal, Maldives, Bhutan, Timor Leste), eTA (Kenya, Uganda, Rwanda, Sri Lanka), prerequisite cases (Mexico, Georgia, Saudi Arabia, Egypt, Türkiye, Morocco, Qatar); API `/api/v1/visa/on-arrival`.

### ShareTrip — shop (`/shop`) and gift card (`/gift-card`)

- **Shop:** marketplace, not flights. Search, **8 categories** (Electronics & Home Appliance, Mobile & Gadgets, Footwear, Fashion, Home & Lifestyle, Groceries & Essentials, Computer & Accessories, All Categories), top brands, Top Selling Products, New Arrivals. URLs: `/shop/product/<slug>/details?itemId=<uuid>&companyId=<uuid>`, `/shop/brand/<slug>/<uuid>`, `/shop/category/<uuid>`, `/shop/cart`, `/shop/checkout`; product/brand/category are Next.js RSC pages (`?_rsc=`).
- **Product detail** (Hisense 1.5-ton AC, seller **Silver Electronics**): title, **৳45,818** (struck **৳73,900**), **৳44,318** coupon price; features/specs; quantity stepper; **Add to Cart** / **Buy Now**; delivery — Inside Dhaka **৳650**, Outside **৳2,300**, 5 working days / 5–9 working days.
- Anonymous **Add to Cart works**: no login modal, header cart count became 1. “Buy Now” adds then pushes `/shop/checkout`; `/shop/checkout` is in the bundle’s protected-route list; cart has **Proceed to Checkout** and “Apply coupon upon checkout”. Checkout was not loaded.
- **Gift cards:** **9 designs** from `GET /api/v1/gift-card/list`: Experience Better, Eid Mubarak, Happy New Year, Birthday, Anniversary, Wedding, Best Wishes, Friendship, Christmas.
- Terms per tile: Flight/Hotel/Shop only; shortfall paid by client, leftover forfeited; non-exchangeable/refundable, no cash; single transaction, no other discounts; redeem at **Payment Options → Redeem Gift Card → enter coupon**; voucher validity **6 months**, flight travel period **12 months**; 13-question FAQ (collapsed).
- Selecting a design while logged out opens **“Please Sign in — You need to Sign in first to continue”**: Google, Facebook, email + password, Forgot Password, Sign In, Sign Up. `gift-card-details/[slug]` and purchase are login-gated; amounts/recipient fields not reachable anonymously.
- **Other menu:** Others groups Company, Travel Services, Transport (Bus/Train/Ferries → `sharetrip.12go.asia`) and Explore (SkyTrip, Stellar Card, ST Pay, ST-Ads, CSR); `/holiday` and other widget tabs were not torn down.

### FirstTrip — `/visa`

- `/visa` is a real landing (“Visa Application & Travel Visa Processing from Bangladesh”) with standard home sections. The **Visa tab** shows **“Pick a Country”** with **30 countries** from `GET visa-web/api/v1/visa-country/search` (Singapore, Thailand, Malaysia, China, Sri Lanka, Turkey, Japan, Saudi Arabia, UK, US, Canada, Australia and EU/Schengen states). Selecting a country routes to **`/visa/<countryId>`**.
- **`/visa/<id>`:** “Visa Requirements for Thailand”, tabs **All / Tourist Visa**; card: **Thailand Visa — Tourist Visa, E-Visa, Single Entry**, processing **45 Working Days**, validity **90 Days From Issue**, max stay **60 Days From Entry**, “Visa Issuance Rights Reserved By The Embassy”, **Visa Fee BDT 5,305 + Service charge BDT 695 per person**; **Select** / **View Details**; **Track your Visa Status** search; five FAQ accordions. Select → **`/visa/service-request/<serviceId>`**.
- **Service request:** three labelled steps — **1. Visa Selection, 2. Visa Booking, 3. Confirmation**. Header “Visa request Form”; Thailand Visa / Single Entry / E-Visa / Tourist Visa. **Contact Information:** Contact Name*, country code (+880) + Mobile Number*, Email Address*, Departure Date*, Number of Travellers stepper, message textarea; terms checkbox; **Submit**. Price summary: Visa Fee ×1 **5,305**, Firsttrip Processing Fee ×1 **695**, **Total Payable 6,000 BDT**.

### TakeoffBD `/visa` and FlyGhuri

- **TakeoffBD:** 200, title “Takeoff | Flights”; header Flight/Promotions/Business Class, hero “It's Time to Take Off / Explore The World”, offers carousel, footer. Only a **“Pick a Country”** label appears — no country list, cards or results after 6 s. Unfinished stub (prior: flight hero).
- **FlyGhuri:** `/visa` is **HTTP 404**. `/hotel` is 200 with “Hotel Bookings”, **“Feature Under Development”**, “This service is coming soon…”, Flight/Hotel tabs and home sections. Same 404/placeholder as prior.

## Network/API observations

| Site | Endpoint | Use |
|---|---|---|
| GoZayaan | `GET production.gozayaan.com/api/visa/country_list` | 5 visa countries |
| GoZayaan | `GET /api/gift_card/cards/74/`; `/api/gift_card/thumbnails/?category=BEST_REGARDS` | card detail, min/max, expiry |
| ShareTrip | `GET api.sharetrip.net/api/v1/visa/country/search?keyword=` | visa country options |
| ShareTrip | `GET /api/v1/visa/search?visaCountryCode=…&entryDate=…&exitDate=…&nationality=BD&destinationCountry=…&travellers=1` | product + docs + FAQ |
| ShareTrip | `GET /api/v1/visa/visa-guide?name=Thailand`; `/api/v1/visa/on-arrival`; `/api/v1/country` | guides, dial codes |
| ShareTrip | `/v1/visa/booking/{upload,retryPayment,history,detail,cancel}` | in bundle, not called |
| ShareTrip | `GET /api/v1/lifestyle/shop/{top-selling-brands,global-categories,items/top-selling-products}`; `/items/reviews` | shop data |
| ShareTrip | `GET /api/v1/gift-card/list`; `/v1/gift-card/booking*` | designs; purchase endpoints |
| FirstTrip | `GET visa-web/api/v1/visa-country/search` (401 then 200) | 30 visa countries |

ShareTrip uses `{code:"SUCCESS", message, response, traceId}`; shop/guide pages emit many `?_rsc=` prefetches. FirstTrip repeats its known first-request 401 then retry 200.

## Uddol comparison (/visa placeholder, file refs)

| Area | Live reference | Uddol today | Gap |
|---|---|---|---|
| Visa landing | GZ: 5-country selector, occupation docs, Propellus hand-off; ST: 5-country search, dates/nationality, products, tracking; FT: 30 countries → list → request form; Takeoff stub | `/visa` renders `<VerticalPlaceholder info={verticals.visa} />` (`src/app/(site)/visa/page.tsx:5-9`); “not open yet” copy (`src/content/pages.ts:111-115`); generic notes/CTAs (`src/components/vertical-placeholder.tsx`) | Static coming-soon page; no country data, docs, fees, search, application or tracking |
| Nav | Visa menu Application/Guide/Transit/On-Arrival (ST); Corporate Solutions (GZ); Shop/Gift Card (ST) | Visa is `soon:true` with “Soon” chip (`src/content/site.ts:22-28`, `src/components/site-header.tsx:66-…`); footer Visa link (`site.ts:51`); no Gift Card/Shop/Corporate | Placeholder nav only |
| Search vertical | GZ tab → `?search=visa`; ST 12 real tabs; FT 5 service tabs | 4 tabs; Visa tab renders “Coming soon” panel + “Peek at Visa” (`src/components/search/search-widget.tsx:27-32,463-479`) | No visa fields |
| Shop/gift/corporate | ST marketplace + gift designs + login-gated purchase; GZ gift-card booking; GZ PRO page | No routes, nav or content | Entire ancillary commerce absent |
| Backend | Tables/endpoints above | `/api/auth/{register,verify-otp}`; `/api/catalog/{airports,airlines}`; `/api/flights/search`; `/api/meta` only login/reset (`backend/app/main.py:362`) | No visa/shop/gift models |

## FastAPI/backend implications

| Pri | Requirement | Backend/data implication |
|---|---|---|
| P0 | Choose visa model | Either **content + lead** (GZ/ST: country, visa type, stay/validity/processing, docs per occupation, fees, FAQ, CTA) or **transactional application** (FT/ST: product, traveller, upload, payment, status). Start read-only. |
| P0 | Visa content API | `GET /api/catalog/visa/countries`, `/countries/{code}`: `code, name, requirement, visa_type, entry_type, stay_days, validity_days, processing_days, fee_bdt, service_fee_bdt, currency, docs[{applicant_type, required[], optional[]}], faq[]`, plus `apply_mode: partner|request|booking`. Add `/api/meta` flags `visa`, `visaBooking`, `visaGuide`. |
| P0 | Visa request form | `POST /api/visa/requests` (destination, travel date, first/last name, phone+country code, email, requirements, consent). Server validation: required fields, email, phone regex by dial code, date not past, length caps; rate limit/attempt guard/honeypot; queue or email. Never expose provider credentials. |
| P1 | Visa guides/transit/on-arrival | Static/SEO records (`GET /api/catalog/visa/guides`, `/guides/{country}`) and table data; no form. |
| P1 | Visa booking/tracking (with provider) | Auth-bound flow: search → product/offer (`productCode`, fees, validity, max stay, `requiredDocs`) → traveller/passport/photo upload (JPEG/PNG, 600×750–4000×5000 px, 50 KB–10 MB) → payment → states `pending|paid|confirm|cancelled`, history detail. Partner hand-off needs signed return URL, idempotency and webhook/poll reconciliation. |
| P1 | Gift-card catalogue/order | `GET /api/catalog/gift-cards` (code, name, message, images, gradient, currency, min 500, max 100,000, expiry days, coupon prefix). Order: amount, quantity, recipient mode, recipient name/email/phone/message, background, coupon; total = amount + convenience fee; `POST /api/gift-cards/orders` auth-required; payment callback issues GC codes with balance/expiry. |
| P1 | Shop (only if in scope) | Marketplace model: `categories`, `brands`, `products` (itemId, companyId, price, unit price, discount, coupon price, images, features, specs, stock), `orders`, `reviews`; delivery zones (Inside 650/Outside 2,300 BDT), cart, checkout, seller details. |
| P2 | Corporate page/demo | GoZayaan PRO-style landing + `POST /api/corporate/demo-requests` (name, company, work email, phone, spend band, checkboxes, message/file). Corporate portal is a separate authenticated app; don’t fake it. |
| P2 | Gift-card redemption | Add `giftCard` redemption at flight checkout (code → balance → apply), partial use/forfeit ledger, one-transaction rule if matching ST terms. |

## Evidence, limits & open questions

**Evidence:** `raw/` holds per-page JSON and API bodies (`gz-*`, `st-*`, `ft-*`, `other-sites-*`), `shots/` the visual checkpoints, `scripts/` the probes. Uddol checks were source reads only.

**Limits:** ShareTrip visa Search click did not navigate in headless (handler and direct URL verified). ShareTrip gift-card details is behind sign-in; recipient/amount fields unobserved. ShareTrip `/shop/checkout` was not loaded (protected; budget) — only Add-to-Cart and route/button evidence. GoZayaan visa Apply showed no dialog; partner hand-off is inferred from copy. GoZayaan gift “someone else” fields and demo-form labels were not expanded. FirstTrip request, ShareTrip custom request and gift purchases were not submitted.

**Open questions:** Which visa model is in scope for launch — guide, lead request, or paid application/status? Is Uddol agency-only or also retail for gift cards/shop? Gift cards: fixed denominations or open amount (500–100,000)? Who issues/fulfils them and what expiry/redemption terms apply? Is shop curated or a marketplace? Is corporate a landing + demo form or a real multi-user portal?
