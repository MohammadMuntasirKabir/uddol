from __future__ import annotations

import re
from functools import lru_cache
from typing import Literal
from urllib.parse import urlparse

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from .net import parse_trusted_proxies

_PATH_RE = re.compile(r"^/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]*$")
_LOG_LEVELS = {"CRITICAL", "ERROR", "WARNING", "INFO", "DEBUG"}
_PRODUCTION_ENVIRONMENTS = {"production", "prod"}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Uddol API"
    environment: str = "development"
    log_level: str = "INFO"
    frontend_origins: str = "http://localhost:3200,http://127.0.0.1:3200"
    trusted_proxies: str = ""

    # flybookingbd / FarhanTrip upstream — safe default is the in-memory mock.
    flybooking_mode: Literal["live", "mock"] = "mock"
    flybooking_api_base: str = "https://api.flybookingbd.com/v1"
    flybooking_timeout_s: float = Field(default=20.0, gt=0, le=120)
    flybooking_connect_timeout_s: float = Field(default=5.0, gt=0, le=60)
    flybooking_register_path: str = "/register"
    flybooking_verify_otp_path: str = "/register/register_otp_verify"
    flybooking_login_path: str = ""

    # OTP attempt guard (in-process, soft state)
    otp_max_attempts: int = Field(default=5, ge=1, le=50)
    otp_guard_ttl_s: int = Field(default=900, ge=10, le=86400)
    otp_guard_max_entries: int = Field(default=5000, ge=10, le=100000)

    # In-memory rate limits for the auth routes
    rate_limit_enabled: bool = True
    rl_register_ip_per_hour: int = Field(default=5, ge=1, le=100000)
    rl_register_email_per_hour: int = Field(default=3, ge=1, le=100000)
    rl_verify_email_per_hour: int = Field(default=10, ge=1, le=100000)
    rl_verify_ip_per_10min: int = Field(default=20, ge=1, le=100000)
    rl_login_ip_per_15min: int = Field(default=10, ge=1, le=100000)
    rl_login_email_per_15min: int = Field(default=10, ge=1, le=100000)
    rl_forgot_ip_per_hour: int = Field(default=5, ge=1, le=100000)
    rl_forgot_email_per_hour: int = Field(default=3, ge=1, le=100000)

    @field_validator("environment")
    @classmethod
    def _validate_environment(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("log_level")
    @classmethod
    def _validate_log_level(cls, value: str) -> str:
        level = value.strip().upper()
        if level not in _LOG_LEVELS:
            raise ValueError("log_level must be one of DEBUG, INFO, WARNING, ERROR, CRITICAL")
        return level

    @field_validator("flybooking_api_base")
    @classmethod
    def _validate_api_base(cls, value: str) -> str:
        base = value.strip().rstrip("/")
        parsed = urlparse(base)
        if parsed.scheme != "https" or not parsed.netloc or parsed.query or parsed.fragment:
            raise ValueError(
                "flybooking_api_base must be an https URL with a host and no query or fragment"
            )
        return base

    @field_validator("flybooking_register_path", "flybooking_verify_otp_path")
    @classmethod
    def _validate_required_path(cls, value: str) -> str:
        path = value.strip()
        if not _PATH_RE.fullmatch(path):
            raise ValueError("upstream path must be a relative path starting with /")
        return path

    @field_validator("flybooking_login_path")
    @classmethod
    def _validate_optional_path(cls, value: str) -> str:
        path = value.strip()
        if path and not _PATH_RE.fullmatch(path):
            raise ValueError("upstream path must be a relative path starting with /")
        return path

    @field_validator("frontend_origins")
    @classmethod
    def _validate_origins(cls, value: str) -> str:
        origins = [origin.strip() for origin in value.split(",") if origin.strip()]
        if not origins:
            raise ValueError("frontend_origins must contain at least one origin")
        for origin in origins:
            if origin == "*":
                raise ValueError("wildcard origins are not allowed")
            parsed = urlparse(origin)
            if parsed.scheme not in {"http", "https"} or not parsed.netloc:
                raise ValueError(f"invalid origin: {origin}")
            if parsed.path not in {"", "/"} or parsed.query or parsed.fragment:
                raise ValueError(f"origin must not include a path, query or fragment: {origin}")
        return ",".join(origin.rstrip("/") for origin in origins)

    @field_validator("trusted_proxies")
    @classmethod
    def _validate_trusted_proxies(cls, value: str) -> str:
        parse_trusted_proxies(value)
        return value.strip()

    @property
    def origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origins.split(",") if origin.strip()]

    @property
    def mode(self) -> str:
        return self.flybooking_mode

    @property
    def is_production(self) -> bool:
        return self.environment in _PRODUCTION_ENVIRONMENTS


@lru_cache
def get_settings() -> Settings:
    return Settings()
