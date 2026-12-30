from __future__ import annotations

import logging
import math
import time
from collections import deque
from dataclasses import dataclass
from typing import TYPE_CHECKING

from fastapi import Request
from fastapi.responses import JSONResponse

from .guard import email_key

if TYPE_CHECKING:
    from .config import Settings

logger = logging.getLogger("uddol.ratelimit")


@dataclass(frozen=True)
class RateRule:
    ip_limit: int
    ip_window_s: float
    email_limit: int
    email_window_s: float


def rate_rules(settings: Settings) -> dict[str, RateRule]:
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
    }


def is_json_content_type(value: str) -> bool:
    media_type = value.split(";", 1)[0].strip().lower()
    return media_type == "application/json" or media_type.endswith("+json")


class SlidingWindowLimiter:
    def __init__(self, max_keys: int = 5000) -> None:
        self.max_keys = max_keys
        self._hits: dict[str, deque[float]] = {}
        self._windows: dict[str, float] = {}

    @property
    def key_count(self) -> int:
        return len(self._hits)

    def sweep(self, now: float | None = None) -> int:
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
        current = time.monotonic() if now is None else now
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
    settings = request.app.state.settings
    if not settings.rate_limit_enabled:
        return None
    rule = rate_rules(settings).get(path)
    if rule is None:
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
        content={
            "status": False,
            "status_code": 429,
            "message": "Too many attempts. Please wait a moment and try again.",
            "retry_after": retry_after,
            "request_id": rid,
        },
        headers={"Retry-After": str(retry_after)},
    )
