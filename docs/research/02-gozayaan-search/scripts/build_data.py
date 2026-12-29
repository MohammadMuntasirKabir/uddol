#!/usr/bin/env python3
"""Assemble anonymised data/*.json for the GoZayaan search funnel recon.
Reads only captures already stored in raw/ ; no network access.
"""
import json, re, html, os, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'raw')
DATA = os.path.join(ROOT, 'data')
os.makedirs(DATA, exist_ok=True)


def load_json(path):
    with open(path, encoding='utf8') as f:
        return json.load(f)


def dump(name, obj):
    with open(os.path.join(DATA, name), 'w', encoding='utf8') as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)
    print('wrote', name)


def read_jsonl(path):
    out = []
    if not os.path.exists(path):
        return out
    for line in open(path, encoding='utf8'):
        line = line.strip()
        if line:
            try:
                out.append(json.loads(line))
            except Exception:
                pass
    return out


# ---------------------------------------------------------------- cards parse
def parse_cards(html_text):
    parts = html_text.split('class="flight-card-container"')[1:]
    cards = []

    def grab(pat, s):
        m = re.search(pat, s, re.S)
        return html.unescape(re.sub(r'<[^>]+>', '', m.group(1))).strip() if m else None

    for p in parts:
        p = p[:7000]
        airline = grab(r'class="airline-name"[^>]*>([\s\S]*?)</span>', p)
        dates = re.findall(r'class="date-text"[^>]*>\s*([^<]+?)\s*</span>', p)
        times = re.findall(r'class="time-text"[^>]*>\s*(?:<span[^>]*>)?\s*([0-9:]+)', p)
        dur = grab(r'class="stop-text"[^>]*>([\s\S]*?)</span>', p)
        stops = grab(r'class="stop-numbers"[^>]*>([\s\S]*?)</span>', p)
        price = grab(r'class="price-text"[^>]*>([\s\S]*?)</div>', p)
        cards.append({
            'airline': airline,
            'departure_date': dates[0].strip() if dates else None,
            'departure_time': times[0] if times else None,
            'duration': dur,
            'stops': stops,
            'arrival_date': dates[1].strip() if len(dates) > 1 else None,
            'arrival_time': times[-1] if times else None,
            'price_bdt': price,
        })
    return cards


# ---------------------------------------------------------------- data files
dom_html = open(os.path.join(RAW, 'results-domestic.html'), encoding='utf8').read()
dom_cards = parse_cards(dom_html)
assert len(dom_cards) == 10, len(dom_cards)

dump('search-urls.json', {
    'observed_at': '2026-12-29 (Asia/Dhaka)',
    'home': 'https://gozayaan.com/?search=flight',
    'results_page': 'https://gozayaan.com/flight/list',
    'query_params': {
        'adult': '1',
        'child': '0',
        'child_age': '(empty when 0 children)',
        'infant': '0',
        'cabin_class': 'Economy (widget offers Economy, Business)',
        'trips': '{origin},{origin_type},{destination},{destination_type},{YYYY-MM-DD} — repeated/concatenated per leg, comma-separated without encoding',
    },
    'examples': {
        'domestic_one_way_DAC_CXB_2027-01-20': 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20',
        'international_one_way_DAC_to_Dubai_city_2027-01-20': 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,DXB,city,2027-01-20',
        'domestic_round_trip_2027-01-20_2027-01-25': 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20,CXB,airport,DAC,airport,2027-01-25',
    },
    'notes': [
        'Each one-way leg serialises to 5 comma-separated fields: origin, origin_type, destination, destination_type, date. Additional legs append another 5 fields to the same trips value.',
        'origin_type/destination_type observed: airport | city. Choosing the city suggestion "Dubai, DXB" produced trips=DAC,airport,DXB,city,2027-01-20 and returned DXB + DWC + XNB (Dubai Bus Station) results.',
        'cabin_class is a display label in the URL ("Economy"); request payload sends same.',
        'Sort, filters, fare expansion and fare selection do NOT change the results URL and are not stored in query params (Vuex in-memory state).',
        'Selecting a fare navigates to https://gozayaan.com/flight/booking with no query string or hash; booking state is kept client-side (lost on reload, not deep-linkable).',
        'Reloading a results URL starts a new POST /flight/v4.0/search/ with a new search_id.',
    ],
    'booking_page': 'https://gozayaan.com/flight/booking',
})

# ---- network endpoints
net = read_jsonl(os.path.join(RAW, 'network-domestic.jsonl'))
search_req, search_resp = None, None
legs_calls = []
fare_call = None
for e in net:
    u = e.get('url', '')
    if u.endswith('/flight/v4.0/search/') and e.get('method') == 'POST':
        search_req = json.loads(e['postData'])
        try:
            search_resp = json.loads(e['responseSnippet'])
        except Exception:
            search_resp = None
    if '/flight/v4.0/search/legs/' in u and e.get('method') == 'POST':
        legs_calls.append(e)

for e in read_jsonl(os.path.join(RAW, 'network-fare2.jsonl')):
    if '/legs/fares/' in e.get('url', ''):
        fare_call = e
        break

if search_req and isinstance(search_req, dict):
    if 'segment_id' in search_req:
        search_req['segment_id'] = '<client-uuid-redacted>'

dump('sample-search-request.json', {
    '_note': 'Captured POST body to https://production.gozayaan.com/api/flight/v4.0/search/ for DAC->CXB one-way 2027-01-20. segment_id redacted.',
    'method': 'POST',
    'url': 'https://production.gozayaan.com/api/flight/v4.0/search/',
    'headers_shape': {'content-type': 'application/json'},
    'body': search_req,
})

if search_resp:
    dump('sample-search-response.json', {
        '_note': 'Envelope: {error:{message,code}, result:{...}, status}. Public anonymous search data only.',
        'response': search_resp,
    })

# sample legs response (international complete batch, trimmed)
legs4 = load_json(os.path.join(RAW, 'legs-intl', 'legs-04.json'))
r = legs4['result']
dump('sample-legs-response.json', {
    '_note': 'Captured POST /api/flight/v4.0/search/legs/ response (DAC->DXB city search). Trimmed: 3 of 15 fares, 3 of 15 legs, 4 of 21 segments; full lists were larger. Polling continues with identical body {search_id, leg_type:"L1"}; batches of up to 15 fares; status stays PROCESSING while progress < expected_progress. One earlier poll returned {"error":{"message":"Too many failures at a time. Please try again after a minute.","code":400},"result":null,"status":false}.',
    'request': {'search_id': '<search-id>', 'leg_type': 'L1'},
    'response': {
        'error': legs4.get('error'),
        'status': legs4.get('status'),
        'result': {
            'fares': r['fares'][:3],
            'legs': r['legs'][:3],
            'segments': r['segments'][:4],
            'airports': r['airports'],
            'carriers': r['carriers'],
            'marketing_carriers': r['marketing_carriers'],
            'search_ttl': r['search_ttl'],
            'server_now': r['server_now'],
            'progress': r['progress'],
            'expected_progress': r['expected_progress'],
            'status': r['status'],
            'counts_in_full_response': {k: len(r[k]) for k in ['fares', 'legs', 'segments', 'airports', 'carriers', 'marketing_carriers']},
        },
    },
})

if fare_call:
    fresp = json.loads(fare_call['responseSnippet'])
    fares = fresp['result']['fares']
    trimmed = []
    for f in fares[:2]:
        g = json.loads(json.dumps(f))
        trimmed.append(g)
    fare_summary = []
    for f in fares:
        rules = list(f['leg_wise_fare_rules'].values())[0]['ADT']
        fare_summary.append({
            'fare_family': rules.get('fare_family') or '(none — Economy Class)',
            'fare_basis': rules.get('fare_basis'),
            'cabin_class': rules.get('cabin_class'),
            'refundable': rules.get('refundable'),
            'changeable': rules.get('changeable'),
            'baggage_policy': rules.get('baggage_policy'),
            'total_base_amount': f['total_base_amount'],
            'total_tax_amount': f['total_tax_amount'],
            'total_fare_amount': f['total_fare_amount'],
        })
    dump('sample-fares-response.json', {
        '_note': 'Captured POST /api/flight/v4.0/search/legs/fares/ for leg_hash 11225381667206406956 (Air Astra DAC-CXB). Response returns all fare families for the selected flight; first two raw fare objects kept in full, all four summarised.',
        'request': json.loads(fare_call['postData']),
        'response_envelope_keys': list(fresp.keys()),
        'fare_family_summary': fare_summary,
        'raw_first_two_fares': trimmed,
    })

# ---- endpoints summary
api_calls = []
seen = set()
for fn in ['network-domestic.jsonl', 'network-fare2.jsonl', 'network-booking.jsonl', 'network-intl3.jsonl', 'network-roundtrip2.jsonl']:
    for e in read_jsonl(os.path.join(RAW, fn)):
        u = e.get('url', '')
        if not u:
            continue
        if any(x in u for x in ['gozayaan.com/api', 'production.gozayaan.com/api']):
            key = (e.get('method'), u.split('?')[0])
            if key in seen:
                continue
            seen.add(key)
            api_calls.append({'method': e.get('method'), 'url_path': u.replace('https://production.gozayaan.com', '').replace('https://gozayaan.com', ''), 'sample_query': (u.split('?', 1)[1] if '?' in u else '')[:200], 'status': e.get('status'), 'req_bytes': len(e.get('postData') or '')})

dump('network-endpoints.json', {
    'captured_at': '2026-12-29 (Asia/Dhaka)',
    'api_host': 'https://production.gozayaan.com',
    'site_host': 'https://gozayaan.com',
    'endpoints': [
        {
            'purpose': 'flight search init (one-way/round/multi)',
            'method': 'POST', 'path': '/api/flight/v4.0/search/',
            'request_fields': ['adult', 'child', 'child_age', 'infant', 'cabin_class', 'trips[{origin,origin_type,destination,destination_type,preferred_time}]', 'currency (BDT)', 'region (BD)', 'platform_type (GZ_WEB)', 'segment_id (uuid)', 'trip_type ("One Way" | "Round Way" | "Multi City")'],
            'response': 'envelope {error:{message,code}, result:{search_id, search_params{...origin_details/destination_details strings...}, message:"Flight search initiated"}, status:true}',
        },
        {
            'purpose': 'poll flight legs / fares for a search',
            'method': 'POST', 'path': '/api/flight/v4.0/search/legs/',
            'request_fields': ['search_id', 'leg_type ("L1"; likely L2 for extra legs)'],
            'response_fields': ['fares[]', 'legs[]', 'segments[]', 'airports[]', 'carriers[]', 'marketing_carriers[]', 'search_ttl', 'server_now', 'progress', 'expected_progress', 'status ("PROCESSING")'],
            'notes': 'Re-polled every few seconds while the search streams; each poll returns another batch (up to 15 fares). Error envelope can carry HTTP-style code 400 with status:false.',
        },
        {
            'purpose': 'fare rules/families for an expanded flight',
            'method': 'POST', 'path': '/api/flight/v4.0/search/legs/fares/',
            'request_fields': ['search_id', 'leg_type', 'leg_hash'],
            'response_fields': ['fares[] each with leg_wise_fare_rules.{leg_hash}.ADT{fare_basis, cabin_class, fare_family, booking_code, changeable, refundable, baggage_policy{unit,carry_on_quantity,check_in_quantity,carry_on_piece_count,check_in_piece_count}, cancel_fee_ind}, pax_wise_fare, total_base_amount, total_tax_amount, total_fare_amount, expires_at'],
        },
        {
            'purpose': 'fare calendar min-price per date',
            'method': 'POST', 'path': '/api/flight/trip-wise-min-fare/',
            'request_fields': ['from_date, currency, region, platform_type, trip_typ, adult, child, child_age, trips[{origin,destination,preferred_time}], data_type ("CALENDAR_VIEW" | "GRID_VIEW")'],
            'response_fields': ['result.{legIndex}[] = {date, total_fare_amount}'],
        },
        {
            'purpose': 'flight campaigns attached to search',
            'method': 'GET', 'path': '/api/business_rules/get_flight_campaigns/?search_id={search_id}',
        },
        {'purpose': 'feature flags / services', 'method': 'GET', 'path': '/api/flight/services/?limit=50'},
        {'purpose': 'server date (ms epoch)', 'method': 'GET', 'path': '/api/date/ on gozayaan.com'},
        {
            'purpose': 'offers / ads (site shell)',
            'method': 'GET',
            'paths': ['/api/business_rules/get_all_offers/?platform_type=GZ_WEB&currency=BDT&region=BD', '/api/business_rules/offer_section/?region=BD&platform_type=GZ_WEB', '/api/business_rules/brand_banners/?region=BD&platform_type=GZ_WEB', '/api/gozayaan_campaign/user_featured_ad/?region=BD&platform_type=GZ_WEB', '/api/gozayaan_campaign/users_sales_ad/?region=BD&platform_type=GZ_WEB'],
        },
        {'purpose': 'booking review page preload', 'method': 'GET', 'paths': ['/api/loyalty_program/user/tier_settings/?currency=BDT', '/api/tour/get_country_list/']},
    ],
    'js_bundle_endpoint_map': {
        'mainApi': {'flight_search': 'flight/v2.0/search/', 'flight_search_v4': 'flight/v4.0/search/', 'flight_leg': 'flight/v4.0/search/legs/', 'flight_fare': 'flight/v4.0/search/legs/fares/', 'flight_filter': 'flight/filter/', 'flight_booking': 'flight/booking/', 'flight_booking_v4': 'flight/v4.0/booking/'},
        'bizApi': {'flight_search_v4': 'flight/v4.0/biz_search/', 'flight_leg': 'flight/v4.0/biz_search/legs/', 'flight_fare': 'flight/v4.0/biz_search/legs/fares/'},
        'note': 'mainApi/bizApi from app JS chunk 7c43da3.js; bizApi used when isCorporateUser. Endpoints are called with the host https://production.gozayaan.com and a short prefix not visible in the bundle snippet (observed full path /api/flight/...).',
    },
    'other_hosts': {
        'search_base_from_nuxt_config': 'https://search.gozayaan.com/ (not observed in flight UI network calls)',
        'airline_logos': 'https://storage.googleapis.com/gz-static-prod/carrier/airline-logos/{IATA}.png',
        'cdn': 'https://cdn.gozayaan.com',
        'analytics_seen': ['segment', 'mixpanel', 'google gtm/analytics/doubleclick', 'adjust', 'hotjar', 'datadog rum', 'vmax ads', 'fastcom chat (ascendai.site)'],
    },
    'observed_api_calls': api_calls,
    'redaction': 'Cookies, auth headers, visitor chat ids and client UUIDs redacted; only public anonymous search data shown.',
})

# ---- domestic results
def fare_cards_from_html(text):
    blocks = re.split(r'(?=<div[^>]*class="fare-wrapper fare-card)', text)[1:]
    out = []
    for b in blocks:
        t = re.sub(r'<[^>]+>', '|', b)
        t = html.unescape(re.sub(r'\|+', '|', t)).strip('| ').strip()
        # cut at the start of the next fare card / card container gutter
        t = t.split('| |')[0]
        out.append(t[:500])
    return out

dom_expanded = open(os.path.join(RAW, 'results-fare-expanded.html'), encoding='utf8').read()
fare_blocks = re.findall(r'<div[^>]*class="fare-wrapper fare-card"[\s\S]*?(?=<div[^>]*class="fare-wrapper fare-card"|<div[^>]*class="flight-card-container"|$)', dom_expanded)
fare_blocks_text = []
for b in fare_blocks[:4]:
    txt = html.unescape(re.sub(r'<[^>]+>', ' | ', re.sub(r'\s+', ' ', b)))
    txt = re.sub(r'(?:\s*\|\s*)+', ' | ', txt).strip(' |')
    fare_blocks_text.append(txt[:600])

dump('results-domestic.json', {
    'search': {'origin': 'DAC', 'destination': 'CXB', 'date': '2027-01-20', 'trip_type': 'One Way', 'adults': 1, 'child': 0, 'infant': 0, 'cabin_class': 'Economy'},
    'url': 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20',
    'page_title': 'Flight Search | GoZayaan',
    'results_count_on_page': len(dom_cards),
    'cards_default_order_cheapest': dom_cards,
    'sort_options': [
        {'label': 'Cheapest', 'selected': True, 'from_price_bdt': '4,849', 'input_value': 'total_fare_amount'},
        {'label': 'Fastest', 'selected': False, 'from_price_bdt': '4,849', 'input_value': 'total_travel_time'},
    ],
    'filter_groups': [
        {'group': 'Airlines', 'options': ['US Bangla', 'Air Astra', 'Biman Bangladesh Airlines']},
        {'group': 'Stops', 'options': ['Non-Stop', '1 Stop', '2 Stops or more']},
        {'group': 'Price Range', 'min': 'BDT 4,849', 'max': 'BDT 4,849', 'note': 'dual-handle slider; all 10 results priced identically so slider is collapsed to one value'},
        {'group': 'Flight Time > Departure Time', 'options': ['00-06', '06-12', '12-18', '18-00']},
        {'group': 'Layover Time', 'options': ['0h-5h', '5h-10h', '10h-15h', '15h+']},
    ],
    'fare_date_strip': {
        'dates': ['Sat 16 Jan', 'Sun 17 Jan', 'Mon 18 Jan', 'Tue 19 Jan', 'Wed 20 Jan', 'Thu 21 Jan', 'Fri 22 Jan', 'Sat 23 Jan', 'Sun 24 Jan'],
        'price_each': 'BDT 4,849',
        'selected': 'Wed 20 Jan',
        'extra_control': 'Explore Fares (chart icon) opens fare table/graph modal',
    },
    'fare_families_expanded_first_card': [
        {'label': 'Economy Class', 'price_bdt': '4,849'},
        {'label': 'Economy Class | Star Go', 'price_bdt': '6,349'},
        {'label': 'Economy Class | Star Easy', 'price_bdt': '9,000'},
        {'label': 'Economy Class | Star Prime', 'price_bdt': '12,050'},
    ],
    'fare_family_note': 'Desktop expanded card displayed star-suite names for the Air Astra flight (API fare_family Star Go/Star Easy/Star Prime). Mobile expanded US Bangla card displayed Economy Saver/Value/Flex for the same price ladder — names are carrier-specific.',
    'fare_card_common_terms': {
        'traveler_line': '1 Traveler, Only DAC - CXB',
        'carry_on': '1 Pc x 7kg/Adult',
        'checked': '20kg/Adult',
        'policies': ['Refundable with Charges', 'Changeable with Charges'],
        'cta': 'Select',
        'link': 'View More',
    },
    'fare_card_texts_observed': fare_blocks_text,
    'cta': 'View Fares -> Hide Fares (expands fare-family cards); Select -> /flight/booking',
})

# ---- international results
intl = load_json(os.path.join(RAW, 'results-intl-dom.json'))
intl_fare = load_json(os.path.join(RAW, 'intl-fare-cards.json'))
dump('results-international.json', {
    'search': {'origin': 'DAC', 'destination': 'Dubai (city, DXB)', 'date': '2027-01-20', 'trip_type': 'One Way', 'adults': 1, 'cabin_class': 'Economy'},
    'url': intl['url'],
    'page_title': intl['title'],
    'results_count_on_page': intl['nCards'],
    'cards_first_five_observed': intl['firstCards'],
    'sort_options': [
        {'label': 'Cheapest', 'selected': True, 'from_price_bdt': '35,737'},
        {'label': 'Fastest', 'selected': False, 'from_price_bdt': '52,979'},
    ],
    'filter_groups': [
        {'group': 'Airlines (default visible)', 'options': ['Jazeera Airways', 'Biman Bangladesh Airlines', 'Srilankan Airlines', 'Etihad Airways', 'US Bangla'], 'more_expands_to': ['US Bangla', 'IndiGo', 'Oman Air', 'Jazeera Airways', 'Etihad Airways', 'Qatar Airways', 'Biman Bangladesh Airlines', 'Air India', 'Srilankan Airlines', 'flydubai', 'Saudia']},
        {'group': 'Stops', 'options': ['Non-Stop', '1 Stop', '2 Stops or more']},
        {'group': 'Price Range', 'min': 'BDT 35,737', 'max': 'BDT 95,737'},
        {'group': 'Flight Time > Departure Time', 'options': ['00-06', '06-12', '12-18', '18-00']},
        {'group': 'Layover Time', 'options': ['0h-5h', '5h-10h', '10h-15h', '15h+']},
    ],
    'first_fare_card': intl_fare['fareCards'][0] if intl_fare.get('fareCards') else None,
    'notes': [
        'City selection "Dubai, DXB" made the URL use destination_type=city and returned airports DXB, DWC and XNB (Dubai Bus Station) — including a 27h Etihad itinerary arriving at "XNB".',
        'Cards show "+1Day" before the arrival airport when arrival is next day.',
        'Intl fare card had checked baggage 30kg (domestic 20kg) and explicit cancellation/change charges.',
    ],
})

# ---- fare selection / policies / details
intl_drawer_policies = """Cancellation Charge Per Traveler
Flight | Request Time | Adult Tickets
DAC-DXB | Before Departure | BDT 23,366
No Show | Non-Refundable
Change Charge Per Traveler
DAC-DXB | Before Departure | BDT 20,617
No Show | BDT 20,617
Service Charge: BDT 1,000 service charge applicable for cancellation or change of this flight booking; applies to every cancellation/change."""
intl_drawer_breakdown = """Departure Flight DAC -> DXB
Adult BDT 35,737 x 1
Base Fare BDT 20,867
Taxes BDT 14,870
Total BDT 35,737"""
intl_flight_details = load_json(os.path.join(RAW, 'flight-details-expanded.json')).get('detailsText', '')
mobile_fare_cards = [
    'Economy Class | BDT 4,849 | 1 Traveler, Only DAC - CXB | Select | Carry-on 1 Pc x 7kg/Adult | Checked 20kg/Adult | Refundable with Charges | Changeable with Charges | View More',
    'Economy Class | Economy Saver | BDT 6,349 | 1 Traveler, Only DAC - CXB | Select | Carry-on 1 Pc x 7kg/Adult | Checked 20kg/Adult | Refundable with Charges | Changeable with Charges | View More',
    'Economy Class | Economy Value | BDT 9,000 | 1 Traveler, Only DAC - CXB | Select | Carry-on 1 Pc x 7kg/Adult | Checked 20kg/Adult | Refundable with Charges | Changeable with Charges | View More',
    'Economy Class | Economy Flex | BDT 12,050 | 1 Traveler, Only DAC - CXB | Select | Carry-on 1 Pc x 7kg/Adult | Checked 20kg/Adult | Refundable with Charges | Changeable with Charges | View More',
]
dump('fare-selection.json', {
    'desktop_domestic': {
        'trigger': 'View Fares button on flight card; expands a light panel below the card; button becomes Hide Fares with up-chevron.',
        'heading': 'Select Your Fare',
        'cards': fare_blocks_text,
        'fare_families': [
            {'label': 'Economy Class', 'price_bdt': '4,849'},
            {'label': 'Star Go', 'price_bdt': '6,349'},
            {'label': 'Star Easy', 'price_bdt': '9,000'},
            {'label': 'Star Prime', 'price_bdt': '12,050'},
        ],
        'cta': 'Select (yellow) — navigates to /flight/booking',
    },
    'mobile_domestic': {
        'trigger': 'Tap the flight card to expand fares (no separate View Fares button on mobile).',
        'cards': mobile_fare_cards,
    },
    'desktop_international': {
        'cards': intl_fare.get('fareCards'),
        'fare_card_style': {'bg': 'rgb(255,255,255)', 'radius': '12px', 'width_px': 345, 'height_px': 395},
    },
    'view_more_drawer': {
        'layout': 'Right-side drawer over dimmed page; dark-blue header with cabin name and X; tabs Baggage / Policies / Fare Breakdown.',
        'baggage_tab': 'Departure Flight | DAC -> DXB | Adult | Carry-on Baggage: 1 Pc x 7kg/Adult | Checked Baggage: 30kg/Adult',
        'policies_tab': intl_drawer_policies,
        'fare_breakdown_tab': intl_drawer_breakdown,
    },
    'flight_details_cta': {
        'layout': 'Also opens the right-side drawer (not inline): Departure Flight with segment timeline, terminals, operating carrier, flight number, aircraft type, layovers.',
        'observed_text': intl_flight_details,
    },
})

# ---- funnel flows
probe = load_json(os.path.join(DATA, 'filters-sort-probe.json'))
# scrub chat visitor id
def scrub(o):
    if isinstance(o, str):
        return re.sub(r'visitorId=[0-9a-f-]{8,}', 'visitorId=<redacted>', o)
    if isinstance(o, list):
        return [scrub(x) for x in o]
    if isinstance(o, dict):
        return {k: scrub(v) for k, v in o.items()}
    return o
probe = scrub(probe)
dump('filters-sort-probe.json', probe)
booking = load_json(os.path.join(RAW, 'booking-page-dom.json'))
after_select = load_json(os.path.join(RAW, 'after-select-dom.json'))

dump('funnel-flows.json', {
    'loading_state': {
        'text_observed_desktop': "Hang tight! We're finding the best flight options for you.",
        'layout': 'Left filter skeleton card + right column with 4 shimmer skeleton flight cards (no spinner).',
        'screenshot': 'screens/02-domestic-loading-desktop.png',
        'notes': 'Results stream in; legs endpoint is polled and cards appear as batches arrive. Fare date strip shows skeleton bars before prices.',
    },
    'sort_and_filters': {
        'url_changes_on_filter_or_sort': False,
        'api_calls_on_filter_or_sort': 'none observed (client-side filtering over already-loaded legs)',
        'sort': 'Radio cards Cheapest / Fastest. Selecting Fastest reorders cards (first result became US Bangla 55m flight).',
        'filters': 'Checkbox groups (airlines, stops), dual-handle price range slider, departure-time buckets, layover-time buckets. Selected filters are echoed as summary chips, e.g. "Departure Time: 06:00 - 12:00", "Layover Time: 0h-5h".',
        'empty_result_behaviour': 'After selecting Stops=1 Stop (0 matches), the skeleton placeholders disappeared and the results area was blank — no "no flights" copy, no reset CTA after 2s/5s/8s waits. Screenshot: screens/03-domestic-filter-empty.png',
        'probe_steps': [{'label': s['label'], 'url': s['url'], 'cards_in_dom': s['n'], 'active_filters': s.get('activeFilters'), 'first3': s['cards'][:3]} for s in probe['steps']],
    },
    'fare_expansion_and_select': {
        'steps': ['Click View Fares -> GET/POST /search/legs/fares/ + inline fare-family cards', 'Click Select -> SPA navigation to https://gozayaan.com/flight/booking (no API call observed on click)'],
        'resulting_page': 'Review Your Booking — steps "Flight Selection / Booking / Payment"; Booking highlighted as current',
        'logged_out_state': [
            'Shows itinerary with Change Flight, fare summary (Base 3,224 + Tax 1,625 = 4,849) and "Complete Booking to Earn 193 points".',
            'Benefit block: "Sign In for Exclusive Benefits" / "Signed in users get exclusive deals and loyalty points with every booking." with full-width yellow Sign In button.',
            'No passenger fields, no Continue/Proceed button, 0 visible form inputs (only hidden chat textarea/file input).',
            'Clicking Sign In opens a centered modal: "Login with Google" | OR | Email (someone@example.com) | Password (some@pass#123) | Forgot Password? | Sign In button | "Don\'t have an Account? Sign Up".',
        ],
        'booking_page_text_excerpt': booking['bodyText'][:2200],
        'booking_page_buttons_desktop': booking['buttons'],
    },
    'round_trip': {
        'widget': 'Choosing Round Way auto-fills RETURN DATE to departure+1 day (03 Jan -> 04 Jan) and makes it editable/clearable (X). Datepicker title "Select return date".',
        'results_url_example': 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20,CXB,airport,DAC,airport,2027-01-25',
        'search_request': {'trip_type': 'Round Way', 'trips': [{'origin': 'DAC', 'origin_type': 'airport', 'destination': 'CXB', 'destination_type': 'airport', 'preferred_time': '2027-01-20'}, {'origin': 'CXB', 'origin_type': 'airport', 'destination': 'DAC', 'destination_type': 'airport', 'preferred_time': '2027-01-25'}]},
        'results_page': {
            'fare_strip': 'Date pairs with combined fare, e.g. "16 Jan - 21 Jan / BDT 9,698", selected "20 Jan - 25 Jan / BDT 9,698"',
            'card': 'One card stacks two rows: outbound row (Wed 20 Jan 18:30 DAC -> 19:35 CXB) then return row (Mon 25 Jan 10:25 CXB -> 11:30 DAC), one Starting from price BDT 9,698, one View Fares button.',
            'filters_extra': 'Adds "Return Time" (00-06/06-12/12-18/18-00) next to Departure Time; price range 9,698–9,698.',
            'corporate_toggle': '"Select Flights Individually" switch present at top of filter column (off by default).',
            'route_header': 'DAC <-> CXB (bidirectional arrow in screenshot)',
        },
        'screenshot': 'raw/screens-extra/35-results-roundtrip-desktop.png',
    },
    'multi_city': {
        'widget': 'Choosing Multi City keeps the current first leg (Dhaka->Cox\'s Bazar, 20 Jan default) and appends a blank leg: FROM "Select a city" / TO "Select a city" / DEPARTURE DATE "Pick a date".',
        'add_control': '"Add Another City" (span.add-city) appends another blank leg — one click produced 3 legs total. No cabin/traveler per leg; shared TRAVELER, CLASS stays in the first block.',
        'url_pattern_note': 'Not exercised to results; trips param appends 5 fields per leg (same as round-trip handling).',
        'screenshots': ['raw/screens-extra/36-home-multicity.png', 'raw/screens-extra/37-home-multicity-added.png'],
    },
    'search_widget': {
        'defaults': 'FROM Dhaka (DAC) TO Cox\'s Bazar (CXB), DEPARTURE 03 Jan\'27 (default date), One Way, 1 Traveler / Economy.',
        'traveler_popover': 'Adult (12 years and above) 1 / Children (2-11 years) 0 / Infant (Below 2 years) 0; Class options: Economy, Business; Done button.',
        'datepicker': '"Select journey date"; two-month view; each day shows lowest fare ("4.8K"); footer "Fare is indicative / From BDT 4,849 / Per Adult".',
        'airport_suggestions': 'Typing DXB shows city "Dubai, DXB (Dubai, United Arab Emirates)" plus "Dubai International Airport, DXB", "Al Maktoum International Airport, DWC", "Dubai Bus Station Airport, XNB".',
        'swap': 'Circular swap button between FROM and TO.',
    },
    'mobile': {
        'viewport': '390x844, isMobile Android Chrome UA',
        'results_url': 'same query-string URL as desktop',
        'header_summary': 'Sign In header; route summary "Dhaka (DAC) - Cox\'s Bazar (CXB)" truncated; "20 Jan, 2027 | 1 Traveler | One Way" + yellow Edit button.',
        'controls': 'Sort is a v-select "Sort By: Cheapest"; Filter is a yellow button opening a full-height bottom sheet titled Filters with close X and sticky yellow Apply button. No Reset button visible.',
        'cards': 'Compact card: airline + Get Points, dates/times/route, "Flight Details" link, "Starting from BDT 4,849"; tapping the card expands fare cards inline (no View Fares button).',
        'fare_cards': mobile_fare_cards,
        'booking_page': 'Review Your Booking with steps "Flight Selected / Review / Make Payment"; shows flight details inline (US Bangla BS 145 | 738; "Terminal D" on both DAC and CXB), "Total BDT 4,849", "View Fare Summary", "Sign In for Exclusive Benefits" + yellow Sign In; zero visible inputs.',
        'screenshots': ['screens/10-mobile-results.png', 'screens/11-mobile-filters-sheet.png', 'screens/12-mobile-fares.png', 'raw/screens-extra/29-booking-review-mobile.png'],
    },
    'explore_fares_modal': {
        'trigger': 'Explore Fares button at end of fare date strip',
        'content': 'Modal with tabs "Fare Table" / "Fare Graph"; heading "Departure Date"; banner "Cheapest! Compared with the other prices shown"; dates Sat 16 Jan ... Mon 25 Jan each BDT 4,849; selected "20 Jan, 2027 / BDT 4,849 / One Way"; CTA "Confirm Date".',
        'screenshot': 'raw/screens-extra/41-explore-fares.png',
    },
    'session_behaviour': {
        'cookie_banner': '"We use cookies and other site data to make your experience better. We advise you to go through the details." + yellow I Understand button (shown on every fresh context).',
        'search_polling': 'Legs endpoint called repeatedly with same {search_id, leg_type} until results complete; observed transient error envelope "Too many failures at a time. Please try again after a minute." (code 400) on one run, then retries succeeded.',
    },
})

# ---- content inventory
offers_home = [
    'Up to 18% Discount on Int’l Flight Bookings — On base fare, for City Bank American Express Platinum & Gold credit cards. Till 31 Dec’26 — AMEX0126',
    'On Int’l Flight Bookings — On base fare, for bKash payment. Till 28 February 2027 — ABKASH27',
    'On Domestic Flight Bookings — On base fare, for all EBL Visa credit cards. Till Jan 9 2027 — EDOM1226',
    'Up to BDT 10,000 Discount on Any Flight Bookings — On total fare, for UCB credit cards. Min. purchase value BDT 10,000. Till 31 Dec’26 — UCBF1226',
    'On Domestic and Int’l Flight Bookings — On base fare, for all Mastercard Debit & Credit Cards. Till 31 January 2027 — FLYMC1126',
    'Up to BDT 30,000 Discount on Int’l Flight Bookings — On total fare, for City Bank American Express Ultramarine credit cards. Min. purchase BDT 50,000. Till 30 Sept’27 — AMEXU0926',
]
dump('content-inventory.json', {
    'airlines_domestic_results': ['US Bangla (BS)', 'Air Astra (2A)', 'Biman Bangladesh Airlines (BG)', 'NOVOAIR (VQ) appeared after expanding airline filter in one session'],
    'airlines_international_results': ['US Bangla', 'IndiGo', 'Oman Air', 'Jazeera Airways', 'Etihad Airways', 'Qatar Airways', 'Biman Bangladesh Airlines', 'Air India', 'Srilankan Airlines', 'flydubai', 'Saudia'],
    'airlines_from_legs_response_sample': ['2A Air Astra', 'BG Biman Bangladesh Airlines', 'BS US Bangla', '6E IndiGo', 'AI Air India', 'EK Emirates', 'EY Etihad Airways', 'FZ flydubai', 'IX Air India Express', 'J9 Jazeera Airways', 'QR Qatar Airways', 'SV Saudia', 'UL Srilankan Airlines'],
    'offers_homepage': offers_home,
    'offers_results_page_titles': ['On Domestic Flight Bookings', 'Up to BDT 10,000 Discount on Any Flight Bookings', 'On Domestic and Int’l Flight Bookings', 'On Domestic & International Flight Bookings', 'Special Deal for GP Star', 'On Domestic Flight Booking', 'On Domestic Flight Booking for Mobile Banking', 'On Domestic Flight Booking for Selected Cards'],
    'payment_methods_footer_visible': ['VISA', 'AMEX', 'Mastercard', 'UnionPay', 'DBBL', 'Nagad', 'bKash', 'Rocket'],
    'footer_links': ['Home', 'Terms', 'Talent & Culture', 'About Us', 'Refund Policy', 'EMI Policy', 'Privacy Policy', 'Corporate Solutions'],
    'support': {'phone': '+88 09678 332211', 'email': 'info@gozayaan.com', 'messenger': 'm.me/GoZayaanBD', 'socials': ['facebook.com/GoZayaanBD', 'youtube.com/channel/UCPcc3SEA1Ig3QMqNaW91-Ng', 'instagram.com/gozayaan/']},
    'notes': 'Content recorded as data only; do not copy copy/brand assets.',
})

print('done')
