from __future__ import annotations

import hashlib
import logging
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from ..guard import email_key
from ..ratelimit import enforce_email_limit
from ..schemas import ForgotPasswordRequest, LoginRequest, RegisterRequest, VerifyOtpRequest
from ..upstream import error_envelope

router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger("uddol.auth")


def _is_mock(request: Request) -> bool:
    return request.app.state.settings.mode == "mock"


def _rid(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)


def _error(
    request: Request, status: int, message: str, *, retry_after: int | None = None
) -> JSONResponse:
    content: dict[str, Any] = {**error_envelope(status, message), "request_id": _rid(request)}
    headers = None
    if retry_after is not None:
        content["retry_after"] = retry_after
        headers = {"Retry-After": str(retry_after)}
    return JSONResponse(status_code=status, content=content, headers=headers)


def _provider_response(request: Request, status: int, data: dict[str, Any]) -> JSONResponse:
    body = dict(data)
    if body.get("status") is False and "request_id" not in body:
        body["request_id"] = _rid(request)
    return JSONResponse(status_code=status, content=body)


@router.post("/register")
async def register(body: RegisterRequest, request: Request):
    email = str(body.email)
    blocked = enforce_email_limit(request, "/api/auth/register", email)
    if blocked is not None:
        return blocked
    payload = body.to_upstream()
    guard = request.app.state.attempts

    async def call_provider() -> tuple[int, dict[str, Any]]:
        if _is_mock(request):
            return request.app.state.mock.register(payload)
        return await request.app.state.flybooking.register(payload)

    status, data = await request.app.state.singleflight.run(
        f"register:{email_key(email)}", call_provider
    )
    if status == 200 and data.get("status") is True:
        guard.note_otp_sent(email)
        logger.info(
            "auth_register outcome=success status=%s email_key=%s request_id=%s",
            status,
            email_key(email),
            _rid(request),
        )
    else:
        logger.warning(
            "auth_register outcome=failure status=%s email_key=%s request_id=%s",
            status,
            email_key(email),
            _rid(request),
        )
    return _provider_response(request, status, data)


@router.post("/verify-otp")
async def verify_otp(body: VerifyOtpRequest, request: Request):
    email = str(body.email)
    blocked = enforce_email_limit(request, "/api/auth/verify-otp", email)
    if blocked is not None:
        return blocked
    guard = request.app.state.attempts
    provider_payload = {"email": email, "otp": body.otp}
    otp_hash = hashlib.sha256(body.otp.encode()).hexdigest()[:12]

    async def attempt() -> tuple[int, dict[str, Any], int | None]:
        async with guard.lock(email):
            allowed, retry_after = guard.check_allowed(email)
            if not allowed:
                logger.warning(
                    "auth_verify outcome=attempts_exhausted email_key=%s request_id=%s",
                    email_key(email),
                    _rid(request),
                )
                return (
                    429,
                    error_envelope(
                        429,
                        "Too many incorrect codes. Please wait a few minutes before trying again.",
                    ),
                    retry_after,
                )
            if _is_mock(request):
                status, data = request.app.state.mock.verify_otp(provider_payload)
            else:
                status, data = await request.app.state.flybooking.verify_otp(provider_payload)
            if status == 200 and data.get("status") is True:
                guard.clear(email)
                logger.info(
                    "auth_verify outcome=success email_key=%s request_id=%s",
                    email_key(email),
                    _rid(request),
                )
            elif status >= 500:
                logger.warning(
                    "auth_verify outcome=transport_error status=%s email_key=%s request_id=%s",
                    status,
                    email_key(email),
                    _rid(request),
                )
            else:
                attempts = guard.register_attempt(email)
                logger.warning(
                    "auth_verify outcome=failure status=%s attempts=%s email_key=%s request_id=%s",
                    status,
                    attempts,
                    email_key(email),
                    _rid(request),
                )
            return status, data, None

    status, data, retry_after = await request.app.state.singleflight.run(
        f"verify:{email_key(email)}:{otp_hash}", attempt
    )
    if retry_after is not None:
        return _error(request, 429, str(data.get("message")), retry_after=retry_after)
    return _provider_response(request, status, data)


@router.post("/login")
async def login(body: LoginRequest, request: Request):
    email = str(body.email)
    blocked = enforce_email_limit(request, "/api/auth/login", email)
    if blocked is not None:
        return blocked
    payload = {"email": email, "password": body.password}
    if _is_mock(request):
        status, data = request.app.state.mock.login(payload)
    else:
        status, data = await request.app.state.flybooking.login(payload)
    outcome = "success" if status == 200 and data.get("status") is True else "failure"
    logger.info(
        "auth_login outcome=%s status=%s email_key=%s request_id=%s",
        outcome,
        status,
        email_key(email),
        _rid(request),
    )
    return _provider_response(request, status, data)


@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest, request: Request):
    blocked = enforce_email_limit(request, "/api/auth/forgot-password", str(body.email))
    if blocked is not None:
        return blocked
    return _error(request, 501, "Password reset is not connected yet.")
