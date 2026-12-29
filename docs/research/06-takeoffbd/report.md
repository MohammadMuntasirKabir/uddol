# 06 — TakeoffBD (takeoffbd.com) reverse-engineering report

## 1. Snapshot

| Item | Detail |
|---|---|
| Target | **Takeoff Travels** — https://takeoffbd.com (Bangladesh OTA, "Takeoff") |
| Date / time of recon | **2026-12-29**, 14:15–15:00 UTC (20:15–21:00 +06) |
| Method | `curl` for static HTML/CSS/JS chunks + headless Chromium (Playwright `playwright-core`, `/usr/sbin/chromium`, `--no-sandbox --disable-gpu --disable-dev-shm-usage`) at **1440×900** and **390×844** |
| Ground-rule compliance | Read-only. **No signup, login, booking, payment or OTP sent.** Public search run once: **DAC → CXB, one-way, 2027-01-20**. Only anonymous `POST /Search` and `POST /BrandedFare` (read-only fare queries, initiated by the site's own UI) were issued. On `/signin`, `/signup` all non-GET requests except Cloudflare RUM were intercepted and aborted. No PII entered. |
| Volume | ~25 curl page GETs + ~35 browser navigations (plus asset/JS chunk fetches). ~1 req/s. |
| Stack (observed) | **Next.js App Router** (`x-powered-by: Next.js`, `x-pathname`, RSC flight payload, `/_next/static/chunks/app/...`), React 18 client components, **Tailwind CSS** with custom `brand-*`/`tint-*` palette, **framer-motion** card animations, **Radix UI** accordion (FAQ), **react-datepicker**, **NextAuth v4** (`/api/auth/*`), **SSE-style streamed search** (`data: {...}` lines), Sentry breadcrumbs, service worker (unregistered on logout), **Cloudflare** in front. Fonts via `next/font` local files. |
| Backend | `https://b2c-api.takeoffbd.com/flight/api/v1` (flight/search), `…/web-auth/api/v1` (auth); asset CDN `https://cdn.takeoffbd.com`; livechat `https://livechat.takeoffbd.com` (Gplex AI ChatBot SDK). |
| Outputs | `data/*.json` (inventories, page map, API map, styles, per-flow captures), `screens/*.png`, `scripts/*.js`, raw evidence under `raw/` (HTML, CSS, 4 key JS chunks, API dumps). |

**URLs visited** (GET unless noted): `/`, `/flight`, `/flights?type=2&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=&adults=1&travel_class=1&fare_type=1`, `/flight-booking?flightId=invalid&travel_class=Y`, `/signin` (+`?callbackUrl=…`), `/signup`, `/login`, `/register`, `/forgot-password`, `/forget-password`, `/reset-password`, `/profile`, `/profile/my-bookings`, `/profile/support`, `/Payment`, `/direct-payment`, `/about-us`, `/about-us?id=contact_us`, `/faq`, `/takeoff-offers`, `/business-class`, `/apps`, `/hotel`, `/holiday`, `/visa`, `/umrah`, `/blog`, `/terms-conditions`, `/robots.txt`, `/sitemap.xml`, `/api/auth/session`, `/api/auth/providers`, `/api/auth/csrf`, dynamic `cdn.takeoffbd.com/countryflags/BD.SVG`.

Live status on 2026-12-30 (site timezone +06): homepage offers an Ethiopia/Air Astra hot-deal banner, 10 "top airlines", 8 hot-deal posts; search returns 20 flights (10 US-Bangla, 10 Air Astra) for the test date. The site is a **white-label ("Triplover"?) travel platform**: footer and UI are Takeoff-branded, while the Android link targets `com.triplover.user` (APK namespace) and meta tags declare `com.takeoffbd.user` — likely a vendor platform resold to Takeoff (inference).

---

## 2. Visual identity

**What makes it recognisable:** deep **navy `#064888`** chrome, **amber→orange gradient** (`linear-gradient(90deg,#FCBA19,#F89621)`) on every primary action and price, a **sunset airplane hero video** with dark-brown (`#5B2900`) Open Sans headline, and a **white search card straddling the hero edge**. Below that it is a conventional white-card-on-`#EAF2FA` OTA layout.

### Palette (exact, from compiled Tailwind CSS — see `data/styles.json`)
| Token | Value | Use |
|---|---|---|
| `tint-6` / header | `#064888` | header, mobile drawer active states |
| `brand-14` / page | `#EAF2FA` | body background |
| `brand-13` / results | `#F6FAFE` | results page background |
| `brand-1` | `#D39F0A` | gold: primary text-on-white, prices, pills |
| `brand-20` | `#FCBA19` | gradient start, outlines |
| `brand-0` | `#FFB000` | active nav label |
| `brand-11` | `#FF620A` | orange accents |
| gradient | `#FCBA19 → #F89621` (90°) | Sign-In, Select, Continue, Send OTP, links (`bg-brand-gradient bg-clip-text`) |
| `brand-3` / white | `#FFFFFF` | cards, widget |
| `brand-16` | `#263340` | default dark text |
| `brand-8` | `#333333` | headings, prices |
| `brand-7` | `#767676` | muted labels |
| `brand-5` / `brand-6` | `#DEDEDE` / `#D7D8D6` | input borders |
| `brand-4` / `brand-10` | `#F3F3F3` / `#EBEFF4` | disabled, ticket notches, focus rings |
| `brand-12` / `brand-tint` | `#FFEFE6` / `rgba(211,159,10,.08)` | fare-code pill |
| `neutral-tint` / `brand-56` | `#EEF4FA` | "Recommended" pill, subtle surfaces |
| `brand-18` | `#1565B8` | info links/blue dots in cards |
| `error` | `#B2192C` | required asterisks, errors |
| shadow | `0 8px 40px rgba(23,54,83,.06)` | search card / cards (`shadow-custom`) |

### Typography
- **Body/UI:** **Switzer** (variable 100–900), `font-switzer`; container width **1140px**; body has *no* explicit font-family in computed style (class on wrapper) — fallback stack is system UI.
- **Hero headline:** **Open Sans** — line 1 "It's Time to Take Off" 300/40px, line 2 "Explore The World" 600/40px, both `#5B2900`, `line-height:60px`; **entirely hidden below `md`**. On mobile only the blue gradient remains (no image, no headline).
- **Also loaded:** Poppins (400/500/600), Abril Fatface, Share Tech Mono (used on some content pages; not on home results payload).
- **Auth cards:** bold extrabold ("Welcome to Takeoff Travels" 24px/800), system-ish sans.

### Logo / header
- Logo: yellow-gold stylised wing + runway/"T" beside white **TakeOff** wordmark, **TRAVELS** in small letter-spaced caps underneath. `/images/logos/Logo.svg` (header) and `logo-new.svg` (footer), alt "logo".
- Header (sticky, 80px desktop / 56px mobile): logo left; centred nav **Flight / Promotions / Business Class** with 25px icons (Flight active in `brand-0`; Promotions/Business Class white `brand-4`); right **Sign In** pill (gold bg, white text, 99×40) + **Sign Up** pill (white bg, gradient text, 99×40). No header search, no language/currency selector, no cart.
- Mobile header: hamburger + logo; auth pills collapse into the **left drawer** (`w-64` white, logo, ✕, 3 nav rows; "Business Class" uses a teal gradient text `#294a50→#3dd1c1` — looks like a leftover theme token). Auth pills remain visible on the right in mobile header (per screenshot).
- A **fixed bottom navigation** markup exists (4 icon tabs: My Bookings `/profile/my-bookings`, Search `/`, Profile `/profile`, Support `/profile/support`, 56px, `bg-brand-8 #333`) but is **never visible**: its wrapper has both `hidden` and `grid`, and `.hidden` wins in the generated CSS. Dead UI.

### Hero
- Desktop: `<video src="/videos/hero.mp4" autoplay loop muted>` (no poster, no controls) 1440×408, `object-fit:cover`; fallback image `/images/hero/hero-video-frame-2.webp`. Frame: warm sunset sky, clouds, front-facing passenger aircraft behind the headline. Headline sits x=150→1290, y=176→236.
- Mobile: hero video + headline hidden; 56px header followed directly by the widget over a blue→sky gradient.
- A hero-banner slot also exists in dashboard data (`heroBannerTemplate`: "Due to the 3 Days Bank Holiday", active on 2026-12-29), but no banner was visibly rendered in our desktop/mobile captures (likely shown as a top strip as a campaign widget).

### Search card
- 1140×196 white card, `rounded-xl`, `-mt-[28px]` overlapping hero, padding 48px top / 24px sides.
- Trip-type radios (icon + label; active label = gradient text), 11-column grid (From 2 / swap 1 / To 2 / Departure 2 / Return 2 / Traveller 2) on `lg`, stacked on mobile.
- Inputs 76px tall, 1px `#DEDEDE` border, `rounded-lg`; swap button circular 32px gradient; Search = 48px gradient square with white magnifier (desktop) / full-width gradient button labelled "Search" (mobile).
- Fare tabs: **Regular Fare / Student Fare** with info tooltip; selecting Student Fare would reveal the eligibility rule text (visible in DOM: *"Only students above 12 years of age are eligible for special fares and/or additional baggage allowances. Carrying valid student ID cards and student visas (where applicable) is mandatory. else the passenger may be denied boarding or asked to pay for extra baggage."*).

### Results visual signature
- White flight cards `rounded-3xl` in a 7-col grid (5 details + 2 price), **ticket-stub side notches** (`#EBEFF4` circles), dashed divider, small `TOTINTBS` coupon pill (`#FFEFE6`), gradient prices, outline "View Prices" + gradient "Select" pills.
- Left white filter sidebar (price slider with orange/red handles, checkboxes, schedule time cards); `Showing 20 Flights & 2 Airlines` heading; sort pills (Cheapest active with gold underline/tint); airline strip with logos.
- **Branded-fare modal:** near-full-screen white sheet, pale blue `#EEF4FA` header and footer, three-visible-card carousel of fare families with blue section bars and teal/red inclusion ticks, sticky summary+Continue footer.
- **Auth pages:** full-viewport dark-navy (`#172940`) vector illustration of landmarks, plane, balloon, luggage in gold/cream line art; white 400px `rounded-3xl` card; Email/Mobile chooser buttons; two square social buttons (Google, Apple).

### Motion
See `data/styles.json → motion`: hero video autoplay; framer-motion card entrance (fade+20px, 0.3s, stagger 0.1s); button ripple spans on hover; 300ms drawer/sheet transitions; full-screen white loading modal with the Takeoff Travel logo for fare loading; 30-minute results countdown bar. No parallax, no fancy scroll effects.

---

## 3. Information architecture

### Header nav (logged out)
- Desktop: **Flight** → `/flight`; **Promotions** → `/takeoff-offers`; **Business Class** → `/business-class`; **Sign In** → `/signin`; **Sign Up** → `/signup`.
- Mobile: hamburger drawer (same 3 services + Sign In/Sign Up).
- No navigation to Hotel/Holiday/Visa/Umrah even though sitemap lists them; those pages exist as stubs.
- Results page highlights "Flight" and adds `Modify Search`.

### Footer (4 columns + badges + payments, `data/footer.json`)
1. Brand + licences (all linked to `/`): **MoCAT Certificate No: 0000972**, **IATA Certificate No: 42310273**, **DBID License No: 476189542**; socials Facebook/Instagram/YouTube.
2. **Contact Us:** Alam Bhaban, House #51, 1st floor, Road No. 17, Banani C/A · Dhaka-1213, Bangladesh · support@takeoffbd.com · +88 01779999938 · +88 09647778899 · Office Hours: 24/7 · "View Map" (all `href="/"`).
3. **Discover:** Flight `/flight`, About Us `/about-us`, Contact Us `/about-us?id=contact_us`, Promotions `/takeoff-offers`, Business Class `/business-class`.
4. **Help & Support:** FAQ `/faq`, Privacy Policy `/privacy-policy`, Refund & Cancellation `/refund-policy`, Rescheduling Policy `/rescheduling-policy`, EMI Policy `/emi-policy`, Terms & Conditions `/terms-conditions`.
- Badges: *Authorized by* IATA; *Verified by* DBID; ECAB mark (no label); *Partner by* Saudi (Ministry of Hajj/Umrah style); *Accredited Member* ATAB. **Pay with:** bKash, Nagad, Mastercard, DBBL, Visa, ATM.
- Copyright © 2025 Takeoff Travels. White footer, `1px #E6F4FA` top border and a 12–16px `#B9EEFF/65→transparent` glow strip.
- **No newsletter box, no cookie-consent banner, no app badges in footer.**

### Route map (`data/pages.json`)
| Route | Status | What it is |
|---|---|---|
| `/` | 200 | Home: hero video + search + hot deals + footer |
| `/flight` | 200 | Flight landing (same hero/widget + student rule), title "Air Ticket Booking Online \| Best Prices with Takeoff Travels" |
| `/flights` | 200 | Results (`?type=2&departure_id=DAC&arrival_id=CXB&outbound_date=YYYY-MM-DD&return_date=&adults=1&travel_class=1&fare_type=1`) |
| `/flight-booking` | 200 | Booking step (see §6); missing/invalid state → client redirect to `/alert?details=<gzip-b64>` |
| `/payment` | **307** → `/signin?callbackUrl=%2Fpayment` | Auth-protected |
| `/direct-payment` | 200 | Exists in JS router |
| `/profile`, `/profile/my-bookings`, `/profile/support` | **307** → `/signin?callbackUrl=<encoded>` | Auth-protected |
| `/profile/my-bookings/{cash-on-delivery,group-fare,holidays,hotel,insurance,meet-and-greet,umrah,visa}` | (not fetched) | Route names exposed in JS chunk `3309…` |
| `/service-request/group-fare` | (not fetched) | JS route table |
| `/signin`, `/signup` | 200 | Auth cards (client-rendered inside SSR shell) |
| `/forget-password` | 200 | Client-rendered: shows **"Invalid Url"** when visited directly (inferred: expects a reset token/email query, which the reset flow reads) and fires `POST /api/auth/signout` |
| `/forgot-password`, `/reset-password`, `/login`, `/register` | 200 | **Empty shells** (header+footer only; not real routes) |
| `/about-us` | 200 | Long brand story (founded 2013, mission/vision/values) + contact form (`?id=contact_us` is only a footer deep-link; SSR identical) |
| `/faq` | 200 | Radix accordion, category "Flight", **13 Qs** (answers collapsed) |
| `/takeoff-offers` | 200 | SSR only `Promotions` heading; content client-side |
| `/business-class` | 200 | Dedicated landing: own "Search Flight" widget (different style: date "31 December Thursday, 2026"), "Why Fly Business Class", 11 benefits, 3 feature cards, 10 airlines, 10 FAQs |
| `/apps` | 200 | App promo; Google Play `com.triplover.user`, App Store `id6462388200`; meta declares `com.takeoffbd.user` |
| `/hotel`, `/holiday`, `/visa` | 200 | Stubs that render the **flight home hero + flight widget** (titles promise hotels/packages) |
| `/umrah` | 200 | "Sorry! We did not find any suitable option for your search" |
| `/blog` | 200 | Empty shell; posts at `/blog/<slug>` (8 hot-deal posts linked from home) |
| `/terms-conditions`, `/privacy-policy`, `/refund-policy`, `/rescheduling-policy`, `/emi-policy` | 200 | Legal pages |
| `/alert` | 200 | Error page: `?details=<gzip+base64>`; renders "Something went wrong! / Redis server down. Brace yourself… / Try Again!" |
| `/api/auth/session`, `/providers`, `/csrf` | 200 | NextAuth (`{}`; google/facebook/apple/signIn; token) |

`robots.txt` lists legacy disallows (`/lp1/`, `/terms/`, `/privacy/`, `/affiliate/`, `/faq/`, `/rewards/`, `/flight-search/`, `/hotel-search/`, `/partner/`, `/admin/`, `/pre-b2c/`, `/api/`, `/search/`, `/pgcms/`, `/login/`) and a sitemap with 8 URLs (`/`, `/apps`, `/hotel`, `/holiday`, `/visa`, `/umrah`, `/flight`, `/business-class`). `/flights`, `/signin`, `/profile` are not in the sitemap.

---

## 4. Feature inventory

| Feature | Where | Behaviour | Notes / evidence |
|---|---|---|---|
| Trip type switch | Home widget | One Way / Round Trip / Multi City radios; active label is gradient text | `data-testid="One Way-input"` etc. Multi City adds another From/To/Departure row + "Add City" |
| From/To airport autocomplete | Widget | 300px dropdown under field, 66px rows: `City, Country` / airport name / IATA; type "Dhaka" → single match | `data/airport-dropdown.json`; all 8,515 airports loaded from `GetAllAirportsForFrontEnd` (865 KB) on every page |
| Swap button | Between From/To | Circular gradient icon | `airport-city-swap-button` |
| Date pickers | Widget | `react-datepicker`; date cell press opens calendar; "Next Month" arrow; holiday names as tooltips from Google Calendar (`en.bd` holidays, 1-year window; key redacted) | `data/datepicker-airport.json`; "New Year's Eve"/"New Year's Day" seen on Dec 31/Jan 1 |
| One-way return field | Widget | Return field disabled, shows helper "Bigger savings on return flight" | |
| Travellers & class popover | Widget | Adult (12+), Children (2–<12), Infants (<2) steppers starting 1/0/0; "Booking Class": Economy/Premium Economy, Premium Economy, First/Business, Business, First Class | `data/home-probe.json`; 273px popover, shadow, z-30 |
| Regular vs Student Fare | Widget + results | Tab with info tooltip; Student Fare reveals long eligibility/documents rule; results refetched with `fare_type=2` (inferred) | Rule text quoted in §2; result page also offers an in-results Student Fare tab |
| Search results | `/flights` | 20 flights / 2 airlines in test; 30:00 "Time Remaining" hold countdown; compact summary "Modify Search" | `data/search-run.json`, `data/results-interactions.json` |
| Sidebar filters | Results left rail | Departure date switcher; **Price Range** dual slider (৳); **Stops** (Non-stop); **Airlines** with logo, count, from-price; **Flight Schedules** Departure/Arrival with Early Morning 00:00–05:59, Morning 06:00–11:59, Afternoon 12:00–17:59, Evening 18:00–23:59; **Baggage Policy** (20 KG); **Refundability** (Partially Refundable); **Layover Time** (0 hrs … 15+ hrs); **Aircraft** (ATR 72, ATR 72-600, Boeing 737-800) | All sections collapsible (`data-testid="*_section"`) |
| Sorts | Results top | Cheapest ৳4,527 · Fastest 55m · Earliest 07:10 · More Sorts → Early Departure, Late Departure, Early Arrival, Late Arrival | |
| Airline strip | Under sorts | `BS (10) BDT 4,527` · `2A (10) BDT 4,849` with logos + carousel arrows | |
| Flight cards | Results | Airline + logo, dep/arr times, IATA, duration, Non-stop, "Recommended" badge, "Partially Refundable", "9 seat(s) left", fare code pill `TOTINTBS`, price + struck-through old price, View Details, View Prices, Select | `data/results-interactions.json` |
| View Details | Card | Expands in-card: tabs **Flight Details / Baggage / Policy**; segment origin/dest terminals, departure/arrival airport names, cabin + booking class "Economy (Q)", flight no. "BS 147", airline, aircraft "Boeing 737-800"; price breakdown: Adult ×1, Base Fare BDT 3,224, Tax BDT 1,625, Air Fare BDT 4,849, Coupon −BDT 322 → BDT 4,527 | `data/results-interactions.json → details` |
| View Prices (fare families) | Card | Full-screen loading modal with logo → "More fare options available for your trip." Carousel of branded fares | `data/fare-modal.json`, `screens/results-desktop-fares.png` |
| Branded fare cards | Modal | Economy Lite 4,849 (Selected), Economy Saver 6,349, Economy Value 9,000, Economy Flex 12,050. All: 7 KG cabin + 20 KG check-in, "Refund Allowed with Fee", "Reissue Allowed with Fee", "Get complementary meal", Non-Smoking, Sky Star Miles accrual 0/50/75/100 % | Subtotal in footer shows BDT 4,527 vs selected 4,849 (struck) — mismatch |
| Select / Continue | Card + modal | Continue calls `SetUrlData?data=<gzip+b64>&uid=…` and (in code) routes to `/flight-booking?flightId=<key>&travel_class=<code>`; in our run it closed the modal and stayed on `/flights`; card-level "Select" produced no visible change/network logged-out | `data/fare-continue2.json`, `data/select-gate.json`; see §6 |
| Pagination | Results | `prev-button` / `next-button`; only 10 cards mounted while heading says 20 flights | |
| Mobile filters | Results mobile | Slider icon in summary opens **bottom sheet** with drag handle and the same filters (price slider, stops, airlines, schedules) | `screens/results-mobile-filter-drawer.png` |
| Mobile search summary | Results mobile | `DAC → CXB`, `Jan 20 · 1 Traveler · Economy`, edit + filter icons, cream banner "We are holding your fare for 29:55" | |
| Hot deals carousel | Home | Heading "Save Big with Limited-Time Travel Offers", "All" pill, 8 image cards duplicated ×2 for looping; clicks go to `/blog/<slug>` | `data/homepage-content.json` |
| Live chat | All pages | Gplex AI ChatBot SDK (`livechat.takeoffbd.com`) + floating circular button (bottom-right) | external script |
| Contact form | About page (`#contact_us`) | First Name*, Last Name*, Your Email*, Your Phone* (+880, placeholder `1746 000 000`), Your Subject*, Your Message*, "Send Message" button disabled until valid; posts via `POST /GeneralPurpose/ContactUs` | form `data-testid="contact-us"`; we did not submit |
| FAQ | `/faq` | 13 Flight questions, Radix accordion, all collapsed; category anchor `#flight` | |
| Business-class page | `/business-class` | Separate hero-less landing: gradient heading, its own search form ("Search Flight"), benefits grid (priority check-in, extra baggage, lounge, lie-flat, privacy, gourmet meals, beverages, screens, amenity kits, Wi-Fi), 3 alternating feature blocks, airline grid, repeated "Book a Flight" CTAs, 10 FAQs | |
| App page | `/apps` | Heading + store links | packages mismatch (see §8) |
| Auth | `/signin`, `/signup` | See §5 | |
| Alerts | `/alert` | Friendly error + Try Again | triggered by invalid flight-booking state |
| PWA | site | `manifest.json`; service worker registers and is unregistered on logout | `/api/auth/purge-cookies` also exists |

---

## 5. Auth & account flows

All fields verified from live DOM (`data/auth.json`, `data/signin-modes.json`) and the auth client chunk (`raw/js/524-…js`). **Nothing was submitted.**

### Route gates (logged out)
- `/profile`, `/profile/my-bookings`, `/profile/support`, `/payment` → **307** to `/signin?callbackUrl=<urlencoded path>`; `/signin` preserves `callbackUrl` in the query string (also while switching modes).
- `/flight-booking` is **not** server-gated: direct load with `flightId=invalid` returns 200 then client-redirects to `/alert?details=…` showing **"Something went wrong! Redis server down. Brace yourself till we get the error fixed. You may also refresh the page or try again later"** (`screens/booking-invalid-desktop.png`).
- `/direct-payment` returns HTTP 200 (body not inspected; not explored further).

### /signin (desktop & mobile identical card; `screens/signin-desktop.png`, `signin-mobile.png`)
- Full-page illustration background + centred 400px white card `rounded-3xl`. Header "Welcome to Takeoff Travels" (24px extrabold), subtitle "Sign in to your account". Large 144px gap (reserved for the form) before the controls.
- **Step 1 (default): two big mode buttons**
  - `Email Address` — gradient background, white text, envelope icon, `data-testid="auth_email-button"`
  - `Mobile Number` — white, grey border, phone icon, `data-testid="auth_phone-button"`
  - Then "Or Sign In with" divider and two icon buttons: **Google** (`google-login-button`) and **Apple** (`apple-login-button`). Facebook is configured server-side but has no button; a hidden `<div class="hidden"><p>Testing</p></div>` holds a **hidden "Testing" NextAuth credential provider**.
  - Footer line "Don't have an account?  Sign up!" → `/signup`.
  - **No input is rendered until a mode is chosen** (quirk: both look like sign-in choices, not tabs).
- **Step 2a — Email mode** (`auth_email-input`, placeholder `write your email`, label "Email*"): field + two buttons:
  - primary gradient **"Sign In with Password"** (padlock icon, `signin-with-password-button`) → swaps to a password form with "Keep me signed in." checkbox and "Forgot Password?" link (`forgot-password-button`).
  - outline **"Send OTP"** (`send-otp-button`) → OTP screen ("OTP Verification / Enter the Code we sent to your email at {email} / Check spam email if it's not in your inbox", resend line "Code expired. Resend Code", `resend-otp-button`).
  - `< Back` link (`signin-back-button`).
- **Step 2b — Phone mode** (`auth_phone-input`, type=number, placeholder `xxxx-xxxxxxx`, `+880` chip w/ BD flag + chevron): "Sign In with Password" / "Send OTP". Empty submit of password button → inline error **"Please enter a phone number"** (observed). Same Back link.
- **Validation & payloads (from client code):**
  - Empty signup field: "The field cannot be empty"; invalid email regex → "Invalid email address"; invalid BD phone → "Invalid mobile number".
  - Sign-in missing inputs: "Please enter email or phone number" / "Please enter a valid email address" / "Please enter a phone number".
  - Email regex: `^[a-zA-Z0-9]+([._-]?[a-zA-Z0-9]+)*@[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.[A-Z]{2,4}$` (case-insensitive).
  - `remember=true|false` cookie set on login based on "Keep me signed in".
  - OTP login payload: `{ email, phone, phoneCountryCode, isemail, otpCode, otpLimitId, isRememberMe }`.
  - Phone is normalised: `+880` + leading `0` stripped.
  - Forgot password (in-card) payload: `{ email, phoneCountryCode, phone, isEmail }` → success message "A Link is sent to your email address."
  - Auth endpoints: `POST /web-auth/api/v1/User/CheckUserIsExist`, `/UserOtp/{type}`, `/UserOtp/VerifySignUpOtp`, `/Login/OTPLoginB2C`, `/Login/LoginB2C`, `/Password/ForgotPassword`, `/Password/ResetPassword` (`jwt` header), `/Login/CheckUserSession` (GET), `/Login/LogoutB2C?deviceToken=`, `/User/register`.
- **Direct `/forget-password` visit**: renders **"Invalid Url"** (client state) and issues `GET /api/auth/csrf` + `POST /api/auth/signout`; `/forgot-password` is an empty shell. Password reset works only in-card, or via a tokenised link (`/forget-password?token=…&email=…` → payload `{email,newPassword,confirmPassword,token}`; success screen).

### /signup (`screens/signup-desktop.png`)
- Card "Sign up" / "Create an account".
- Fields: **Email*** (`type=email`, autofocus, placeholder `youremail@email.com`, `auth_email-input`) and **Mobile Number** (`type=number`, `+880` chip, placeholder `xxxx-xxxxxxx`, `auth_phone-input`; not marked required). There are **no name, NID, password or company fields at this step**.
- Primary button **"Send OTP"** (gradient; `Send OTP`).
- "Already have an account? Sign in" → `/signin`.
- "Or Sign up with" → Google + Apple icon buttons.
- Legal line: "By signing up you agree to our Terms & Conditions and Privacy Policy." (both open in new tab; "Terms &"/"Conditions" wrap awkwardly).
- Observed validation: entering `not-an-email` and pressing Send OTP shows **"Invalid email address"** under the email field and blocks the request (no network POST reached — confirmed by our request blocker).
- **OTP step:** "OTP Verification" heading + "Enter the Code we sent to your email at {email}…"; resend only after expiry ("Code expired. Resend Code"); errors: "Invalid Code, please try again by Resend code" / "Invalid or expired OTP"; verify payload `{ email, otpCode }`.
- **Set Password step:** title "Set Password"; Password field (eye toggle `auth_password_secret-toggle`) + **Confirm Password** (placeholder `Re-enter Password`); live rule checklist: *Use Uppercase & Lowercase letter*, *Combines letters and numbers*, *A special character (example: ~ # @ $ % & ! \*)*, *Includes 8-64 characters*. Mismatch errors: "Password doesn't match" / "Confirm Password field is required".
- **Success screen:** "Congratulations" / "Your account is ready to go! Explore all of the great deals at Takeoff Travels." + "Back to Home".
- `POST /User/register` on completion (payload shape not captured; likely `{email, phone, phoneCountryCode, password, …}` — inference).

### Sessions
- NextAuth v4. Anonymous `GET /api/auth/session` → `{}` with 200. Logout path (JS): server logout (Firebase token if notifications granted) → `next-auth signOut` → `POST /api/auth/purge-cookies` → unregister SW → redirect. `CheckUserSession` on web-auth with `jwt` header exists separately.

---

## 6. Search → results → booking funnel

### Entry
Default widget state on load (2026-12-29): Round Trip, From **Dhaka (DAC) — Hazrat Shahjalal International Airport**, To **Cox's Bazar (CXB)**, Departure **31 Dec 2026 (Thursday)**, Return **3 Jan 2027 (Sunday)**, 1 Traveller, Economy, Regular Fare.

### Test search performed
One-way, DAC → CXB, **2027-01-20** (selected via calendar "January 2027" → day 20; button became "Departure 20 Jan, 2027 Wednesday"). Search clicked.

**Resulting URL pattern:**
```
https://takeoffbd.com/flights?type=2&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=&adults=1&travel_class=1&fare_type=1
```
- `type=2` for One Way (despite default UI being Round Trip; mapping of 1/3 inferred).
- `travel_class=1` = Economy (matches `cabinClass:1` in POST); `fare_type=1` Regular, Student likely 2.
- `return_date=` empty for one-way; `adults=1`.

**Search API call** (see §7): `POST /flight/api/v1/Search` with
```json
{"tripTypeId":1,"routes":[{"origin":"DAC","destination":"CXB","departureDate":"2027-01-20"}],
 "adults":1,"childs":0,"infants":0,"cabinClass":1,"preferredCarriers":[],"prohibitedCarriers":[],
 "childrenAges":[],"promoCode":"","fareType":1,"isComboFare":false}
```
Response arrives as **two streamed `data:` envelopes** (batch 1: Air Astra 10 flights, `totalFlights:10`; batch 2: US-Bangla 10 flights, `totalFlights:20`, cumulative airlineFilters for both). 86.7 KB total. Selected fields in `data/search-results-summary.json`:
- **20 flights, 2 airlines**: US-Bangla (BS 141–159 odd numbers, 07:10–19:20, 55m/1h5m, ATR 72-600 or 737-800, 9 seats shown) and Air Astra (2A 441–463, 07:10–19:50, 1h5m, ATR 72, 5 seats shown).
- **Price points:** BS list 4,849 (→ **4,527** with code `TOTINTBS`, desc *"DISCOUNTS APPLIED FOR US BANGLA AIRLINE'S INTERNATIONAL FLIGHTS"* — applied on a domestic route) and 5,349 (→ 4,977). Air Astra 4,849 / 5,349 with dynamic discount code `TOTDOM2A` (desc "DISCOUNTS APPLIED FOR AIR ASTRA DOMESTIC FLIGHTS", 8 %, amount 257 — but list price stays 4,849 in UI). `minMaxPrice {min:4527,max:5349}`.
- **Fare facts:** `refundable: true` → UI "Partially Refundable"; cabin Economy, RBD "Q", fareBasis "QDOMO"; baggage 7 kg cabin + 20 kg check-in for adult; `isBrandedFareSearch: true`; `bookable: true`; `avlSrc:"#ecf000"` (seat availability colour code, shown as blue dot).
- Supplier count `totalSuppliers: 6`; `stops: []`; `currency: null` (hence mixed ৳/BDT rendering).
- `searchDuration: 1800.0` appears in each Search response (matches the 30:00 hold timer; unit not stated).

### Results page anatomy (desktop; `screens/results-desktop-top.png`)
1. Sticky navy header with Sign In/Sign Up.
2. White **search card** in "Modify" mode: same fields prefilled, gradient **Modify Search** button; Regular/Student fare tabs underneath.
3. Two-column body on `#F6FAFE`: left 280px filter rail, right results.
4. Sidebar: "Time Remaining 29:46" + orange progress bar; Departure date switcher with circular arrows; Price Range slider ৳4,527–৳5,349; Stops (Non-stop); Airlines (US Bangla ৳4,527, Air Astra ৳4,849); Flight Schedules (Departure/Arrival tabs; "Departure Dhaka: Anytime" + 4 time buckets); Baggage Policy; Refundability; Layover Time; Aircraft.
5. Header "Showing 20 Flights & 2 Airlines"; sort pills (Cheapest active w/ price, Fastest 55m, Earliest 07:10, More Sorts ▾); airline strip `BS (10) 4,527` / `2A (10) 4,849` with arrows.
6. Cards (10 mounted at a time, prev/next pagination): status pills row (Partially Refundable + blue dot; 9 seat(s) left); airline logo in `#FFFCF5` circle + name; time block (date label desktop-only, uppercase/lowercase oddity: times rendered `lowercase`), duration + dotted plane line + Non-stop; second time block; dashed divider row with "Recommended" pill (only on first card), gradient "View Details" + chevron; price column separated by dashed left border with coupon pill `TOTINTBS`, gradient price `BDT 4,527` + struck `BDT 4,849`, two pills.
7. Footer not visible in first viewport; page height ~3,388px; livechat bubble bottom-right.

### Filters / sorts behaviour observed
- More Sorts opens inline list (Early Departure, Late Departure, Early Arrival, Late Arrival) — no network call seen.
- Clicking the "Air Astra" label in the sidebar did not change card count/URL in our test (need to click the checkbox; not verified further).
- **Cheapest** sort default. Cards animate in with framer-motion; `flight_card_0…9`.

### Fare selection (`View Prices`)
- Clicking **View Prices** first shows a **full-screen white loading modal with the Takeoff Travel logo** (observed ~2–4 s), then the branded-fare modal (`screens/results-desktop-fares.png`):
  - Header: "More fare options available for your trip." + close ✕.
  - Trip strip: Dhaka → Cox's Bazar, airline logo + "US Bangla Airlines", "Wed, 20 Jan 27", "Departure at 10:25 - Arrival at 11:20" (blue dot separators).
  - Carousel cards: **Economy Lite BDT 4,849 (Selected, gold outline, check pill)**, **Economy Saver 6,349**, **Economy Value 9,000**, **Economy Flex 12,050** (4th card clipped; arrows overlay card edges).
  - Each card: "fare offered by airline", blue section headers "Baggage" (7.0 KG Cabin /Adult, 20 KG Check-In /Adult, teal ticks), "Meals & More" (red-ish minus icons for "Refund Allowed with Fee" & "Reissue Allowed with Fee"; tick for "Get complementary meal" [sic]; "Cabin Non-Smoking"; "Miles 0% / 50% / 75% / 100% Sky Star Miles Accural" [sic]).
  - Footer summary: One Way / Economy Lite / 10:25–11:20 / BDT 4,849; **Subtotal BDT 4,527** (orange) with small struck BDT 4,849 underneath — unexplained difference; gradient **Continue**.
  - Network: `POST /BrandedFare` `{itemCodeRef, uniqueTransID, segmentCodeRefs:[…]}` (all opaque base64); response is fare-family list (contents not fully saved; UI text above is the rendered result).
- **Continue** (observed): calls `GET /GeneralPurpose/SetUrlData?data=<gzip+base64 JSON>&uid=<uniqueTransID>&searchDate=<ISO>` (the payload includes `flightBookingData` with prices, fareType, tripTypeId, passengerCounts, bookingInfo{supplierId, uniqueTransID, itemCodeRef, refundable, …}, `bookingRemainingTime`). In our run the modal closed and the page did not navigate within ~6.5 s (screenshot showed results again); the SetUrlData response status/key was not captured, so the cause is unconfirmed. The chunk code at `raw/js/app_flights_page-…js` contains the exact follow-up: `router.push("/flight-booking?flightId=" + key + "&travel_class=" + cabinClassCode)` — so the intended route is `/flight-booking?flightId=B2C_Url_<uuid>&travel_class=<Y/etc>` (code path; not reached in our run).
- **Card-level "Select"** (fresh load, logged-out): no dialog, no URL change, no network request, no visible state change in our capture (`data/select-gate.json`). JS shows the click handler branches on a condition and otherwise calls the parent's `onSelect`; for a domestic one-way it appeared inert in our session.

### Booking gate / how far logged-out reach goes
- Browsing, all filters/sorts, full fare breakdown, branded-fare families and the 30-minute hold timer are **fully available anonymously** (no login prompt during search).
- **Account is required at `/payment`** (307 → `/signin?callbackUrl=%2Fpayment`) and at `/profile*`; `/flight-booking` with a cached state key would be the first authenticated step (code routes there after Continue; session timer 1,800 s continues on that page per code).
- Direct `/flight-booking` without state → `/alert?details=…` with **"Redis server down"** message, i.e. the server-side state cache is mandatory and the failure surfaces as a scary infra message. We did **not** click through to any passenger-details or payment form to avoid creating holds/bookings.

---

## 7. API / network observations

All evidence redacted (no cookies/tokens saved; `sxsrf` header values omitted). See `data/api-map.json`.

### Hosts
- Site/NextAuth: `takeoffbd.com` (`/api/auth/session|providers|csrf|signout|purge-cookies`).
- Flight/search API: `https://b2c-api.takeoffbd.com/flight/api/v1`.
- Auth API: `https://b2c-api.takeoffbd.com/web-auth/api/v1`.
- CDN: `cdn.takeoffbd.com` (`AdminUpload/...`, `AirlineLogosV2/{BS,2A}.svg`, `countryflags/BD.SVG`).
- Google Calendar API: `www.googleapis.com/calendar/v3/calendars/en.bd%23holiday@…/events?key=[REDACTED]&timeMin/timeMax` (1-year window; called twice, likely two timezones).
- Livechat: `livechat.takeoffbd.com/gPlexAIChatBot/public/scripts/sdk/client.min.js`.

### Auth handshake (anti-CSRF)
First call to `b2c-api` without a token returns **401** `{"error_msg":"invalid attempt to access"}` and sets an anti-forgery cookie; the client then retries with header **`sxsrf: <urlencoded base64 token>`**. Every request also sends **`platformtypeid: 1`**, `accept: application/json`, `content-type: application/json`, `referer`. Anonymous visitors get this automatically; no login involved. Parallel initial calls race (both 401, then both 200).

### Observed calls (anonymous)
| Method | Path | Request shape | Response shape |
|---|---|---|---|
| GET | `/flight/api/v1/GeneralPurpose/AirportsLastUpdateDate` | — | `{statusCode:200,message:null,data:{lastUpdateDate:"2026-04-07T17:25:56.301"}}` |
| GET | `/flight/api/v1/GeneralPurpose/GetCommonDashboardAPI?PlatformTypeId=1` | — | `{statusCode,message,data:{bannerTemplate[1],topAirlines[10],heroBannerTemplate[1],appMaintanance[],serviceList[4],holidayPackage[],hotDeals[8],specialOffers[],promotionalBanner[]}}` (12.7 KB) |
| GET | `/flight/api/v1/GeneralPurpose/GetAllAirportsForFrontEnd` | — | `{data:{airports:[8515 × {name,city,country,iata,isDomestic}]}}` (865 KB) |
| POST | `/flight/api/v1/Search` | JSON in §6 | **SSE-style text**: 2 × `data: {…}` envelopes, each with `airSearchResponseWithFilters{airSearchResponses[10],airlineFilters[minPrice,totalFlights],minMaxPrice,stops,totalFlights,totalSuppliers,currency}` |
| POST | `/flight/api/v1/BrandedFare` | `{itemCodeRef, uniqueTransID, segmentCodeRefs[]}` | fare families (Economy Lite/Saver/Value/Flex with prices & features) |
| GET | `/flight/api/v1/GeneralPurpose/SetUrlData?data=<gzip+b64>&uid=<id>&searchDate=<ISO>` | — | `{statusCode:200,data:{key:"B2C_Url_<uuid>"}}`; **also called with `data=undefined&uid=undefined`** on every results load (bug) |
| GET | `/flight/api/v1/GeneralPurpose/GetUrlData?key=B2C_Url_<uuid>` | — | `{data:{data:"undefined",searchDuration:1798.883}}` (same bug) |

Envelope for flight API: `{statusCode, message, data}` (camelCase), unlike FarhanTrip's `{status, status_code, message}`.

### Auth endpoints (from JS chunk `raw/js/524-…js`, base `…/web-auth/api/v1`)
`POST /User/CheckUserIsExist`, `POST /UserOtp/{type}{params?}`, `POST /UserOtp/VerifySignUpOtp` (`{email, otpCode}`), `POST /Login/OTPLoginB2C` (`{email, phone, phoneCountryCode, isemail, otpCode, otpLimitId, isRememberMe}`), `POST /Login/LoginB2C`, `POST /Login/LogoutB2C?deviceToken=`, `GET /Login/CheckUserSession` (`jwt` header), `POST /User/register`, `POST /Password/ForgotPassword` (`{email, phoneCountryCode, phone, isEmail}`), `POST /Password/ResetPassword` (`{email,newPassword,confirmPassword,token}` + `jwt` header), `POST /Common/FirebaseDeviceMapping`, `GET /UserPushNotification/GetAllUnReadNotificationByUserId`, `PUT /UserPushNotification/Update?pushNotificationId=`, `POST /GeneralPurpose/ContactUs` (flight API).

### NextAuth
`GET /api/auth/session` → `{}`; `GET /api/auth/providers` → `google`, `facebook`, `apple` (oauth), `signIn` (credentials, `id:signIn`); `GET /api/auth/csrf`; `POST /api/auth/signout` fired by `/forget-password`; `POST /api/auth/purge-cookies`.

### Client-side behaviours worth noting
- Spring-style backends, but responses are streamed as `data:` lines; the client reads via `fetch` streaming with `openWhenHidden` (custom helper reads `cf-ray-status-id-tn` response header for RUM).
- App retries 401 up to 4 times (incremental retry counter in API wrapper); first-load dashboard calls all double-fire due to parallel hydration.
- Sentry breadcrumbs (`(0, eI.U_)(flightBookingData)`) and Cloudflare RUM (`POST /cdn-cgi/rum`) are active.

---

## 8. Content inventory (`data/*.json`)

- **Airlines** (`data/airlines.json`): 10 "top airlines" from dashboard: **US Bangla Airlines, Air Astra, Novo Air, Biman Bangladesh Airlines, Qatar Airways, Singapore Airlines, Emirates Airlines, Malaysia Airlines, Turkish Airline, Cathay Pacific Airways** (each with `airlineId` and CDN SVG). In search: `BS` 10 flights, `2A` 10 flights. Business-class page names 10 carriers (Singapore, Qatar, Turkish, Emirates, Etihad, Cathay Pacific, Malaysia, Oman Air, Thai, Biman). Traveller popover cabin classes: `Economy/Premium Economy, Premium Economy, First/Business, Business, First Class`.
- **Airports** (`data/airports.json`): **8,515** entries from the API; **10 flagged `isDomestic`**, of which only 8 are Bangladesh (DAC, CXB, CGP, ZYL, RJH, JSR, BZL, SPD). Two bogus domestic entries: **`fau` / Vagar / "fake airport"** and **`BDZ` / Baindoung / "Baindoung Airport"** (data-quality defect). The entire list is downloaded to every visitor.
- **Hot deals / blog posts** (`data/homepage-content.json`): 8 items, ids 9–16: "Book Your Flight at the Best Rates…"; "Fly from Dhaka to 140+ Destinations with **Ethiopian Airlines**" (URL `best-deal-in-air-astra-…`, banner says Air Astra — naming mismatch); "Fly Air Astra at Exclusive Fares"; "Enjoy Up to 16% Off with China Southern Airlines!"; "Canton Fair Is Calling — Starts October 15, 2026!"; "International Student Deal"; "Qatar Airways Premium Class Fare 10% Discount"; "Qatar Airways Special Discount in Business Class!". Each `/blog/<webUrl>`.
- **Banners:** `bannerTemplate` one image ("Best Deal in Air Astra"); `heroBannerTemplate` active "Due to the 3 Days Bank Holiday" (dated 2026-12-29).
- **Services:** serviceCode → name: 1 Flight (featured), 7 Hotel, 2 Holiday, 3 Visa (others not featured).
- **Trust/licences:** MoCAT 0000972 · IATA 42310273 · DBID 476189542; badges IATA, DBID, ECAB, Saudi partner, ATAB (assets under `/images/footer/V2/{Iata,dbid,ecab,saudi,atab}.svg`).
- **Payments:** bKash, Nagad, Mastercard, DBBL, Visa, ATM.
- **Contact:** support@takeoffbd.com · +88 01779999938 · +88 09647778899 · 24/7 · Alam Bhaban, House #51, 1st floor, Road No. 17, Banani C/A, Dhaka-1213 · View Map link (all footer anchors point to `/`).
- **Social:** facebook.com/takeofftravelbd · instagram.com/takeofftravelsbd · youtube.com/@takeofftravels9509.
- **FAQ** (`/faq`, 13 Qs, all collapsed): purchase process, contact details, debit/credit card use, special meal, credit-card booking process, domestic flights, pay later, hard-copy receipt, card surcharge, convenience fee, convenience-fee refundability, multi-city fare, multi-city domestic/international applicability.
- **Business-class page content:** 11 benefit bullets, "What's It Like Flying Business Class?" copy, 3 blocks (Unwind in Full Comfort / Work or Rest, Your Way / Savor Every Bite at 35,000 ft), 10 airline list, 10 FAQs (cost, deals, change/refund, safety, booking, support, special fares).
- **Apps:** Google Play `com.triplover.user`; App Store `id6462388200`; meta `al:android:package` `com.takeoffbd.user`, `al:ios:url` / `al:android:url` `takeoffbd://`; tagline "Explore the world with us".
- **About:** founded 2013; 24/7 support; mission/vision/goals; "Takeoff Travels Starter Kit" culture section; partner mentions Air Astra, China Southern, Air India.

---

## 9. Borrow-worthy patterns / weaknesses to beat

### Borrow-worthy
1. **Student Fare tab** with explicit eligibility/documents paragraph right at the widget (Uddol can do a clear, verified "Student fare" explainer rather than a tooltip).
2. **Route + cabin summary on mobile results** (`DAC → CXB`, "Jan 20 · 1 Traveler · Economy") with one-tap edit and filter icons — much better than re-flowing the whole widget.
3. **"Holding your fare for mm:ss"** urgency + visible countdown on results (30 min) — clear expectation-setting.
4. **Fare-family comparison modal** with scannable inclusions, "Selected" state and sticky summary+Continue; good pattern to refine (Uddol should fix its price-consistency and icon semantics).
5. **Filter rail with airline brand block** (logo + count + from-price), schedule time-of-day cards, and multi-faceted collapsible sections — strong for a fare-savvy BD audience.
6. **Holiday-aware datepicker** (local holiday names on dates) — cheap localisation win.
7. **Ticket-stub card** with notches/dashed divider (Takeoff's most distinctive component) and "Recommended"/"seats left"/"coupon code" micro-badges — Uddol's paper/ink motif can execute this idea far better.
8. **Mobile filter bottom sheet** with drag handle — smoother than a full page.
9. **Return-field helper** "Bigger savings on return flight" instead of silently hiding the return date on one-way.
10. **Streamed search batches** (first airline results in ~1.8 s while the rest load) — perceived speed.

### Weaknesses / bugs to beat
- **Dead bottom nav**: wrapper has `hidden` + `grid`, so the 4-tab mobile bar never shows. No persistent mobile navigation at all.
- **Hero removed on mobile**, so no value proposition or visual identity above the fold; only gradient + widget.
- **Auth UX**: `/signin` shows two large "Email Address"/"Mobile Number" buttons but no field until one is clicked; then primary "Sign In with Password" looks like the login submit before any password field exists; "Send OTP" under email mode sends email OTP (unclear). Header keeps Sign In/Sign Up pills visible on the auth pages (redundant). Lots of empty vertical space in card; `< Back` at the bottom below "Sign up!".
- **Route debris**: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/blog` render empty header/footer shells; `/forget-password` directly shows "Invalid Url" and signs you out; legacy `/terms/`, `/faq/` etc. in robots.
- **Infra error leaked to users**: invalid `/flight-booking` state redirects to `/alert` saying **"Redis server down. Brace yourself…"**; `/umrah` says "Sorry! We did not find any suitable option"; `/hotel`, `/holiday`, `/visa` just show the flight home widget.
- **Pricing inconsistencies**: filters use `৳` while cards use `BDT`; fare modal selects 4,849 but Subtotal says 4,527 with a struck 4,849 and no explanation; US-Bangla domestic fares carry `TOTINTBS` with description "DISCOUNTS APPLIED FOR US BANGLA AIRLINE'S INTERNATIONAL FLIGHTS"; `TOTDOM2A` discount amount exists for Air Astra but price stays 4,849.
- **Fare card sameness**: all four fare families list identical baggage/meal/refund text and differ only by name, price and "Miles %"; "Get complementary meal" typo; "Accural" typo; red minus icons for "Allowed with Fee"; carousel arrows overlap card text; 4th card clipped with no scroll affordance.
- **Select button appears inert** logged-out (no sign-in prompt, no fare modal, no navigation); only View Prices → Continue does anything; Continue path didn't navigate in our session after `SetUrlData`.
- **Data quality**: 8,515-airport blob includes "fake airport" and "BDZ Baindoung" flagged domestic; hot-deal "Ethiopian Airlines" title on an Air Astra card/URL; app package mismatch (`com.triplover.user` vs meta `com.takeoffbd.user`; `al:ios:url` shared).
- **Results count vs mounted cards**: "Showing 20 Flights & 2 Airlines" but only 10 `flight_card_*` nodes; no page-size control; no indication that 10 more exist beyond prev/next.
- **No fare rules/baggage on the card** until expanding; no "cheapest vs fastest" explanation; no nonstop-only toggle in main bar; filters don't show active count on desktop (mobile icon did).
- **Content/SEO**: sitemap omits `/flights`, only 8 URLs; blog index empty though posts exist; many footer contact/licence links are `href="/"`; no cookie consent; copyright still 2025; duplicate `data-testid="select-button"` on both buttons (and `departure-date-input-form-1` twice) — fragile test hooks.
- **Performance**: every page pulls an 865 KB airport list + 55 JS chunks; two Google Calendar calls; livechat SDK; 5 fonts; 192 KB homepage HTML (RSC payload repeated). Uddol can defer airport list (search-as-you-type API) and trim JS.

---

## 10. Do-not-copy list + evidence index

**Do not copy:** Takeoff Travels / TakeOff logo, wing-T mark, tagline ("Explore the world with us", "More than just travel"), navy `#064888` + gold `#D39F0A`/gradient `#FCBA19→#F89621` identity, sunset plane hero video, ticket-stub notch styling as-is, "It's Time to Take Off / Explore The World" copy, "Save Big with Limited-Time Travel Offers", "Bigger savings on return flight", "More fare options available for your trip", "We are holding your fare for", sunburst/landmark sign-in illustration, fare-family naming (Economy Lite/Saver/Value/Flex), any airline/partner logos, blog copy, "TOTINTBS/TOTDOM2A" codes, or the exact search-card layout. Airline names, airport/IATA data and factual licence numbers are public facts; Uddol should source its own airport data with correct domestic flags.

**Evidence index**
- Screens (18): `screens/home-desktop.png`, `home-mobile.png`, `home-desktop-datepicker.png`, `home-desktop-travellers.png`, `home-desktop-airport-dropdown.png`, `home-mobile-menu.png`, `signin-desktop.png`, `signin-desktop-email-mode.png`, `signin-mobile.png`, `signup-desktop.png`, `signup-desktop-bademail.png`, `results-desktop-top.png`, `results-desktop-details.png`, `results-desktop-fares.png`, `results-mobile-top.png`, `results-mobile-filter-drawer.png`, `profile-mybookings-redirect-desktop.png`, `booking-invalid-desktop.png`.
- Data: `data/styles.json` (tokens/fonts/motion), `data/pages.json` (route map), `data/api-map.json`, `data/airlines.json`, `data/airports.json`, `data/homepage-content.json`, `data/footer.json`, `data/search-results-summary.json`, `data/fare-modal.json`, `data/fare-continue2.json`, `data/results-interactions.json`, `data/home-dom.json` / `home-interactions.json` / `home-probe.json`, `data/auth.json`, `data/signin-modes.json`, `data/select-gate.json`, `data/booking-forget.json`, `data/results-mobile.json`, `data/mobile-filter.json`.
- Scripts: `scripts/lib.js`, `home.js`, `home-interactions.js`, `home-probe.js`, `widget-probe.js`, `datepicker-probe.js`, `airport-dropdown.js`, `auth.js`, `signin-modes.js`, `search.js`, `results.js`, `fares-gate.js`, `select-gate.js`, `fare-continue.js`, `fare-continue2.js`, `booking-forget.js`.
- Raw: `raw/home.html`, `raw/robots.txt`, `raw/sitemap.xml`, `raw/css/*.css` (6), `raw/pages/*.html` (20), `raw/api/*.json` (dashboard 12.7 KB, airports 865 KB), `raw/search/search-api.json`, `raw/js/` (4 key chunks: auth `524…`, flights page `app_flights_page…`, API client `3309…`, layout), `raw/bd_flag.svg`, `raw/widget.html`.

**Blockers / caveats**
- Branded-fare "Continue" did not reach `/flight-booking` in our capture; the `/flight-booking?flightId=…&travel_class=…` route is documented from the JS code path, and the logged-out invalid-state behaviour was verified directly. Passenger-details fields and payment providers are **not** documented here (gate stops at account-required `/payment`).
- `SetUrlData` response status after Continue was not captured (may have failed silently), so "why Continue stayed on results" is unconfirmed.
- The `/signin` password-screen details and post-OTP signup screen are from client JS strings/state machine, not visually captured (no OTP triggered).
- Vision tool rate-limited during part of the run; visual descriptions were cross-checked against DOM/CSS/computed styles and pixel-level screenshots.
