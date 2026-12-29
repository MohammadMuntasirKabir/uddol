from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from ..schemas import ForgotPasswordRequest, LoginRequest, RegisterRequest, VerifyOtpRequest
from ..upstream import error_envelope

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _is_mock(request: Request) -> bool:
    return request.app.state.settings.mode == "mock"


def _rid(request: Request):
    return getattr(request.state, "request_id", None)


def _error(request: Request, status: int, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={**error_envelope(status, message), "request_id": _rid(request)},
    )


@router.post("/register")
async def register(body: RegisterRequest, request: Request):
    payload = body.to_upstream()
    guard = request.app.state.attempts
    async with guard.lock(body.email):
        if _is_mock(request):
            status, data = request.app.state.mock.register(payload)
        else:
            status, data = await request.app.state.flybooking.register(payload)
        if status == 200 and data.get("status") is True:
            guard.note_otp_sent(body.email)
    return JSONResponse(status_code=status, content=data)


@router.post("/verify-otp")
async def verify_otp(body: VerifyOtpRequest, request: Request):
    settings = request.app.state.settings
    guard = request.app.state.attempts
    async with guard.lock(body.email):
        if guard.register_attempt(body.email) > settings.otp_max_attempts:
            return _error(
                request, 429, "Too many incorrect codes. Request a new code and try again."
            )
        payload = body.model_dump()
        if _is_mock(request):
            status, data = request.app.state.mock.verify_otp(payload)
        else:
            status, data = await request.app.state.flybooking.verify_otp(payload)
        if status == 200 and data.get("status") is True:
            guard.clear(body.email)
    return JSONResponse(status_code=status, content=data)


@router.post("/login")
async def login(body: LoginRequest, request: Request):
    payload = {"email": body.email, "password": body.password}
    if _is_mock(request):
        status, data = request.app.state.mock.login(payload)
    else:
        status, data = await request.app.state.flybooking.login(payload)
        if status == 501:
            data = {**data, "request_id": _rid(request)}
    return JSONResponse(status_code=status, content=data)


@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest, request: Request):
    return _error(
        request,
        501,
        "Password reset is not connected yet. The provider's reset endpoint has not been supplied.",
    )
