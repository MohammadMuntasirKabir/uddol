from __future__ import annotations

import threading
from typing import Any

from .upstream import error_envelope


def _hash_password(email: str, password: str) -> str:
    import hashlib

    return hashlib.sha256(f"uddol-demo:{email}:{password}".encode()).hexdigest()


class MockProvider:
    """In-memory stand-in for the flybookingbd API (FLYBOOKING_MODE=mock)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._pending: dict[str, dict[str, Any]] = {}
        self._users: dict[str, dict[str, Any]] = {}
        self._tokens: dict[str, str] = {}
        self.demo_otp = "1234"

    def register(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        email = str(payload["email"]).lower()
        with self._lock:
            if email in self._users:
                return 409, error_envelope(409, "This email is already registered. Please sign in.")
            self._pending[email] = {"payload": payload, "otp": self.demo_otp}
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "OTP sent to your email. (demo mode: use 1234)",
        }

    def verify_otp(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        email = str(payload["email"]).lower()
        otp = str(payload["otp"])
        with self._lock:
            pending = self._pending.get(email)
            if pending is None:
                return 404, error_envelope(404, "No pending registration was found for this email.")
            if otp != pending["otp"]:
                return 400, error_envelope(400, "Invalid OTP. Please check the code and try again.")
            self._users[email] = {"payload": pending["payload"]}
            del self._pending[email]
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "OTP Verification successfull. Please check your mail for login information.",
        }

    def login(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        email = str(payload["email"]).lower()
        password = str(payload["password"])
        with self._lock:
            user = self._users.get(email)
            if user is None or _hash_password(email, password) != _hash_password(
                email, str(user["payload"]["password"])
            ):
                return 401, error_envelope(401, "Invalid email or password.")
            import secrets

            token = "demo_" + secrets.token_urlsafe(24)
            self._tokens[token] = email
            profile = user["payload"]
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
