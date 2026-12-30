from __future__ import annotations

import asyncio
import hashlib
import time
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from typing import Any, TypeVar

T = TypeVar("T")


def email_key(email: str) -> str:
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
        self.max_attempts = max_attempts
        self.ttl_s = ttl_s
        self.max_entries = max_entries
        self._records: dict[str, dict[str, float]] = {}
        self._locks: dict[str, list[Any]] = {}

    @property
    def entry_count(self) -> int:
        return len(self._records)

    @property
    def lock_count(self) -> int:
        return len(self._locks)

    def sweep(self, now: float | None = None) -> int:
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
        now = time.monotonic()
        key = email_key(email)
        record = self._record_for(key, now)
        if record is None:
            self._make_room(now)
            self._records[key] = {"attempts": 0, "expires_at": now + self.ttl_s}
            return
        record["expires_at"] = now + self.ttl_s

    def check_allowed(self, email: str, now: float | None = None) -> tuple[bool, int]:
        current = time.monotonic() if now is None else now
        record = self._record_for(email_key(email), current)
        if record is None or record["attempts"] < self.max_attempts:
            return True, 0
        retry_after = max(1, int(record["expires_at"] - current) + 1)
        return False, retry_after

    def register_attempt(self, email: str, now: float | None = None) -> int:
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
        self._records.pop(email_key(email), None)

    @asynccontextmanager
    async def lock(self, email: str) -> AsyncIterator[None]:
        key = email_key(email)
        entry = self._locks.get(key)
        if entry is None:
            entry = [asyncio.Lock(), 0]
            self._locks[key] = entry
        entry[1] += 1
        try:
            async with entry[0]:
                yield
        finally:
            entry[1] -= 1
            if entry[1] == 0 and self._locks.get(key) is entry:
                self._locks.pop(key, None)


class SingleFlight:
    """Coalesce concurrent identical provider calls in one process."""

    def __init__(self, max_entries: int = 1024) -> None:
        self.max_entries = max_entries
        self._inflight: dict[str, asyncio.Future[Any]] = {}

    @property
    def inflight_count(self) -> int:
        return len(self._inflight)

    async def run(self, key: str, factory: Callable[[], Awaitable[T]]) -> T:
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
