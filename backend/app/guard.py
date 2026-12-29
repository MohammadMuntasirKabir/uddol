from __future__ import annotations

import asyncio
import hashlib
import time


def email_key(email: str) -> str:
    return hashlib.sha256(email.strip().lower().encode()).hexdigest()[:16]


class AttemptGuard:
    """In-process OTP attempt tracking and per-email single-flight locks.

    State is deliberately soft: verify still works without a recorded pending
    registration (e.g. after a restart or with multiple workers), so the
    upstream stays the source of truth.
    """

    def __init__(self, max_attempts: int = 5, ttl_s: float = 900.0) -> None:
        self.max_attempts = max_attempts
        self.ttl_s = ttl_s
        self._pending: dict[str, dict[str, float]] = {}
        self._locks: dict[str, asyncio.Lock] = {}

    def lock(self, email: str) -> asyncio.Lock:
        key = email_key(email)
        lock = self._locks.get(key)
        if lock is None:
            lock = asyncio.Lock()
            self._locks[key] = lock
        return lock

    def note_otp_sent(self, email: str) -> None:
        self._pending[email_key(email)] = {"sent_at": time.monotonic(), "attempts": 0}

    def _pending_for(self, email: str) -> dict[str, float] | None:
        key = email_key(email)
        pending = self._pending.get(key)
        if pending and time.monotonic() - pending["sent_at"] > self.ttl_s:
            self._pending.pop(key, None)
            return None
        return pending

    def register_attempt(self, email: str) -> int:
        pending = self._pending_for(email)
        if pending is None:
            return 0
        pending["attempts"] += 1
        return int(pending["attempts"])

    def clear(self, email: str) -> None:
        self._pending.pop(email_key(email), None)
