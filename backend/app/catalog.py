from __future__ import annotations

import hashlib
import random
from datetime import date, datetime, timedelta
from typing import Any

AIRPORTS: list[dict[str, Any]] = [
    {"code": "DAC", "city": "Dhaka", "name": "Hazrat Shahjalal International Airport", "country": "Bangladesh", "domestic": True, "utcOffsetMinutes": 360},
    {"code": "CXB", "city": "Cox's Bazar", "name": "Cox's Bazar Airport", "country": "Bangladesh", "domestic": True, "utcOffsetMinutes": 360},
    {"code": "CGP", "city": "Chattogram", "name": "Shah Amanat International Airport", "country": "Bangladesh", "domestic": True, "utcOffsetMinutes": 360},
    {"code": "ZYL", "city": "Sylhet", "name": "Osmani International Airport", "country": "Bangladesh", "domestic": True, "utcOffsetMinutes": 360},
    {"code": "JSR", "city": "Jashore", "name": "Jashore Airport", "country": "Bangladesh", "domestic": True, "utcOffsetMinutes": 360},
    {"code": "BZL", "city": "Barishal", "name": "Barishal Airport", "country": "Bangladesh", "domestic": True, "utcOffsetMinutes": 360},
    {"code": "SPD", "city": "Saidpur", "name": "Saidpur Airport", "country": "Bangladesh", "domestic": True, "utcOffsetMinutes": 360},
    {"code": "RJH", "city": "Rajshahi", "name": "Shah Makhdum Airport", "country": "Bangladesh", "domestic": True, "utcOffsetMinutes": 360},
    {"code": "DXB", "city": "Dubai", "name": "Dubai International Airport", "country": "United Arab Emirates", "domestic": False, "utcOffsetMinutes": 240},
    {"code": "AUH", "city": "Abu Dhabi", "name": "Zayed International Airport", "country": "United Arab Emirates", "domestic": False, "utcOffsetMinutes": 240},
    {"code": "SHJ", "city": "Sharjah", "name": "Sharjah International Airport", "country": "United Arab Emirates", "domestic": False, "utcOffsetMinutes": 240},
    {"code": "BKK", "city": "Bangkok", "name": "Suvarnabhumi Airport", "country": "Thailand", "domestic": False, "utcOffsetMinutes": 420},
    {"code": "KUL", "city": "Kuala Lumpur", "name": "Kuala Lumpur International Airport", "country": "Malaysia", "domestic": False, "utcOffsetMinutes": 480},
    {"code": "SIN", "city": "Singapore", "name": "Changi Airport", "country": "Singapore", "domestic": False, "utcOffsetMinutes": 480},
    {"code": "DEL", "city": "Delhi", "name": "Indira Gandhi International Airport", "country": "India", "domestic": False, "utcOffsetMinutes": 330},
    {"code": "CCU", "city": "Kolkata", "name": "Netaji Subhas Chandra Bose International Airport", "country": "India", "domestic": False, "utcOffsetMinutes": 330},
    {"code": "DOH", "city": "Doha", "name": "Hamad International Airport", "country": "Qatar", "domestic": False, "utcOffsetMinutes": 180},
    {"code": "JED", "city": "Jeddah", "name": "King Abdulaziz International Airport", "country": "Saudi Arabia", "domestic": False, "utcOffsetMinutes": 180},
    {"code": "RUH", "city": "Riyadh", "name": "King Khalid International Airport", "country": "Saudi Arabia", "domestic": False, "utcOffsetMinutes": 180},
    {"code": "MCT", "city": "Muscat", "name": "Muscat International Airport", "country": "Oman", "domestic": False, "utcOffsetMinutes": 240},
    {"code": "IST", "city": "Istanbul", "name": "Istanbul Airport", "country": "Türkiye", "domestic": False, "utcOffsetMinutes": 180},
    {"code": "LHR", "city": "London", "name": "Heathrow Airport", "country": "United Kingdom", "domestic": False, "utcOffsetMinutes": 0},
    {"code": "CMB", "city": "Colombo", "name": "Bandaranaike International Airport", "country": "Sri Lanka", "domestic": False, "utcOffsetMinutes": 330},
    {"code": "KTM", "city": "Kathmandu", "name": "Tribhuvan International Airport", "country": "Nepal", "domestic": False, "utcOffsetMinutes": 345},
    {"code": "HKG", "city": "Hong Kong", "name": "Hong Kong International Airport", "country": "Hong Kong", "domestic": False, "utcOffsetMinutes": 480},
    {"code": "CAN", "city": "Guangzhou", "name": "Baiyun International Airport", "country": "China", "domestic": False, "utcOffsetMinutes": 480},
]

AIRLINES: list[dict[str, str]] = [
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
    {"code": "SV", "name": "Saudia", "color": "#16704A"},
    {"code": "UL", "name": "SriLankan Airlines", "color": "#123C7A"},
    {"code": "CZ", "name": "China Southern Airlines", "color": "#1B5FAA"},
    {"code": "EY", "name": "Etihad Airways", "color": "#8A6A3B"},
    {"code": "6E", "name": "IndiGo", "color": "#1C3F94"},
    {"code": "G9", "name": "Air Arabia", "color": "#C62B34"},
    {"code": "GF", "name": "Gulf Air", "color": "#B08D2E"},
    {"code": "WY", "name": "Oman Air", "color": "#8C1D24"},
]

_AIRPORT_BY_CODE = {a["code"]: a for a in AIRPORTS}
_AIRLINE_BY_CODE = {a["code"]: a for a in AIRLINES}

_DOMESTIC_ROUTES: dict[tuple[str, str], tuple[int, int]] = {
    ("CXB", "DAC"): (65, 5600),
    ("CGP", "DAC"): (55, 4900),
    ("DAC", "ZYL"): (55, 5100),
    ("DAC", "JSR"): (45, 3900),
    ("BZL", "DAC"): (50, 4300),
    ("DAC", "SPD"): (55, 3700),
    ("DAC", "RJH"): (55, 4400),
    ("CGP", "CXB"): (45, 4200),
    ("CXB", "ZYL"): (65, 5300),
    ("CGP", "ZYL"): (55, 4800),
}

_INTL_ROUTES: dict[tuple[str, str], tuple[int, int]] = {
    ("DAC", "DXB"): (250, 62000),
    ("AUH", "DAC"): (270, 60000),
    ("DAC", "SHJ"): (255, 58000),
    ("BKK", "DAC"): (150, 39000),
    ("DAC", "KUL"): (230, 45000),
    ("DAC", "SIN"): (245, 58000),
    ("DAC", "DEL"): (150, 33000),
    ("CCU", "DAC"): (60, 22000),
    ("DAC", "DOH"): (300, 56000),
    ("DAC", "JED"): (360, 74000),
    ("DAC", "RUH"): (330, 70000),
    ("DAC", "MCT"): (270, 60000),
    ("DAC", "IST"): (480, 84000),
    ("DAC", "LHR"): (600, 118000),
    ("CMB", "DAC"): (200, 48000),
    ("DAC", "KTM"): (90, 34000),
    ("DAC", "HKG"): (240, 68000),
    ("CAN", "DAC"): (240, 64000),
}

_CABIN_MULTIPLIER = {"economy": 1.0, "premium_economy": 1.55, "business": 2.9, "first": 4.2}
_DOMESTIC_CARRIERS = ["BG", "BS", "2A", "VQ"]
_INTL_CARRIERS = ["BG", "BS", "EK", "QR", "SQ", "TK", "MH", "TG", "CX", "AI", "SV", "UL", "CZ", "EY", "6E", "G9", "GF", "WY"]
_HUBS = ["DXB", "DOH", "BKK", "KUL", "SIN", "IST", "CCU", "DEL", "MCT", "CMB"]
_FARE_NAMES = ["Saver", "Smart", "Flex", "Premium Flex"]


class SearchError(ValueError):
    pass


def _seed(*parts: str) -> int:
    return int(hashlib.sha256("|".join(parts).encode()).hexdigest()[:16], 16)


def _route_meta(origin: str, destination: str) -> tuple[int, int, bool]:
    key = tuple(sorted((origin, destination)))
    if key in _DOMESTIC_ROUTES:
        minutes, price = _DOMESTIC_ROUTES[key]
        return minutes, price, False
    if key in _INTL_ROUTES:
        minutes, price = _INTL_ROUTES[key]
        return minutes, price, True
    a, b = _AIRPORT_BY_CODE[origin], _AIRPORT_BY_CODE[destination]
    if a["domestic"] and b["domestic"]:
        minutes = 50 + _seed(origin, destination, "min") % 25
        price = 4000 + _seed(origin, destination, "price") % 1600
        return minutes, price, False
    minutes = 220 + _seed(origin, destination, "min") % 260
    price = 48000 + _seed(origin, destination, "price") % 22000
    return minutes, price, True


def _fmt_local(day: date, minutes_from_midnight: int) -> str:
    dt = datetime.combine(day, datetime.min.time()) + timedelta(minutes=minutes_from_midnight)
    return dt.strftime("%Y-%m-%dT%H:%M:%S")


def _build_itineraries(
    origin: str,
    destination: str,
    depart: date,
    cabin: str,
    adults: int,
    children: int,
    infants: int,
    *,
    count: int,
    salt: str,
) -> list[dict[str, Any]]:
    rng = random.Random(_seed(origin, destination, depart.isoformat(), cabin, salt))
    base_minutes, base_price, is_intl = _route_meta(origin, destination)
    carriers = _INTL_CARRIERS if is_intl else _DOMESTIC_CARRIERS
    picked = rng.sample(carriers, k=min(len(carriers), 6 if is_intl else 4))
    slots = [380, 520, 640, 790, 920, 1080, 1210, 1350, 1450]
    origin_offset = _AIRPORT_BY_CODE[origin]["utcOffsetMinutes"]
    dest_offset = _AIRPORT_BY_CODE[destination]["utcOffsetMinutes"]
    pax_factor = adults + 0.75 * children + 0.1 * infants
    cabin_mult = _CABIN_MULTIPLIER.get(cabin, 1.0)

    def make(index: int, carrier_code: str) -> dict[str, Any]:
        carrier = _AIRLINE_BY_CODE[carrier_code]
        stops = 0
        if is_intl:
            stops = 0 if rng.random() < 0.5 else 1
        elif rng.random() < 0.18:
            stops = 1
        stop_airports: list[str] = []
        duration = base_minutes + rng.randint(-5, 8)
        if stops:
            if is_intl:
                options = [h for h in _HUBS if h not in {origin, destination}] or ["DXB"]
                stop_airports = [rng.choice(options)]
                duration += 110 + rng.randint(0, 150)
            else:
                stop_airports = ["DAC"] if "DAC" not in {origin, destination} else ["CGP"]
                duration += 75 + rng.randint(0, 60)
        depart_minute = slots[(index * 2 + rng.randint(0, 1)) % len(slots)] + rng.randint(-20, 20)
        depart_minute = max(300, min(depart_minute, 1380))
        arrival_utc_minute = depart_minute - origin_offset + duration
        arrival_local_minute = arrival_utc_minute + dest_offset
        factor = 0.84 + rng.random() * 0.46
        if stops:
            factor *= 0.9
        if depart_minute < 420 or depart_minute > 1290:
            factor *= 0.95
        price = int(round(base_price * factor * cabin_mult / 10.0) * 10)
        fare_name = _FARE_NAMES[min(3, int((factor - 0.8) * 4))]
        return {
            "id": f"{carrier_code.lower()}{rng.randint(100, 999)}-{origin}{destination}{index}",
            "airline": {"code": carrier["code"], "name": carrier["name"], "color": carrier["color"]},
            "flightNumber": f"{carrier['code']} {rng.randint(100, 899)}",
            "departure": {
                "airport": origin,
                "city": _AIRPORT_BY_CODE[origin]["city"],
                "at": _fmt_local(depart, depart_minute),
            },
            "arrival": {
                "airport": destination,
                "city": _AIRPORT_BY_CODE[destination]["city"],
                "at": _fmt_local(depart + timedelta(days=arrival_local_minute // 1440), arrival_local_minute % 1440),
            },
            "durationMinutes": duration,
            "stops": len(stop_airports),
            "stopAirports": stop_airports,
            "cabin": cabin,
            "fareName": fare_name,
            "refundable": fare_name in {"Flex", "Premium Flex"},
            "baggageKg": (20 if fare_name == "Saver" else 25) if not is_intl else (30 if fare_name == "Saver" else 35),
            "seatsLeft": rng.randint(2, 9),
            "price": {"amount": price, "currency": "BDT"},
            "totalPrice": {"amount": int(round(price * pax_factor / 10.0) * 10), "currency": "BDT"},
        }

    items = [make(i, picked[i % len(picked)]) for i in range(count)]
    items.sort(key=lambda x: (x["price"]["amount"], x["departure"]["at"]))
    return items


def search_flights(
    origin: str,
    destination: str,
    depart: date,
    return_date: date | None,
    trip_type: str,
    adults: int,
    children: int,
    infants: int,
    cabin: str,
) -> dict[str, Any]:
    origin, destination = origin.upper(), destination.upper()
    if origin not in _AIRPORT_BY_CODE or destination not in _AIRPORT_BY_CODE:
        raise SearchError("Unknown airport code. Pick an origin and destination from the list.")
    if origin == destination:
        raise SearchError("Origin and destination must be different airports.")
    if adults + children + infants < 1:
        raise SearchError("At least one traveller is required.")
    if trip_type == "multi_city":
        raise SearchError("Multi-city search is not connected yet.")
    if trip_type not in {"one_way", "round_trip"}:
        raise SearchError("Unsupported trip type.")
    if cabin not in _CABIN_MULTIPLIER:
        raise SearchError("Unsupported cabin class.")
    if return_date is not None and trip_type == "round_trip" and return_date < depart:
        raise SearchError("The return date cannot be before the departure date.")

    _, _, is_intl = _route_meta(origin, destination)
    itineraries = _build_itineraries(
        origin, destination, depart, cabin, adults, children, infants,
        count=12 if is_intl else 10, salt="outbound",
    )
    payload: dict[str, Any] = {
        "status": True,
        "status_code": 200,
        "message": "OK",
        "data": {
            "query": {
                "from": origin,
                "to": destination,
                "depart": depart.isoformat(),
                "return": return_date.isoformat() if return_date and trip_type == "round_trip" else None,
                "tripType": trip_type,
                "adults": adults,
                "children": children,
                "infants": infants,
                "cabin": cabin,
            },
            "currency": "BDT",
            "itineraries": itineraries,
            "return_itineraries": [],
            "sampleData": True,
        },
    }
    if trip_type == "round_trip" and return_date is not None:
        payload["data"]["return_itineraries"] = _build_itineraries(
            destination, origin, return_date, cabin, adults, children, infants,
            count=8 if is_intl else 6, salt="return",
        )
    return payload


def list_airports(query: str = "") -> list[dict[str, Any]]:
    q = query.strip().lower()
    if not q:
        return AIRPORTS
    return [
        a for a in AIRPORTS
        if q in a["code"].lower() or q in a["city"].lower() or q in a["name"].lower() or q in a["country"].lower()
    ]


def list_airlines() -> list[dict[str, str]]:
    return AIRLINES
