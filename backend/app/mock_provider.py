from __future__ import annotations

import hashlib
import hmac
import secrets
import threading
import time
from typing import Any

from .upstream import error_envelope

_PROFILE_FIELDS = ("title", "firstName", "lastName", "companyName")


class MockProvider:
    """In-memory stand-in for the flybookingbd API (FLYBOOKING_MODE=mock)."""

    def __init__(
        self,
        otp_ttl_s: float = 300.0,
        token_ttl_s: float = 3600.0,
        max_users: int = 1000,
        max_tokens: int = 1000,
        max_pending: int = 1000,
    ) -> None:
        self._lock = threading.Lock()
        self._pending: dict[str, dict[str, Any]] = {}
        self._users: dict[str, dict[str, Any]] = {}
        self._tokens: dict[str, dict[str, Any]] = {}
        self.demo_otp = "1234"
        self.otp_ttl_s = otp_ttl_s
        self.token_ttl_s = token_ttl_s
        self.max_users = max_users
        self.max_tokens = max_tokens
        self.max_pending = max_pending

    @staticmethod
    def _hash_password(password: str, salt: bytes) -> bytes:
        return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 60_000)

    @staticmethod
    def _profile(payload: dict[str, Any]) -> dict[str, Any]:
        return {field: payload.get(field) for field in _PROFILE_FIELDS}

    def _prune(self, now: float) -> None:
        expired_pending = [key for key, item in self._pending.items() if item["expires_at"] <= now]
        for key in expired_pending:
            self._pending.pop(key, None)
        expired_tokens = [
            token for token, item in self._tokens.items() if item["expires_at"] <= now
        ]
        for token in expired_tokens:
            self._tokens.pop(token, None)

    def sweep(self) -> None:
        with self._lock:
            self._prune(time.monotonic())

    def register(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        email = str(payload["email"]).strip().lower()
        now = time.monotonic()
        salt = secrets.token_bytes(16)
        password_hash = self._hash_password(str(payload["password"]), salt)
        with self._lock:
            self._prune(now)
            if email in self._users:
                return 409, error_envelope(409, "This email is already registered. Please sign in.")
            if email not in self._pending and len(self._pending) >= self.max_pending:
                oldest = min(self._pending, key=lambda key: self._pending[key]["expires_at"])
                self._pending.pop(oldest, None)
            self._pending[email] = {
                "otp": self.demo_otp,
                "expires_at": now + self.otp_ttl_s,
                "profile": self._profile(payload),
                "password_salt": salt,
                "password_hash": password_hash,
            }
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "OTP sent to your email. (demo mode: use 1234)",
        }

    def verify_otp(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        email = str(payload["email"]).strip().lower()
        otp = str(payload["otp"])
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            pending = self._pending.get(email)
            if pending is None:
                return 404, error_envelope(404, "No pending registration was found for this email.")
            if otp != pending["otp"]:
                return 400, error_envelope(400, "Invalid OTP. Please check the code and try again.")
            if len(self._users) >= self.max_users:
                oldest = min(self._users, key=lambda key: self._users[key]["created_at"])
                self._users.pop(oldest, None)
            self._users[email] = {
                "profile": pending["profile"],
                "password_salt": pending["password_salt"],
                "password_hash": pending["password_hash"],
                "created_at": now,
            }
            del self._pending[email]
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "OTP Verification successfull. Please check your mail for login information.",
        }

    def login(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        email = str(payload["email"]).strip().lower()
        password = str(payload["password"])
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            user = self._users.get(email)
            if user is None:
                return 401, error_envelope(401, "Invalid email or password.")
            candidate = self._hash_password(password, user["password_salt"])
            if not hmac.compare_digest(candidate, user["password_hash"]):
                return 401, error_envelope(401, "Invalid email or password.")
            if len(self._tokens) >= self.max_tokens:
                oldest = min(self._tokens, key=lambda token: self._tokens[token]["expires_at"])
                self._tokens.pop(oldest, None)
            token = "demo_" + secrets.token_urlsafe(24)
            self._tokens[token] = {"email": email, "expires_at": now + self.token_ttl_s}
            profile = user["profile"]
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "Login successful.",
            "data": {
                "access_token": token,
                "token_type": "bearer",
                "user": {
                    "email": email,
                    "title": profile.get("title"),
                    "firstName": profile.get("firstName"),
                    "lastName": profile.get("lastName"),
                    "companyName": profile.get("companyName"),
                },
            },
        }

    def validate_token(self, token: str) -> str | None:
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            item = self._tokens.get(token)
            if item is None:
                return None
            return str(item["email"])
