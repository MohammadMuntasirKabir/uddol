from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from contextlib import asynccontextmanager, suppress
from uuid import uuid4

import httpx
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.datastructures import MutableHeaders
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .config import Settings, get_settings
from .guard import AttemptGuard, SingleFlight
from .logging_config import configure_logging, request_id_var
from .mock_provider import MockProvider
from .net import parse_trusted_proxies, resolve_client_ip
from .ratelimit import (
    RateRule,
    SlidingWindowLimiter,
    is_json_content_type,
    match_rate_rule,
    rate_rules,
)
from .responses import error_body, error_response, ok
from .routers import (
    account,
    auth,
    auth_ext,
    bookings,
    catalog,
    catalog_extra,
    content,
    flights,
    verticals,
)
from .upstream import FlyBookingClient

_RID_RE = re.compile(r"^[A-Za-z0-9-]{8,64}$")
MAX_BODY_BYTES = 64 * 1024
PUBLIC_CACHE = "public, max-age=300, stale-while-revalidate=600"

request_logger = logging.getLogger("uddol.request")
app_logger = logging.getLogger("uddol.app")


def _cache_control(method: str, path: str, status: int) -> str:
    if (
        status >= 400
        or method not in ("GET", "HEAD")
        or path == "/api/health"
        or path.startswith("/api/auth/")
        or path == "/api/account"
        or path.startswith("/api/account/")
        or path.startswith("/api/bookings")
        or path.startswith("/api/flights/search")
    ):
        return "no-store"
    if method in ("GET", "HEAD") and (
        path == "/api/meta"
        or path.startswith("/api/catalog/")
        or path.startswith("/api/content/")
        or path == "/api/flights/calendar"
        or path == "/api/hotels"
        or path.startswith("/api/hotels/")
        or path == "/api/tours"
        or path.startswith("/api/tours/")
        or path == "/api/visa"
        or path.startswith("/api/visa/")
    ):
        return PUBLIC_CACHE
    return ""


def _first_error_message(exc: RequestValidationError) -> str:
    errors = exc.errors()
    if not errors:
        return "The request is invalid."
    err = errors[0]
    loc = [str(part) for part in err.get("loc", []) if part not in ("body", "query", "path")]
    field = ".".join(loc)
    msg = str(err.get("msg", "Invalid value"))
    if msg.startswith("Value error, "):
        msg = msg[len("Value error, ") :]
    if msg == "Field required":
        return f"{field} is required." if field else "A required field is missing."
    if msg.startswith("JSON decode error"):
        return "Request body must be valid JSON."
    if msg.startswith("Input should be a valid integer"):
        msg = "must be a whole number"
    elif msg.startswith("Input should be a valid date or datetime"):
        msg = "must be a valid date (YYYY-MM-DD)"
    elif msg.startswith("Input should be a valid string"):
        msg = "must be text"
    return f"{field}: {msg}" if field else msg


class RequestContextMiddleware:
    """Request IDs, IP rate limits, JSON/body caps, cache headers and 500 envelopes."""

    def __init__(
        self,
        app: ASGIApp,
        *,
        settings: Settings,
        limiter: SlidingWindowLimiter,
        rules: dict[str, RateRule],
    ) -> None:
        self.app = app
        self.settings = settings
        self.limiter = limiter
        self.rules = rules
        self.trusted_networks = parse_trusted_proxies(settings.trusted_proxies)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        if scope.get("state") is None:
            scope["state"] = {}
        request = Request(scope, receive)
        supplied = request.headers.get("x-request-id", "")
        rid = supplied if _RID_RE.fullmatch(supplied) else uuid4().hex
        scope["state"]["request_id"] = rid
        token = request_id_var.set(rid)
        started = time.perf_counter()
        method = scope.get("method", "GET")
        path = scope.get("path", "")
        state: dict[str, object] = {"status": 500, "response_started": False}
        cors_headers: dict[str, str] = {}
        origin = request.headers.get("origin")
        if origin and origin in self.settings.origins:
            cors_headers = {"Access-Control-Allow-Origin": origin, "Vary": "Origin"}
        base_headers = {
            "X-Request-Id": rid,
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            **cors_headers,
        }

        async def send_error(
            status: int,
            message: str,
            extra: dict[str, object] | None = None,
            headers: dict[str, str] | None = None,
        ) -> None:
            state["status"] = status
            state["response_started"] = True
            payload: dict[str, object] = error_body(
                status,
                message,
                request_id=rid,
                **(extra or {}),
            )
            response_headers = {
                **base_headers,
                "Content-Type": "application/json",
                "Cache-Control": "no-store",
            }
            if headers:
                response_headers.update(headers)
            await send(
                {
                    "type": "http.response.start",
                    "status": status,
                    "headers": [
                        (key.lower().encode("latin-1"), value.encode("latin-1"))
                        for key, value in response_headers.items()
                    ],
                }
            )
            await send({"type": "http.response.body", "body": json.dumps(payload).encode("utf-8")})

        try:
            matched = match_rate_rule(self.rules, method, path)
            method_matches = matched is not None
            if matched is not None and self.settings.rate_limit_enabled:
                rule_key, rule = matched
                client_ip = resolve_client_ip(
                    scope.get("client"), request.headers, self.trusted_networks
                )
                key = f"{rule_key}:ip:{client_ip}"
                allowed, retry_after = self.limiter.allow(key, rule.ip_limit, rule.ip_window_s)
                if not allowed:
                    request_logger.info(
                        "rate_limit_hit scope=ip path=%s rule=%s retry_after=%s request_id=%s",
                        path,
                        rule_key,
                        retry_after,
                        rid,
                    )
                    await send_error(
                        429,
                        "Too many attempts. Please wait a moment and try again.",
                        extra={"retry_after": retry_after},
                        headers={"Retry-After": str(retry_after)},
                    )
                    return
            downstream_receive = receive
            if method in {"POST", "PUT", "PATCH"}:
                content_length = request.headers.get("content-length", "")
                if content_length.isdigit() and int(content_length) > MAX_BODY_BYTES:
                    await send_error(413, "Request body is too large.")
                    return
                body = bytearray()
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return
                    if message["type"] != "http.request":
                        continue
                    body.extend(message.get("body", b""))
                    if len(body) > MAX_BODY_BYTES:
                        await send_error(413, "Request body is too large.")
                        return
                    if not message.get("more_body", False):
                        break
                body_bytes = bytes(body)
                if (
                    method_matches
                    and body_bytes
                    and not is_json_content_type(request.headers.get("content-type", ""))
                ):
                    await send_error(
                        415, "Send the request as JSON (Content-Type: application/json)."
                    )
                    return
                replayed = False

                async def replay_receive() -> Message:
                    nonlocal replayed
                    if not replayed:
                        replayed = True
                        return {"type": "http.request", "body": body_bytes, "more_body": False}
                    return {"type": "http.disconnect"}

                downstream_receive = replay_receive

            async def send_wrapper(message: Message) -> None:
                if message["type"] == "http.response.start":
                    status = int(message["status"])
                    state["response_started"] = True
                    state["status"] = status
                    headers = MutableHeaders(scope=message)
                    headers["X-Request-Id"] = rid
                    headers["X-Content-Type-Options"] = "nosniff"
                    headers["Referrer-Policy"] = "no-referrer"
                    cache = _cache_control(method, path, status)
                    if cache:
                        headers["Cache-Control"] = cache
                    if cors_headers:
                        headers["Access-Control-Allow-Origin"] = cors_headers[
                            "Access-Control-Allow-Origin"
                        ]
                        # Preserve any Vary tokens set downstream (e.g. Accept-Encoding
                        # on the gzip airport snapshot) and add Origin without duplicating.
                        existing_vary = headers.get("vary")
                        tokens = [
                            token.strip()
                            for token in (existing_vary or "").split(",")
                            if token.strip()
                        ]
                        if "origin" not in {token.lower() for token in tokens}:
                            tokens.append("Origin")
                        headers["Vary"] = ", ".join(tokens)
                await send(message)

            await self.app(scope, downstream_receive, send_wrapper)
        except Exception:
            request_logger.exception(
                "unhandled_exception request_id=%s method=%s path=%s", rid, method, path
            )
            if not state["response_started"]:
                await send_error(500, "Unexpected server error.")
        finally:
            duration_ms = (time.perf_counter() - started) * 1000
            request_logger.info(
                "request method=%s path=%s status=%s duration_ms=%.1f request_id=%s",
                method,
                path,
                state["status"],
                duration_ms,
                rid,
            )
            request_id_var.reset(token)


def create_app(
    settings: Settings | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> FastAPI:
    settings = settings or get_settings()
    if settings.is_production and settings.mode == "mock":
        raise RuntimeError("FLYBOOKING_MODE=mock is not allowed when ENVIRONMENT=production")
    configure_logging(settings.log_level)
    rules = rate_rules(settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app_logger.info("startup mode=%s environment=%s", settings.mode, settings.environment)
        if settings.mode == "live":
            app_logger.warning("running in LIVE mode: requests will reach the real provider")

        async def sweeper() -> None:
            while True:
                await asyncio.sleep(60)
                app.state.limiter.sweep()
                app.state.attempts.sweep()
                app.state.mock.sweep()
                for attr in ("flight_sessions", "booking_store", "account_store"):
                    store = getattr(app.state, attr, None)
                    if store is not None and hasattr(store, "sweep"):
                        store.sweep()

        task = asyncio.create_task(sweeper())
        try:
            yield
        finally:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
            client = getattr(app.state, "flybooking", None)
            if client is not None:
                await client.aclose()

    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        lifespan=lifespan,
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None if settings.is_production else "/redoc",
        openapi_url=None if settings.is_production else "/openapi.json",
    )
    app.state.settings = settings
    app.state.flybooking = FlyBookingClient(settings, transport=transport)
    app.state.mock = MockProvider()
    app.state.attempts = AttemptGuard(
        max_attempts=settings.otp_max_attempts,
        ttl_s=settings.otp_guard_ttl_s,
        max_entries=settings.otp_guard_max_entries,
    )
    app.state.limiter = SlidingWindowLimiter()
    app.state.singleflight = SingleFlight()

    @app.exception_handler(RequestValidationError)
    async def validation_handler(request: Request, exc: RequestValidationError):
        return error_response(request, 422, _first_error_message(exc))

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(request: Request, exc: StarletteHTTPException):
        if exc.status_code == 404:
            message = "Not found."
        elif exc.status_code == 405:
            message = "Method not allowed."
        elif isinstance(exc.detail, str) and exc.detail:
            message = exc.detail
        else:
            message = "Request failed."
        headers = dict(exc.headers or {})
        return error_response(request, exc.status_code, message, headers=headers or None)

    @app.exception_handler(Exception)
    async def unhandled_handler(request: Request, exc: Exception):
        rid = getattr(request.state, "request_id", None)
        request_logger.exception("unhandled_exception request_id=%s path=%s", rid, request.url.path)
        return error_response(request, 500, "Unexpected server error.")

    app.include_router(auth.router)
    app.include_router(auth_ext.router)
    app.include_router(catalog.router)
    app.include_router(catalog_extra.router)
    app.include_router(flights.router)
    app.include_router(bookings.router)
    app.include_router(account.router)
    app.include_router(content.router)
    app.include_router(verticals.router)

    @app.get("/api/health")
    async def health():
        data = {} if settings.is_production else {"mode": settings.mode}
        return ok(data)

    @app.get("/api/meta")
    async def meta():
        mode = settings.mode
        reset_available = mode == "mock" or bool(settings.flybooking_reset_path.strip())
        return ok(
            {
                "name": settings.app_name,
                "mode": mode,
                "loginAvailable": mode == "mock" or bool(settings.flybooking_login_path.strip()),
                "resetAvailable": reset_available,
                "capabilities": {
                    "search": True,
                    "sampleSearch": mode == "mock",
                    "calendar": mode == "mock",
                    "fareRules": mode == "mock",
                    "booking": mode == "mock",
                    "payment": mode == "mock",
                    "account": mode == "mock",
                    "reset": reset_available,
                    "individualSignup": mode == "mock",
                    "twoFactor": bool(settings.mock_login_otp),
                    "social": mode == "mock",
                    "content": True,
                    "hotels": True,
                    "tours": True,
                    "visa": True,
                    "multiCity": mode == "mock",
                    "fareTypes": ["regular", "student", "umrah"] if mode == "mock" else ["regular"],
                    "registrationOpen": mode == "mock" or settings.legal_pages_final,
                },
            }
        )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["content-type", "authorization", "x-request-id", "idempotency-key"],
        expose_headers=["x-request-id", "retry-after"],
        max_age=600,
    )
    app.add_middleware(
        RequestContextMiddleware,
        settings=settings,
        limiter=app.state.limiter,
        rules=rules,
    )

    return app


app = create_app()
