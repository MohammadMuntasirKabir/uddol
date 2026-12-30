from __future__ import annotations

import json
from datetime import timedelta

import httpx
from fastapi.testclient import TestClient

from app.catalog import dhaka_today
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


def make_settings(**overrides) -> Settings:
    defaults = dict(flybooking_mode="mock", environment="test", rate_limit_enabled=False)
    defaults.update(overrides)
    return Settings(_env_file=None, **defaults)


def mock_client(**overrides) -> TestClient:
    return TestClient(create_app(make_settings(**overrides)))


def live_client(handler, **overrides) -> tuple[TestClient, list[httpx.Request]]:
    seen: list[httpx.Request] = []

    def record(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return handler(request)

    defaults = dict(
        flybooking_mode="live",
        flybooking_api_base="https://api.flybookingbd.com/v1",
        flybooking_login_path="",
        legal_pages_final=True,
        environment="test",
        rate_limit_enabled=False,
    )
    defaults.update(overrides)
    app = create_app(Settings(_env_file=None, **defaults), transport=httpx.MockTransport(record))
    return TestClient(app), seen


def future_day(days: int = 30):
    return dhaka_today() + timedelta(days=days)


def json_loads(content: bytes):
    return json.loads(content.decode())


def register_agency(
    client: TestClient,
    email: str = "agency@example.com",
    password: str = "ExamplePass1!",
    **overrides,
) -> None:
    payload = {**SAMPLE_REGISTER, "email": email, "password": password, **overrides}
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 200, res.text
    verified = client.post("/api/auth/verify-otp", json={"email": email, "otp": "1234"})
    assert verified.status_code == 200, verified.text


def login(client: TestClient, email: str = "agency@example.com", password: str = "ExamplePass1!"):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["data"]


def auth_headers(
    client: TestClient,
    email: str = "agency@example.com",
    password: str = "ExamplePass1!",
    **overrides,
) -> tuple[dict[str, str], dict]:
    register_agency(client, email=email, password=password, **overrides)
    data = login(client, email=email, password=password)
    return {"Authorization": f"Bearer {data['access_token']}"}, data


def create_search_session(client: TestClient, **overrides) -> dict:
    payload = {
        "tripType": "one_way",
        "from": "DAC",
        "to": "CXB",
        "depart": future_day(30).isoformat(),
        "adults": 1,
        "children": 0,
        "infants": 0,
        "cabin": "economy",
        "fareType": "regular",
    }
    payload.update(overrides)
    res = client.post("/api/flights/search/sessions", json=payload)
    assert res.status_code == 200, res.text
    return res.json()["data"]


def session_itineraries(client: TestClient, search_id: str, **params) -> list[dict]:
    res = client.get(f"/api/flights/search/sessions/{search_id}", params=params)
    assert res.status_code == 200, res.text
    return res.json()["data"]["itineraries"]


def passenger(
    index: int = 0,
    *,
    pax_type: str = "adult",
    title: str = "MR",
    **overrides,
) -> dict:
    payload = {
        "type": pax_type,
        "title": title,
        "firstName": f"Traveller{index}",
        "lastName": "Test",
        "gender": "M",
        "dateOfBirth": "1990-01-01",
        "nationality": "BD",
    }
    payload.update(overrides)
    return payload
