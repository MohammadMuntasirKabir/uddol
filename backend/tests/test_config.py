from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.config import Settings


def make(**overrides) -> Settings:
    defaults = dict(flybooking_mode="mock", environment="test")
    defaults.update(overrides)
    return Settings(_env_file=None, **defaults)


def test_default_mode_is_mock(monkeypatch):
    monkeypatch.delenv("FLYBOOKING_MODE", raising=False)
    settings = Settings(_env_file=None)
    assert settings.flybooking_mode == "mock"
    assert settings.mode == "mock"


@pytest.mark.parametrize("mode", ["moc", "", "LIVE ", "Live", "production"])
def test_invalid_mode_raises(mode):
    with pytest.raises(ValidationError):
        Settings(_env_file=None, flybooking_mode=mode)


def test_valid_live_mode():
    assert make(flybooking_mode="live").mode == "live"


@pytest.mark.parametrize(
    "overrides",
    [
        {"flybooking_timeout_s": 0},
        {"flybooking_timeout_s": -1},
        {"flybooking_timeout_s": 999},
        {"flybooking_connect_timeout_s": 0},
        {"otp_max_attempts": 0},
        {"otp_guard_ttl_s": 1},
        {"otp_guard_max_entries": 5},
        {"rl_register_ip_per_hour": 0},
        {"rl_register_email_per_hour": -1},
        {"rl_forgot_email_per_hour": 0},
    ],
)
def test_bounds_are_validated(overrides):
    with pytest.raises(ValidationError):
        make(**overrides)


@pytest.mark.parametrize(
    "path",
    ["https://evil.example/collect", "//evil.example/x", "/a/../b", "register", "/a b"],
)
def test_register_path_must_be_relative_and_safe(path):
    with pytest.raises(ValidationError):
        make(flybooking_register_path=path)
    with pytest.raises(ValidationError):
        make(flybooking_verify_otp_path=path)


def test_login_path_may_be_blank_or_relative():
    assert make(flybooking_login_path="").flybooking_login_path == ""
    assert make(flybooking_login_path=" /login ").flybooking_login_path == "/login"
    with pytest.raises(ValidationError):
        make(flybooking_login_path="https://evil.example/login")


@pytest.mark.parametrize(
    "base",
    [
        "api.flybookingbd.com/v1",
        "http://api.flybookingbd.com/v1",
        "https://",
        "https://x.test/v1?q=1",
    ],
)
def test_api_base_requires_https_host_without_query(base):
    with pytest.raises(ValidationError):
        make(flybooking_api_base=base)


def test_api_base_trailing_slash_is_stripped():
    assert make(flybooking_api_base="https://api.example.com/v1/").flybooking_api_base == (
        "https://api.example.com/v1"
    )


@pytest.mark.parametrize(
    "origins",
    [
        "",
        "  ",
        "*",
        "http://localhost:3200,*",
        "ftp://localhost:3200",
        "http://localhost:3200/path",
    ],
)
def test_invalid_origins_are_rejected(origins):
    with pytest.raises(ValidationError):
        make(frontend_origins=origins)


def test_origins_are_parsed_and_normalised():
    settings = make(frontend_origins=" http://localhost:3200/ , https://uddol.example ")
    assert settings.origins == ["http://localhost:3200", "https://uddol.example"]


def test_trusted_proxies_validation():
    assert make(trusted_proxies="127.0.0.1, 10.0.0.0/8").trusted_proxies == "127.0.0.1, 10.0.0.0/8"
    with pytest.raises(ValidationError):
        make(trusted_proxies="not-an-ip")


def test_log_level_is_normalised_and_validated():
    assert make(log_level="debug").log_level == "DEBUG"
    with pytest.raises(ValidationError):
        make(log_level="loud")


def test_environment_is_normalised():
    settings = make(environment=" Production ")
    assert settings.environment == "production"
    assert settings.is_production is True
