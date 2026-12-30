from __future__ import annotations

import copy
import math
import random
import time
import uuid
from collections import OrderedDict
from datetime import UTC, date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from .catalog import (
    _AIRLINE_BY_CODE,
    _AIRLINE_HOME,
    _AIRPORT_BY_CODE,
    _BAGGAGE_KG,
    _CABIN_MULTIPLIER,
    _DOMESTIC_CARRIERS,
    _DOMESTIC_ONLY,
    _FARE_BANDS,
    _FARE_NAMES,
    _FARE_WEIGHTS,
    _REFUNDABLE_FARES,
    _TIMEZONES,
    AIRLINES,
    SearchError,
    _build_itineraries,
    _route_meta,
    _seed,
    _unique_flight_number,
    dhaka_today,
    distance_nm,
)
from .catalog_data import AIRPORTS as MASTER_AIRPORTS
from .catalog_data import COUNTRIES as MASTER_COUNTRIES

MAX_HORIZON_DAYS = 330
SESSION_TTL_S = 900
MAX_STORE_ENTRIES = 500
WINDOW_KEYS = ["00-06", "06-12", "12-18", "18-24"]
LAYOVER_KEYS = ["0-60", "60-120", "120+"]
FARE_TYPES = {"regular", "student", "umrah"}
TRIP_TYPES = {"one_way", "round_trip", "multi_city"}
SORT_OPTIONS = {"cheapest", "fastest", "earliest", "best"}
_FARE_MIDS = [0.93, 1.08, 1.25, 1.48]
_BOOKING_CODES = {"Saver": "Q", "Smart": "M", "Flex": "H", "Premium Flex": "Y"}
_AIRCRAFT = ["738", "320", "321", "77W", "788", "789", "359", "333"]
_TERMINALS = ["A", "B", "C", "D"]
_PAX_TYPES = (("ADT", "adults"), ("CHD", "children"), ("INF", "infants"))

_MASTER_AIRPORT_BY_CODE = {airport["code"]: airport for airport in MASTER_AIRPORTS}
_MASTER_TIMEZONES = {airport["code"]: ZoneInfo(airport["timezone"]) for airport in MASTER_AIRPORTS}
_MASTER_COUNTRY_REGION = {country["name"]: country["region"] for country in MASTER_COUNTRIES}
_MASTER_HUB_CODES = (
    "ADD",
    "AKL",
    "AMS",
    "ATL",
    "AUH",
    "BAH",
    "BKK",
    "BOM",
    "CAI",
    "CAN",
    "CDG",
    "CMB",
    "DOH",
    "DXB",
    "DEL",
    "DFW",
    "FCO",
    "FRA",
    "GRU",
    "HKG",
    "HND",
    "ICN",
    "IST",
    "JED",
    "JFK",
    "JNB",
    "KUL",
    "KWI",
    "KTM",
    "LAX",
    "LHR",
    "MAD",
    "MCT",
    "MEL",
    "MEX",
    "MUC",
    "NBO",
    "NRT",
    "ORD",
    "PEK",
    "PVG",
    "RUH",
    "SIN",
    "SYD",
    "YYZ",
    "ZRH",
)
_MASTER_HUBS = tuple(sorted(code for code in _MASTER_HUB_CODES if code in _MASTER_AIRPORT_BY_CODE))


def _is_legacy_route(origin: str, destination: str) -> bool:
    return origin in _AIRPORT_BY_CODE and destination in _AIRPORT_BY_CODE


def _master_distance_nm(origin: str, destination: str) -> float:
    a = _MASTER_AIRPORT_BY_CODE[origin]
    b = _MASTER_AIRPORT_BY_CODE[destination]
    lat1, lon1 = math.radians(a["lat"]), math.radians(a["lon"])
    lat2, lon2 = math.radians(b["lat"]), math.radians(b["lon"])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * 3440.065 * math.asin(math.sqrt(h))


def _distance_between(origin: str, destination: str) -> float:
    if _is_legacy_route(origin, destination):
        return distance_nm(origin, destination)
    return _master_distance_nm(origin, destination)


def _timezone_for(code: str) -> ZoneInfo:
    return _TIMEZONES.get(code) or _MASTER_TIMEZONES[code]


def _route_meta_any(origin: str, destination: str) -> tuple[int, int, bool]:
    if _is_legacy_route(origin, destination):
        return _route_meta(origin, destination)
    origin_airport = _MASTER_AIRPORT_BY_CODE[origin]
    dest_airport = _MASTER_AIRPORT_BY_CODE[destination]
    is_intl = not (origin_airport["domestic"] and dest_airport["domestic"])
    distance = _master_distance_nm(origin, destination)
    minutes = max(45, round(distance / 450 * 60 + 35))
    if is_intl:
        price = int(round((20000 + distance * 22) / 100.0) * 100)
    else:
        price = int(round((3500 + distance * 12) / 100.0) * 100)
    return minutes, price, is_intl


def _master_detour_ok(origin: str, destination: str, hub: str) -> bool:
    direct = _master_distance_nm(origin, destination)
    if direct <= 0:
        return False
    detour = _master_distance_nm(origin, hub) + _master_distance_nm(hub, destination)
    return detour <= 1.35 * direct


def _master_hub_candidates(origin: str, destination: str, *, is_intl: bool) -> list[str]:
    endpoints = {origin, destination}
    if is_intl:
        pool = [
            hub
            for hub in _MASTER_HUBS
            if hub not in endpoints and _master_detour_ok(origin, destination, hub)
        ]
    else:
        pool = [
            airport["code"]
            for airport in MASTER_AIRPORTS
            if airport["domestic"]
            and airport["code"] not in endpoints
            and _master_detour_ok(origin, destination, airport["code"])
        ]
    return sorted(pool)


def _master_eligible_carriers(
    origin: str,
    destination: str,
    stop_airports: list[str],
    *,
    is_intl: bool,
) -> list[str]:
    if not is_intl:
        return list(_DOMESTIC_CARRIERS)
    countries = {
        _MASTER_AIRPORT_BY_CODE[origin]["country"],
        _MASTER_AIRPORT_BY_CODE[destination]["country"],
        *(_MASTER_AIRPORT_BY_CODE[stop]["country"] for stop in stop_airports),
    }
    regions = {
        region
        for region in (_MASTER_COUNTRY_REGION.get(country) for country in countries)
        if region is not None
    }
    eligible = [
        airline["code"]
        for airline in AIRLINES
        if airline["code"] not in _DOMESTIC_ONLY
        and (
            _AIRLINE_HOME.get(airline["code"]) in countries
            or _MASTER_COUNTRY_REGION.get(_AIRLINE_HOME.get(airline["code"], "")) in regions
        )
    ]
    if eligible:
        return eligible
    return [airline["code"] for airline in AIRLINES if airline["code"] not in _DOMESTIC_ONLY]


def _build_master_itineraries(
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
    origin_airport = _MASTER_AIRPORT_BY_CODE[origin]
    dest_airport = _MASTER_AIRPORT_BY_CODE[destination]
    origin_tz = _MASTER_TIMEZONES[origin]
    dest_tz = _MASTER_TIMEZONES[destination]
    base_minutes, base_price, is_intl = _route_meta_any(origin, destination)
    hubs = _master_hub_candidates(origin, destination, is_intl=is_intl)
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
        carriers = _master_eligible_carriers(origin, destination, stop_airports, is_intl=is_intl)
        carrier_code = rng.choice(carriers)
        if preferred_carrier and preferred_carrier in carriers:
            carrier_code = preferred_carrier
        carrier = _AIRLINE_BY_CODE[carrier_code]
        duration = base_minutes + rng.randint(0, 8)
        if stop_airports:
            hub = stop_airports[0]
            detour_extra = round(
                (
                    _master_distance_nm(origin, hub)
                    + _master_distance_nm(hub, destination)
                    - _master_distance_nm(origin, destination)
                )
                / 450
                * 60
            )
            duration += max(0, detour_extra) + 60 + rng.randint(0, 90)
        depart_minute = slots[(index * 2 + rng.randint(0, 1)) % len(slots)] + rng.randint(-20, 20)
        depart_minute = max(300, min(depart_minute, 1380))
        depart_local = datetime.combine(depart, datetime.min.time()) + timedelta(
            minutes=depart_minute
        )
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


class FlightSessionStore:
    """Bounded in-memory store of search sessions with TTL expiry."""

    def __init__(self, max_entries: int = MAX_STORE_ENTRIES) -> None:
        self.max_entries = max_entries
        self._items: OrderedDict[str, dict[str, Any]] = OrderedDict()
        self._expired: OrderedDict[str, float] = OrderedDict()
        self._now: Any = None

    def _clock(self) -> float:
        if self._now is not None:
            return float(self._now())
        return time.time()

    def __len__(self) -> int:
        return len(self._items)

    @staticmethod
    def _iso(epoch: float) -> str:
        return datetime.fromtimestamp(epoch, UTC).strftime("%Y-%m-%dT%H:%M:%SZ")

    def _mark_expired(self, search_id: str) -> None:
        self._expired[search_id] = self._clock()
        self._expired.move_to_end(search_id)
        limit = max(1000, self.max_entries * 2)
        while len(self._expired) > limit:
            self._expired.popitem(last=False)

    def was_expired(self, search_id: str) -> bool:
        return search_id in self._expired

    def create(
        self,
        criteria: dict[str, Any],
        results: Any,
        ttl_s: int = SESSION_TTL_S,
    ) -> str:
        now = self._clock()
        search_id = uuid.uuid4().hex
        expires_epoch = now + max(0.0, float(ttl_s))
        expires_at = self._iso(expires_epoch)
        _stamp_results(results, search_id, expires_at)
        record: dict[str, Any] = {
            "searchId": search_id,
            "criteria": criteria,
            "results": results,
            "createdAt": self._iso(now),
            "expiresAt": expires_at,
            "expiresAtEpoch": expires_epoch,
            "ttlSeconds": ttl_s,
        }
        self._items[search_id] = record
        self._items.move_to_end(search_id)
        while len(self._items) > self.max_entries:
            evicted_id, _ = self._items.popitem(last=False)
            # Evicted (not TTL-expired) sessions are simply unknown afterwards.
            self._expired.pop(evicted_id, None)
        return search_id

    def get(self, search_id: str) -> dict[str, Any] | None:
        record = self._items.get(search_id)
        if record is None:
            return None
        if self._clock() >= float(record["expiresAtEpoch"]):
            self._items.pop(search_id, None)
            self._mark_expired(search_id)
            return None
        return record

    def delete(self, search_id: str) -> bool:
        if search_id in self._items:
            self._items.pop(search_id, None)
            return True
        return False

    def sweep(self) -> int:
        now = self._clock()
        expired = [
            search_id
            for search_id, record in self._items.items()
            if now >= float(record["expiresAtEpoch"])
        ]
        for search_id in expired:
            self._items.pop(search_id, None)
            self._mark_expired(search_id)
        return len(expired)


def _stamp_itinerary(itinerary: Any, search_id: str, expires_at: str) -> None:
    if not isinstance(itinerary, dict):
        return
    itinerary["searchId"] = search_id
    itinerary["expiresAt"] = expires_at
    for family in itinerary.get("fareFamilies") or []:
        if isinstance(family, dict):
            family["expiresAt"] = expires_at


def _stamp_results(results: Any, search_id: str, expires_at: str) -> None:
    if isinstance(results, list):
        for itinerary in results:
            _stamp_itinerary(itinerary, search_id, expires_at)
        return
    if not isinstance(results, dict):
        return
    results["searchId"] = search_id
    results["expiresAt"] = expires_at
    for key in ("itineraries", "return_itineraries"):
        for itinerary in results.get(key) or []:
            _stamp_itinerary(itinerary, search_id, expires_at)
    for leg in results.get("legs") or []:
        if not isinstance(leg, dict):
            continue
        for key in ("itineraries", "return_itineraries"):
            for itinerary in leg.get(key) or []:
                _stamp_itinerary(itinerary, search_id, expires_at)


def get_store(app: Any) -> FlightSessionStore:
    state = getattr(app, "state", None)
    if isinstance(state, dict):
        store = state.get("flight_sessions")
        if not isinstance(store, FlightSessionStore):
            store = FlightSessionStore()
            state["flight_sessions"] = store
        return store
    store = getattr(state, "flight_sessions", None) if state is not None else None
    if not isinstance(store, FlightSessionStore):
        store = FlightSessionStore()
        if state is not None:
            state.flight_sessions = store
    return store


def _coerce_date(value: Any, label: str) -> date:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if value is None or (isinstance(value, str) and not value.strip()):
        raise SearchError(f"{label} is required.")
    if isinstance(value, str):
        try:
            return date.fromisoformat(value.strip())
        except ValueError as exc:
            raise SearchError(f"{label}: must be a valid date (YYYY-MM-DD)") from exc
    raise SearchError(f"{label}: must be a valid date (YYYY-MM-DD)")


def _is_blank(value: Any) -> bool:
    return value is None or (isinstance(value, str) and not value.strip())


def _int_value(value: Any, label: str, default: int) -> int:
    if value is None or (isinstance(value, str) and not value.strip()):
        return default
    if isinstance(value, bool):
        return int(value)
    try:
        if isinstance(value, float):
            if not value.is_integer():
                raise ValueError
            return int(value)
        if isinstance(value, str):
            return int(value.strip())
        return int(value)
    except (TypeError, ValueError) as exc:
        raise SearchError(f"{label} must be a whole number.") from exc


def _clean_airport(value: Any) -> str:
    if value is None:
        raise SearchError("Enter valid 3-letter airport codes.")
    code = str(value).strip().upper()
    if len(code) != 3:
        raise SearchError("Enter valid 3-letter airport codes.")
    if code not in _AIRPORT_BY_CODE and code not in _MASTER_AIRPORT_BY_CODE:
        raise SearchError("Unknown airport code. Pick an origin and destination from the list.")
    return code


def _validate_pax_cabin_fare(
    adults_raw: Any,
    children_raw: Any,
    infants_raw: Any,
    cabin_raw: Any,
    fare_type_raw: Any,
) -> tuple[int, int, int, str, str]:
    adults = _int_value(adults_raw, "Adults", 1)
    children = _int_value(children_raw, "Children", 0)
    infants = _int_value(infants_raw, "Infants", 0)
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

    cabin = str(cabin_raw or "economy").strip().lower()
    if cabin not in _CABIN_MULTIPLIER:
        raise SearchError(
            "Unsupported cabin class. Choose economy, premium economy, business or first."
        )
    fare_type = str(fare_type_raw or "regular").strip().lower()
    if fare_type not in FARE_TYPES:
        raise SearchError("Unsupported fare type. Choose regular, student or umrah.")
    if fare_type == "student" and (children > 0 or infants > 0):
        raise SearchError("Student fares are not available for children or infants.")
    return adults, children, infants, cabin, fare_type


def _normalize_preferred(raw: dict[str, Any]) -> str | None:
    value = raw.get("preferredAirline", raw.get("preferred_airline"))
    if _is_blank(value):
        values = raw.get("preferredAirlines")
        if isinstance(values, list):
            value = next((item for item in values if not _is_blank(item)), None)
        else:
            value = values
    if _is_blank(value):
        return None
    if isinstance(value, (list, tuple)):
        value = next((item for item in value if not _is_blank(item)), None)
        if _is_blank(value):
            return None
    return str(value).strip().upper()


def normalize_criteria(raw: dict[str, Any], *, today: date | None = None) -> dict[str, Any]:
    if not isinstance(raw, dict):
        raise SearchError("Search criteria must be an object.")
    today_dhaka = today or dhaka_today()

    trip_raw = raw.get("tripType", raw.get("trip_type", raw.get("type", "one_way")))
    trip_type = str(trip_raw or "one_way").strip().lower()
    if trip_type not in TRIP_TYPES:
        raise SearchError("Unsupported trip type. Choose one-way, round-trip or multi-city.")

    adults, children, infants, cabin, fare_type = _validate_pax_cabin_fare(
        raw.get("adults"),
        raw.get("children"),
        raw.get("infants"),
        raw.get("cabin"),
        raw.get("fareType", raw.get("fare_type")),
    )
    preferred = _normalize_preferred(raw)
    currency = str(raw.get("currency") or "BDT").strip().upper() or "BDT"

    raw_legs = raw.get("legs")
    provided_legs: list[dict[str, Any]] = []
    if isinstance(raw_legs, list):
        for entry in raw_legs:
            if not isinstance(entry, dict):
                raise SearchError("Each leg must include from, to and depart.")
            provided_legs.append(
                {
                    "from": entry.get("from", entry.get("origin")),
                    "to": entry.get("to", entry.get("destination")),
                    "depart": entry.get(
                        "depart",
                        entry.get(
                            "departDate",
                            entry.get("departureDate", entry.get("date")),
                        ),
                    ),
                }
            )

    if trip_type == "multi_city":
        if not provided_legs:
            raise SearchError("Multi-city search is not connected yet. Provide at least two legs.")
        if not 2 <= len(provided_legs) <= 3:
            raise SearchError("Multi-city searches need between 2 and 3 legs.")
        legs: list[dict[str, Any]] = []
        previous: date | None = None
        for index, entry in enumerate(provided_legs):
            origin = _clean_airport(entry.get("from"))
            destination = _clean_airport(entry.get("to"))
            if origin == destination:
                raise SearchError("Origin and destination must be different airports.")
            depart = _coerce_date(entry.get("depart"), f"Leg {index + 1} depart")
            if depart < today_dhaka:
                raise SearchError("Departure date cannot be in the past.")
            if depart > today_dhaka + timedelta(days=MAX_HORIZON_DAYS):
                raise SearchError("Departure date must be within the next 330 days.")
            if previous is not None and depart < previous:
                raise SearchError("Leg departure dates must be in increasing order.")
            previous = depart
            legs.append(
                {
                    "from": origin,
                    "to": destination,
                    "depart": depart,
                    "departIso": depart.isoformat(),
                }
            )
        return {
            "tripType": trip_type,
            "legs": legs,
            "from": legs[0]["from"],
            "to": legs[0]["to"],
            "depart": legs[0]["depart"],
            "returnDate": None,
            "adults": adults,
            "children": children,
            "infants": infants,
            "cabin": cabin,
            "fareType": fare_type,
            "preferredAirline": preferred,
            "currency": currency,
        }

    if provided_legs:
        origin = _clean_airport(provided_legs[0].get("from"))
        destination = _clean_airport(provided_legs[0].get("to"))
        depart = _coerce_date(provided_legs[0].get("depart"), "depart")
    else:
        origin = _clean_airport(raw.get("from", raw.get("origin")))
        destination = _clean_airport(raw.get("to", raw.get("destination")))
        depart = _coerce_date(
            raw.get("depart", raw.get("departDate", raw.get("departureDate"))),
            "depart",
        )
    if origin == destination:
        raise SearchError("Origin and destination must be different airports.")

    if depart < today_dhaka:
        raise SearchError("Departure date cannot be in the past.")
    if depart > today_dhaka + timedelta(days=MAX_HORIZON_DAYS):
        raise SearchError("Departure date must be within the next 330 days.")

    return_raw = raw.get("returnDate", raw.get("return_date", raw.get("return")))
    if trip_type == "round_trip" and _is_blank(return_raw) and len(provided_legs) >= 2:
        return_raw = provided_legs[1].get("depart")

    return_date: date | None
    if trip_type == "one_way":
        if not _is_blank(return_raw):
            raise SearchError("One-way searches cannot include a return date.")
        return_date = None
    else:
        if _is_blank(return_raw):
            raise SearchError("Choose a return date for a round trip.")
        return_date = _coerce_date(return_raw, "return")
        if return_date < today_dhaka:
            raise SearchError("Return date cannot be in the past.")
        if return_date > today_dhaka + timedelta(days=MAX_HORIZON_DAYS):
            raise SearchError("Return date must be within the next 330 days.")
        if return_date < depart:
            raise SearchError("The return date cannot be before the departure date.")

    legs = [
        {
            "from": origin,
            "to": destination,
            "depart": depart,
            "departIso": depart.isoformat(),
        }
    ]
    if trip_type == "round_trip" and return_date is not None:
        legs.append(
            {
                "from": destination,
                "to": origin,
                "depart": return_date,
                "departIso": return_date.isoformat(),
            }
        )
    return {
        "tripType": trip_type,
        "legs": legs,
        "from": origin,
        "to": destination,
        "depart": depart,
        "returnDate": return_date,
        "adults": adults,
        "children": children,
        "infants": infants,
        "cabin": cabin,
        "fareType": fare_type,
        "preferredAirline": preferred,
        "currency": currency,
    }


def public_criteria(parsed: dict[str, Any]) -> dict[str, Any]:
    return_date = parsed.get("returnDate")
    return {
        "tripType": parsed["tripType"],
        "legs": [
            {
                "from": leg["from"],
                "to": leg["to"],
                "depart": leg["depart"].isoformat(),
            }
            for leg in parsed["legs"]
        ],
        "from": parsed["from"],
        "to": parsed["to"],
        "depart": parsed["depart"].isoformat(),
        "return": return_date.isoformat() if return_date else None,
        "returnDate": return_date.isoformat() if return_date else None,
        "adults": parsed["adults"],
        "children": parsed["children"],
        "infants": parsed["infants"],
        "cabin": parsed["cabin"],
        "fareType": parsed["fareType"],
        "preferredAirline": parsed.get("preferredAirline"),
        "currency": parsed.get("currency", "BDT"),
    }


def _round10(value: float) -> int:
    return int(round(value / 10.0) * 10)


def _make_breakdown(
    price: int, adults: int, children: int, infants: int
) -> tuple[dict[str, dict[str, int]], int]:
    unit_children = _round10(price * 0.75)
    unit_infants = _round10(price * 0.1)
    breakdown = {
        "adults": {"count": adults, "unit": price, "subtotal": adults * price},
        "children": {
            "count": children,
            "unit": unit_children,
            "subtotal": children * unit_children,
        },
        "infants": {
            "count": infants,
            "unit": unit_infants,
            "subtotal": infants * unit_infants,
        },
    }
    total = (
        breakdown["adults"]["subtotal"]
        + breakdown["children"]["subtotal"]
        + breakdown["infants"]["subtotal"]
    )
    return breakdown, total


def _apply_student_pricing(
    items: list[dict[str, Any]], adults: int, children: int, infants: int
) -> None:
    for item in items:
        old_price = int(item["price"]["amount"])
        new_price = max(10, _round10(old_price * 0.95))
        breakdown, total = _make_breakdown(new_price, adults, children, infants)
        item["price"]["amount"] = new_price
        item["fareBreakdown"] = breakdown
        item["totalPrice"]["amount"] = total


def _generate_items(
    origin: str,
    destination: str,
    depart: date,
    cabin: str,
    adults: int,
    children: int,
    infants: int,
    fare_type: str,
    *,
    count: int,
    salt: str,
    preferred: str | None = None,
) -> list[dict[str, Any]]:
    if _is_legacy_route(origin, destination):
        items = _build_itineraries(
            origin,
            destination,
            depart,
            cabin,
            adults,
            children,
            infants,
            count=count,
            salt=salt,
            preferred_carrier=preferred,
        )
    else:
        items = _build_master_itineraries(
            origin,
            destination,
            depart,
            cabin,
            adults,
            children,
            infants,
            count=count,
            salt=salt,
            preferred_carrier=preferred,
        )
    if preferred:
        items = [item for item in items if item["airline"]["code"] == preferred]
    if fare_type == "student":
        _apply_student_pricing(items, adults, children, infants)
    items.sort(key=lambda item: (item["price"]["amount"], item["departure"]["at"]))
    return items


def _format_local(value: datetime) -> str:
    return value.replace(tzinfo=None).strftime("%Y-%m-%dT%H:%M:%S")


def _aircraft_for(item_id: str, origin: str, destination: str, index: int) -> str:
    return _AIRCRAFT[_seed(item_id, origin, destination, "aircraft", str(index)) % len(_AIRCRAFT)]


def _terminal_for(airport: str, item_id: str, role: str) -> str:
    return _TERMINALS[_seed(airport, item_id, role) % len(_TERMINALS)]


def _build_segments(item: dict[str, Any], origin: str, destination: str) -> list[dict[str, Any]]:
    code = item["airline"]["code"]
    flight_number = item["flightNumber"]
    dep_at = item["departure"]["at"]
    arr_at = item["arrival"]["at"]
    duration = int(item["durationMinutes"])
    stop_airports = item.get("stopAirports") or []

    if not stop_airports:
        return [
            {
                "carrier": code,
                "flightNumber": flight_number,
                "aircraft": _aircraft_for(item["id"], origin, destination, 0),
                "from": origin,
                "to": destination,
                "departAt": dep_at,
                "arriveAt": arr_at,
                "terminalFrom": _terminal_for(origin, item["id"], "depart"),
                "terminalTo": _terminal_for(destination, item["id"], "arrive"),
                "durationMinutes": duration,
                "layoverMinutes": 0,
            }
        ]

    hub = stop_airports[0]
    origin_tz = _timezone_for(origin)
    hub_tz = _timezone_for(hub)
    dep_local = datetime.fromisoformat(dep_at).replace(tzinfo=origin_tz)
    d1 = _distance_between(origin, hub) or 1.0
    d2 = _distance_between(hub, destination) or 1.0
    layover = 60 + (_seed(item["id"], "layover") % 46)
    max_layover = max(15, duration - 60)
    if layover > max_layover:
        layover = max_layover
    remaining = max(2, duration - layover)
    seg1 = max(1, int(round(remaining * (d1 / (d1 + d2)))))
    seg2 = remaining - seg1
    if seg2 < 1:
        seg2 = 1
        seg1 = remaining - 1
    if seg1 < 1:
        seg1 = 1
        seg2 = remaining - 1
    arrive_hub = (dep_local.astimezone(UTC) + timedelta(minutes=seg1)).astimezone(hub_tz)
    depart_hub = arrive_hub + timedelta(minutes=layover)
    return [
        {
            "carrier": code,
            "flightNumber": flight_number,
            "aircraft": _aircraft_for(item["id"], origin, hub, 0),
            "from": origin,
            "to": hub,
            "departAt": dep_at,
            "arriveAt": _format_local(arrive_hub),
            "terminalFrom": _terminal_for(origin, item["id"], "depart"),
            "terminalTo": _terminal_for(hub, item["id"], "transit"),
            "durationMinutes": seg1,
            "layoverMinutes": 0,
        },
        {
            "carrier": code,
            "flightNumber": flight_number,
            "aircraft": _aircraft_for(item["id"], hub, destination, 1),
            "from": hub,
            "to": destination,
            "departAt": _format_local(depart_hub),
            "arriveAt": arr_at,
            "terminalFrom": _terminal_for(hub, item["id"], "transit_out"),
            "terminalTo": _terminal_for(destination, item["id"], "arrive"),
            "durationMinutes": seg2,
            "layoverMinutes": layover,
        },
    ]


def _build_fare_families(
    item: dict[str, Any],
    *,
    is_intl: bool,
    cabin: str,
    adults: int,
    children: int,
    infants: int,
    fare_type: str,
    expires_at: str,
) -> list[dict[str, Any]]:
    current_name = item["fareName"]
    try:
        current_idx = _FARE_NAMES.index(current_name)
    except ValueError:
        current_idx = 0
    base_price = int(item["price"]["amount"])
    current_mid = _FARE_MIDS[current_idx]
    currency = item["price"]["currency"]
    families: list[dict[str, Any]] = []

    for idx, name in enumerate(_FARE_NAMES):
        if idx == current_idx:
            family_price = base_price
            breakdown = copy.deepcopy(item["fareBreakdown"])
            total = int(item["totalPrice"]["amount"])
        else:
            family_price = max(
                10,
                _round10(base_price * _FARE_MIDS[idx] / current_mid),
            )
            breakdown, total = _make_breakdown(family_price, adults, children, infants)

        booking_code = _BOOKING_CODES[name]
        refundable = name in _REFUNDABLE_FARES
        changeable = name != "Saver"
        refund_fee = (
            0 if not refundable or name == "Premium Flex" else _round10(family_price * 0.10)
        )
        change_fee = (
            0 if not changeable or name == "Premium Flex" else _round10(family_price * 0.10)
        )
        checked_kg = _BAGGAGE_KG[name][1 if is_intl else 0]
        seats_left = 1 + (_seed(item["id"], name, "seats") % 9)
        fare_slug = name.lower().replace(" ", "-")
        families.append(
            {
                "fareId": f"{item['id']}-{fare_slug}",
                "brandName": name,
                "fareName": name,
                "cabin": cabin,
                "bookingCode": booking_code,
                "fareBasis": (
                    f"{booking_code}{idx + 1}{cabin[:1].upper()}"
                    f"{'STU' if fare_type == 'student' else 'REG'}"
                ),
                "refundable": refundable,
                "changeable": changeable,
                "baggage": {
                    "carryOnKg": 7,
                    "checkedKg": checked_kg,
                    "pieces": 1,
                },
                "price": {"amount": family_price, "currency": currency},
                "totalPrice": {"amount": total, "currency": currency},
                "fareBreakdown": breakdown,
                "rules": {
                    "refund": {"allowed": refundable, "feeFrom": refund_fee},
                    "change": {"allowed": changeable, "feeFrom": change_fee},
                },
                "seatsLeft": seats_left,
                "expiresAt": expires_at,
            }
        )
    return families


def _enrich_itinerary(
    item: dict[str, Any],
    origin: str,
    destination: str,
    *,
    is_intl: bool,
    cabin: str,
    adults: int,
    children: int,
    infants: int,
    fare_type: str,
    search_id: str,
    expires_at: str,
) -> None:
    item["segments"] = _build_segments(item, origin, destination)
    families = _build_fare_families(
        item,
        is_intl=is_intl,
        cabin=cabin,
        adults=adults,
        children=children,
        infants=infants,
        fare_type=fare_type,
        expires_at=expires_at,
    )
    item["fareFamilies"] = families
    item["searchId"] = search_id
    item["expiresAt"] = expires_at
    matching = next(
        (family for family in families if family["fareName"] == item["fareName"]),
        families[0],
    )
    item["seatsLeft"] = matching["seatsLeft"]


def _ensure_unique_ids(items: list[dict[str, Any]], used: set[str]) -> None:
    for item in items:
        base = item["id"]
        candidate = base
        suffix = 2
        while candidate in used:
            candidate = f"{base}-{suffix}"
            suffix += 1
        used.add(candidate)
        item["id"] = candidate


def _build_leg(
    origin: str,
    destination: str,
    depart: date,
    *,
    is_intl: bool,
    cabin: str,
    adults: int,
    children: int,
    infants: int,
    fare_type: str,
    preferred: str | None,
    count: int,
    salt: str,
    search_id: str,
    expires_at: str,
    used_ids: set[str],
) -> list[dict[str, Any]]:
    items = _generate_items(
        origin,
        destination,
        depart,
        cabin,
        adults,
        children,
        infants,
        fare_type,
        count=count,
        salt=salt,
        preferred=preferred,
    )
    _ensure_unique_ids(items, used_ids)
    for item in items:
        _enrich_itinerary(
            item,
            origin,
            destination,
            is_intl=is_intl,
            cabin=cabin,
            adults=adults,
            children=children,
            infants=infants,
            fare_type=fare_type,
            search_id=search_id,
            expires_at=expires_at,
        )
    return items


def _window_key(hour: int) -> str:
    if hour < 6:
        return "00-06"
    if hour < 12:
        return "06-12"
    if hour < 18:
        return "12-18"
    return "18-24"


def _local_hour(value: str) -> int:
    return datetime.fromisoformat(value).hour


def _itinerary_layover(item: dict[str, Any]) -> int:
    segments = item.get("segments") or []
    if len(segments) > 1:
        return max(int(segment.get("layoverMinutes") or 0) for segment in segments)
    return 0


def _layover_key(minutes: int) -> str:
    if minutes <= 60:
        return "0-60"
    if minutes <= 120:
        return "60-120"
    return "120+"


def _primary_aircraft(item: dict[str, Any]) -> str | None:
    segments = item.get("segments") or []
    if segments and isinstance(segments[0], dict):
        return segments[0].get("aircraft")
    return None


def compute_facets(items: list[dict[str, Any]]) -> dict[str, Any]:
    items = list(items or [])
    if not items:
        return {
            "price": {"min": 0, "max": 0},
            "stops": [],
            "airlines": [],
            "departWindows": [{"key": key, "count": 0} for key in WINDOW_KEYS],
            "arrivalWindows": [{"key": key, "count": 0} for key in WINDOW_KEYS],
            "refundable": [],
            "baggage": [],
            "layover": [{"key": key, "count": 0} for key in LAYOVER_KEYS],
            "aircraft": [],
        }

    prices = [int(item["price"]["amount"]) for item in items]
    stops: dict[int, int] = {}
    airlines: dict[str, dict[str, Any]] = {}
    depart_windows = {key: 0 for key in WINDOW_KEYS}
    arrival_windows = {key: 0 for key in WINDOW_KEYS}
    refundable: dict[bool, int] = {False: 0, True: 0}
    baggage_kg: dict[int, int] = {}
    layover = {key: 0 for key in LAYOVER_KEYS}
    aircraft: dict[str, int] = {}

    for item in items:
        stop_count = int(item.get("stops", 0))
        stops[stop_count] = stops.get(stop_count, 0) + 1

        airline = item.get("airline") or {}
        code = str(airline.get("code") or "")
        if code:
            entry = airlines.setdefault(
                code,
                {"code": code, "name": airline.get("name", code), "count": 0, "minPrice": None},
            )
            entry["count"] += 1
            price = int(item["price"]["amount"])
            if entry["minPrice"] is None or price < entry["minPrice"]:
                entry["minPrice"] = price

        depart_windows[_window_key(_local_hour(item["departure"]["at"]))] += 1
        arrival_windows[_window_key(_local_hour(item["arrival"]["at"]))] += 1

        is_refundable = bool(item.get("refundable"))
        refundable[is_refundable] = refundable.get(is_refundable, 0) + 1

        if item.get("baggageKg") is not None:
            kg = int(item["baggageKg"])
            baggage_kg[kg] = baggage_kg.get(kg, 0) + 1

        # Layover buckets only describe itineraries that actually have a stop;
        # non-stop flights have no layover and are excluded from these counts.
        if stop_count > 0:
            layover[_layover_key(_itinerary_layover(item))] += 1

        primary = _primary_aircraft(item)
        if primary:
            aircraft[primary] = aircraft.get(primary, 0) + 1

    baggage = [
        {
            "kg": kg,
            "count": sum(count for other_kg, count in baggage_kg.items() if other_kg >= kg),
        }
        for kg in sorted(baggage_kg)
    ]

    return {
        "price": {"min": min(prices), "max": max(prices)},
        "stops": [{"value": value, "count": stops[value]} for value in sorted(stops)],
        "airlines": [airlines[code] for code in sorted(airlines)],
        "departWindows": [{"key": key, "count": depart_windows[key]} for key in WINDOW_KEYS],
        "arrivalWindows": [{"key": key, "count": arrival_windows[key]} for key in WINDOW_KEYS],
        "refundable": [
            {"value": value, "count": refundable.get(value, 0)} for value in (False, True)
        ],
        "baggage": baggage,
        "layover": [{"key": key, "count": layover[key]} for key in LAYOVER_KEYS],
        "aircraft": [{"code": code, "count": aircraft[code]} for code in sorted(aircraft)],
    }


def _query_dict(parsed: dict[str, Any]) -> dict[str, Any]:
    trip_type = parsed["tripType"]
    return_date = parsed.get("returnDate")
    query: dict[str, Any] = {
        "from": parsed["from"],
        "to": parsed["to"],
        "depart": parsed["depart"].isoformat(),
        "return": return_date.isoformat() if return_date and trip_type == "round_trip" else None,
        "tripType": trip_type,
        "adults": parsed["adults"],
        "children": parsed["children"],
        "infants": parsed["infants"],
        "cabin": parsed["cabin"],
        "fareType": parsed["fareType"],
        "preferredAirline": parsed.get("preferredAirline"),
    }
    if trip_type == "multi_city":
        query["legs"] = [
            {"from": leg["from"], "to": leg["to"], "depart": leg["depart"].isoformat()}
            for leg in parsed["legs"]
        ]
    return query


def build_search_data(
    parsed: dict[str, Any],
    *,
    search_id: str | None = None,
    expires_at: str | None = None,
) -> dict[str, Any]:
    search_id = search_id or uuid.uuid4().hex
    if expires_at is None:
        expires_at = (datetime.now(UTC) + timedelta(seconds=SESSION_TTL_S)).strftime(
            "%Y-%m-%dT%H:%M:%SZ"
        )

    trip_type = parsed["tripType"]
    preferred = parsed.get("preferredAirline")
    cabin = parsed["cabin"]
    adults = parsed["adults"]
    children = parsed["children"]
    infants = parsed["infants"]
    fare_type = parsed["fareType"]
    used_ids: set[str] = set()

    if trip_type == "multi_city":
        legs_out: list[dict[str, Any]] = []
        all_items: list[dict[str, Any]] = []
        for index, leg in enumerate(parsed["legs"]):
            origin = leg["from"]
            destination = leg["to"]
            depart = leg["depart"]
            is_intl = _route_meta_any(origin, destination)[2]
            items = _build_leg(
                origin,
                destination,
                depart,
                is_intl=is_intl,
                cabin=cabin,
                adults=adults,
                children=children,
                infants=infants,
                fare_type=fare_type,
                preferred=preferred,
                count=12 if is_intl else 10,
                salt=f"leg-{index}",
                search_id=search_id,
                expires_at=expires_at,
                used_ids=used_ids,
            )
            legs_out.append(
                {
                    "from": origin,
                    "to": destination,
                    "depart": depart.isoformat(),
                    "itineraries": items,
                    "return_itineraries": [],
                    "totalCount": len(items),
                }
            )
            all_items.extend(items)
        total_count = sum(leg["totalCount"] for leg in legs_out)
        return {
            "query": _query_dict(parsed),
            "currency": parsed.get("currency", "BDT"),
            "itineraries": [],
            "return_itineraries": [],
            "legs": legs_out,
            "searchId": search_id,
            "expiresAt": expires_at,
            "totalCount": total_count,
            "filters": compute_facets(all_items),
            "status": "complete" if total_count > 0 else "empty",
            "sampleData": True,
        }

    origin = parsed["from"]
    destination = parsed["to"]
    depart = parsed["depart"]
    is_intl = _route_meta_any(origin, destination)[2]
    itineraries = _build_leg(
        origin,
        destination,
        depart,
        is_intl=is_intl,
        cabin=cabin,
        adults=adults,
        children=children,
        infants=infants,
        fare_type=fare_type,
        preferred=preferred,
        count=12 if is_intl else 10,
        salt="outbound",
        search_id=search_id,
        expires_at=expires_at,
        used_ids=used_ids,
    )
    return_itineraries: list[dict[str, Any]] = []
    if trip_type == "round_trip" and parsed.get("returnDate") is not None:
        return_itineraries = _build_leg(
            destination,
            origin,
            parsed["returnDate"],
            is_intl=is_intl,
            cabin=cabin,
            adults=adults,
            children=children,
            infants=infants,
            fare_type=fare_type,
            preferred=preferred,
            count=8 if is_intl else 6,
            salt="return",
            search_id=search_id,
            expires_at=expires_at,
            used_ids=used_ids,
        )
    combined_items = itineraries + return_itineraries
    return {
        "query": _query_dict(parsed),
        "currency": parsed.get("currency", "BDT"),
        "itineraries": itineraries,
        "return_itineraries": return_itineraries,
        "searchId": search_id,
        "expiresAt": expires_at,
        "totalCount": len(combined_items),
        "filters": compute_facets(combined_items),
        "status": "complete" if combined_items else "empty",
        "sampleData": True,
    }


def search_flights_v2(criteria: dict[str, Any], *, today: date | None = None) -> dict[str, Any]:
    parsed = normalize_criteria(criteria, today=today)
    data = build_search_data(parsed)
    return {"status": True, "status_code": 200, "message": "OK", "data": data}


def parse_leg_query_tokens(tokens: list[str] | None) -> list[dict[str, str]]:
    legs: list[dict[str, str]] = []
    for token in tokens or []:
        parts = [part.strip() for part in str(token).split(",")]
        if len(parts) != 3 or not all(parts):
            raise SearchError("Each leg must be FROM,TO,YYYY-MM-DD.")
        legs.append({"from": parts[0], "to": parts[1], "depart": parts[2]})
    return legs


def _split_tokens(values: Any) -> list[str]:
    if values is None:
        return []
    if isinstance(values, str):
        values = [values]
    tokens: list[str] = []
    for value in values:
        for part in str(value).split(","):
            cleaned = part.strip()
            if cleaned:
                tokens.append(cleaned)
    return tokens


def _parse_number(value: Any, label: str) -> float | None:
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError) as exc:
        raise SearchError(f"{label} must be a number.") from exc
    if number < 0:
        raise SearchError(f"{label} cannot be negative.")
    return number


def parse_filter_params(
    *,
    airlines: Any = None,
    stops: Any = None,
    depart_window: Any = None,
    arrival_window: Any = None,
    price_min: Any = None,
    price_max: Any = None,
    refundable: Any = None,
    baggage_min: Any = None,
    layover: Any = None,
    aircraft: Any = None,
) -> dict[str, Any]:
    airline_codes = {token.upper() for token in _split_tokens(airlines)}

    stop_values: set[int] = set()
    for token in _split_tokens(stops):
        try:
            value = int(token)
        except ValueError as exc:
            raise SearchError("stops must be 0, 1 or 2.") from exc
        if value not in {0, 1, 2}:
            raise SearchError("stops must be 0, 1 or 2.")
        stop_values.add(value)

    depart_keys = {token for token in _split_tokens(depart_window)}
    arrival_keys = {token for token in _split_tokens(arrival_window)}
    for key in depart_keys | arrival_keys:
        if key not in WINDOW_KEYS:
            raise SearchError("Time windows must be one of 00-06, 06-12, 12-18, 18-24.")

    refundable_value: bool | None = None
    if not _is_blank(refundable):
        token = str(refundable).strip().lower()
        if token in {"1", "true", "yes"}:
            refundable_value = True
        elif token in {"0", "false", "no"}:
            refundable_value = False
        else:
            raise SearchError("refundable must be 0 or 1.")

    layover_keys: set[str] = set()
    aliases = {
        "under60": "0-60",
        "0-1h": "0-60",
        "1-2h": "60-120",
        "2h+": "120+",
        "over120": "120+",
    }
    for token in _split_tokens(layover):
        key = aliases.get(token.lower(), token)
        if key not in LAYOVER_KEYS:
            raise SearchError("layover must be one of 0-60, 60-120, 120+.")
        layover_keys.add(key)

    return {
        "airlines": airline_codes,
        "stops": stop_values,
        "departWindows": depart_keys,
        "arrivalWindows": arrival_keys,
        "priceMin": _parse_number(price_min, "priceMin"),
        "priceMax": _parse_number(price_max, "priceMax"),
        "refundable": refundable_value,
        "baggageMin": _parse_number(baggage_min, "baggageMin"),
        "layover": layover_keys,
        "aircraft": {token.upper() for token in _split_tokens(aircraft)},
    }


def filter_itineraries(
    items: list[dict[str, Any]], filters: dict[str, Any] | None
) -> list[dict[str, Any]]:
    if not filters:
        return list(items)
    result: list[dict[str, Any]] = []
    for item in items:
        code = str((item.get("airline") or {}).get("code") or "").upper()
        if filters.get("airlines") and code not in filters["airlines"]:
            continue
        if filters.get("stops") and int(item.get("stops", 0)) not in filters["stops"]:
            continue
        if filters.get("departWindows"):
            key = _window_key(_local_hour(item["departure"]["at"]))
            if key not in filters["departWindows"]:
                continue
        if filters.get("arrivalWindows"):
            key = _window_key(_local_hour(item["arrival"]["at"]))
            if key not in filters["arrivalWindows"]:
                continue
        price = int(item["price"]["amount"])
        if filters.get("priceMin") is not None and price < filters["priceMin"]:
            continue
        if filters.get("priceMax") is not None and price > filters["priceMax"]:
            continue
        if filters.get("refundable") is not None and (
            bool(item.get("refundable")) != filters["refundable"]
        ):
            continue
        if filters.get("baggageMin") is not None and (
            int(item.get("baggageKg") or 0) < filters["baggageMin"]
        ):
            continue
        if filters.get("layover"):
            if int(item.get("stops", 0)) <= 0:
                continue
            if _layover_key(_itinerary_layover(item)) not in filters["layover"]:
                continue
        if filters.get("aircraft"):
            aircraft = _primary_aircraft(item)
            if not aircraft or aircraft.upper() not in filters["aircraft"]:
                continue
        result.append(item)
    return result


def normalize_sort_by(sort_by: Any) -> str:
    if _is_blank(sort_by):
        return "cheapest"
    value = str(sort_by).strip().lower()
    if value not in SORT_OPTIONS:
        raise SearchError("Unsupported sortBy. Choose cheapest, fastest, earliest or best.")
    return value


def sort_itineraries(
    items: list[dict[str, Any]], sort_by: str = "cheapest"
) -> list[dict[str, Any]]:
    option = normalize_sort_by(sort_by)
    if option == "cheapest":
        return sorted(
            items,
            key=lambda item: (
                item["price"]["amount"],
                item["departure"]["at"],
                item["id"],
            ),
        )
    if option == "fastest":
        return sorted(
            items,
            key=lambda item: (
                item["durationMinutes"],
                item["price"]["amount"],
                item["departure"]["at"],
                item["id"],
            ),
        )
    if option == "earliest":
        return sorted(
            items,
            key=lambda item: (
                item["departure"]["at"],
                item["price"]["amount"],
                item["id"],
            ),
        )
    return sorted(
        items,
        key=lambda item: (
            item["price"]["amount"]
            + int(item["durationMinutes"]) * 40
            + int(item.get("stops", 0)) * 2500,
            item["price"]["amount"],
            item["durationMinutes"],
            item["departure"]["at"],
            item["id"],
        ),
    )


def paginate_items(
    items: list[dict[str, Any]], page: Any = 1, limit: Any = 20, *, max_limit: int = 50
) -> list[dict[str, Any]]:
    page_number = _int_value(page, "page", 1)
    limit_number = _int_value(limit, "limit", 20)
    if page_number < 1:
        raise SearchError("page must be at least 1.")
    if not 1 <= limit_number <= max_limit:
        raise SearchError(f"limit must be between 1 and {max_limit}.")
    start = (page_number - 1) * limit_number
    return items[start : start + limit_number]


def filter_sort_page(
    data: dict[str, Any],
    *,
    sort_by: Any = None,
    page: Any = 1,
    limit: Any = 20,
    filters: dict[str, Any] | None = None,
    max_limit: int = 50,
) -> dict[str, Any]:
    option = normalize_sort_by(sort_by)
    result = dict(data)
    result["filters"] = data.get("filters") or {}

    legs = data.get("legs")
    is_multi = isinstance(legs, list) and bool(legs) and data.get("itineraries") == []
    if is_multi:
        filtered_all: list[dict[str, Any]] = []
        legs_out: list[dict[str, Any]] = []
        for leg in legs:
            leg_items = list(leg.get("itineraries") or [])
            filtered = filter_itineraries(leg_items, filters)
            ordered = sort_itineraries(filtered, option)
            filtered_all.extend(ordered)
            legs_out.append(
                {
                    "from": leg.get("from"),
                    "to": leg.get("to"),
                    "depart": leg.get("depart"),
                    "itineraries": paginate_items(ordered, page, limit, max_limit=max_limit),
                    "return_itineraries": [],
                    "totalCount": len(ordered),
                }
            )
        total = len(filtered_all)
        result["legs"] = legs_out
        result["itineraries"] = []
        result["return_itineraries"] = []
        result["totalCount"] = total
        result["status"] = "empty" if total == 0 else "complete"
        return result

    items = list(data.get("itineraries") or [])
    filtered = filter_itineraries(items, filters)
    ordered = sort_itineraries(filtered, option)
    paged = paginate_items(ordered, page, limit, max_limit=max_limit)
    return_items = list(data.get("return_itineraries") or [])
    filtered_return = filter_itineraries(return_items, filters) if return_items else []
    ordered_return = sort_itineraries(filtered_return, option) if filtered_return else []
    result["itineraries"] = paged
    result["return_itineraries"] = ordered_return
    total = len(ordered) + len(ordered_return)
    result["totalCount"] = total
    result["status"] = "empty" if total == 0 else "complete"
    return result


def iter_itineraries(data: Any):
    if isinstance(data, list):
        for item in data:
            if isinstance(item, dict):
                yield item
        return
    if not isinstance(data, dict):
        return
    for item in data.get("itineraries") or []:
        if isinstance(item, dict):
            yield item
    for item in data.get("return_itineraries") or []:
        if isinstance(item, dict):
            yield item
    for leg in data.get("legs") or []:
        if not isinstance(leg, dict):
            continue
        for item in leg.get("itineraries") or []:
            if isinstance(item, dict):
                yield item
        for item in leg.get("return_itineraries") or []:
            if isinstance(item, dict):
                yield item


def find_itinerary(data: Any, itinerary_id: str) -> dict[str, Any] | None:
    for item in iter_itineraries(data):
        if item.get("id") == itinerary_id:
            return item
    return None


def find_fare(data: Any, fare_id: str) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    for item in iter_itineraries(data):
        for family in item.get("fareFamilies") or []:
            if isinstance(family, dict) and family.get("fareId") == fare_id:
                return item, family
    return None, None


def build_fare_rules(
    itinerary: dict[str, Any],
    fare: dict[str, Any],
    *,
    expires_at: str,
) -> dict[str, Any]:
    breakdown = fare.get("fareBreakdown") or itinerary.get("fareBreakdown") or {}
    baggage_info = fare.get("baggage") or {}
    carry_on = int(baggage_info.get("carryOnKg", 7))
    checked = int(baggage_info.get("checkedKg", 0))
    pieces = int(baggage_info.get("pieces", 1))
    segments = itinerary.get("segments") or []
    segment_count = max(1, len(segments))

    baggage: list[dict[str, Any]] = []
    for segment_index in range(segment_count):
        for pax_type, _ in _PAX_TYPES:
            baggage.append(
                {
                    "segmentIndex": segment_index,
                    "paxType": pax_type,
                    "carryOnKg": carry_on,
                    "checkedKg": checked,
                    "pieces": pieces,
                }
            )

    currency = (fare.get("price") or {}).get("currency", "BDT")
    rules = fare.get("rules") or {}
    refund_rule = rules.get("refund") or {}
    change_rule = rules.get("change") or {}

    penalties: list[dict[str, Any]] = []
    breakdown_out: list[dict[str, Any]] = []
    adult_price = max(1, int((fare.get("price") or {}).get("amount") or 1))
    for pax_type, key in _PAX_TYPES:
        bucket = breakdown.get(key) or {"count": 0, "unit": 0, "subtotal": 0}
        count = int(bucket.get("count", 0))
        unit = int(bucket.get("unit", 0))
        ratio = unit / adult_price if adult_price else 0.0
        for penalty_type, rule in (("cancel", refund_rule), ("change", change_rule)):
            allowed = bool(rule.get("allowed"))
            fee_from = int(rule.get("feeFrom") or 0)
            scaled_fee = _round10(fee_from * ratio) if fee_from else 0
            before_departure = scaled_fee if allowed else None
            no_show = unit if allowed else None
            penalties.append(
                {
                    "paxType": pax_type,
                    "type": penalty_type,
                    "beforeDeparture": before_departure,
                    "noShow": no_show,
                    "currency": currency,
                }
            )
        base_line = _round10(unit * 0.85) * count
        tax_line = (unit - _round10(unit * 0.85)) * count
        breakdown_out.append(
            {
                "paxType": pax_type,
                "base": base_line,
                "tax": tax_line,
                "total": unit * count,
                "count": count,
            }
        )

    return {
        "fareId": fare.get("fareId"),
        "itineraryId": itinerary.get("id"),
        "fareBasis": fare.get("fareBasis"),
        "bookingCode": fare.get("bookingCode"),
        "cabin": fare.get("cabin"),
        "refundable": bool(fare.get("refundable")),
        "changeable": bool(fare.get("changeable")),
        "baggage": baggage,
        "penalties": penalties,
        "breakdown": breakdown_out,
        "source": "mock",
        "expiresAt": expires_at,
    }


def revalidate_fare(
    fare: dict[str, Any],
    expected_total: Any,
    *,
    expires_at: str,
) -> dict[str, Any]:
    expected: float | None = None
    if isinstance(expected_total, dict):
        value = expected_total.get("amount")
        if value is not None:
            try:
                expected = float(value)
            except TypeError, ValueError:
                expected = None
    elif expected_total is not None and str(expected_total).strip() != "":
        try:
            expected = float(expected_total)
        except TypeError, ValueError:
            expected = None
    actual = int(fare["totalPrice"]["amount"])
    changed = expected is not None and int(round(expected)) != actual
    return {
        "fareId": fare["fareId"],
        "price": copy.deepcopy(fare["price"]),
        "totalPrice": copy.deepcopy(fare["totalPrice"]),
        "changed": changed,
        "expiresAt": expires_at,
    }


def _min_leg_total(
    origin: str,
    destination: str,
    depart: date,
    *,
    cabin: str,
    adults: int,
    children: int,
    infants: int,
    fare_type: str,
    count: int,
    salt: str,
) -> int | None:
    items = _generate_items(
        origin,
        destination,
        depart,
        cabin,
        adults,
        children,
        infants,
        fare_type,
        count=count,
        salt=salt,
    )
    if not items:
        return None
    return min(int(item["totalPrice"]["amount"]) for item in items)


def build_calendar_data(
    *,
    origin: Any,
    destination: Any,
    depart_start: Any,
    depart_end: Any,
    trip_type: Any = "one_way",
    return_nights: Any = 3,
    adults_raw: Any = 1,
    children_raw: Any = 0,
    infants_raw: Any = 0,
    cabin_raw: Any = "economy",
    fare_type_raw: Any = "regular",
    today: date | None = None,
) -> dict[str, Any]:
    today_dhaka = today or dhaka_today()
    from_code = _clean_airport(origin)
    to_code = _clean_airport(destination)
    if from_code == to_code:
        raise SearchError("Origin and destination must be different airports.")

    adults, children, infants, cabin, fare_type = _validate_pax_cabin_fare(
        adults_raw, children_raw, infants_raw, cabin_raw, fare_type_raw
    )

    trip = str(trip_type or "one_way").strip().lower()
    if trip not in {"one_way", "round_trip"}:
        raise SearchError("Unsupported trip type. Choose one-way or round-trip.")
    nights = _int_value(return_nights, "returnNights", 3)
    if trip == "round_trip" and not 0 <= nights <= 60:
        raise SearchError("Return nights must be between 0 and 60.")

    start = _coerce_date(depart_start, "departStart")
    end = _coerce_date(depart_end, "departEnd")
    if end < start:
        raise SearchError("departEnd cannot be before departStart.")
    if start < today_dhaka:
        raise SearchError("Departure date cannot be in the past.")
    if end > today_dhaka + timedelta(days=MAX_HORIZON_DAYS):
        raise SearchError("Departure date must be within the next 330 days.")
    if (end - start).days > 62:
        raise SearchError("Calendar window cannot exceed 62 days.")
    if trip == "round_trip" and (
        end + timedelta(days=nights) > today_dhaka + timedelta(days=MAX_HORIZON_DAYS)
    ):
        raise SearchError("Return date must be within the next 330 days.")

    is_intl = _route_meta_any(from_code, to_code)[2]
    days: list[dict[str, Any]] = []
    current = start
    while current <= end:
        outbound_total = _min_leg_total(
            from_code,
            to_code,
            current,
            cabin=cabin,
            adults=adults,
            children=children,
            infants=infants,
            fare_type=fare_type,
            count=12 if is_intl else 10,
            salt="outbound",
        )
        total: int | None = outbound_total
        if trip == "round_trip" and outbound_total is not None:
            return_date = current + timedelta(days=nights)
            return_total = _min_leg_total(
                to_code,
                from_code,
                return_date,
                cabin=cabin,
                adults=adults,
                children=children,
                infants=infants,
                fare_type=fare_type,
                count=8 if is_intl else 6,
                salt="return",
            )
            total = outbound_total + return_total if return_total is not None else None
        days.append(
            {
                "date": current.isoformat(),
                "minTotal": total,
                "available": total is not None,
            }
        )
        current += timedelta(days=1)

    return {
        "from": from_code,
        "to": to_code,
        "currency": "BDT",
        "days": days,
        "sampleData": True,
    }
