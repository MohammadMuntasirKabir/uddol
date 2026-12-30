"""Account API: profile, my bookings and saved travellers (authenticated, mock-backed)."""

from __future__ import annotations

from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator

from ..account_store import get_account_store
from ..deps import AuthContext, require_user
from ..responses import error_response, ok

try:  # The booking store is provided by a sibling module; stay import-safe.
    from ..booking_store import get_booking_store
except ImportError:  # pragma: no cover - defensive fallback
    get_booking_store = None  # type: ignore[assignment]

router = APIRouter(prefix="/api/account", tags=["account"])

_ACCOUNT_EXTRA_KEYS = frozenset({"mobile", "phone", "address", "geo", "agency", "createdAt"})


def _strip(value: Any) -> Any:
    return value.strip() if isinstance(value, str) else value


class AccountUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    title: Literal["MR", "MRS", "MS", "DR"] | None = None
    first_name: str | None = Field(default=None, alias="firstName", min_length=1, max_length=80)
    last_name: str | None = Field(default=None, alias="lastName", min_length=1, max_length=80)
    company_name: str | None = Field(
        default=None, alias="companyName", min_length=1, max_length=160
    )
    address: str | None = Field(default=None, max_length=240)
    phone: str | None = Field(default=None, max_length=24)

    @field_validator("first_name", "last_name", "company_name", "address", "phone", mode="before")
    @classmethod
    def _clean_text(cls, value: Any) -> Any:
        return _strip(value)

    @field_validator("title", mode="before")
    @classmethod
    def _normalise_title(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().upper()
        return value


class TravellerCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    type: Literal["adult", "child", "infant"]
    title: Literal["MR", "MRS", "MS", "DR"]
    first_name: str = Field(alias="firstName", min_length=1, max_length=80)
    last_name: str = Field(alias="lastName", min_length=1, max_length=80)
    gender: Literal["M", "F", "O", "X"] | None = None
    date_of_birth: date = Field(alias="dateOfBirth")
    nationality: str | None = Field(default=None, max_length=56)
    mobile: str | None = Field(default=None, max_length=24)

    @field_validator("first_name", "last_name", "mobile", mode="before")
    @classmethod
    def _clean_text(cls, value: Any) -> Any:
        return _strip(value)

    @field_validator("type", mode="before")
    @classmethod
    def _normalise_type(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("title", "gender", mode="before")
    @classmethod
    def _normalise_code(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().upper()
        return value

    @field_validator("nationality", mode="before")
    @classmethod
    def _normalise_nationality(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned.upper() if len(cleaned) == 2 else cleaned
        return value


def _pick(*values: Any) -> Any:
    for value in values:
        if value is not None and value != "":
            return value
    return None


def _as_dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _load_profile(app: Any, email: str) -> dict[str, Any]:
    mock = getattr(app.state, "mock", None)
    getter = getattr(mock, "user_profile", None)
    profile = getter(email) if callable(getter) else None
    result = dict(profile) if isinstance(profile, dict) else {}
    result.setdefault("email", email)
    return result


def _account_data(profile: dict[str, Any]) -> dict[str, Any]:
    user = {key: value for key, value in profile.items() if key not in _ACCOUNT_EXTRA_KEYS}
    user.setdefault("accountType", "agency")
    data: dict[str, Any] = {"user": user}

    mobile = _pick(profile.get("mobile"), profile.get("phone"))
    if mobile is not None:
        data["mobile"] = mobile
    phone = _pick(profile.get("phone"))
    if phone is not None:
        data["phone"] = phone
    address = _pick(profile.get("address"))
    if address is not None:
        data["address"] = address
    geo = profile.get("geo")
    if isinstance(geo, dict) and geo:
        data["geo"] = geo
    agency = profile.get("agency")
    if isinstance(agency, dict) and agency:
        data["agency"] = agency
    created_at = profile.get("createdAt")
    if created_at is not None:
        data["createdAt"] = created_at
    return data


def _list_bookings(app: Any, email: str) -> list[dict[str, Any]]:
    if get_booking_store is None:
        return []
    store = get_booking_store(app)
    if store is None:
        return []
    lister = getattr(store, "list_for_user", None)
    if not callable(lister):
        return []
    rows = lister(email)
    if not isinstance(rows, (list, tuple)):
        return []
    return [row for row in rows if isinstance(row, dict)]


def _booking_summary(booking: dict[str, Any]) -> dict[str, Any]:
    itinerary = _as_dict(booking.get("itinerary"))
    legs = itinerary.get("legs")
    legs = legs if isinstance(legs, list) else []
    first_leg = _as_dict(legs[0]) if legs else {}
    last_leg = _as_dict(legs[-1]) if legs else {}
    departure = _as_dict(first_leg.get("departure"))
    arrival = _as_dict(last_leg.get("arrival"))
    route_src = _as_dict(booking.get("route"))

    airline = _as_dict(itinerary.get("airline")) or _as_dict(booking.get("airline"))
    if not airline:
        airline = _as_dict(first_leg.get("airline"))
    if not airline:
        segments = first_leg.get("segments")
        first_segment = _as_dict(segments[0]) if isinstance(segments, list) and segments else {}
        carrier = _pick(
            first_segment.get("carrier"),
            first_segment.get("marketingCarrier"),
            first_leg.get("carrier"),
        )
        if carrier is not None:
            airline = {"code": carrier}
    airline_code = _pick(airline.get("code"), booking.get("airlineCode"))
    airline_name = _pick(airline.get("name"), booking.get("airlineName"), airline_code)

    raw_total = booking.get("total")
    price_src = _as_dict(booking.get("price"))
    if isinstance(raw_total, dict):
        total_src = raw_total
    elif raw_total is not None:
        total_src = {"amount": raw_total}
    else:
        total_src = {}
    amount = _pick(
        total_src.get("amount"),
        total_src.get("total"),
        price_src.get("total"),
        price_src.get("amount"),
    )
    currency = _pick(total_src.get("currency"), price_src.get("currency"), booking.get("currency"))

    confirmation = _as_dict(booking.get("confirmation"))
    pnr = _pick(booking.get("pnr"), confirmation.get("pnr"))

    summary: dict[str, Any] = {
        "bookingId": _pick(booking.get("bookingId"), booking.get("booking_id"), booking.get("id"))
        or ""
    }
    if pnr is not None:
        summary["pnr"] = pnr
    summary.update(
        {
            "status": _pick(booking.get("status")) or "DRAFT",
            "route": {
                "from": _pick(
                    departure.get("airport"), departure.get("city"), route_src.get("from")
                )
                or "",
                "to": _pick(arrival.get("airport"), arrival.get("city"), route_src.get("to")) or "",
            },
            "departAt": _pick(
                departure.get("at"), first_leg.get("departAt"), booking.get("departAt")
            )
            or "",
            "airline": {"code": airline_code or "", "name": airline_name or ""},
            "total": {
                "amount": amount if amount is not None else 0,
                "currency": currency or "BDT",
            },
            "createdAt": _pick(booking.get("createdAt"), booking.get("created_at")) or "",
        }
    )
    return summary


@router.get("")
async def get_account(request: Request, user: AuthContext = Depends(require_user)):
    profile = _load_profile(request.app, user.email)
    return ok(_account_data(profile))


@router.patch("")
async def update_account(
    request: Request,
    body: AccountUpdateRequest | None = None,
    user: AuthContext = Depends(require_user),
):
    fields = body.model_dump(by_alias=True, exclude_none=True) if body is not None else {}
    mock = getattr(request.app.state, "mock", None)
    updater = getattr(mock, "update_user", None)
    if not fields:
        profile = _load_profile(request.app, user.email)
    elif callable(updater):
        updated = updater(user.email, fields)
        if updated is None:
            return error_response(request, 404, "Account not found.")
        profile = dict(updated) if isinstance(updated, dict) else {}
        profile.setdefault("email", user.email)
    else:
        # MockProvider without update_user: merge in-memory so the response is coherent.
        profile = _load_profile(request.app, user.email)
        profile.update(fields)
    return ok(_account_data(profile))


@router.get("/bookings")
async def list_my_bookings(request: Request, user: AuthContext = Depends(require_user)):
    rows = _list_bookings(request.app, user.email)
    bookings = [_booking_summary(row) for row in rows]
    return ok({"bookings": bookings, "total": len(bookings)})


@router.get("/travellers")
async def list_travellers(request: Request, user: AuthContext = Depends(require_user)):
    store = get_account_store(request.app)
    return ok({"travellers": store.list(user.email)})


@router.post("/travellers")
async def create_traveller(
    body: TravellerCreateRequest,
    request: Request,
    user: AuthContext = Depends(require_user),
):
    fields: dict[str, Any] = {
        "type": body.type,
        "title": body.title,
        "firstName": body.first_name,
        "lastName": body.last_name,
    }
    if body.gender is not None:
        fields["gender"] = body.gender
    fields["dateOfBirth"] = body.date_of_birth.isoformat()
    if body.nationality:
        fields["nationality"] = body.nationality
    if body.mobile:
        fields["mobile"] = body.mobile
    store = get_account_store(request.app)
    return ok(store.add(user.email, fields))


@router.delete("/travellers/{traveller_id}")
async def delete_traveller(
    traveller_id: str,
    request: Request,
    user: AuthContext = Depends(require_user),
):
    store = get_account_store(request.app)
    if not store.delete(user.email, traveller_id):
        return error_response(request, 404, "Traveller not found.")
    return ok({})
