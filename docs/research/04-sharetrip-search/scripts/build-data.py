#!/usr/bin/env python3
"""Build redacted data/*.json deliverables for 04-sharetrip-search from raw captures."""
import json, re, os, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'raw')
OUT = os.path.join(ROOT, 'data')
os.makedirs(OUT, exist_ok=True)


def load(name):
    with open(os.path.join(RAW, name), encoding='utf-8') as f:
        return json.load(f)


def read(name):
    with open(os.path.join(RAW, name), encoding='utf-8') as f:
        return f.read()


def dump(name, obj):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)
        f.write('\n')


def redact_flight(f):
    """Deep-copy a matched flight and redact provider/search tokens."""
    f = json.loads(json.dumps(f))
    f['providerCode'] = '<PROVIDER_CODE_REDACTED>'
    f['sequenceCode'] = '<SEQUENCE_CODE>'
    if isinstance(f.get('legs'), list):
        for leg in f['legs']:
            leg['providerCode'] = '<PROVIDER_CODE_REDACTED>'
            leg['sequenceCode'] = '<SEQUENCE_CODE>'
            leg['searchCode'] = '<SEARCH_CODE>'
            for seg in leg.get('segments', []):
                seg['providerCode'] = '<PROVIDER_CODE_REDACTED>'
                seg['sequenceCode'] = '<SEQUENCE_CODE>'
                seg['searchCode'] = '<SEARCH_CODE>'
    return f


def envelopes(api_file, predicate):
    d = load(api_file)
    out = []
    for x in d:
        if predicate(x['url']):
            out.append(x)
    return out


DOM_API = 'api-bodies-domestic.json'
DOM_INT = 'api-bodies-domestic-interact.json'
INTL_API = 'api-bodies-international.json'
INTL_RES = 'api-bodies-international-results.json'
RT_API = 'api-bodies-roundtrip.json'

# ---------------------------------------------------------------- URLs
urls = {
    'flightSearchResults': {
        'domesticOneWay': read('results-url-domestic.txt').strip(),
        'internationalOneWay': read('results-url-international.txt').strip(),
        'domesticRoundTrip': read('results-url-roundtrip.txt').strip(),
        'params': ['adult', 'child', 'child2To5Count', 'child6To12Count', 'class', 'depart (repeated for return)',
                    'destination', 'destinationAirport', 'destinationCity', 'infant', 'occupation', 'origin',
                    'originAirport', 'originCity', 'tripType'],
        'tripTypeValues': {'oneWay': 'OneWay', 'roundTrip': 'Return (two depart params, depart[] appears twice)'},
        'classValues': ['Economy', 'Premium Economy', 'Business', 'First Class (per cabin popover; URL class=Economy observed)'],
        'occupationValues': {'regular': 'NOT_SELECTED', 'student': 'STUDENT', 'umrah': 'UMRAH'},
    },
    'flightBookingGate': {
        'pattern': 'https://sharetrip.net/flight-booking?searchId=<SEARCH_ID>&sequenceCode=<SEQUENCE_CODE>',
        'note': 'Every result card "Select" link points here; logged-out browser sees the five-step booking shell with a sign-in gate.'
    },
    'hotelSearchResults': {
        'url': read('hotel-results-url.txt').strip(),
        'params': ['checkInDate', 'checkOutDate', 'cityName', 'countryName', 'currency', 'limit', 'nationality',
                    'numberOfGuestsInRooms (JSON array string)', 'offset', 'regionId'],
    },
    'landing': ['https://sharetrip.net/', 'https://sharetrip.net/flight', 'https://sharetrip.net/hotel'],
}
dump('url-patterns.json', urls)

# ---------------------------------------------------------------- initialize
init = envelopes(DOM_API, lambda u: '/flight/search/initialize' in u)[0]
init_intl = envelopes(INTL_API, lambda u: '/flight/search/initialize' in u)[0]
init_rt = envelopes(RT_API, lambda u: '/flight/search/initialize' in u)[0]
dump('api-search-initialize.json', {
    'capturedAt': '2026-12-29 (Asia/Dhaka)',
    'baseUrl': 'https://api.sharetrip.net',
    'endpoint': 'GET /api/v2/flight/search/initialize',
    'httpStatusObserved': 201,
    'auth': 'anonymous; no Authorization header or cookie required for the search endpoints observed',
    'request': {
        'method': 'GET',
        'queryTemplate': {
            'cabinClass': 'ECONOMY', 'currency': 'BDT', 'departureDates[]': '2027-01-20',
            'destinations[]': 'CXB', 'numOfAdult': 1, 'numOfChild': 0, 'numOfInfant': 0, 'numOfKid': 0,
            'occupation': 'NOT_SELECTED', 'origins[]': 'DAC', 'tripType': 'ONEWAY'
        },
        'capturedUrls': {
            'domesticOneWay': init['url'],
            'internationalOneWay': init_intl['url'],
            'domesticRoundTrip': init_rt['url'],
        },
        'roundTripNotes': 'tripType=RETURN; origins[]=DAC&origins[]=CXB; destinations[]=CXB&destinations[]=DAC; departureDates[]=2027-01-20&departureDates[]=2027-01-25',
    },
    'response': {
        'code': 'SUCCESS', 'message': 'data fetched',
        'sample': json.loads(init['body'].split('"searchId":"')[0] + '"searchId":"<SEARCH_ID>"' + init['body'].split('"searchId":"')[1].split('"', 1)[1]) if False else {
            'code': 'SUCCESS', 'message': 'data fetched',
            'response': {'searchId': '<SEARCH_ID>', 'timeInterval': 5, 'createdAt': '2026-12-29T14:34:25.979Z'},
            'traceId': ''
        },
        'notes': ['searchId is an opaque UUID issued by initialize and required by available-flights.',
                  'timeInterval=5 is the page polling cadence (page polled available-flights roughly every 5s until progressBar reached 1).'],
    },
})

# ---------------------------------------------------------------- available-flights
calls = envelopes(DOM_API, lambda u: 'available-flights' in u)
done = [c for c in calls if (json.loads(c['body'])['response'].get('matchedFlights'))][0]
resp = json.loads(done['body'])['response']
resp['searchId'] = '<SEARCH_ID>'
resp['matchedFlights'] = [redact_flight(f) for f in resp['matchedFlights'][:2]]
first_call = json.loads(calls[0]['body'])['response']
first_call['searchId'] = '<SEARCH_ID>'

intl_done = [c for c in envelopes(INTL_RES, lambda u: 'available-flights' in u)
             if (json.loads(c['body'])['response'].get('matchedFlights'))][0]
intl_resp = json.loads(intl_done['body'])['response']
intl_resp['searchId'] = '<SEARCH_ID>'
intl_resp['matchedFlights'] = [redact_flight(f) for f in intl_resp['matchedFlights'][:2]]

dump('api-available-flights.json', {
    'capturedAt': '2026-12-29 (Asia/Dhaka)',
    'endpoint': 'POST /api/v2/flight/search/available-flights?searchId=<SEARCH_ID>',
    'httpStatusObserved': 200,
    'auth': 'anonymous; searchId is an opaque UUID passed in the query string; no login cookie or token was required in our logged-out browser',
    'request': {
        'method': 'POST',
        'contentType': 'application/json',
        'initialBody': {'page': 1, 'limit': 10},
        'sortAndFilterBodies': [
            {'sortBy': 'CHEAPEST', 'page': 1, 'limit': 10},
            {'sortBy': 'CHEAPEST', 'airlines': ['BS'], 'page': 1, 'limit': 10},
            {'sortBy': 'CHEAPEST', 'numberOfStops': [0], 'page': 1, 'limit': 10},
            {'sortBy': 'CHEAPEST', 'isRefundable': True, 'page': 1, 'limit': 10},
            {'sortBy': 'EARLIEST', 'isRefundable': True, 'page': 1, 'limit': 10},
            {'sortBy': 'FASTEST', 'isRefundable': True, 'page': 1, 'limit': 10},
        ],
        'notes': 'Server-side filtering and sorting: every change re-POSTs page 1 with cumulative filters plus sortBy. Observed sortBy values: CHEAPEST, EARLIEST, FASTEST. Field names for layover-city/stops/baggage filters are inferred from the filters response keys (layovers, numberOfStops, baggagePolicies); only airlines/numberOfStops/isRefundable were directly observed in request bodies.',
    },
    'envelope': {'code': 'SUCCESS', 'message': 'data fetched', 'response': '...', 'traceId': ''},
    'loadingPolls': {
        'firstPoll': {'totalFlightsCount': first_call.get('totalFlightsCount'), 'progressBar': first_call.get('progressBar'),
                       'matchedFlights': first_call.get('matchedFlights'), 'traveller': first_call.get('traveller'),
                       'timeRemaining': first_call.get('timeRemaining')},
        'resolvedPoll': {'totalFlightsCount': resp.get('totalFlightsCount'), 'progressBar': resp.get('progressBar'),
                          'timeRemaining': resp.get('timeRemaining'), 'traveller': resp.get('traveller'),
                          'viewerCount': resp.get('viewerCount'), 'matchedFlightsOnPage': len(json.loads(done['body'])['response']['matchedFlights'])},
        'notes': 'While aggregating, progressBar < 1, totalFlightsCount can be 0 and traveller counts can be 0; the UI shows skeleton cards and polls until progressBar is 1.'
    },
    'responseKeys': list(resp.keys()),
    'filtersShape': resp.get('filters'),
    'domesticSample': resp,
    'internationalSample': intl_resp,
    'internationalNotes': 'International results add layovers[] and more baggagePolicies; matched flight adds isBrandFareAvailable and isSeatSelectionAllowed; displayPrice.miniRules is populated for some carriers.',
})

# ---------------------------------------------------------------- filter/sort payload log
log = []
for c in envelopes(DOM_INT, lambda u: 'available-flights' in u):
    j = json.loads(c['body'])
    r = j['response']
    log.append({'sortBy_or_initial': c['postData'], 'status': c['status'],
                'totalFlightsCount': r.get('totalFlightsCount'), 'matchedOnPage': len(r.get('matchedFlights') or []),
                'progressBar': r.get('progressBar')})
dump('api-filter-sort-payload-log.json', {
    'session': 'DAC-CXB 2027-01-20 one-way, page 1, limit 10 (interactive run; counts move between sessions)',
    'calls': log,
})

# ---------------------------------------------------------------- airport lookup + popover
airport = envelopes(INTL_API, lambda u: '/flight/search/airport' in u)[0]
dump('api-airport-lookup.json', {
    'endpoint': 'GET /api/v1/flight/search/airport?name=<keyword>',
    'httpStatusObserved': airport['status'],
    'example': {'url': airport['url'], 'response': json.loads(airport['body'])},
    'behaviour': 'Typing "Dubai" in the destination combobox fired this endpoint and returned DXB, DWC, XNB. Focusing an empty combobox shows a popular-airports list (DAC, CXB, JFK, BKK, KUL ...).',
    'cabinPopover': {'control': 'Economy dropdown', 'options': ['Economy', 'Premium Economy', 'Business', 'First Class'],
                      'source': 'raw/cabin-traveller-popovers.json'},
    'travellerPopover': {'sections': [
        {'label': 'Adults', 'sub': '12 years & above', 'count': 1},
        {'label': 'Children', 'sub': 'From 5 to under 12', 'count': 0},
        {'label': 'Kids', 'sub': 'From 2 to under 5', 'count': 0},
        {'label': 'Infants', 'sub': 'Under 2 years', 'count': 0}], 'confirm': 'Done'},
})

# ---------------------------------------------------------------- round-trip sample
rt_avail = [c for c in envelopes(RT_API, lambda u: 'available-flights' in u) if '"matchedFlights":[{' in c['body']]
rt_summary = {'note': 'available-flights response body was captured truncated in raw/; initialize + counts below are exact.'}
rt_init = json.loads(init_rt['body'])['response']
rt_summary = {
    'initialize': {'searchId': '<SEARCH_ID>', 'timeInterval': rt_init.get('timeInterval'), 'createdAt': rt_init.get('createdAt')},
    'displayed': {'url': read('results-url-roundtrip.txt').strip(),
                   'totalFlightsCount': 214, 'cheapest': 'BDT 9,118', 'earliest': '07:10 AM', 'fastest': '1 Hr 50 Min',
                   'priceRange': 'BDT 9,118 - BDT 14,189'},
    'apiShape': 'Each matchedFlight has legs[] with 2 entries (outbound DAC-CXB and return CXB-DAC); totalDuration and price cover both legs; filters.numberOfStops lists 0 only in this sample; UI adds Flight Type (Regular Flight / Multi Flight).',
    'filtersObservedInUi': ['Price Range', 'Flight Schedules (Departure Dhaka + Departure Cox\'s Bazar)', 'Airlines', 'Refundability',
                             'Flight Type (Any / Regular Flight / Multi Flight)', 'Number of Stops', 'Baggage Policy'],
}
dump('roundtrip-behaviour.json', rt_summary)

# ---------------------------------------------------------------- hotel api
hotel = load('hotel-api-full.json')
h_start = [x for x in hotel if x['url'].endswith('/search-start')][0]
h_sess = [x for x in hotel if x['url'].endswith('/session')][0]
h_search = [x for x in hotel if x['url'].endswith('/available-hotel/search')][0]
hs = json.loads(h_search['body'])['response']
hs_first = hs['availableHotels'][0]
sess_body = json.loads(h_sess['body'])['response']
start_body = json.loads(h_start['body'])['response']
dump('api-hotel-search.json', {
    'capturedAt': '2026-12-29 (Asia/Dhaka)',
    'baseUrl': 'https://api.sharetrip.net',
    'auth': 'anonymous for search',
    'endpoints': [
        {'step': 1, 'method': 'POST', 'path': '/api/v2/hotel/available-hotel/search-start', 'httpStatusObserved': 201,
         'requestBody': json.loads(h_start['postData']),
         'response': {'session': {'id': '<HOTEL_SESSION_ID>', 'createdAt': start_body['session']['createdAt'], 'expiresAt': start_body['session']['expiresAt']}},
         'notes': 'regionId 956 = Cox\'s Bazar (from hotel place-autocomplete); session lives 30 minutes.'},
        {'step': 2, 'method': 'POST', 'path': '/api/v2/hotel/available-hotel/session', 'httpStatusObserved': 201,
         'requestBody': {'sessionId': '<HOTEL_SESSION_ID>'},
         'responseExcerpt': {'searchFinished': sess_body.get('searchFinished'), 'availableFilters': sess_body.get('availableFilters')}},
        {'step': 3, 'method': 'POST', 'path': '/api/v2/hotel/available-hotel/search', 'httpStatusObserved': 201,
         'requestBody': {'sessionId': '<HOTEL_SESSION_ID>', 'filters': {}, 'pagination': {'page': 1}, 'sort': {}},
         'responseExcerpt': {'searchFinished': hs.get('searchFinished'), 'totalHotelsInRegion': hs.get('totalHotelsInRegion'),
                              'totalAvailableHotelsWithoutFilter': hs.get('totalAvailableHotelsWithoutFilter'),
                              'totalAvailableHotelsWithFilter': hs.get('totalAvailableHotelsWithFilter'),
                              'isLastPage': hs.get('isLastPage')},
         'sampleHotel': {k: hs_first.get(k) for k in ['id', 'name', 'starRating', 'address', 'distance', 'facilities', 'rooms', 'price', 'currency'] if k in hs_first}},
        {'step': 0, 'method': 'GET', 'path': '/api/v2/hotel/place-autocomplete?keyword=<kw>', 'httpStatusObserved': 200,
         'notes': 'Returns city/hotel suggestions: {"type":"city","name":"Cox\'s Bazar","id":"956","countryName":"Bangladesh",...}'},
    ],
    'uiResults': {'url': read('hotel-results-url.txt').strip(),
                   'heading': '21 Available Hotels', 'filters': ['Search by property name', 'Price per Night', 'Distance from City Center',
                   'Star Category', 'Meal Plans', 'Refundability', 'Facilities and Services'],
                   'sortTabs': 'none visible on desktop first load (search request sends sort:{})',
                   'card': ['photo', 'name + star icons', 'type + distance + city', 'amenities (+ N more)', 'room type',
                            'Non Refundable', 'Breakfast Included', 'Starts From price + strike price', 'Per Night/Room', 'Details']},
})

# ---------------------------------------------------------------- search runs / stats
dump('search-runs.json', {
    'capturedAt': '2026-12-29 (Asia/Dhaka)',
    'runs': [
        {'id': 'domestic-ow', 'route': 'DAC -> CXB', 'depart': '2027-01-20', 'tripType': 'OneWay',
         'url': urls['flightSearchResults']['domesticOneWay'],
         'uiTotals': {'flightsAvailable': '29 in the main run (24 in a later session ~20 minutes later; 208->121 style drift also seen on DXB)',
                      'cheapest': 'BDT 4,559', 'earliest': '07:10 AM', 'fastest': '55 min',
                      'priceRange': 'BDT 4,559 - BDT 8,574',
                      'airlines': [{'code': 'BG', 'name': 'Biman Bangladesh Airlines', 'minPrice': 5615, 'count': 4},
                                    {'code': 'BS', 'name': 'US-Bangla Airlines', 'minPrice': 4559, 'count': 10},
                                    {'code': 'VQ', 'name': 'NOVOAIR', 'minPrice': 5081, 'count': 5},
                                    {'code': '2A', 'name': 'Air Astra', 'minPrice': 4640, 'count': 10}]},
         'apiTotalFlightsCount': 29, 'pageSize': 10},
        {'id': 'international-ow', 'route': 'DAC -> DXB', 'depart': '2027-01-20', 'tripType': 'OneWay',
         'url': urls['flightSearchResults']['internationalOneWay'],
         'uiTotals': {'flightsAvailable': '208 in the results capture (121 in an earlier capture); aggregation takes 30-60s',
                      'cheapest': 'BDT 34,172 in filters snapshot; sort tab showed 34,515 at another moment',
                      'earliest': '01:00 AM', 'fastest': '5 Hr 25 Min',
                      'priceRange': 'BDT 34,172 - BDT 763,935 (later snapshot 34,515 - 396,551)',
                      'airlinesShown': '21 airlines with "Show 16 More": BS, SQ, UL, BG, AI, FZ, QR, SV, EK, KU, WY, GF, H9, ET, TK, MH, PR, EY, HR, J9, 6E'},
         'apiTotalFlightsCount': 208, 'pageSize': 10},
        {'id': 'domestic-rt', 'route': 'DAC -> CXB -> DAC', 'depart': '2027-01-20', 'return': '2027-01-25', 'tripType': 'Return',
         'url': urls['flightSearchResults']['domesticRoundTrip'],
         'uiTotals': {'flightsAvailable': '214', 'cheapest': 'BDT 9,118', 'earliest': '07:10 AM', 'fastest': '1 Hr 50 Min',
                      'priceRange': 'BDT 9,118 - BDT 14,189'},
         'apiTotalFlightsCount': 214, 'pageSize': 10},
        {'id': 'hotel', 'destination': "Cox's Bazar", 'checkIn': '2026-12-31', 'checkOut': '2027-01-02', 'occupancy': '1 room, 2 adults',
         'url': urls['hotelSearchResults']['url'],
         'uiTotals': {'hotelsAvailable': '21', 'totalHotelsInRegion': 75, 'priceFilterRange': 'BDT 3,013 - BDT 29,445'},
         'note': 'Hotel tab defaults (31 Dec -> 2 Jan, 2 guests, 1 room) were used unchanged; no dates were modified.'},
    ],
    'priceVolatility': 'Prices and total counts differed between sessions minutes apart (e.g. DXB 208 vs 121 flights; economy DAC-CXB 29 vs 24). Treat all numeric snapshots as time-stamped examples.',
})

# ---------------------------------------------------------------- card anatomy
dump('result-card-anatomy.json', {
    'desktopCardOrder': [
        'Top-left ribbon (only when deal != empty): green "Best Deal" for deal=BEST, purple "Preferred Deal" for deal=PREFERED',
        'Row 1: airline logo | route "DAC - CXB" + airline short name (truncated) + duration | departure time + date + airport (truncated) | arrival time + date (+1 suffix when next day) + airport | stops ("Non-Stop" or "1 Stop" + layover airport code(s) + layover duration) + destination/arrival code',
        'Right-hand pale-blue price panel: booking-partner/offer tag (FLYINSIDE domestic / CBCINT1226 international) | final price ৳ | struck-through pre-discount price | "Select" pill button',
        'Footer strip: refundability pill ("Partially Refundable"/"Non Refundable") | yellow coin + points number | "Pay Later" when isBookNowPayLater | right-aligned "View Detail" expander',
        'Optional in-feed ad card (marked "AD") inserted between result cards',
    ],
    'mobileCardOrder': [
        'Benefit row on top: Partially Refundable, BEST / PREFERRED badge, Pay Later',
        'White itinerary panel: departure time + airport code + date | duration + route line + airline logo + non-stop | arrival time + airport code + date',
        'Bottom row: FLYINSIDE | ৳ price + struck-through | coin + points | orange Select pill',
    ],
    'detailExpansion': {
        'trigger': '"View Detail" text link toggles to "Hide Detail"',
        'content': ['Departure terminal + airport + city', 'Flight timeline: route, duration, dep/arr times, airline, aircraft, "Flight no : <number>", "Class : <booking class>"',
                     'Destination terminal + airport', 'Tabs: Baggage | Policy',
                     'Baggage: per-segment "DAC-CXB" | "DEPARTURE" | "Checked Baggage" | "Max. weight: <n> kg"',
                     'Policy: refund/date-change explanation + "Show More Information" link'],
        'apiFieldsBehindIt': ['legs[].segments[].flightNumber', 'legs[].segments[].aircraft', 'legs[].segments[].cabin/resBookDesigCode',
                              'legs[].segments[].originTerminal/destinationTerminal', 'legs[].segments[].baggage', 'displayPrice.miniRules (international)'],
        'internationalDifference': 'International detail shows aircraft model ("Boeing 777-300ER"), class "ECONOMY-Y (L)", terminal numbers; miniRules present for some carriers.',
    },
    'badgeMapping': {
        'price': 'displayPrice.totalFare.promotionalAmount (final) vs displayPrice.totalFare.total (struck through); displayPrice.discount is a % integer',
        'deal': 'deal = BEST | PREFERED | empty -> Best Deal | Preferred Deal | no ribbon',
        'points': 'points.earn -> coin icon number (domestic 3, round trip 6 = sum of both legs, international up to 46+). Not labelled "points" in UI.',
        'refundability': 'isRefundable + refundableMsg ("Partially Refundable"/"Non Refundable")',
        'payLater': 'isBookNowPayLater',
        'providerBadge': 'promotionalCoupon.couponCode (FLYINSIDE domestic, CBCINT1226 international)',
    },
    'cta': {
        'label': 'Select >', 'element': 'anchor (next/link)', 'href': '/flight-booking?searchId=<SEARCH_ID>&sequenceCode=<SEQUENCE_CODE>',
        'desktopStyle': 'bg #1882FF, white, radius 32px, 34px tall, 14px/475',
        'mobileStyle': 'bg #F27D00, white, radius 32px, 28px tall, 12px/475',
    },
    'sortTabs': ['Cheapest <min price>', 'Earliest <earliest departure time>', 'Fastest <shortest duration>'],
    'airlineQuickStrip': 'Horizontal carousel of airline logo + IATA + lowest fare chips; clicking filters by airline (BS selected state observed).',
})

# ---------------------------------------------------------------- filters
dump('filters.json', {
    'domesticOneWay': {
        'sidebarExtras': ['Time Remaining countdown card', 'Notify Price Changes row (greyed, bell+ icon)'],
        'groups': [
            {'name': 'Price Range', 'control': 'dual-handle range slider', 'helper': 'Starts from ৳ 4,559 - ৳ 8,574 against your search. Price is a subject to change.', 'show': 'BDT 4,559 - BDT 8,574'},
            {'name': 'Flight Schedules', 'control': 'Departure|Arrival tabs + 2x2 time-window buttons (12 AM-06 AM, 06 AM-12 PM, 12 PM-06 PM, 06 PM-12 AM) with sun/moon icons; "Anytime" reset', 'extra': 'Departure Dhaka: Anytime'},
            {'name': 'Airlines', 'control': 'checkbox list, name + min fare; "Any" / Reset link', 'options': ['Biman Bangladesh Airlines ৳5,615', 'US-Bangla Airlines ৳4,559', 'NOVOAIR ৳5,081', 'Air Astra ৳4,640'], 'values': 'IATA codes (BG, BS, VQ, 2A)'},
            {'name': 'Refundability', 'control': 'radio', 'options': ['Non Refundable (0)', 'Refundable (1)'], 'sendKey': 'isRefundable'},
            {'name': 'Number of Stops', 'control': 'checkbox', 'options': ['Non-Stop (0)'], 'sendKey': 'numberOfStops[]'},
            {'name': 'Baggage Policy', 'control': 'checkbox', 'options': ['20 Kg', '20 Kgs'], 'values': '{"weight":20,"unit":"Kg"} / {"unit":"Kgs"}', 'note': 'duplicate-looking labels come from supplier data'},
        ],
        'activeState': 'Heading changes "Any" -> "1 Selected" + Reset; results header shows green "Clear 1 Filters"; quick strip highlights selected airline; count updates.',
    },
    'internationalOneWay': {
        'additionalGroups': [
            {'name': 'Layover City', 'optionsFirstFive': ['Singapore Changi Airport', 'Chhatrapati Shivaji International Airport', 'Bandaranaike International Colombo Airport', 'Indira Gandhi International Airport', 'Hamad International Airport'], 'more': 'Show 22 More', 'apiKey': 'layovers'},
            {'name': 'Number of Stops', 'options': ['Non-Stop (0)', '1 Stop (1)', '2 Stops (2)']},
            {'name': 'Baggage Policy', 'optionsFirstFive': ['30 Kg', '35 Kg', '40 Kg', '25 Kg', '1 Pieces'], 'more': 'Show 5 More', 'apiKey': 'baggagePolicies'},
        ],
        'airlines': '5 visible then "Show 16 More" (21 total); includes US-Bangla, Singapore Airlines, SriLankan, Biman, Air India, flydubai, Qatar, Saudia, Emirates, Kuwait, Oman Air, Gulf Air, Himalaya, Ethiopian, Turkish, Malaysia, Philippine, Etihad, Hahn Air, Jazeera, IndiGo.',
        'fetchMorePattern': '"Show N More" expands checkbox lists (client-side truncation of filters from the API).',
    },
    'roundTrip': {
        'additionalGroups': [{'name': 'Flight Type', 'options': ['Regular Flight', 'Multi Flight']}],
        'schedule': 'Two departure time sections: "Departure Dhaka: Anytime" and "Departure Cox\'s Bazar: Anytime" (each 4 windows).',
    },
    'mobile': {
        'presentation': 'Header icons only: bell (price alert) + "All Filters" pill -> full-screen "Filters" bottom sheet; sticky orange footer button "Show N Flight".',
        'sheetOrder': ['Sort By (Cheapest/Earliest/Fastest radios with values)', 'Price Range', 'Flight Schedules', 'Airlines', 'Refundability', 'Number of Stops', 'Baggage Policy', '...'],
        'sortAlsoAsStickyBottomBar': ['Earliest / Cheapest / Fastest'] ,
    },
})

# ---------------------------------------------------------------- content inventory (shell + funnel)
dump('content-inventory.json', {
    'nav': [{'label': 'Flight', 'href': '/flight'}, {'label': 'Hotel', 'href': '/hotel'}, {'label': 'Shop', 'href': '/shop'},
             {'label': 'Holiday', 'href': '/holiday'}, {'label': 'Gift Card', 'href': '/gift-card'}, {'label': 'Visa', 'href': '/visa'},
             {'label': 'Others', 'href': 'menu'}, {'label': 'D3 Trophy', 'href': 'https://d3trophy.com/'}],
    'productTabs': ['Flight', 'Hotel', 'Holiday', 'Umrah (New)', 'Lounge (New)', 'Visa', 'eSIM', 'Shop', 'Airport Transfer', 'Medical', 'Recharge', 'Pay Bill'],
    'flightSearchForm': {
        'tripTypes': ['One Way', 'Round Trip', 'Multi City'], 'defaults': 'Round Trip, DAC -> CXB, depart tomorrow, return +1 month default (30 Dec 2026 / 01 Jan 2027 observed), 1 Traveller, Economy, Regular Fare',
        'routeInputs': 'two comboboxes both labelled "Flying from Airport/City"; swap button; airport lookup API; popular-airport dropdown on empty focus',
        'dateControl': 'react-dates; one-way single month picker, round-trip two-month range picker; days have aria-label "Choose <weekday>, <Month> <d>, <year> as your check-in date"; past dates disabled',
        'travellers': ['Adults 12 years & above (1)', 'Children From 5 to under 12 (0)', 'Kids From 2 to under 5 (0)', 'Infants Under 2 years (0)'],
        'cabinClasses': ['Economy', 'Premium Economy', 'Business', 'First Class'],
        'fareTypes': [{'label': 'Regular Fare', 'value': 'NOT_SELECTED'}, {'label': 'Student Fare', 'value': 'STUDENT'}, {'label': 'Umrah Fare', 'value': 'UMRAH'}],
        'searchButton': '56x56 orange (#F27D00) rounded-square icon-only button with white magnifier; desktop at right of fields; full-width orange button on mobile ("Search Flight" partially visible under popup)',
    },
    'faqOnFlightLanding': ["Q. What is ShareTrip's Flight?", 'Q. Why do you book the flight by ShareTrip?', 'Q. How does ShareTrip find low flight prices?', 'Q. How do I find the best flight deals on ShareTrip?', 'Q. Does ShareTrip have cheaper flights than competitors?', 'Q. What details do you need to book a flight on ShareTrip?'],
    'footerLinks': ['About', 'FAQ', 'Terms', 'Privacy', 'Payment Security', 'Promotions', 'Travel Guide', 'Visa Guide', 'Holiday', 'Shop', 'Gift Card', 'Hotel Sitemap'],
    'trustLogosFromShell': {'accredited': ['BASIS', 'e-CAB', 'PATA'], 'authorised': ['IATA'], 'certified': ['ISO'], 'awarded': ['Superbrand'], 'registered': ['Dun & Bradstreet'], 'verified': ['Comodo'], 'payments': ['Visa', 'Mastercard', 'American Express', 'Diners Club', 'bKash', 'Nagad', 'upay', 'OK', 'Tap', 'stPay', 'DBBL', 'UnionPay', 'PCI DSS']},
    'contactFromShell': {'email': 'ask@sharetrip.net', 'socials': ['facebook.com/sharetrip.net', 'instagram.com/sharetripapp', 'linkedin.com/company/sharetrip'], 'chat': 'Let\'s Chat Now widget'},
    'bookingSteps': ['1 Booking Details', '2 Add-On Services', '3 Baggage Add-On', '4 Seat Selection', '5 Review & Payment'],
    'bookingGateFields': ['Sign in with Google', 'Sign in with Facebook', 'Email', 'Password', 'Forgot Password?', 'Sign In', 'Sign Up link'],
    'funnelTerminology': {'currency': '৳ / BDT', 'priceNote': '*Price Includes VAT & Tax', 'urgency': 'Time Remaining 29:xx countdown (search sessions API timeRemaining=1803s)',
                           'dealRibbons': ['Best Deal', 'Preferred Deal'], 'promoBadges': ['FLYINSIDE (domestic)', 'CBCINT1226 (international)'],
                           'sortTabs': ['Cheapest', 'Earliest', 'Fastest'], 'pointsBadge': 'coin icon + points.earn (unlabelled)'},
})

# ---------------------------------------------------------------- screenshots index
dump('screenshots.json', {
    'desktop': '1440x900', 'mobile': '390x844 @2x',
    'curated': [
        {'file': '01-flight-landing-desktop.png', 'state': 'Flight landing / search widget (desktop)'},
        {'file': '07-results-loading-desktop.png', 'state': 'Results loading skeleton + promo carousel (desktop)'},
        {'file': '08-results-domestic-desktop.png', 'state': 'DAC->CXB results, cheapest sort, default filters (desktop)'},
        {'file': '09-card-detail-expanded-desktop.png', 'state': 'View Detail expanded: itinerary + Baggage/Policy tabs (desktop)'},
        {'file': '11-filtered-airline-desktop.png', 'state': 'US-Bangla airline filter active; 10 of 29 flights; Clear 1 Filters (desktop)'},
        {'file': '15-direct-flight-booking.png', 'state': 'Logged-out /flight-booking?searchId&sequenceCode: five-step shell with "Please Sign in" gate (desktop)'},
        {'file': '19-results-international-desktop.png', 'state': 'DAC->DXB international results, Cheapest tab, Best/Preferred Deal cards, 1-stop layover display (desktop)'},
        {'file': '24-roundtrip-results-desktop.png', 'state': 'DAC->CXB->DAC round-trip results: paired legs in one card, combined price, Flight Type filter (desktop)'},
        {'file': '30-mobile-flight-landing.png', 'state': 'Flight landing (mobile)'},
        {'file': '32-mobile-results-domestic.png', 'state': 'Mobile results: blue header + orange countdown, All Filters, sticky sort bar, orange Select (mobile)'},
        {'file': '33-mobile-filter-sheet.png', 'state': 'Mobile "All Filters" full-screen sheet: Sort By radios, price slider, schedule windows, Show 24 Flight footer (mobile)'},
        {'file': '42-hotel-results-desktop.png', 'state': 'Hotel results peek: Cox\'s Bazar 31 Dec-2 Jan, 21 hotels, filter sidebar, hotel cards (desktop)'},
    ],
    'alsoCapturedNotKept': 'date picker (05), search-filled states (06,16,23), policy tab (10), non-stop filter (12), earliest sort (13), select-bounce sequences (14*,21,25), international loader (17,18b), international detail (20), direct hotel landing (40,41), mobile search form (31), mobile international (35,36), mobile hotel (43). Raw data/DOM behind these is in raw/.',
})

print('data files written:', sorted(os.listdir(OUT)))
