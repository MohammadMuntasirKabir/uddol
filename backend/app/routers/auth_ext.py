"""Extended auth endpoints (individual signup, OTP, social, reset, session)."""

from __future__ import annotations

import json
import logging
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse

from ..deps import AuthContext, require_user
from ..guard import email_key
from ..ratelimit import enforce_email_limit
from ..responses import error_response, ok
from ..schemas import (
    IndividualRegisterRequest,
    LoginOtpVerifyRequest,
    OtpResendRequest,
    RefreshRequest,
    ResetPasswordRequest,
    SocialAuthRequest,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger("uddol.auth")

_SOCIAL_PROVIDERS = frozenset({"google", "facebook", "apple"})


def _is_mock(request: Request) -> bool:
    return request.app.state.settings.mode == "mock"


def _rid(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)


def _provider_response(request: Request, status: int, data: dict[str, Any]) -> JSONResponse:
    body = dict(data)
    if body.get("status") is False and "request_id" not in body:
        body["request_id"] = _rid(request)
    return JSONResponse(status_code=status, content=body)


def _capability_unavailable(request: Request, message: str) -> JSONResponse:
    return error_response(
        request,
        501,
        message,
        error_code="CAPABILITY_UNAVAILABLE",
    )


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


@router.post("/register/individual")
async def register_individual(body: IndividualRegisterRequest, request: Request):
    email = str(body.email)
    blocked = _enforce_email_limit(request, "/api/auth/register/individual", email)
    if blocked is not None:
        return blocked
    if bool(getattr(body, "terms_accepted", False)):
        logger.info(
            "auth_consent type=individual accepted=true version=%s email_key=%s request_id=%s",
            getattr(body, "terms_version", None) or "unspecified",
            email_key(email),
            _rid(request),
        )
    if not _is_mock(request):
        return _capability_unavailable(
            request, "Individual registration is not available for this provider."
        )
    payload = body.to_upstream()
    status, data = request.app.state.mock.register_individual(payload)
    outcome = "success" if status == 200 and data.get("status") is True else "failure"
    logger.info(
        "auth_register_individual outcome=%s status=%s email_key=%s request_id=%s",
        outcome,
        status,
        email_key(email),
        _rid(request),
    )
    return _provider_response(request, status, data)


@router.post("/otp/resend")
async def resend_otp(body: OtpResendRequest, request: Request):
    email = str(body.email)
    blocked = _enforce_email_limit(request, "/api/auth/otp/resend", email)
    if blocked is not None:
        return blocked
    if not _is_mock(request):
        return _capability_unavailable(request, "OTP resend is not available for this provider.")
    status, data = request.app.state.mock.request_otp_resend(email)
    return _provider_response(request, status, data)


@router.post("/login/verify-otp")
async def verify_login_otp(body: LoginOtpVerifyRequest, request: Request):
    if not _is_mock(request):
        return _capability_unavailable(
            request, "Login OTP verification is not available for this provider."
        )
    status, data = request.app.state.mock.verify_login_otp(
        body.challenge_id, body.otp, bool(body.remember_device)
    )
    return _provider_response(request, status, data)


@router.post("/social/{provider}")
async def social_login(
    provider: str,
    request: Request,
    body: SocialAuthRequest | None = None,
):
    name = str(provider).strip().lower()
    if name not in _SOCIAL_PROVIDERS:
        return error_response(
            request,
            404,
            "Unsupported social provider.",
            error_code="NOT_FOUND",
        )
    if not _is_mock(request):
        return _capability_unavailable(request, "Social login is not available for this provider.")
    status, data = request.app.state.mock.social_login(name)
    return _provider_response(request, status, data)


@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest, request: Request):
    token = str(body.token)
    blocked = _enforce_email_limit(request, "/api/auth/reset-password", token)
    if blocked is not None:
        return blocked
    if _is_mock(request):
        if not request.app.state.mock.reset_password(token, body.password):
            return error_response(
                request,
                400,
                "Invalid or expired reset token. Please request a new link.",
                error_code="INVALID_TOKEN",
            )
        return ok({}, message="Password reset successful.")
    settings = request.app.state.settings
    path = str(getattr(settings, "flybooking_reset_path", "") or "").strip()
    if not path:
        return _capability_unavailable(request, "Password reset is not connected yet.")
    payload = {
        "token": token,
        "password": body.password,
        "confirm_password": getattr(body, "confirm_password", body.password),
    }
    status, data = await request.app.state.flybooking._post(path, payload)
    return _provider_response(request, status, data)


@router.get("/session")
async def get_session(request: Request, user: AuthContext = Depends(require_user)):
    mock = request.app.state.mock
    profile = mock.user_profile(user.email)
    if not isinstance(profile, dict):
        profile = dict(user.user) if isinstance(user.user, dict) else {"email": user.email}
    profile.setdefault("email", user.email)
    data: dict[str, Any] = {"user": profile}
    expiry_getter = getattr(mock, "token_expires_at", None)
    if callable(expiry_getter):
        expires_at = expiry_getter(user.token)
        if expires_at:
            data["expiresAt"] = expires_at
    issued_getter = getattr(mock, "token_issued_at", None)
    if callable(issued_getter):
        issued_at = issued_getter(user.token)
        if issued_at:
            data["issuedAt"] = issued_at
    return ok(data)


@router.post("/logout")
async def logout(request: Request, user: AuthContext = Depends(require_user)):
    mock = request.app.state.mock
    mock.revoke_token(user.token)
    revoke_user = getattr(mock, "revoke_user_tokens", None)
    if callable(revoke_user):
        revoke_user(user.email)
    return ok({}, message="Logged out.")


@router.post("/refresh")
async def refresh(body: RefreshRequest, request: Request):
    if not _is_mock(request):
        return _capability_unavailable(request, "Token refresh is not available for this provider.")
    data = request.app.state.mock.refresh_tokens(body.refresh_token)
    if data is None:
        return error_response(
            request,
            401,
            "Invalid or expired refresh token.",
            error_code="AUTH_INVALID",
        )
    return ok(data, message="Token refreshed.")
