from __future__ import annotations

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

SAMPLE_REGISTER = {
    "email": "agency@example.com",
    "mobile": "1700000000",
    "companyName": "Example Travels",
    "password": "ExamplePass1!",
    "tradeLicenseNumber": "TL-000",
    "civilAviationLicenseNumber": "CA-000",
    "NID_Number": "0000000000",
    "passportNumber": "X0000000",
    "division": "DHAKA",
    "district": "DHAKA",
    "zone": "DHAKA",
    "title": "MR",
    "firstName": "TEST",
    "lastName": "USER",
    "address": "DHAKA-1212",
    "zip": "1212",
}

OK_ENVELOPE = {"status": True, "status_code": 200, "message": "OTP sent successfully."}
VERIFY_OK = {
    "status": True,
    "status_code": 200,
    "message": "OTP Verification successfull. Please check your mail for login information.",
}


def live_client(handler, **overrides):
    seen: list[httpx.Request] = []

    def record(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return handler(request)

    defaults = dict(
        flybooking_mode="live",
        flybooking_api_base="https://api.flybookingbd.com/v1",
        flybooking_login_path="",
        environment="test",
        rate_limit_enabled=False,
    )
    defaults.update(overrides)
    app = create_app(Settings(**defaults), transport=httpx.MockTransport(record))
    return TestClient(app), seen


def mock_client(**overrides) -> TestClient:
    defaults = dict(flybooking_mode="mock", environment="test", rate_limit_enabled=False)
    defaults.update(overrides)
    app = create_app(Settings(**defaults))
    return TestClient(app)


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
    assert res.json() == VERIFY_OK
    req = seen[0]
    assert str(req.url) == "https://api.flybookingbd.com/v1/register/register_otp_verify"
    assert json_loads(req.content) == payload


def test_upstream_error_envelope_passthrough():
    upstream = {"status": False, "status_code": 4, "message": "Invalid JSON data sent in request body."}

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=upstream)

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 200
    assert res.json() == upstream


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


def test_upstream_connect_error_maps_to_502():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route", request=request)

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "6021"})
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


def test_upstream_4xx_envelope_passthrough():
    upstream = {"status": False, "status_code": 422, "message": "Email already exists."}

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(422, json=upstream)

    client, _ = live_client(handler)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
    assert res.status_code == 422
    assert res.json() == upstream


def test_validation_error_uses_envelope():
    client = mock_client()
    with client:
        res = client.post("/api/auth/register", json={"email": "not-an-email"})
    assert res.status_code == 422
    body = res.json()
    assert body["status"] is False and body["status_code"] == 422
    assert isinstance(body["message"], str) and body["message"]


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


def test_login_live_unconfigured_returns_501():
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("upstream must not be called")

    client, seen = live_client(handler)
    with client:
        res = client.post("/api/auth/login", json={"email": "agency@example.com", "password": "ExamplePass1!"})
    assert res.status_code == 501
    assert res.json()["status"] is False
    assert not seen


def test_login_live_with_configured_path_proxies():
    upstream = {"status": True, "status_code": 200, "message": "Login success", "data": {"token": "t"}}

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
    assert json_loads(req.content) == {"email": "agency@example.com", "password": "ExamplePass1!"}


def test_mock_register_verify_login_flow():
    client = mock_client()
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert res.status_code == 200
        assert res.json()["status"] is True
        assert "1234" in res.json()["message"]

        bad = client.post("/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "9999"})
        assert bad.status_code == 400 and bad.json()["status"] is False

        verified = client.post("/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"})
        assert verified.status_code == 200
        assert verified.json() == VERIFY_OK

        dup = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert dup.status_code == 409 and dup.json()["status"] is False

        wrong = client.post("/api/auth/login", json={"email": "agency@example.com", "password": "WrongPass1!"})
        assert wrong.status_code == 401 and wrong.json()["status"] is False

        ok = client.post("/api/auth/login", json={"email": "agency@example.com", "password": "ExamplePass1!"})
        assert ok.status_code == 200
        body = ok.json()
        assert body["status"] is True
        assert body["data"]["access_token"].startswith("demo_")
        assert body["data"]["user"]["companyName"] == "Example Travels"
        assert "password" not in body["data"]["user"]


def test_meta_and_health():
    client = mock_client()
    with client:
        meta = client.get("/api/meta").json()
        assert meta["status"] is True and meta["data"]["mode"] == "mock"
        assert meta["data"]["loginAvailable"] is True
        assert client.get("/api/health").json()["status"] is True


def test_forgot_password_reports_not_connected():
    client = mock_client()
    with client:
        res = client.post("/api/auth/forgot-password", json={"email": "agency@example.com"})
    assert res.status_code == 501
    body = res.json()
    assert body["status"] is False and body["status_code"] == 501
    assert "not connected" in body["message"].lower()


def test_forgot_password_validates_email():
    client = mock_client()
    with client:
        res = client.post("/api/auth/forgot-password", json={"email": "nope"})
    assert res.status_code == 422 and res.json()["status"] is False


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


def test_otp_attempts_are_capped_and_reset_by_resend():
    client = mock_client(otp_max_attempts=2)
    with client:
        assert client.post("/api/auth/register", json=SAMPLE_REGISTER).status_code == 200
        for _ in range(2):
            res = client.post("/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "9999"})
            assert res.status_code == 400

        capped = client.post("/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "9999"})
        assert capped.status_code == 429
        assert capped.json()["status"] is False

        assert client.post("/api/auth/register", json=SAMPLE_REGISTER).status_code == 200
        ok = client.post("/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"})
        assert ok.status_code == 200 and ok.json()["status"] is True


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
    params = {
        "from": "DAC",
        "to": "CXB",
        "depart": "2027-01-20",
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
    body = first.json()
    assert body["status"] is True and body["data"]["sampleData"] is True
    items = body["data"]["itineraries"]
    assert len(items) == 10
    prices = [i["price"]["amount"] for i in items]
    assert prices == sorted(prices)
    assert all(i["departure"]["airport"] == "DAC" and i["arrival"]["airport"] == "CXB" for i in items)
    for item in items:
        assert item["departure"]["at"] < item["arrival"]["at"] or item["stops"] > 0
        assert item["totalPrice"]["amount"] == int(round(item["price"]["amount"] * 2.75 / 10.0) * 10)
        assert item["airline"]["code"] and item["flightNumber"]
    assert body == second.json()
    assert body["data"]["return_itineraries"] == []


def test_flight_search_round_trip_has_return_leg():
    client = mock_client()
    with client:
        res = client.get(
            "/api/flights/search",
            params={
                "from": "DAC",
                "to": "BKK",
                "depart": "2027-01-20",
                "return": "2027-01-27",
                "tripType": "round_trip",
            },
        )
    assert res.status_code == 200
    data = res.json()["data"]
    assert len(data["itineraries"]) == 12
    assert len(data["return_itineraries"]) == 8
    assert all(i["departure"]["airport"] == "BKK" for i in data["return_itineraries"])


def test_flight_search_errors_use_envelope():
    client = mock_client()
    with client:
        bad_airport = client.get("/api/flights/search", params={"from": "XXX", "to": "CXB", "depart": "2027-01-20"})
        same = client.get("/api/flights/search", params={"from": "DAC", "to": "DAC", "depart": "2027-01-20"})
        multi = client.get(
            "/api/flights/search",
            params={"from": "DAC", "to": "CXB", "depart": "2027-01-20", "tripType": "multi_city"},
        )
        bad_cabin = client.get(
            "/api/flights/search",
            params={"from": "DAC", "to": "CXB", "depart": "2027-01-20", "cabin": "rocket"},
        )
        bad_return = client.get(
            "/api/flights/search",
            params={
                "from": "DAC",
                "to": "CXB",
                "depart": "2027-01-20",
                "return": "2027-01-10",
                "tripType": "round_trip",
            },
        )
    for res in (bad_airport, same, multi, bad_cabin, bad_return):
        assert res.status_code == 422
        body = res.json()
        assert body["status"] is False and body["status_code"] == 422 and body["message"]


def json_loads(content: bytes):
    import json

    return json.loads(content.decode())
