"""Small process-local coordination primitives.

``AttemptGuard`` tracks OTP verification attempts per email with a TTL and a
hard entry cap, plus a per-email async lock so concurrent verifies cannot race
the attempt counter. ``SingleFlight`` coalesces identical concurrent provider
calls in one process. Neither is shared across workers, which is acceptable
for soft rate/attempt state; durable quotas live upstream.
"""

from __future__ import annotations

import asyncio
import hashlib
import time
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Any, TypeVar

T = TypeVar("T")


def email_key(email: str) -> str:
    """Return a short, stable hash of an email for limiter keys and logs.

    Normalising case/whitespace makes keys case-insensitive while keeping raw
    email addresses out of logs and in-memory rate-limit state.
    """
    return hashlib.sha256(email.strip().lower().encode()).hexdigest()[:16]


class AttemptGuard:
    """In-process OTP attempt tracking with cumulative attempts.

    Attempts accumulate per email across resends and expire after ``ttl_s``.
    Verify attempts are counted even without a pending registration record, so
    the cap works after a restart or across workers. Success clears the record.
    """

    def __init__(
        self, max_attempts: int = 5, ttl_s: float = 900.0, max_entries: int = 5000
    ) -> None:
        if max_attempts < 1:
            raise ValueError("max_attempts must be positive")
        if ttl_s <= 0:
            raise ValueError("ttl_s must be positive")
        if max_entries < 1:
            raise ValueError("max_entries must be positive")
        self.max_attempts = max_attempts
        self.ttl_s = ttl_s
        self.max_entries = max_entries
        self._records: dict[str, dict[str, float]] = {}
        self._locks: dict[str, _LockEntry] = {}

    @property
    def entry_count(self) -> int:
        """Number of stored attempt records (including expired, unswept ones)."""
        return len(self._records)

    @property
    def lock_count(self) -> int:
        """Number of emails with an active lock entry."""
        return len(self._locks)

    def sweep(self, now: float | None = None) -> int:
        """Remove expired attempt records and return how many were removed."""
        current = time.monotonic() if now is None else now
        expired = [key for key, record in self._records.items() if record["expires_at"] <= current]
        for key in expired:
            self._records.pop(key, None)
        return len(expired)

    def _record_for(self, key: str, now: float) -> dict[str, float] | None:
        record = self._records.get(key)
        if record is not None and record["expires_at"] <= now:
            self._records.pop(key, None)
            return None
        return record

    def _make_room(self, now: float) -> None:
        if len(self._records) < self.max_entries:
            return
        self.sweep(now)
        while len(self._records) >= self.max_entries:
            oldest = min(self._records, key=lambda key: self._records[key]["expires_at"])
            self._records.pop(oldest, None)

    def note_otp_sent(self, email: str) -> None:
        """Create or renew the per-email attempt record after sending an OTP.

        Existing attempt counts are preserved across resends; only the expiry
        is extended so users cannot reset the cap by requesting a new code.
        """
        now = time.monotonic()
        key = email_key(email)
        record = self._record_for(key, now)
        if record is None:
            self._make_room(now)
            self._records[key] = {"attempts": 0, "expires_at": now + self.ttl_s}
            return
        record["expires_at"] = now + self.ttl_s

    def check_allowed(self, email: str, now: float | None = None) -> tuple[bool, int]:
        """Return ``(allowed, retry_after_s)`` for a verify attempt.

        ``retry_after_s`` is zero when allowed and at least one second while
        the record is exhausted and waiting to expire.
        """
        current = time.monotonic() if now is None else now
        record = self._record_for(email_key(email), current)
        if record is None or record["attempts"] < self.max_attempts:
            return True, 0
        retry_after = max(1, int(record["expires_at"] - current) + 1)
        return False, retry_after

    def register_attempt(self, email: str, now: float | None = None) -> int:
        """Count a failed verify attempt and return the new cumulative total.

        The record's expiry is not extended by attempts; it is fixed by the
        most recent OTP send, so the lockout window still ends predictably.
        """
        current = time.monotonic() if now is None else now
        key = email_key(email)
        record = self._record_for(key, current)
        if record is None:
            self._make_room(current)
            record = {"attempts": 0, "expires_at": current + self.ttl_s}
            self._records[key] = record
        record["attempts"] += 1
        return int(record["attempts"])

    def clear(self, email: str) -> None:
        """Forget the attempt record for an email (called after successful verify)."""
        self._records.pop(email_key(email), None)

    @asynccontextmanager
    async def lock(self, email: str) -> AsyncIterator[None]:
        """Serialise OTP verification work for one email within this event loop.

        Lock entries are reference-counted and removed once the last waiter
        leaves, so the lock table does not grow with historical emails.
        """
        key = email_key(email)
        entry = self._locks.get(key)
        if entry is None:
            entry = _LockEntry(lock=asyncio.Lock())
            self._locks[key] = entry
        entry.waiters += 1
        try:
            async with entry.lock:
                yield
        finally:
            entry.waiters -= 1
            if entry.waiters == 0 and self._locks.get(key) is entry:
                self._locks.pop(key, None)


@dataclass
class _LockEntry:
    lock: asyncio.Lock
    waiters: int = 0


class SingleFlight:
    """Coalesce concurrent identical provider calls in one process."""

    def __init__(self, max_entries: int = 1024) -> None:
        if max_entries < 1:
            raise ValueError("max_entries must be positive")
        self.max_entries = max_entries
        self._inflight: dict[str, asyncio.Future[Any]] = {}

    @property
    def inflight_count(self) -> int:
        """Number of calls currently registered as in flight."""
        return len(self._inflight)

    async def run(self, key: str, factory: Callable[[], Awaitable[T]]) -> T:
        """Run ``factory`` once per concurrent ``key`` and share its result.

        Waiters await a shielded future, so one caller cancelling its wait does
        not cancel the shared in-flight call. If the in-flight table is full the
        call bypasses coalescing rather than queueing or dropping the request.
        """
        existing = self._inflight.get(key)
        if existing is not None:
            return await asyncio.shield(existing)
        if len(self._inflight) >= self.max_entries:
            return await factory()
        loop = asyncio.get_running_loop()
        future: asyncio.Future[T] = loop.create_future()
        self._inflight[key] = future
        try:
            result = await factory()
        except BaseException as exc:
            if not future.done():
                if isinstance(exc, Exception):
                    future.set_exception(exc)
                    future.exception()
                else:
                    future.cancel()
            raise
        else:
            if not future.done():
                future.set_result(result)
            return result
        finally:
            self._inflight.pop(key, None)
