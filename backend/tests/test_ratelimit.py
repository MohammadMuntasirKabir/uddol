from __future__ import annotations

import pytest
from helpers import make_settings, mock_client

from app.net import parse_trusted_proxies, resolve_client_ip
from app.ratelimit import SlidingWindowLimiter, is_json_content_type, match_rate_rule, rate_rules


def test_limiter_allows_then_blocks_with_retry_after():
    limiter = SlidingWindowLimiter()
    assert limiter.allow("key", 2, 60, now=100) == (True, 0)
    assert limiter.allow("key", 2, 60, now=101) == (True, 0)
    allowed, retry_after = limiter.allow("key", 2, 60, now=102)
    assert allowed is False
    assert retry_after == 58


def test_limiter_recovers_after_window():
    limiter = SlidingWindowLimiter()
    assert limiter.allow("key", 1, 60, now=100)[0] is True
    assert limiter.allow("key", 1, 60, now=130)[0] is False
    assert limiter.allow("key", 1, 60, now=161)[0] is True


def test_limiter_sweep_removes_stale_buckets():
    limiter = SlidingWindowLimiter()
    limiter.allow("old", 1, 10, now=0)
    limiter.allow("new", 1, 10, now=100)
    assert limiter.key_count == 2
    assert limiter.sweep(now=105) == 1
    assert limiter.key_count == 1


def test_limiter_max_keys_bounds_memory():
    limiter = SlidingWindowLimiter(max_keys=3)
    for index in range(10):
        limiter.allow(f"key-{index}", 5, 3600, now=float(index))
    assert limiter.key_count <= 3


@pytest.mark.parametrize(
    "value",
    [
        "application/json",
        "Application/JSON",
        "application/json; charset=utf-8",
        "application/vnd.api+json",
        "application/ld+json; charset=UTF-8",
    ],
)
def test_json_content_type_is_case_insensitive(value):
    assert is_json_content_type(value) is True


@pytest.mark.parametrize("value", ["", "text/plain", "application/xml", "application/jsonx"])
def test_non_json_content_types_are_rejected(value):
    assert is_json_content_type(value) is False


def test_rate_rules_cover_forgot_password_and_use_config():
    settings = make_settings(rl_forgot_email_per_hour=7)
    rules = rate_rules(settings)
    assert set(rules) == {
        "/api/auth/register",
        "/api/auth/verify-otp",
        "/api/auth/login",
        "/api/auth/forgot-password",
        "/api/auth/register/individual",
        "/api/auth/otp/resend",
        "/api/auth/login/verify-otp",
        "/api/auth/reset-password",
        "/api/auth/refresh",
        "/api/auth/social/google",
        "/api/auth/social/facebook",
        "/api/auth/social/apple",
        "/api/flights/search/sessions",
        "/api/flights/search/sessions/{searchId}",
        "/api/flights/calendar",
        "/api/flights/search/sessions/{searchId}/itineraries/{itineraryId}/fares",
        "/api/flights/search/sessions/{searchId}/fares/{fareId}/rules",
        "/api/flights/search/sessions/{searchId}/fares/{fareId}/revalidate",
        "/api/bookings",
        "/api/bookings/{bookingId}",
        "/api/bookings/{bookingId}/passengers",
        "/api/bookings/{bookingId}/add-ons",
        "/api/bookings/{bookingId}/payment",
        "/api/bookings/{bookingId}/cancel",
        "/api/visa/inquiries",
    }
    assert rules["/api/auth/forgot-password"].email_limit == 7
    assert rules["/api/auth/register/individual"].ip_limit == 5
    assert rules["/api/auth/otp/resend"].ip_limit == 10
    assert rules["/api/auth/login/verify-otp"].ip_limit == 20
    assert rules["/api/auth/reset-password"].email_limit == 5
    assert rules["/api/auth/refresh"].ip_window_s == 3600
    for provider in ("google", "facebook", "apple"):
        rule = rules[f"/api/auth/social/{provider}"]
        assert rule.ip_limit == 20
        assert rule.ip_window_s == 900
        assert rule.methods == frozenset({"POST"})
    # Contract 17 §10 non-auth budgets.
    assert rules["/api/flights/search/sessions"].ip_limit == 30
    assert rules["/api/flights/search/sessions"].ip_window_s == 600
    assert rules["/api/flights/search/sessions/{searchId}"].ip_limit == 120
    assert rules["/api/flights/search/sessions/{searchId}"].methods == frozenset({"GET"})
    assert rules["/api/flights/calendar"].ip_limit == 60
    assert rules["/api/flights/calendar"].methods == frozenset({"GET"})
    fares = "/api/flights/search/sessions/{searchId}/itineraries/{itineraryId}/fares"
    fare_rules = "/api/flights/search/sessions/{searchId}/fares/{fareId}/rules"
    revalidate = "/api/flights/search/sessions/{searchId}/fares/{fareId}/revalidate"
    assert rules[fares].ip_limit == rules[fare_rules].ip_limit == 120
    assert rules[fares].ip_window_s == rules[fare_rules].ip_window_s == 600
    assert rules[fares].methods == rules[fare_rules].methods == frozenset({"GET"})
    assert rules[revalidate].ip_limit == 120
    assert rules[revalidate].methods == frozenset({"POST"})
    assert rules["/api/bookings"].ip_limit == 20
    assert rules["/api/bookings"].ip_window_s == 3600
    assert rules["/api/bookings"].methods == frozenset({"POST"})
    assert rules["/api/bookings/{bookingId}"].ip_limit == 120
    assert rules["/api/bookings/{bookingId}"].methods == frozenset({"PATCH"})
    assert rules["/api/bookings/{bookingId}/passengers"].ip_limit == 120
    assert rules["/api/bookings/{bookingId}/add-ons"].ip_limit == 120
    assert rules["/api/bookings/{bookingId}/add-ons"].methods == frozenset({"PUT"})
    assert rules["/api/bookings/{bookingId}/payment"].ip_limit == 10
    assert rules["/api/bookings/{bookingId}/payment"].ip_window_s == 3600
    assert rules["/api/bookings/{bookingId}/cancel"].ip_limit == 120
    assert rules["/api/visa/inquiries"].ip_limit == 10
    assert rules["/api/visa/inquiries"].methods == frozenset({"POST"})


def test_match_rate_rule_handles_static_and_template_paths():
    rules = rate_rules(make_settings())
    assert match_rate_rule(rules, "POST", "/api/bookings")[0] == "/api/bookings"
    assert match_rate_rule(rules, "PATCH", "/api/bookings/bkg_123")[0] == (
        "/api/bookings/{bookingId}"
    )
    assert match_rate_rule(rules, "POST", "/api/bookings/bkg_123") is None
    assert match_rate_rule(rules, "GET", "/api/flights/search/sessions/abc")[0] == (
        "/api/flights/search/sessions/{searchId}"
    )
    assert match_rate_rule(rules, "GET", "/api/flights/search/sessions/abc")[1].ip_limit == 120
    assert (
        match_rate_rule(rules, "GET", "/api/flights/search/sessions/abc/fares/f1/rules")[0]
        == "/api/flights/search/sessions/{searchId}/fares/{fareId}/rules"
    )
    assert (
        match_rate_rule(rules, "POST", "/api/flights/search/sessions/abc/fares/f1/revalidate")[0]
        == "/api/flights/search/sessions/{searchId}/fares/{fareId}/revalidate"
    )
    assert (
        match_rate_rule(rules, "GET", "/api/flights/search/sessions/abc/fares/f1/revalidate")
        is None
    )
    assert match_rate_rule(rules, "GET", "/api/flights/calendar")[0] == "/api/flights/calendar"
    assert match_rate_rule(rules, "POST", "/api/flights/calendar") is None
    assert match_rate_rule(rules, "PUT", "/api/bookings/b1/add-ons")[0] == (
        "/api/bookings/{bookingId}/add-ons"
    )
    assert match_rate_rule(rules, "POST", "/api/visa/inquiries")[0] == "/api/visa/inquiries"
    assert match_rate_rule(rules, "GET", "/api/auth/register") is None
    assert match_rate_rule(rules, "POST", "/api/bookings/b1/payment/extra") is None


def test_middleware_rate_limits_dynamic_booking_payment_route():
    client = mock_client(rate_limit_enabled=True)
    with client:
        for _ in range(10):
            res = client.post("/api/bookings/bkg_missing/payment", json={"method": "card"})
            assert res.status_code == 401
        blocked = client.post("/api/bookings/bkg_missing/payment", json={"method": "card"})
        assert blocked.status_code == 429
        body = blocked.json()
        assert body["error_code"] == "RATE_LIMITED"
        assert body["retry_after"] >= 1
        assert blocked.headers.get("retry-after") == str(body["retry_after"])
        # GET on the same path is outside the POST-only payment rule.
        assert client.get("/api/bookings/bkg_missing/payment").status_code == 401


def test_social_facebook_is_rate_limited():
    client = mock_client(rate_limit_enabled=True)
    with client:
        for _ in range(20):
            assert (
                client.post("/api/auth/social/facebook", json={"accessToken": "x"}).status_code
                == 200
            )
        blocked = client.post("/api/auth/social/facebook", json={"accessToken": "x"})
    assert blocked.status_code == 429
    assert blocked.json()["error_code"] == "RATE_LIMITED"


def test_resolve_client_ip_ignores_forwarded_for_without_trusted_proxy():
    headers = {"x-forwarded-for": "203.0.113.50"}
    assert resolve_client_ip(("198.51.100.7", 1234), headers, ()) == "198.51.100.7"


def test_resolve_client_ip_uses_trusted_proxy_header():
    trusted = parse_trusted_proxies("127.0.0.1,10.0.0.0/8")
    headers = {"x-forwarded-for": "spoofed, 203.0.113.50"}
    assert resolve_client_ip(("127.0.0.1", 1234), headers, trusted) == "203.0.113.50"
    assert resolve_client_ip(("10.1.2.3", 1234), headers, trusted) == "203.0.113.50"


def test_resolve_client_ip_ignores_untrusted_peer_and_bad_header():
    trusted = parse_trusted_proxies("10.0.0.0/8")
    headers = {"x-forwarded-for": "203.0.113.50"}
    assert resolve_client_ip(("198.51.100.7", 1234), headers, trusted) == "198.51.100.7"
    assert resolve_client_ip(("10.1.2.3", 1234), {"x-forwarded-for": "nope"}, trusted) == "10.1.2.3"
    assert resolve_client_ip(("10.1.2.3", 1234), {}, trusted) == "10.1.2.3"


def test_resolve_client_ip_groups_ipv6_by_64():
    first = resolve_client_ip(("2001:db8:abcd:12::1", 1234), {}, ())
    second = resolve_client_ip(("2001:db8:abcd:12::ffff", 1234), {}, ())
    assert first == second == "2001:db8:abcd:12::"
    other = resolve_client_ip(("2001:db8:abcd:13::1", 1234), {}, ())
    assert other != first


def test_parse_trusted_proxies_rejects_garbage():
    with pytest.raises(ValueError):
        parse_trusted_proxies("127.0.0.1,not-an-ip")
