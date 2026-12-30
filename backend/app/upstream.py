"""HTTP client and response normalisation for the flybookingbd upstream API.

Security/robustness decisions:
- ``FlyBookingClient`` only ever sends requests to ``settings.flybooking_api_base``
  (validated as an HTTPS origin by ``Settings``) plus a configured relative path
  (also validated: leading ``/``, no scheme, query, fragment or traversal).
- URL joining relies on ``httpx``'s ``base_url`` requiring a trailing slash and
  passing ``path.lstrip("/")`` so a path cannot replace the base URL.
- Redirects are disabled (``follow_redirects=False``); 3xx responses are mapped
  to a 502 envelope and never surfaced with their ``Location`` header, avoiding
  redirect-based SSRF or token leakage.
- Connect and total timeouts come from validated settings, and transport errors
  collapse to generic 502/504 envelopes without exposing exception details.
- Logs contain only the configured path, status, duration and request id — never
  request payloads, auth headers, tokens, OTP codes or account PII.
"""

from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from .config import Settings
from .logging_config import current_request_id
from .responses import error_code_for_status

logger = logging.getLogger("uddol.upstream")

UNEXPECTED_MESSAGE = "The booking provider returned an unexpected response."


def error_envelope(code: int, message: str, **extra: Any) -> dict[str, Any]:
    """Build an error envelope, defaulting ``error_code`` from the HTTP status."""
    extra.setdefault("error_code", error_code_for_status(code))
    return {"status": False, "status_code": code, "message": message, **extra}


def _is_envelope(body: Any) -> bool:
    """Return whether ``body`` looks like the provider's status envelope."""
    return isinstance(body, dict) and isinstance(body.get("status"), bool)


def normalise_response(resp: httpx.Response) -> tuple[int, dict[str, Any]]:
    """Normalise an upstream HTTP response into ``(status_code, envelope)``.

    Rules:
    - 2xx with a valid status envelope passes through unchanged.
    - 2xx without an envelope, any 3xx redirect, and malformed/1xx responses
      become a 502 with a generic provider message.
    - >=400 with a false-status envelope passes through; a true-status envelope
      on an error status is treated as a malformed provider response (502).
    - >=400 non-envelope JSON with a string ``message`` keeps the status and
      message; otherwise the original status is preserved with a generic
      message. No upstream headers (including ``Location``) are forwarded.
    """
    code = resp.status_code
    try:
        body = resp.json()
    except ValueError:
        body = None

    if 200 <= code < 300:
        if _is_envelope(body):
            return code, body
        return 502, error_envelope(502, UNEXPECTED_MESSAGE)

    if 300 <= code < 400:
        return 502, error_envelope(502, UNEXPECTED_MESSAGE)

    if code >= 400:
        if _is_envelope(body):
            if body["status"] is False:
                return code, body
            return 502, error_envelope(502, UNEXPECTED_MESSAGE)
        if isinstance(body, dict) and isinstance(body.get("message"), str) and body["message"]:
            return code, error_envelope(code, body["message"])
        return code, error_envelope(code, UNEXPECTED_MESSAGE)

    return 502, error_envelope(502, UNEXPECTED_MESSAGE)


class FlyBookingClient:
    """Thin pass-through to the flybookingbd (FarhanTrip) API."""

    def __init__(self, settings: Settings, transport: httpx.AsyncBaseTransport | None = None):
        """Create the async client with validated base URL and timeouts.

        ``transport`` is injectable for tests; production uses httpx's default.
        """
        self.settings = settings
        self._client = httpx.AsyncClient(
            base_url=settings.flybooking_api_base.rstrip("/") + "/",
            timeout=httpx.Timeout(
                settings.flybooking_timeout_s,
                connect=settings.flybooking_connect_timeout_s,
            ),
            headers={"Accept": "application/json"},
            follow_redirects=False,
            transport=transport,
        )

    async def aclose(self) -> None:
        """Close the underlying connection pool."""
        await self._client.aclose()

    async def _post(self, path: str, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        """POST ``payload`` to a configured relative upstream ``path``.

        Returns a normalised ``(status, envelope)`` tuple. Transport timeouts
        map to 504 and other HTTP errors to 502, both with generic messages.
        """
        started = time.perf_counter()
        rid = current_request_id()
        try:
            resp = await self._client.post(path.lstrip("/"), json=payload)
        except httpx.TimeoutException:
            duration_ms = (time.perf_counter() - started) * 1000
            logger.warning(
                "upstream_timeout path=%s duration_ms=%.1f request_id=%s", path, duration_ms, rid
            )
            return 504, error_envelope(504, "The booking provider timed out. Please try again.")
        except httpx.HTTPError:
            duration_ms = (time.perf_counter() - started) * 1000
            logger.warning(
                "upstream_error path=%s duration_ms=%.1f request_id=%s", path, duration_ms, rid
            )
            return 502, error_envelope(
                502, "Could not reach the booking provider. Please try again."
            )
        status, body = normalise_response(resp)
        duration_ms = (time.perf_counter() - started) * 1000
        log = logger.info if 200 <= status < 400 else logger.warning
        log(
            "upstream_call path=%s status=%s duration_ms=%.1f request_id=%s",
            path,
            status,
            duration_ms,
            rid,
        )
        return status, body

    async def register(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        """Call the configured registration endpoint."""
        return await self._post(self.settings.flybooking_register_path, payload)

    async def verify_otp(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        """Call the configured OTP verification endpoint."""
        return await self._post(self.settings.flybooking_verify_otp_path, payload)

    async def login(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        """Call the configured login endpoint, or report 501 when unconfigured."""
        path = self.settings.flybooking_login_path.strip()
        if not path:
            return 501, error_envelope(501, "Login is not connected yet.")
        return await self._post(path, payload)
