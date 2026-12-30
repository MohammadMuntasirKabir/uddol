"""Response envelope builders shared by routers and middleware.

Success envelopes are ``{"status": True, "status_code": ..., "message": ...}``
with an optional ``data`` key. Error envelopes add a stable machine-readable
``error_code`` and, when available, the request correlation id. Helpers never
log request data, so callers can build errors for sensitive endpoints without
risking credential or PII leakage.
"""

from __future__ import annotations

from typing import Any, overload

from fastapi import Request
from fastapi.responses import JSONResponse

_STATUS_ERROR_CODES: dict[int, str] = {
    401: "AUTH_REQUIRED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    410: "GONE",
    413: "PAYLOAD_TOO_LARGE",
    415: "UNSUPPORTED_MEDIA_TYPE",
    422: "VALIDATION_FAILED",
    429: "RATE_LIMITED",
    500: "INTERNAL_ERROR",
    501: "CAPABILITY_UNAVAILABLE",
    502: "PROVIDER_UNAVAILABLE",
    504: "PROVIDER_TIMEOUT",
}


def ok(data: Any = None, message: str = "OK", status_code: int = 200) -> dict[str, Any]:
    """Build a successful response envelope.

    ``data`` is omitted entirely when it is ``None`` so existing payload shapes
    stay unchanged for endpoints without a data object.
    """
    payload: dict[str, Any] = {
        "status": True,
        "status_code": status_code,
        "message": message,
    }
    if data is not None:
        payload["data"] = data
    return payload


def error_code_for_status(status: int) -> str:
    """Map an HTTP status to the stable machine-readable error code.

    Unknown statuses fall back to ``HTTP_ERROR`` so clients always receive an
    ``error_code`` field.
    """
    return _STATUS_ERROR_CODES.get(status, "HTTP_ERROR")


def error_body(
    status: int,
    message: str,
    *,
    error_code: str | None = None,
    request_id: str | None = None,
    **extra: Any,
) -> dict[str, Any]:
    """Build an error envelope with a derived or explicit error code.

    Arbitrary keyword arguments are merged into the envelope last (used for
    fields such as ``retry_after``); callers should not pass the reserved core
    keys ``status``, ``status_code``, ``message``, ``error_code`` or
    ``request_id`` through ``extra``.
    """
    payload: dict[str, Any] = {
        "status": False,
        "status_code": status,
        "message": message,
        "error_code": error_code or error_code_for_status(status),
    }
    if request_id is not None:
        payload["request_id"] = request_id
    payload.update(extra)
    return payload


@overload
def error_response(
    request: Request,
    status: int,
    message: str | None = None,
    *,
    error_code: str | None = None,
    headers: dict[str, str] | None = None,
    **extra: Any,
) -> JSONResponse: ...


@overload
def error_response(
    status: int,
    message: str,
    *,
    error_code: str | None = None,
    headers: dict[str, str] | None = None,
    **extra: Any,
) -> JSONResponse: ...


def error_response(
    request: Request | int,
    status: int | str,
    message: str | None = None,
    *,
    error_code: str | None = None,
    headers: dict[str, str] | None = None,
    **extra: Any,
) -> JSONResponse:
    """Build a JSON error response using the request's correlation id.

    Accepts the canonical ``error_response(request, status, message)`` form and
    the legacy shorthand ``error_response(status, message)`` retained for
    backwards compatibility with earlier callers. A missing message becomes an
    empty string; headers are copied and ``X-Request-Id`` is added when the
    request carries a correlation id and the caller did not already set one.
    """
    state_owner: Any = request
    if isinstance(request, int) and message is None:
        status_value = request
        message_value = str(status)
        state_owner = None
    elif isinstance(status, int):
        status_value = status
        message_value = message if message is not None else ""
    else:
        raise TypeError("error_response requires an integer status")
    rid = None
    if state_owner is not None:
        state = getattr(state_owner, "state", None)
        rid = getattr(state, "request_id", None)
    response_headers = dict(headers or {})
    if rid and not any(key.lower() == "x-request-id" for key in response_headers):
        response_headers["X-Request-Id"] = rid
    return JSONResponse(
        status_code=status_value,
        content=error_body(
            status_value,
            message_value,
            error_code=error_code,
            request_id=rid,
            **extra,
        ),
        headers=response_headers or None,
    )
