"""Stays, tours/Umrah and visa endpoints backed by Uddol-owned sample data."""

from __future__ import annotations

import re
from datetime import date
from typing import Any

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from ..responses import error_response, ok
from ..vertical_data import (
    get_hotel,
    get_tour,
    get_visa,
    list_hotels,
    list_tours,
    list_visas,
    record_visa_inquiry,
)

router = APIRouter(prefix="/api", tags=["verticals"])

_DEFAULT_LIMIT = 20
_MAX_LIMIT = 100

_BD_MOBILE_RE = re.compile(r"^(?:(?:\+|00)?880|0)?(1[3-9]\d{8})$")
_GENERIC_PHONE_RE = re.compile(r"^\+?\d{7,15}$")


class _InvalidQuery(ValueError):
    """Raised when a query parameter is present but not usable."""


def _parse_int(
    raw: str,
    *,
    name: str,
    default: int,
    minimum: int,
    maximum: int | None = None,
) -> int:
    text = (raw or "").strip()
    if not text:
        return default
    try:
        value = int(text, 10)
    except ValueError:
        if maximum is None:
            raise _InvalidQuery(f"{name} must be a whole number of at least {minimum}.") from None
        raise _InvalidQuery(
            f"{name} must be a whole number between {minimum} and {maximum}."
        ) from None
    if value < minimum or (maximum is not None and value > maximum):
        if maximum is None:
            raise _InvalidQuery(f"{name} must be a whole number of at least {minimum}.")
        raise _InvalidQuery(f"{name} must be between {minimum} and {maximum}.")
    return value


def _parse_optional_int(
    raw: str,
    *,
    name: str,
    minimum: int,
    maximum: int | None = None,
) -> int | None:
    if not (raw or "").strip():
        return None
    return _parse_int(raw, name=name, default=minimum, minimum=minimum, maximum=maximum)


def _parse_date(raw: str, *, name: str) -> date | None:
    text = (raw or "").strip()
    if not text:
        return None
    try:
        return date.fromisoformat(text)
    except ValueError:
        raise _InvalidQuery(f"{name} must be a valid date (YYYY-MM-DD).") from None


def _pagination(page: str, limit: str) -> tuple[int, int]:
    page_number = _parse_int(page, name="page", default=1, minimum=1)
    limit_number = _parse_int(
        limit, name="limit", default=_DEFAULT_LIMIT, minimum=1, maximum=_MAX_LIMIT
    )
    return page_number, limit_number


# ---------------------------------------------------------------------------
# Hotels / stays
# ---------------------------------------------------------------------------


@router.get("/hotels")
async def hotels(
    request: Request,
    city: str = Query(default="", max_length=80),
    check_in: str = Query(default="", alias="checkIn", max_length=32),
    check_out: str = Query(default="", alias="checkOut", max_length=32),
    guests: str = Query(default="", max_length=8),
    page: str = Query(default="1", max_length=8),
    limit: str = Query(default="20", max_length=8),
    sort: str = Query(default="rating", max_length=16),
):
    try:
        page_number, limit_number = _pagination(page, limit)
        guest_count = _parse_optional_int(guests, name="guests", minimum=1, maximum=20)
        check_in_date = _parse_date(check_in, name="checkIn")
        check_out_date = _parse_date(check_out, name="checkOut")
    except _InvalidQuery as exc:
        return error_response(request, 422, str(exc))

    nights: int | None = None
    if check_in_date and check_out_date:
        if check_out_date <= check_in_date:
            return error_response(request, 422, "checkOut must be after checkIn.")
        nights = (check_out_date - check_in_date).days

    return ok(
        list_hotels(
            city=city.strip(),
            guests=guest_count,
            nights=nights,
            sort=sort.strip().lower(),
            page=page_number,
            limit=limit_number,
        )
    )


@router.get("/hotels/{hotel_id}")
async def hotel_detail(request: Request, hotel_id: str):
    hotel = get_hotel(hotel_id)
    if hotel is None:
        return error_response(request, 404, "Hotel not found.")
    return ok(hotel)


# ---------------------------------------------------------------------------
# Tours, holiday packages and Umrah
# ---------------------------------------------------------------------------


@router.get("/tours")
async def tours(
    request: Request,
    category: str = Query(default="", max_length=24),
    country: str = Query(default="", max_length=60),
    nights: str = Query(default="", max_length=8),
    page: str = Query(default="1", max_length=8),
    limit: str = Query(default="20", max_length=8),
    sort: str = Query(default="price", max_length=16),
):
    category_value = category.strip().lower()
    if category_value in {"", "all"}:
        category_filter: str | None = None
    elif category_value in {"holiday", "umrah"}:
        category_filter = category_value
    else:
        return error_response(request, 422, "category must be holiday or umrah.")

    try:
        page_number, limit_number = _pagination(page, limit)
        night_count = _parse_optional_int(nights, name="nights", minimum=1, maximum=60)
    except _InvalidQuery as exc:
        return error_response(request, 422, str(exc))

    return ok(
        list_tours(
            category=category_filter,
            country=country.strip(),
            nights=night_count,
            sort=sort.strip().lower(),
            page=page_number,
            limit=limit_number,
        )
    )


@router.get("/tours/{tour_id}")
async def tour_detail(request: Request, tour_id: str):
    tour = get_tour(tour_id)
    if tour is None:
        return error_response(request, 404, "Tour package not found.")
    return ok(tour)


# ---------------------------------------------------------------------------
# Visa products and inquiries
# ---------------------------------------------------------------------------


class VisaInquiryRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    visa_id: str = Field(alias="visaId", min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    mobile: str = Field(min_length=7, max_length=24)
    travel_date: date | None = Field(default=None, alias="travelDate")
    travellers: int = Field(default=1, ge=1, le=20)
    message: str = Field(default="", max_length=1000)
    consent: bool

    @field_validator("visa_id", "name", "mobile", "message", mode="before")
    @classmethod
    def _strip_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("visa_id", "name")
    @classmethod
    def _require_text(cls, value: str) -> str:
        if not value:
            raise ValueError("This field cannot be blank.")
        return value

    @field_validator("email")
    @classmethod
    def _canonical_email(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("mobile")
    @classmethod
    def _normalise_mobile(cls, value: str) -> str:
        compact = re.sub(r"[\s\-()]", "", value)
        match = _BD_MOBILE_RE.fullmatch(compact)
        if match:
            return f"+880{match.group(1)}"
        if _GENERIC_PHONE_RE.fullmatch(compact):
            return compact
        raise ValueError("mobile must be a valid phone number, e.g. +8801712345678.")

    @field_validator("message", mode="before")
    @classmethod
    def _empty_message(cls, value: Any) -> Any:
        return "" if value is None else value

    @field_validator("consent")
    @classmethod
    def _require_consent(cls, value: bool) -> bool:
        if value is not True:
            raise ValueError("Consent is required to submit a visa inquiry.")
        return value


@router.post("/visa/inquiries")
async def visa_inquiry(request: Request, payload: VisaInquiryRequest):
    settings = getattr(request.app.state, "settings", None)
    if (
        settings is not None
        and getattr(settings, "mode", "mock") != "mock"
        and not bool(getattr(settings, "legal_pages_final", False))
    ):
        # PH-01 extension: visa inquiries collect contact PII; keep live intake
        # paused until Terms/Privacy are finalized (LEGAL_PAGES_FINAL=true).
        return error_response(
            request,
            503,
            "Visa inquiries are temporarily paused while our legal terms are finalised. "
            "Please check back soon.",
            error_code="LEGAL_PENDING",
        )
    if get_visa(payload.visa_id) is None:
        return error_response(request, 404, "Visa product not found.")
    receipt = record_visa_inquiry(
        visa_id=payload.visa_id,
        name=payload.name,
        email=str(payload.email),
        mobile=payload.mobile,
        travel_date=payload.travel_date.isoformat() if payload.travel_date else None,
        travellers=payload.travellers,
        message=payload.message,
    )
    return ok(receipt)


@router.get("/visa")
async def visa_products(
    request: Request,
    country: str = Query(default="", max_length=60),
    visa_type: str = Query(default="", alias="type", max_length=40),
    page: str = Query(default="1", max_length=8),
    limit: str = Query(default="20", max_length=8),
    sort: str = Query(default="price", max_length=16),
):
    try:
        page_number, limit_number = _pagination(page, limit)
    except _InvalidQuery as exc:
        return error_response(request, 422, str(exc))

    return ok(
        list_visas(
            country=country.strip(),
            visa_type=visa_type.strip(),
            sort=sort.strip().lower(),
            page=page_number,
            limit=limit_number,
        )
    )


@router.get("/visa/{visa_id}")
async def visa_detail(request: Request, visa_id: str):
    visa = get_visa(visa_id)
    if visa is None:
        return error_response(request, 404, "Visa product not found.")
    return ok(visa)
