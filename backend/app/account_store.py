"""Per-account state for the mock account surface (saved travellers).

State is process-local, keyed by the canonical owner email, and bounded both
per user and across users so a single worker cannot grow without limit.
Travellers persist for the life of the process; ``sweep`` only enforces the
bounds and drops empty buckets.
"""

from __future__ import annotations

import secrets
import threading
from collections import OrderedDict
from datetime import UTC, datetime
from typing import Any

DEFAULT_MAX_PER_USER = 50
DEFAULT_MAX_USERS = 2000

_init_lock = threading.Lock()


def _now_iso() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def _normalise_email(email: str) -> str:
    return str(email).strip().lower()


class AccountStore:
    """Bounded in-memory map of owner email -> saved travellers."""

    def __init__(
        self,
        max_per_user: int = DEFAULT_MAX_PER_USER,
        max_users: int = DEFAULT_MAX_USERS,
    ) -> None:
        self._lock = threading.Lock()
        self._travellers: OrderedDict[str, OrderedDict[str, dict[str, Any]]] = OrderedDict()
        self.max_per_user = max_per_user
        self.max_users = max_users

    def add(self, email: str, fields: dict[str, Any]) -> dict[str, Any]:
        key = _normalise_email(email)
        traveller_id = "trv_" + secrets.token_hex(8)
        record: dict[str, Any] = {
            "travellerId": traveller_id,
            **fields,
            "createdAt": _now_iso(),
        }
        with self._lock:
            bucket = self._travellers.get(key)
            if bucket is None:
                while len(self._travellers) >= self.max_users:
                    self._travellers.popitem(last=False)
                bucket = OrderedDict()
                self._travellers[key] = bucket
            else:
                self._travellers.move_to_end(key)
            while len(bucket) >= self.max_per_user:
                bucket.popitem(last=False)
            bucket[traveller_id] = record
        return dict(record)

    def list(self, email: str) -> list[dict[str, Any]]:
        key = _normalise_email(email)
        with self._lock:
            bucket = self._travellers.get(key)
            if bucket is None:
                return []
            self._travellers.move_to_end(key)
            return [dict(item) for item in bucket.values()]

    def delete(self, email: str, traveller_id: str) -> bool:
        key = _normalise_email(email)
        with self._lock:
            bucket = self._travellers.get(key)
            if bucket is None:
                return False
            removed = bucket.pop(traveller_id, None)
            if not bucket:
                self._travellers.pop(key, None)
            else:
                self._travellers.move_to_end(key)
            return removed is not None

    def sweep(self) -> None:
        with self._lock:
            for key in [k for k, bucket in self._travellers.items() if not bucket]:
                self._travellers.pop(key, None)
            while len(self._travellers) > self.max_users:
                self._travellers.popitem(last=False)
            for bucket in self._travellers.values():
                while len(bucket) > self.max_per_user:
                    bucket.popitem(last=False)

    # Aliases for callers that prefer explicit names.
    add_traveller = add
    list_travellers = list
    delete_traveller = delete


def get_account_store(app: Any) -> AccountStore:
    """Return the app-scoped AccountStore, creating it on first use."""

    store = getattr(app.state, "account_store", None)
    if store is not None:
        return store
    with _init_lock:
        store = getattr(app.state, "account_store", None)
        if store is None:
            store = AccountStore()
            app.state.account_store = store
    return store
