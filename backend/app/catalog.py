from __future__ import annotations

import hashlib
import math
import random
from datetime import UTC, date, datetime, timedelta
from datetime import time as dt_time
from typing import Any
from zoneinfo import ZoneInfo

AIRPORTS: list[dict[str, Any]] = [
    {
        "code": "DAC",
        "city": "Dhaka",
        "name": "Hazrat Shahjalal International Airport",
        "country": "Bangladesh",
        "domestic": True,
        "utcOffsetMinutes": 360,
        "lat": 23.8433,
        "lon": 90.3978,
        "timezone": "Asia/Dhaka",
    },
    {
        "code": "CXB",
        "city": "Cox's Bazar",
        "name": "Cox's Bazar Airport",
        "country": "Bangladesh",
        "domestic": True,
        "utcOffsetMinutes": 360,
        "lat": 21.4522,
        "lon": 91.9639,
        "timezone": "Asia/Dhaka",
    },
    {
        "code": "CGP",
        "city": "Chattogram",
        "name": "Shah Amanat International Airport",
        "country": "Bangladesh",
        "domestic": True,
        "utcOffsetMinutes": 360,
        "lat": 22.2496,
        "lon": 91.8133,
        "timezone": "Asia/Dhaka",
    },
    {
        "code": "ZYL",
        "city": "Sylhet",
        "name": "Osmani International Airport",
        "country": "Bangladesh",
        "domestic": True,
        "utcOffsetMinutes": 360,
        "lat": 24.9632,
        "lon": 91.8668,
        "timezone": "Asia/Dhaka",
    },
    {
        "code": "JSR",
        "city": "Jashore",
        "name": "Jashore Airport",
        "country": "Bangladesh",
        "domestic": True,
        "utcOffsetMinutes": 360,
        "lat": 23.1838,
        "lon": 89.1608,
        "timezone": "Asia/Dhaka",
    },
    {
        "code": "BZL",
        "city": "Barishal",
        "name": "Barishal Airport",
        "country": "Bangladesh",
        "domestic": True,
        "utcOffsetMinutes": 360,
        "lat": 22.801,
        "lon": 90.3011,
        "timezone": "Asia/Dhaka",
    },
    {
        "code": "SPD",
        "city": "Saidpur",
        "name": "Saidpur Airport",
        "country": "Bangladesh",
        "domestic": True,
        "utcOffsetMinutes": 360,
        "lat": 25.7592,
        "lon": 88.9089,
        "timezone": "Asia/Dhaka",
    },
    {
        "code": "RJH",
        "city": "Rajshahi",
        "name": "Shah Makhdum Airport",
        "country": "Bangladesh",
        "domestic": True,
        "utcOffsetMinutes": 360,
        "lat": 24.4372,
        "lon": 88.6165,
        "timezone": "Asia/Dhaka",
    },
    {
        "code": "DXB",
        "city": "Dubai",
        "name": "Dubai International Airport",
        "country": "United Arab Emirates",
        "domestic": False,
        "utcOffsetMinutes": 240,
        "lat": 25.2532,
        "lon": 55.3657,
        "timezone": "Asia/Dubai",
    },
    {
        "code": "AUH",
        "city": "Abu Dhabi",
        "name": "Zayed International Airport",
        "country": "United Arab Emirates",
        "domestic": False,
        "utcOffsetMinutes": 240,
        "lat": 24.433,
        "lon": 54.6511,
        "timezone": "Asia/Dubai",
    },
    {
        "code": "SHJ",
        "city": "Sharjah",
        "name": "Sharjah International Airport",
        "country": "United Arab Emirates",
        "domestic": False,
        "utcOffsetMinutes": 240,
        "lat": 25.3286,
        "lon": 55.5172,
        "timezone": "Asia/Dubai",
    },
    {
        "code": "BKK",
        "city": "Bangkok",
        "name": "Suvarnabhumi Airport",
        "country": "Thailand",
        "domestic": False,
        "utcOffsetMinutes": 420,
        "lat": 13.69,
        "lon": 100.7501,
        "timezone": "Asia/Bangkok",
    },
    {
        "code": "KUL",
        "city": "Kuala Lumpur",
        "name": "Kuala Lumpur International Airport",
        "country": "Malaysia",
        "domestic": False,
        "utcOffsetMinutes": 480,
        "lat": 2.7456,
        "lon": 101.7072,
        "timezone": "Asia/Kuala_Lumpur",
    },
    {
        "code": "SIN",
        "city": "Singapore",
        "name": "Changi Airport",
        "country": "Singapore",
        "domestic": False,
        "utcOffsetMinutes": 480,
        "lat": 1.3644,
        "lon": 103.9915,
        "timezone": "Asia/Singapore",
    },
    {
        "code": "DEL",
        "city": "Delhi",
        "name": "Indira Gandhi International Airport",
        "country": "India",
        "domestic": False,
        "utcOffsetMinutes": 330,
        "lat": 28.5562,
        "lon": 77.1,
        "timezone": "Asia/Kolkata",
    },
    {
        "code": "CCU",
        "city": "Kolkata",
        "name": "Netaji Subhas Chandra Bose International Airport",
        "country": "India",
        "domestic": False,
        "utcOffsetMinutes": 330,
        "lat": 22.6547,
        "lon": 88.4467,
        "timezone": "Asia/Kolkata",
    },
    {
        "code": "DOH",
        "city": "Doha",
        "name": "Hamad International Airport",
        "country": "Qatar",
        "domestic": False,
        "utcOffsetMinutes": 180,
        "lat": 25.2731,
        "lon": 51.6081,
        "timezone": "Asia/Qatar",
    },
    {
        "code": "JED",
        "city": "Jeddah",
        "name": "King Abdulaziz International Airport",
        "country": "Saudi Arabia",
        "domestic": False,
        "utcOffsetMinutes": 180,
        "lat": 21.6796,
        "lon": 39.1565,
        "timezone": "Asia/Riyadh",
    },
    {
        "code": "RUH",
        "city": "Riyadh",
        "name": "King Khalid International Airport",
        "country": "Saudi Arabia",
        "domestic": False,
        "utcOffsetMinutes": 180,
        "lat": 24.9576,
        "lon": 46.6988,
        "timezone": "Asia/Riyadh",
    },
    {
        "code": "MCT",
        "city": "Muscat",
        "name": "Muscat International Airport",
        "country": "Oman",
        "domestic": False,
        "utcOffsetMinutes": 240,
        "lat": 23.5933,
        "lon": 58.2844,
        "timezone": "Asia/Muscat",
    },
    {
        "code": "IST",
        "city": "Istanbul",
        "name": "Istanbul Airport",
        "country": "Türkiye",
        "domestic": False,
        "utcOffsetMinutes": 180,
        "lat": 41.2753,
        "lon": 28.7519,
        "timezone": "Europe/Istanbul",
    },
    {
        "code": "LHR",
        "city": "London",
        "name": "Heathrow Airport",
        "country": "United Kingdom",
        "domestic": False,
        "utcOffsetMinutes": 0,
        "lat": 51.47,
        "lon": -0.4543,
        "timezone": "Europe/London",
    },
    {
        "code": "CMB",
        "city": "Colombo",
        "name": "Bandaranaike International Airport",
        "country": "Sri Lanka",
        "domestic": False,
        "utcOffsetMinutes": 330,
        "lat": 7.1808,
        "lon": 79.8841,
        "timezone": "Asia/Colombo",
    },
    {
        "code": "KTM",
        "city": "Kathmandu",
        "name": "Tribhuvan International Airport",
        "country": "Nepal",
        "domestic": False,
        "utcOffsetMinutes": 345,
        "lat": 27.6966,
        "lon": 85.3591,
        "timezone": "Asia/Kathmandu",
    },
    {
        "code": "HKG",
        "city": "Hong Kong",
        "name": "Hong Kong International Airport",
        "country": "Hong Kong",
        "domestic": False,
        "utcOffsetMinutes": 480,
        "lat": 22.308,
        "lon": 113.9185,
        "timezone": "Asia/Hong_Kong",
    },
    {
        "code": "CAN",
        "city": "Guangzhou",
        "name": "Baiyun International Airport",
        "country": "China",
        "domestic": False,
        "utcOffsetMinutes": 480,
        "lat": 23.3924,
        "lon": 113.2988,
        "timezone": "Asia/Shanghai",
    },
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

_AIRPORT_BY_CODE = {airport["code"]: airport for airport in AIRPORTS}
_AIRLINE_BY_CODE = {airline["code"]: airline for airline in AIRLINES}

_DOMESTIC_ROUTES: dict[tuple[str, str], int] = {
    ("CXB", "DAC"): 5600,
    ("CGP", "DAC"): 4900,
    ("DAC", "ZYL"): 5100,
    ("DAC", "JSR"): 3900,
    ("BZL", "DAC"): 4300,
    ("DAC", "SPD"): 3700,
    ("DAC", "RJH"): 4400,
    ("CGP", "CXB"): 4200,
    ("CXB", "ZYL"): 5300,
    ("CGP", "ZYL"): 4800,
}

_INTL_ROUTES: dict[tuple[str, str], int] = {
    ("DAC", "DXB"): 62000,
    ("AUH", "DAC"): 60000,
    ("DAC", "SHJ"): 58000,
    ("BKK", "DAC"): 39000,
    ("DAC", "KUL"): 45000,
    ("DAC", "SIN"): 58000,
    ("DAC", "DEL"): 33000,
    ("CCU", "DAC"): 22000,
    ("DAC", "DOH"): 56000,
    ("DAC", "JED"): 74000,
    ("DAC", "RUH"): 70000,
    ("DAC", "MCT"): 60000,
    ("DAC", "IST"): 84000,
    ("DAC", "LHR"): 118000,
    ("CMB", "DAC"): 48000,
    ("DAC", "KTM"): 34000,
    ("DAC", "HKG"): 68000,
    ("CAN", "DAC"): 64000,
}

_CABIN_MULTIPLIER = {"economy": 1.0, "premium_economy": 1.55, "business": 2.9, "first": 4.2}
_DOMESTIC_CARRIERS = ["BG", "BS", "2A", "VQ"]
_DOMESTIC_ONLY = {"2A", "VQ"}
_HUBS = ["DXB", "DOH", "BKK", "KUL", "SIN", "IST", "CCU", "DEL", "MCT", "CMB"]
_FARE_NAMES = ["Saver", "Smart", "Flex", "Premium Flex"]
_FARE_BANDS = [(0.86, 1.00), (1.02, 1.14), (1.18, 1.32), (1.38, 1.58)]
_FARE_WEIGHTS = [50, 27, 16, 7]
_REFUNDABLE_FARES = {"Flex", "Premium Flex"}
_BAGGAGE_KG = {
    "Saver": (20, 30),
    "Smart": (25, 35),
    "Flex": (25, 35),
    "Premium Flex": (30, 40),
}
_TIMEZONES = {airport["code"]: ZoneInfo(airport["timezone"]) for airport in AIRPORTS}
_AIRLINE_HOME = {
    "BG": "Bangladesh",
    "BS": "Bangladesh",
    "2A": "Bangladesh",
    "VQ": "Bangladesh",
    "EK": "United Arab Emirates",
    "QR": "Qatar",
    "SQ": "Singapore",
    "TK": "Türkiye",
    "MH": "Malaysia",
    "TG": "Thailand",
    "CX": "Hong Kong",
    "AI": "India",
    "SV": "Saudi Arabia",
    "UL": "Sri Lanka",
    "CZ": "China",
    "EY": "United Arab Emirates",
    "6E": "India",
    "G9": "United Arab Emirates",
    "GF": "Bahrain",
    "WY": "Oman",
}
_REGION_BY_COUNTRY = {
    "Bangladesh": "South Asia",
    "India": "South Asia",
    "Sri Lanka": "South Asia",
    "Nepal": "South Asia",
    "United Arab Emirates": "Gulf",
    "Qatar": "Gulf",
    "Saudi Arabia": "Gulf",
    "Oman": "Gulf",
    "Bahrain": "Gulf",
    "Thailand": "Southeast Asia",
    "Malaysia": "Southeast Asia",
    "Singapore": "Southeast Asia",
    "China": "East Asia",
    "Hong Kong": "East Asia",
    "Türkiye": "Europe",
    "United Kingdom": "Europe",
}
_EARTH_RADIUS_NM = 3440.065
_DHAKA_TZ = ZoneInfo("Asia/Dhaka")


class SearchError(ValueError):
    pass


def dhaka_today() -> date:
    return datetime.now(_DHAKA_TZ).date()


def _seed(*parts: str) -> int:
    return int(hashlib.sha256("|".join(parts).encode()).hexdigest()[:16], 16)


def distance_nm(origin: str, destination: str) -> float:
    a = _AIRPORT_BY_CODE[origin]
    b = _AIRPORT_BY_CODE[destination]
    lat1, lon1 = math.radians(a["lat"]), math.radians(a["lon"])
    lat2, lon2 = math.radians(b["lat"]), math.radians(b["lon"])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * _EARTH_RADIUS_NM * math.asin(math.sqrt(h))


def distance_minutes(origin: str, destination: str) -> int:
    return max(45, round(distance_nm(origin, destination) / 450 * 60 + 35))


def _route_meta(origin: str, destination: str) -> tuple[int, int, bool]:
    key = tuple(sorted((origin, destination)))
    origin_airport = _AIRPORT_BY_CODE[origin]
    dest_airport = _AIRPORT_BY_CODE[destination]
    is_intl = not (origin_airport["domestic"] and dest_airport["domestic"])
    minutes = distance_minutes(origin, destination)
    if key in _DOMESTIC_ROUTES:
        price = _DOMESTIC_ROUTES[key]
    elif key in _INTL_ROUTES:
        price = _INTL_ROUTES[key]
    elif not is_intl:
        price = int(round((3500 + distance_nm(origin, destination) * 12) / 100.0) * 100)
    else:
        price = int(round((20000 + distance_nm(origin, destination) * 22) / 100.0) * 100)
    return minutes, price, is_intl


def _detour_ok(origin: str, destination: str, hub: str) -> bool:
    direct = distance_nm(origin, destination)
    if direct <= 0:
        return False
    detour = distance_nm(origin, hub) + distance_nm(hub, destination)
    return detour <= 1.35 * direct


def _hub_candidates(origin: str, destination: str, *, is_intl: bool) -> list[str]:
    endpoints = {origin, destination}
    if is_intl:
        pool = [
            hub for hub in _HUBS if hub not in endpoints and _detour_ok(origin, destination, hub)
        ]
    else:
        pool = [
            airport["code"]
            for airport in AIRPORTS
            if airport["domestic"]
            and airport["code"] not in endpoints
            and _detour_ok(origin, destination, airport["code"])
        ]
    return sorted(pool)


def _eligible_carriers(
    origin: str,
    destination: str,
    stop_airports: list[str],
    *,
    is_intl: bool,
) -> list[str]:
    if not is_intl:
        return list(_DOMESTIC_CARRIERS)
    countries = {
        _AIRPORT_BY_CODE[origin]["country"],
        _AIRPORT_BY_CODE[destination]["country"],
        *(_AIRPORT_BY_CODE[stop]["country"] for stop in stop_airports),
    }
    regions = {_REGION_BY_COUNTRY.get(country) for country in countries}
    eligible = [
        airline["code"]
        for airline in AIRLINES
        if airline["code"] not in _DOMESTIC_ONLY and _AIRLINE_HOME.get(airline["code"]) in countries
    ]
    if eligible:
        return eligible
    eligible = [
        airline["code"]
        for airline in AIRLINES
        if airline["code"] not in _DOMESTIC_ONLY
        and _REGION_BY_COUNTRY.get(_AIRLINE_HOME.get(airline["code"], "")) in regions
    ]
    if eligible:
        return eligible
    return [airline["code"] for airline in AIRLINES if airline["code"] not in _DOMESTIC_ONLY]


def _unique_flight_number(carrier_code: str, rng: random.Random, used: set[str]) -> str:
    for _ in range(1000):
        candidate = f"{carrier_code} {rng.randint(100, 899)}"
        if candidate not in used:
            used.add(candidate)
            return candidate
    raise RuntimeError("Could not allocate a unique flight number")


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
    preferred_carrier: str | None = None,
) -> list[dict[str, Any]]:
    rng = random.Random(_seed(origin, destination, depart.isoformat(), cabin, salt))
    origin_airport = _AIRPORT_BY_CODE[origin]
    dest_airport = _AIRPORT_BY_CODE[destination]
    origin_tz = _TIMEZONES[origin]
    dest_tz = _TIMEZONES[destination]
    base_minutes, base_price, is_intl = _route_meta(origin, destination)
    hubs = _hub_candidates(origin, destination, is_intl=is_intl)
    slots = [380, 520, 640, 790, 920, 1080, 1210, 1350, 1450]
    cabin_mult = _CABIN_MULTIPLIER[cabin]
    used_numbers: set[str] = set()
    family_plan = [0, 1, 2, 3] + rng.choices(
        range(len(_FARE_NAMES)), weights=_FARE_WEIGHTS, k=max(0, count - 4)
    )
    rng.shuffle(family_plan)

    def make(index: int) -> dict[str, Any]:
        stop_airports: list[str] = []
        if hubs and rng.random() < (0.5 if is_intl else 0.18):
            stop_airports = [rng.choice(hubs)]
        carriers = _eligible_carriers(origin, destination, stop_airports, is_intl=is_intl)
        carrier_code = rng.choice(carriers)
        if preferred_carrier and preferred_carrier in carriers:
            carrier_code = preferred_carrier
        carrier = _AIRLINE_BY_CODE[carrier_code]
        duration = base_minutes + rng.randint(0, 8)
        if stop_airports:
            hub = stop_airports[0]
            detour_extra = round(
                (
                    distance_nm(origin, hub)
                    + distance_nm(hub, destination)
                    - distance_nm(origin, destination)
                )
                / 450
                * 60
            )
            duration += max(0, detour_extra) + 60 + rng.randint(0, 90)
        depart_minute = slots[(index * 2 + rng.randint(0, 1)) % len(slots)] + rng.randint(-20, 20)
        depart_minute = max(300, min(depart_minute, 1380))
        depart_local = datetime.combine(depart, dt_time(0, 0)) + timedelta(minutes=depart_minute)
        depart_aware = depart_local.replace(tzinfo=origin_tz)
        arrival_aware = (depart_aware.astimezone(UTC) + timedelta(minutes=duration)).astimezone(
            dest_tz
        )
        fare_idx = family_plan[index]
        low, high = _FARE_BANDS[fare_idx]
        factor = low + rng.random() * (high - low)
        if stop_airports:
            factor *= 0.9
        if depart_minute < 420 or depart_minute > 1290:
            factor *= 0.95
        price = int(round(base_price * factor * cabin_mult / 10.0) * 10)
        fare_name = _FARE_NAMES[fare_idx]
        unit_children = int(round(price * 0.75 / 10.0) * 10)
        unit_infants = int(round(price * 0.1 / 10.0) * 10)
        adults_bucket = {"count": adults, "unit": price, "subtotal": adults * price}
        children_bucket = {
            "count": children,
            "unit": unit_children,
            "subtotal": children * unit_children,
        }
        infants_bucket = {
            "count": infants,
            "unit": unit_infants,
            "subtotal": infants * unit_infants,
        }
        total = adults_bucket["subtotal"] + children_bucket["subtotal"] + infants_bucket["subtotal"]
        return {
            "id": f"{carrier_code.lower()}{rng.randint(100, 999)}-{origin}{destination}{index}",
            "airline": {
                "code": carrier["code"],
                "name": carrier["name"],
                "color": carrier["color"],
            },
            "flightNumber": _unique_flight_number(carrier_code, rng, used_numbers),
            "departure": {
                "airport": origin,
                "city": origin_airport["city"],
                "at": depart_local.strftime("%Y-%m-%dT%H:%M:%S"),
            },
            "arrival": {
                "airport": destination,
                "city": dest_airport["city"],
                "at": arrival_aware.replace(tzinfo=None).strftime("%Y-%m-%dT%H:%M:%S"),
            },
            "durationMinutes": duration,
            "stops": len(stop_airports),
            "stopAirports": stop_airports,
            "cabin": cabin,
            "fareName": fare_name,
            "refundable": fare_name in _REFUNDABLE_FARES,
            "baggageKg": _BAGGAGE_KG[fare_name][1 if is_intl else 0],
            "fareBreakdown": {
                "adults": adults_bucket,
                "children": children_bucket,
                "infants": infants_bucket,
            },
            "price": {"amount": price, "currency": "BDT"},
            "totalPrice": {"amount": total, "currency": "BDT"},
        }

    items = [make(index) for index in range(count)]
    items.sort(key=lambda item: (item["price"]["amount"], item["departure"]["at"]))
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
    *,
    today: date | None = None,
) -> dict[str, Any]:
    origin = origin.strip().upper()
    destination = destination.strip().upper()
    if len(origin) != 3 or len(destination) != 3:
        raise SearchError("Enter valid 3-letter airport codes.")
    if origin not in _AIRPORT_BY_CODE or destination not in _AIRPORT_BY_CODE:
        raise SearchError("Unknown airport code. Pick an origin and destination from the list.")
    if origin == destination:
        raise SearchError("Origin and destination must be different airports.")
    if trip_type == "multi_city":
        raise SearchError("Multi-city search is not connected yet.")
    if trip_type not in {"one_way", "round_trip"}:
        raise SearchError("Unsupported trip type. Choose one-way or round-trip.")
    if cabin not in _CABIN_MULTIPLIER:
        raise SearchError(
            "Unsupported cabin class. Choose economy, premium economy, business or first."
        )
    today_dhaka = today or dhaka_today()
    if depart < today_dhaka:
        raise SearchError("Departure date cannot be in the past.")
    if depart > today_dhaka + timedelta(days=330):
        raise SearchError("Departure date must be within the next 330 days.")
    if trip_type == "round_trip":
        if return_date is None:
            raise SearchError("Choose a return date for a round trip.")
        if return_date < depart:
            raise SearchError("The return date cannot be before the departure date.")
    elif return_date is not None:
        raise SearchError("One-way searches cannot include a return date.")
    if not 1 <= adults <= 9:
        raise SearchError("Adults must be between 1 and 9.")
    if not 0 <= children <= 8:
        raise SearchError("Children must be between 0 and 8.")
    if not 0 <= infants <= 4:
        raise SearchError("Infants must be between 0 and 4.")
    if adults + children + infants > 9:
        raise SearchError("Total travellers cannot exceed 9.")
    if infants > adults:
        raise SearchError("Infants cannot exceed the number of adults.")

    _, _, is_intl = _route_meta(origin, destination)
    itineraries = _build_itineraries(
        origin,
        destination,
        depart,
        cabin,
        adults,
        children,
        infants,
        count=12 if is_intl else 10,
        salt="outbound",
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
                "return": return_date.isoformat()
                if return_date and trip_type == "round_trip"
                else None,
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
            destination,
            origin,
            return_date,
            cabin,
            adults,
            children,
            infants,
            count=8 if is_intl else 6,
            salt="return",
        )
    return payload


def list_airports(query: str = "") -> list[dict[str, Any]]:
    q = query.strip().lower()
    if not q:
        return AIRPORTS
    return [
        airport
        for airport in AIRPORTS
        if q in airport["code"].lower()
        or q in airport["city"].lower()
        or q in airport["name"].lower()
        or q in airport["country"].lower()
    ]


def list_airlines() -> list[dict[str, str]]:
    return AIRLINES


def search_flights_v2(criteria: dict[str, Any], *, today: date | None = None) -> dict[str, Any]:
    from .flights_engine import search_flights_v2 as _search_flights_v2

    return _search_flights_v2(criteria, today=today)
