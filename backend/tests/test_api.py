from __future__ import annotations

import asyncio
import json
import logging
import time

import httpx
import pytest
from fastapi.testclient import TestClient
from helpers import (
    OK_ENVELOPE,
    SAMPLE_REGISTER,
    VERIFY_OK,
    future_day,
    json_loads,
    live_client,
    make_settings,
    mock_client,
)

from app.main import create_app

# ---------------------------------------------------------------------------
# Live provider contract
# ---------------------------------------------------------------------------


def test_register_live_forwards_exact_contract_and_passes_envelope():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=OK_ENVELOPE)

    client, seen = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 200
    assert res.json() == OK_ENVELOPE
    assert len(seen) == 1
    req = seen[0]
    assert req.method == "POST"
    assert str(req.url) == "https://api.flybookingbd.com/v1/register"
    assert req.headers["content-type"].startswith("application/json")
    sent = json_loads(req.content)
    assert sent == SAMPLE_REGISTER
    assert set(sent) == set(SAMPLE_REGISTER)
    assert "NID_Number" in sent and "companyName" in sent


def test_verify_otp_live_forwards_exact_contract():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=VERIFY_OK)

    client, seen = live_client(handler)
    payload = {"email": "agency@example.com", "otp": "6021"}
    with client:
        res = client.post("/api/auth/verify-otp", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert {key: body[key] for key in VERIFY_OK} == VERIFY_OK
    assert body["data"] == {"verified": True, "email": "agency@example.com"}
    req = seen[0]
    assert str(req.url) == "https://api.flybookingbd.com/v1/register/register_otp_verify"
    assert json_loads(req.content) == payload


def test_upstream_error_envelope_passthrough_gets_request_id():
    upstream = {
        "status": False,
        "status_code": 4,
        "message": "Invalid JSON data sent in request body.",
    }

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=upstream)

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 200
    body = res.json()
    assert body == {**upstream, "request_id": res.headers["x-request-id"]}


def test_upstream_timeout_maps_to_504():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 504
    body = res.json()
    assert body["status"] is False and body["status_code"] == 504
    assert "timed out" in body["message"].lower()
    assert body["request_id"] == res.headers["x-request-id"]


def test_upstream_connect_error_maps_to_502():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route", request=request)

    client, _ = live_client(handler)
    with client:
        res = client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "6021"}
        )
    assert res.status_code == 502
    body = res.json()
    assert body["status"] is False and body["status_code"] == 502


def test_upstream_non_json_error_maps_to_envelope():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, text="<html>oops</html>", headers={"content-type": "text/html"})

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 500
    body = res.json()
    assert body["status"] is False and body["status_code"] == 500
    assert "unexpected response" in body["message"].lower()


def test_upstream_4xx_envelope_passthrough_gets_request_id():
    upstream = {"status": False, "status_code": 422, "message": "Email already exists."}

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(422, json=upstream)

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 422
    assert res.json() == {**upstream, "request_id": res.headers["x-request-id"]}


def test_upstream_redirect_becomes_502_without_location():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(302, json=OK_ENVELOPE, headers={"Location": "https://evil.example"})

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 502
    assert "location" not in res.headers
    body = res.json()
    assert body["status"] is False and body["status_code"] == 502


def test_upstream_200_html_becomes_502():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200, text="<html>maintenance</html>", headers={"content-type": "text/html"}
        )

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 502
    assert res.json()["status"] is False


def test_upstream_error_with_status_true_becomes_502():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={"status": True, "status_code": 200, "message": "ok"})

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 502
    assert res.json()["status"] is False


# ---------------------------------------------------------------------------
# Request validation & envelopes
# ---------------------------------------------------------------------------


def test_validation_error_uses_envelope():
    client = mock_client()
    with client:
        res = client.post("/api/auth/register", json={"email": "not-an-email"})
    assert res.status_code == 422
    body = res.json()
    assert body["status"] is False and body["status_code"] == 422
    assert isinstance(body["message"], str) and body["message"]
    assert body["request_id"] == res.headers["x-request-id"]


def test_short_password_is_rejected():
    client = mock_client()
    res = client.post(
        "/api/auth/register",
        json={**SAMPLE_REGISTER, "password": "short"},
    )
    assert res.status_code == 422
    assert "password" in res.json()["message"]


def test_relaxed_password_is_accepted_by_the_gateway():
    # The provider's password policy is unknown, so the gateway only enforces a minimum length.
    client = mock_client()
    with client:
        res = client.post(
            "/api/auth/register",
            json={**SAMPLE_REGISTER, "password": "abcdefgh"},
        )
    assert res.status_code == 200 and res.json()["status"] is True


def test_unknown_fields_are_rejected():
    client = mock_client()
    res = client.post("/api/auth/register", json={**SAMPLE_REGISTER, "admin": True})
    assert res.status_code == 422
    body = res.json()
    assert body["status"] is False and body["status_code"] == 422


@pytest.mark.parametrize("password", ["        ", "abcde\nfg", "\tabcdefgh"])
def test_blank_or_control_char_passwords_are_rejected(password):
    client = mock_client()
    res = client.post("/api/auth/register", json={**SAMPLE_REGISTER, "password": password})
    assert res.status_code == 422


@pytest.mark.parametrize(
    "field", ["companyName", "firstName", "lastName", "address", "zip", "zone"]
)
def test_blank_text_fields_are_rejected(field):
    client = mock_client()
    res = client.post("/api/auth/register", json={**SAMPLE_REGISTER, field: "   "})
    assert res.status_code == 422


def test_invalid_zip_mobile_and_title_are_rejected():
    client = mock_client()
    with client:
        bad_zip = client.post("/api/auth/register", json={**SAMPLE_REGISTER, "zip": "x"})
        short_mobile = client.post(
            "/api/auth/register", json={**SAMPLE_REGISTER, "mobile": "123456789"}
        )
        spaced_mobile = client.post(
            "/api/auth/register", json={**SAMPLE_REGISTER, "mobile": "017 1234 5678"}
        )
        bad_title = client.post("/api/auth/register", json={**SAMPLE_REGISTER, "title": "x"})
    assert bad_zip.status_code == 422
    assert short_mobile.status_code == 422
    assert spaced_mobile.status_code == 422
    assert bad_title.status_code == 422


def test_documented_mobile_sample_and_doctor_title_are_accepted():
    client = mock_client()
    with client:
        res = client.post(
            "/api/auth/register",
            json={
                **SAMPLE_REGISTER,
                "email": "doctor@example.com",
                "mobile": "7488130556",
                "title": "DR",
            },
        )
    assert res.status_code == 200
    assert res.json()["status"] is True


@pytest.mark.parametrize(
    "mobile,expected",
    [
        ("1700000000", "1700000000"),
        ("01712345678", "1712345678"),
        ("+8801712345678", "1712345678"),
        ("8801712345678", "1712345678"),
    ],
)
def test_mobile_is_normalised_to_ten_digits_in_live_payload(mobile, expected):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=OK_ENVELOPE)

    client, seen = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json={**SAMPLE_REGISTER, "mobile": mobile})
    assert res.status_code == 200
    assert json_loads(seen[0].content)["mobile"] == expected


def test_email_is_canonicalised_before_forwarding():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=OK_ENVELOPE)

    client, seen = live_client(handler)
    with client:
        res = client.post(
            "/api/auth/register",
            json={**SAMPLE_REGISTER, "email": " Agency.User@Example.COM "},
        )
    assert res.status_code == 200
    assert json_loads(seen[0].content)["email"] == "agency.user@example.com"


def test_login_live_unconfigured_returns_501():
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("upstream must not be called")

    client, seen = live_client(handler)
    with client:
        res = client.post(
            "/api/auth/login", json={"email": "agency@example.com", "password": "ExamplePass1!"}
        )
    assert res.status_code == 501
    body = res.json()
    assert body["status"] is False and body["request_id"] == res.headers["x-request-id"]
    assert not seen


def test_login_live_with_configured_path_proxies():
    upstream = {
        "status": True,
        "status_code": 200,
        "message": "Login success",
        "data": {"token": "t"},
    }

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=upstream)

    client, seen = live_client(handler, flybooking_login_path="/login")
    with client:
        res = client.post(
            "/api/auth/login",
            json={"email": "agency@example.com", "password": "ExamplePass1!", "remember": True},
        )
    assert res.status_code == 200
    assert res.json() == upstream
    req = seen[0]
    assert str(req.url) == "https://api.flybookingbd.com/v1/login"
    assert json_loads(req.content) == {
        "email": "agency@example.com",
        "password": "ExamplePass1!",
        "remember": True,
    }


def test_login_live_without_remember_omits_the_flag():
    upstream = {"status": True, "status_code": 200, "message": "Login success", "data": {}}

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=upstream)

    client, seen = live_client(handler, flybooking_login_path="/login")
    with client:
        res = client.post(
            "/api/auth/login",
            json={"email": "agency@example.com", "password": "ExamplePass1!"},
        )
    assert res.status_code == 200
    assert json_loads(seen[0].content) == {
        "email": "agency@example.com",
        "password": "ExamplePass1!",
    }


def test_forgot_password_mock_returns_200_and_live_unconfigured_returns_501():
    client = mock_client()
    with client:
        res = client.post("/api/auth/forgot-password", json={"email": "agency@example.com"})
    assert res.status_code == 200
    body = res.json()
    assert body["status"] is True and body["status_code"] == 200
    assert body["data"] == {}
    assert "check your inbox" in body["message"].lower()

    live, _ = live_client(lambda request: httpx.Response(200, json=OK_ENVELOPE))
    with live:
        live_res = live.post("/api/auth/forgot-password", json={"email": "agency@example.com"})
    assert live_res.status_code == 501
    live_body = live_res.json()
    assert live_body["status"] is False and live_body["status_code"] == 501
    assert live_body["error_code"] == "CAPABILITY_UNAVAILABLE"
    assert "not connected" in live_body["message"].lower()
    assert live_body["request_id"] == live_res.headers["x-request-id"]


def test_forgot_password_validates_email():
    client = mock_client()
    with client:
        res = client.post("/api/auth/forgot-password", json={"email": "nope"})
    assert res.status_code == 422 and res.json()["status"] is False


# ---------------------------------------------------------------------------
# Mock provider flow
# ---------------------------------------------------------------------------


def test_mock_register_verify_login_flow():
    client = mock_client()
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert res.status_code == 200
        assert res.json()["status"] is True
        assert "1234" in res.json()["message"]

        bad = client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "9999"}
        )
        assert bad.status_code == 400 and bad.json()["status"] is False

        verified = client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"}
        )
        assert verified.status_code == 200
        verified_body = verified.json()
        assert {key: verified_body[key] for key in VERIFY_OK} == VERIFY_OK
        assert verified_body["data"] == {
            "verified": True,
            "email": "agency@example.com",
        }

        dup = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert dup.status_code == 409 and dup.json()["status"] is False

        wrong = client.post(
            "/api/auth/login", json={"email": "agency@example.com", "password": "WrongPass1!"}
        )
        assert wrong.status_code == 401 and wrong.json()["status"] is False

        ok = client.post(
            "/api/auth/login", json={"email": "agency@example.com", "password": "ExamplePass1!"}
        )
        assert ok.status_code == 200
        body = ok.json()
        assert body["status"] is True
        assert body["data"]["access_token"].startswith("demo_")
        assert body["data"]["user"]["companyName"] == "Example Travels"
        assert "password" not in body["data"]["user"]


def test_mock_provider_stores_no_plaintext_password():
    app = create_app(make_settings())
    client = TestClient(app)
    with client:
        assert client.post("/api/auth/register", json=SAMPLE_REGISTER).status_code == 200
        assert (
            client.post(
                "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"}
            ).status_code
            == 200
        )
    pending_and_users = repr(app.state.mock._pending) + repr(app.state.mock._users)
    assert "ExamplePass1!" not in pending_and_users
    assert "0000000000" not in pending_and_users
    record = app.state.mock._users["agency@example.com"]
    assert set(record) == {"profile", "password_salt", "password_hash", "created_at"}
    assert isinstance(record["password_hash"], bytes)
    assert record["password_hash"] != SAMPLE_REGISTER["password"].encode()


def test_mock_tokens_and_otp_expire():
    from app.mock_provider import MockProvider

    provider = MockProvider(otp_ttl_s=0.01, token_ttl_s=0.01)
    status, _ = provider.register(SAMPLE_REGISTER)
    assert status == 200
    time.sleep(0.02)
    status, body = provider.verify_otp({"email": "agency@example.com", "otp": "1234"})
    assert status == 404 and body["status"] is False

    provider = MockProvider(otp_ttl_s=5, token_ttl_s=0.01)
    assert provider.register(SAMPLE_REGISTER)[0] == 200
    assert provider.verify_otp({"email": "agency@example.com", "otp": "1234"})[0] == 200
    status, login_body = provider.login(
        {"email": "agency@example.com", "password": "ExamplePass1!"}
    )
    assert status == 200
    token = login_body["data"]["access_token"]
    assert provider.validate_token(token) == "agency@example.com"
    time.sleep(0.02)
    assert provider.validate_token(token) is None


def test_mock_provider_caps_tokens_and_users():
    from app.mock_provider import MockProvider

    provider = MockProvider(otp_ttl_s=30, token_ttl_s=30, max_tokens=2, max_users=1)
    assert provider.register(SAMPLE_REGISTER)[0] == 200
    assert provider.verify_otp({"email": "agency@example.com", "otp": "1234"})[0] == 200
    for _ in range(4):
        assert (
            provider.login({"email": "agency@example.com", "password": "ExamplePass1!"})[0] == 200
        )
    assert len(provider._tokens) <= 2

    second = {**SAMPLE_REGISTER, "email": "second@example.com"}
    assert provider.register(second)[0] == 200
    assert provider.verify_otp({"email": "second@example.com", "otp": "1234"})[0] == 200
    assert len(provider._users) == 1


# ---------------------------------------------------------------------------
# Meta, health, cache headers, docs gating
# ---------------------------------------------------------------------------


def test_meta_and_health():
    client = mock_client()
    with client:
        meta = client.get("/api/meta").json()
        assert meta["status"] is True and meta["data"]["mode"] == "mock"
        assert meta["data"]["loginAvailable"] is True
        assert meta["data"]["resetAvailable"] is True
        assert set(meta["data"]) == {
            "name",
            "mode",
            "loginAvailable",
            "resetAvailable",
            "capabilities",
        }
        caps = meta["data"]["capabilities"]
        assert caps["search"] is True
        assert caps["sampleSearch"] is True
        assert caps["calendar"] is True
        assert caps["fareRules"] is True
        assert caps["booking"] is True
        assert caps["payment"] is True
        assert caps["account"] is True
        assert caps["reset"] is True
        assert caps["individualSignup"] is True
        assert caps["twoFactor"] is False
        assert caps["social"] is True
        assert caps["content"] is True
        assert caps["hotels"] is True
        assert caps["tours"] is True
        assert caps["visa"] is True
        assert caps["multiCity"] is True
        assert caps["fareTypes"] == ["regular", "student", "umrah"]
        assert client.get("/api/health").json()["status"] is True


def test_meta_live_login_unavailable_until_path_configured():
    client, _ = live_client(lambda request: httpx.Response(200, json=OK_ENVELOPE))
    with client:
        meta = client.get("/api/meta").json()["data"]
    assert meta["mode"] == "live"
    assert meta["loginAvailable"] is False
    assert meta["resetAvailable"] is False

    client, _ = live_client(
        lambda request: httpx.Response(200, json=OK_ENVELOPE), flybooking_login_path="/login"
    )
    with client:
        assert client.get("/api/meta").json()["data"]["loginAvailable"] is True


def test_meta_two_factor_capability_follows_mock_login_otp():
    client = mock_client(mock_login_otp=True)
    with client:
        caps = client.get("/api/meta").json()["data"]["capabilities"]
    assert caps["twoFactor"] is True
    assert caps["search"] is True
    assert caps["booking"] is True
    assert caps["individualSignup"] is True


def test_cache_headers_on_verticals_calendar_and_no_store_search_sessions():
    client = mock_client()
    start = future_day(10)
    end = future_day(12)
    with client:
        calendar = client.get(
            "/api/flights/calendar",
            params={
                "from": "DAC",
                "to": "CXB",
                "departStart": start.isoformat(),
                "departEnd": end.isoformat(),
                "adults": "1",
            },
        )
        assert calendar.status_code == 200
        assert (
            calendar.headers["cache-control"] == "public, max-age=300, stale-while-revalidate=600"
        )

        for path in (
            "/api/hotels",
            "/api/hotels/hotel-sagar-nirmal-bay",
            "/api/tours",
            "/api/tours/umrah-economy-9n",
            "/api/visa",
            "/api/visa/visa-thailand-tourist",
        ):
            res = client.get(path)
            assert res.status_code == 200, path
            assert (
                res.headers["cache-control"] == "public, max-age=300, stale-while-revalidate=600"
            ), path

        session_cookie = client.post(
            "/api/flights/search/sessions",
            json={
                "tripType": "one_way",
                "from": "DAC",
                "to": "CXB",
                "depart": future_day(30).isoformat(),
                "adults": 1,
                "children": 0,
                "infants": 0,
                "cabin": "economy",
                "fareType": "regular",
            },
        )
        assert session_cookie.status_code == 200
        assert session_cookie.headers["cache-control"] == "no-store"
        sid = session_cookie.json()["data"]["searchId"]
        stored = client.get(f"/api/flights/search/sessions/{sid}")
        assert stored.status_code == 200
        assert stored.headers["cache-control"] == "no-store"
        search = client.get(
            "/api/flights/search",
            params={
                "from": "DAC",
                "to": "CXB",
                "depart": future_day(30).isoformat(),
                "tripType": "one_way",
                "adults": "1",
            },
        )
        assert search.status_code == 200
        assert search.headers["cache-control"] == "no-store"

        inquiry = client.post(
            "/api/visa/inquiries",
            json={
                "visaId": "visa-thailand-tourist",
                "name": "Test User",
                "email": "test@example.com",
                "mobile": "01712345678",
                "travellers": 1,
                "consent": True,
            },
        )
        assert inquiry.status_code == 200
        assert inquiry.headers["cache-control"] == "no-store"


def test_cache_headers_on_catalog_meta_health_and_posts():
    client = mock_client()
    with client:
        for path in ("/api/meta", "/api/catalog/airports", "/api/catalog/airlines"):
            res = client.get(path)
            assert res.status_code == 200
            assert res.headers["cache-control"] == "public, max-age=300, stale-while-revalidate=600"
            assert res.headers["x-content-type-options"] == "nosniff"
            assert res.headers["referrer-policy"] == "no-referrer"
        assert client.get("/api/health").headers["cache-control"] == "no-store"
        post = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert post.headers["cache-control"] == "no-store"
        missing = client.get("/api/nope")
        assert missing.headers["cache-control"] == "no-store"


def test_docs_disabled_in_production_and_mock_refused():
    with pytest.raises(RuntimeError):
        create_app(make_settings(environment="production", flybooking_mode="mock"))
    app = create_app(make_settings(environment="production", flybooking_mode="live"))
    client = TestClient(app)
    with client:
        for path in ("/docs", "/redoc", "/openapi.json"):
            res = client.get(path)
            assert res.status_code == 404
            body = res.json()
            assert body["status"] is False and body["status_code"] == 404
            assert body["request_id"] == res.headers["x-request-id"]
        health = client.get("/api/health").json()["data"]
        assert "mode" not in health


def test_docs_available_outside_production():
    client = mock_client()
    with client:
        assert client.get("/docs").status_code == 200
        assert client.get("/openapi.json").status_code == 200


# ---------------------------------------------------------------------------
# Envelopes, request IDs, CORS, logging, 413/415
# ---------------------------------------------------------------------------


def test_request_id_is_echoed_and_in_error_envelopes():
    client = mock_client()
    with client:
        ok = client.get("/api/health", headers={"X-Request-Id": "req-12345678"})
        assert ok.headers["x-request-id"] == "req-12345678"

        bad = client.post(
            "/api/auth/register",
            json={"email": "nope"},
            headers={"X-Request-Id": "req-abcdefgh"},
        )
        assert bad.headers["x-request-id"] == "req-abcdefgh"
        assert bad.json()["request_id"] == "req-abcdefgh"

        auto = client.get("/api/health")
        assert len(auto.headers["x-request-id"]) == 32


def test_404_and_405_return_envelopes_with_request_id_and_cors():
    client = mock_client()
    origin = "http://localhost:3200"
    with client:
        not_found = client.get("/api/nope", headers={"Origin": origin})
        method_not_allowed = client.delete("/api/auth/login", headers={"Origin": origin})
    for res, code in ((not_found, 404), (method_not_allowed, 405)):
        assert res.status_code == code
        body = res.json()
        assert body["status"] is False and body["status_code"] == code
        assert body["request_id"] == res.headers["x-request-id"]
        assert res.headers["access-control-allow-origin"] == origin
    assert "allow" in method_not_allowed.headers


def test_unhandled_exception_returns_500_with_headers_and_logs_without_body(caplog):
    def handler(request: httpx.Request) -> httpx.Response:
        raise RuntimeError("provider blew up")

    app = create_app(
        make_settings(flybooking_mode="live", legal_pages_final=True),
        transport=httpx.MockTransport(handler),
    )
    origin = "http://localhost:3200"
    client = TestClient(app, raise_server_exceptions=False)
    with caplog.at_level(logging.INFO, logger="uddol"):
        res = client.post(
            "/api/auth/register",
            json=SAMPLE_REGISTER,
            headers={"Origin": origin, "X-Request-Id": "req-500-test-1"},
        )
    assert res.status_code == 500
    body = res.json()
    assert body["status"] is False and body["status_code"] == 500
    assert body["request_id"] == "req-500-test-1"
    assert res.headers["x-request-id"] == "req-500-test-1"
    assert res.headers["access-control-allow-origin"] == origin
    assert res.headers["cache-control"] == "no-store"
    assert "unhandled_exception" in caplog.text
    assert "req-500-test-1" in caplog.text
    assert "ExamplePass1!" not in caplog.text
    assert "agency@example.com" not in caplog.text


def test_request_log_contains_context_without_secrets(caplog):
    client = mock_client()
    with caplog.at_level(logging.INFO, logger="uddol"), client:
        res = client.post(
            "/api/auth/register",
            json=SAMPLE_REGISTER,
            headers={"X-Request-Id": "req-log-test-1"},
        )
    assert res.status_code == 200
    assert "request method=POST path=/api/auth/register status=200" in caplog.text
    assert "duration_ms=" in caplog.text
    assert "req-log-test-1" in caplog.text
    assert "ExamplePass1!" not in caplog.text
    assert "agency@example.com" not in caplog.text


def test_body_over_64k_is_rejected_with_413_envelope():
    client = mock_client()
    origin = "http://localhost:3200"
    big = {**SAMPLE_REGISTER, "padding": "x" * (65 * 1024)}
    with client:
        res = client.post(
            "/api/auth/register",
            content=json.dumps(big),
            headers={"Content-Type": "application/json", "Origin": origin},
        )
    assert res.status_code == 413
    body = res.json()
    assert body["status"] is False and body["status_code"] == 413
    assert body["request_id"] == res.headers["x-request-id"]
    assert res.headers["access-control-allow-origin"] == origin
    assert res.headers["cache-control"] == "no-store"


def test_content_type_enforced_case_insensitively_and_415_envelope():
    client = mock_client()
    with client:
        rejected = client.post(
            "/api/auth/register",
            content=json.dumps(SAMPLE_REGISTER),
            headers={"Content-Type": "text/plain"},
        )
        accepted_upper = client.post(
            "/api/auth/register",
            content=json.dumps({**SAMPLE_REGISTER, "email": "upper@example.com"}),
            headers={"Content-Type": "Application/JSON; charset=utf-8"},
        )
        accepted_vendor = client.post(
            "/api/auth/register",
            content=json.dumps({**SAMPLE_REGISTER, "email": "vendor@example.com"}),
            headers={"Content-Type": "application/vnd.api+json"},
        )
    assert rejected.status_code == 415
    body = rejected.json()
    assert body["status"] is False and body["status_code"] == 415
    assert body["request_id"] == rejected.headers["x-request-id"]
    assert accepted_upper.status_code == 200
    assert accepted_vendor.status_code == 200


def test_cors_preflight_for_frontend_origin():
    client = mock_client()
    with client:
        res = client.options(
            "/api/auth/register",
            headers={
                "Origin": "http://localhost:3200",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == "http://localhost:3200"
    assert res.headers.get("x-request-id")


# ---------------------------------------------------------------------------
# Rate limiting & OTP attempts
# ---------------------------------------------------------------------------


def test_rate_limit_returns_429_with_retry_after():
    client = mock_client(rate_limit_enabled=True, rl_register_ip_per_hour=1)
    with client:
        first = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert first.status_code == 200
        second = client.post(
            "/api/auth/register",
            json={**SAMPLE_REGISTER, "email": "second@example.com"},
        )
        assert second.status_code == 429
        assert second.headers.get("retry-after")
        assert second.headers.get("x-request-id")
        body = second.json()
        assert body["status"] is False and body["status_code"] == 429
        assert body["retry_after"] >= 1
        assert body["request_id"] == second.headers["x-request-id"]


@pytest.mark.parametrize(
    "content_type",
    [
        "application/json",
        "application/json; charset=utf-8",
        "Application/JSON",
        "application/vnd.api+json",
    ],
)
def test_email_rate_limit_applies_across_content_types(content_type):
    client = mock_client(
        rate_limit_enabled=True,
        rl_register_ip_per_hour=100,
        rl_register_email_per_hour=1,
    )
    body_text = json.dumps(SAMPLE_REGISTER)
    with client:
        first = client.post(
            "/api/auth/register",
            content=body_text,
            headers={"Content-Type": content_type},
        )
        second = client.post(
            "/api/auth/register",
            content=body_text,
            headers={"Content-Type": content_type},
        )
    assert first.status_code == 200
    assert second.status_code == 429
    assert second.json()["retry_after"] >= 1


def test_invalid_body_does_not_consume_email_quota():
    client = mock_client(
        rate_limit_enabled=True,
        rl_register_ip_per_hour=100,
        rl_register_email_per_hour=1,
    )
    email = "victim@example.com"
    with client:
        malformed = client.post("/api/auth/register", json={"email": email})
        assert malformed.status_code == 422
        valid = client.post("/api/auth/register", json={**SAMPLE_REGISTER, "email": email})
        assert valid.status_code == 200
        limited = client.post("/api/auth/register", json={**SAMPLE_REGISTER, "email": email})
        assert limited.status_code == 429


def test_forgot_password_is_rate_limited_by_email_after_validation():
    client = mock_client(
        rate_limit_enabled=True,
        rl_forgot_ip_per_hour=100,
        rl_forgot_email_per_hour=1,
    )
    with client:
        first = client.post("/api/auth/forgot-password", json={"email": "agency@example.com"})
        assert first.status_code == 200
        second = client.post("/api/auth/forgot-password", json={"email": "agency@example.com"})
        assert second.status_code == 429
        assert second.headers.get("retry-after")
        assert second.json()["retry_after"] >= 1
        assert second.json()["error_code"] == "RATE_LIMITED"


def test_verify_otp_is_rate_limited_by_email_after_validation():
    client = mock_client(
        rate_limit_enabled=True,
        rl_verify_ip_per_10min=100,
        rl_verify_email_per_hour=1,
    )
    payload = {"email": "agency@example.com", "otp": "1234"}
    with client:
        first = client.post("/api/auth/verify-otp", json=payload)
        assert first.status_code == 404
        second = client.post("/api/auth/verify-otp", json=payload)
        assert second.status_code == 429


def test_forwarded_for_is_ignored_without_trusted_proxies():
    client = mock_client(rate_limit_enabled=True, rl_register_ip_per_hour=1)
    with client:
        first = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert first.status_code == 200
        second = client.post(
            "/api/auth/register",
            json={**SAMPLE_REGISTER, "email": "second@example.com"},
            headers={"X-Forwarded-For": "203.0.113.50"},
        )
        assert second.status_code == 429


def test_otp_attempts_are_cumulative_and_not_reset_by_resend():
    client = mock_client(otp_max_attempts=2)
    with client:
        assert client.post("/api/auth/register", json=SAMPLE_REGISTER).status_code == 200
        for _ in range(2):
            res = client.post(
                "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "9999"}
            )
            assert res.status_code == 400

        capped = client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "9999"}
        )
        assert capped.status_code == 429
        assert capped.json()["status"] is False
        assert capped.json()["retry_after"] >= 1
        assert capped.headers.get("retry-after")

        assert client.post("/api/auth/register", json=SAMPLE_REGISTER).status_code == 200
        after_resend = client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"}
        )
        assert after_resend.status_code == 429


def test_otp_transport_failure_does_not_consume_attempt():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    client, _ = live_client(handler, otp_max_attempts=1)
    payload = {"email": "agency@example.com", "otp": "6021"}
    with client:
        for _ in range(2):
            res = client.post("/api/auth/verify-otp", json=payload)
            assert res.status_code == 504
            assert res.json()["status"] is False


def test_single_flight_coalesces_concurrent_same_email_register():
    class SlowTransport(httpx.AsyncBaseTransport):
        def __init__(self) -> None:
            self.calls = 0

        async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
            self.calls += 1
            await asyncio.sleep(0.05)
            return httpx.Response(200, json=OK_ENVELOPE)

    transport = SlowTransport()
    app = create_app(
        make_settings(flybooking_mode="live", legal_pages_final=True), transport=transport
    )

    async def run():
        async_client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        )
        try:
            return await asyncio.gather(
                async_client.post("/api/auth/register", json=SAMPLE_REGISTER),
                async_client.post("/api/auth/register", json=SAMPLE_REGISTER),
            )
        finally:
            await async_client.aclose()

    results = asyncio.run(run())
    assert transport.calls == 1
    assert [res.status_code for res in results] == [200, 200]
    assert results[0].json() == results[1].json() == OK_ENVELOPE


# ---------------------------------------------------------------------------
# Catalog endpoints
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "query,expected",
    [
        ("q=cox", ["CXB"]),
        ("q=dubai", ["DXB"]),
        ("q=zzz", []),
        ("", None),
    ],
)
def test_airports_search(query, expected):
    client = mock_client()
    with client:
        res = client.get(f"/api/catalog/airports?{query}")
    assert res.status_code == 200
    airports = res.json()["data"]["airports"]
    if expected is None:
        assert len(airports) >= 20
    else:
        assert [a["code"] for a in airports] == expected


def test_airlines_catalog():
    client = mock_client()
    with client:
        res = client.get("/api/catalog/airlines")
    airlines = res.json()["data"]["airlines"]
    codes = {a["code"] for a in airlines}
    assert {"BG", "BS", "2A", "VQ", "EK", "QR"} <= codes
    assert all(a["name"] and a["color"] for a in airlines)


def test_flight_search_returns_sorted_deterministic_results():
    client = mock_client()
    depart = future_day(30).isoformat()
    params = {
        "from": "DAC",
        "to": "CXB",
        "depart": depart,
        "tripType": "one_way",
        "adults": "2",
        "children": "1",
        "infants": "0",
        "cabin": "economy",
    }
    with client:
        first = client.get("/api/flights/search", params=params)
        second = client.get("/api/flights/search", params=params)
    assert first.status_code == 200
    assert first.headers["cache-control"] == "no-store"
    body = first.json()
    data = body["data"]
    assert body["status"] is True and data["sampleData"] is True
    assert data["status"] == "complete"
    assert data["searchId"] and data["expiresAt"]
    items = data["itineraries"]
    assert len(items) == 10
    assert data["totalCount"] == 10
    prices = [i["price"]["amount"] for i in items]
    assert prices == sorted(prices)
    assert all(
        i["departure"]["airport"] == "DAC" and i["arrival"]["airport"] == "CXB" for i in items
    )
    for item in items:
        assert item["searchId"] == data["searchId"]
        assert item["expiresAt"] == data["expiresAt"]
        assert isinstance(item["seatsLeft"], int) and 1 <= item["seatsLeft"] <= 9
        assert "fareBreakdown" in item
        assert len(item["fareFamilies"]) == 4
        assert item["segments"]
    # Each request opens a fresh session, so only the session identifiers differ.
    other = second.json()["data"]
    assert other["searchId"] != data["searchId"]
    assert [i["id"] for i in other["itineraries"]] == [i["id"] for i in items]
    assert [i["price"]["amount"] for i in other["itineraries"]] == prices
    assert data["return_itineraries"] == []
    # The facade persists its session for follow-up fare/booking calls.
    stored = client.get(f"/api/flights/search/sessions/{data['searchId']}")
    assert stored.status_code == 200
    assert stored.json()["data"]["totalCount"] == 10


def test_flight_search_round_trip_has_return_leg():
    client = mock_client()
    with client:
        res = client.get(
            "/api/flights/search",
            params={
                "from": "DAC",
                "to": "BKK",
                "depart": future_day(30).isoformat(),
                "return": future_day(37).isoformat(),
                "tripType": "round_trip",
            },
        )
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data["itineraries"]) == 12
    assert len(data["return_itineraries"]) == 8
    assert all(i["departure"]["airport"] == "BKK" for i in data["return_itineraries"])


def test_flight_search_errors_use_envelope_with_request_id():
    client = mock_client()
    depart = future_day(30).isoformat()
    with client:
        cases = [
            client.get(
                "/api/flights/search", params={"from": "XXX", "to": "CXB", "depart": depart}
            ),
            client.get(
                "/api/flights/search", params={"from": "DAC", "to": "DAC", "depart": depart}
            ),
            client.get(
                "/api/flights/search",
                params={"from": "DAC", "to": "CXB", "depart": depart, "tripType": "multi_city"},
            ),
            client.get(
                "/api/flights/search",
                params={"from": "DAC", "to": "CXB", "depart": depart, "cabin": "rocket"},
            ),
            client.get(
                "/api/flights/search",
                params={
                    "from": "DAC",
                    "to": "CXB",
                    "depart": depart,
                    "return": future_day(20).isoformat(),
                    "tripType": "round_trip",
                },
            ),
        ]
    for res in cases:
        assert res.status_code == 422
        body = res.json()
        assert body["status"] is False and body["status_code"] == 422 and body["message"]
        assert body["request_id"] == res.headers["x-request-id"]
