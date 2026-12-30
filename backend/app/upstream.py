from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from .config import Settings
from .logging_config import current_request_id

logger = logging.getLogger("uddol.upstream")

UNEXPECTED_MESSAGE = "The booking provider returned an unexpected response."


def error_envelope(code: int, message: str, **extra: Any) -> dict[str, Any]:
    return {"status": False, "status_code": code, "message": message, **extra}


def _is_envelope(body: Any) -> bool:
    return isinstance(body, dict) and isinstance(body.get("status"), bool)


def normalise_response(resp: httpx.Response) -> tuple[int, dict[str, Any]]:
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
        await self._client.aclose()

    async def _post(self, path: str, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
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
        return await self._post(self.settings.flybooking_register_path, payload)

    async def verify_otp(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        return await self._post(self.settings.flybooking_verify_otp_path, payload)

    async def login(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        path = self.settings.flybooking_login_path.strip()
        if not path:
            return 501, error_envelope(501, "Login is not connected yet.")
        return await self._post(path, payload)
