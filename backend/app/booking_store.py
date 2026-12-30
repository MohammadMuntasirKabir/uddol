"""In-memory booking store for the mock booking flow.

State lives on ``app.state.booking_store`` (single-worker assumption, same as the
search session store and MockProvider). Every booking is a plain dict matching
the frozen Booking DTO; ownership, idempotency keys and pricing context are kept
alongside it so the public booking shape stays clean.
"""

from __future__ import annotations

import threading
import time
from collections import OrderedDict
from datetime import UTC, datetime
from typing import Any

BOOKING_HOLD_SECONDS = 1800
PAYMENT_TTL_SECONDS = 900
MAX_BOOKINGS = 1000
TERMINAL_STATUSES = ("CONFIRMED", "CANCELLED", "FAILED", "EXPIRED")
ACTIVE_STATUSES = ("DRAFT", "AWAITING_PAYMENT")


def utc_now() -> datetime:
    return datetime.now(UTC)


def iso_utc(value: datetime | None = None) -> str:
    return (value or utc_now()).astimezone(UTC).isoformat()


def parse_iso(value: Any) -> datetime | None:
    """Best-effort parse of an ISO timestamp or epoch value into aware UTC."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=UTC)
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        try:
            return datetime.fromtimestamp(float(value), UTC)
        except OverflowError, OSError, ValueError:
            return None
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        if text.endswith("Z"):
            text = text[:-1] + "+00:00"
        try:
            parsed = datetime.fromisoformat(text)
        except ValueError:
            return None
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)
    return None


def _normalise_owner(owner: Any) -> str:
    return str(owner or "").strip().lower()


class BookingStore:
    """Bounded, TTL-aware store of booking dicts keyed by bookingId."""

    def __init__(
        self,
        max_entries: int = MAX_BOOKINGS,
        hold_ttl_s: float = BOOKING_HOLD_SECONDS,
        retention_s: float = 24 * 3600.0,
        clock: Any = None,
    ) -> None:
        self._lock = threading.RLock()
        self._bookings: OrderedDict[str, dict[str, Any]] = OrderedDict()
        self._meta: dict[str, dict[str, Any]] = {}
        self._idempotency: OrderedDict[tuple[str, str], str] = OrderedDict()
        self.max_entries = max(1, int(max_entries))
        self.hold_ttl_s = float(hold_ttl_s)
        self.retention_s = float(retention_s)
        self._clock = clock or time.time

    # -- internals ---------------------------------------------------------
    def _now(self) -> float:
        return float(self._clock())

    def _hold_deadline(self, booking: dict[str, Any], meta: dict[str, Any]) -> float | None:
        expires = parse_iso(booking.get("holdExpiresAt"))
        if expires is not None:
            return expires.timestamp()
        deadline = meta.get("holdUntilTs")
        if isinstance(deadline, (int, float)):
            return float(deadline)
        return None

    def _expire_locked(self, booking: dict[str, Any], meta: dict[str, Any], now: float) -> bool:
        if booking.get("status") not in ACTIVE_STATUSES:
            return False
        deadline = self._hold_deadline(booking, meta)
        if deadline is None or deadline > now:
            return False
        booking["status"] = "EXPIRED"
        booking["updatedAt"] = iso_utc()
        meta.setdefault("expiredTs", now)
        return True

    def _drop_locked(self, booking_id: str) -> None:
        self._bookings.pop(booking_id, None)
        self._meta.pop(booking_id, None)
        for key, value in list(self._idempotency.items()):
            if value == booking_id:
                self._idempotency.pop(key, None)

    def _enforce_cap_locked(self) -> None:
        while len(self._bookings) > self.max_entries:
            oldest_id, _ = self._bookings.popitem(last=False)
            self._meta.pop(oldest_id, None)
            for key, value in list(self._idempotency.items()):
                if value == oldest_id:
                    self._idempotency.pop(key, None)

    # -- public API --------------------------------------------------------
    def create(
        self,
        booking: dict[str, Any],
        owner: str,
        *,
        idempotency_key: str | None = None,
        context: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Store a booking; if ``(owner, idempotency_key)`` already exists return that one."""
        owner_key = _normalise_owner(owner)
        booking_id = str(booking["bookingId"])
        with self._lock:
            now = self._now()
            if idempotency_key:
                key = (owner_key, idempotency_key)
                existing_id = self._idempotency.get(key)
                if existing_id is not None and existing_id in self._bookings:
                    existing = self._bookings[existing_id]
                    self._expire_locked(existing, self._meta.get(existing_id, {}), now)
                    self._bookings.move_to_end(existing_id)
                    return existing
                self._idempotency.pop(key, None)
            if booking_id in self._bookings:
                self._drop_locked(booking_id)
            meta: dict[str, Any] = {
                "owner": owner_key,
                "idempotencyKey": idempotency_key,
                "createdTs": now,
                "holdUntilTs": now + self.hold_ttl_s,
            }
            if context:
                meta.update(context)
            self._bookings[booking_id] = booking
            self._meta[booking_id] = meta
            if idempotency_key:
                self._idempotency[(owner_key, idempotency_key)] = booking_id
                while len(self._idempotency) > self.max_entries * 2:
                    self._idempotency.popitem(last=False)
            self._enforce_cap_locked()
            return booking

    def find_idempotent(self, owner: str, idempotency_key: str) -> dict[str, Any] | None:
        owner_key = _normalise_owner(owner)
        if not idempotency_key:
            return None
        with self._lock:
            booking_id = self._idempotency.get((owner_key, idempotency_key))
            if booking_id is None:
                return None
            booking = self._bookings.get(booking_id)
            if booking is None:
                self._idempotency.pop((owner_key, idempotency_key), None)
                return None
            self._expire_locked(booking, self._meta.get(booking_id, {}), self._now())
            self._bookings.move_to_end(booking_id)
            return booking

    def get(self, booking_id: str, owner: str | None = None) -> dict[str, Any] | None:
        """Return the live booking dict, or None if missing / owned by someone else."""
        with self._lock:
            booking = self._bookings.get(booking_id)
            if booking is None:
                return None
            meta = self._meta.get(booking_id, {})
            if owner is not None and meta.get("owner") != _normalise_owner(owner):
                return None
            self._expire_locked(booking, meta, self._now())
            self._bookings.move_to_end(booking_id)
            return booking

    def save(self, booking: dict[str, Any]) -> dict[str, Any]:
        """Re-insert / touch a booking after the router mutated it in place."""
        booking_id = str(booking.get("bookingId") or "")
        if not booking_id:
            return booking
        with self._lock:
            self._bookings[booking_id] = booking
            self._bookings.move_to_end(booking_id)
            meta = self._meta.setdefault(booking_id, {"owner": ""})
            if booking.get("status") in TERMINAL_STATUSES:
                meta.setdefault("terminalTs", self._now())
            self._enforce_cap_locked()
        return booking

    def context(self, booking_id: str) -> dict[str, Any] | None:
        """Mutable booking metadata (owner, pax counts, pricing context)."""
        with self._lock:
            return self._meta.get(booking_id)

    def list_for_user(self, owner: str) -> list[dict[str, Any]]:
        owner_key = _normalise_owner(owner)
        now = self._now()
        items: list[dict[str, Any]] = []
        with self._lock:
            for booking_id, booking in self._bookings.items():
                meta = self._meta.get(booking_id, {})
                if meta.get("owner") != owner_key:
                    continue
                self._expire_locked(booking, meta, now)
                items.append(booking)
        items.sort(key=lambda item: str(item.get("createdAt") or ""), reverse=True)
        return items

    def pnr_exists(self, pnr: str) -> bool:
        with self._lock:
            return any(
                (booking.get("confirmation") or {}).get("pnr") == pnr
                for booking in self._bookings.values()
            )

    def sweep(self, now: float | None = None) -> int:
        """Expire lapsed holds and drop stale terminal bookings. Returns affected count."""
        current = self._now() if now is None else float(now)
        affected = 0
        with self._lock:
            for booking_id, booking in list(self._bookings.items()):
                meta = self._meta.get(booking_id, {})
                if self._expire_locked(booking, meta, current):
                    affected += 1
                status = booking.get("status")
                if status in TERMINAL_STATUSES:
                    terminal_ts = meta.get("terminalTs") or meta.get("expiredTs")
                    if terminal_ts is None:
                        stamps = [
                            parse_iso(booking.get("updatedAt")),
                            parse_iso(booking.get("createdAt")),
                        ]
                        stamps = [stamp.timestamp() for stamp in stamps if stamp is not None]
                        terminal_ts = max(stamps) if stamps else meta.get("createdTs")
                    if (
                        isinstance(terminal_ts, (int, float))
                        and current - float(terminal_ts) > self.retention_s
                    ):
                        self._drop_locked(booking_id)
                        affected += 1
            self._enforce_cap_locked()
        return affected

    def __len__(self) -> int:
        with self._lock:
            return len(self._bookings)


_last_store: BookingStore | None = None


def get_booking_store(app: Any) -> BookingStore:
    """Lazily attach a BookingStore to ``app.state`` and return it."""
    global _last_store
    state = getattr(app, "state", None)
    store = getattr(state, "booking_store", None) if state is not None else None
    if not isinstance(store, BookingStore):
        store = BookingStore()
        if state is not None:
            app.state.booking_store = store
    _last_store = store
    return store


def list_bookings_for_user(
    *args: Any, app: Any | None = None, email: str | None = None
) -> list[dict[str, Any]]:
    """Convenience accessor for other routers (e.g. account bookings).

    Accepts ``list_bookings_for_user(email)``, ``list_bookings_for_user(email, app)``
    or ``list_bookings_for_user(app, email)``. Returns booking dicts newest first.
    """
    for arg in args:
        if isinstance(arg, str) and email is None:
            email = arg
        elif hasattr(arg, "state") and app is None:
            app = arg
    if email is None:
        return []
    store = get_booking_store(app) if app is not None else _last_store
    if store is None:
        return []
    return store.list_for_user(email)
