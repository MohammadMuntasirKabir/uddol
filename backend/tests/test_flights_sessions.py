from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from helpers import (
    create_search_session,
    future_day,
    mock_client,
    session_itineraries,
)

from app import catalog_data, flights_engine
from app.catalog import AIRLINES, SearchError
from app.flights_engine import (
    FlightSessionStore,
    _master_distance_nm,
    compute_facets,
    normalize_criteria,
    parse_leg_query_tokens,
    sort_itineraries,
)

BASE_CRITERIA = {
    "tripType": "one_way",
    "from": "DAC",
    "to": "CXB",
    "depart": future_day(30).isoformat(),
    "adults": 1,
    "children": 0,
    "infants": 0,
    "cabin": "economy",
}


def criteria(**overrides):
    payload = dict(BASE_CRITERIA)
    payload.update(overrides)
    return payload


def parse_utc(value: str) -> datetime:
    return datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


def test_create_search_session_returns_contract_envelope():
    client = mock_client()
    payload = {
        "tripType": "one_way",
        "legs": [{"from": "DAC", "to": "CXB", "depart": future_day(30).isoformat()}],
        "adults": 2,
        "children": 1,
        "infants": 0,
        "cabin": "economy",
    }
    with client:
        res = client.post("/api/flights/search/sessions", json=payload)
    assert res.status_code == 200
    assert res.headers["cache-control"] == "no-store"
    body = res.json()
    assert body["status"] is True and body["status_code"] == 200
    data = body["data"]
    assert set(data) == {"searchId", "status", "progress", "expiresAt", "criteria"}
    assert len(data["searchId"]) == 32
    assert data["status"] == "complete"
    assert data["progress"] == 100
    now = datetime.now(UTC)
    delta = (parse_utc(data["expiresAt"]) - now).total_seconds()
    assert 850 <= delta <= 910
    crit = data["criteria"]
    assert crit["tripType"] == "one_way"
    assert crit["legs"] == [{"from": "DAC", "to": "CXB", "depart": payload["legs"][0]["depart"]}]
    assert crit["from"] == "DAC" and crit["to"] == "CXB"
    assert crit["depart"] == payload["legs"][0]["depart"]
    assert crit["return"] is None and crit["returnDate"] is None
    assert crit["adults"] == 2 and crit["children"] == 1 and crit["infants"] == 0
    assert crit["cabin"] == "economy"
    assert crit["fareType"] == "regular"
    assert crit["currency"] == "BDT"

    with client:
        stored = client.get(f"/api/flights/search/sessions/{data['searchId']}")
    assert stored.status_code == 200
    assert stored.headers["cache-control"] == "no-store"
    session = stored.json()["data"]
    assert session["searchId"] == data["searchId"]
    assert session["expiresAt"] == data["expiresAt"]
    assert session["criteria"] == crit
    assert session["status"] == "complete"
    assert session["progress"] == 100
    assert session["currency"] == "BDT"
    assert session["sampleData"] is True
    assert session["totalCount"] == len(session["itineraries"]) == 10
    assert session["return_itineraries"] == []
    assert set(session["filters"]) == {
        "price",
        "stops",
        "airlines",
        "departWindows",
        "arrivalWindows",
        "refundable",
        "baggage",
        "layover",
        "aircraft",
    }
    for item in session["itineraries"]:
        assert item["searchId"] == session["searchId"]
        assert item["expiresAt"] == session["expiresAt"]
        assert 1 <= item["seatsLeft"] <= 9
        assert len(item["fareFamilies"]) == 4
        assert item["segments"]
        assert all(family["expiresAt"] == session["expiresAt"] for family in item["fareFamilies"])


def test_session_filter_sort_and_paging():
    client = mock_client()
    search = create_search_session(client, to="DXB", adults=1)
    sid = search["searchId"]
    url = f"/api/flights/search/sessions/{sid}"

    full_res = client.get(url)
    assert full_res.status_code == 200
    full = full_res.json()["data"]
    items = full["itineraries"]
    assert len(items) == 12
    assert full["totalCount"] == 12
    assert [i["price"]["amount"] for i in items] == sorted(i["price"]["amount"] for i in items)

    # Paging slices the sorted list and keeps totalCount constant.
    seen_ids: list[str] = []
    for page, expected in ((1, 5), (2, 5), (3, 2), (4, 0)):
        res = client.get(url, params={"page": page, "limit": 5})
        assert res.status_code == 200
        page_data = res.json()["data"]
        assert page_data["totalCount"] == 12
        assert len(page_data["itineraries"]) == expected
        seen_ids.extend(i["id"] for i in page_data["itineraries"])
    assert len(seen_ids) == 12 and len(set(seen_ids)) == 12

    # Sort keys.
    fastest = client.get(url, params={"sortBy": "fastest"}).json()["data"]["itineraries"]
    assert [i["durationMinutes"] for i in fastest] == sorted(i["durationMinutes"] for i in fastest)
    earliest = client.get(url, params={"sortBy": "earliest"}).json()["data"]["itineraries"]
    assert [i["departure"]["at"] for i in earliest] == sorted(
        i["departure"]["at"] for i in earliest
    )
    best = client.get(url, params={"sortBy": "best"}).json()["data"]["itineraries"]
    assert len(best) == 12
    cheapest = client.get(url, params={"sortBy": "cheapest"}).json()["data"]["itineraries"]
    assert [i["id"] for i in cheapest] == [i["id"] for i in items]

    # Invalid query parameters return the validation envelope.
    for params in (
        {"page": 0},
        {"page": "abc"},
        {"limit": 0},
        {"limit": 51},
        {"limit": "x"},
        {"sortBy": "bogus"},
    ):
        bad = client.get(url, params=params)
        assert bad.status_code == 422
        assert bad.json()["error_code"] == "VALIDATION_FAILED"

    # Airline filter (single and repeated) matches facet counts.
    airline_codes = sorted({i["airline"]["code"] for i in items})
    assert len(airline_codes) >= 2
    first_code, second_code = airline_codes[0], airline_codes[1]
    facet_counts = {entry["code"]: entry["count"] for entry in full["filters"]["airlines"]}
    one = client.get(url, params={"airlines": first_code}).json()["data"]
    assert one["itineraries"]
    assert all(i["airline"]["code"] == first_code for i in one["itineraries"])
    assert one["totalCount"] == facet_counts[first_code]
    both = client.get(url, params=[("airlines", first_code), ("airlines", second_code)]).json()[
        "data"
    ]
    assert both["totalCount"] == facet_counts[first_code] + facet_counts[second_code]

    # Stops filter.
    stop_value = full["filters"]["stops"][0]["value"]
    by_stops = client.get(url, params={"stops": str(stop_value)}).json()["data"]
    assert by_stops["itineraries"]
    assert all(i["stops"] == stop_value for i in by_stops["itineraries"])

    # Departure and arrival windows.
    first_item = items[0]
    dep_hour = datetime.fromisoformat(first_item["departure"]["at"]).hour
    dep_window = (
        "00-06"
        if dep_hour < 6
        else "06-12"
        if dep_hour < 12
        else "12-18"
        if dep_hour < 18
        else "18-24"
    )
    dep_filtered = client.get(url, params={"departWindow": dep_window}).json()["data"]
    assert dep_filtered["itineraries"]
    for item in dep_filtered["itineraries"]:
        hour = datetime.fromisoformat(item["departure"]["at"]).hour
        assert hour // 6 == int(dep_window[:2]) // 6

    arr_hour = datetime.fromisoformat(first_item["arrival"]["at"]).hour
    arr_window = (
        "00-06"
        if arr_hour < 6
        else "06-12"
        if arr_hour < 12
        else "12-18"
        if arr_hour < 18
        else "18-24"
    )
    arr_filtered = client.get(url, params={"arrivalWindow": arr_window}).json()["data"]
    assert arr_filtered["itineraries"]
    for item in arr_filtered["itineraries"]:
        hour = datetime.fromisoformat(item["arrival"]["at"]).hour
        assert hour // 6 == int(arr_window[:2]) // 6

    # Price range.
    prices = [i["price"]["amount"] for i in items]
    mid = prices[len(prices) // 2]
    bounded = client.get(url, params={"priceMin": prices[0], "priceMax": mid}).json()["data"]
    assert bounded["itineraries"]
    assert all(prices[0] <= i["price"]["amount"] <= mid for i in bounded["itineraries"])
    above_min = client.get(url, params={"priceMin": prices[-1]}).json()["data"]
    assert [i["price"]["amount"] for i in above_min["itineraries"]] == [prices[-1]]

    # Refundable filter.
    refundable_item = next(i for i in items if i["refundable"])
    by_refundable = client.get(url, params={"refundable": "1"}).json()["data"]
    assert by_refundable["itineraries"]
    assert all(i["refundable"] for i in by_refundable["itineraries"])
    assert all(
        i["id"] == refundable_item["id"] or i["refundable"] for i in by_refundable["itineraries"]
    )
    by_non_refundable = client.get(url, params={"refundable": "0"}).json()["data"]
    assert by_non_refundable["itineraries"]
    assert all(not i["refundable"] for i in by_non_refundable["itineraries"])

    # Baggage and aircraft filters.
    max_kg = max(i["baggageKg"] for i in items)
    by_baggage = client.get(url, params={"baggageMin": max_kg}).json()["data"]
    assert by_baggage["itineraries"]
    assert all(i["baggageKg"] >= max_kg for i in by_baggage["itineraries"])
    aircraft_code = full["filters"]["aircraft"][0]["code"]
    by_aircraft = client.get(url, params={"aircraft": aircraft_code}).json()["data"]
    assert by_aircraft["itineraries"]
    assert all(i["segments"][0]["aircraft"] == aircraft_code for i in by_aircraft["itineraries"])

    # Invalid filter values.
    for params in (
        {"stops": "3"},
        {"stops": "window"},
        {"departWindow": "99-99"},
        {"arrivalWindow": "bad"},
        {"priceMin": "-1"},
        {"priceMax": "abc"},
        {"refundable": "maybe"},
        {"baggageMin": "heavy"},
        {"layover": "eternity"},
    ):
        bad = client.get(url, params=params)
        assert bad.status_code == 422, params
        assert bad.json()["error_code"] == "VALIDATION_FAILED"


def test_session_delete_and_expired_states(monkeypatch):
    client = mock_client()
    sid = create_search_session(client)["searchId"]
    url = f"/api/flights/search/sessions/{sid}"

    assert client.get(url).status_code == 200
    deleted = client.delete(url)
    assert deleted.status_code == 200
    assert deleted.json()["data"] == {}
    after = client.get(url)
    assert after.status_code == 404
    assert after.json()["error_code"] == "NOT_FOUND"
    again = client.delete(url)
    assert again.status_code == 404 and again.json()["error_code"] == "NOT_FOUND"

    # Unknown IDs are 404 across every session sub-resource.
    for method, path in (
        ("get", "/api/flights/search/sessions/missing"),
        ("delete", "/api/flights/search/sessions/missing"),
        ("get", "/api/flights/search/sessions/missing/itineraries/x/fares"),
        ("get", "/api/flights/search/sessions/missing/fares/x/rules"),
        ("post", "/api/flights/search/sessions/missing/fares/x/revalidate"),
    ):
        res = client.post(path, json={}) if method == "post" else getattr(client, method)(path)
        assert res.status_code == 404
        assert res.json()["error_code"] == "NOT_FOUND"

    # Expiry via injected clock.
    expiring = create_search_session(client)["searchId"]
    itinerary = session_itineraries(client, expiring)[0]
    fare_id = itinerary["fareFamilies"][1]["fareId"]
    store = flights_engine.get_store(client.app)
    record = store.get(expiring)
    assert record is not None
    monkeypatch.setattr(store, "_now", lambda: record["expiresAtEpoch"] + 1)

    expired = client.get(f"/api/flights/search/sessions/{expiring}")
    assert expired.status_code == 410
    body = expired.json()
    assert body["error_code"] == "SEARCH_EXPIRED"
    assert "expired" in body["message"].lower()
    assert client.delete(f"/api/flights/search/sessions/{expiring}").status_code == 410
    for method, path, payload in (
        (
            "get",
            f"/api/flights/search/sessions/{expiring}/itineraries/{itinerary['id']}/fares",
            None,
        ),
        ("get", f"/api/flights/search/sessions/{expiring}/fares/{fare_id}/rules", None),
        (
            "post",
            f"/api/flights/search/sessions/{expiring}/fares/{fare_id}/revalidate",
            {"expectedTotal": 1},
        ),
    ):
        res = (
            getattr(client, method)(path, json=payload)
            if payload is not None
            else getattr(client, method)(path)
        )
        assert res.status_code == 410
        assert res.json()["error_code"] == "SEARCH_EXPIRED"
    assert store.was_expired(expiring)


def test_session_store_cap_sweep_and_iso_expiry():
    store = FlightSessionStore(max_entries=2)
    now = 1000.0
    store._now = lambda: now
    first = store.create({"id": 1}, {"itineraries": []}, ttl_s=10)
    record = store.get(first)
    assert record is not None
    assert record["expiresAt"] == "1970-01-01T00:16:50Z"
    second = store.create({"id": 2}, {"itineraries": []}, ttl_s=10)
    third = store.create({"id": 3}, {"itineraries": []}, ttl_s=10)
    assert len(store) == 2
    assert store.get(first) is None
    assert not store.was_expired(first)
    assert store.get(second) is not None
    assert store.get(third) is not None

    store._now = lambda: 1011.0
    assert store.get(second) is None
    assert store.was_expired(second)
    assert store.sweep() == 1
    assert store.was_expired(third)
    assert store.delete(third) is False
    assert store.get("never-existed") is None


@pytest.mark.parametrize(
    "overrides,message_part",
    [
        ({"from": "XXX"}, "Unknown airport"),
        ({"to": "DAC"}, "different"),
        ({"depart": (date.today() - timedelta(days=5)).isoformat()}, "past"),
        ({"depart": future_day(331).isoformat()}, "330"),
        ({"return": future_day(35).isoformat()}, "One-way"),
        ({"tripType": "round_trip"}, "return date"),
        (
            {"tripType": "round_trip", "return": (future_day(30) - timedelta(days=1)).isoformat()},
            "before",
        ),
        ({"adults": 0}, "Adults"),
        ({"adults": 10}, "Adults"),
        ({"children": 9}, "Children"),
        ({"infants": 5, "adults": 5}, "Infants"),
        ({"infants": 2, "adults": 1}, "Infants cannot exceed"),
        ({"adults": 8, "children": 1, "infants": 1}, "Total travellers"),
        ({"cabin": "rocket"}, "Unsupported cabin"),
        ({"fareType": "luxury"}, "Unsupported fare type"),
        ({"tripType": "one-way"}, "Unsupported trip type"),
        ({"tripType": "multi_city"}, "Multi-city search is not connected"),
        (
            {
                "tripType": "multi_city",
                "legs": [{"from": "DAC", "to": "CXB", "depart": future_day(30).isoformat()}],
            },
            "between 2 and 3",
        ),
        (
            {
                "tripType": "multi_city",
                "legs": [
                    {"from": "DAC", "to": "CXB", "depart": future_day(30).isoformat()},
                    {"from": "CXB", "to": "DAC", "depart": future_day(31).isoformat()},
                    {"from": "DAC", "to": "ZZZ", "depart": future_day(32).isoformat()},
                    {"from": "ZZZ", "to": "DAC", "depart": future_day(33).isoformat()},
                ],
            },
            "between 2 and 3",
        ),
        (
            {
                "tripType": "multi_city",
                "legs": [
                    {"from": "DAC", "to": "CXB", "depart": future_day(30).isoformat()},
                    {"from": "CXB", "to": "CXB", "depart": future_day(31).isoformat()},
                ],
            },
            "different",
        ),
        (
            {
                "tripType": "multi_city",
                "legs": [
                    {"from": "DAC", "to": "CXB", "depart": future_day(32).isoformat()},
                    {"from": "CXB", "to": "DAC", "depart": future_day(31).isoformat()},
                ],
            },
            "increasing",
        ),
        (
            {
                "tripType": "multi_city",
                "legs": [
                    {"from": "DAC", "to": "CXB", "depart": future_day(-1).isoformat()},
                    {"from": "CXB", "to": "DAC", "depart": future_day(31).isoformat()},
                ],
            },
            "past",
        ),
        ({"fareType": "student", "children": 1}, "Student fares are not available"),
        ({"fareType": "student", "infants": 1}, "Student fares are not available"),
    ],
)
def test_session_criteria_validation_returns_422(overrides, message_part):
    client = mock_client()
    res = client.post("/api/flights/search/sessions", json=criteria(**overrides))
    assert res.status_code == 422
    body = res.json()
    assert body["status"] is False and body["status_code"] == 422
    assert body["error_code"] == "VALIDATION_FAILED"
    assert message_part.lower() in body["message"].lower()
    assert body["request_id"] == res.headers["x-request-id"]


def test_session_valid_fare_types_and_preferred_airline_aliases():
    client = mock_client()
    regular = create_search_session(client)
    regular_items = session_itineraries(client, regular["searchId"])
    student = create_search_session(client, fareType="student")
    assert student["criteria"]["fareType"] == "student"
    student_items = session_itineraries(client, student["searchId"])
    regular_by_id = {item["id"]: item for item in regular_items}
    assert student_items
    for item in student_items:
        assert item["price"]["amount"] < regular_by_id[item["id"]]["price"]["amount"]

    umrah = create_search_session(client, fareType="umrah", currency="usd")
    assert umrah["criteria"]["fareType"] == "umrah"
    assert umrah["criteria"]["currency"] == "USD"
    assert session_itineraries(client, umrah["searchId"])

    # Preferred airline via list alias and lowercase currency.
    preferred = create_search_session(client, preferredAirlines=["bs", "bg"])
    assert preferred["criteria"]["preferredAirline"] == "BS"
    preferred_items = session_itineraries(client, preferred["searchId"])
    assert preferred_items
    assert all(item["airline"]["code"] == "BS" for item in preferred_items)

    # Leg aliases (origin/destination/departDate) and mixed-case codes are accepted.
    alias = create_search_session(
        client,
        legs=[
            {
                "origin": "dac",
                "destination": "cxb",
                "departDate": future_day(30).isoformat(),
            }
        ],
    )
    assert alias["criteria"]["from"] == "DAC" and alias["criteria"]["to"] == "CXB"


def test_multi_city_session_structure_paging_and_fares():
    client = mock_client()
    legs = [
        {"from": "DAC", "to": "CXB", "depart": future_day(30).isoformat()},
        {"from": "CXB", "to": "DAC", "depart": future_day(33).isoformat()},
    ]
    created = create_search_session(client, tripType="multi_city", legs=legs)
    sid = created["searchId"]
    assert created["criteria"]["tripType"] == "multi_city"
    assert [leg["from"] for leg in created["criteria"]["legs"]] == ["DAC", "CXB"]

    res = client.get(f"/api/flights/search/sessions/{sid}")
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["itineraries"] == []
    assert data["return_itineraries"] == []
    assert len(data["legs"]) == 2
    assert data["totalCount"] == sum(leg["totalCount"] for leg in data["legs"])
    all_ids: list[str] = []
    for leg, source in zip(data["legs"], legs, strict=True):
        assert leg["from"] == source["from"] and leg["to"] == source["to"]
        assert leg["depart"] == source["depart"]
        assert leg["itineraries"]
        assert leg["totalCount"] == len(leg["itineraries"]) == 10
        assert leg["return_itineraries"] == []
        for item in leg["itineraries"]:
            assert item["searchId"] == sid
            assert item["expiresAt"] == data["expiresAt"]
            all_ids.append(item["id"])
    assert len(all_ids) == len(set(all_ids)) == 20
    assert data["filters"]["price"]["min"] > 0

    paged = client.get(f"/api/flights/search/sessions/{sid}", params={"page": 1, "limit": 3})
    assert paged.status_code == 200
    paged_data = paged.json()["data"]
    for leg in paged_data["legs"]:
        assert len(leg["itineraries"]) == 3
        assert leg["totalCount"] == 10

    sorted_res = client.get(
        f"/api/flights/search/sessions/{sid}", params={"sortBy": "fastest", "limit": 10}
    )
    for leg in sorted_res.json()["data"]["legs"]:
        durations = [i["durationMinutes"] for i in leg["itineraries"]]
        assert durations == sorted(durations)

    # Fares/rules work for an itinerary from a later leg.
    itinerary = data["legs"][1]["itineraries"][0]
    fare_id = itinerary["fareFamilies"][0]["fareId"]
    fares = client.get(f"/api/flights/search/sessions/{sid}/itineraries/{itinerary['id']}/fares")
    assert fares.status_code == 200
    assert len(fares.json()["data"]["fareFamilies"]) == 4
    rules = client.get(f"/api/flights/search/sessions/{sid}/fares/{fare_id}/rules")
    assert rules.status_code == 200
    assert rules.json()["data"]["itineraryId"] == itinerary["id"]

    three_legs = [*legs, {"from": "DAC", "to": "CXB", "depart": future_day(36).isoformat()}]
    three = create_search_session(client, tripType="multi_city", legs=three_legs)
    three_data = client.get(f"/api/flights/search/sessions/{three['searchId']}").json()["data"]
    assert len(three_data["legs"]) == 3


def test_legacy_search_facade_accepts_multi_city_leg_tokens():
    client = mock_client()
    params = [
        ("tripType", "multi_city"),
        ("leg", f"DAC,CXB,{future_day(30).isoformat()}"),
        ("leg", f"CXB,DAC,{future_day(33).isoformat()}"),
        ("adults", "1"),
    ]
    res = client.get("/api/flights/search", params=params)
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["status"] == "complete"
    assert len(data["legs"]) == 2
    assert data["searchId"]
    stored = client.get(f"/api/flights/search/sessions/{data['searchId']}")
    assert stored.status_code == 200
    assert len(stored.json()["data"]["legs"]) == 2

    bad = client.get(
        "/api/flights/search",
        params=[("tripType", "multi_city"), ("leg", "DAC,CXB"), ("adults", "1")],
    )
    assert bad.status_code == 422
    assert "FROM,TO,YYYY-MM-DD" in bad.json()["message"]


def test_fares_rules_and_revalidate_endpoints():
    client = mock_client()
    search = create_search_session(client)
    sid = search["searchId"]
    items = session_itineraries(client, sid)
    itinerary = items[0]
    iid = itinerary["id"]
    families = itinerary["fareFamilies"]
    assert {family["fareName"] for family in families} == {
        "Saver",
        "Smart",
        "Flex",
        "Premium Flex",
    }
    for family in families:
        assert family["fareId"].startswith(f"{iid}-")
        assert family["expiresAt"] == search["expiresAt"]
        assert family["rules"]["refund"]["allowed"] is family["refundable"]
        assert family["rules"]["change"]["allowed"] is family["changeable"]
        if not family["refundable"]:
            assert family["rules"]["refund"]["feeFrom"] == 0
        if not family["changeable"]:
            assert family["rules"]["change"]["feeFrom"] == 0
    families_by_name = {family["fareName"]: family for family in families}
    assert families_by_name["Saver"]["rules"]["refund"] == {"allowed": False, "feeFrom": 0}
    assert families_by_name["Saver"]["rules"]["change"] == {"allowed": False, "feeFrom": 0}
    assert families_by_name["Smart"]["rules"]["refund"] == {"allowed": False, "feeFrom": 0}
    assert families_by_name["Smart"]["rules"]["change"]["allowed"] is True
    assert families_by_name["Smart"]["rules"]["change"]["feeFrom"] > 0
    assert families_by_name["Flex"]["rules"]["refund"]["allowed"] is True
    assert families_by_name["Flex"]["rules"]["refund"]["feeFrom"] > 0
    assert families_by_name["Premium Flex"]["rules"]["refund"] == {
        "allowed": True,
        "feeFrom": 0,
    }
    assert families_by_name["Premium Flex"]["rules"]["change"] == {
        "allowed": True,
        "feeFrom": 0,
    }
    current = next(f for f in families if f["fareName"] == itinerary["fareName"])
    assert current["price"] == itinerary["price"]
    assert current["totalPrice"] == itinerary["totalPrice"]
    assert [f["price"]["amount"] for f in families] == sorted(
        f["price"]["amount"] for f in families
    )

    fares_res = client.get(f"/api/flights/search/sessions/{sid}/itineraries/{iid}/fares")
    assert fares_res.status_code == 200
    assert fares_res.headers["cache-control"] == "no-store"
    fares = fares_res.json()["data"]
    assert set(fares) == {"itineraryId", "fareFamilies", "expiresAt"}
    assert fares["itineraryId"] == iid
    assert fares["expiresAt"] == search["expiresAt"]
    assert fares["fareFamilies"] == families

    flex = next(f for f in families if f["fareName"] == "Flex")
    rules_res = client.get(f"/api/flights/search/sessions/{sid}/fares/{flex['fareId']}/rules")
    assert rules_res.status_code == 200
    rules = rules_res.json()["data"]
    assert set(rules) == {
        "fareId",
        "itineraryId",
        "fareBasis",
        "bookingCode",
        "cabin",
        "refundable",
        "changeable",
        "baggage",
        "penalties",
        "breakdown",
        "source",
        "expiresAt",
    }
    assert rules["fareId"] == flex["fareId"]
    assert rules["itineraryId"] == iid
    assert rules["fareBasis"] == flex["fareBasis"]
    assert rules["bookingCode"] == flex["bookingCode"]
    assert rules["refundable"] is True and rules["changeable"] is True
    assert rules["source"] == "mock"
    assert rules["expiresAt"] == search["expiresAt"]
    assert len(rules["baggage"]) == len(itinerary["segments"]) * 3
    assert {row["paxType"] for row in rules["baggage"]} == {"ADT", "CHD", "INF"}
    for row in rules["baggage"]:
        assert row["carryOnKg"] == flex["baggage"]["carryOnKg"]
        assert row["checkedKg"] == flex["baggage"]["checkedKg"]
    assert len(rules["penalties"]) == 6
    assert {(p["paxType"], p["type"]) for p in rules["penalties"]} == {
        ("ADT", "cancel"),
        ("ADT", "change"),
        ("CHD", "cancel"),
        ("CHD", "change"),
        ("INF", "cancel"),
        ("INF", "change"),
    }
    assert len(rules["breakdown"]) == 3
    assert sum(row["total"] for row in rules["breakdown"]) == flex["totalPrice"]["amount"]
    assert all(
        isinstance(row["beforeDeparture"], int) and row["beforeDeparture"] > 0
        for row in rules["penalties"]
    )
    assert all(isinstance(row["noShow"], int) and row["noShow"] > 0 for row in rules["penalties"])

    # Non-refundable / no-change rules report "not allowed" instead of full fare.
    saver = families_by_name["Saver"]
    saver_rules = client.get(
        f"/api/flights/search/sessions/{sid}/fares/{saver['fareId']}/rules"
    ).json()["data"]
    assert saver_rules["refundable"] is False and saver_rules["changeable"] is False
    assert len(saver_rules["penalties"]) == 6
    for row in saver_rules["penalties"]:
        assert row["beforeDeparture"] is None
        assert row["noShow"] is None

    revalidate_url = f"/api/flights/search/sessions/{sid}/fares/{flex['fareId']}/revalidate"
    same = client.post(revalidate_url, json={"expectedTotal": flex["totalPrice"]["amount"]})
    assert same.status_code == 200
    same_data = same.json()["data"]
    assert same_data["fareId"] == flex["fareId"]
    assert same_data["price"] == flex["price"]
    assert same_data["totalPrice"] == flex["totalPrice"]
    assert same_data["changed"] is False
    assert same_data["expiresAt"] == search["expiresAt"]

    changed = client.post(revalidate_url, json={"expectedTotal": flex["totalPrice"]["amount"] + 10})
    assert changed.json()["data"]["changed"] is True
    nested = client.post(
        revalidate_url, json={"expectedTotal": {"amount": flex["totalPrice"]["amount"]}}
    )
    assert nested.json()["data"]["changed"] is False
    empty = client.post(revalidate_url, json={})
    assert empty.json()["data"]["changed"] is False
    malformed = client.post(revalidate_url, json={"expectedTotal": "not-a-number"})
    assert malformed.status_code == 200
    assert malformed.json()["data"]["changed"] is False

    assert (
        client.get(f"/api/flights/search/sessions/{sid}/itineraries/nope/fares").status_code == 404
    )
    assert client.get(f"/api/flights/search/sessions/{sid}/fares/nope/rules").status_code == 404
    assert client.post(revalidate_url.replace(flex["fareId"], "nope"), json={}).status_code == 404


def test_calendar_endpoint_matches_search_prices_and_validates():
    client = mock_client()
    start = future_day(10)
    end = future_day(15)
    res = client.get(
        "/api/flights/calendar",
        params={
            "from": "DAC",
            "to": "CXB",
            "departStart": start.isoformat(),
            "departEnd": end.isoformat(),
            "adults": "1",
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert set(data) == {"from", "to", "currency", "days", "sampleData"}
    assert data["from"] == "DAC" and data["to"] == "CXB"
    assert data["currency"] == "BDT" and data["sampleData"] is True
    days = data["days"]
    assert len(days) == 6
    assert [day["date"] for day in days] == [
        (start + timedelta(days=offset)).isoformat() for offset in range(6)
    ]
    assert all(day["available"] is True and day["minTotal"] > 0 for day in days)

    # The per-day minimum equals the cheapest search on that date.
    first_date = start.isoformat()
    session = create_search_session(client, depart=first_date, adults=1)
    itineraries = session_itineraries(client, session["searchId"])
    cheapest = min(item["totalPrice"]["amount"] for item in itineraries)
    assert days[0]["minTotal"] == cheapest

    # Round trip combines outbound and return minima for the same night gap.
    rt = client.get(
        "/api/flights/calendar",
        params={
            "from": "DAC",
            "to": "CXB",
            "departStart": start.isoformat(),
            "departEnd": end.isoformat(),
            "tripType": "round_trip",
            "returnNights": "2",
            "adults": "1",
        },
    )
    assert rt.status_code == 200
    rt_days = rt.json()["data"]["days"]
    assert len(rt_days) == 6
    assert all(day["minTotal"] > 0 for day in rt_days)
    outbound = create_search_session(client, depart=first_date, adults=1)
    outbound_items = session_itineraries(client, outbound["searchId"])
    return_date = (start + timedelta(days=2)).isoformat()
    rt_session = create_search_session(
        client,
        tripType="round_trip",
        depart=first_date,
        **{"return": return_date},
    )
    rt_data = client.get(f"/api/flights/search/sessions/{rt_session['searchId']}").json()["data"]
    expected = min(i["totalPrice"]["amount"] for i in outbound_items) + min(
        i["totalPrice"]["amount"] for i in rt_data["return_itineraries"]
    )
    assert rt_days[0]["minTotal"] == expected

    # Student fares discount the same day.
    student = client.get(
        "/api/flights/calendar",
        params={
            "from": "DAC",
            "to": "CXB",
            "departStart": start.isoformat(),
            "departEnd": end.isoformat(),
            "fareType": "student",
        },
    )
    assert student.status_code == 200
    assert student.json()["data"]["days"][0]["minTotal"] < days[0]["minTotal"]

    bad_cases = [
        (
            {
                "from": "DAC",
                "to": "DAC",
                "departStart": start.isoformat(),
                "departEnd": end.isoformat(),
            },
            "different",
        ),
        (
            {
                "from": "DAC",
                "to": "CXB",
                "departStart": future_day(-1).isoformat(),
                "departEnd": end.isoformat(),
            },
            "past",
        ),
        (
            {
                "from": "DAC",
                "to": "CXB",
                "departStart": end.isoformat(),
                "departEnd": start.isoformat(),
            },
            "before",
        ),
        (
            {
                "from": "DAC",
                "to": "CXB",
                "departStart": start.isoformat(),
                "departEnd": (start + timedelta(days=63)).isoformat(),
            },
            "62 days",
        ),
        (
            {
                "from": "DAC",
                "to": "CXB",
                "departStart": start.isoformat(),
                "departEnd": end.isoformat(),
                "tripType": "multi_city",
            },
            "one-way or round-trip",
        ),
        (
            {
                "from": "DAC",
                "to": "CXB",
                "departStart": start.isoformat(),
                "departEnd": end.isoformat(),
                "adults": "0",
            },
            "Adults",
        ),
        (
            {
                "from": "DAC",
                "to": "CXB",
                "departStart": start.isoformat(),
                "departEnd": end.isoformat(),
                "fareType": "student",
                "children": "1",
            },
            "Student fares are not available",
        ),
        (
            {
                "from": "DAC",
                "to": "CXB",
                "departStart": start.isoformat(),
                "departEnd": end.isoformat(),
                "tripType": "round_trip",
                "returnNights": "61",
            },
            "Return nights",
        ),
        (
            {
                "from": "DAC",
                "to": "CXB",
                "departStart": "2026-02-31",
                "departEnd": end.isoformat(),
            },
            "valid date",
        ),
        (
            {
                "from": "XXX",
                "to": "CXB",
                "departStart": start.isoformat(),
                "departEnd": end.isoformat(),
            },
            "Unknown airport",
        ),
    ]
    for params, message in bad_cases:
        bad = client.get("/api/flights/calendar", params=params)
        assert bad.status_code == 422, params
        payload = bad.json()
        assert payload["error_code"] == "VALIDATION_FAILED"
        assert message.lower() in payload["message"].lower()


def test_legacy_search_fare_type_sort_paging_and_empty_inventory():
    client = mock_client()
    depart = future_day(30).isoformat()
    base = {
        "from": "DAC",
        "to": "CXB",
        "depart": depart,
        "tripType": "one_way",
        "adults": "2",
        "cabin": "economy",
    }
    regular = client.get("/api/flights/search", params=base).json()["data"]
    student = client.get("/api/flights/search", params={**base, "fareType": "student"}).json()[
        "data"
    ]
    assert student["query"]["fareType"] == "student"
    regular_by_id = {item["id"]: item for item in regular["itineraries"]}
    for item in student["itineraries"]:
        assert item["price"]["amount"] < regular_by_id[item["id"]]["price"]["amount"]

    paged = client.get(
        "/api/flights/search", params={**base, "page": "1", "limit": "4", "sortBy": "fastest"}
    ).json()["data"]
    assert len(paged["itineraries"]) == 4
    assert paged["totalCount"] == 10
    durations = [i["durationMinutes"] for i in paged["itineraries"]]
    assert durations == sorted(durations)

    for extra in (
        {"sortBy": "bogus"},
        {"page": "0"},
        {"limit": "51"},
        {"fareType": "luxury"},
        {"fareType": "student", "children": "1"},
    ):
        bad = client.get("/api/flights/search", params={**base, **extra})
        assert bad.status_code == 422
        assert bad.json()["error_code"] == "VALIDATION_FAILED"

    # Empty inventory returns a 200 empty session rather than 422.
    empty_res = client.get("/api/flights/search", params={**base, "preferredAirline": "ZZ"})
    assert empty_res.status_code == 200
    empty = empty_res.json()["data"]
    assert empty["status"] == "empty"
    assert empty["itineraries"] == []
    assert empty["return_itineraries"] == []
    assert empty["totalCount"] == 0
    assert empty["searchId"]


def test_engine_unit_helpers_for_criteria_legs_facets_and_sorts():
    depart = future_day(30).isoformat()
    later = future_day(33).isoformat()
    parsed = normalize_criteria(
        {
            "tripType": "round_trip",
            "legs": [
                {"origin": "dac", "destination": "cxb", "departureDate": depart},
                {"origin": "cxb", "destination": "dac", "departureDate": later},
            ],
            "preferredAirlines": [" ", "bg"],
            "currency": "usd",
        }
    )
    assert parsed["from"] == "DAC" and parsed["to"] == "CXB"
    assert parsed["returnDate"].isoformat() == later
    assert parsed["preferredAirline"] == "BG"
    assert parsed["currency"] == "USD"
    assert [leg["depart"].isoformat() for leg in parsed["legs"]] == [depart, later]

    one_way_legs = normalize_criteria(
        {"tripType": "one_way", "legs": [{"from": "DAC", "to": "DXB", "depart": depart}]}
    )
    assert one_way_legs["from"] == "DAC" and one_way_legs["to"] == "DXB"

    assert parse_leg_query_tokens([f"DAC,CXB,{depart}"]) == [
        {"from": "DAC", "to": "CXB", "depart": depart}
    ]
    with pytest.raises(SearchError, match="FROM,TO"):
        parse_leg_query_tokens(["DAC,CXB"])

    facets = compute_facets([])
    assert facets["price"] == {"min": 0, "max": 0}
    assert facets["stops"] == [] and facets["airlines"] == []
    assert {entry["count"] for entry in facets["departWindows"]} == {0}
    assert [entry["key"] for entry in facets["layover"]] == ["0-60", "60-120", "120+"]

    synthetic = [
        {
            "id": "b",
            "price": {"amount": 100},
            "durationMinutes": 120,
            "departure": {"at": "2027-01-01T10:00:00"},
            "stops": 0,
        },
        {
            "id": "a",
            "price": {"amount": 200},
            "durationMinutes": 60,
            "departure": {"at": "2027-01-01T08:00:00"},
            "stops": 0,
        },
        {
            "id": "c",
            "price": {"amount": 100},
            "durationMinutes": 90,
            "departure": {"at": "2027-01-01T09:00:00"},
            "stops": 0,
        },
    ]
    assert [i["id"] for i in sort_itineraries(synthetic, "cheapest")] == ["c", "b", "a"]
    assert [i["id"] for i in sort_itineraries(synthetic, "fastest")] == ["a", "c", "b"]
    assert [i["id"] for i in sort_itineraries(synthetic, "earliest")] == ["a", "c", "b"]
    assert [i["id"] for i in sort_itineraries(synthetic, "best")][0] == "a"


def _window_for(value: str) -> str:
    hour = datetime.fromisoformat(value).hour
    if hour < 6:
        return "00-06"
    if hour < 12:
        return "06-12"
    if hour < 18:
        return "12-18"
    return "18-24"


def _layover_key_for(item: dict) -> str:
    segments = item.get("segments") or []
    minutes = max((int(segment.get("layoverMinutes") or 0) for segment in segments), default=0)
    if minutes <= 60:
        return "0-60"
    if minutes <= 120:
        return "60-120"
    return "120+"


def _assert_facet_counts_match_filters(client, search_id: str) -> None:
    url = f"/api/flights/search/sessions/{search_id}"
    full_res = client.get(url)
    assert full_res.status_code == 200
    full = full_res.json()["data"]
    all_items = full["itineraries"] + full["return_itineraries"]
    assert all_items
    assert full["totalCount"] == len(all_items)
    facets = full["filters"]

    prices = [item["price"]["amount"] for item in all_items]
    assert facets["price"] == {"min": min(prices), "max": max(prices)}

    def fetch(params: dict) -> tuple[dict, list[dict]]:
        res = client.get(url, params=params)
        assert res.status_code == 200, res.text
        data = res.json()["data"]
        combined = data["itineraries"] + data["return_itineraries"]
        assert data["totalCount"] == len(combined)
        assert data["filters"] == facets
        return data, combined

    # Stops facet.
    for entry in facets["stops"]:
        data, combined = fetch({"stops": entry["value"]})
        expected = [item for item in all_items if item["stops"] == entry["value"]]
        assert entry["count"] == len(expected) == data["totalCount"] == len(combined)
        assert all(item["stops"] == entry["value"] for item in combined)

    # Airline facet (count + minPrice).
    for entry in facets["airlines"]:
        data, combined = fetch({"airlines": entry["code"]})
        expected = [item for item in all_items if item["airline"]["code"] == entry["code"]]
        assert entry["count"] == len(expected) == data["totalCount"] == len(combined)
        assert entry["minPrice"] == min(item["price"]["amount"] for item in expected)
        assert all(item["airline"]["code"] == entry["code"] for item in combined)

    # Departure / arrival window facets.
    for facet_key, field, param in (
        ("departWindows", "departure", "departWindow"),
        ("arrivalWindows", "arrival", "arrivalWindow"),
    ):
        assert [entry["key"] for entry in facets[facet_key]] == [
            "00-06",
            "06-12",
            "12-18",
            "18-24",
        ]
        for entry in facets[facet_key]:
            data, combined = fetch({param: entry["key"]})
            expected = [
                item for item in all_items if _window_for(item[field]["at"]) == entry["key"]
            ]
            assert entry["count"] == len(expected) == data["totalCount"] == len(combined)
            assert all(_window_for(item[field]["at"]) == entry["key"] for item in combined)

    # Refundable facet includes both booleans and matches the filter.
    assert [entry["value"] for entry in facets["refundable"]] == [False, True]
    for entry in facets["refundable"]:
        data, combined = fetch({"refundable": "1" if entry["value"] else "0"})
        expected = [item for item in all_items if bool(item["refundable"]) == entry["value"]]
        assert entry["count"] == len(expected) == data["totalCount"] == len(combined)
        assert all(bool(item["refundable"]) == entry["value"] for item in combined)

    # Baggage facet is cumulative (>= kg) to match the baggageMin filter.
    baggage_entries = facets["baggage"]
    assert [entry["kg"] for entry in baggage_entries] == sorted(
        {item["baggageKg"] for item in all_items}
    )
    assert [entry["count"] for entry in baggage_entries] == sorted(
        (entry["count"] for entry in baggage_entries), reverse=True
    )
    for entry in baggage_entries:
        expected = [item for item in all_items if item["baggageKg"] >= entry["kg"]]
        assert entry["count"] == len(expected)
        data, combined = fetch({"baggageMin": entry["kg"]})
        assert data["totalCount"] == entry["count"] == len(combined)
        assert all(item["baggageKg"] >= entry["kg"] for item in combined)

    # Layover facet excludes non-stops, and applying it excludes direct flights.
    assert [entry["key"] for entry in facets["layover"]] == ["0-60", "60-120", "120+"]
    stopped = [item for item in all_items if item["stops"] > 0]
    non_stops = [item for item in all_items if item["stops"] == 0]
    assert stopped and non_stops
    assert sum(entry["count"] for entry in facets["layover"]) == len(stopped)
    for entry in facets["layover"]:
        expected = [item for item in stopped if _layover_key_for(item) == entry["key"]]
        assert entry["count"] == len(expected)
        data, combined = fetch({"layover": entry["key"]})
        assert data["totalCount"] == entry["count"] == len(combined)
        assert all(item["stops"] > 0 for item in combined)
        assert all(_layover_key_for(item) == entry["key"] for item in combined)

    # Aircraft facet.
    for entry in facets["aircraft"]:
        data, combined = fetch({"aircraft": entry["code"]})
        expected = [
            item
            for item in all_items
            if (item.get("segments") or [{}])[0].get("aircraft") == entry["code"]
        ]
        assert entry["count"] == len(expected) == data["totalCount"] == len(combined)
        assert all(item["segments"][0]["aircraft"] == entry["code"] for item in combined)


def test_master_catalog_airports_accepted_and_generate_sample_itineraries():
    depart = future_day(30).isoformat()
    for airport in catalog_data.AIRPORTS:
        if airport["code"] == "DAC":
            continue
        parsed = normalize_criteria(
            {
                "tripType": "one_way",
                "from": "dac",
                "to": airport["code"].lower(),
                "depart": depart,
            }
        )
        assert parsed["from"] == "DAC" and parsed["to"] == airport["code"]
    with pytest.raises(SearchError, match="Unknown airport"):
        normalize_criteria({"tripType": "one_way", "from": "DAC", "to": "ZZZ", "depart": depart})
    with pytest.raises(SearchError, match="3-letter"):
        normalize_criteria({"tripType": "one_way", "from": "DAC", "to": "DW", "depart": depart})

    client = mock_client()
    one = create_search_session(client, to="DWC")
    assert one["criteria"]["from"] == "DAC" and one["criteria"]["to"] == "DWC"
    one_data = client.get(f"/api/flights/search/sessions/{one['searchId']}").json()["data"]
    assert one_data["sampleData"] is True
    assert one_data["return_itineraries"] == []
    assert len(one_data["itineraries"]) == 12
    assert one_data["totalCount"] == 12
    items = one_data["itineraries"]
    assert [item["price"]["amount"] for item in items] == sorted(
        item["price"]["amount"] for item in items
    )
    origin_tz = ZoneInfo("Asia/Dhaka")
    dest_tz = ZoneInfo("Asia/Dubai")
    base_minutes = max(45, round(_master_distance_nm("DAC", "DWC") / 450 * 60 + 35))
    airline_codes = {airline["code"] for airline in AIRLINES}
    master_codes = {airport["code"] for airport in catalog_data.AIRPORTS}
    for item in items:
        assert item["departure"]["airport"] == "DAC"
        assert item["arrival"]["airport"] == "DWC"
        assert item["departure"]["city"] == "Dhaka"
        assert item["arrival"]["city"] == "Dubai"
        assert item["airline"]["code"] in airline_codes
        assert item["stops"] == len(item["stopAirports"]) <= 1
        assert item["durationMinutes"] >= base_minutes
        dep = datetime.fromisoformat(item["departure"]["at"]).replace(tzinfo=origin_tz)
        arr = datetime.fromisoformat(item["arrival"]["at"]).replace(tzinfo=dest_tz)
        assert arr.astimezone(UTC) > dep.astimezone(UTC)
        assert arr.astimezone(UTC) - dep.astimezone(UTC) == timedelta(
            minutes=item["durationMinutes"]
        )
        for stop in item["stopAirports"]:
            assert stop not in {"DAC", "DWC"}
            assert stop in master_codes
        assert len(item["fareFamilies"]) == 4
        assert {family["fareName"] for family in item["fareFamilies"]} == {
            "Saver",
            "Smart",
            "Flex",
            "Premium Flex",
        }
        assert all(family["expiresAt"] == one_data["expiresAt"] for family in item["fareFamilies"])
        assert item["segments"]
        assert item["segments"][0]["from"] == "DAC"
        assert item["segments"][-1]["to"] == "DWC"

    return_date = future_day(37).isoformat()
    rt = create_search_session(
        client,
        **{"from": "DWC", "to": "HND", "tripType": "round_trip", "return": return_date},
    )
    assert rt["criteria"]["from"] == "DWC" and rt["criteria"]["to"] == "HND"
    rt_url = f"/api/flights/search/sessions/{rt['searchId']}"
    rt_data = client.get(rt_url).json()["data"]
    assert rt_data["sampleData"] is True
    assert len(rt_data["itineraries"]) == 12
    assert len(rt_data["return_itineraries"]) == 8
    assert rt_data["totalCount"] == 20
    assert all(
        item["departure"]["airport"] == "HND" and item["arrival"]["airport"] == "DWC"
        for item in rt_data["return_itineraries"]
    )
    assert sum(entry["count"] for entry in rt_data["filters"]["airlines"]) == 20

    rt_again = create_search_session(
        client,
        **{"from": "DWC", "to": "HND", "tripType": "round_trip", "return": return_date},
    )
    rt_data_again = client.get(f"/api/flights/search/sessions/{rt_again['searchId']}").json()[
        "data"
    ]
    assert [item["id"] for item in rt_data_again["itineraries"]] == [
        item["id"] for item in rt_data["itineraries"]
    ]
    assert [item["price"]["amount"] for item in rt_data_again["itineraries"]] == [
        item["price"]["amount"] for item in rt_data["itineraries"]
    ]
    assert [item["id"] for item in rt_data_again["return_itineraries"]] == [
        item["id"] for item in rt_data["return_itineraries"]
    ]

    # Calendar uses the same master-airport generator and per-day minima.
    start = future_day(10)
    end = future_day(12)
    cal_res = client.get(
        "/api/flights/calendar",
        params={
            "from": "DWC",
            "to": "HND",
            "departStart": start.isoformat(),
            "departEnd": end.isoformat(),
        },
    )
    assert cal_res.status_code == 200
    cal_data = cal_res.json()["data"]
    assert cal_data["from"] == "DWC" and cal_data["to"] == "HND"
    assert cal_data["sampleData"] is True
    assert [day["date"] for day in cal_data["days"]] == [
        (start + timedelta(days=offset)).isoformat() for offset in range(3)
    ]
    assert all(day["available"] is True and day["minTotal"] > 0 for day in cal_data["days"])
    day_search = create_search_session(
        client, **{"from": "DWC", "to": "HND", "depart": start.isoformat()}
    )
    day_items = client.get(f"/api/flights/search/sessions/{day_search['searchId']}").json()["data"][
        "itineraries"
    ]
    assert cal_data["days"][0]["minTotal"] == min(
        item["totalPrice"]["amount"] for item in day_items
    )

    unknown = client.post("/api/flights/search/sessions", json=criteria(to="ZZZ"))
    assert unknown.status_code == 422
    assert "Unknown airport" in unknown.json()["message"]
    bad_cal = client.get(
        "/api/flights/calendar",
        params={
            "from": "DWC",
            "to": "ZZZ",
            "departStart": start.isoformat(),
            "departEnd": end.isoformat(),
        },
    )
    assert bad_cal.status_code == 422
    assert "Unknown airport" in bad_cal.json()["message"]

    # Legacy search facade and multi-city legs share the same master validation.
    facade = client.get(
        "/api/flights/search",
        params={
            "from": "DWC",
            "to": "HND",
            "depart": depart,
            "tripType": "one_way",
            "adults": "1",
        },
    )
    assert facade.status_code == 200
    facade_data = facade.json()["data"]
    assert facade_data["sampleData"] is True
    assert len(facade_data["itineraries"]) == 12
    assert facade_data["itineraries"][0]["departure"]["airport"] == "DWC"
    assert facade_data["itineraries"][0]["arrival"]["airport"] == "HND"
    multi = create_search_session(
        client,
        tripType="multi_city",
        legs=[
            {"from": "DWC", "to": "HND", "depart": future_day(30).isoformat()},
            {"from": "HND", "to": "DWC", "depart": future_day(33).isoformat()},
        ],
    )
    multi_data = client.get(f"/api/flights/search/sessions/{multi['searchId']}").json()["data"]
    assert len(multi_data["legs"]) == 2
    assert all(len(leg["itineraries"]) == 12 for leg in multi_data["legs"])
    assert multi_data["totalCount"] == 24


def test_facet_counts_match_filtered_results_one_way_and_round_trip():
    client = mock_client()
    one = create_search_session(client, to="DWC")
    _assert_facet_counts_match_filters(client, one["searchId"])

    rt = create_search_session(
        client,
        to="BKK",
        tripType="round_trip",
        **{"return": future_day(37).isoformat()},
    )
    rt_data = client.get(f"/api/flights/search/sessions/{rt['searchId']}").json()["data"]
    assert len(rt_data["itineraries"]) == 12
    assert len(rt_data["return_itineraries"]) == 8
    assert rt_data["totalCount"] == 20
    _assert_facet_counts_match_filters(client, rt["searchId"])
