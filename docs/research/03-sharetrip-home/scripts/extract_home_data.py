#!/usr/bin/env python3
"""Parse ShareTrip homepage RSC payload (data/rsc-home-raw.txt) into JSON inventories.
Input: data/rsc-home-raw.txt  (concatenated self.__next_f.push payloads)
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'data')
SRC = os.path.join(DATA, 'rsc-home-raw.txt')


def extract(key, s):
    i = s.find('"' + key + '"')
    if i < 0:
        return None
    j = s.find(':', i)
    k = j + 1
    while s[k] in ' ':
        k += 1
    if s[k] not in '[{':
        m = re.match(r'[^,}\]]+', s[k:])
        return json.loads(m.group(0))
    depth = 0
    instr = False
    esc = False
    for p in range(k, len(s)):
        c = s[p]
        if instr:
            if esc:
                esc = False
            elif c == '\\':
                esc = True
            elif c == '"':
                instr = False
        else:
            if c == '"':
                instr = True
            elif c in '[{':
                depth += 1
            elif c in ']}':
                depth -= 1
                if depth == 0:
                    return json.loads(s[k:p + 1])
    return None


def main():
    s = open(SRC, encoding='utf-8').read()

    airlines = extract('topAirlines', s) or []
    offers = extract('exclusiveOffers', s) or []
    hot = extract('hotDeals', s) or []
    hotels = extract('hotelDeals', s) or []
    packages = extract('tourPackages', s) or []
    routes = extract('popularRoutes', s) or {}
    dest_bd = extract('placesInBangladesh', s) or []
    dest_pop = extract('popularDestinations', s) or []

    # --- airlines.json ---
    out_airlines = []
    for a in airlines:
        out_airlines.append({
            'name': a.get('businessName') or a.get('name'),
            'legal_name': a.get('name'),
            'iata': a.get('code'),
            'slug': a.get('slug'),
            'logo': a.get('logo'),
            'page': 'https://sharetrip.net/airline/' + (a.get('slug') or '').lower(),
        })
    json.dump(out_airlines, open(os.path.join(DATA, 'airlines.json'), 'w'), indent=1, ensure_ascii=False)

    # --- offers.json ---
    def offer(o, kind):
        return {
            'kind': kind,
            'title': o.get('title'),
            'summary': o.get('summary'),
            'featured': o.get('isFeatured'),
            'sequence': o.get('sequence'),
            'promotion_type': o.get('promotionType'),
            'url': 'https://sharetrip.net/promotions/' + (o.get('slugUrl') or ''),
            'image': o.get('image'),
            'thumbnail': o.get('thumbnail'),
            'homepage_thumbnail': o.get('homepageThumbnail'),
        }
    out_offers = [offer(o, 'exclusive_offer') for o in offers] + [offer(o, 'hot_deal') for o in hot]
    json.dump(out_offers, open(os.path.join(DATA, 'offers.json'), 'w'), indent=1, ensure_ascii=False)

    # --- routes.json ---
    def route(r, category):
        o, d = r.get('origin') or {}, r.get('destination') or {}
        return {
            'category': category,
            'trip_type': r.get('tripType'),
            'is_domestic': r.get('isDomestic'),
            'from_code': o.get('code'), 'from_city': o.get('city'), 'from_airport': o.get('airport'),
            'to_code': d.get('code'), 'to_city': d.get('city'), 'to_country': d.get('country'),
            'to_airport': d.get('airport'), 'time_zone': d.get('timeZone'), 'time_name': d.get('timeName'),
            'price_bdt': r.get('price'),
            'destination_logo': r.get('destinationLogo'),
            'route_url': 'https://sharetrip.net/flight-routes/' + (o.get('city', '').lower().replace(" ", "-")) + '-to-' + (d.get('city', '').lower().replace(" ", "-")) + '-air-ticket-price',
        }
    out_routes = {
        'cheapest_flights': [route(r, r.get('category')) for r in routes.get('cheapestFlight', [])],
        'popular_destinations': [route(r, r.get('category')) for r in routes.get('popularDestination', [])],
    }
    # domestic routes rendered in the 'Top Domestic & International Routes' section (from DOM links)
    dom = [
        ('DAC', 'Dhaka', 'Hazrat Shahjalal International Airport', 'CXB', "Cox's Bazar", "Cox's Bazar Airport", 'dhaka-to-coxs-bazar-air-ticket-price'),
        ('DAC', 'Dhaka', 'Hazrat Shahjalal International Airport', 'JSR', 'Jashore', 'Jashore Airport', 'dhaka-to-jashore-air-ticket-price'),
        ('DAC', 'Dhaka', 'Hazrat Shahjalal International Airport', 'CGP', 'Chattogram', 'Shah Amanat International Airport', 'dhaka-to-chattogram-air-ticket-price'),
        ('DAC', 'Dhaka', 'Hazrat Shahjalal International Airport', 'ZYL', 'Sylhet', 'Osmany International Airport', 'dhaka-to-sylhet-air-ticket-price'),
        ('DAC', 'Dhaka', 'Hazrat Shahjalal International Airport', 'BZL', 'Barisal', 'Barisal Airport', 'dhaka-to-barisal-air-ticket-price'),
        ('DAC', 'Dhaka', 'Hazrat Shahjalal International Airport', 'SPD', 'Saidpur', 'Saidpur Airport', 'dhaka-to-saidpur-air-ticket-price'),
    ]
    out_routes['domestic_route_section'] = [
        {'from_code': f, 'from_city': fc, 'from_airport': fa, 'to_code': t, 'to_city': tc, 'to_airport': ta,
         'route_url': 'https://sharetrip.net/flight-routes/' + u} for f, fc, fa, t, tc, ta, u in dom
    ]
    json.dump(out_routes, open(os.path.join(DATA, 'routes.json'), 'w'), indent=1, ensure_ascii=False)

    # --- content inventory (hotels, packages, destinations) ---
    json.dump({'hotel_deals': hotels, 'tour_packages': packages,
               'destinations_bangladesh': dest_bd, 'destinations_popular': dest_pop},
              open(os.path.join(DATA, 'home-sections.json'), 'w'), indent=1, ensure_ascii=False)

    # --- schema.org JSON-LD ---
    m = re.search(r'"__html":"(\{\\"@context\\".*?)\}"', s)
    if m:
        raw = (m.group(1) + '}').encode().decode('unicode_escape', errors='ignore')
        try:
            json.dump(json.loads(raw), open(os.path.join(DATA, 'schema-org.json'), 'w'), indent=1)
        except Exception as e:
            print('jsonld parse error', e)

    print('airlines', len(out_airlines), 'offers', len(out_offers), 'hotels', len(hotels),
          'packages', len(packages), 'cheapest', len(out_routes['cheapest_flights']),
          'popular', len(out_routes['popular_destinations']))


if __name__ == '__main__':
    main()
