from __future__ import annotations

import httpx
from helpers import (
    SAMPLE_REGISTER,
    auth_headers,
    create_search_session,
    live_client,
    mock_client,
)


def check_error(res, status: int, code: str, *, message_contains: str | None = None):
    assert res.status_code == status, res.text
    body = res.json()
    assert body["status"] is False
    assert body["status_code"] == status
    assert body["message"]
    assert body["error_code"] == code
    assert body["request_id"] == res.headers["x-request-id"]
    assert len(res.headers["x-request-id"]) >= 8
    assert res.headers["cache-control"] == "no-store"
    if message_contains:
        assert message_contains.lower() in body["message"].lower()
    return body


def test_success_envelope_has_no_error_code_and_echoes_request_id():
    client = mock_client()
    res = client.get("/api/health", headers={"X-Request-Id": "req-success-01"})
    assert res.status_code == 200
    assert res.headers["x-request-id"] == "req-success-01"
    body = res.json()
    assert body == {
        "status": True,
        "status_code": 200,
        "message": "OK",
        "data": {"mode": "mock"},
    }
    assert "error_code" not in body


def test_404_and_405_error_codes():
    client = mock_client()
    check_error(client.get("/api/nope"), 404, "NOT_FOUND")
    check_error(client.get("/api/nope", headers={"X-Request-Id": "req-404-echo"}), 404, "NOT_FOUND")
    missing = client.get("/api/catalog/airports/ZZZ")
    check_error(missing, 404, "NOT_FOUND", message_contains="airport not found")
    for path in (
        "/api/hotels/missing",
        "/api/tours/missing",
        "/api/visa/missing",
    ):
        check_error(client.get(path), 404, "NOT_FOUND")

    method = client.delete("/api/auth/login")
    check_error(method, 405, "METHOD_NOT_ALLOWED")
    assert "POST" in method.headers.get("allow", "")
    check_error(client.delete("/api/health"), 405, "METHOD_NOT_ALLOWED")


def test_422_validation_errors_use_first_error_message():
    client = mock_client()
    check_error(
        client.post("/api/auth/register", json={"email": "nope"}),
        422,
        "VALIDATION_FAILED",
    )
    check_error(
        client.post(
            "/api/flights/search/sessions",
            json={"from": "XXX", "to": "CXB", "depart": "2030-01-01", "adults": 1},
        ),
        422,
        "VALIDATION_FAILED",
        message_contains="airport",
    )
    check_error(
        client.get("/api/content/offers", params={"type": "cruise"}),
        422,
        "VALIDATION_FAILED",
    )
    check_error(
        client.get("/api/flights/search", params={"from": "DAC", "to": "CXB"}),
        422,
        "VALIDATION_FAILED",
        message_contains="depart",
    )
    # Malformed JSON still produces the envelope.
    malformed = client.post(
        "/api/flights/search/sessions",
        content=b'{"from":',
        headers={"Content-Type": "application/json"},
    )
    check_error(malformed, 422, "VALIDATION_FAILED", message_contains="valid json")


def test_401_auth_errors_use_auth_required():
    client = mock_client()
    check_error(client.get("/api/bookings"), 401, "AUTH_REQUIRED")
    check_error(client.get("/api/account"), 401, "AUTH_REQUIRED")
    check_error(client.get("/api/auth/session"), 401, "AUTH_REQUIRED")
    check_error(
        client.get("/api/account", headers={"Authorization": "Bearer demo_missing"}),
        401,
        "AUTH_REQUIRED",
    )


def test_429_rate_limit_and_otp_attempt_exhaustion_error_codes():
    client = mock_client(rate_limit_enabled=True, rl_register_ip_per_hour=1)
    assert client.post("/api/auth/register", json=SAMPLE_REGISTER).status_code == 200
    second = client.post(
        "/api/auth/register", json={**SAMPLE_REGISTER, "email": "second@example.com"}
    )
    body = check_error(second, 429, "RATE_LIMITED")
    assert body["retry_after"] >= 1
    assert second.headers.get("retry-after") == str(body["retry_after"])

    # OTP attempt exhaustion is also a 429 with retry_after.
    otp_client = mock_client(otp_max_attempts=1)
    assert otp_client.post("/api/auth/register", json=SAMPLE_REGISTER).status_code == 200
    first = otp_client.post(
        "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "0000"}
    )
    check_error(first, 400, "INVALID_OTP")
    capped = otp_client.post(
        "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "0000"}
    )
    capped_body = check_error(capped, 429, "RATE_LIMITED")
    assert capped_body["retry_after"] >= 1
    assert capped.headers.get("retry-after")

    # Login IP limit enforced by middleware.
    login_client = mock_client(
        rate_limit_enabled=True, rl_login_ip_per_15min=1, rl_login_email_per_15min=100
    )
    login_client.post("/api/auth/register", json=SAMPLE_REGISTER)
    login_client.post("/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"})
    payload = {"email": "agency@example.com", "password": "ExamplePass1!"}
    assert login_client.post("/api/auth/login", json=payload).status_code == 200
    blocked = login_client.post("/api/auth/login", json=payload)
    blocked_body = check_error(blocked, 429, "RATE_LIMITED")
    assert blocked_body["retry_after"] >= 1


def test_501_capability_unavailable_error_code_for_live_unconfigured_paths():
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("no upstream call expected")

    client, seen = live_client(handler)
    with client:
        checks = [
            ("/api/auth/login", {"email": "agency@example.com", "password": "ExamplePass1!"}),
            ("/api/auth/forgot-password", {"email": "agency@example.com"}),
            (
                "/api/auth/register/individual",
                {
                    "firstName": "A",
                    "lastName": "B",
                    "email": "a@example.com",
                    "mobile": "1712345678",
                    "password": "StrongPass1!",
                },
            ),
            ("/api/auth/otp/resend", {"email": "agency@example.com"}),
            (
                "/api/auth/login/verify-otp",
                {"challengeId": "chal_x", "otp": "1234"},
            ),
            ("/api/auth/social/google", {"idToken": "x"}),
            ("/api/auth/refresh", {"refreshToken": "demo_refresh_x"}),
            (
                "/api/auth/reset-password",
                {
                    "token": "tok",
                    "password": "StrongPass1!",
                    "confirmPassword": "StrongPass1!",
                },
            ),
        ]
        for path, payload in checks:
            body = check_error(client.post(path, json=payload), 501, "CAPABILITY_UNAVAILABLE")
            assert body["status_code"] == 501
    assert not seen


def test_provider_transport_errors_map_to_502_and_504_codes():
    def timeout_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    timeout_client, _ = live_client(timeout_handler)
    with timeout_client:
        res = timeout_client.post("/api/auth/register", json=SAMPLE_REGISTER)
    check_error(res, 504, "PROVIDER_TIMEOUT")

    def connect_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route", request=request)

    connect_client, _ = live_client(connect_handler)
    with connect_client:
        res = connect_client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"}
        )
    check_error(res, 502, "PROVIDER_UNAVAILABLE")

    def html_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200, text="<html>maintenance</html>", headers={"content-type": "text/html"}
        )

    html_client, _ = live_client(html_handler)
    with html_client:
        res = html_client.post("/api/auth/register", json=SAMPLE_REGISTER)
    check_error(res, 502, "PROVIDER_UNAVAILABLE")


def test_413_and_415_include_error_codes():
    client = mock_client()
    large = client.post(
        "/api/auth/register",
        content=b"{" + b" " * (66 * 1024) + b"}",
        headers={"Content-Type": "application/json"},
    )
    check_error(large, 413, "PAYLOAD_TOO_LARGE")

    wrong_type = client.post(
        "/api/auth/register",
        content=b"{}",
        headers={"Content-Type": "text/plain"},
    )
    check_error(wrong_type, 415, "UNSUPPORTED_MEDIA_TYPE")


def test_409_410_400_error_codes_round_trip():
    client = mock_client()
    assert client.post("/api/auth/register", json=SAMPLE_REGISTER).status_code == 200
    bad_otp = client.post(
        "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "9999"}
    )
    check_error(bad_otp, 400, "INVALID_OTP")
    assert (
        client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"}
        ).status_code
        == 200
    )
    check_error(client.post("/api/auth/register", json=SAMPLE_REGISTER), 409, "CONFLICT")

    headers, _ = auth_headers(client, email="second@example.com")

    # 410 SEARCH_EXPIRED.
    search = create_search_session(client)
    itinerary = client.get(f"/api/flights/search/sessions/{search['searchId']}").json()["data"][
        "itineraries"
    ][0]
    draft = client.post(
        "/api/bookings",
        json={"searchId": search["searchId"], "itineraryId": itinerary["id"]},
        headers=headers,
    )
    assert draft.status_code == 200
    booking_id = draft.json()["data"]["bookingId"]
    check_error(
        client.get(f"/api/bookings/{booking_id}/confirmation", headers=headers),
        409,
        "NOT_CONFIRMED",
    )

    store = client.app.state.booking_store
    store._clock = lambda: 9_999_999_999.0
    check_error(
        client.post(
            f"/api/bookings/{booking_id}/payment", json={"method": "card"}, headers=headers
        ),
        410,
        "HOLD_EXPIRED",
    )

    store = client.app.state.booking_store
    store._clock = lambda: 9_999_999_999.0
    session_store = client.app.state.flight_sessions
    record = session_store.get(search["searchId"])
    if record is not None:
        session_store._now = lambda: record["expiresAtEpoch"] + 1
    check_error(
        client.get(f"/api/flights/search/sessions/{search['searchId']}"),
        410,
        "SEARCH_EXPIRED",
    )


def test_503_registration_legal_pending_code():
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("no upstream call expected")

    client, seen = live_client(handler, legal_pages_final=False)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    body = check_error(res, 503, "REGISTRATION_LEGAL_PENDING")
    assert "legal terms" in body["message"].lower()
    assert not seen


def test_cors_preflight_supports_patch_delete_and_idempotency_header():
    client = mock_client()
    origin = "http://localhost:3200"
    res = client.options(
        "/api/bookings/bkg_x",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "authorization,content-type,idempotency-key",
        },
    )
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == origin
    methods = res.headers["access-control-allow-methods"]
    assert "PATCH" in methods and "DELETE" in methods
    headers = res.headers["access-control-allow-headers"].lower()
    assert "authorization" in headers and "idempotency-key" in headers

    delete = client.options(
        "/api/bookings/bkg_x",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "DELETE",
        },
    )
    assert delete.status_code == 200
    assert "DELETE" in delete.headers["access-control-allow-methods"]

    # Disallowed origins are not echoed.
    evil = client.options(
        "/api/bookings/bkg_x",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "DELETE",
        },
    )
    assert "access-control-allow-origin" not in evil.headers


def test_snapshot_304_is_not_an_error_envelope():
    client = mock_client()
    first = client.get("/api/catalog/airports/snapshot")
    etag = first.headers["etag"]
    cached = client.get("/api/catalog/airports/snapshot", headers={"If-None-Match": etag})
    assert cached.status_code == 304
    assert cached.content == b""
