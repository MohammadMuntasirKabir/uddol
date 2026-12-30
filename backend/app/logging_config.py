"""Logging setup for the Uddol API.

Every ``uddol.*`` record is formatted with the current request correlation id,
which is propagated through a context variable set by the request middleware.
Log messages in this package deliberately carry only metadata (paths, status
codes, hashed identifiers) — never Authorization headers, tokens, OTP codes,
passwords, NID/passport numbers or raw email addresses.
"""

from __future__ import annotations

import contextvars
import logging
import sys

request_id_var: contextvars.ContextVar[str | None] = contextvars.ContextVar(
    "request_id", default=None
)


def current_request_id() -> str:
    """Return the active request id for log correlation, or ``'-'`` outside a request."""
    return request_id_var.get() or "-"


class RequestIdFilter(logging.Filter):
    """Attach the current request id to records that do not already carry one."""

    def filter(self, record: logging.LogRecord) -> bool:
        if not hasattr(record, "request_id"):
            record.request_id = current_request_id()
        return True


def configure_logging(level: str = "INFO") -> None:
    """Configure the ``uddol`` logger hierarchy.

    The level is case-insensitive. The stdout handler and filter are installed
    once per logger, making repeated calls idempotent; ``propagate`` remains on
    so test capture and any root handlers still receive records.
    """
    logger = logging.getLogger("uddol")
    logger.setLevel(level.upper())
    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(
            logging.Formatter(
                "%(asctime)s %(levelname)s %(name)s request_id=%(request_id)s %(message)s"
            )
        )
        handler.addFilter(RequestIdFilter())
        logger.addHandler(handler)
    logger.propagate = True
