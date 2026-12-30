from __future__ import annotations

import re
import time

from helpers import (
    auth_headers,
    create_search_session,
    future_day,
    mock_client,
    passenger,
)

PNR_RE = re.compile(r"^UD[A-Z0-9]{6}$")


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def assert_error(res, status: int, code: str):
    assert res.status_code == status, res.text
    body = res.json()
    assert body["status"] is False
    assert body["status_code"] == status
    assert body["error_code"] == code
    assert body["request_id"] == res.headers["x-request-id"]
    return body


def session_details(client, **search_overrides):
    data = create_search_session(client, **search_overrides)
    sid = data["searchId"]
    res = client.get(f"/api/flights/search/sessions/{sid}")
    assert res.status_code == 200
    return sid, res.json()["data"]


def create_draft(
    client,
    headers,
    *,
    pax: int = 1,
    search_overrides: dict | None = None,
    extra: dict | None = None,
):
    search_overrides = search_overrides or {}
    sid, session = session_details(client, adults=pax, **search_overrides)
    itinerary = session["itineraries"][0]
    body: dict = {
        "searchId": sid,
        "itineraryId": itinerary["id"],
        "fareId": itinerary["fareFamilies"][0]["fareId"],
        "passengers": [passenger(index) for index in range(pax)],
        "contact": {
            "email": "agency@example.com",
            "mobile": "01712345678",
            "countryCode": "+880",
        },
    }
    if extra:
        body.update(extra)
    res = client.post("/api/bookings", json=body, headers=headers)
    assert res.status_code == 200, res.text
    return res.json()["data"], itinerary, sid


def test_booking_endpoints_require_bearer_auth():
    client = mock_client()
    checks = [
        ("post", "/api/bookings", {}),
        ("get", "/api/bookings", None),
        ("get", "/api/bookings/bkg_missing", None),
        ("patch", "/api/bookings/bkg_missing", {}),
        ("post", "/api/bookings/bkg_missing/passengers", {"passengers": []}),
        ("get", "/api/bookings/bkg_missing/add-ons", None),
        ("put", "/api/bookings/bkg_missing/add-ons", {"selections": []}),
        ("post", "/api/bookings/bkg_missing/payment", {"method": "card"}),
        ("get", "/api/bookings/bkg_missing/payment", None),
        ("post", "/api/bookings/bkg_missing/cancel", {}),
        ("get", "/api/bookings/bkg_missing/confirmation", None),
    ]
    with client:
        for method, path, payload in checks:
            call = getattr(client, method)
            res = call(path, json=payload) if payload is not None else call(path)
            assert_error(res, 401, "AUTH_REQUIRED")
            invalid = (
                call(path, json=payload, headers=bearer("demo_invalid"))
                if payload is not None
                else call(path, headers=bearer("demo_invalid"))
            )
            assert_error(invalid, 401, "AUTH_REQUIRED")


def test_create_draft_contract_pricing_and_idempotency():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        sid, session = session_details(client, adults=2, children=1)
        itinerary = session["itineraries"][1]
        fare = next(f for f in itinerary["fareFamilies"] if f["fareName"] == "Flex")
        pax = [
            passenger(0),
            passenger(1),
            passenger(2, pax_type="child", dateOfBirth="2018-05-01"),
        ]
        payload = {
            "searchId": sid,
            "itineraryId": itinerary["id"],
            "fareId": fare["fareId"],
            "passengers": pax,
            "contact": {
                "email": "  Agent@Example.COM ",
                "mobile": " +8801712345678 ",
                "countryCode": "+880",
            },
            "addOns": ["meal", "seat", "meal"],
            "idempotencyKey": "idem-draft-1",
        }
        res = client.post("/api/bookings", json=payload, headers=headers)
        assert res.status_code == 200
        assert res.headers["cache-control"] == "no-store"
        data = res.json()["data"]
        assert data["bookingId"].startswith("bkg_")
        assert data["status"] == "DRAFT"
        assert data["searchId"] == sid
        assert data["sampleData"] is True
        assert data["itinerary"]["id"] == itinerary["id"]
        assert data["itinerary"]["fareId"] == fare["fareId"]
        assert data["itinerary"]["fareName"] == "Flex"
        assert data["itinerary"]["refundable"] is True
        assert data["itinerary"]["legs"]
        assert len(data["passengers"]) == 3
        assert data["passengers"][0]["dateOfBirth"] == "1990-01-01"
        assert data["passengers"][2]["type"] == "child"
        assert data["contact"]["email"] == "agent@example.com"
        assert data["contact"]["mobile"] == "+8801712345678"
        assert [item["code"] for item in data["addOns"]] == ["meal", "seat"]
        price = data["price"]
        assert set(price) == {"base", "tax", "addOns", "fees", "discount", "total", "currency"}
        assert price["currency"] == "BDT"
        assert price["base"] + price["tax"] == fare["totalPrice"]["amount"]
        assert price["addOns"] == 800
        assert price["fees"] == 0 and price["discount"] == 0
        assert price["total"] == price["base"] + price["tax"] + 800
        assert data["holdExpiresAt"] and data["expiresAt"] == data["holdExpiresAt"]
        assert data["createdAt"] and data["updatedAt"]
        assert "payment" not in data and "confirmation" not in data

        # Same owner + same idempotency key returns the original draft unchanged.
        replay = client.post(
            "/api/bookings",
            json={**payload, "addOns": ["insurance"]},
            headers=headers,
        )
        assert replay.status_code == 200
        replay_data = replay.json()["data"]
        assert replay_data["bookingId"] == data["bookingId"]
        assert replay_data["addOns"] == data["addOns"]
        assert replay_data["price"] == data["price"]

        # A different owner with the same key gets a separate booking.
        other_headers, _ = auth_headers(client, email="second@example.com")
        other = client.post("/api/bookings", json=payload, headers=other_headers)
        assert other.status_code == 200
        assert other.json()["data"]["bookingId"] != data["bookingId"]

        fetched = client.get(f"/api/bookings/{data['bookingId']}", headers=headers)
        assert fetched.status_code == 200
        assert fetched.json()["data"]["bookingId"] == data["bookingId"]
        assert (
            client.get(f"/api/bookings/{data['bookingId']}", headers=other_headers).status_code
            == 404
        )


def test_create_draft_default_fare_and_optional_passengers():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        sid, session = session_details(client)
        itinerary = session["itineraries"][0]
        expected = next(
            f for f in itinerary["fareFamilies"] if f["fareName"] == itinerary["fareName"]
        )
        res = client.post(
            "/api/bookings",
            json={"searchId": sid, "itineraryId": itinerary["id"]},
            headers=headers,
        )
        assert res.status_code == 200
        data = res.json()["data"]
        assert data["status"] == "DRAFT"
        assert data["passengers"] == []
        assert data["addOns"] == []
        assert data["itinerary"]["fareId"] == expected["fareId"]
        assert data["price"]["base"] + data["price"]["tax"] == expected["totalPrice"]["amount"]
        assert data["price"]["total"] == expected["totalPrice"]["amount"]

        # Fare family name is accepted as an alias for its id.
        by_name = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": itinerary["id"],
                "fareId": "Flex",
            },
            headers=headers,
        )
        assert by_name.status_code == 200
        flex = next(f for f in itinerary["fareFamilies"] if f["fareName"] == "Flex")
        assert by_name.json()["data"]["itinerary"]["fareName"] == "Flex"
        assert (
            by_name.json()["data"]["price"]["base"] + by_name.json()["data"]["price"]["tax"]
            == flex["totalPrice"]["amount"]
        )

        # Invalid passenger count is rejected at creation.
        wrong = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": itinerary["id"],
                "passengers": [passenger(0), passenger(1)],
            },
            headers=headers,
        )
        assert_error(wrong, 422, "VALIDATION_FAILED")
        assert "1 traveller" in wrong.json()["message"]

        # Missing session is reported as expired; unknown itinerary/fare are 404/422.
        missing_session = client.post(
            "/api/bookings",
            json={"searchId": "missing", "itineraryId": itinerary["id"]},
            headers=headers,
        )
        assert_error(missing_session, 410, "SEARCH_EXPIRED")
        missing_itinerary = client.post(
            "/api/bookings",
            json={"searchId": sid, "itineraryId": "missing"},
            headers=headers,
        )
        assert_error(missing_itinerary, 404, "NOT_FOUND")
        bad_fare = client.post(
            "/api/bookings",
            json={"searchId": sid, "itineraryId": itinerary["id"], "fareId": "nope"},
            headers=headers,
        )
        assert_error(bad_fare, 422, "VALIDATION_FAILED")
        assert "unknown fare" in bad_fare.json()["message"].lower()

        bad_contact = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": itinerary["id"],
                "contact": {"email": "not-an-email"},
            },
            headers=headers,
        )
        assert_error(bad_contact, 422, "VALIDATION_FAILED")
        assert "contact.email" in bad_contact.json()["message"]

        bad_addon = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": itinerary["id"],
                "addOns": ["bogus"],
            },
            headers=headers,
        )
        assert_error(bad_addon, 422, "VALIDATION_FAILED")
        assert "unknown add-on" in bad_addon.json()["message"].lower()

        for bad_passenger in (
            {"dateOfBirth": "not-a-date"},
            {"title": "XX"},
            {"type": "senior"},
            {"firstName": "   "},
            {"gender": "Z"},
            {"nationality": "BDD"},
        ):
            res_bad = client.post(
                "/api/bookings",
                json={
                    "searchId": sid,
                    "itineraryId": itinerary["id"],
                    "passengers": [passenger(0, **bad_passenger)],
                },
                headers=headers,
            )
            assert_error(res_bad, 422, "VALIDATION_FAILED")

        for bad_body in (
            {"itineraryId": itinerary["id"]},
            {"searchId": " ", "itineraryId": itinerary["id"]},
            {"searchId": sid, "itineraryId": " "},
        ):
            assert_error(
                client.post("/api/bookings", json=bad_body, headers=headers),
                422,
                "VALIDATION_FAILED",
            )


def round_trip_session_details(client, **search_overrides):
    overrides: dict = {
        "tripType": "round_trip",
        "return": future_day(34).isoformat(),
    }
    overrides.update(search_overrides)
    return session_details(client, **overrides)


def test_round_trip_booking_pricing_snapshots_and_confirmation():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        sid, session = round_trip_session_details(client, adults=1)
        outbound = session["itineraries"][0]
        returning = session["return_itineraries"][0]
        out_fare = next(f for f in outbound["fareFamilies"] if f["fareName"] == "Smart")
        ret_fare = next(f for f in returning["fareFamilies"] if f["fareName"] == "Smart")
        assert outbound["baggageKg"] == 20 and outbound["refundable"] is False
        assert out_fare["baggage"]["checkedKg"] == 25 and out_fare["refundable"] is False
        assert ret_fare["baggage"]["checkedKg"] == 25 and ret_fare["refundable"] is False

        payload = {
            "searchId": sid,
            "itineraryId": outbound["id"],
            "fareId": out_fare["fareId"],
            "returnItineraryId": returning["id"],
            "returnFareId": ret_fare["fareId"],
            "passengers": [passenger(0)],
            "addOns": ["meal", "seat"],
            "contact": {
                "email": "agency@example.com",
                "mobile": "01712345678",
                "countryCode": "+880",
            },
        }
        res = client.post("/api/bookings", json=payload, headers=headers)
        assert res.status_code == 200, res.text
        data = res.json()["data"]
        assert data["status"] == "DRAFT"
        assert data["returnFareId"] == ret_fare["fareId"]

        outbound_snapshot = data["itinerary"]
        assert outbound_snapshot["id"] == outbound["id"]
        assert outbound_snapshot["fareId"] == out_fare["fareId"]
        assert outbound_snapshot["fareName"] == out_fare["brandName"] == "Smart"
        assert outbound_snapshot["brandName"] == "Smart"
        assert outbound_snapshot["refundable"] is False
        assert outbound_snapshot["baggageKg"] == 25
        assert outbound_snapshot["baggage"] == out_fare["baggage"]
        assert outbound_snapshot["price"] == out_fare["price"]
        assert outbound_snapshot["totalPrice"] == out_fare["totalPrice"]
        assert outbound_snapshot["fareBreakdown"] == out_fare["fareBreakdown"]
        assert outbound_snapshot["legs"]

        return_snapshot = data["returnItinerary"]
        assert return_snapshot["id"] == returning["id"]
        assert return_snapshot["fareId"] == ret_fare["fareId"]
        assert return_snapshot["fareName"] == ret_fare["brandName"] == "Smart"
        assert return_snapshot["brandName"] == "Smart"
        assert return_snapshot["refundable"] is False
        assert return_snapshot["baggageKg"] == 25
        assert return_snapshot["baggage"] == ret_fare["baggage"]
        assert return_snapshot["price"] == ret_fare["price"]
        assert return_snapshot["totalPrice"] == ret_fare["totalPrice"]
        assert return_snapshot["fareBreakdown"] == ret_fare["fareBreakdown"]
        assert return_snapshot["legs"]

        fare_total = out_fare["totalPrice"]["amount"] + ret_fare["totalPrice"]["amount"]
        price = data["price"]
        assert set(price) == {"base", "tax", "addOns", "fees", "discount", "total", "currency"}
        assert price["base"] + price["tax"] == fare_total
        assert price["addOns"] == 800
        assert price["total"] == fare_total + 800

        # Add-on changes keep both legs in the fare base/tax and total.
        booking_id = data["bookingId"]
        updated = client.put(
            f"/api/bookings/{booking_id}/add-ons",
            json={"selections": [{"code": "insurance"}]},
            headers=headers,
        )
        assert updated.status_code == 200
        updated_price = updated.json()["data"]["price"]
        assert updated_price["base"] + updated_price["tax"] == fare_total
        assert updated_price["addOns"] == 700
        assert updated_price["total"] == fare_total + 700

        paid = client.post(
            f"/api/bookings/{booking_id}/payment", json={"method": "card"}, headers=headers
        )
        assert paid.status_code == 200
        booking = paid.json()["data"]["booking"]
        confirmation = booking["confirmation"]
        assert PNR_RE.fullmatch(confirmation["pnr"])
        assert confirmation["ticketNumbers"] == []
        assert confirmation["itinerary"]["id"] == outbound["id"]
        assert confirmation["itinerary"]["fareId"] == out_fare["fareId"]
        assert confirmation["itinerary"]["baggageKg"] == 25
        assert confirmation["returnItinerary"] == return_snapshot
        assert confirmation["returnItinerary"]["id"] == returning["id"]
        assert confirmation["returnItinerary"]["fareId"] == ret_fare["fareId"]
        assert confirmation["returnItinerary"]["fareName"] == "Smart"
        assert confirmation["returnItinerary"]["baggageKg"] == 25
        assert confirmation["returnItinerary"]["refundable"] is False
        assert confirmation["invoice"]["total"] == fare_total + 700
        assert confirmation["invoice"]["currency"] == "BDT"

        fetched = client.get(f"/api/bookings/{booking_id}/confirmation", headers=headers)
        assert fetched.status_code == 200
        assert fetched.json()["data"]["returnItinerary"] == return_snapshot


def test_round_trip_default_fares_and_return_validation_errors():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        sid, session = round_trip_session_details(client)
        outbound = session["itineraries"][0]
        returning = session["return_itineraries"][0]
        out_default = next(
            f for f in outbound["fareFamilies"] if f["fareName"] == outbound["fareName"]
        )
        ret_default = next(
            f for f in returning["fareFamilies"] if f["fareName"] == returning["fareName"]
        )

        res = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": outbound["id"],
                "returnItineraryId": returning["id"],
            },
            headers=headers,
        )
        assert res.status_code == 200, res.text
        data = res.json()["data"]
        assert data["itinerary"]["fareId"] == out_default["fareId"]
        assert data["returnItinerary"]["fareId"] == ret_default["fareId"]
        assert data["returnItinerary"]["fareName"] == ret_default["fareName"]
        assert data["returnItinerary"]["baggageKg"] == ret_default["baggage"]["checkedKg"]
        expected = out_default["totalPrice"]["amount"] + ret_default["totalPrice"]["amount"]
        assert data["price"]["base"] + data["price"]["tax"] == expected
        assert data["price"]["total"] == expected

        missing = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": outbound["id"],
                "returnItineraryId": "missing-return",
            },
            headers=headers,
        )
        body = assert_error(missing, 422, "VALIDATION_FAILED")
        assert "return itinerary" in body["message"].lower()

        bad_return_fare = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": outbound["id"],
                "returnItineraryId": returning["id"],
                "returnFareId": "nope",
            },
            headers=headers,
        )
        body = assert_error(bad_return_fare, 422, "VALIDATION_FAILED")
        assert "unknown fare" in body["message"].lower()

        fare_without_itinerary = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": outbound["id"],
                "returnFareId": ret_default["fareId"],
            },
            headers=headers,
        )
        assert_error(fare_without_itinerary, 422, "VALIDATION_FAILED")

        # Return ids on a one-way session are rejected with a clear message.
        one_sid, one_session = session_details(client)
        one_itinerary = one_session["itineraries"][0]
        one_default = next(
            f for f in one_itinerary["fareFamilies"] if f["fareName"] == one_itinerary["fareName"]
        )
        one_way_return = client.post(
            "/api/bookings",
            json={
                "searchId": one_sid,
                "itineraryId": one_itinerary["id"],
                "returnItineraryId": one_itinerary["id"],
            },
            headers=headers,
        )
        body = assert_error(one_way_return, 422, "VALIDATION_FAILED")
        assert "round-trip" in body["message"].lower()

        # One-way bookings remain unchanged and have no return fields.
        one_way = client.post(
            "/api/bookings",
            json={"searchId": one_sid, "itineraryId": one_itinerary["id"]},
            headers=headers,
        )
        assert one_way.status_code == 200
        one_data = one_way.json()["data"]
        assert "returnItinerary" not in one_data
        assert "returnFareId" not in one_data
        assert one_data["itinerary"]["fareId"] == one_default["fareId"]
        assert one_data["price"]["total"] == one_default["totalPrice"]["amount"]


def test_create_draft_accepts_contract_legs_payload_and_rejects_multi_city():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        sid, session = session_details(client, adults=1, children=1)
        itinerary = session["itineraries"][0]
        fare = next(
            (
                family
                for family in itinerary["fareFamilies"]
                if family["fareName"] != itinerary["fareName"]
            ),
            itinerary["fareFamilies"][0],
        )
        payload = {
            "searchId": sid,
            "legs": [
                {
                    "legIndex": 0,
                    "itineraryId": itinerary["id"],
                    "fareId": fare["fareId"],
                }
            ],
            "passengers": [
                passenger(0),
                passenger(1, pax_type="child", dateOfBirth="2018-05-01"),
            ],
            "contact": {
                "email": "agency@example.com",
                "mobile": "01712345678",
                "countryCode": "+880",
            },
        }
        res = client.post("/api/bookings", json=payload, headers=headers)
        assert res.status_code == 200, res.text
        data = res.json()["data"]
        assert data["itinerary"]["id"] == itinerary["id"]
        assert data["itinerary"]["fareId"] == fare["fareId"]
        assert data["itinerary"]["fareName"] == fare["fareName"]
        assert [row["type"] for row in data["passengers"]] == ["adult", "child"]

        # A single leg without fareId falls back to the itinerary default fare.
        default_res = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "legs": [{"legIndex": 0, "itineraryId": itinerary["id"]}],
            },
            headers=headers,
        )
        assert default_res.status_code == 200, default_res.text
        expected = next(
            family
            for family in itinerary["fareFamilies"]
            if family["fareName"] == itinerary["fareName"]
        )
        assert default_res.json()["data"]["itinerary"]["fareId"] == expected["fareId"]

        multi = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "legs": [
                    {"legIndex": 0, "itineraryId": itinerary["id"], "fareId": fare["fareId"]},
                    {"legIndex": 1, "itineraryId": itinerary["id"], "fareId": fare["fareId"]},
                ],
            },
            headers=headers,
        )
        multi_body = assert_error(multi, 422, "VALIDATION_FAILED")
        assert multi_body["message"] == "Multi-city booking is not supported yet."

        empty_legs = client.post(
            "/api/bookings",
            json={"searchId": sid, "legs": []},
            headers=headers,
        )
        assert_error(empty_legs, 422, "VALIDATION_FAILED")
        bad_leg = client.post(
            "/api/bookings",
            json={"searchId": sid, "legs": [{"legIndex": 0}]},
            headers=headers,
        )
        assert_error(bad_leg, 422, "VALIDATION_FAILED")


def test_passenger_types_must_match_search_criteria():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        sid, session = session_details(client, adults=1, children=1)
        itinerary = session["itineraries"][0]
        wrong = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": itinerary["id"],
                "passengers": [passenger(0), passenger(1)],
            },
            headers=headers,
        )
        body = assert_error(wrong, 422, "VALIDATION_FAILED")
        assert "Passenger types must match the search" in body["message"]
        assert "1 adult, 1 child, 0 infants" in body["message"]

        # A child cannot stand in for an adult when the total still matches.
        sid2, session2 = session_details(client, adults=2)
        itinerary2 = session2["itineraries"][0]
        wrong2 = client.post(
            "/api/bookings",
            json={
                "searchId": sid2,
                "itineraryId": itinerary2["id"],
                "passengers": [
                    passenger(0),
                    passenger(1, pax_type="child", dateOfBirth="2018-05-01"),
                ],
            },
            headers=headers,
        )
        body2 = assert_error(wrong2, 422, "VALIDATION_FAILED")
        assert "2 adults, 0 children, 0 infants" in body2["message"]

        # Total-count errors keep the existing message.
        sid3, session3 = session_details(client, adults=1)
        itinerary3 = session3["itineraries"][0]
        too_many = client.post(
            "/api/bookings",
            json={
                "searchId": sid3,
                "itineraryId": itinerary3["id"],
                "passengers": [passenger(0), passenger(1)],
            },
            headers=headers,
        )
        body3 = assert_error(too_many, 422, "VALIDATION_FAILED")
        assert "1 traveller" in body3["message"]

        # Replacing passengers enforces the per-type breakdown as well.
        draft, _, _ = create_draft(client, headers, pax=2)
        replaced = client.post(
            f"/api/bookings/{draft['bookingId']}/passengers",
            json={
                "passengers": [
                    passenger(0),
                    passenger(1, pax_type="child", dateOfBirth="2018-05-01"),
                ]
            },
            headers=headers,
        )
        body4 = assert_error(replaced, 422, "VALIDATION_FAILED")
        assert "Passenger types must match the search" in body4["message"]
        assert "2 adults, 0 children, 0 infants" in body4["message"]


def test_passengers_and_addons_mutation_flow():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        sid, session = session_details(client)
        itinerary = session["itineraries"][0]
        created = client.post(
            "/api/bookings",
            json={"searchId": sid, "itineraryId": itinerary["id"]},
            headers=headers,
        )
        booking_id = created.json()["data"]["bookingId"]
        base_price = created.json()["data"]["price"]
        url = f"/api/bookings/{booking_id}"

        # Replace passengers: normalisation, extra keys and count validation.
        wrong = client.post(f"{url}/passengers", json={"passengers": []}, headers=headers)
        assert_error(wrong, 422, "VALIDATION_FAILED")
        assert "1 traveller" in wrong.json()["message"]

        replaced = client.post(
            f"{url}/passengers",
            json={
                "passengers": [
                    passenger(
                        0,
                        type="ADULT",
                        title="dr",
                        firstName="  Ayesha ",
                        lastName=" Karim ",
                        gender="female",
                        nationality="bd",
                        extraField="kept",
                    )
                ]
            },
            headers=headers,
        )
        assert replaced.status_code == 200
        data = replaced.json()["data"]
        assert set(data) == {"passengers", "price"}
        pax = data["passengers"][0]
        assert pax["type"] == "adult"
        assert pax["title"] == "DR"
        assert pax["firstName"] == "Ayesha" and pax["lastName"] == "Karim"
        assert pax["gender"] == "F"
        assert pax["nationality"] == "BD"
        assert pax["extraField"] == "kept"
        assert data["price"] == base_price

        for bad in (
            [passenger(0, dateOfBirth="1990-02-30")],
            [passenger(0, title="XX")],
        ):
            res = client.post(f"{url}/passengers", json={"passengers": bad}, headers=headers)
            assert_error(res, 422, "VALIDATION_FAILED")

        # Ancillary catalogue.
        catalog = client.get(f"{url}/add-ons", headers=headers)
        assert catalog.status_code == 200
        items = catalog.json()["data"]["items"]
        assert [item["code"] for item in items] == [
            "extra_baggage",
            "meal",
            "seat",
            "insurance",
        ]
        assert all(set(item) == {"code", "type", "label", "price", "currency"} for item in items)
        assert catalog.json()["data"]["currency"] == "BDT"

        selected = client.put(
            f"{url}/add-ons",
            json={
                "selections": [
                    {"code": "meal", "passengerIndex": 0},
                    {"code": "insurance"},
                    {"code": "meal", "passengerIndex": 0},
                ]
            },
            headers=headers,
        )
        assert selected.status_code == 200
        selected_data = selected.json()["data"]
        assert [item["code"] for item in selected_data["addOns"]] == ["meal", "insurance"]
        assert selected_data["price"]["addOns"] == 1150
        assert selected_data["price"]["total"] == base_price["total"] + 1150

        for selection in (
            [{"code": "bogus"}],
            [{"code": "meal", "passengerIndex": 5}],
            [{"code": "meal", "passengerIndex": -1}],
        ):
            bad = client.put(f"{url}/add-ons", json={"selections": selection}, headers=headers)
            assert_error(bad, 422, "VALIDATION_FAILED")

        cleared = client.put(f"{url}/add-ons", json={"selections": []}, headers=headers)
        assert cleared.status_code == 200
        assert cleared.json()["data"]["addOns"] == []
        assert cleared.json()["data"]["price"]["addOns"] == 0
        assert cleared.json()["data"]["price"]["total"] == base_price["total"]

        # PATCH contact, add-ons and fare selection.
        patched = client.patch(
            f"{url}",
            json={"contact": {"email": " New@Example.COM ", "mobile": " 017 "}},
            headers=headers,
        )
        assert patched.status_code == 200
        assert patched.json()["data"]["contact"]["email"] == "new@example.com"
        assert patched.json()["data"]["contact"]["mobile"] == "017"

        patch_addons = client.patch(f"{url}", json={"addOns": ["seat"]}, headers=headers)
        assert patch_addons.status_code == 200
        assert [item["code"] for item in patch_addons.json()["data"]["addOns"]] == ["seat"]
        assert patch_addons.json()["data"]["price"]["addOns"] == 350

        flex = next(f for f in itinerary["fareFamilies"] if f["fareName"] == "Flex")
        fare_patch = client.patch(f"{url}", json={"fareId": flex["fareId"]}, headers=headers)
        assert fare_patch.status_code == 200
        fare_data = fare_patch.json()["data"]
        assert fare_data["itinerary"]["fareId"] == flex["fareId"]
        assert fare_data["itinerary"]["fareName"] == "Flex"
        assert fare_data["itinerary"]["refundable"] is True
        assert (
            fare_data["price"]["base"] + fare_data["price"]["tax"] == flex["totalPrice"]["amount"]
        )
        assert fare_data["price"]["total"] == flex["totalPrice"]["amount"] + 350

        empty_patch = client.patch(f"{url}", json={}, headers=headers)
        assert empty_patch.status_code == 200
        assert empty_patch.json()["data"]["bookingId"] == booking_id

        assert_error(
            client.patch(f"{url}", json={"fareId": "nope"}, headers=headers),
            422,
            "VALIDATION_FAILED",
        )
        assert_error(
            client.patch(f"{url}", json={"contact": {"email": "bad"}}, headers=headers),
            422,
            "VALIDATION_FAILED",
        )
        assert_error(
            client.patch("/api/bookings/bkg_missing", json={}, headers=headers),
            404,
            "NOT_FOUND",
        )


def test_payment_confirmation_flow():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        draft, itinerary, _ = create_draft(
            client,
            headers,
            pax=2,
            extra={"addOns": ["meal"]},
        )
        booking_id = draft["bookingId"]
        url = f"/api/bookings/{booking_id}"

        assert_error(client.get(f"{url}/payment", headers=headers), 404, "NOT_FOUND")
        confirm_early = client.get(f"{url}/confirmation", headers=headers)
        assert_error(confirm_early, 409, "NOT_CONFIRMED")
        assert "paid" in confirm_early.json()["message"].lower()

        for payload in ({"method": "bitcoin"}, {}, {"method": 3}):
            assert_error(
                client.post(f"{url}/payment", json=payload, headers=headers),
                422,
                "VALIDATION_FAILED",
            )

        paid = client.post(f"{url}/payment", json={"method": "BKASH"}, headers=headers)
        assert paid.status_code == 200
        body = paid.json()["data"]
        assert set(body) == {"payment", "booking"}
        payment = body["payment"]
        booking = body["booking"]
        assert payment["paymentId"].startswith("pay_")
        assert payment["bookingId"] == booking_id
        assert payment["status"] == "PAID"
        assert payment["method"] == "bkash"
        assert payment["amount"] == draft["price"]["total"]
        assert payment["currency"] == "BDT"
        assert payment["expiresAt"]
        assert booking["status"] == "CONFIRMED"
        assert booking["payment"] == payment
        confirmation = booking["confirmation"]
        assert PNR_RE.fullmatch(confirmation["pnr"])
        assert confirmation["ticketNumbers"] == []
        assert confirmation["baggage"] == []
        invoice = confirmation["invoice"]
        assert set(invoice) == {"id", "number", "issuedAt", "total", "currency"}
        assert invoice["id"].startswith("inv_")
        assert invoice["number"].startswith("UD-INV-")
        assert invoice["total"] == draft["price"]["total"]
        assert invoice["currency"] == "BDT"
        assert confirmation["itinerary"]["id"] == itinerary["id"]
        assert len(confirmation["passengers"]) == 2

        fetched_payment = client.get(f"{url}/payment", headers=headers)
        assert fetched_payment.status_code == 200
        assert fetched_payment.json()["data"] == payment
        fetched_confirmation = client.get(f"{url}/confirmation", headers=headers)
        assert fetched_confirmation.status_code == 200
        assert fetched_confirmation.json()["data"] == confirmation
        assert client.get(url, headers=headers).json()["data"]["status"] == "CONFIRMED"

        # Confirmed bookings are immutable and cannot be paid/cancelled again.
        assert_error(
            client.post(f"{url}/payment", json={"method": "card"}, headers=headers),
            409,
            "CONFLICT",
        )
        assert_error(
            client.patch(url, json={"contact": {"email": "x@example.com"}}, headers=headers),
            409,
            "CONFLICT",
        )
        assert_error(
            client.post(
                f"{url}/passengers",
                json={"passengers": [passenger(0), passenger(1)]},
                headers=headers,
            ),
            409,
            "CONFLICT",
        )
        assert_error(
            client.put(f"{url}/add-ons", json={"selections": []}, headers=headers),
            409,
            "CONFLICT",
        )
        assert_error(
            client.post(f"{url}/cancel", json={"reason": "late"}, headers=headers),
            409,
            "CONFLICT",
        )
        assert_error(
            client.post(
                "/api/bookings/bkg_missing/payment", json={"method": "card"}, headers=headers
            ),
            404,
            "NOT_FOUND",
        )


def test_cancel_flow_and_terminal_state():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        draft, _, _ = create_draft(client, headers)
        url = f"/api/bookings/{draft['bookingId']}"
        cancelled = client.post(
            f"{url}/cancel", json={"reason": "  plans changed  "}, headers=headers
        )
        assert cancelled.status_code == 200
        data = cancelled.json()["data"]
        assert data["status"] == "CANCELLED"
        assert data["cancellation"]["reason"] == "plans changed"
        assert data["cancellation"]["cancelledAt"]
        assert data["updatedAt"]

        assert_error(client.post(f"{url}/cancel", json={}, headers=headers), 409, "CONFLICT")
        assert_error(
            client.post(f"{url}/payment", json={"method": "card"}, headers=headers),
            409,
            "CONFLICT",
        )
        assert_error(
            client.patch(url, json={"contact": {"email": "x@example.com"}}, headers=headers),
            409,
            "CONFLICT",
        )
        assert_error(client.get(f"{url}/confirmation", headers=headers), 409, "NOT_CONFIRMED")

        # Cancel without a body is allowed and stores a null reason.
        second, _, _ = create_draft(client, headers)
        bare = client.post(f"/api/bookings/{second['bookingId']}/cancel", headers=headers)
        assert bare.status_code == 200
        assert bare.json()["data"]["status"] == "CANCELLED"
        assert bare.json()["data"]["cancellation"]["reason"] is None


def test_foreign_booking_is_hidden_as_404():
    client = mock_client()
    a_headers, _ = auth_headers(client, email="owner@example.com")
    b_headers, _ = auth_headers(client, email="intruder@example.com")
    with client:
        draft, _, _ = create_draft(client, a_headers)
        url = f"/api/bookings/{draft['bookingId']}"
        assert client.get(url, headers=a_headers).status_code == 200

        checks = [
            client.get(url, headers=b_headers),
            client.patch(url, json={"contact": {"email": "x@example.com"}}, headers=b_headers),
            client.post(
                f"{url}/passengers",
                json={"passengers": [passenger(0)]},
                headers=b_headers,
            ),
            client.get(f"{url}/add-ons", headers=b_headers),
            client.put(f"{url}/add-ons", json={"selections": []}, headers=b_headers),
            client.post(f"{url}/payment", json={"method": "card"}, headers=b_headers),
            client.get(f"{url}/payment", headers=b_headers),
            client.post(f"{url}/cancel", json={}, headers=b_headers),
            client.get(f"{url}/confirmation", headers=b_headers),
        ]
        for res in checks:
            assert_error(res, 404, "NOT_FOUND")
        listing = client.get("/api/bookings", headers=b_headers)
        assert listing.status_code == 200
        assert listing.json()["data"] == {"bookings": [], "total": 0}


def test_booking_hold_expiry_via_monkeypatch(monkeypatch):
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        first, _, _ = create_draft(client, headers)
        second, _, _ = create_draft(client, headers)
        store = client.app.state.booking_store
        assert store is not None

        # Fast-forward the booking store's clock past the 30 minute hold.
        future = time.time() + 3600
        monkeypatch.setattr(store, "_clock", lambda: future)
        assert store.sweep() >= 2

        expired = client.get(f"/api/bookings/{first['bookingId']}", headers=headers)
        assert expired.status_code == 200
        assert expired.json()["data"]["status"] == "EXPIRED"

        url = f"/api/bookings/{first['bookingId']}"
        assert_error(
            client.patch(url, json={"contact": {"email": "x@example.com"}}, headers=headers),
            410,
            "HOLD_EXPIRED",
        )
        assert_error(
            client.post(f"{url}/passengers", json={"passengers": [passenger(0)]}, headers=headers),
            410,
            "HOLD_EXPIRED",
        )
        assert_error(
            client.put(f"{url}/add-ons", json={"selections": []}, headers=headers),
            410,
            "HOLD_EXPIRED",
        )
        assert_error(
            client.post(f"{url}/payment", json={"method": "card"}, headers=headers),
            410,
            "HOLD_EXPIRED",
        )
        assert_error(
            client.post(f"{url}/cancel", json={}, headers=headers),
            410,
            "HOLD_EXPIRED",
        )
        assert_error(
            client.get(f"{url}/confirmation", headers=headers),
            409,
            "NOT_CONFIRMED",
        )
        assert_error(
            client.get(f"/api/bookings/{second['bookingId']}/payment", headers=headers),
            404,
            "NOT_FOUND",
        )
        listing = client.get("/api/bookings", headers=headers).json()["data"]
        assert listing["total"] == 2
        assert {row["status"] for row in listing["bookings"]} == {"EXPIRED"}


def test_booking_list_summaries_for_owner():
    client = mock_client()
    headers, _ = auth_headers(client)
    with client:
        draft, itinerary, sid = create_draft(client, headers, pax=2)
        second, _, _ = create_draft(client, headers)
        listing = client.get("/api/bookings", headers=headers)
        assert listing.status_code == 200
        data = listing.json()["data"]
        assert set(data) == {"bookings", "total"}
        assert data["total"] == 2
        rows = {row["bookingId"]: row for row in data["bookings"]}
        assert set(rows) == {draft["bookingId"], second["bookingId"]}
        row = rows[draft["bookingId"]]
        assert row["status"] == "DRAFT"
        assert row["searchId"] == sid
        assert row["route"] == {"from": "DAC", "to": "CXB"}
        assert row["departAt"] == itinerary["departure"]["at"]
        assert row["airline"] == {
            "code": itinerary["airline"]["code"],
            "name": itinerary["airline"]["name"],
        }
        assert row["total"] == {"amount": draft["price"]["total"], "currency": "BDT"}
        assert row["passengerCount"] == 2
        assert row["holdExpiresAt"] and row["createdAt"] and row["updatedAt"]
        assert "pnr" not in row

        paid_id = draft["bookingId"]
        client.post(
            f"/api/bookings/{paid_id}/payment",
            json={"method": "card"},
            headers=headers,
        )
        refreshed = client.get("/api/bookings", headers=headers).json()["data"]
        paid_row = next(r for r in refreshed["bookings"] if r["bookingId"] == paid_id)
        assert paid_row["status"] == "CONFIRMED"
        assert PNR_RE.fullmatch(paid_row["pnr"])
