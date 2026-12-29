from __future__ import annotations

from typing import Any

import httpx

from .config import Settings


def error_envelope(code: int, message: str, **extra: Any) -> dict[str, Any]:
    return {"status": False, "status_code": code, "message": message, **extra}


def normalise_response(resp: httpx.Response, fallback_code: int = 502) -> tuple[int, dict[str, Any]]:
    try:
        body = resp.json()
    except ValueError:
        body = None

    if isinstance(body, dict) and "status" in body:
        return resp.status_code, body

    if isinstance(body, dict):
        ok = resp.is_success
        return resp.status_code, {
            "status": ok,
            "status_code": resp.status_code,
            "message": str(
                body.get("message")
                or ("Request successful." if ok else "The booking provider rejected the request.")
            ),
            "data": body,
        }

    if resp.is_success:
        return resp.status_code, {"status": True, "status_code": 200, "message": "Request successful."}

    return resp.status_code or fallback_code, error_envelope(
        resp.status_code or fallback_code,
        "The booking provider returned an unexpected response.",
    )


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
        try:
            resp = await self._client.post(path.lstrip("/"), json=payload)
        except httpx.TimeoutException:
            return 504, error_envelope(504, "The booking provider timed out. Please try again.")
        except httpx.HTTPError:
            return 502, error_envelope(502, "Could not reach the booking provider. Please try again.")
        return normalise_response(resp)

    async def register(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        return await self._post(self.settings.flybooking_register_path, payload)

    async def verify_otp(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        return await self._post(self.settings.flybooking_verify_otp_path, payload)

    async def login(self, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        path = self.settings.flybooking_login_path.strip()
        if not path:
            return 501, error_envelope(
                501,
                "Login is not connected yet: the provider's login endpoint has not been configured.",
            )
        return await self._post(path, payload)
