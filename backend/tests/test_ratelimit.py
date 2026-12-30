from __future__ import annotations

import pytest
from helpers import make_settings

from app.net import parse_trusted_proxies, resolve_client_ip
from app.ratelimit import SlidingWindowLimiter, is_json_content_type, rate_rules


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
    }
    assert rules["/api/auth/forgot-password"].email_limit == 7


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
