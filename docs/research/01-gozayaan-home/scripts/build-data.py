#!/usr/bin/env python3
"""Build curated JSON inventories for 01-gozayaan-home from captured raw data."""
import json, re, glob, os, shutil

BASE = '/home/rownak/Projects/uddol/docs/research/01-gozayaan-home'
D = os.path.join(BASE, 'data')
RAW = os.path.join(D, 'raw-api')
os.makedirs(RAW, exist_ok=True)

def load(name):
    with open(os.path.join(D, name), encoding='utf-8') as f:
        return json.load(f)

def save(name, obj):
    with open(os.path.join(D, name), 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)

# Move raw API dumps into data/raw-api with friendly names
rename = {
    'api-production.gozayaan.com_api_business_rules_get_all_offers__platform_type_GZ_WEB_currency_B.json': 'get_all_offers.json',
    'api-production.gozayaan.com_api_business_rules_offer_section__region_BD_platform_type_GZ_WEB.json': 'offer_section.json',
    'api-production.gozayaan.com_api_business_rules_brand_banners__region_BD_platform_type_GZ_WEB.json': 'brand_banners.json',
    'api-production.gozayaan.com_api_gozayaan_campaign_users_sales_ad__region_BD_platform_type_GZ_W.json': 'users_sales_ad.json',
    'api-production.gozayaan.com_api_gozayaan_campaign_user_featured_ad__region_BD_platform_type_GZ.json': 'user_featured_ad.json',
    'api-production.gozayaan.com_api_flight_services__limit_50.json': 'flight_services.json',
    'api-search.gozayaan.com_airport_suggestion_v1__region_BD.json': 'airport_suggestions.json',
}
for old, new in rename.items():
    src = os.path.join(D, old)
    if os.path.exists(src):
        shutil.move(src, os.path.join(RAW, new))

offers_all = json.load(open(os.path.join(RAW, 'get_all_offers.json'), encoding='utf-8'))['result']
offer_section = json.load(open(os.path.join(RAW, 'offer_section.json'), encoding='utf-8'))['result']
brand_banners = json.load(open(os.path.join(RAW, 'brand_banners.json'), encoding='utf-8'))['result']
featured_ad = json.load(open(os.path.join(RAW, 'user_featured_ad.json'), encoding='utf-8'))['result']
sales_ad = json.load(open(os.path.join(RAW, 'users_sales_ad.json'), encoding='utf-8'))['result']
services = json.load(open(os.path.join(RAW, 'flight_services.json'), encoding='utf-8'))['result']
airports = json.load(open(os.path.join(RAW, 'airport_suggestions.json'), encoding='utf-8'))['result']
sections = load('home-sections.json')
hero = load('hero-flight-interactions.json')
tabs = load('hero-tabs.json')
submit = load('hero-submit.json')
styles = load('styles.json')
hdr_misc = load('header-misc.json')
datep = load('datepicker-support.json')
auth = load('auth-routes.json')
authsub = load('auth-subflows.json')
mobile = load('mobile.json')
api_cap = load('api-capture.json')

# ---------- 1. Deals ----------
def validity_from(desc):
    m = re.search(r'Till[^.]*\.?', desc or '')
    return m.group(0).strip() if m else None

deals = []
for o in offers_all:
    deals.append({
        'id': o['id'],
        'code': o['campaign_code'],
        'title': o['campaign_name'],
        'description': o['campaign_description'],
        'validity_text': validity_from(o['campaign_description']),
        'tags': [t['tag_name'] for t in o.get('campaign_tags', [])],
        'link': o['campaign_url'],
        'image': o.get('campaign_image'),
        'cta': 'Learn More',
        'cta_behavior': 'target=_blank → /campaign/id/{id}',
    })
save('deals.json', {
    'source': 'GET https://production.gozayaan.com/api/business_rules/get_all_offers/?platform_type=GZ_WEB&currency=BDT&region=BD',
    'captured': '2026-12-29',
    'section_title': 'Hot Deals',
    'count': len(deals),
    'tabs': [
        {'label': 'All', 'ui_count': len(sections['dealsTabs'].get('All', []))},
        {'label': 'Flight', 'ui_count': len(sections['dealsTabs'].get('Flight', []))},
        {'label': 'Hotel', 'ui_count': len(sections['dealsTabs'].get('Hotel', []))},
        {'label': 'Tour', 'ui_count': len(sections['dealsTabs'].get('Tour', []))},
        {'label': 'Others', 'ui_count': len(sections['dealsTabs'].get('Others', []))},
    ],
    'ui_tab_order': list(sections['dealsTabs'].keys()),
    'ui_order_codes': {k: [c['code'] for c in v] for k, v in sections['dealsTabs'].items()},
    'cards': deals,
})

# ---------- 2. Special offers ----------
def img_url(b):
    if not isinstance(b, dict):
        return None
    return (b.get('base_url', '') + b.get('file_name', '')) or None

specials = []
for o in offer_section:
    specials.append({
        'id': str(o['id']),
        'title': o.get('card_title') or o.get('offer_title'),
        'offer_title': o.get('offer_title'),
        'category': o.get('product_category'),
        'validity': o.get('offer_validity'),
        'link': '/offer/id/%s' % o['id'],
        'api_button_link': o.get('button_link'),
        'api_button_text': o.get('button_link_text'),
        'cta': 'Learn More',
        'card_image_web': img_url(o.get('card_image_web')),
        'offer_image_web': img_url(o.get('offer_image_web')),
        'platform_type': o.get('platform_type'),
        'has_offer_details_html': bool(o.get('offer_details')),
        'has_terms_html': bool(o.get('terms_and_conditions')),
    })
save('special-offers.json', {
    'source': 'GET https://production.gozayaan.com/api/business_rules/offer_section/?region=BD&platform_type=GZ_WEB',
    'captured': '2026-12-29',
    'section_title': 'Special Offers',
    'count': len(specials),
    'tabs': [
        {'label': 'All', 'ui_count': len(sections['offersTabs'].get('All', []))},
        {'label': 'flight', 'ui_count': len(sections['offersTabs'].get('Flight', []))},
        {'label': 'hotel', 'ui_count': len(sections['offersTabs'].get('Hotel', []))},
        {'label': 'other', 'ui_count': len(sections['offersTabs'].get('Other', []))},
    ],
    'ui_tab_order': list(sections['offersTabs'].keys()),
    'ui_order_titles': {k: [c['title'] for c in v] for k, v in sections['offersTabs'].items()},
    'cards': specials,
})

# ---------- 3. Banners / promos ----------
save('banners.json', {
    'captured': '2026-12-29',
    'hero_campaign_banner': {
        'section': '.hero-campaign-banner (below how-to carousel, above Hot Deals)',
        'desktop_image': 'https://storage.googleapis.com/gz-main-prod-main/media/campaign/img_03d46125-095f-41f5-8884-9dd04a0f982a.jpg',
        'mobile_image': 'https://storage.googleapis.com/gz-main-prod-main/media/campaign/img_3edac5cf-4528-4f28-8a55-64e3f55b5d29.jpg',
        'click_behavior': 'opens Bootstrap modal with iframe https://www.youtube.com/embed/R5KuC53vKts',
        'source_api': brand_banners,
    },
    'how_to_tutorials': {
        'section': '.tutorials-container',
        'count': 4,
        'type': 'horizontal carousel of image cards; click opens video modal (observed iframe https://www.youtube.com/embed/_FQivqgyZ9I for card 1)',
        'cards': sections['tutorials'],
        'hidden_5th_card_in_dom': {
            'alt': 'account (blurred)',
            'note': '4th card has class "blur"; inspect carousel for additional cards beyond 4',
        },
    },
    'featured_ads_strip': {
        'section': '3rd .promotion-wrapper (below Special Offers)',
        'count': len(sections['featuredAds']),
        'cards': sections['featuredAds'],
        'source_api': featured_ad,
    },
    'mobile_app_banner': {
        'visible': 'mobile only (390px); desktop height 0',
        'text': 'GoZayaan — Get the app for a smoother experience',
        'cta': 'Use App',
        'href': 'https://gozayaan.go.link/hT5NR',
        'bg': '#00026E',
        'dismissible': True,
    },
    'cookie_consent': {
        'text': 'We use cookies and other site data to make your experience better. We advise you to go through the details.',
        'link_text': 'details.',
        'link': '/terms',
        'cta': 'I Understand',
        'cta_style': 'yellow pill/rounded button, navy text',
    },
    'sales_ad_api': sales_ad,
})

# ---------- 4. Footer ----------
footer_links = [
    ('Discover', [
        ('Home', '/'), ('Terms', '/terms'), ('Talent & Culture', '/talent'), ('About Us', '/about-us'),
        ('Refund Policy', '/refund-policy'), ('EMI Policy', '/emi-policy'), ('Privacy Policy', '/privacy-policy'),
        ('Corporate Solutions', '/corporatesolutions'),
    ]),
]
payments = ['visa', 'amex', 'mastercard', 'unionpay', 'diners', 'dbbl', 'takapay', 'bkash', 'nagad', 'upay', 'tap']
save('footer.json', {
    'captured': '2026-12-29',
    'background': '#00026E',
    'columns': [
        {'heading': 'Discover', 'links': [{'label': l, 'href': h} for l, h in footer_links[0][1]]},
        {'heading': 'Payment Methods', 'count': len(payments), 'methods': payments, 'note': 'rendered as icon font classes payment-icon icon-payment-{name}'},
        {'heading': 'Need Help ?', 'text': "We're here for you 24/7! Reach out to us through Messenger or call anytime, day or night, for the support you need.", 'subheading': 'Experience Center', 'link': {'label': 'Locate a GoZayaan Experience Center near you', 'href': '/experience-centers'}},
        {'heading': 'Contact', 'email': 'info@gozayaan.com', 'phone': '+88 09678 332211', 'social': [
            {'network': 'Facebook', 'url': 'https://www.facebook.com/GoZayaanBD'},
            {'network': 'YouTube', 'url': 'https://www.youtube.com/channel/UCPcc3SEA1Ig3QMqNaW91-Ng'},
            {'network': 'Instagram', 'url': 'https://www.instagram.com/gozayaan/'},
        ]},
    ],
    'copyright': '© Copyright GoZayaan Ltd.',
    'trust_license_info_on_home': None,
    'trust_notes': 'No IATA / ATAB / TOAB / licence numbers or trust badges found in homepage DOM text. Only payment icons, contact info, Experience Center locator and copyright. Terms/Privacy/Refund/EMI policy links in footer.',
    'footer_link_count_total': 8 + 4,
})

# ---------- 5. Nav ----------
menu_html = open(os.path.join(D, 'menuHTML.html'), encoding='utf-8').read()
save('nav.json', {
    'captured': '2026-12-29',
    'header': {
        'desktop': {
            'height_px': 80,
            'position': 'sticky',
            'state_top': {'class': 'w-100 transparent', 'background': 'transparent (over hero image)', 'nav_labels_visible': False},
            'state_scrolled': {'class': 'w-100 default', 'background': '#FFFFFF', 'shadow': 'rgba(51,65,80,0.08) 0 1px 3px 0', 'nav_labels_visible': True},
            'brand_nav': [
                {'label': 'Flight', 'href': '/?search=flight'},
                {'label': 'Hotel', 'href': '/?search=hotel'},
                {'label': 'Tour', 'href': '/?search=tour'},
                {'label': 'Visa', 'href': '/?search=visa'},
                {'label': 'Gift Card', 'href': '/giftcard'},
            ],
            'utility': [
                {'label': 'Support', 'type': 'button (headset icon + text)', 'observed_anonymous_click': 'navigates to /account/signin (chat gated behind auth)'},
                {'label': 'Sign In', 'href': '/account/signin', 'style': 'navy filled button'},
                {'label': 'Hamburger', 'type': 'button', 'opens': '.menu-container .menu-wrapper'},
            ],
        },
        'mobile_390': {
            'app_banner_above_header': True,
            'visible_controls': ['logo', 'support icon button (no text)', 'Sign In', 'hamburger'],
            'hero_height_px': 850,
        },
    },
    'menu_drawer': {
        'desktop_panel_height_px': 292,
        'mobile_panel_height_px': 844,
        'sections': [
            {'heading': 'Travel', 'links': [('Flight', '/?search=flight'), ('Hotel', '/?search=hotel'), ('Tour', '/?search=tour'), ('Visa', '/?search=visa')]},
            {'heading': 'Extras', 'links': [('Gift Card', '/giftcard'), ('Corporate Solutions', '/corporatesolutions', 'target=_blank')]},
            {'heading': 'Rewards', 'links': [('Club Limitless', '/club-limitless')]},
        ],
        'status_card': {'heading': 'Hello, Traveler', 'text': 'Get exclusive deals & plan your trips!', 'cta': 'Sign In'},
    },
    'auth_routes': {
        'signin': '/account/signin',
        'signup': '/account/signup',
        'forgot_password': '/account/forgot-password',
        'signin_fields': ['Google login (GIS button)', 'Email (id=email)', 'Password (id=password)'],
        'signup_fields': ['Email', 'Mobile (+880 prefix, placeholder 1XXX XXXXXX)', 'Password', 'Terms & Conditions checkbox', 'Sign Up button'],
        'forgot_fields': ['Email', 'Send Mail button'],
        'copyright_note': 'These routes observed via public page navigation only; no credentials entered.',
    },
    'hidden_dom_blocks_not_visible_on_home': ['Popular Hotels (10 items)', "Popular Destinations (Cox's Bazar, Sajek, Dhaka, Sylhet)", 'Popular Tours (4 items)'],
})

# ---------- 6. Hero ----------
save('hero.json', {
    'captured': '2026-12-29',
    'service_tabs': ['Flight', 'Hotel', 'Tour', 'Visa'],
    'default_tab': 'Flight',
    'defaults_on_load': {'from': 'Dhaka (DAC, Hazrat Shahjalal International Airport)', 'to': "Cox's Bazar (CXB, Cox's Bazar Airport)", 'departure': "03 Jan'27 (Sunday)", 'return': None, 'travellers': '1 Traveler', 'class': 'Economy'},
    'flight': {
        'trip_types': ['One Way', 'Round Way', 'Multi City'],
        'trip_type_default': 'One Way',
        'fields': ['From (airport picker)', 'To (airport picker)', 'Departure Date (datepicker)', 'Return Date (datepicker; shows "Save more on return flight" placeholder until trip type = Round Way)', 'Traveller, Class (popover)'],
        'round_way_behavior': 'return date field fills with default 04 Jan\'27 (Monday)',
        'multi_city_behavior': 'adds second From/To/Departure segment + add/remove control; text: FROM, TO, DEPARTURE DATE, TRAVELER, CLASS; supports >=2 segments',
        'fare_types_on_home': None,
        'airport_picker': {
            'input_placeholder': 'Type to search',
            'empty_query_default_list': [a['iata_code'] + ' — ' + a['name'] + ', ' + a['city'] + ', ' + a['country'] for a in airports],
            'default_count': len(airports),
            'api': 'https://search.gozayaan.com/airport/suggestion/v1/?region=BD  (+ &q=<query>)',
            'api_item_fields': list(airports[0].keys()),
            'sample_search_syl': 'q=syl → Sylhet ZYL (city group, 1 node), Westerland Sylt GWT, Ust-Tsylma UTS, State College SCE',
            'layout': 'title = airport name + IATA code chip; subtitle = City, Country',
        },
        'datepicker': {
            'popup_class': 'datepicker flight-datepicker center',
            'title': 'Select journey date',
            'layout': 'dual-month calendar (Jan 2027 + Feb 2027 at capture), 7-col grid, Su Mo Tu We Th Fr Sa',
            'day_cell': 'day (selected|disabled) with sub-text highlighted-text showing per-day fare abbreviated (e.g. 4.8K)',
            'min_date_observed': '2027-01-01 (past days rendered .day.disabled)',
            'fares_source': 'POST https://production.gozayaan.com/api/flight/trip-wise-min-fare/ (data_type CALENDAR_VIEW)',
            'footer': 'Fare is indicative · From BDT 4,849 Per Adult',
            'navigation': '.navigate-month.prev / .navigate-month.next spans',
            'mobile': '"Done" button (.picker-mb-btn) instead of hover-outside close',
            'fares_shown': 'lowest fare per day in green (.highlighted-text) — all 4.8K for DAC–CXB in capture',
        },
        'traveller_class_popover': {
            'title': 'Edit Traveler',
            'counters': [
                {'label': 'Adult', 'age': '12 years and above', 'min': 1},
                {'label': 'Children', 'age': '2-11 years', 'min': 0},
                {'label': 'Infant', 'age': 'Below 2 years', 'min': 0},
            ],
            'class_options': ['Economy', 'Business'],
            'cta': 'Done',
        },
        'submit': {
            'url_pattern': 'https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-03',
            'query_keys': ['adult', 'child', 'child_age', 'infant', 'cabin_class', 'trips (origin,origin_type,destination,destination_type,YYYY-MM-DD per segment)'],
            'result_page_title': 'Flight Search | GoZayaan',
            'result_page_note': 'Renders shell then "Hang tight! We\'re finding the best flight options for you." — results covered by 02-gozayaan-search.',
        },
    },
    'hotel': {
        'fields': ['CITY/HOTEL/RESORT/AREA', 'CHECK IN', 'CHECK OUT', 'ROOMS & GUESTS'],
        'defaults': {'location': "Cox's Bazar, Bangladesh", 'checkin': "03 Jan'27", 'checkout': "04 Jan'27", 'guests': '1 Room, 2 Guests (2 Adults)'},
        'preference_chips': ['Search for Business', 'Couples', 'Families', 'Friends', 'Solo'],
        'input_names': 'hotel-pre-filter checkboxes (for_business, for_couples, for_families, for_friends, for_solo)',
        'submit_url': submit['Hotel']['url'],
        'submit_pattern': '/hotel/list?checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&search=&location={city_id}&rooms=1,2,0&child_ages=',
        'result_title': 'Hotel List | GoZayaan',
    },
    'tour': {
        'fields': ['LOCATION/TOUR'],
        'default': "Cox's Bazar",
        'submit_url': submit['Tour']['url'],
        'submit_pattern': '/tour/list?location={location_id}',
        'result_title': "Cox's Bazar | GoZayaan",
    },
    'visa': {
        'fields': ['COUNTRY', 'VISA TYPE'],
        'defaults': {'country': 'Singapore', 'visa_type': 'Tourist'},
        'submit_url': submit['Visa']['url'],
        'submit_pattern': '/visa?country=SG (ISO-2)',
        'result_title': 'Singapore | GoZayaan',
        'result_note': 'Visa landing page shows visa type, processing time, GoZayaan processing fee (BDT 6,500) and Experience Center addresses.',
    },
    'tab_dumps': {k: tabs.get(k) for k in ['Hotel', 'Tour', 'Visa']},
})

# ---------- 7. API endpoints ----------
def shape(x):
    if isinstance(x, dict):
        return {k: shape(v) if not isinstance(v, (str, int, float, bool, type(None))) else type(v).__name__ for k, v in x.items()}
    if isinstance(x, list):
        return [shape(x[0])] if x else []
    return type(x).__name__

endpoints = [
    {
        'id': 'get_all_offers', 'method': 'GET',
        'url': 'https://production.gozayaan.com/api/business_rules/get_all_offers/?platform_type=GZ_WEB&currency=BDT&region=BD',
        'envelope': '{error:{message,code}, result:[...], status}', 'used_for': 'Hot Deals cards + tabs (23 offers)',
        'item_fields': list(offers_all[0].keys()) if offers_all else [],
    },
    {
        'id': 'offer_section', 'method': 'GET',
        'url': 'https://production.gozayaan.com/api/business_rules/offer_section/?region=BD&platform_type=GZ_WEB',
        'envelope': '{error:{message,code}, result:[...], status}', 'used_for': 'Special Offers cards + tabs (35 offers)',
        'item_fields': list(offer_section[0].keys()) if offer_section else [],
    },
    {
        'id': 'brand_banners', 'method': 'GET',
        'url': 'https://production.gozayaan.com/api/business_rules/brand_banners/?region=BD&platform_type=GZ_WEB',
        'envelope': '{error, result:[{id,title,index,web_url,app_url,url,interaction_type,placement_type,platform_type}], status}',
        'used_for': 'Hero campaign banner (interaction_type VIDEO → YouTube embed)',
    },
    {
        'id': 'user_featured_ad', 'method': 'GET',
        'url': 'https://production.gozayaan.com/api/gozayaan_campaign/user_featured_ad/?region=BD&platform_type=GZ_WEB',
        'envelope': '{error, result:[{id,priority,web_1x,web_2x,app_1x,app_2x,button_text,redirect_url,platform_type}], status}',
        'used_for': '5-card featured ad strip under Special Offers',
    },
    {
        'id': 'users_sales_ad', 'method': 'GET',
        'url': 'https://production.gozayaan.com/api/gozayaan_campaign/users_sales_ad/?region=BD&platform_type=GZ_WEB',
        'envelope': '{error, result:[], status:true}', 'used_for': 'Empty list in capture; slot exists',
    },
    {
        'id': 'flight_services', 'method': 'GET',
        'url': 'https://production.gozayaan.com/api/flight/services/?limit=50',
        'envelope': '{error, result:{meta:{total,offset,limit}, results:[{id,name,is_active}]}, status}',
        'used_for': 'Feature flags (17 services, e.g. flight_search, hotel_search, same_day_tour, notice_bar, cross_sell, bus_search…)',
        'header_exposed': 'not needed; public',
    },
    {
        'id': 'airport_suggestion', 'method': 'GET',
        'url': 'https://search.gozayaan.com/airport/suggestion/v1/?region=BD[&q=…]',
        'envelope': '{error:{code,message}, result:[{city,country,country_code,iata_code,index,is_selectable,name,node_count,nodes,type,[id]}], status}',
        'used_for': 'Airport picker autocomplete',
    },
    {
        'id': 'trip_wise_min_fare', 'method': 'POST',
        'url': 'https://production.gozayaan.com/api/flight/trip-wise-min-fare/',
        'request_body_sample': '{"from_date":"2027-01-01","currency":"BDT","region":"BD","platform_type":"GZ_WEB","trip_typ":"One Way","adult":1,"child":0,"child_age":[],"trips":[{"origin":"DAC","destination":"CXB","preferred_time":"2027-01-03"}],"data_type":"CALENDAR_VIEW"}',
        'envelope': '{error:{message,code}, result:{"1":[{date:"YYYY-MM-DD",total_fare_amount:int},...]}}',
        'used_for': 'Datepicker per-day lowest fares',
    },
    {
        'id': 'flight_search_v4', 'method': 'POST',
        'url': 'https://production.gozayaan.com/api/flight/v4.0/search/',
        'request_body_sample': '{"adult":1,"child":0,"child_age":[],"infant":0,"cabin_class":"Economy","trips":[{"origin":"DAC","origin_type":"airport","destination":"CXB","destination_type":"airport","preferred_time":"2027-01-03"}],"currency":"BDT","region":"BD","segment_id":"<uuid>","platform_type":"GZ_WEB","trip_type":"One Way"}',
        'envelope': '{error:{message,code}, result:{search_id, search_params, ...}}',
        'used_for': 'Flight results page (see 02-gozayaan-search)',
    },
    {
        'id': 'flight_search_legs', 'method': 'POST',
        'url': 'https://production.gozayaan.com/api/flight/v4.0/search/legs/',
        'request_body_sample': '{"search_id":"<id>","leg_type":"L1"}',
        'envelope': '{error, result:{fares:[{id,hash_str,hash,leg_hashes,fare_type,currency,total_tax_amount,...}]}}',
        'used_for': 'Flight fare legs on results page (observed after search)',
    },
    {
        'id': 'get_flight_campaigns', 'method': 'GET',
        'url': 'https://production.gozayaan.com/api/business_rules/get_flight_campaigns/?search_id=<id>',
        'envelope': '(triggered after search; not captured in full)',
        'used_for': 'Flight campaign/offer banners on results',
    },
    {
        'id': 'date', 'method': 'GET',
        'url': 'https://gozayaan.com/api/date/',
        'envelope': '{date: <unix seconds>, status: true}', 'used_for': 'Server date sync',
    },
]
save('api-endpoints.json', {
    'captured': '2026-12-29',
    'note': 'All endpoints below were observed as anonymous public XHR/fetch calls from gozayaan.com homepage (or results page after an anonymous search). No tokens/cookies/PII retained; samples truncated.',
    'envelope_convention': '{error:{message,code}, result:..., status:bool}',
    'endpoints': endpoints,
    'other_hosts_observed': [
        'https://storage.googleapis.com/gz-main-prod-main/ (images; discount_images, campaign, uploaded_content, branding/freatured_ad)',
        'https://ik.imagekit.io/w13m3d3rhif/ (hero background, tutorials, og image)',
        'https://cdn.gozayaan.com (fonts css, base css)',
        'https://fastcom.ascendai.site (Ascend web-chat widget: /app/api/web-chat/<id>/config, /messages?visitorId=…)',
        'https://*.vmax.com (ad SDK: gozayaan-scs, dgs-gz, ups-gz)',
        'https://gozayaan.go.link/hT5NR (app deep link)',
        'Google analytics/ads/gtm, Facebook pixel, Datadog RUM (segmentKey, datadogClientToken in __NUXT__ config)',
    ],
    'nuxt_config_public': {
        'regions': ['BD'], 'apiBaseURL': 'https://production.gozayaan.com/api/', 'apiContentUrl': 'https://admin-api-prod.gozayaan.com/api/v1-en/',
        'hotelServiceUrl': 'https://hotel-prod.gozayaan.com/api/', 'searchBaseURL': 'https://search.gozayaan.com/', 'hotelReviewUrl': 'https://guestrating.gozayaan.com/',
        'appMode': 'PROD', 'corporateUrl': 'https://corporate.gozayaan.com/', 'current_date_api': '/api/date/',
        'stack_signal': 'Nuxt 2 (window.__NUXT__, /_nuxt/ chunks, data-v-* scoped CSS, Vue + BootstrapVue + Font Awesome 5.15.4)',
    },
})

# ---------- 8. Visual identity ----------
save('visual-identity.json', {
    'captured': '2026-12-29',
    'palette': {
        'brand_navy': '#00026E (rgb 0,2,110) — primary text, buttons, footer, logo',
        'brand_navy_light': '#1D4DA2 — logo gradient end / secondary blue',
        'accent_yellow': '#FDCC02 (rgb 253,204,2) — Search CTA, Learn More buttons, active tab underline',
        'tint_blue': '#ECF3FE (rgb 236,243,254) — tab pills, code chip background',
        'page_bg': '#EBF0F4 (rgb 235,240,244) — body background',
        'text_primary': '#00026E',
        'text_body': '#6E6B7B (rgb 110,107,123)',
        'text_dark': '#22292F (rgb 34,41,47) — card subtext',
        'text_slate': '#3A4856 / #546378 / #5D6974 — secondary labels',
        'border': '#DBDDE0 (rgb 219,221,224) — input borders',
        'white': '#FFFFFF',
        'extra_blue': '#118CBE (single occurrence — graph/icon accent)',
    },
    'fonts': {
        'body': '"Avenir Next", Helvetica, Arial, serif',
        'headings_and_forms': 'Gilroy, Helvetica, Arial, serif (weights 400/500/600/700 loaded; 300/800/900 available)',
        'icons': 'Font Awesome 5 Free / Brands (5.15.4 via cdnjs)',
        'font_css': 'https://cdn.gozayaan.com/fonts/stylesheet-v1.0.0.css',
        'base_css': 'https://cdn.gozayaan.com/css/base-v1.1.0.css',
        'body_size_lineheight': '14px / 22px',
        'headings_sizes': {'section_h4': '24px/30px 600 Gilroy', 'card_title': '18px/22px 600 Gilroy', 'field_label': '12px/14px', 'field_value': '18px/24px 700'},
    },
    'radii': {'searchbar': '20px', 'search_type_tab_strip': '10px', 'input_box': '10px', 'search_btn': '10px', 'deal_card': '5px', 'header_buttons': '5px', 'brand_btn': '8px', 'code_chip': '4px', 'tab_pills': '100px', 'swap_button': '50%', 'drawer/other': '15px'},
    'shadows': {
        'searchbar': 'rgba(24,33,77,0.05) 0 20px 100px 10px',
        'search_type_strip': 'rgba(0,117,255,0.09) 0 4px 10px 0',
        'deal_cards': 'rgba(0,0,0,0.04) 0 10px 10px 3px',
        'header_scrolled': 'rgba(51,65,80,0.08) 0 1px 3px 0',
        'popover': 'rgb(75,88,101) 0 0 10px -4px',
        'small': 'rgba(0,0,0,0.16) 0 1.5px 3px 0',
    },
    'buttons': {
        'search_cta': {'bg': '#FDCC02', 'color': '#00026E', 'radius': '10px', 'padding': '15px 50px', 'font': 'Gilroy 18px 700', 'width': '~ 300px centered, overlaps bottom edge of search card'},
        'learn_more': {'bg': '#FDCC02', 'color': '#00026E', 'radius': '8px', 'padding': '12px 15px', 'font': 'Gilroy 14px 600', 'icon': 'fa-arrow-up rotated? (class fas fa-arrow-up)'},
        'header_signin': {'bg': '#00026E', 'color': '#fff', 'radius': '5px', 'padding': '11px 21px', 'font': 'Avenir Next 14px 600'},
        'search_type_active': {'color': '#00026E', 'element': 'yellow underline (#FDCC02) under active tab'},
    },
    'logo': {
        'type': 'SVG inline', 'size': '130 × 40', 'viewBox': '0 0 130 42', 'paths': 2,
        'description': 'Stylized origami/hummingbird-like bird mark on the left + lowercase sans wordmark "gozayaan" with custom "g"; both filled with linear gradient #01026E → #1D4DA2 (bird left→right, wordmark reversed); compact geometric sans (Gilroy-like), no tagline.',
        'favicon': '/gz-favicon.svg',
        'gradient': ['#01026E', '#1D4DA2'],
    },
    'layout': {
        'container_width': '1140px (Bootstrap custom; padding 14px)',
        'desktop_sections': [
            {'name': 'app-banner', 'top': 0, 'height': 0, 'note': 'hidden desktop'},
            {'name': 'home-banner (hero)', 'top': 0, 'height': 650},
            {'name': 'tutorials-container (how-to carousel)', 'top': 700, 'height': 133},
            {'name': 'hero-campaign-banner', 'top': 883, 'height': 171},
            {'name': 'Hot Deals (.promotion-wrapper #1)', 'top': 1104, 'height': 287},
            {'name': 'Special Offers (.promotion-wrapper #2)', 'top': 1441, 'height': 441},
            {'name': 'Featured ads strip (.promotion-wrapper #3)', 'top': 1932, 'height': 150},
            {'name': 'Footer #footer', 'top': 2188, 'height': 427},
        ],
        'hero_background': 'https://ik.imagekit.io/w13m3d3rhif/web/homepage/homepage-background.jpg?tr=f-auto,pr-true (full-bleed aerial tropical island/sea photo, no dark overlay)',
        'motifs': ['Floating white search card overlapping hero with raised tab strip', 'yellow + navy contrast', 'rounded soft cards on pale blue-gray canvas', 'carousel rows with circular white arrow buttons', 'dark navy footer with white text'],
        'recognizable_traits': ['#00026E + #FDCC02 palette', 'GoZayaan bird mark', 'warm-less tropical sea hero photo', 'Gilroy/Avenir Next pairing', 'Search bar with yellow full-width CTA sticking out bottom'],
    },
    'raw_computed': styles,
})

# ---------- 9. Misc data pack ----------
save('misc-observations.json', {
    'captured': '2026-12-29',
    'cookie_consent': 'Floating white bar bottom-center; "I Understand" yellow button; "details." links /terms; appears desktop + mobile.',
    'google_one_tap': 'Mobile anonymous visit showed Google sign-in bottom sheet (Bengali: "Google এর মাধ্যমে gozayaan.com এ প্রবেশ করুন" with blue "চালিয়ে যান" Continue) — third-party GIS prompt; not interacted with.',
    'support_button': 'Anonymous click on Support (headset) navigates to /account/signin — chat requires login.',
    'signin_page': auth.get('signin', {}) and {'url': auth['signin']['url'], 'inputs': auth['signin']['inputs'], 'buttons': auth['signin']['buttons'], 'snippet': auth['signin']['text'][:400]},
    'signup_page': authsub.get('signup', {}),
    'forgot_page': authsub.get('forgot', {}),
    'tutorial_modal': hdr_misc.get('tutorialModal'),
    'campaign_modal': sections.get('afterCampaignClick'),
    'app_banner': hdr_misc.get('appBanner'),
    'mobile_positions': mobile.get('positions'),
    'page_weights': {'desktop_doc_height_px': 2615, 'mobile_doc_height_px': mobile.get('initial', {}).get('scrollH')},
    'source_stack': 'Nuxt 2 SSR SPA (window.__NUXT__), Vue 2 + BootstrapVue modals (__BVID__ ids), scoped data-v-* CSS, jQuery loaded dynamically (config.jQueryScript 3.3.1), bKash checkout script in config; served behind Cloudflare + Kong.',
})

print('written:')
for f in sorted(os.listdir(D)):
    if f.endswith('.json'):
        print(' ', f, os.path.getsize(os.path.join(D, f)))
