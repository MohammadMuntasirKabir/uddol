"""FastAPI dependencies for authenticated endpoints.

The gateway currently validates bearer tokens against the in-memory mock
provider only; live-provider session verification is intentionally not enabled
yet. Authorization headers are never logged by this module.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from fastapi import HTTPException, Request


@dataclass(frozen=True)
class AuthContext:
    """Authenticated caller resolved from a bearer token.

    Attributes:
        email: Normalised account email used as the identity key.
        user: Public profile mapping for the account (always includes ``email``).
        token: Raw bearer token, kept for token revocation on logout.
    """

    email: str
    user: dict[str, Any]
    token: str


def _bearer_token(request: Request) -> str | None:
    """Extract the bearer token from ``Authorization``, or ``None`` if absent.

    The scheme is matched case-insensitively and any run of whitespace after it
    is accepted, per RFC 6750's ``credentials`` token syntax.
    """
    header = request.headers.get("authorization", "")
    parts = header.strip().split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    token = parts[1].strip()
    return token or None


async def require_user(request: Request) -> AuthContext:
    """Resolve the bearer token to an authenticated user (mock mode only for now).

    Raises:
        HTTPException: 401 when the header is missing/malformed, the gateway is
            in live mode (live sessions are not implemented), or the mock
            provider does not recognise the token.
    """
    token = _bearer_token(request)
    if not token:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    settings = request.app.state.settings
    if getattr(settings, "mode", "live") != "mock":
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    mock = request.app.state.mock
    validate = getattr(mock, "validate_token", None)
    email = validate(token) if callable(validate) else None
    if not email:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    profile_fn = getattr(mock, "user_profile", None)
    if callable(profile_fn):
        profile = profile_fn(email)
        user = dict(profile) if isinstance(profile, dict) else {"email": email}
    else:
        user = {"email": email}
    user.setdefault("email", email)
    return AuthContext(email=str(email), user=user, token=token)
