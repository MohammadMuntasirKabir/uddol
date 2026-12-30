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
