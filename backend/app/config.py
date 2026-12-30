"""Application settings for the Uddol API gateway.

Settings are loaded from environment variables (and an optional ``.env`` file)
through pydantic-settings. Validation is fail-fast: invalid upstream URLs,
paths, CORS origins, trusted-proxy entries and out-of-range limits stop the
process at startup instead of surfacing later as request-time errors.

Edge-case conventions:
- Empty optional strings are meaningful: ``flybooking_login_path=""`` disables
  login, ``flybooking_forgot_path``/``flybooking_reset_path`` left blank mark
  those capabilities unavailable, and ``trusted_proxies=""`` trusts no proxy
  headers. An empty ``environment`` is treated as non-production; deployments
  must set ``ENVIRONMENT=production`` explicitly.
- Required upstream paths may not be blank; ``frontend_origins`` must contain at
  least one explicit ``http``/``https`` origin (wildcards are rejected).
- ``flybooking_mode`` is matched exactly (lowercase ``mock`` or ``live``), so a
  typo cannot silently enable live traffic.
"""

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
    """Validated runtime configuration for the gateway.

    Field names map to uppercase environment variables by default (for example
    ``FLYBOOKING_MODE``). ``extra="ignore"`` keeps unrelated process variables
    from breaking startup, and ``.env`` is read when present.
    """

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = Field(
        default="Uddol API", description="Service title shown in OpenAPI and /api/meta."
    )
    environment: str = Field(
        default="development",
        description="Deployment label; 'production'/'prod' enable production-only guards.",
    )
    log_level: str = Field(
        default="INFO",
        description="Root uddol logger level (DEBUG, INFO, WARNING, ERROR, CRITICAL).",
    )
    frontend_origins: str = Field(
        default="http://localhost:3200,http://127.0.0.1:3200",
        description="Comma-separated exact CORS origins; wildcards and paths are rejected.",
    )
    trusted_proxies: str = Field(
        default="",
        description="Comma-separated trusted proxy IPs/CIDRs; empty trusts no X-Forwarded-For.",
    )

    # flybookingbd / FarhanTrip upstream — safe default is the in-memory mock.
    flybooking_mode: Literal["live", "mock"] = Field(
        default="mock",
        description="Provider mode; exact lowercase 'mock' or 'live'. Mock is forbidden in production.",
    )
    flybooking_api_base: str = Field(
        default="https://api.flybookingbd.com/v1",
        description="HTTPS upstream base URL with host and no query/fragment; trailing slash stripped.",
    )
    flybooking_timeout_s: float = Field(
        default=20.0, gt=0, le=120, description="Overall upstream request timeout in seconds."
    )
    flybooking_connect_timeout_s: float = Field(
        default=5.0, gt=0, le=60, description="Upstream TCP/TLS connect timeout in seconds."
    )
    flybooking_register_path: str = Field(
        default="/register", description="Relative upstream registration path."
    )
    flybooking_verify_otp_path: str = Field(
        default="/register/register_otp_verify",
        description="Relative upstream OTP verification path.",
    )
    flybooking_login_path: str = Field(
        default="", description="Optional relative upstream login path; blank disables login."
    )
    flybooking_forgot_path: str = Field(
        default="",
        description="Optional relative upstream forgot-password path; blank disables the capability.",
    )
    flybooking_reset_path: str = Field(
        default="",
        description="Optional relative upstream reset-password path; blank disables the capability.",
    )
    mock_login_otp: bool = Field(
        default=False, description="Require the mock second-factor OTP step at login."
    )
    # PH-01 safeguard: live agency signup takes NID/passport; do not enable it
    # until the Terms/Privacy pages have been reviewed and finalized.
    legal_pages_final: bool = Field(
        default=False,
        description="Allow live agency registration once legal pages are approved (PH-01).",
    )

    # OTP attempt guard (in-process, soft state)
    otp_max_attempts: int = Field(
        default=5, ge=1, le=50, description="Maximum failed OTP attempts per email per TTL."
    )
    otp_guard_ttl_s: int = Field(
        default=900, ge=10, le=86400, description="Lifetime of OTP attempt records in seconds."
    )
    otp_guard_max_entries: int = Field(
        default=5000, ge=10, le=100000, description="Maximum in-memory OTP attempt records."
    )

    # In-memory rate limits for the auth routes
    rate_limit_enabled: bool = Field(
        default=True, description="Master switch for in-process IP and email rate limits."
    )
    rl_register_ip_per_hour: int = Field(
        default=5, ge=1, le=100000, description="Registration requests per IP per hour."
    )
    rl_register_email_per_hour: int = Field(
        default=3, ge=1, le=100000, description="Registration requests per email per hour."
    )
    rl_verify_email_per_hour: int = Field(
        default=10, ge=1, le=100000, description="OTP verification attempts per email per hour."
    )
    rl_verify_ip_per_10min: int = Field(
        default=20, ge=1, le=100000, description="OTP verification requests per IP per 10 minutes."
    )
    rl_login_ip_per_15min: int = Field(
        default=10, ge=1, le=100000, description="Login requests per IP per 15 minutes."
    )
    rl_login_email_per_15min: int = Field(
        default=10, ge=1, le=100000, description="Login requests per email per 15 minutes."
    )
    rl_forgot_ip_per_hour: int = Field(
        default=5, ge=1, le=100000, description="Forgot-password requests per IP per hour."
    )
    rl_forgot_email_per_hour: int = Field(
        default=3, ge=1, le=100000, description="Forgot-password requests per email per hour."
    )

    @field_validator("environment")
    @classmethod
    def _validate_environment(cls, value: str) -> str:
        # Empty or unknown names deliberately remain non-production; deployments
        # must set ENVIRONMENT=production explicitly (see module docstring).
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

    @field_validator("flybooking_login_path", "flybooking_forgot_path", "flybooking_reset_path")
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
        # Validate every comma-separated token as an IP/CIDR up front; parsing
        # again per request is avoided by the middleware caching the result.
        parse_trusted_proxies(value)
        return value.strip()

    @property
    def origins(self) -> list[str]:
        """Return the configured CORS origins as a list."""
        return [origin.strip() for origin in self.frontend_origins.split(",") if origin.strip()]

    @property
    def mode(self) -> str:
        """Return the provider mode ('mock' or 'live'); alias for ``flybooking_mode``."""
        return self.flybooking_mode

    @property
    def is_production(self) -> bool:
        """Whether the environment is production-like ('production' or 'prod')."""
        return self.environment in _PRODUCTION_ENVIRONMENTS


@lru_cache
def get_settings() -> Settings:
    """Return the process-wide cached ``Settings`` instance.

    Tests or tooling that need fresh environment values can call
    ``get_settings.cache_clear()`` before requesting again.
    """
    return Settings()
