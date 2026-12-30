"""Uddol-owned home and offer content.

All copy here is original Uddol sample content. ``sampleData: true`` marks every
record as illustrative: no promo code is redeemable, no price is bookable, and
licence numbers are intentionally left empty until the client supplies them.

The content is static at import time so responses are deterministic across
workers and safe to cache at the edge.
"""

from __future__ import annotations

from typing import Any

CONTENT_VERSION = "2026-12-30.1"
CONTENT_GENERATED_AT = "2026-12-30T00:00:00Z"
SAMPLE_DATA = True

_SAMPLE_TERMS = (
    "Sample offer for demonstration only. Not redeemable; the promo code cannot be "
    "used at checkout and no discount is applied."
)

# ---------------------------------------------------------------------------
# Offers (10): flight x4, hotel x2, tour x1, visa x1, bank x2
# ---------------------------------------------------------------------------

OFFERS: tuple[dict[str, Any], ...] = (
    {
        "id": "first-flight-credit",
        "slug": "first-flight-credit",
        "type": "flight",
        "title": "A softer landing on your first flight",
        "body": "A sample welcome credit for a first international booking, meant to take "
        "a little of the sting out of the first fare. The real launch offer is still being shaped.",
        "promoCode": "SAMPLE10",
        "validFrom": "2027-01-01",
        "validUntil": "2027-06-30",
        "cta": {
            "label": "Search international flights",
            "href": "/flights/search?from=DAC&to=DXB&tripType=round_trip&adults=1",
        },
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
    {
        "id": "coast-before-sunday",
        "slug": "coast-before-sunday",
        "type": "flight",
        "title": "Coast before Sunday",
        "body": "A sample weekend idea: Thursday-afternoon seats from Dhaka to Cox's Bazar, "
        "giving the sea one full day before the week starts again.",
        "promoCode": "COAST5",
        "validFrom": "2027-01-01",
        "validUntil": "2027-12-31",
        "cta": {
            "label": "Search Cox's Bazar fares",
            "href": "/flights/search?from=DAC&to=CXB&tripType=one_way&adults=1",
        },
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
    {
        "id": "student-fares",
        "slug": "student-fares",
        "type": "flight",
        "title": "Student fares, quietly cheaper",
        "body": "An outline of how a student fare could work: a lighter price, an extra "
        "checked bag and dates that follow the academic calendar.",
        "promoCode": "STUDENT7",
        "validFrom": "2027-01-01",
        "validUntil": "2027-09-30",
        "cta": {
            "label": "Search Kuala Lumpur fares",
            "href": "/flights/search?from=DAC&to=KUL&tripType=round_trip&adults=1",
        },
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
    {
        "id": "umrah-room-to-breathe",
        "slug": "umrah-room-to-breathe",
        "type": "flight",
        "title": "Umrah, with room to breathe",
        "body": "A sample Umrah-season idea: softer change rules on selected Jeddah and "
        "Medina itineraries so a plan can move without a penalty.",
        "promoCode": "UMRAH15",
        "validFrom": "2027-01-01",
        "validUntil": "2027-04-30",
        "cta": {
            "label": "Search Jeddah fares",
            "href": "/flights/search?from=DAC&to=JED&tripType=round_trip&adults=1",
        },
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
    {
        "id": "stay-a-night-longer",
        "slug": "stay-a-night-longer",
        "type": "hotel",
        "title": "Stay a night longer",
        "body": "A sample stays offer: pay for three nights and the fourth is on the house "
        "at selected coastal hotels. Breakfast is shown as included before you choose.",
        "promoCode": "STAY10",
        "validFrom": "2027-01-01",
        "validUntil": "2027-12-31",
        "cta": {"label": "Explore sample stays", "href": "/stays"},
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
    {
        "id": "tea-country-weekend",
        "slug": "tea-country-weekend",
        "type": "hotel",
        "title": "Tea-country weekends in Sylhet",
        "body": "A sample two-night steep in the tea hills: a garden-facing room, breakfast "
        "for two and a late checkout if the morning is slow.",
        "promoCode": "TEABREAK",
        "validFrom": "2027-01-01",
        "validUntil": "2027-10-31",
        "cta": {"label": "Explore sample stays", "href": "/stays"},
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
    {
        "id": "coxs-bazar-four-slow-days",
        "slug": "coxs-bazar-four-slow-days",
        "type": "tour",
        "title": "Cox's Bazar, four slow days",
        "body": "A sample holiday package: beach mornings, one island afternoon and enough "
        "unscheduled time to do nothing at all.",
        "promoCode": "TOUR12",
        "validFrom": "2027-01-01",
        "validUntil": "2027-12-31",
        "cta": {"label": "See sample holidays", "href": "/holidays"},
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
    {
        "id": "visa-paperwork-tidied",
        "slug": "visa-paperwork-tidied",
        "type": "visa",
        "title": "Visa paperwork, tidied",
        "body": "A sample visa-assist idea: a modest fee waiver on selected tourist visas "
        "when the flight is booked with Uddol. Real fees will always be shown first.",
        "promoCode": "VISA500",
        "validFrom": "2027-01-01",
        "validUntil": "2027-12-31",
        "cta": {"label": "Check sample visas", "href": "/visa"},
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
    {
        "id": "pay-from-your-bank",
        "slug": "pay-from-your-bank",
        "type": "bank",
        "title": "Pay from your bank, not your credit limit",
        "body": "A sample bank-transfer idea: a small discount when you settle a booking "
        "straight from your bank account instead of a card.",
        "promoCode": "BANK5",
        "validFrom": "2027-01-01",
        "validUntil": "2027-12-31",
        "cta": {"label": "Read payment FAQ", "href": "/faq"},
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
    {
        "id": "emi-upfront-numbers",
        "slug": "emi-upfront-numbers",
        "type": "bank",
        "title": "Instalments with the cost up front",
        "body": "A sample instalment-plan concept: every monthly amount and any bank charge "
        "is shown before you confirm, never as a footnote after payment.",
        "promoCode": "EMI0",
        "validFrom": "2027-01-01",
        "validUntil": "2027-12-31",
        "cta": {"label": "Read payment FAQ", "href": "/faq"},
        "terms": _SAMPLE_TERMS,
        "sampleData": True,
    },
)

_OFFER_TYPES = ("flight", "hotel", "tour", "visa", "bank")

# ---------------------------------------------------------------------------
# Home merchandising
# ---------------------------------------------------------------------------

DESTINATIONS: tuple[dict[str, Any], ...] = (
    {
        "code": "CXB",
        "city": "Cox's Bazar",
        "country": "Bangladesh",
        "line": "Sea air, 65 minutes away",
        "from": 4690,
        "fromPrice": 4690,
        "currency": "BDT",
        "tone": "sun",
        "href": "/flights/search?from=DAC&to=CXB&tripType=one_way&adults=1",
    },
    {
        "code": "ZYL",
        "city": "Sylhet",
        "country": "Bangladesh",
        "line": "Tea hills and monsoon rain",
        "from": 4480,
        "fromPrice": 4480,
        "currency": "BDT",
        "tone": "moss",
        "href": "/flights/search?from=DAC&to=ZYL&tripType=one_way&adults=1",
    },
    {
        "code": "BKK",
        "city": "Bangkok",
        "country": "Thailand",
        "line": "Street food, late nights",
        "from": 34350,
        "fromPrice": 34350,
        "currency": "BDT",
        "tone": "clay",
        "href": "/flights/search?from=DAC&to=BKK&tripType=round_trip&adults=1",
    },
    {
        "code": "DXB",
        "city": "Dubai",
        "country": "United Arab Emirates",
        "line": "Desert skies, four hours",
        "from": 53050,
        "fromPrice": 53050,
        "currency": "BDT",
        "tone": "ink",
        "href": "/flights/search?from=DAC&to=DXB&tripType=round_trip&adults=1",
    },
)

BANNERS: tuple[dict[str, str], ...] = (
    {
        "id": "coast-run",
        "imageUrl": "/og/uddol-og.png",
        "targetUrl": "/flights/search?from=DAC&to=CXB&tripType=one_way&adults=1",
        "alt": "Sample fares from Dhaka to Cox's Bazar",
        "placement": "home-hero",
    },
    {
        "id": "agency-signup",
        "imageUrl": "/og/uddol-og.png",
        "targetUrl": "/auth/signup",
        "alt": "Register your travel agency with Uddol",
        "placement": "home-mid",
    },
    {
        "id": "launch-offers",
        "imageUrl": "/og/uddol-og.png",
        "targetUrl": "/offers",
        "alt": "Sample launch offers from Uddol",
        "placement": "home-lower",
    },
)

TOP_AIRLINES: tuple[dict[str, str], ...] = (
    {"code": "BG", "name": "Biman Bangladesh Airlines", "color": "#1F6F4A"},
    {"code": "BS", "name": "US-Bangla Airlines", "color": "#C8102E"},
    {"code": "2A", "name": "Air Astra", "color": "#0B7FAB"},
    {"code": "VQ", "name": "Novoair", "color": "#C98A00"},
    {"code": "EK", "name": "Emirates", "color": "#C8102E"},
    {"code": "QR", "name": "Qatar Airways", "color": "#5C0632"},
    {"code": "SQ", "name": "Singapore Airlines", "color": "#B8860B"},
    {"code": "TK", "name": "Turkish Airlines", "color": "#B01E28"},
    {"code": "MH", "name": "Malaysia Airlines", "color": "#0B4F8A"},
    {"code": "TG", "name": "Thai Airways", "color": "#4B2A7B"},
    {"code": "CX", "name": "Cathay Pacific", "color": "#00693E"},
    {"code": "AI", "name": "Air India", "color": "#C2571A"},
)

HOT_DEALS: tuple[dict[str, Any], ...] = (
    {
        "id": "dhaka-coxs-bazar",
        "title": "Dhaka → Cox's Bazar from ৳4,690",
        "body": "Sample one-way economy fare for a Thursday afternoon departure.",
        "cta": {
            "label": "See sample fares",
            "href": "/flights/search?from=DAC&to=CXB&tripType=one_way&adults=1",
        },
        "sampleData": True,
    },
    {
        "id": "dhaka-sylhet",
        "title": "Dhaka → Sylhet from ৳4,480",
        "body": "Sample one-way economy fare into the tea hills.",
        "cta": {
            "label": "See sample fares",
            "href": "/flights/search?from=DAC&to=ZYL&tripType=one_way&adults=1",
        },
        "sampleData": True,
    },
    {
        "id": "dhaka-bangkok",
        "title": "Dhaka → Bangkok from ৳34,350",
        "body": "Sample round-trip economy fare, taxes included in the estimate.",
        "cta": {
            "label": "See sample fares",
            "href": "/flights/search?from=DAC&to=BKK&tripType=round_trip&adults=1",
        },
        "sampleData": True,
    },
    {
        "id": "dhaka-dubai",
        "title": "Dhaka → Dubai from ৳53,050",
        "body": "Sample round-trip economy fare for a short Gulf break.",
        "cta": {
            "label": "See sample fares",
            "href": "/flights/search?from=DAC&to=DXB&tripType=round_trip&adults=1",
        },
        "sampleData": True,
    },
)

TRUST: dict[str, Any] = {
    # Licence details are supplied by the client before launch; no numbers are invented.
    "licences": [],
    "paymentMethods": [
        "Visa",
        "Mastercard",
        "bKash",
        "Nagad",
        "Rocket",
        "Bank transfer",
        "EMI",
    ],
}

HOME_CONTENT: dict[str, Any] = {
    "version": CONTENT_VERSION,
    "generatedAt": CONTENT_GENERATED_AT,
    "banners": [dict(banner) for banner in BANNERS],
    "offers": [dict(offer) for offer in OFFERS],
    "destinations": [dict(place) for place in DESTINATIONS],
    "topAirlines": [dict(airline) for airline in TOP_AIRLINES],
    "hotDeals": [dict(deal) for deal in HOT_DEALS],
    "trust": {"licences": [], "paymentMethods": list(TRUST["paymentMethods"])},
    "sampleData": SAMPLE_DATA,
}


def content_home() -> dict[str, Any]:
    """Return the home merchandising payload (module-level, read-only by convention)."""
    return HOME_CONTENT


def list_offers(
    offer_type: str | None = None,
    page: int = 1,
    limit: int = 20,
) -> tuple[list[dict[str, Any]], int]:
    """Filter and paginate offers. ``total`` is the filtered count."""
    wanted = (offer_type or "").strip().lower()
    filtered = [offer for offer in OFFERS if offer["type"] == wanted] if wanted else list(OFFERS)
    total = len(filtered)
    safe_page = max(1, page)
    safe_limit = max(1, min(100, limit))
    start = (safe_page - 1) * safe_limit
    return [dict(offer) for offer in filtered[start : start + safe_limit]], total


def offer_types() -> tuple[str, ...]:
    return _OFFER_TYPES


__all__ = [
    "BANNERS",
    "CONTENT_GENERATED_AT",
    "CONTENT_VERSION",
    "DESTINATIONS",
    "HOME_CONTENT",
    "HOT_DEALS",
    "OFFERS",
    "SAMPLE_DATA",
    "TOP_AIRLINES",
    "TRUST",
    "content_home",
    "list_offers",
    "offer_types",
]
