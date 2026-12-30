from __future__ import annotations

import re

import httpx
import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from helpers import (
    SAMPLE_REGISTER,
    auth_headers,
    create_search_session,
    future_day,
    login,
    make_settings,
    mock_client,
    passenger,
    register_agency,
)

from app.config import Settings
from app.main import create_app
from app.routers import (
    account,
    auth,
    auth_ext,
    bookings,
    catalog,
    catalog_extra,
    content,
    flights,
    verticals,
)

_PUBLIC_CACHE = "public, max-age=300, stale-while-revalidate=600"
_SECRET_KEY_FRAGMENTS = ("password", "passwd", "salt", "hash", "otp", "token", "secret")


class _ExplodingTransport(httpx.AsyncBaseTransport):
    """Fail the test if any code path tries to send an upstream request."""

    def __init__(self) -> None:
        self.requests: list[httpx.Request] = []

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        raise AssertionError(f"unexpected outbound request: {request.url}")


def _walk_keys(value: object):
    if isinstance(value, dict):
        for key, item in value.items():
            yield str(key)
            yield from _walk_keys(item)
    elif isinstance(value, list):
        for item in value:
            yield from _walk_keys(item)


def _assert_no_secret_keys(payload: object, context: str) -> None:
    for key in _walk_keys(payload):
        lowered = key.lower()
        assert not any(fragment in lowered for fragment in _SECRET_KEY_FRAGMENTS), (
            f"{context}: unexpected sensitive key {key!r}"
        )


def test_included_router_routes_are_all_tagged_and_documented_in_openapi():
    routers = (
        auth.router,
        auth_ext.router,
        catalog.router,
        catalog_extra.router,
        flights.router,
        bookings.router,
        account.router,
        content.router,
        verticals.router,
    )
    schema = create_app(make_settings()).openapi()
    paths = schema["paths"]
    checked = 0
    for router in routers:
        assert router.tags, f"router {router.prefix} has no tags"
        for route in router.routes:
            assert isinstance(route, APIRoute), f"non-API route in {router.prefix}: {route}"
            assert route.path in paths, f"{route.path} is missing from OpenAPI"
            path_item = paths[route.path]
            for method in route.methods:
                assert method.lower() in path_item, f"{method} {route.path} is missing from OpenAPI"
                operation = path_item[method.lower()]
                tags = operation.get("tags") or []
                assert tags, f"{method} {route.path} has no OpenAPI tag"
                assert set(tags) == set(router.tags), (
                    f"{method} {route.path} tags {tags} differ from router tags {router.tags}"
                )
                responses = operation.get("responses") or {}
                assert responses, f"{method} {route.path} documents no responses"
                assert any(str(code).startswith("2") for code in responses), (
                    f"{method} {route.path} has no documented success response"
                )
                checked += 1
    assert checked >= 50

    # App-level routes are not in an included router, but must still be documented.
    for path in ("/api/health", "/api/meta"):
        assert path in paths
        assert paths[path]["get"]["responses"]


def test_success_and_error_response_envelopes_keep_consistent_keys():
    client = mock_client()
    with client:
        for path in (
            "/api/health",
            "/api/meta",
            "/api/catalog/airports",
            "/api/content/home",
            "/api/hotels",
        ):
            res = client.get(path)
            assert res.status_code == 200, path
            body = res.json()
            assert set(body) <= {"status", "status_code", "message", "data"}
            assert body["status"] is True
            assert body["status_code"] == 200
            assert isinstance(body["message"], str) and body["message"]
            assert "data" in body
            assert "error_code" not in body
            assert "request_id" not in body

        errors = [
            (client.get("/api/unknown-route"), 404, "NOT_FOUND"),
            (client.get("/api/account"), 401, "AUTH_REQUIRED"),
            (client.delete("/api/auth/login"), 405, "METHOD_NOT_ALLOWED"),
            (client.post("/api/auth/register", json={"email": "nope"}), 422, "VALIDATION_FAILED"),
        ]
        for res, status, code in errors:
            assert res.status_code == status
            body = res.json()
            assert set(body) == {"status", "status_code", "message", "error_code", "request_id"}
            assert body["status"] is False
            assert body["status_code"] == status
            assert body["error_code"] == code
            assert body["message"]
            assert body["request_id"] == res.headers["x-request-id"]


def test_request_id_header_rejects_unsafe_values_and_errors_echo_generated_id():
    client = mock_client()
    with client:
        for supplied in ("short", "bad id with spaces", "../../etc/passwd", "a" * 65, "<script>"):
            res = client.get("/api/health", headers={"X-Request-Id": supplied})
            rid = res.headers["x-request-id"]
            assert rid != supplied
            assert re.fullmatch(r"[0-9a-f]{32}", rid)

        res = client.get("/api/missing-route", headers={"X-Request-Id": "bad id"})
        assert res.status_code == 404
        body = res.json()
        assert re.fullmatch(r"[0-9a-f]{32}", res.headers["x-request-id"])
        assert body["request_id"] == res.headers["x-request-id"]
        assert body["request_id"] != "bad id"


def test_mock_mode_is_hermetic_across_auth_search_booking_and_account_flows(monkeypatch):
    outbound: list[httpx.Request] = []

    async def forbidden_send(self, request, *args, **kwargs):
        outbound.append(request)
        raise AssertionError("mock mode attempted an outbound provider request")

    monkeypatch.setattr(httpx.AsyncClient, "send", forbidden_send)
    transport = _ExplodingTransport()
    app = create_app(make_settings(flybooking_mode="mock"), transport=transport)
    client = TestClient(app)
    with client:
        register_agency(client)
        credentials = login(client)
        headers = {"Authorization": f"Bearer {credentials['access_token']}"}

        account_res = client.get("/api/account", headers=headers)
        assert account_res.status_code == 200
        updated = client.patch("/api/account", json={"firstName": "Mocked"}, headers=headers)
        assert updated.status_code == 200
        assert client.get("/api/auth/session", headers=headers).status_code == 200
        traveller = client.post(
            "/api/account/travellers",
            json={
                "type": "adult",
                "title": "MR",
                "firstName": "Mock",
                "lastName": "Traveller",
                "dateOfBirth": "1990-01-01",
            },
            headers=headers,
        )
        assert traveller.status_code == 200

        forgot = client.post("/api/auth/forgot-password", json={"email": "agency@example.com"})
        assert forgot.status_code == 200
        refreshed = client.post(
            "/api/auth/refresh", json={"refreshToken": credentials["refresh_token"]}
        )
        assert refreshed.status_code == 200

        search = create_search_session(client)
        search_id = search["searchId"]
        detail = client.get(f"/api/flights/search/sessions/{search_id}")
        assert detail.status_code == 200
        calendar = client.get(
            "/api/flights/calendar",
            params={
                "from": "DAC",
                "to": "CXB",
                "departStart": future_day(10).isoformat(),
                "departEnd": future_day(12).isoformat(),
                "adults": "1",
            },
        )
        assert calendar.status_code == 200

        itinerary = detail.json()["data"]["itineraries"][0]
        draft = client.post(
            "/api/bookings",
            json={
                "searchId": search_id,
                "itineraryId": itinerary["id"],
                "passengers": [passenger(0)],
                "addOns": ["meal"],
            },
            headers=headers,
        )
        assert draft.status_code == 200
        booking_id = draft.json()["data"]["bookingId"]
        paid = client.post(
            f"/api/bookings/{booking_id}/payment",
            json={"method": "card"},
            headers=headers,
        )
        assert paid.status_code == 200
        confirmation = client.get(f"/api/bookings/{booking_id}/confirmation", headers=headers)
        assert confirmation.status_code == 200

    assert transport.requests == []
    assert outbound == []


@pytest.mark.parametrize("method", ["PUT", "PATCH", "DELETE"])
def test_cors_preflight_allows_mutation_methods_with_auth_and_idempotency_headers(method):
    client = mock_client()
    origin = "http://localhost:3200"
    res = client.options(
        "/api/bookings/bkg_x",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": method,
            "Access-Control-Request-Headers": (
                "authorization, idempotency-key, content-type, x-request-id"
            ),
        },
    )
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == origin
    methods = {item.strip() for item in res.headers["access-control-allow-methods"].split(",")}
    assert {"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"} <= methods
    allowed_headers = res.headers["access-control-allow-headers"].lower()
    for required in ("authorization", "idempotency-key", "content-type", "x-request-id"):
        assert required in allowed_headers
    assert res.headers["access-control-max-age"] == "600"
    assert res.headers.get("x-request-id")


def test_api_responses_do_not_emit_server_header():
    client = mock_client()
    origin = "http://localhost:3200"
    with client:
        checks = [
            client.get("/api/health"),
            client.get("/api/not-found"),
            client.post("/api/auth/register", json={"email": "bad"}),
            client.options(
                "/api/bookings/bkg_x",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "PATCH",
                },
            ),
            client.get("/openapi.json"),
        ]
    for res in checks:
        assert "server" not in res.headers


def test_profile_account_and_session_responses_never_expose_credentials():
    app = create_app(make_settings())
    client = TestClient(app)
    with client:
        registered = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert registered.status_code == 200
        verified = client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"}
        )
        assert verified.status_code == 200
        login_res = client.post(
            "/api/auth/login",
            json={"email": "agency@example.com", "password": "ExamplePass1!"},
        )
        assert login_res.status_code == 200
        login_data = login_res.json()["data"]
        _assert_no_secret_keys(login_data["user"], "login user")
        assert "ExamplePass1!" not in login_res.text

        headers = {"Authorization": f"Bearer {login_data['access_token']}"}
        account_get = client.get("/api/account", headers=headers)
        account_patch = client.patch("/api/account", json={"firstName": "Safe"}, headers=headers)
        session_get = client.get("/api/auth/session", headers=headers)
        travellers_get = client.get("/api/account/travellers", headers=headers)
        assert account_get.status_code == 200
        assert account_patch.status_code == 200
        assert session_get.status_code == 200
        assert travellers_get.status_code == 200

        record = app.state.mock._users["agency@example.com"]
        hash_hex = record["password_hash"].hex()
        salt_hex = record["password_salt"].hex()
        surfaces = [verified, account_get, account_patch, session_get, travellers_get]
        for res in surfaces:
            _assert_no_secret_keys(res.json(), res.request.url.path)
            assert "ExamplePass1!" not in res.text
            assert hash_hex not in res.text
            assert salt_hex not in res.text
        for res in (account_get, account_patch, session_get):
            data = res.json()["data"]
            assert "access_token" not in data
            assert "refresh_token" not in data

        for payload in (
            {"password": "NewPass1!"},
            {"password_hash": "x"},
            {"passwordHash": "x"},
        ):
            rejected = client.patch("/api/account", json=payload, headers=headers)
            assert rejected.status_code == 422
            assert rejected.json()["error_code"] == "VALIDATION_FAILED"
            assert "NewPass1!" not in rejected.text


def test_live_mode_defaults_report_mock_only_capabilities_off_without_network():
    transport = _ExplodingTransport()
    settings = Settings(
        _env_file=None,
        flybooking_mode="live",
        environment="staging",
        rate_limit_enabled=False,
        legal_pages_final=False,
    )
    app = create_app(settings, transport=transport)
    with TestClient(app) as client:
        res = client.get("/api/meta")
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["mode"] == "live"
    assert data["loginAvailable"] is False
    assert data["resetAvailable"] is False
    caps = data["capabilities"]
    assert caps["search"] is True
    assert caps["content"] is True
    assert caps["hotels"] is True
    assert caps["tours"] is True
    assert caps["visa"] is True
    for key in (
        "sampleSearch",
        "calendar",
        "fareRules",
        "booking",
        "payment",
        "account",
        "reset",
        "individualSignup",
        "twoFactor",
        "social",
        "multiCity",
        "registrationOpen",
    ):
        assert caps[key] is False, key
    assert caps["fareTypes"] == ["regular"]
    assert transport.requests == []


def test_live_visa_inquiry_is_gated_until_legal_pages_final():
    transport = _ExplodingTransport()
    settings = Settings(
        _env_file=None,
        flybooking_mode="live",
        environment="staging",
        rate_limit_enabled=False,
        legal_pages_final=False,
    )
    app = create_app(settings, transport=transport)
    with TestClient(app) as client:
        res = client.post(
            "/api/visa/inquiries",
            json={
                "visaId": "visa-thailand-tourist",
                "name": "Test User",
                "email": "test@example.com",
                "mobile": "01712345678",
                "consent": True,
            },
        )
    assert res.status_code == 503
    assert res.json()["error_code"] == "LEGAL_PENDING"
    assert transport.requests == []


def test_private_and_public_cache_headers_are_wired_through_middleware():
    client = mock_client()
    with client:
        headers, _ = auth_headers(client)
        search_id = create_search_session(client)["searchId"]
        detail = client.get(f"/api/flights/search/sessions/{search_id}")
        assert detail.status_code == 200
        itinerary = detail.json()["data"]["itineraries"][0]
        draft = client.post(
            "/api/bookings",
            json={
                "searchId": search_id,
                "itineraryId": itinerary["id"],
                "passengers": [passenger(0)],
            },
            headers=headers,
        )
        assert draft.status_code == 200
        booking_id = draft.json()["data"]["bookingId"]
        assert (
            client.post(
                f"/api/bookings/{booking_id}/payment",
                json={"method": "card"},
                headers=headers,
            ).status_code
            == 200
        )

        private_paths = (
            "/api/account",
            "/api/account/bookings",
            "/api/account/travellers",
            "/api/auth/session",
            "/api/bookings",
            f"/api/bookings/{booking_id}",
            f"/api/bookings/{booking_id}/add-ons",
            f"/api/bookings/{booking_id}/payment",
            f"/api/bookings/{booking_id}/confirmation",
        )
        for path in private_paths:
            res = client.get(path, headers=headers)
            assert res.status_code == 200, path
            assert res.headers["cache-control"] == "no-store", path

        calendar = client.get(
            "/api/flights/calendar",
            params={
                "from": "DAC",
                "to": "CXB",
                "departStart": future_day(10).isoformat(),
                "departEnd": future_day(12).isoformat(),
                "adults": "1",
            },
        )
        assert calendar.status_code == 200
        assert calendar.headers["cache-control"] == _PUBLIC_CACHE
        hotels = client.get("/api/hotels")
        assert hotels.status_code == 200
        assert hotels.headers["cache-control"] == _PUBLIC_CACHE
        logout = client.post("/api/auth/logout", headers=headers)
        assert logout.status_code == 200
        assert logout.headers["cache-control"] == "no-store"


def test_round_trip_price_equals_outbound_plus_return_plus_addons_for_mixed_pax():
    client = mock_client()
    with client:
        headers, _ = auth_headers(client)
        search = create_search_session(
            client,
            tripType="round_trip",
            adults=2,
            children=1,
            **{"return": future_day(34).isoformat()},
        )
        search_id = search["searchId"]
        session = client.get(f"/api/flights/search/sessions/{search_id}").json()["data"]
        outbound = session["itineraries"][0]
        returning = session["return_itineraries"][0]
        out_fare = next(f for f in outbound["fareFamilies"] if f["fareName"] == "Flex")
        ret_fare = next(f for f in returning["fareFamilies"] if f["fareName"] == "Saver")
        pax = [
            passenger(0),
            passenger(1),
            passenger(2, pax_type="child", dateOfBirth="2018-05-01"),
        ]
        addons = ["meal", "seat", "insurance"]
        payload = {
            "searchId": search_id,
            "itineraryId": outbound["id"],
            "fareId": out_fare["fareId"],
            "returnItineraryId": returning["id"],
            "returnFareId": ret_fare["fareId"],
            "passengers": pax,
            "addOns": addons,
        }
        res = client.post("/api/bookings", json=payload, headers=headers)
        assert res.status_code == 200, res.text
        booking = res.json()["data"]
        price = booking["price"]

        catalog = client.get(f"/api/bookings/{booking['bookingId']}/add-ons", headers=headers)
        assert catalog.status_code == 200
        unit_price = {item["code"]: item["price"] for item in catalog.json()["data"]["items"]}
        addon_total = sum(unit_price[code] for code in addons)
        fare_total = out_fare["totalPrice"]["amount"] + ret_fare["totalPrice"]["amount"]

        assert [item["code"] for item in booking["addOns"]] == addons
        assert price["base"] + price["tax"] == fare_total
        assert price["addOns"] == addon_total
        assert price["fees"] == 0 and price["discount"] == 0
        assert price["total"] == fare_total + addon_total
        assert price["total"] == (
            price["base"] + price["tax"] + price["addOns"] + price["fees"] - price["discount"]
        )

        paid = client.post(
            f"/api/bookings/{booking['bookingId']}/payment",
            json={"method": "card"},
            headers=headers,
        )
        assert paid.status_code == 200
        paid_data = paid.json()["data"]
        assert paid_data["payment"]["amount"] == price["total"]
        assert paid_data["booking"]["confirmation"]["invoice"]["total"] == price["total"]


def test_booking_idempotency_and_duplicate_payment_leave_confirmed_state_intact():
    client = mock_client()
    with client:
        headers, _ = auth_headers(client)
        search_id = create_search_session(client)["searchId"]
        detail = client.get(f"/api/flights/search/sessions/{search_id}")
        itinerary = detail.json()["data"]["itineraries"][0]
        payload = {
            "searchId": search_id,
            "itineraryId": itinerary["id"],
            "passengers": [passenger(0)],
            "addOns": ["meal"],
            "idempotencyKey": "idem-paid-001",
        }
        draft = client.post("/api/bookings", json=payload, headers=headers)
        assert draft.status_code == 200
        draft_data = draft.json()["data"]
        booking_id = draft_data["bookingId"]

        paid = client.post(
            f"/api/bookings/{booking_id}/payment",
            json={"method": "card"},
            headers=headers,
        )
        assert paid.status_code == 200
        paid_data = paid.json()["data"]
        payment = paid_data["payment"]
        confirmation = paid_data["booking"]["confirmation"]

        replay = client.post(
            "/api/bookings",
            json={**payload, "addOns": ["insurance"]},
            headers=headers,
        )
        assert replay.status_code == 200
        replay_data = replay.json()["data"]
        assert replay_data["bookingId"] == booking_id
        assert replay_data["status"] == "CONFIRMED"
        assert replay_data["price"] == draft_data["price"]
        assert replay_data["payment"] == payment
        assert replay_data["confirmation"] == confirmation

        duplicate = client.post(
            f"/api/bookings/{booking_id}/payment",
            json={"method": "bkash"},
            headers=headers,
        )
        assert duplicate.status_code == 409
        assert duplicate.json()["error_code"] == "CONFLICT"
        fetched_payment = client.get(f"/api/bookings/{booking_id}/payment", headers=headers)
        assert fetched_payment.json()["data"] == payment
        current = client.get(f"/api/bookings/{booking_id}", headers=headers).json()["data"]
        assert current["status"] == "CONFIRMED"
        assert current["payment"] == payment
        assert current["confirmation"] == confirmation

        # The actual contract allows cancellation only while the booking is active.
        cancel = client.post(
            f"/api/bookings/{booking_id}/cancel",
            json={"reason": "late"},
            headers=headers,
        )
        assert cancel.status_code == 409
        assert cancel.json()["error_code"] == "CONFLICT"
        still_confirmed = client.get(f"/api/bookings/{booking_id}", headers=headers).json()["data"]
        assert still_confirmed["status"] == "CONFIRMED"


def test_search_session_expiry_is_inclusive_at_deadline_and_blocks_booking(monkeypatch):
    client = mock_client()
    with client:
        headers, _ = auth_headers(client)
        search_id = create_search_session(client)["searchId"]
        store = client.app.state.flight_sessions
        record = store.get(search_id)
        assert record is not None
        deadline = record["expiresAtEpoch"]
        itinerary_id = record["results"]["itineraries"][0]["id"]

        monkeypatch.setattr(store, "_now", lambda: deadline - 0.001)
        assert client.get(f"/api/flights/search/sessions/{search_id}").status_code == 200

        monkeypatch.setattr(store, "_now", lambda: deadline)
        expired = client.get(f"/api/flights/search/sessions/{search_id}")
        assert expired.status_code == 410
        assert expired.json()["error_code"] == "SEARCH_EXPIRED"
        assert store.was_expired(search_id)
        assert store.get(search_id) is None

        booking = client.post(
            "/api/bookings",
            json={"searchId": search_id, "itineraryId": itinerary_id},
            headers=headers,
        )
        assert booking.status_code == 410
        assert booking.json()["error_code"] == "SEARCH_EXPIRED"
        assert booking.json()["request_id"] == booking.headers["x-request-id"]

        deleted = client.delete(f"/api/flights/search/sessions/{search_id}")
        assert deleted.status_code == 410
        assert deleted.json()["error_code"] == "SEARCH_EXPIRED"
