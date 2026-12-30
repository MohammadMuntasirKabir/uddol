"""In-process sliding-window rate limiting and route budget definitions.

The limiter is process-local (soft state) and deliberately not shared across
workers: it is a first line of defence for auth and contract endpoints, while
the upstream provider remains the authority for durable quotas. Keys are
constructed from route templates plus either the normalised client IP or a
hashed email/token identifier, so raw emails and reset tokens never appear in
limiter state or logs.
"""

from __future__ import annotations

import logging
import math
import re
import time
from collections import deque
from dataclasses import dataclass
from functools import lru_cache
from typing import TYPE_CHECKING

from fastapi import Request
from fastapi.responses import JSONResponse

from .guard import email_key
from .responses import error_body

if TYPE_CHECKING:
    from .config import Settings

logger = logging.getLogger("uddol.ratelimit")


@dataclass(frozen=True)
class RateRule:
    """One rate-limit budget for a route, keyed by client IP and optionally email.

    Attributes:
        ip_limit: Maximum requests per client IP within ``ip_window_s``; must be positive.
        ip_window_s: Sliding window length for IP hits, in seconds; must be positive.
        email_limit: Optional per-email/token limit; ``0`` disables email limiting.
        email_window_s: Sliding window for email hits; must be positive when
            ``email_limit`` is set.
        methods: HTTP methods the rule applies to (normalised to uppercase).
    """

    ip_limit: int
    ip_window_s: float
    email_limit: int = 0
    email_window_s: float = 0.0
    methods: frozenset[str] = frozenset({"POST"})

    def __post_init__(self) -> None:
        if self.ip_limit <= 0 or self.ip_window_s <= 0:
            raise ValueError("ip_limit and ip_window_s must be positive")
        if self.email_limit < 0 or self.email_window_s < 0:
            raise ValueError("email limits cannot be negative")
        if self.email_limit > 0 and self.email_window_s <= 0:
            raise ValueError("email_window_s must be positive when email_limit is set")
        raw_methods: list[str] | frozenset[str] = (
            [self.methods] if isinstance(self.methods, str) else (self.methods or frozenset())
        )
        normalized = frozenset(
            method for item in raw_methods if (method := str(item).strip().upper())
        )
        object.__setattr__(self, "methods", normalized)


@lru_cache(maxsize=256)
def _template_pattern(template: str) -> re.Pattern[str]:
    """Compile a ``/path/{param}`` template into an anchored regex."""
    parts = re.split(r"(\{[^/{}]+\})", template)
    pattern = "".join(
        "[^/]+" if part.startswith("{") and part.endswith("}") else re.escape(part)
        for part in parts
    )
    return re.compile(f"^{pattern}$")


def match_rate_rule(
    rules: dict[str, RateRule], method: str, path: str
) -> tuple[str, RateRule] | None:
    """Resolve a ``(method, path)`` pair against exact and templated rule keys.

    Exact path matches take precedence over templates; template keys only match
    a single path segment per placeholder and must also allow the HTTP method.
    Returns the matched rule key and rule, or ``None`` when no rule applies.
    """
    upper = str(method).upper()
    direct = rules.get(path)
    if direct is not None and upper in direct.methods:
        return path, direct
    for key, rule in rules.items():
        if "{" not in key or upper not in rule.methods:
            continue
        if _template_pattern(key).fullmatch(path):
            return key, rule
    return None


def rate_rules(settings: Settings) -> dict[str, RateRule]:
    """Build the route budget table from validated settings.

    Auth route limits that are configurable come from ``settings``; the newer
    contract budgets (individual signup, social, flights, bookings, visa) use
    fixed contractual values as specified in contract 17 section 10.
    """
    return {
        "/api/auth/register": RateRule(
            settings.rl_register_ip_per_hour,
            3600,
            settings.rl_register_email_per_hour,
            3600,
        ),
        "/api/auth/verify-otp": RateRule(
            settings.rl_verify_ip_per_10min,
            600,
            settings.rl_verify_email_per_hour,
            3600,
        ),
        "/api/auth/login": RateRule(
            settings.rl_login_ip_per_15min,
            900,
            settings.rl_login_email_per_15min,
            900,
        ),
        "/api/auth/forgot-password": RateRule(
            settings.rl_forgot_ip_per_hour,
            3600,
            settings.rl_forgot_email_per_hour,
            3600,
        ),
        "/api/auth/register/individual": RateRule(5, 3600, 3, 3600),
        "/api/auth/otp/resend": RateRule(10, 3600, 3, 3600),
        "/api/auth/login/verify-otp": RateRule(20, 600, 10, 3600),
        "/api/auth/reset-password": RateRule(10, 3600, 5, 3600),
        "/api/auth/refresh": RateRule(20, 3600, 20, 3600),
        "/api/auth/social/google": RateRule(20, 900, 10, 3600),
        "/api/auth/social/facebook": RateRule(20, 900, 10, 3600),
        "/api/auth/social/apple": RateRule(20, 900, 10, 3600),
        # Non-auth contract budgets (contract 17 §10).
        "/api/flights/search/sessions": RateRule(30, 600),
        "/api/flights/search/sessions/{searchId}": RateRule(120, 600, methods=frozenset({"GET"})),
        "/api/flights/calendar": RateRule(60, 600, methods=frozenset({"GET"})),
        "/api/flights/search/sessions/{searchId}/itineraries/{itineraryId}/fares": RateRule(
            120, 600, methods=frozenset({"GET"})
        ),
        "/api/flights/search/sessions/{searchId}/fares/{fareId}/rules": RateRule(
            120, 600, methods=frozenset({"GET"})
        ),
        "/api/flights/search/sessions/{searchId}/fares/{fareId}/revalidate": RateRule(
            120, 600, methods=frozenset({"POST"})
        ),
        "/api/bookings": RateRule(20, 3600),
        "/api/bookings/{bookingId}": RateRule(120, 3600, methods=frozenset({"PATCH"})),
        "/api/bookings/{bookingId}/passengers": RateRule(120, 3600),
        "/api/bookings/{bookingId}/add-ons": RateRule(120, 3600, methods=frozenset({"PUT"})),
        "/api/bookings/{bookingId}/payment": RateRule(10, 3600),
        "/api/bookings/{bookingId}/cancel": RateRule(120, 3600),
        "/api/visa/inquiries": RateRule(10, 3600),
    }


def is_json_content_type(value: str) -> bool:
    """Return whether a Content-Type header is JSON (including ``+json`` types)."""
    media_type = value.split(";", 1)[0].strip().lower()
    return media_type == "application/json" or media_type.endswith("+json")


class SlidingWindowLimiter:
    """Process-local sliding-window limiter with bounded key storage.

    Each key tracks the timestamps of its accepted hits inside the current
    window. ``sweep`` drops expired buckets, and capacity pressure evicts the
    least-recently-seen keys so memory stays bounded under key floods.
    """

    def __init__(self, max_keys: int = 5000) -> None:
        if max_keys < 1:
            raise ValueError("max_keys must be positive")
        self.max_keys = max_keys
        self._hits: dict[str, deque[float]] = {}
        self._windows: dict[str, float] = {}

    @property
    def key_count(self) -> int:
        """Number of tracked keys (active or not yet swept)."""
        return len(self._hits)

    def sweep(self, now: float | None = None) -> int:
        """Drop stale hits and empty buckets; returns the number of removed keys."""
        current = time.monotonic() if now is None else now
        stale: list[str] = []
        for key, bucket in self._hits.items():
            cutoff = current - self._windows.get(key, 0.0)
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if not bucket:
                stale.append(key)
        for key in stale:
            self._hits.pop(key, None)
            self._windows.pop(key, None)
        return len(stale)

    def _evict_oldest(self) -> None:
        if not self._hits:
            return
        oldest = min(self._hits, key=lambda key: self._hits[key][-1] if self._hits[key] else 0.0)
        self._hits.pop(oldest, None)
        self._windows.pop(oldest, None)

    def allow(
        self, key: str, limit: int, window_s: float, now: float | None = None
    ) -> tuple[bool, int]:
        """Record a hit if allowed.

        Returns ``(allowed, retry_after_s)`` where ``retry_after_s`` is zero on
        success and at least one second when the key is over budget.
        """
        current = time.monotonic() if now is None else now
        if limit <= 0:
            return False, max(1, math.ceil(window_s))
        bucket = self._hits.get(key)
        if bucket is None:
            if len(self._hits) >= self.max_keys:
                self.sweep(current)
                while len(self._hits) >= self.max_keys:
                    self._evict_oldest()
            bucket = deque()
            self._hits[key] = bucket
        self._windows[key] = window_s
        cutoff = current - window_s
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= limit:
            retry_after = max(1, math.ceil(window_s - (current - bucket[0])))
            return False, retry_after
        bucket.append(current)
        return True, 0


def enforce_email_limit(request: Request, path: str, email: str) -> JSONResponse | None:
    """Apply the route's per-email (or per-reset-token) limit if configured.

    The identifier is hashed with ``email_key`` before being used as a limiter
    key or logged. Returns a 429 response when blocked, otherwise ``None``.
    """
    settings = request.app.state.settings
    if not settings.rate_limit_enabled:
        return None
    rule = rate_rules(settings).get(path)
    if rule is None or rule.email_limit <= 0:
        return None
    key = f"{path}:email:{email_key(email)}"
    allowed, retry_after = request.app.state.limiter.allow(
        key, rule.email_limit, rule.email_window_s
    )
    if allowed:
        return None
    rid = getattr(request.state, "request_id", None)
    logger.info(
        "rate_limit_hit scope=email path=%s email_key=%s retry_after=%s request_id=%s",
        path,
        email_key(email),
        retry_after,
        rid,
    )
    return JSONResponse(
        status_code=429,
        content=error_body(
            429,
            "Too many attempts. Please wait a moment and try again.",
            request_id=rid,
            retry_after=retry_after,
        ),
        headers={"Retry-After": str(retry_after)},
    )
