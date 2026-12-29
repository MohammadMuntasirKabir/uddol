# 01 — GoZayaan homepage + site shell (desktop & mobile)

Scope: public homepage `https://gozayaan.com/?search=flight`, its header/menu/footer, all four hero
search tabs, the homepage content rows, auth entry pages, and the public network calls those pages make.
Captured **2026-12-29** (UTC) from Dhaka-exit-less Linux/Chromium 159, 1440×900 and 390×844. Read-only:
no sign-up/login, no OTP, no booking, no payment, no credentials.

---

## 1. Snapshot

| Item | Value |
|---|---|
| Primary URLs visited | `https://gozayaan.com/?search=flight` (also `/?search=hotel|tour|visa` via tabs); `/account/signin`; `/account/signup`; `/account/forgot-password`; anonymous result landings `/flight/list?...`, `/hotel/list?...`, `/tour/list?...`, `/visa?country=SG` |
| Method | Playwright (Playwright-core, `/usr/sbin/chromium`, headless) for rendered DOM/computed styles/interactions; `curl` for static HTML, `__NUXT__` config and public JSON endpoints |
| Pages loaded (approx.) | ~20–24 document loads + one anonymous flight search; well under the 60-load budget, ~1 req/s on direct API pulls |
| Timestamp | 2026-12-29, ~14:16–14:45 UTC |
| Stack observed | **Nuxt 2 SSR SPA** (`window.__NUXT__`, `/_nuxt/*.js`, Vue 2 scoped `data-v-*` CSS), BootstrapVue modals (`__BVID__*` ids), Font Awesome 5.15.4, jQuery 3.3.1 loaded from config, bKash checkout script referenced in config. Behind **Cloudflare** (`cf-ray`, `cf-cache-status: DYNAMIC`) + **Kong 3.6.1** (`x-kong-request-id`, `via: kong/3.6.1`). |
| Public runtime config in `__NUXT__` | `apiBaseURL=https://production.gozayaan.com/api/`, `apiContentUrl=https://admin-api-prod.gozayaan.com/api/v1-en/`, `hotelServiceUrl=https://hotel-prod.gozayaan.com/api/`, `searchBaseURL=https://search.gozayaan.com/`, `regions:["BD"]`, `appMode:"PROD"`, `corporateUrl=https://corporate.gozayaan.com/`; also Datadog client token, Segment key (`H7os…`), ad/analytics ids (not reproduced here; full config in `data/nuxt_config_raw.txt`). |
| Third-party widgets | Ascend web-chat (`fastcom.ascendai.site/app/api/web-chat/a1c0ed96-…/config|messages`), VMax ad SDK (`*.vmax.com`), Google Analytics/Ads/GTM, Meta Pixel, Datadog RUM, Google Identity Services (mobile one-tap sheet). |
| Homepage weight | Desktop `scrollHeight` **2615 px**, 8 blocks: hero (650) · how-to carousel (133) · campaign banner (171) · Hot Deals (287) · Special Offers (441) · featured-ad strip (150) · footer (427); mobile `scrollHeight` **3449 px** (stacks, hero 850 px, top app-install banner). |

Evidence: `data/scan-desktop.json`, `data/dom-tree.json`, `data/header-misc.json`, `data/positions-desktop.json`,
`data/nuxt_config_raw.txt`, `data/home.html`.

---

## 2. Visual identity

**What makes it recognisable:** deep indigo navy `#00026E` + saturated yellow `#FDCC02`, a soft "bird"
glyph before a lowercase `gozayaan` wordmark, a full-bleed aerial tropical-island hero photo (no dark overlay),
one big white search card floating over it with a separate tab strip perched above the card, and a
dark-navy footer. Everything else is white cards / pale blue-grey canvas, pill tabs, 10–20 px radii.

### Palette (computed, from `data/visual-identity.json`)

| Token | Hex / rgb | Where used |
|---|---|---|
| Brand navy | `#00026E` / rgb(0,2,110) | logo, headings, body-strong text, primary buttons, footer background, support/sign-in icons |
| Secondary blue (logo gradient end) | `#1D4DA2` | logo gradients `#01026E → #1D4DA2` (bird left→right; wordmark reversed) |
| Accent yellow | `#FDCC02` / rgb(253,204,2) | **Search** button, **Learn More** buttons, active tab underline, cookie CTA |
| Tint blue | `#ECF3FE` | rest-state pill tabs, promo-code chip |
| Page background | `#EBF0F4` | body between sections |
| Body grey | `#6E6B7B` / rgb(110,107,123) | default text |
| Dark card text | `#22292F` | promo subtext |
| Slate labels | `#3A4856`, `#546378`, `#5D6974`, `#022738` | secondary labels, icons |
| Input border | `#DBDDE0` | search field boxes |
| Extra blue | `#118CBE` | one-off (icon/chart accent) |

Header/footer state colours: header `transparent` over hero → on scroll `.default`: `#FFFFFF` background,
shadow `rgba(51,65,80,.08) 0 1px 3px 0`; footer `#00026E` with white text.

### Typography

- **Body / UI:** `"Avenir Next", Helvetica, Arial, serif` — 14 px/22 px, weight 400.
- **Headings, forms, buttons:** `Gilroy, Helvetica, Arial, serif` — loaded weights 400/500/600/700
  (300/800/900 available). Section heading **24 px/30 px 600**, card title **18 px/22 px 600**,
  field value **18 px/24 px 700**, field label **12 px/14 px**.
- **Icons:** Font Awesome 5 Free/Brands 5.15.4 (cdnjs) + custom `icon-*` font for logo-adjacent icons
  (`icon-close`, `icon-plus-circle`, `icon-remove-circle`, payment icons).
- Font CSS: `https://cdn.gozayaan.com/fonts/stylesheet-v1.0.0.css`; base CSS
  `https://cdn.gozayaan.com/css/base-v1.1.0.css`.

### Radii, shadows, buttons (exact)

| Element | Radius | Shadow / other |
|---|---|---|
| Search card `#searchbar` | **20 px** | `rgba(24,33,77,.05) 0 20px 100px 10px`; padding `50px 30px 40px` |
| Tab strip `.search-type` | 10 px | `rgba(0,117,255,.09) 0 4px 10px 0`; padding `0 60px` |
| Input boxes `.box` | 10 px | 1 px solid `#DBDDE0`; padding `8px 15px` |
| Search button `.search-btn` | 10 px | yellow `#FDCC02`, navy text, Gilroy 18 px/700, padding `15px 50px`, protrudes below card |
| Deal card `.promotion-content` | 5 px | `rgba(0,0,0,.04) 0 10px 10px 3px`; padding 12 px |
| `Learn More` `.brand-btn` | 8 px | yellow bg, navy text, 14 px/600, padding `12px 15px`, `fa-arrow-up` icon |
| Code chip `.code-wrapper` | 4 px | `#ECF3FE` bg, padding `4px 10px` |
| Header buttons (Sign In) | 5 px | navy bg, white 14 px/600, padding `11px 21px` |
| Promo tab pills | 100 px | `#ECF3FE` bg, padding `0 20px`; active has yellow underline (desktop) |
| Popover / dropdown | — | `rgb(75,88,101) 0 0 10px -4px` |

### Logo

Inline SVG, **130 × 40** (`viewBox 0 0 130 42`), 2 paths: stylised angular bird/hummingbird mark
(left) + custom lowercase wordmark `gozayaan`; both filled with linear gradients
`#01026E → #1D4DA2`; no tagline. Favicons `/gz-favicon.svg`, `/gz-favicon.png`.
(Full path data in `data/headerHTML.html` — do **not** copy.)

### Layout & motif

- Bootstrap-like container **1140 px** (custom; `padding: 0 14px`) inside 1440 viewport.
- Hero: 650 px, full-bleed photo `https://ik.imagekit.io/w13m3d3rhif/web/homepage/homepage-background.jpg?tr=f-auto,pr-true`
  (drone shot of a green island in turquoise sea; no scrim).
- Search card starts at y≈200, tabs sit 80 px below the header; sections are centred carousels with
  circular white arrow buttons (`.arrow.right`, 30 px) overlapping the right edge.
- Mobile: app-install bar first, then white header; search inputs stack 2-across (From/To), then
  date row (2-up), then traveller, then full-width yellow Search; hero height 850 px.

Screens: `screens/01-desktop-home-top.png`, `screens/10-mobile-home.png`,
`data/visual-identity.json`, `data/styles.json`.

---

## 3. Information architecture

### Desktop header (sticky, 80 px)

| Zone | Items | Behaviour |
|---|---|---|
| Brand | logo → `/` | SVG 130×40 |
| Center nav `.brand-nav` | **Flight** `/?search=flight`, **Hotel** `/?search=hotel`, **Tour** `/?search=tour`, **Visa** `/?search=visa`, **Gift Card** `/giftcard` | Hidden while header is `transparent` at scroll 0; labels appear when header gains `.default` (white) on scroll (computed `navDisplay:flex`, links render only in default state; screenshot `screens/raw/d-scrolled.png`). Each nav item = icon over label. |
| Utility `.user-auth` | **Support** (headset icon + text, button) · **Sign In** (navy button) · **Hamburger** (button) | Support click while anonymous → `/account/signin`; Sign In → `/account/signin`; hamburger opens the drawer `.menu-container` |

### Drawer menu (`.menu-wrapper`, desktop panel 292 px tall, mobile full-height 844 px)

| Section | Links |
|---|---|
| **Travel** | Flight `/?search=flight`, Hotel `/?search=hotel`, Tour `/?search=tour`, Visa `/?search=visa` |
| **Extras** | Gift Card `/giftcard`; Corporate Solutions `/corporatesolutions` (`target=_blank`) |
| **Rewards** | Club Limitless `/club-limitless` |
| Status card | "Hello, Traveler" / "Get exclusive deals & plan your trips!" / **Sign In** button (`.btn-secondary`) |

Mobile header: logo, Support icon (no label), Sign In, hamburger; above it a dark-navy
**app-install banner** (`GoZayaan` / "Get the app for a smoother experience" / yellow pill "Use App" →
`https://gozayaan.go.link/hT5NR`, dismissible via `.icon-close`).

### Footer (`#footer`, `#00026E`, 427 px desktop)

Four columns: **Discover** (8 links: Home `/`, Terms `/terms`, Talent & Culture `/talent`, About Us `/about-us`,
Refund Policy `/refund-policy`, EMI Policy `/emi-policy`, Privacy Policy `/privacy-policy`, Corporate Solutions
`/corporatesolutions`) · **Payment Methods** (11 icons: Visa, Amex, Mastercard, UnionPay, Diners, DBBL,
TapTap/TakaPay, bKash, Nagad, Upay, Tap) · **Need Help ?** ("We're here for you 24/7! Reach out to us through
Messenger or call anytime, day or night…" + **Experience Center** → `/experience-centers`) · **Contact**
(`info@gozayaan.com`, `+88 09678 332211`, Facebook / YouTube / Instagram icons). Bottom line:
"© Copyright GoZayaan Ltd.".

**Trust / licence info:** none. No IATA / ATAB / TOAB / licence number, registration or trust badges in the
homepage DOM or footer (searched body text). Only Terms/Privacy/Refund/EMI links, contact details and payment marks.

### URL map (homepage + shell, observed)

| Route | Notes |
|---|---|
| `/` | home (tab state via `?search=flight|hotel|tour|visa`) |
| `/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-03` | flight results |
| `/hotel/list?checkin=2027-01-03&checkout=2027-01-04&search=&location=529185&rooms=1,2,0&child_ages=` | hotel results (city id 529185 = Cox's Bazar) |
| `/tour/list?location=3` | tour listing (Cox's Bazar id 3) |
| `/visa?country=SG` | visa landing |
| `/giftcard`, `/corporatesolutions`, `/club-limitless`, `/experience-centers`, `/terms`, `/talent`, `/about-us`, `/refund-policy`, `/emi-policy`, `/privacy-policy` | shell/footer |
| `/campaign/id/{id}` (target `_blank`), `/offer/id/{id}` (target `_blank`) | Hot Deals / Special Offers detail |
| `/account/signin`, `/account/signup`, `/account/forgot-password` | auth |
| `https://gozayaan.go.link/hT5NR` | app deep link (mobile banner) |

Hidden-but-in-DOM blocks (`display:none`, not rendered on BD homepage):
"Popular Hotels" (10 hotels: Dream Square Resort Gazipur, Bhawal Resort & Spa, Paragon Hotel & Resort,
Grand Sultan Tea Resort & Golf, Hotel Noorjahan Grand, Hotel The Cox Today, Ramada by Wyndham Cox's Bazar,
Baywatch Cox's Bazar, Green Nature Resort and Suites, DERA Resort & Spa), "Popular Destinations"
(Cox's Bazar, Sajek, Dhaka, Sylhet) and "Popular Tours" (4 items: Aquaholic Tourist Caravan, Parasailing at
FunFest Beach Sajek, Radiant Fish World, Fly Dining Experience at Cox's Bazar) — `data/hiddenPopular.json`.

---

## 4. Feature inventory

| Feature | Where | Behaviour | Notes |
|---|---|---|---|
| Hero service tabs | `#searchbar .search-type-tab` | Flight / Hotel / Tour / Visa switch the form in place; active tab navy text + yellow underline; icon + label; strip overhangs card | Default tab = Flight |
| Flight trip type | `.flight-type-wrapper` radios | One Way (default) / Round Way / Multi City | Round Way fills Return Date default `04 Jan'27`; Multi City clones From/To/Departure rows and adds add/remove control |
| From / To airport picker | `.box.location.from|to` | Click opens `.suggestion-dropdown` with search input (`#search-input`, placeholder "Type to search"), close ✕, clear ×, and suggestion list | Default list = **8 airports**: DAC (Hazrat Shahjalal Intl, Dhaka), CXB (Cox's Bazar), JSR (Jessore), CGP (Shah Amanat Intl, Chittagong), SPD (Saidpur), ZYL (Osmani Intl, Sylhet), LHR (London Heathrow), JFK (New York JFK). Item: title "Airport Name, CODE" + subtitle "City, Country". Typing filters via `search.gozayaan.com/airport/suggestion/v1/?region=BD&q=…` (e.g. "syl" → ZYL city group + GWT + UTS + SCE). Swap circular button flips From/To. |
| Date picker | `.box.date.depart|return` | Popup `.datepicker.flight-datepicker.center`, title "Select journey date", **dual-month** (Jan + Feb 2027), 7-column grid Su-Sa, disabled past days, **per-day lowest fare** under each day (`4.8K` green `.sub-text.highlighted-text`), footer "Fare is indicative" + "From BDT 4,849 / Per Adult", prev/next chevrons (`.navigate-month`), mobile "Done" button | Fares fetched from `POST /api/flight/trip-wise-min-fare/` (see §7). No manual fare-type selector on home. |
| Traveller / Class popover | `.box.traveler` → `#guestPicker` | "Edit Traveler"; steppers for Adult (12+), Children (2–11), Infant (below 2) with +/− (`data-testid=add-button/remove-button`); class radios **Economy / Business**; Done button | Summary: "1 Traveler / Economy"; min adult 1 |
| Search submit | `.search-btn` | Flight → `/flight/list?…`; Hotel → `/hotel/list?…`; Tour → `/tour/list?…`; Visa → `/visa?country=SG` | Pattern table in §6 |
| Hotel form | Hotel tab | Fields CITY/HOTEL/RESORT/AREA (default Cox's Bazar, Bangladesh), CHECK IN, CHECK OUT, ROOMS & GUESTS (1 Room, 2 Guests, 2 Adults); preference checkboxes `hotel-pre-filter` = Search for **Business / Couples / Families / Friends / Solo** | 5 checkbox chips sit under the fields |
| Tour form | Tour tab | Single field LOCATION/TOUR (default Cox's Bazar) + Search | Minimal location-only widget |
| Visa form | Visa tab | COUNTRY (default Singapore) + VISA TYPE (default Tourist) + Search | Result route is info/lead page (`/visa?country=SG`) |
| How-to carousel | `.tutorials-container` | 4 image cards in horizontal carousel (flight, hotel, discount, account; 4th `blur`); click opens Bootstrap modal with YouTube iframe (`_FQivqgyZ9I` for card 1) | Cards are images, no visible title text in DOM (`data/home-sections.json` → tutorials) |
| Hero campaign banner | `.hero-campaign-banner` | Single full-width image banner (171 px) below how-to row; click opens modal with `https://www.youtube.com/embed/R5KuC53vKts` | Image srcs in `data/banners.json` |
| Hot Deals | 1st `.promotion-wrapper` | Title "Hot Deals", pill tabs **All / Flight / Hotel / Tour / Others**, horizontal card carousel with arrows | Counts: **23 / 15 / 6 / 3 / 1**. Card = image + title (18 px Gilroy) + description incl. "Till …" validity + code chip with copy icon + yellow **Learn More** → `/campaign/id/{id}` `_blank`. Full list `data/deals.json` |
| Special Offers | 2nd `.promotion-wrapper` | Title "Special Offers", tabs **All / flight / hotel / other**, image cards + title + yellow Learn More → `/offer/id/{id}` `_blank`; no code chip | Counts: **35 / 19 / 13 / 3**. Full list `data/special-offers.json` |
| Featured-ad strip | 3rd `.promotion-wrapper` | 5 banner cards in carousel: Gift Card (Learn More → `/giftcard`), YouTube Shorts (`youtube.com/shorts/c20M1bLxOAI`), App download (`cutt.ly/v3nSxdX` → "Download"), EMI (`/emi-policy`), hotel promo image (no link) | Links/images in `data/banners.json`; carousel arrow |
| Cookie consent | bottom floating bar | "We use cookies and other site data to make your experience better. We advise you to go through the **details**." (→ `/terms`), yellow **I Understand** button | Appears on desktop + mobile, persists per session |
| Mobile app banner | `.app-banner` | Mobile-only, `#00026E` bar above header: logo, "GoZayaan / Get the app for a smoother experience", yellow pill **Use App**; close icon | `data/header-misc.json` |
| Support / chat | header `.chat` | Anonymous click routes to `/account/signin`; Ascend chat widget assets present (script injected on page) | Chat effectively login-gated; no guest chat observed |
| Auth pages | `/account/*` | Full white-card auth pages with same header/footer | Details §5 |
| Empty ad slot | `.vmax-ad-slot` | Present under Hot Deals, height 0 at capture | VMax SDK loaded |

---

## 5. Auth & account flows

Observed only as public page entry points; **nothing submitted** (no email/password/OTP entered).

| Route | Page title | Contents |
|---|---|---|
| `/account/signin` | "Sign In \| GoZayaan" | Centered `.auth-card` on light grey-blue background, blue top accent, soft shadow. **Google** social button (custom `social-btn-g` with Google G + injected GIS button "Sign in with Google"), "OR" divider, heading **Sign In**, labelled **Email** (`#email`, placeholder `someone@example.com`, envelope icon) and **Password** (`#password`, placeholder `some@pass#123`, lock icon + eye toggle), right-aligned **Forgot Password?** (`span.text-primary.cursor-pointer`), full-width navy **Sign In** button (`#submitBtn`), footer "Don't have an Account? **Sign Up**". |
| `/account/signup` | "Sign Up \| GoZayaan" | "Sign Up — Create an account to easily use gozayaan.com services." Fields **Email** (`#email`), **Mobile** with `+880` prefix (text input, placeholder `1XXX XXXXXX`), **Password** (`#password`), **Terms & Conditions** checkbox linking `/terms`, **Sign Up** button; "Already have an Account? Sign In". |
| `/account/forgot-password` | (route reached by clicking Forgot Password) | "Forgot Password? Please enter your email address and we'll send you a link to reset your password." + **Email** input + **Send Mail** button. |

- Sign Up / Forgot Password controls on the sign-in card are `<span>` elements wired by JS (not `<a href>`);
  clicking navigates to the routes above without full reload semantics.
- No OTP step, no phone-OTP, no Apple/Facebook/email-magic-link options were seen on these three routes.
- Client-side validation messages were not probed (rule: no auth attempts). Inputs use BootstrapVue
  `.brand-group-input` wrappers with `small.text-danger` validation slots.
- On mobile, Google Identity Services can render a one-tap bottom sheet
  ("Google এর মাধ্যমে gozayaan.com এ প্রবেশ করুন" + "চালিয়ে যান") — not interacted with.
- Logged-out reach: header/hero/footer/deals fully visible; Support chat and all auth-gated actions
  redirect to `/account/signin`; login is **not** required to search or view listings.

Evidence: `data/auth-routes.json`, `data/auth-subflows.json`, `data/auth-subflows` captures,
`screens/raw/d-signin.png`, `d-signup.png`, `d-forgot.png`.

---

## 6. Search → results → booking funnel (homepage side)

**Fields on the flight search:** From (airport), To (airport), Departure Date, Return Date (only for Round Way),
Travellers (Adult / Children / Infant), Cabin Class (Economy / Business), trip type (One Way / Round Way / Multi City).
There is **no fare-type / fare-family selector** (no "Regular / Student / Flexi" etc.) on the homepage and no
promo-code field; promo codes live in deal cards and are presumably applied at payment.

**Submit URL patterns (verified by clicking Search on each tab, no booking completed):**

| Tab | URL after submit |
|---|---|
| Flight | `https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-03` |
| Hotel | `https://gozayaan.com/hotel/list?checkin=2027-01-03&checkout=2027-01-04&search=&location=529185&rooms=1,2,0&child_ages=` |
| Tour | `https://gozayaan.com/tour/list?location=3` |
| Visa | `https://gozayaan.com/visa?country=SG` |

`trips` is a comma-quad per segment: `origin_iata,origin_type,destination_iata,destination_type,YYYY-MM-DD`
(`airport` type). `rooms=rooms,adults,children`. Flight result page title "Flight Search | GoZayaan", shows
"Hang tight! We're finding the best flight options for you." while `POST /api/flight/v4.0/search/` runs;
fares then load via `/api/flight/v4.0/search/legs/`. Deep results/fare/fare-rules behaviour is covered by
`02-gozayaan-search`. Only the JSON search endpoints reachable from the homepage were noted here; **no
passenger-details, payment or booking endpoints were touched**.

**How far logged-out reaches:** homepage → search → results page (`/flight/list`, `/hotel/list`, `/tour/list`,
`/visa`) all reachable anonymously. Sign-in is only prompted for Support/chat and account actions; the
"Sign In" CTA is always present top-right. No seat/baggage ancillaries, fare conditions or filters examined
at this level.

---

## 7. API / network observations (public, anonymous, redacted)

All GoZayaan API envelopes share the pattern
`{"error":{"message":null|string,"code":null|int}, "result":…, "status":true}`.
No auth headers/cookies were required for any call below. Samples are in `data/api-endpoints.json`,
`data/api-capture.json`; raw responses in `data/raw-api/`.

| Method | Host / path | Purpose | Envelope / key fields |
|---|---|---|---|
| GET | `production.gozayaan.com/api/business_rules/get_all_offers/?platform_type=GZ_WEB&currency=BDT&region=BD` | Hot Deals (23) | `result[]`: `id, campaign_code, campaign_tags[{id,tag_name}], campaign_name, campaign_description, campaign_url, campaign_image` |
| GET | `production.gozayaan.com/api/business_rules/offer_section/?region=BD&platform_type=GZ_WEB` | Special Offers (35) | `result[]`: `id, offer_image_web, offer_image_app, card_image_web, card_image_app, offer_title, card_title, product_category (FLIGHT|HOTEL|OTHER), region, platform_type[], offer_validity (ISO+06), button_link, button_link_text, offer_details(HTML), terms_and_conditions(HTML), is_active` |
| GET | `production.gozayaan.com/api/business_rules/brand_banners/?region=BD&platform_type=GZ_WEB` | hero campaign banner `{id,title,index,web_url,app_url,url,interaction_type:"VIDEO",placement_type,platform_type[]}` | `url` = YouTube embed `R5KuC53vKts` |
| GET | `production.gozayaan.com/api/gozayaan_campaign/user_featured_ad/?region=BD&platform_type=GZ_WEB` | 5 featured-ad cards | `{id,priority,web_1x,web_2x,app_1x,app_2x,button_text,redirect_url,platform_type[]}` |
| GET | `production.gozayaan.com/api/gozayaan_campaign/users_sales_ad/?region=BD&platform_type=GZ_WEB` | empty sales-ad slot | `result: []` |
| GET | `production.gozayaan.com/api/flight/services/?limit=50` | feature flags | `result:{meta:{total:17,offset,limit}, results:[{id,name,is_active}]}` (names: `should_send_hotel_coupon, same_day_tour, same_day_bus, should_prefetch_flight_price, cross_sell, bus_search, notice_bar, flight_search, hotel_search, …`) |
| GET | `search.gozayaan.com/airport/suggestion/v1/?region=BD[&q=…]` | airport picker | `result[]`: `{city,country,country_code,iata_code,index,is_selectable,name,node_count,nodes[],type,id?}`; default 8, `q=syl` returns grouped city + airport nodes |
| POST | `production.gozayaan.com/api/flight/trip-wise-min-fare/` | calendar lowest fares | body: `{from_date,currency,region,platform_type,trip_typ:"One Way",adult,child,child_age[],trips:[{origin,destination,preferred_time}],data_type:"CALENDAR_VIEW"}`; result `{"1":[{date,total_fare_amount}]}` |
| POST | `production.gozayaan.com/api/flight/v4.0/search/` | flight search | body: `{adult,child,child_age[],infant,cabin_class,trips:[{origin,origin_type:"airport",destination,destination_type:"airport",preferred_time}],currency,region,segment_id:uuid,platform_type:"GZ_WEB",trip_type:"One Way"}`; result `{search_id,search_params,…}` |
| POST | `production.gozayaan.com/api/flight/v4.0/search/legs/` | fare legs | body `{search_id,leg_type:"L1"}`; result `{fares:[{id,hash_str,hash,leg_hashes,fare_type:"PUBLIC",currency,total_tax_amount,…}]}` |
| GET | `production.gozayaan.com/api/business_rules/get_flight_campaigns/?search_id=…` | campaign banners on results | triggered after search (not expanded) |
| GET | `gozayaan.com/api/date/` | server clock | `{date:1798555371, status:true}` |

Other hosts observed: `storage.googleapis.com/gz-main-prod-main/media/...` (offer/banner images),
`ik.imagekit.io/w13m3d3rhif/...` (hero/tutorial/og images), `cdn.gozayaan.com` (fonts/base CSS),
`fastcom.ascendai.site` (Ascend chat widget config/messages), `*.vmax.com` (ad SDK), plus standard
Google/Meta analytics. `__NUXT__` also exposes `apiContentUrl=admin-api-prod.gozayaan.com/api/v1-en/`,
`hotelServiceUrl=hotel-prod.gozayaan.com/api/`, `searchBaseURL=search.gozayaan.com/` (not called on home).
Tokens/cookies/visitor ids were discarded; no PII present.

---

## 8. Content inventory

- **Hot Deals — 23 offers** (tabs: All 23 / Flight 15 / Hotel 6 / Tour 3 / Others 1; `GPSTAR0126` is the only
  multi-tag offer: Flight+Hotel+Others). Each: code, title, description with validity text ("Till 31 Dec'26",
  "Till 28 February 2027", "Till 30 Sept'27"…), image, link `/campaign/id/{id}`. Full structured list:
  `data/deals.json` (24 fields incl. `validity_text`; one card—`GPSTAR0126`—has no explicit Till sentence).
  Sample: `AMEX0126` — "Up to 18% Discount on Int'l Flight Bookings", "On base fare, for City Bank American
  Express® Platinum & Gold credit cards. Till 31 Dec'26", `/campaign/id/644`.
- **Special Offers — 35 offers** (All 35 / flight 19 / hotel 13 / other 3), with `offer_validity` ISO
  timestamps (e.g. 2026-12-31T23:59:00+06:00), API `button_link` (Book Now targets) and card links
  `/offer/id/{id}`. Titles include "Get Up to 22% Discount on Selected European Routes",
  "Hotel Tropical Daisy, Dhaka – Enjoy Deal of the Day Offer: BDT 3,873 Per Night…",
  "Get BDT 6,000 Off Your International Flight", "GoZayaan x IDP Flight Voucher",
  "Extra 23 KG baggage allowance for students", "Up to 10% Fare Charge Benefit on China Southern Airlines",
  "Exclusive Student Fares, Flexibility, & Extra…", "Aquaholic Tourist Caravan". Full list:
  `data/special-offers.json` (card titles, categories, validity, links, image URLs; API raw with
  `offer_details` / `terms_and_conditions` HTML in `data/raw-api/offer_section.json`).
- **Promo/banner inventory:** hero campaign video banner, 4 how-to cards, 5 featured ad cards,
  mobile app banner, cookie notice — `data/banners.json`.
- **Airlines/routes on homepage:** none with schedules; airport picker default list (8) and date-picker
  sample route DAC→CXB (from BDT 4,849, all days 4.8K) are the only route data on this page.
- **Hidden dormant content:** Popular Hotels (10), Popular Destinations (4), Popular Tours (4) — see §3.
- **Payment methods (11):** Visa, Amex, Mastercard, UnionPay, Diners, DBBL, TakaPay, bKash, Nagad, Upay, Tap.
- **Trust/licences:** none on homepage; no IATA/ATAB/ISO/SSL copy. Footer policy links + contact only.
- **Contacts:** `info@gozayaan.com`, `+88 09678 332211`, Facebook `/GoZayaanBD`, YouTube channel
  `UCPcc3SEA1Ig3QMqNaW91-Ng`, Instagram `/gozayaan/`; Experience Center locator `/experience-centers`.
- **Auth entry fields:** as §5 (`data/auth-routes.json`, `data/auth-subflows.json`).
- **Structured data files:** `deals.json`, `special-offers.json`, `banners.json`, `footer.json`, `nav.json`,
  `hero.json`, `api-endpoints.json`, `visual-identity.json`, `home-sections.json`, `auth-routes.json`,
  `mobile.json`, `misc-observations.json`, plus raw captures in `data/raw-api/`.

---

## 9. Borrow-worthy patterns / weaknesses to beat

**Borrow-worthy (patterns, not assets):**
1. **Price-on-calendar datepicker** with per-day lowest fare + "Fare is indicative" + "From BDT X / Per Adult" —
   strong decision aid; render it from a cheap min-fare endpoint before results load.
2. **Default route seeding** (Dhaka → Cox's Bazar, 1 adult, Economy, next convenient date) removes blank-state
   friction for BD users; swap button and 8-airport quick list make picking fast.
3. **Traveller popover with age ranges inline** ("12 years and above", "2–11 years", "Below 2 years") and only
   Economy/Business — low-cognitive-load alternative to a multi-step pax screen.
4. **Promo card anatomy**: image + short promise + conditions line that doubles as validity ("Till …") + code
   chip with copy icon + single yellow Learn More; tabs with counts are cheap to scan on a 1140 px grid.
5. **Transparent→solid sticky header** over a full-bleed photo, nav icons + labels revealed on scroll;
   mobile app-install bar that is dismissible and links to a deep link.
6. **Video how-to cards** as a small carousel of image cards opening modal players — good onboarding without
   a page weight hit.

**Weaknesses / gaps worth beating:**
1. **No trust markers at all** on the homepage (no IATA/ATAB/licence/registration/security badges, no
   cancellation/refund promise in hero) — an opening for Uddol to foreground licence + buyer-protection +
   transparent fees.
2. **Support button is login-walled** for anonymous visitors; and its icon/label is easy to miss on mobile.
3. **No fare-type/fare-family selection** on home and no promo-code field on the widget; deal codes live in a
   carousel many users will miss.
4. **Hidden "Popular Hotels/Destinations/Tours"** exist in DOM but are `display:none` on BD desktop (mobile
   only? never rendered) — opportunity to actually use that real-estate for destination discovery.
5. **Mixed type systems** (Avenir Next + Gilroy + Font Awesome + custom icon font) and 440+ elements sharing
   two text colours; `serif` fallback in font stacks is odd for a sans brand; potential readability/contrast
   on `#6E6B7B` grey.
6. **Carousel-only deal rows** with tiny arrow hit areas; tab counts match API but only ~3 cards visible at
   1440 px, so most of 23/35 offers are buried.
7. **No visible personalisation or language switch** (no Bangla/English toggle in shell despite Bengali
   tutorial art); visa flow requires offline Experience Center visit ("You can visit our Experience Center…").
8. Cookie banner overlaps the first content row and reappears every capture (no granular consent).
9. Mobile hero 850 px tall before content — first deal is ~1264 px down; slow to value.

---

## 10. Do-not-copy list + evidence index

**Do not copy (reference-only, must be original in Uddol):**
- The GoZayaan bird mark, `gozayaan` wordmark, any SVG path data (`data/headerHTML.html`), favicon,
  and the gradient logo treatment.
- The hero photograph (`ik.imagekit.io/w13m3d3rhif/web/homepage/homepage-background.jpg`), tutorial PNGs,
  campaign/offer/deal images, mobile app logo, and all promo artwork (Google Storage/ImageKit URLs in data).
- Site copy verbatim (headlines, deal descriptions, "Hot Deals", "Special Offers", "Hello, Traveler",
  footer sentences), and the "GoZayaan" name/domain or its `Hurray`/experience-center references.
- Exact brand palette pairing `#00026E` + `#FDCC02` and the same rounded white search-card composition;
  Uddol's brief calls for warm paper/ink + marigold — derive an independent system.
- Any site code/CSS/JS bundles, `__NUXT__` config secrets, Segment/Datadog tokens (do not reuse).
- The literal layout clone (130×40 logo + tab strip overhang + dual-month fare calendar + 3-row promo grid);
  reference only the interaction ideas in §9.

**Evidence index (all under `docs/research/01-gozayaan-home/`):**

| Path | What |
|---|---|
| `report.md` | this report |
| `scripts/01-home-scan.js` … `19-final-shots.js`, `build-data.py` | Playwright/curl scripts, in capture order (all reproducible; Playwright loaded from scratch `shotkit`) |
| `data/home.html`, `data/home.headers.txt`, `data/nuxt_config_raw.txt` | static HTML, response headers, `__NUXT__` config |
| `data/headerHTML.html`, `menuHTML.html`, `heroHTML.html`, `dealsHTML.html`, `specialHTML.html`, `thirdHTML.html`, `tutorialsHTML.html`, `campaignHTML.html`, `footerHTML.html` | raw component HTML snippets |
| `data/deals.json`, `special-offers.json`, `banners.json`, `footer.json`, `nav.json`, `hero.json` | curated inventories (titles, codes, validity, links, counts) |
| `data/raw-api/*.json` | unmodified public API responses (`get_all_offers`, `offer_section`, `brand_banners`, `user_featured_ad`, `users_sales_ad`, `flight_services`, `airport_suggestions`) |
| `data/api-endpoints.json`, `api-capture.json`, `hero-flight-interactions.json` | endpoint catalogue, request bodies, captured network list |
| `data/visual-identity.json`, `styles.json` | palette/fonts/radii/shadows/buttons + per-element computed styles |
| `data/home-sections.json` | per-tab deal/offer card metadata + click behaviours |
| `data/hero-tabs.json`, `hero-submit.json`, `datepicker-support.json`, `header-date-auth.json`, `header-misc.json` | hero tab forms, submit URLs, datepicker DOM/fares, header scroll states, app banner, modals |
| `data/auth-routes.json`, `auth-subflows.json` | auth entry routes/fields |
| `data/mobile.json`, `scan-desktop.json`, `dom-tree.json`, `dom-anchors.json`, `misc-observations.json` | responsive + structure dumps |
| `screens/01-desktop-home-top.png` … `12-mobile-deals.png` | curated 1440×900 / 390×844 screenshots (top, footer, airport picker, datepicker, traveler, deals, special offers, feature strip, menu, mobile home/menu/deals) |
| `screens/raw/*` | intermediate captures (scrolled header, support redirect, sign-in/up/forgot, tab forms, results landing, tutorial modal, full-page JPEGs) |
