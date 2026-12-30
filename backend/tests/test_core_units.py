from __future__ import annotations

import json
from datetime import UTC, datetime

import pytest
from starlette.requests import Request

from app.booking_store import BookingStore
from app.config import Settings
from app.main import _cache_control, create_app
from app.ratelimit import RateRule, match_rate_rule
from app.responses import error_body, error_code_for_status, error_response, ok

_PUBLIC_CACHE = "public, max-age=300, stale-while-revalidate=600"
_ENV_KEYS = (
    "APP_NAME",
    "ENVIRONMENT",
    "FLYBOOKING_API_BASE",
    "FLYBOOKING_CONNECT_TIMEOUT_S",
    "FLYBOOKING_FORGOT_PATH",
    "FLYBOOKING_LOGIN_PATH",
    "FLYBOOKING_MODE",
    "FLYBOOKING_RESET_PATH",
    "FLYBOOKING_TIMEOUT_S",
    "FRONTEND_ORIGINS",
    "LEGAL_PAGES_FINAL",
    "LOG_LEVEL",
    "MOCK_LOGIN_OTP",
    "RATE_LIMIT_ENABLED",
    "TRUSTED_PROXIES",
)


def _request(request_id: str) -> Request:
    return Request(
        {
            "type": "http",
            "method": "GET",
            "path": "/test",
            "headers": [],
            "state": {"request_id": request_id},
        }
    )


def test_safety_defaults_for_legal_rate_limit_and_optional_live_paths(monkeypatch):
    for key in _ENV_KEYS:
        monkeypatch.delenv(key, raising=False)
    settings = Settings(_env_file=None)
    assert settings.legal_pages_final is False
    assert settings.rate_limit_enabled is True
    assert settings.mock_login_otp is False
    assert settings.flybooking_login_path == ""
    assert settings.flybooking_forgot_path == ""
    assert settings.flybooking_reset_path == ""
    assert settings.flybooking_api_base == "https://api.flybookingbd.com/v1"
    assert settings.flybooking_timeout_s == 20.0
    assert settings.flybooking_connect_timeout_s == 5.0


def test_environment_variables_override_safety_flags(monkeypatch):
    monkeypatch.setenv("FLYBOOKING_MODE", "live")
    monkeypatch.setenv("ENVIRONMENT", "staging")
    monkeypatch.setenv("LEGAL_PAGES_FINAL", "true")
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "false")
    monkeypatch.setenv("MOCK_LOGIN_OTP", "true")
    monkeypatch.setenv("FLYBOOKING_LOGIN_PATH", " /login ")
    monkeypatch.setenv("FLYBOOKING_RESET_PATH", "/reset")
    monkeypatch.setenv("FLYBOOKING_API_BASE", "https://provider.example/v2/")
    settings = Settings(_env_file=None)
    assert settings.mode == "live"
    assert settings.environment == "staging"
    assert settings.is_production is False
    assert settings.legal_pages_final is True
    assert settings.rate_limit_enabled is False
    assert settings.mock_login_otp is True
    assert settings.flybooking_login_path == "/login"
    assert settings.flybooking_reset_path == "/reset"
    assert settings.flybooking_api_base == "https://provider.example/v2"


def test_production_environment_variables_refuse_mock_mode(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("FLYBOOKING_MODE", "mock")
    settings = Settings(_env_file=None)
    assert settings.is_production is True
    with pytest.raises(RuntimeError, match="not allowed"):
        create_app(settings)


def test_ok_builder_includes_data_only_when_not_none():
    assert ok() == {"status": True, "status_code": 200, "message": "OK"}
    assert ok(None) == {"status": True, "status_code": 200, "message": "OK"}
    assert ok({}) == {
        "status": True,
        "status_code": 200,
        "message": "OK",
        "data": {},
    }
    assert ok([], message="Created", status_code=201) == {
        "status": True,
        "status_code": 201,
        "message": "Created",
        "data": [],
    }
    assert ok(0)["data"] == 0


@pytest.mark.parametrize(
    ("status", "expected"),
    [
        (401, "AUTH_REQUIRED"),
        (403, "FORBIDDEN"),
        (404, "NOT_FOUND"),
        (405, "METHOD_NOT_ALLOWED"),
        (409, "CONFLICT"),
        (410, "GONE"),
        (413, "PAYLOAD_TOO_LARGE"),
        (415, "UNSUPPORTED_MEDIA_TYPE"),
        (422, "VALIDATION_FAILED"),
        (429, "RATE_LIMITED"),
        (500, "INTERNAL_ERROR"),
        (501, "CAPABILITY_UNAVAILABLE"),
        (502, "PROVIDER_UNAVAILABLE"),
        (504, "PROVIDER_TIMEOUT"),
        (400, "HTTP_ERROR"),
        (418, "HTTP_ERROR"),
        (599, "HTTP_ERROR"),
    ],
)
def test_error_code_for_status_maps_known_statuses_and_falls_back(status, expected):
    assert error_code_for_status(status) == expected


def test_error_body_builds_envelope_with_optional_request_id_and_extra():
    base = error_body(404, "Not found.")
    assert base == {
        "status": False,
        "status_code": 404,
        "message": "Not found.",
        "error_code": "NOT_FOUND",
    }
    assert "request_id" not in base

    detailed = error_body(
        429,
        "Slow down.",
        error_code="CUSTOM_LIMIT",
        request_id="req-12345678",
        retry_after=30,
    )
    assert detailed == {
        "status": False,
        "status_code": 429,
        "message": "Slow down.",
        "error_code": "CUSTOM_LIMIT",
        "request_id": "req-12345678",
        "retry_after": 30,
    }
    assert error_body(500, "Oops", request_id="")["request_id"] == ""


def test_error_response_canonical_form_and_legacy_shorthand():
    request = _request("rid-canonical-01")
    response = error_response(request, 404, "Not found.")
    assert response.status_code == 404
    assert response.media_type == "application/json"
    assert json.loads(response.body) == {
        "status": False,
        "status_code": 404,
        "message": "Not found.",
        "error_code": "NOT_FOUND",
        "request_id": "rid-canonical-01",
    }
    assert response.headers["x-request-id"] == "rid-canonical-01"

    missing_message = error_response(request, 405)
    assert missing_message.status_code == 405
    missing_body = json.loads(missing_message.body)
    assert missing_body["message"] == ""
    assert missing_body["error_code"] == "METHOD_NOT_ALLOWED"
    assert missing_body["request_id"] == "rid-canonical-01"

    limited = error_response(
        request,
        429,
        "Slow down.",
        headers={"Retry-After": "15"},
        retry_after=15,
    )
    assert limited.headers["retry-after"] == "15"
    assert json.loads(limited.body)["retry_after"] == 15

    custom_header = error_response(request, 500, "Oops.", headers={"X-Request-ID": "custom-id-123"})
    assert custom_header.headers["x-request-id"] == "custom-id-123"

    legacy = error_response(409, "Already exists.")
    assert legacy.status_code == 409
    legacy_body = json.loads(legacy.body)
    assert legacy_body == {
        "status": False,
        "status_code": 409,
        "message": "Already exists.",
        "error_code": "CONFLICT",
    }
    assert "request_id" not in legacy_body
    assert "x-request-id" not in legacy.headers

    with pytest.raises(TypeError):
        error_response(request, "not-an-int")  # type: ignore[arg-type]


def test_cache_control_policy_matrix_for_paths_methods_and_statuses():
    public_paths = (
        "/api/meta",
        "/api/catalog/airports",
        "/api/catalog/airports/snapshot",
        "/api/catalog/airports/DAC",
        "/api/catalog/airlines",
        "/api/catalog/cities",
        "/api/catalog/countries",
        "/api/catalog/geo/cities",
        "/api/catalog/geo/countries",
        "/api/content/home",
        "/api/content/offers",
        "/api/flights/calendar",
        "/api/hotels",
        "/api/hotels/hotel-sagar-nirmal-bay",
        "/api/tours",
        "/api/tours/umrah-economy-9n",
        "/api/visa",
        "/api/visa/visa-thailand-tourist",
    )
    for path in public_paths:
        assert _cache_control("GET", path, 200) == _PUBLIC_CACHE, path

    private_paths = (
        "/api/health",
        "/api/account",
        "/api/account/bookings",
        "/api/account/travellers",
        "/api/auth/session",
        "/api/auth/refresh",
        "/api/bookings",
        "/api/bookings/bkg_x",
        "/api/bookings/bkg_x/payment",
        "/api/bookings/bkg_x/confirmation",
        "/api/flights/search",
        "/api/flights/search/sessions",
        "/api/flights/search/sessions/sid",
        "/api/flights/search/sessions/sid/fares/fare/rules",
    )
    for path in private_paths:
        assert _cache_control("GET", path, 200) == "no-store", path

    assert _cache_control("POST", "/api/hotels", 200) == "no-store"
    assert _cache_control("PUT", "/api/hotels", 200) == "no-store"
    assert _cache_control("DELETE", "/api/tours/tour-x", 200) == "no-store"
    assert _cache_control("PUT", "/api/bookings/bkg_x/add-ons", 200) == "no-store"
    assert _cache_control("PATCH", "/api/account", 200) == "no-store"
    assert _cache_control("GET", "/api/hotels", 404) == "no-store"
    assert _cache_control("GET", "/api/hotels", 500) == "no-store"
    assert _cache_control("GET", "/api/not-covered", 200) == ""


def test_rate_rule_matching_normalises_methods_and_escapes_templates():
    rules = {
        "/api/x/{id}": RateRule(5, 60, methods=frozenset({"get"})),
        "/api/x/static": RateRule(9, 60, methods=frozenset({"GET"})),
        "/api/v1.0/{a}/files/{b}": RateRule(7, 60, methods=frozenset({"GET"})),
    }
    assert match_rate_rule(rules, "GET", "/api/x/static")[0] == "/api/x/static"
    assert match_rate_rule(rules, "get", "/api/x/abc")[0] == "/api/x/{id}"
    assert match_rate_rule(rules, "GeT", "/api/x/abc")[1].ip_limit == 5
    assert match_rate_rule(rules, "POST", "/api/x/abc") is None
    for path in ("/api/x/", "/api/x/a/b", "/api/x/abc/"):
        assert match_rate_rule(rules, "GET", path) is None, path

    multi = "/api/v1.0/{a}/files/{b}"
    assert match_rate_rule(rules, "GET", "/api/v1.0/one/files/two")[0] == multi
    assert match_rate_rule(rules, "GET", "/api/v1x0/one/files/two") is None
    assert match_rate_rule(rules, "GET", "/api/v1.0//files/two") is None
    assert match_rate_rule(rules, "GET", "/api/v1.0/one/files/two/extra") is None


def test_rate_rule_validates_budgets_and_normalises_methods():
    rule = RateRule(2, 10, email_limit=1, email_window_s=20, methods=" patch ")
    assert rule.methods == frozenset({"PATCH"})
    assert RateRule(2, 10, methods=frozenset({"get", "Post"})).methods == frozenset({"GET", "POST"})
    for kwargs in (
        {"ip_limit": 0, "ip_window_s": 10},
        {"ip_limit": 1, "ip_window_s": 0},
        {"ip_limit": 1, "ip_window_s": 10, "email_limit": -1},
        {"ip_limit": 1, "ip_window_s": 10, "email_limit": 1, "email_window_s": 0},
    ):
        with pytest.raises(ValueError):
            RateRule(**kwargs)


def test_booking_store_hold_expiry_is_inclusive_at_exact_deadline():
    now = [1000.0]
    store = BookingStore(hold_ttl_s=60, clock=lambda: now[0])
    hold = datetime.fromtimestamp(now[0] + 60, UTC).isoformat()
    booking = {
        "bookingId": "bkg_boundary",
        "status": "DRAFT",
        "holdExpiresAt": hold,
        "createdAt": "1970-01-01T00:16:40+00:00",
        "updatedAt": "1970-01-01T00:16:40+00:00",
    }
    store.create(booking, "owner@example.com", context={"paxCounts": {"adults": 1}})

    now[0] = 1059.0
    live = store.get("bkg_boundary", "owner@example.com")
    assert live is not None and live["status"] == "DRAFT"

    now[0] = 1060.0
    expired = store.get("bkg_boundary", "owner@example.com")
    assert expired is not None and expired["status"] == "EXPIRED"
