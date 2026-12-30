from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from helpers import mock_client

from app.catalog import (
    AIRLINES,
    AIRPORTS,
    SearchError,
    distance_minutes,
    distance_nm,
    search_flights,
)

TODAY = date(2027, 1, 10)
DEPART = date(2027, 2, 14)
FARE_NAMES = {"Saver", "Smart", "Flex", "Premium Flex"}
TIMEZONES = {airport["code"]: ZoneInfo(airport["timezone"]) for airport in AIRPORTS}
AIRLINE_CODES = {airline["code"] for airline in AIRLINES}


def search(origin: str = "DAC", destination: str = "CXB", **overrides):
    params = dict(
        origin=origin,
        destination=destination,
        depart=DEPART,
        return_date=None,
        trip_type="one_way",
        adults=2,
        children=1,
        infants=1,
        cabin="economy",
    )
    params.update(overrides)
    return search_flights(today=TODAY, **params)


def parse_local(value: str, code: str) -> datetime:
    return datetime.fromisoformat(value).replace(tzinfo=TIMEZONES[code])


def test_fare_families_are_all_present_and_refundable_flags_match():
    routes = [
        ("DAC", "CXB"),
        ("DAC", "DXB"),
        ("DAC", "LHR"),
        ("DXB", "LHR"),
        ("CXB", "CGP"),
        ("DAC", "SIN"),
        ("LHR", "KTM"),
        ("DAC", "CCU"),
    ]
    seen_refundable = {"yes": 0, "no": 0}
    for origin, destination in routes:
        payload = search(origin, destination)
        items = payload["data"]["itineraries"]
        names = {item["fareName"] for item in items}
        assert names == FARE_NAMES, (origin, destination, names)
        for item in items:
            assert "seatsLeft" not in item
            expected = item["fareName"] in {"Flex", "Premium Flex"}
            assert item["refundable"] is expected
            seen_refundable["yes" if expected else "no"] += 1
    assert seen_refundable["yes"] > 0 and seen_refundable["no"] > 0


@pytest.mark.parametrize(
    "adults,children,infants", [(1, 0, 0), (2, 1, 0), (2, 1, 1), (9, 0, 0), (1, 1, 0)]
)
def test_fare_breakdown_sums_exactly_to_total(adults, children, infants):
    payload = search("DAC", "DXB", adults=adults, children=children, infants=infants)
    for item in payload["data"]["itineraries"]:
        breakdown = item["fareBreakdown"]
        assert set(breakdown) == {"adults", "children", "infants"}
        counts = {"adults": adults, "children": children, "infants": infants}
        subtotal_total = 0
        for key, expected_count in counts.items():
            bucket = breakdown[key]
            assert set(bucket) == {"count", "unit", "subtotal"}
            assert bucket["count"] == expected_count
            assert isinstance(bucket["unit"], int) and isinstance(bucket["subtotal"], int)
            assert bucket["subtotal"] == bucket["count"] * bucket["unit"]
            subtotal_total += bucket["subtotal"]
        assert subtotal_total == item["totalPrice"]["amount"]
        assert breakdown["adults"]["unit"] == item["price"]["amount"]
        assert item["totalPrice"]["currency"] == "BDT"
        assert item["fareName"] in FARE_NAMES


def test_results_are_deterministic_and_sorted_by_price():
    first = search("DAC", "CXB")
    second = search("DAC", "CXB")
    assert first == second
    prices = [item["price"]["amount"] for item in first["data"]["itineraries"]]
    assert prices == sorted(prices)
    different = search("DAC", "CXB", cabin="business")
    assert different != first


def test_return_legs_swap_airports_and_are_unique():
    payload = search(
        "DAC",
        "BKK",
        trip_type="round_trip",
        return_date=DEPART + timedelta(days=7),
    )
    outbound = payload["data"]["itineraries"]
    returns = payload["data"]["return_itineraries"]
    assert len(outbound) == 12 and len(returns) == 8
    assert all(item["departure"]["airport"] == "BKK" for item in returns)
    assert {item["fareName"] for item in returns} == FARE_NAMES
    assert len({item["flightNumber"] for item in returns}) == len(returns)

    domestic = search(
        "DAC",
        "CXB",
        trip_type="round_trip",
        return_date=DEPART + timedelta(days=3),
    )
    assert len(domestic["data"]["return_itineraries"]) == 6


def test_departure_date_rules_use_asia_dhaka_today():
    assert search(depart=TODAY)["data"]["query"]["depart"] == TODAY.isoformat()
    assert search(depart=TODAY + timedelta(days=330))["status"] is True
    with pytest.raises(SearchError, match="past"):
        search(depart=TODAY - timedelta(days=1))
    with pytest.raises(SearchError, match="330"):
        search(depart=TODAY + timedelta(days=331))


def test_round_trip_and_return_pairing_rules():
    with pytest.raises(SearchError, match="return date"):
        search(trip_type="round_trip", return_date=None)
    with pytest.raises(SearchError, match="before"):
        search(trip_type="round_trip", return_date=DEPART - timedelta(days=1))
    with pytest.raises(SearchError, match="One-way"):
        search(trip_type="one_way", return_date=DEPART)
    payload = search(trip_type="round_trip", return_date=DEPART)
    assert payload["data"]["query"]["return"] == DEPART.isoformat()


@pytest.mark.parametrize(
    "overrides,match",
    [
        ({"adults": 0}, "Adults"),
        ({"adults": 10}, "Adults"),
        ({"children": 9}, "Children"),
        ({"infants": 5, "adults": 5}, "Infants must be"),
        ({"adults": 9, "children": 1, "infants": 0}, "Total travellers"),
        ({"adults": 1, "infants": 2, "children": 0}, "Infants cannot exceed"),
    ],
)
def test_traveller_bounds(overrides, match):
    with pytest.raises(SearchError, match=match):
        search(**overrides)


def test_codes_and_cabin_validation():
    with pytest.raises(SearchError, match="3-letter"):
        search("DACX", "CXB")
    with pytest.raises(SearchError, match="Unknown airport"):
        search("XXX", "CXB")
    with pytest.raises(SearchError, match="different"):
        search("DAC", "DAC")
    with pytest.raises(SearchError, match="Unsupported cabin"):
        search(cabin="rocket")
    with pytest.raises(SearchError, match="not connected yet"):
        search(trip_type="multi_city")
    with pytest.raises(SearchError, match="Unsupported trip type"):
        search(trip_type="one-way")


def test_all_airport_pairs_have_absolutely_increasing_arrival_and_realistic_geometry():
    codes = [airport["code"] for airport in AIRPORTS]
    pairs = [
        (origin, destination) for origin in codes for destination in codes if origin != destination
    ]
    assert len(pairs) == 650
    for origin, destination in pairs:
        payload = search(origin, destination)
        items = payload["data"]["itineraries"]
        assert items
        numbers = [item["flightNumber"] for item in items]
        assert len(numbers) == len(set(numbers))
        for item in items:
            depart = parse_local(item["departure"]["at"], origin)
            arrival = parse_local(item["arrival"]["at"], destination)
            assert arrival.astimezone(UTC) > depart.astimezone(UTC)
            assert arrival.astimezone(UTC) - depart.astimezone(UTC) == timedelta(
                minutes=item["durationMinutes"]
            )
            assert item["durationMinutes"] >= distance_minutes(origin, destination)
            assert item["stops"] == len(item["stopAirports"])
            assert item["stops"] <= 1
            assert item["airline"]["code"] in AIRLINE_CODES
            for stop in item["stopAirports"]:
                assert stop not in {origin, destination}
                direct = distance_nm(origin, destination)
                detour = distance_nm(origin, stop) + distance_nm(stop, destination)
                assert detour <= 1.35 * direct + 1e-6


def test_specific_geography_regressions():
    lhr = search("ZYL", "LHR")
    for item in lhr["data"]["itineraries"]:
        assert item["durationMinutes"] >= 500
    dxb = search("DAC", "DXB")
    allowed_hubs = {"DXB", "DOH", "MCT", "DEL", "CCU", "IST", "BKK", "KUL", "SIN", "CMB"}
    for item in dxb["data"]["itineraries"]:
        for stop in item["stopAirports"]:
            assert stop in allowed_hubs
        assert "BKK" not in item["stopAirports"]
        assert item["airline"]["code"] in {
            "BG",
            "BS",
            "EK",
            "EY",
            "G9",
            "QR",
            "SV",
            "WY",
            "AI",
            "6E",
            "UL",
            "GF",
        }
        if item["stops"] == 0:
            assert item["durationMinutes"] <= 400
    ccu = search("DAC", "CCU")
    assert all(item["stops"] == 0 for item in ccu["data"]["itineraries"])


def test_london_dst_is_handled_by_zoneinfo():
    summer = search("DAC", "LHR", depart=date(2027, 7, 15))
    winter = search("DAC", "LHR", depart=date(2027, 1, 15))
    summer_arrival = parse_local(summer["data"]["itineraries"][0]["arrival"]["at"], "LHR")
    winter_arrival = parse_local(winter["data"]["itineraries"][0]["arrival"]["at"], "LHR")
    assert summer_arrival.utcoffset() == timedelta(hours=1)
    assert winter_arrival.utcoffset() == timedelta(hours=0)


def test_flight_numbers_unique_within_result_sets_over_many_searches():
    routes = [("DAC", "CXB"), ("DAC", "DXB"), ("DXB", "LHR"), ("DAC", "SIN")]
    for origin, destination in routes:
        for offset in (0, 1, 2):
            payload = search(origin, destination, depart=DEPART + timedelta(days=offset))
            for key in ("itineraries", "return_itineraries"):
                numbers = [item["flightNumber"] for item in payload["data"][key]]
                assert len(numbers) == len(set(numbers))


@pytest.mark.parametrize(
    "params,message_part",
    [
        ({"from": "DAC", "to": "DAC"}, "different"),
        ({"from": "XXX", "to": "CXB"}, "Unknown airport"),
        ({"from": "DAC", "to": "CXB", "tripType": "multi_city"}, "not connected yet"),
        ({"from": "DAC", "to": "CXB", "cabin": "rocket"}, "Unsupported cabin"),
        ({"from": "DAC", "to": "CXB", "tripType": "round_trip"}, "return date"),
    ],
)
def test_http_search_validation_returns_422_envelope_with_request_id(params, message_part):
    client = mock_client()
    query = {"depart": (TODAY + timedelta(days=20)).isoformat()}
    query.update(params)
    with client:
        res = client.get("/api/flights/search", params=query)
    assert res.status_code == 422
    body = res.json()
    assert body["status"] is False and body["status_code"] == 422
    assert message_part.lower() in body["message"].lower()
    assert body["request_id"] == res.headers["x-request-id"]


def test_http_search_past_date_horizon_and_invalid_calendar_date():
    from app.catalog import dhaka_today

    client = mock_client()
    far_future = (dhaka_today() + timedelta(days=331)).isoformat()
    past = (dhaka_today() - timedelta(days=1)).isoformat()
    with client:
        horizon = client.get(
            "/api/flights/search",
            params={"from": "DAC", "to": "CXB", "depart": far_future, "tripType": "one_way"},
        )
        past_res = client.get(
            "/api/flights/search",
            params={"from": "DAC", "to": "CXB", "depart": past, "tripType": "one_way"},
        )
        bad_date = client.get(
            "/api/flights/search",
            params={"from": "DAC", "to": "CXB", "depart": "2026-02-31"},
        )
    assert horizon.status_code == 422
    assert "330" in horizon.json()["message"]
    assert past_res.status_code == 422
    assert "past" in past_res.json()["message"]
    assert bad_date.status_code == 422
    bad_body = bad_date.json()
    assert bad_body["request_id"] == bad_date.headers["x-request-id"]
    assert "valid date" in bad_body["message"].lower()
