from __future__ import annotations

import hashlib
import hmac
import secrets
import threading
import time
from datetime import UTC, datetime, timedelta
from typing import Any

from .upstream import error_envelope

_PROFILE_FIELDS = (
    "email",
    "title",
    "firstName",
    "lastName",
    "companyName",
    "mobile",
    "accountType",
)
_OPTIONAL_PROFILE_FIELDS = ("address", "phone")
_UPDATABLE_FIELDS = (
    "title",
    "firstName",
    "lastName",
    "companyName",
    "mobile",
    "address",
    "phone",
)


def _iso_in(seconds: float) -> str:
    moment = datetime.now(UTC) + timedelta(seconds=seconds)
    return moment.isoformat().replace("+00:00", "Z")


class MockProvider:
    """In-memory stand-in for the flybookingbd API (FLYBOOKING_MODE=mock)."""

    def __init__(
        self,
        otp_ttl_s: float = 300.0,
        token_ttl_s: float = 3600.0,
        max_users: int = 1000,
        max_tokens: int = 1000,
        max_pending: int = 1000,
        reset_ttl_s: float = 900.0,
        refresh_ttl_s: float = 30 * 24 * 3600.0,
        challenge_ttl_s: float = 300.0,
        max_refresh_tokens: int = 1000,
        max_resets: int = 1000,
        max_challenges: int = 1000,
    ) -> None:
        self._lock = threading.Lock()
        self._pending: dict[str, dict[str, Any]] = {}
        self._users: dict[str, dict[str, Any]] = {}
        self._tokens: dict[str, dict[str, Any]] = {}
        self._refresh_tokens: dict[str, dict[str, Any]] = {}
        self._resets: dict[str, dict[str, Any]] = {}
        self._challenges: dict[str, dict[str, Any]] = {}
        self.demo_otp = "1234"
        self.otp_ttl_s = otp_ttl_s
        self.token_ttl_s = token_ttl_s
        self.reset_ttl_s = reset_ttl_s
        self.refresh_ttl_s = refresh_ttl_s
        self.challenge_ttl_s = challenge_ttl_s
        self.max_users = max_users
        self.max_tokens = max_tokens
        self.max_refresh_tokens = max_refresh_tokens
        self.max_pending = max_pending
        self.max_resets = max_resets
        self.max_challenges = max_challenges

    @staticmethod
    def _hash_password(password: str, salt: bytes) -> bytes:
        return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 60_000)

    @staticmethod
    def _profile(payload: dict[str, Any], *, account_type: str = "agency") -> dict[str, Any]:
        def pick(camel: str, snake: str) -> Any:
            value = payload.get(camel)
            if value is None:
                value = payload.get(snake)
            return value

        email = str(payload.get("email", "")).strip().lower() or None
        profile: dict[str, Any] = {
            "email": email,
            "title": payload.get("title"),
            "firstName": pick("firstName", "first_name"),
            "lastName": pick("lastName", "last_name"),
            "companyName": pick("companyName", "company_name"),
            "mobile": payload.get("mobile"),
            "accountType": account_type,
        }
        for field in _OPTIONAL_PROFILE_FIELDS:
            value = payload.get(field)
            if value is not None:
                profile[field] = value
        return profile

    @staticmethod
    def _public_profile(profile: dict[str, Any]) -> dict[str, Any]:
        public = {field: profile.get(field) for field in _PROFILE_FIELDS}
        for field in _OPTIONAL_PROFILE_FIELDS:
            if profile.get(field) is not None:
                public[field] = profile[field]
        if profile.get("createdAt") is not None:
            public["createdAt"] = profile["createdAt"]
        return public

    def _prune(self, now: float) -> None:
        expired_pending = [key for key, item in self._pending.items() if item["expires_at"] <= now]
        for key in expired_pending:
            self._pending.pop(key, None)
        expired_tokens = [
            token for token, item in self._tokens.items() if item["expires_at"] <= now
        ]
        for token in expired_tokens:
            self._tokens.pop(token, None)
        for store in (self._refresh_tokens, self._resets, self._challenges):
            expired = [key for key, item in store.items() if item["expires_at"] <= now]
            for key in expired:
                store.pop(key, None)

    def sweep(self) -> None:
        with self._lock:
            self._prune(time.monotonic())

    def _evict(self, store: dict[str, dict[str, Any]], cap: int) -> None:
        while store and len(store) >= cap:
            oldest = min(store, key=lambda key: store[key]["expires_at"])
            store.pop(oldest, None)

    def _issue_access_token(self, email: str, now: float) -> str:
        if self._tokens and len(self._tokens) >= self.max_tokens:
            oldest = min(self._tokens, key=lambda token: self._tokens[token]["expires_at"])
            self._tokens.pop(oldest, None)
        token = "demo_" + secrets.token_urlsafe(24)
        self._tokens[token] = {
            "email": email,
            "expires_at": now + self.token_ttl_s,
            "issued_at_iso": _iso_in(0),
            "expires_at_iso": _iso_in(self.token_ttl_s),
        }
        return token

    def _issue_refresh_token(self, email: str, now: float) -> str:
        if self._refresh_tokens and len(self._refresh_tokens) >= self.max_refresh_tokens:
            oldest = min(
                self._refresh_tokens,
                key=lambda token: self._refresh_tokens[token]["expires_at"],
            )
            self._refresh_tokens.pop(oldest, None)
        token = "demo_refresh_" + secrets.token_urlsafe(24)
        self._refresh_tokens[token] = {"email": email, "expires_at": now + self.refresh_ttl_s}
        return token

    def _session_data(self, email: str, now: float, profile: dict[str, Any]) -> dict[str, Any]:
        access_token = self._issue_access_token(email, now)
        refresh_token = self._issue_refresh_token(email, now)
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "expires_at": _iso_in(self.token_ttl_s),
            "refresh_token": refresh_token,
            "user": self._public_profile(profile),
        }

    def _store_pending(
        self, payload: dict[str, Any], *, account_type: str
    ) -> tuple[int, dict[str, Any]]:
        email = str(payload["email"]).strip().lower()
        now = time.monotonic()
        salt = secrets.token_bytes(16)
        password_hash = self._hash_password(str(payload["password"]), salt)
        profile = self._profile(payload, account_type=account_type)
        with self._lock:
            self._prune(now)
            if email in self._users:
                return 409, error_envelope(
                    409,
                    "This email is already registered. Please sign in.",
                    error_code="CONFLICT",
                )
            if email not in self._pending and len(self._pending) >= self.max_pending:
                oldest = min(self._pending, key=lambda key: self._pending[key]["expires_at"])
                self._pending.pop(oldest, None)
            self._pending[email] = {
                "otp": self.demo_otp,
                "expires_at": now + self.otp_ttl_s,
                "profile": profile,
                "password_salt": salt,
                "password_hash": password_hash,
            }
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "OTP sent to your email. (demo mode: use 1234)",
        }

    def register(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        return self._store_pending(payload, account_type="agency")

    def register_individual(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        status, envelope = self._store_pending(payload, account_type="individual")
        if status == 200 and envelope.get("status") is True:
            envelope = dict(envelope)
            email = str(payload["email"]).strip().lower()
            envelope["data"] = {"email": email, "otpRequired": True}
        return status, envelope

    def request_otp_resend(self, email: str) -> tuple[int, dict[str, Any]]:
        normalised = str(email).strip().lower()
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            pending = self._pending.get(normalised)
            if pending is not None:
                pending["otp"] = self.demo_otp
                pending["expires_at"] = now + self.otp_ttl_s
        return 200, {
            "status": True,
            "status_code": 200,
            "message": (
                "If a pending registration exists for this email, a new OTP has been sent. "
                "(demo mode: use 1234)"
            ),
            "data": {"sentAt": _iso_in(0), "retryAfter": 60},
        }

    def resend_otp(self, email: str) -> tuple[int, dict[str, Any]]:
        return self.request_otp_resend(email)

    def verify_otp(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        email = str(payload["email"]).strip().lower()
        otp = str(payload["otp"])
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            pending = self._pending.get(email)
            if pending is None:
                return 404, error_envelope(
                    404,
                    "No pending registration was found for this email.",
                    error_code="NOT_FOUND",
                )
            if otp != pending["otp"]:
                return 400, error_envelope(
                    400,
                    "Invalid OTP. Please check the code and try again.",
                    error_code="INVALID_OTP",
                )
            if len(self._users) >= self.max_users:
                oldest = min(self._users, key=lambda key: self._users[key]["created_at"])
                self._users.pop(oldest, None)
            profile = dict(pending["profile"])
            profile.setdefault("createdAt", _iso_in(0))
            self._users[email] = {
                "profile": profile,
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

    def _authenticate(self, email: str, password: str, now: float) -> dict[str, Any] | None:
        user = self._users.get(email)
        if user is None:
            return None
        candidate = self._hash_password(password, user["password_salt"])
        if not hmac.compare_digest(candidate, user["password_hash"]):
            return None
        return user

    def login(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        email = str(payload["email"]).strip().lower()
        password = str(payload["password"])
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            user = self._authenticate(email, password, now)
            if user is None:
                return 401, error_envelope(
                    401, "Invalid email or password.", error_code="AUTH_INVALID"
                )
            data = self._session_data(email, now, user["profile"])
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "Login successful.",
            "data": data,
        }

    def login_with_2fa(
        self, email: str | dict[str, Any], password: str | None = None
    ) -> tuple[int, dict[str, Any]]:
        if isinstance(email, dict):
            payload = email
            email = payload.get("email", "")
            password = payload.get("password")
        normalised = str(email).strip().lower()
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            user = self._authenticate(normalised, str(password), now)
            if user is None:
                return 401, error_envelope(
                    401, "Invalid email or password.", error_code="AUTH_INVALID"
                )
            if self._challenges and len(self._challenges) >= self.max_challenges:
                oldest = min(
                    self._challenges,
                    key=lambda key: self._challenges[key]["expires_at"],
                )
                self._challenges.pop(oldest, None)
            challenge_id = "chal_" + secrets.token_urlsafe(18)
            self._challenges[challenge_id] = {
                "email": normalised,
                "otp": self.demo_otp,
                "expires_at": now + self.challenge_ttl_s,
            }
            expires_at = _iso_in(self.challenge_ttl_s)
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "OTP sent to your email. (demo mode: use 1234)",
            "data": {
                "challenge": {
                    "challengeId": challenge_id,
                    "type": "otp",
                    "expiresAt": expires_at,
                    "note": "Demo mode: use OTP 1234.",
                }
            },
        }

    def verify_login_otp(
        self, challenge_id: str, otp: str, remember_device: bool = False
    ) -> tuple[int, dict[str, Any]]:
        key = str(challenge_id)
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            challenge = self._challenges.get(key)
            if challenge is None:
                return 401, error_envelope(
                    401,
                    "Invalid or expired verification challenge. Please sign in again.",
                    error_code="AUTH_INVALID",
                )
            if str(otp) != challenge["otp"]:
                return 400, error_envelope(
                    400,
                    "Invalid OTP. Please check the code and try again.",
                    error_code="INVALID_OTP",
                )
            self._challenges.pop(key, None)
            email = str(challenge["email"])
            user = self._users.get(email)
            if user is None:
                return 401, error_envelope(
                    401,
                    "Invalid or expired verification challenge. Please sign in again.",
                    error_code="AUTH_INVALID",
                )
            data = self._session_data(email, now, user["profile"])
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "Login successful.",
            "data": data,
        }

    def user_profile(self, email: str) -> dict[str, Any] | None:
        key = str(email).strip().lower()
        with self._lock:
            self._prune(time.monotonic())
            user = self._users.get(key)
            if user is None:
                return None
            return self._public_profile(user["profile"])

    def update_user(self, email: str, fields: dict[str, Any]) -> dict[str, Any] | None:
        key = str(email).strip().lower()
        if not isinstance(fields, dict):
            return None
        aliases = {
            "first_name": "firstName",
            "last_name": "lastName",
            "company_name": "companyName",
        }
        normalised_fields = {aliases.get(field, field): value for field, value in fields.items()}
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            user = self._users.get(key)
            if user is None:
                return None
            profile = user["profile"]
            for field in _UPDATABLE_FIELDS:
                if field not in normalised_fields:
                    continue
                value = normalised_fields[field]
                if value is None and field in _OPTIONAL_PROFILE_FIELDS:
                    profile.pop(field, None)
                else:
                    profile[field] = value
            return self._public_profile(profile)

    def request_password_reset(self, email: str) -> dict[str, Any] | None:
        key = str(email).strip().lower()
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            user = self._users.get(key)
            if user is None:
                return None
            for token, record in list(self._resets.items()):
                if record["email"] == key:
                    self._resets.pop(token, None)
            if self._resets and len(self._resets) >= self.max_resets:
                oldest = min(self._resets, key=lambda token: self._resets[token]["expires_at"])
                self._resets.pop(oldest, None)
            token = "demo_reset_" + secrets.token_urlsafe(24)
            self._resets[token] = {"email": key, "expires_at": now + self.reset_ttl_s}
            expires_at = _iso_in(self.reset_ttl_s)
        return {"resetToken": token, "expiresAt": expires_at}

    def reset_password(self, token: str, new_password: str) -> bool:
        key = str(token or "")
        if not key:
            return False
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            record = self._resets.pop(key, None)
            if record is None or record["expires_at"] <= now:
                return False
            email = str(record["email"])
            user = self._users.get(email)
            if user is None:
                return False
            salt = secrets.token_bytes(16)
            user["password_salt"] = salt
            user["password_hash"] = self._hash_password(str(new_password), salt)
            for access, item in list(self._tokens.items()):
                if item["email"] == email:
                    self._tokens.pop(access, None)
            for refresh, item in list(self._refresh_tokens.items()):
                if item["email"] == email:
                    self._refresh_tokens.pop(refresh, None)
            return True

    def revoke_token(self, token: str) -> bool:
        key = str(token or "")
        if not key:
            return False
        with self._lock:
            removed_access = self._tokens.pop(key, None) is not None
            removed_refresh = self._refresh_tokens.pop(key, None) is not None
            return removed_access or removed_refresh

    def revoke_user_tokens(self, email: str) -> int:
        key = str(email).strip().lower()
        removed = 0
        with self._lock:
            for token, item in list(self._tokens.items()):
                if item["email"] == key:
                    self._tokens.pop(token, None)
                    removed += 1
            for token, item in list(self._refresh_tokens.items()):
                if item["email"] == key:
                    self._refresh_tokens.pop(token, None)
                    removed += 1
        return removed

    def refresh_tokens(self, refresh_token: str) -> dict[str, Any] | None:
        key = str(refresh_token or "")
        if not key:
            return None
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            record = self._refresh_tokens.get(key)
            if record is None:
                return None
            if record["expires_at"] <= now:
                self._refresh_tokens.pop(key, None)
                return None
            email = str(record["email"])
            user = self._users.get(email)
            if user is None:
                self._refresh_tokens.pop(key, None)
                return None
            self._refresh_tokens.pop(key, None)
            return self._session_data(email, now, user["profile"])

    def social_login(self, provider: str) -> tuple[int, dict[str, Any]]:
        name = str(provider).strip().lower()
        email = f"demo.{name}@example.com"
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            user = self._users.get(email)
            if user is None:
                if self._users and len(self._users) >= self.max_users:
                    oldest = min(self._users, key=lambda key: self._users[key]["created_at"])
                    self._users.pop(oldest, None)
                salt = secrets.token_bytes(16)
                profile = self._profile(
                    {
                        "email": email,
                        "title": None,
                        "firstName": "Demo",
                        "lastName": name.title(),
                        "companyName": None,
                        "mobile": None,
                    },
                    account_type="individual",
                )
                profile["createdAt"] = _iso_in(0)
                user = {
                    "profile": profile,
                    "password_salt": salt,
                    "password_hash": self._hash_password(secrets.token_urlsafe(32), salt),
                    "created_at": now,
                }
                self._users[email] = user
            data = self._session_data(email, now, user["profile"])
        return 200, {
            "status": True,
            "status_code": 200,
            "message": "Login successful.",
            "data": data,
        }

    def validate_token(self, token: str) -> str | None:
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            item = self._tokens.get(token)
            if item is None:
                return None
            if item["expires_at"] <= now:
                self._tokens.pop(token, None)
                return None
            return str(item["email"])

    def token_expires_at(self, token: str) -> str | None:
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            item = self._tokens.get(str(token or ""))
            if item is None or item["expires_at"] <= now:
                return None
            return item.get("expires_at_iso")

    def token_issued_at(self, token: str) -> str | None:
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            item = self._tokens.get(str(token or ""))
            if item is None or item["expires_at"] <= now:
                return None
            return item.get("issued_at_iso")
