#!/usr/bin/env python3
"""Build normalized inventory JSON files from captured raw/data outputs (FlyGhuri site recon)."""
import json, os, re, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda *p: os.path.join(ROOT, *p)
def load(p):
    with open(D(p)) as f: return json.load(f)
def save(name, obj):
    with open(D('data', name), 'w') as f: json.dump(obj, f, indent=2, ensure_ascii=False)

home = load('raw/api-home.json')
home_data = home['data']
airlines = load('raw/api-airlines-p1.json')
results = load('data/search-results.json')
flight_api = load('raw/api-flight-results.json')

def strip_html(s):
    s = re.sub(r'<[^>]+>', ' ', s or '')
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()

# ---------------- nav / footer / url map ----------------
probes = {
 'about-us': 200, 'careers': 200, 'press-media': 200, 'partners': 200, 'faq': 200,
 'privacy-policy': 200, 'terms-and-conditions': 200, 'cancellation-reissue-policy': 200,
 'hotel': 200, 'booking': 200,
 'refund-policy': 404, 'hotels': 404, 'visa': 404, 'visas': 404, 'offers': 404, 'offer': 404,
 'deals': 404, 'promotions': 404, 'blog': 404, 'contact': 404, 'contact-us': 404,
 'explore': 404, 'flights': 404, 'my-bookings': 404, 'terms': 404, 'conditions': 404,
 'robots.txt': 200, 'sitemap.xml': 200,
}
save('routes-probe.json', {
 'note': 'HTTP status probed with curl (unknown paths and robots.txt/sitemap.xml serve the Next.js not-found page with HTTP 200 or 404 as shown; robots/sitemap return the HTML not-found shell, not real files)',
 'routes': probes,
})

save('nav-footer-url-map.json', {
 'header': {
   'desktop': [
     {'label': 'logo', 'href': '/', 'note': 'fg-logo.png (orange "fly", purple "ghuri")'},
     {'label': 'Sign In', 'href': '/auth/login', 'style': 'outline pill, user icon'},
     {'label': 'Sign Up', 'href': '/auth/signup', 'style': 'solid primary pill'},
   ],
   'note': 'No link navigation in header on any page. Height 64px, fixed. Transparent over homepage hero; solid primary-600 (#572BB4) on inner pages and results.',
   'mobile_drawer': [
     {'label': 'Flights', 'href': '/'},
     {'label': 'About Us', 'href': '/about-us'},
   ],
 },
 'footer': {
   'brand_col': {
     'tagline': 'Your trusted travel partner for flights, visas, and unforgettable journeys around the world. Online booking made simple.',
     'socials': [
       {'label': 'Facebook', 'href': 'https://www.facebook.com/flyghuri'},
       {'label': 'Twitter/X', 'href': '#', 'note': 'placeholder'},
       {'label': 'Instagram', 'href': '#', 'note': 'placeholder'},
       {'label': 'LinkedIn', 'href': 'https://www.linkedin.com/company/flyghuri/posts/?feedView=all'},
     ],
   },
   'columns': {
     'Quick Links': [('About Us', '/about-us'), ('Careers', '/careers'), ('Press & Media', '/press-media'), ('Partners', '/partners')],
     'Policies': [('FAQ', '/faq'), ('Privacy Policy', '/privacy-policy'), ('Terms & Conditions', '/terms-and-conditions'), ('Cancellation & Reissue Policy', '/cancellation-reissue-policy')],
     'Contact': [('support@flyghuri.com', 'mailto:support@flyghuri.com'), ('Upcoming App: Google Play badge', None), ('Upcoming App: App Store badge', None)],
   },
   'badges': [
     {'caption': 'APPROVED BY', 'image': '/assets/partners/iata.png', 'alt': 'IATA'},
     {'caption': 'REGISTERED AT', 'image': '/assets/partners/dnb.webp', 'alt': 'D&B', 'href': 'https://www.dnb.com/business-directory/company-profiles.flyghuri_aviation.1bbed623230b41b8eed402e32d093490.html'},
   ],
   'payments': ['bKash', 'Nagad', 'Visa', 'Mastercard', 'Amex'],
   'copyright': '© 2026 FlyGhuri. All rights reserved. | flyghuri.com',
 },
 'reachable_sections': {
   'flight_search': '/ (home widget) -> /search-results?tripType=...',
   'hotel': '/hotel (placeholder: "Hotel Bookings / Feature Under Development")',
   'visa': 'No dedicated page; promoted via home carousel (Thai visa ৳5,600) + WhatsApp number',
   'offers_promotions': 'No dedicated page; home promotions carousel + ad banners from /api/v1/home',
   'about': '/about-us', 'careers': '/careers', 'press_media': '/press-media', 'partners': '/partners',
   'faq': '/faq (Coming Soon)', 'legal': ['/privacy-policy', '/terms-and-conditions', '/cancellation-reissue-policy'],
   'booking': '/booking (requires searchId + sequenceCode; errors without)',
 },
 'not_found_probes': [k for k, v in probes.items() if v == 404],
})

# ---------------- content outline ----------------
def page(p):
    return load(f'data/page-{p}.json')
outline = {}
for slug in ['about-us', 'careers', 'press-media', 'partners', 'faq', 'privacy-policy', 'terms-and-conditions', 'cancellation-reissue-policy', 'hotel', 'booking']:
    d = page(slug)
    outline[slug] = {
        'url': d['url'], 'title_tag': d['title'], 'h1': next((h['text'] for h in d['headings'] if h['tag'] == 'H1'), None),
        'headings': [f"{h['tag']}: {h['text']}" for h in d['headings'] if h['tag'] in ('H1', 'H2', 'H3') and h['text'] not in ('Quick Links', 'Policies', 'Contact')],
        'body_chars': len(d['bodyText']),
    }
outline['terms-sections'] = [s['heading'] for s in load('data/terms-sections.json')]
save('content-outline.json', {
 'meta_note': 'Every page shares the same <title> "Flyghuri - Find Your Perfect Flight", the same meta description "Search, compare, and book flights to anywhere in the world", and no per-page OG/Twitter tags were observed.',
 'pages': outline,
 'home_copy_themes': [
   'Headline "Find Your Perfect Flight" / sub "Search, compare, and book flights to anywhere in the world"',
   'Deals: "Best Flight Deals — Top low-price flights picked for you — book before seats run out"',
   'Destinations: "Most Popular Places — Top destinations our travelers love to visit" (Dubai, Tokyo, Bangkok, Paris, Sydney with "From $x" prices, not linked)',
   'Airlines: "Top Airlines — Most booked airlines by our travelers" (24 logos)',
   'Promotions carousel: Senior Citizen Fare launch, Thai visa ৳5,600, SalamAir now live (contact numbers inside artwork/copy)',
   'Ad banners: Visa; Standard Chartered debit/credit cards (no click-through URLs set)',
 ],
})

# ---------------- trust / compliance ----------------
tnc = '\n'.join(s['containerText'] for s in load('data/terms-sections.json'))
save('trust-compliance.json', {
 'certifications_badges': [
   {'label': 'APPROVED BY', 'mark': 'IATA', 'asset': '/assets/partners/iata.png', 'evidence': 'footer, all pages'},
   {'label': 'REGISTERED AT', 'mark': 'Dun & Bradstreet (D&B)', 'asset': '/assets/partners/dnb.webp', 'link': 'https://www.dnb.com/business-directory/company-profiles.flyghuri_aviation.1bbed623230b41b8eed402e32d093490.html'},
 ],
 'claims': [
   'About: "one of Bangladesh\'s most trusted travel platforms"; "next-generation online travel platform"; services: Flight Bookings, Hotel Reservations, Holiday Packages, Visa Services, Umrah & Hajj, Corporate Travel.',
   'Partners: "All our airline partners are IATA-accredited carriers"; GDS/NDC partners: Sabre, Galileo (Travelport), TPConnects; airline partners: Air Arabia, AirAstra, Emirates, Oman Air, Ethiopian Airlines.',
   'Footer: 24/7 support implied by About ("24/7 Customer Support"); footer tagline "Your trusted travel partner for flights, visas, and unforgettable journeys".',
   'Terms: 18+ eligibility; governed by laws of Bangladesh; exclusive jurisdiction Dhaka courts; account deletion via Profile > Manage Data > Delete Account, completed within 72 hours.',
 ],
 'contacts': {
   'support_email': 'support@flyghuri.com',
   'general_email': 'info@flyghuri.com',
   'phone_about_privacy': '09609-006288',
   'phone_terms': '+880 1977 799 922',
   'whatsapp_promos': '+880 1304-006655 / 01304006655',
   'address_about': '2 Naya Paltan, Rupayan FPAB Tower, Level-8, Suite-C8, Dhaka, Bangladesh',
   'address_terms': '02 Naya Paltan, Rupayan FPAB Tower, Level-8, Suite-C8, Dhaka-1000, Bangladesh',
   'social': ['facebook.com/flyghuri', 'linkedin.com/company/flyghuri'],
 },
 'payments_ui': ['bKash', 'Nagad', 'Visa', 'Mastercard', 'Amex'],
 'payments_terms_mentions': ['card', 'mobile banking', 'EMI (EMI charge deducted from refund)', 'bank transfer', 'approved payment methods'],
 'fees_bdt': {
   'domestic': {'refund': 300, 'reissue': 200, 'void': 300, 'note': 'Adult/Child'},
   'international': {'refund': 1500, 'reissue': 500, 'void': 1000, 'note': 'Adult/Child'},
   'refund_timeline': '10–12 bank working weeks minimum after deducting Flyghuri service fee; service charges non-refundable',
   'ticket_actions': {'void': 'cancellation on same calendar day (select airlines only)', 'refund': 'voluntary/involuntary after purchase date', 'reissue': 'date/time change (fee + fare difference)'},
 },
 'policy_rules': {
   'cancellation_reissue': ['Requests must be confirmed/executed at least 48h before departure; later may incur no-show charge', 'All requests processed only on explicit user confirmation', 'Standard service charge may apply; EMI charge deducted on EMI bookings', 'Refunds to original payment method (card, mobile banking); convenience charge on additional reissue payments'],
   'bank_transfer': 'Available 10:00 AM–11:59 PM daily; complete transfer within 20 minutes; verification 1–2 business hours; include booking ID in remarks',
   'privacy': ['Collects: name, email, phone, passport details, payment info, travel preferences, IP, device/browser data, booking history', 'Shares with airlines/hotels/suppliers and payment gateways; "We do not sell, rent, or trade" personal data', 'Cookie categories: Essential, Analytics, Preference, Marketing', 'Contact for privacy: info@flyghuri.com / 09609-006288'],
 },
})

# ---------------- visual identity ----------------
save('visual-identity.json', {
 'palette': {
   'primary': {
     '50': '#F2EEF9', '100': '#E2DBF2', '200': '#C9BBE7', '300': '#AB95DA', '400': '#8666C9',
     '500': '#6B44BD', '600': '#572BB4', '700': '#472394', '800': '#361B70', '900': '#25124C', '950': '#160B2D',
     'source': 'CSS custom properties --primary-50..950 (rgb triplets) on :root; also overridable via localStorage keys primary_theme_vars / primary_theme_tone'
   },
   'accent_orange': {'500': '#F97316', '600': '#EA580C', '400': '#FB923C', 'source': 'Tailwind orange scale classes (text-orange-500/600, bg-orange-500); logo "fly" is orange'},
   'neutrals': {'page_bg': 'rgb(243,244,246) gray-100 on homepage; near-white/very light cool gray on inner pages and results', 'card': '#FFFFFF', 'text': 'gray-900/800 headings, gray-500/600 body'},
   'gradients': ['primary-600 -> primary-700 buttons', 'primary-50 -> primary-100/50 chips', 'hero background image /assets/bg/bg-brand.jpg (peach-to-lavender gradient with orange & purple road/ribbon graphics, dotted world map, skyline silhouettes, flight arcs)'],
 },
 'typography': {
   'font': 'Inter (next/font google, variable __Inter_7c7bf3; --font-inter)',
   'weights_used': ['font-medium', 'font-semibold', 'font-bold', 'font-black'],
   'style': 'Geometric/humanist sans throughout; heavy black headings (font-black), small uppercase section eyebrows, pill labels. No serif.',
   'sizes_observed': {'home_h1': 'text-xl sm:text-2xl md:text-3xl font-black', 'home_h2': 'text-2xl md:text-3xl font-black', 'body': 'text-sm / text-base'},
 },
 'logo': {'file': 'https://flyghuri.com/assets/fg-logo.png', 'dimensions': '1200x349 (displayed h-9/h-10)', 'design': 'lowercase wordmark "flyghuri": "fly" orange, "ghuri" deep purple, orange dot over i; white version used over purple header/hero artwork'},
 'brand_assets': ['/assets/bg/bg-brand.jpg (hero background, 1672x941)', '/assets/business-banner.jpg (Qatar Business Class banner)', '/assets/fg-logo.png', '/assets/favicon.png', 'ghuri.s3.amazonaws.com promotional images generated with ChatGPT-style artwork'],
 'layout_motifs': [
   'Centered white search card floating over full-bleed illustrated hero; Flight/Hotel pill tabs overlapping the card top edge',
   'Dotted world map + curved flight-path arcs with two airplane silhouettes (orange left, purple right)',
   'Rounded-2xl cards with very light borders and soft shadows; pill chips and pill buttons; 2xl radii',
   'Purple gradient primary buttons (from-primary-600 to-primary-700, hover:scale-105)',
   'Orange accent for logo + strikethrough original prices + ad labels',
   'Deal/destination cards with image backgrounds and white overlay text (Bangkok card has 359x541 portrait aspect)',
   'Floating right-edge age-calculator tab (purple) with drawer, plus floating bottom-right airplane/quick-action button on all pages',
   '24-airline logo wall in 6-col x 4-row white cards',
 ],
 'recognizability': 'Purple (#572BB4) + orange identity, orange "fly" wordmark, illustrated gradient hero with world-map motif, pill-tabbed white search card, dense rounded-card results page, and constant purple gradient CTAs.',
})

# ---------------- home content ----------------
save('home-content.json', {
 'breaking_news': [{'text': n['text'], 'from': n['from_date'], 'to': n['to_date'], 'active': n['is_active']} for n in home_data['breaking_news']],
 'promotions': [{'id': p['id'], 'title': p['title'], 'description_text': strip_html(p['description']), 'image': p['image'], 'thumbnail': p['thumbnail']} for p in home_data['promotions']],
 'ad_banners': home_data['ad_banners'],
 'lowest_fare': [{
    'origin': f"{f['origin']['city']['name']} ({f['origin']['iata']})", 'destination': f"{f['destination']['city']['name']} ({f['destination']['iata']})",
    'departure_date': f['departure_date'], 'return_date': f['return_date'], 'airline': f['airline']['name'], 'net_fare_bdt': f['net_fare']} for f in home_data['lowest_fare']],
 'top_airlines': home_data['top_airlines'],
 'popular_destinations': [
    {'name': 'Dubai, UAE', 'price': 'From $450', 'note': 'Direct flights available', 'badge': 'HOT', 'image': 'unsplash photo-1512453979798-5ea266f8880c'},
    {'name': 'Tokyo, Japan', 'price': 'From $620', 'note': 'Fastest visa processing', 'badge': None, 'image': 'unsplash photo-1528164344705-47542687000d'},
    {'name': 'Bangkok, Thailand', 'price': 'From $320', 'note': 'Most booked destination', 'badge': 'POPULAR', 'image': 'unsplash photo-1516483638261-f4dbaf036963'},
    {'name': 'Paris, France', 'price': 'From $540', 'note': 'Top-rated experience', 'badge': 'NEW', 'image': 'unsplash photo-1499856871958-5b9627545d1a'},
    {'name': 'Sydney, Australia', 'price': 'From $780', 'note': 'Best winter escape', 'badge': None, 'image': 'unsplash photo-1518548419970-58e3b4079ab2'},
 ],
})

# ---------------- airline directory ----------------
save('airlines.json', {
 'source': 'GET https://api.flyghuri.com/api/v1/airline?page=1&limit=100',
 'total': airlines['metaData']['pagination']['total'],
 'pages': airlines['metaData']['pagination']['numPage'],
 'page1_count': len(airlines['data']),
 'page1': [{'iata': a['iata'], 'name': a['name'], 'country': (a.get('country') or {}).get('name'), 'logo': a['logo']} for a in airlines['data']],
})

# ---------------- search flow ----------------
mr = flight_api['data']['matchedFlights']
prices = sorted(float(f['displayPrice']['totalFare']['net_fare']) for f in mr)
save('search-flow.json', {
 'widget': {
   'tabs': ['Flight', 'Hotel (links to /hotel placeholder)', 'AD (ad label)'],
   'trip_types': ['One Way', 'Round Trip (default)', 'Multi City'],
   'cabin_classes': ['Economy', 'Premium Economy', 'Business', 'First Class'],
   'fields': ['origin (default Dhaka DAC)', 'destination (default Cox\'s Bazar CXB)', 'swap button', 'departure date (default today 29 Dec 2026; hint "Select Date to save extra")', 'return date (default 31 Dec 2026)', 'travellers (default 1 Traveler / 1 Adult)', 'fare type chips: Regular, Student, Senior, Umrah', 'preferred airline select', 'SEARCH button'],
   'traveler_segments_visible': ['Adult', 'Child', 'Kid', 'Infant (from search query params adult/child/kid/infant; only Adult default visible)'],
   'datepicker': 'custom calendar popover: month header with chevrons, 7-col grid, day buttons h-9 rounded-lg; no native input',
   'no_cabin_baggage_option_in_widget': True,
   'age_calculator_drawer': 'floating right tab on every page; DOB + optional departure date; shows years/months/days, total days, and "Infant (under 2)" label; not part of search',
 },
 'executed_search': {
   'performed_at_utc': '2026-12-29T14:30Z', 'route': 'DAC -> CXB', 'trip_type': 'OneWay', 'departure_date': '2027-01-20', 'adult': 1, 'class': 'Economy', 'fare_type': 'Regular',
   'results_url': results['url'],
   'results_url_params': ['tripType', 'adult', 'child', 'kid', 'infant', 'class', 'fareType', 'origin', 'destination', 'departureDate'],
 },
 'results_page': {
   'header': 'solid purple header with logo + Sign In / Sign Up',
   'summary_bar': 'back arrow, route "DAC - CXB", date "Jan 20, 2027", "1 Passenger", "Modify Search" dropdown',
   'sidebar': [
     {'filter': 'Time Remaining', 'detail': 'countdown mm:ss from 20-minute search expiry (19:49 observed)'},
     {'filter': 'Price Range', 'detail': 'range slider, shows "Starts from BDT 4,590.00 - BDT 8,654.00 against your search. Price is subject to change."'},
     {'filter': 'Search Flight Number', 'detail': 'text input placeholder "e.g. XX 238, XX 2355", helper "Separate multiple flights with commas"'},
     {'filter': 'Transit Hours', 'detail': 'dual range slider 0h-1h (values 0 and 1 observed)'},
     {'filter': 'Flight Schedules', 'detail': 'Departure / Arrival toggle; buckets 12 AM-06 AM, 06 AM-12 PM, 12 PM-06 PM, 06 PM-12 AM ("Departure: Anytime")'},
     {'filter': 'Baggage Allowance', 'detail': 'checkbox "1 Pc - 20 kg (28)"'},
     {'filter': 'Airlines', 'detail': 'per-airline cheapest fares: BS BDT 4,590, 2A BDT 4,638, BG BDT 5,663 (with logos)'},
   ],
   'sorts': ['Cheapest (default)', 'All Airlines', 'Stopover', 'All Fare'],
   'date_navigation': ['Prev Day', 'Next Day'],
   'card_anatomy': ['airline logo + name', 'flight number', 'departure time/airport/date', 'Direct + duration + dotted flight path', 'arrival time/airport/date', 'price + orange strikethrough original price', 'badges: R (refundable), seats left, 20 KG baggage, RBD booking class', 'actions: View Detail dropdown, Change Class (some), Select (or View Fares for multi-fare options)'],
   'result_count': len(mr),
   'price_range_bdt': [prices[0], prices[-1]],
   'carriers_in_results': sorted(set(l['airlines']['full'] for f in mr for l in f['legs'])),
   'observed_fare_classes': sorted(set(l.get('fareClass') or (l.get('bookingClass') if isinstance(l.get('bookingClass'), str) else None) for f in mr for l in f['legs'] if (l.get('fareClass') or isinstance(l.get('bookingClass'), str))), key=str),
   'notes': ['"View Detail" opens a fare-details panel (accordion); some cards expose "Change Class" / "View Fares".', 'Clicking Select was NOT performed (stop before booking). Selecting route leads to /booking with searchId + sequenceCode (booking chunk reads those query params; /booking without them shows "Missing search ID or sequence code").'],
 },
 'fare_envelope': {
   'results_ttl': 'expire_at 20 minutes after search (2026-12-29 20:50:18 for search at 20:30:18)',
   'api_total': 28,
   'first_flight_fields': list(mr[0].keys()),
   'leg_fields': list(mr[0]['legs'][0].keys()),
 },
})

# ---------------- API observations ----------------
save('api-observations.json', {
 'site_hosts': ['https://flyghuri.com (Next.js App Router behind nginx/1.24.0 Ubuntu; x-nextjs-cache HIT; X-Powered-By Next.js)'],
 'api_hosts': ['https://api.flyghuri.com (REST base /api/v1; media /media/...; WebSocket wss://api.flyghuri.com/ws/chat/inbox/?token=... for authenticated chat only)'],
 'media_hosts': ['https://api.flyghuri.com/media/logo/airlines/square/{IATA}.png', 'https://api.flyghuri.com/media/logo/countries/{ISO}.svg', 'https://ghuri.s3.amazonaws.com/uploads/files/... (promo/ad artwork)'],
 'envelope': {'success': {'status': 'success', 'message': 'str', 'code': 200, 'data': '...', 'metaData': {'info': {'timestamp': 'ISO', 'apiVersion': 'v1', 'responseTime': 'e.g. 43.03ms'}}, 'links': {'documentation': 'https://docs.flyghuri.com/api'}}},
 'documentation_link': {'url': 'https://docs.flyghuri.com/api', 'status': 'DNS does not resolve (could not resolve host) as of 2026-12-29'},
 'endpoints_observed': [
   {'method': 'GET', 'path': '/api/v1/home', 'auth': 'none', 'returns': 'breaking_news[], top_airlines[24], promotions[3], ad_banners[2], lowest_fare[4]'},
   {'method': 'GET', 'path': '/api/v1/airline?page=1&limit=100', 'auth': 'none', 'returns': 'airline directory page; metaData.pagination total=817, numPage=9'},
   {'method': 'GET', 'path': '/api/v1/flight/search?tripType=OneWay&adult=1&child=0&kid=0&infant=0&class=Economy&fareType=Regular&origin=DAC&destination=CXB&departureDate=2027-01-20', 'auth': 'none', 'returns': '{searchId (uuid), currency:{code:BDT, conversion_rate:1.0}}; "Flight search initiated successfully."'},
   {'method': 'GET', 'path': '/api/v1/flight/search/{searchId}', 'auth': 'none', 'returns': '162KB: data.matchedFlights[28], data.searchId, data.params (16 keys incl. tripType, adult, child, kid, infant, class, fareType, origin, destination, departureDate, searchId), data.expire_at; flight: providerCode (1G), type (GDS), sequenceCode, departureDateTime, totalDuration (minutes), isRefundable, currency, displayPrice{perAdultBreakdown/.../totalFare: base_fare, tax_fare, ait, gross_fare, net_fare, commission_amount, yr_taxes[]}, legs[] (airlines, marketingAirline, operatingAirline, aircraft, flightNumber, origin/destination {code, airport, city, country}, departureDateTime, arrivalDateTime, duration, ...), taxes, brandedFare, domestic, showFareOption, remarks'},
   {'method': 'GET', 'path': '/api/v1/flight/price/{searchId}/{sequenceCode}', 'auth': 'none (client code)', 'source': 'deminified chunk 2038 (RTK Query getFlightPrice; supports outBond, inBond, ssrParams)'},
   {'method': 'GET', 'path': '/api/v1/flight/fare-rules/{searchId}/{sequenceCode}?fareCode=', 'auth': 'none (client code)', 'source': 'chunk 2038'},
   {'method': 'GET', 'path': '/api/v1/flight/available-class/{searchId}/{sequenceCode}', 'auth': 'none (client code)', 'source': 'chunk 2038'},
   {'method': 'GET', 'path': '/api/v1/flight/get-ssr/{searchId}/{sequenceCode}', 'auth': 'none (client code)', 'source': 'chunk 2038'},
 ],
 'auth_related_endpoints_seen_in_js': ['/v1/agency/register', '/v1/agency/list', '/v1/agency/{id}', '/v1/agency/{id}/api-access', '/v1/agency/api-keys', '/v1/notifications', '/v1/chat', '/v1/support-ticket', 'wss://api.flyghuri.com/ws/chat/inbox/?token='],
 'auth_notes': ['Google Identity Services client id present in layout chunk (accounts.google.com/gsi/client) — Google sign-in used on auth pages (see 07-flyghuri-auth).', 'Redux persist key "persist:auth" in localStorage; signals JWT/cookie auth for logged-in area under /terminal, /reservations, /wallet, /agency routes found in layout chunk (agency/admin portal shares the same Next app bundle).'],
 'frontend_stack': ['Next.js App Router with RSC (self.__next_f flight payloads), route prefetch via ?_rsc=', 'React + Redux Toolkit + RTK Query (providers ReduxProvider, ToastProvider, SidebarProvider)', 'Tailwind CSS v4-style utility output; CSS custom property theming with localStorage override (primary_theme_vars, primary_theme_tone)', 'lucide icons', 'Inter via next/font/google', 'Google Identity Services (GSI)', 'nginx/1.24.0 (Ubuntu)'],
 'results_retrieval_note': 'The results page rendered 28 flights without an observable browser fetch to /flight/search/{id}; the request log shows only /flight/search (init + one with searchId param). Direct GET /flight/search/{searchId} returns the full payload. Possible Next.js server-side/RSC fetch or bfcache; recorded as inference.',
 'sample_ids_truncated': True,
})

print('written', sorted(os.listdir(D('data'))))
