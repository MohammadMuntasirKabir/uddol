from __future__ import annotations

import re
from contextlib import asynccontextmanager
from uuid import uuid4

import httpx
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import Settings, get_settings
from .guard import AttemptGuard
from .mock_provider import MockProvider
from .ratelimit import SlidingWindowLimiter
from .routers import auth, catalog
from .upstream import FlyBookingClient

_RID_RE = re.compile(r"^[A-Za-z0-9-]{8,64}$")


def _first_error_message(exc: RequestValidationError) -> str:
    errors = exc.errors()
    if not errors:
        return "The request is invalid."
    err = errors[0]
    loc = [str(p) for p in err.get("loc", []) if p not in ("body", "query", "path")]
    field = ".".join(loc)
    msg = str(err.get("msg", "Invalid value"))
    if msg.startswith("Value error, "):
        msg = msg[len("Value error, ") :]
    return f"{field}: {msg}" if field else msg


def _rate_rules(settings: Settings) -> dict[str, list[tuple[str, int, float]]]:
    return {
        "/api/auth/register": [
            ("ip", settings.rl_register_ip_per_hour, 3600),
            ("email", settings.rl_register_email_per_hour, 3600),
        ],
        "/api/auth/verify-otp": [
            ("ip", settings.rl_verify_ip_per_10min, 600),
            ("email", settings.rl_verify_email_per_hour, 3600),
        ],
        "/api/auth/login": [
            ("ip", settings.rl_login_ip_per_15min, 900),
            ("email", settings.rl_login_email_per_15min, 900),
        ],
    }


def create_app(
    settings: Settings | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> FastAPI:
    settings = settings or get_settings()
    rules = _rate_rules(settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        yield
        client = getattr(app.state, "flybooking", None)
        if client is not None:
            await client.aclose()

    app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)
    app.state.settings = settings
    app.state.flybooking = FlyBookingClient(settings, transport=transport)
    app.state.mock = MockProvider()
    app.state.attempts = AttemptGuard(max_attempts=settings.otp_max_attempts)
    app.state.limiter = SlidingWindowLimiter()

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        supplied = request.headers.get("x-request-id", "")
        rid = supplied if _RID_RE.fullmatch(supplied) else uuid4().hex
        request.state.request_id = rid

        if settings.rate_limit_enabled and request.method == "POST" and request.url.path in rules:
            client_ip = request.client.host if request.client else "unknown"
            email = None
            if request.headers.get("content-type", "").startswith("application/json"):
                try:
                    payload = await request.json()
                except Exception:
                    payload = None
                if isinstance(payload, dict) and isinstance(payload.get("email"), str):
                    email = payload["email"].strip().lower()
            for scope, limit, window in rules[request.url.path]:
                if scope == "ip":
                    key = f"{request.url.path}:ip:{client_ip}"
                elif email:
                    key = f"{request.url.path}:email:{email}"
                else:
                    continue
                allowed, retry_after = app.state.limiter.allow(key, limit, window)
                if not allowed:
                    return JSONResponse(
                        status_code=429,
                        content={
                            "status": False,
                            "status_code": 429,
                            "message": "Too many attempts. Please wait a moment and try again.",
                            "retry_after": retry_after,
                            "request_id": rid,
                        },
                        headers={"Retry-After": str(retry_after), "X-Request-Id": rid},
                    )

        response = await call_next(request)
        response.headers["X-Request-Id"] = rid
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_handler(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={
                "status": False,
                "status_code": 422,
                "message": _first_error_message(exc),
                "request_id": getattr(request.state, "request_id", None),
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_handler(request: Request, exc: Exception):
        return JSONResponse(
            status_code=500,
            content={
                "status": False,
                "status_code": 500,
                "message": "Unexpected server error.",
                "request_id": getattr(request.state, "request_id", None),
            },
        )

    app.include_router(auth.router)
    app.include_router(catalog.router)

    @app.get("/api/health")
    async def health():
        return {"status": True, "status_code": 200, "message": "OK", "data": {"mode": settings.mode}}

    @app.get("/api/meta")
    async def meta():
        return {
            "status": True,
            "status_code": 200,
            "message": "OK",
            "data": {
                "name": settings.app_name,
                "mode": settings.mode,
                "loginAvailable": settings.mode == "mock"
                or bool(settings.flybooking_login_path.strip()),
            },
        }

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["content-type", "authorization", "x-request-id"],
        expose_headers=["x-request-id", "retry-after"],
        max_age=600,
    )

    return app


app = create_app()
