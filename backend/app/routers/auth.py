from __future__ import annotations

import hashlib
import json
import logging
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from ..guard import email_key
from ..ratelimit import enforce_email_limit
from ..responses import error_code_for_status, ok
from ..schemas import ForgotPasswordRequest, LoginRequest, RegisterRequest, VerifyOtpRequest
from ..upstream import error_envelope

router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger("uddol.auth")


def _is_mock(request: Request) -> bool:
    return request.app.state.settings.mode == "mock"


def _rid(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)


def _enforce_email_limit(request: Request, path: str, email: str) -> JSONResponse | None:
    blocked = enforce_email_limit(request, path, email)
    if blocked is None:
        return None
    try:
        payload = json.loads(bytes(blocked.body).decode())
    except TypeError, ValueError:
        payload = {}
    if not isinstance(payload, dict):
        payload = {}
    payload.setdefault("error_code", "RATE_LIMITED")
    retry_header = blocked.headers.get("retry-after")
    headers = {"Retry-After": retry_header} if retry_header is not None else None
    return JSONResponse(status_code=blocked.status_code, content=payload, headers=headers)


def _error(
    request: Request,
    status: int,
    message: str,
    *,
    retry_after: int | None = None,
    error_code: str | None = None,
) -> JSONResponse:
    content: dict[str, Any] = {
        **error_envelope(
            status,
            message,
            error_code=error_code or error_code_for_status(status),
        ),
        "request_id": _rid(request),
    }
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
    blocked = _enforce_email_limit(request, "/api/auth/register", email)
    if blocked is not None:
        return blocked
    if not _is_mock(request) and not bool(
        getattr(request.app.state.settings, "legal_pages_final", False)
    ):
        # PH-01: live agency signup collects NID/passport data; keep it paused
        # until the client has finalized Terms & Privacy (LEGAL_PAGES_FINAL=true).
        return _error(
            request,
            503,
            "Agency registration is temporarily paused while our legal terms are finalised. "
            "Please check back soon.",
            error_code="REGISTRATION_LEGAL_PENDING",
        )
    if bool(getattr(body, "terms_accepted", False)):
        logger.info(
            "auth_consent accepted=true version=%s email_key=%s request_id=%s",
            getattr(body, "terms_version", None) or "unspecified",
            email_key(email),
            _rid(request),
        )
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
    blocked = _enforce_email_limit(request, "/api/auth/verify-otp", email)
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
                        error_code="RATE_LIMITED",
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
    if status == 200 and data.get("status") is True:
        body = dict(data)
        existing = body.get("data")
        payload: dict[str, Any] = dict(existing) if isinstance(existing, dict) else {}
        payload["verified"] = True
        payload["email"] = email
        body["data"] = payload
        data = body
    return _provider_response(request, status, data)


@router.post("/login")
async def login(body: LoginRequest, request: Request):
    email = str(body.email)
    blocked = _enforce_email_limit(request, "/api/auth/login", email)
    if blocked is not None:
        return blocked
    payload = {"email": email, "password": body.password}
    if body.remember:
        payload["remember"] = True
    settings = request.app.state.settings
    if _is_mock(request) and getattr(settings, "mock_login_otp", False):
        status, data = request.app.state.mock.login_with_2fa(email, body.password)
    elif _is_mock(request):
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
    email = str(body.email)
    blocked = _enforce_email_limit(request, "/api/auth/forgot-password", email)
    if blocked is not None:
        return blocked
    message = (
        "If an account exists for this email, a password reset link has been sent. "
        "Check your inbox."
    )
    if _is_mock(request):
        reset = request.app.state.mock.request_password_reset(email)
        return JSONResponse(status_code=200, content=ok(reset or {}, message=message))
    settings = request.app.state.settings
    path = str(getattr(settings, "flybooking_forgot_path", "") or "").strip()
    if not path:
        return _error(
            request,
            501,
            "Password reset is not connected yet.",
            error_code="CAPABILITY_UNAVAILABLE",
        )
    try:
        status, data = await request.app.state.flybooking._post(path, {"email": email})
    except Exception:  # pragma: no cover - transport errors are handled by the client
        logger.exception(
            "auth_forgot outcome=exception email_key=%s request_id=%s",
            email_key(email),
            _rid(request),
        )
        return _error(request, 502, "Could not reach the booking provider. Please try again.")
    return _provider_response(request, status, data)
