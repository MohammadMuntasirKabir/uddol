"""Booking API: drafts from a search session, passengers, add-ons, payment, confirmation.

Everything is mock-backed (``sampleData: true``) and stored per-process in
:class:`~backend.app.booking_store.BookingStore`. Bookings are owned by the
authenticated user's email; foreign or unknown IDs return 404.
"""

from __future__ import annotations

import copy
import re
import secrets
import string
from datetime import date, timedelta
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from ..booking_store import (
    ACTIVE_STATUSES,
    BOOKING_HOLD_SECONDS,
    PAYMENT_TTL_SECONDS,
    get_booking_store,
    iso_utc,
    parse_iso,
    utc_now,
)
from ..deps import AuthContext, require_user
from ..responses import error_response, ok

try:  # flights_engine is provided by the search/session layer; stay import-safe.
    from ..flights_engine import get_store as get_flight_store
except ImportError:  # pragma: no cover - only while sibling modules are landing
    get_flight_store = None  # type: ignore[assignment]

router = APIRouter(prefix="/api", tags=["bookings"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_GENDERS = {"M": "M", "MALE": "M", "F": "F", "FEMALE": "F", "O": "O", "OTHER": "O", "X": "X"}
_PNR_ALPHABET = string.ascii_uppercase + string.digits

# Add-on catalogue: flat per-selection BDT prices.
_ADD_ON_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "code": "extra_baggage",
        "type": "baggage",
        "label": "Extra 15 kg checked baggage",
        "price": 1200,
        "currency": "BDT",
    },
    {
        "code": "meal",
        "type": "meal",
        "label": "In-flight meal",
        "price": 450,
        "currency": "BDT",
    },
    {
        "code": "seat",
        "type": "seat",
        "label": "Preferred seat selection",
        "price": 350,
        "currency": "BDT",
    },
    {
        "code": "insurance",
        "type": "insurance",
        "label": "Travel insurance",
        "price": 700,
        "currency": "BDT",
    },
)
_ADD_ON_BY_CODE: dict[str, dict[str, Any]] = {item["code"]: item for item in _ADD_ON_CATALOG}


# --------------------------------------------------------------------------
# Errors
# --------------------------------------------------------------------------
class _ApiError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def _fail(request: Request, exc: _ApiError):
    return error_response(request, exc.status, exc.message, error_code=exc.code)


# --------------------------------------------------------------------------
# Request models
# --------------------------------------------------------------------------
class PassengerIn(BaseModel):
    model_config = ConfigDict(extra="allow")

    type: Literal["adult", "child", "infant"]
    title: Literal["MR", "MRS", "MS", "DR"]
    firstName: str = Field(min_length=1, max_length=80)
    lastName: str = Field(min_length=1, max_length=80)
    gender: Literal["M", "F", "O", "X"] | None = None
    dateOfBirth: date
    nationality: str = Field(default="BD", pattern=r"^[A-Z]{2}$")
    mobile: str | None = Field(default=None, max_length=24)
    passport: dict[str, Any] | None = None
    frequentFlyer: dict[str, Any] | str | None = None
    meal: str | None = Field(default=None, max_length=80)
    wheelchair: bool | None = None
    seatPreference: str | None = Field(default=None, max_length=16)

    @field_validator("type", mode="before")
    @classmethod
    def _normalise_type(cls, value: Any) -> Any:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("title", mode="before")
    @classmethod
    def _normalise_title(cls, value: Any) -> Any:
        return value.strip().upper() if isinstance(value, str) else value

    @field_validator("firstName", "lastName", mode="before")
    @classmethod
    def _clean_name(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned:
                raise ValueError("must not be blank.")
            return cleaned
        return value

    @field_validator("gender", mode="before")
    @classmethod
    def _normalise_gender(cls, value: Any) -> Any:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip().upper()
            if not cleaned:
                return None
            mapped = _GENDERS.get(cleaned)
            if mapped is None:
                raise ValueError("must be M, F, O or X.")
            return mapped
        return value

    @field_validator("nationality", mode="before")
    @classmethod
    def _normalise_nationality(cls, value: Any) -> Any:
        if value is None:
            return "BD"
        if isinstance(value, str):
            cleaned = value.strip().upper()
            return cleaned or "BD"
        return value

    @field_validator("dateOfBirth", mode="before")
    @classmethod
    def _normalise_date_of_birth(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", cleaned):
                raise ValueError("must be a valid date (YYYY-MM-DD).")
            try:
                return date.fromisoformat(cleaned)
            except ValueError as exc:
                raise ValueError("must be a valid date (YYYY-MM-DD).") from exc
        return value


class BookingLeg(BaseModel):
    model_config = ConfigDict(extra="ignore")

    legIndex: int = Field(default=0, ge=0, le=10)
    itineraryId: str = Field(min_length=1, max_length=128)
    fareId: str | None = Field(default=None, max_length=128)

    @field_validator("itineraryId", mode="before")
    @classmethod
    def _required_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned:
                raise ValueError("must not be blank.")
            return cleaned
        return value

    @field_validator("fareId", mode="before")
    @classmethod
    def _optional_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value


class BookingCreateRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    searchId: str = Field(min_length=1, max_length=128)
    itineraryId: str | None = Field(default=None, max_length=128)
    fareId: str | None = Field(default=None, max_length=128)
    returnItineraryId: str | None = Field(default=None, max_length=128)
    returnFareId: str | None = Field(default=None, max_length=128)
    legs: list[BookingLeg] | None = None
    passengers: list[PassengerIn] | None = Field(default=None, max_length=9)
    contact: dict[str, Any] | None = None
    addOns: list[str] | None = Field(default=None, max_length=40)
    idempotencyKey: str | None = Field(default=None, max_length=128)

    @field_validator("searchId", "itineraryId", mode="before")
    @classmethod
    def _required_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned:
                raise ValueError("must not be blank.")
            return cleaned
        return value

    @field_validator("fareId", "returnItineraryId", "returnFareId", "idempotencyKey", mode="before")
    @classmethod
    def _optional_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value

    @model_validator(mode="after")
    def _validate_legs(self) -> BookingCreateRequest:
        legs = self.legs or []
        if len(legs) > 1:
            raise ValueError("Multi-city booking is not supported yet.")
        if self.itineraryId is None and not legs:
            raise ValueError("itineraryId is required.")
        if self.returnFareId and not self.returnItineraryId:
            raise ValueError("returnItineraryId is required when returnFareId is provided.")
        return self

    def resolve_itinerary(self) -> tuple[str, str | None]:
        """Return the (itineraryId, fareId) pair from either body shape."""
        if self.legs:
            leg = self.legs[0]
            return leg.itineraryId, leg.fareId or self.fareId
        return str(self.itineraryId or ""), self.fareId


class BookingPatchRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    contact: dict[str, Any] | None = None
    fareId: str | None = Field(default=None, max_length=128)
    addOns: list[str] | None = Field(default=None, max_length=40)

    @field_validator("fareId", mode="before")
    @classmethod
    def _optional_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value


class PassengersRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    passengers: list[PassengerIn] = Field(max_length=9)


class AddOnSelection(BaseModel):
    model_config = ConfigDict(extra="ignore")

    code: str = Field(min_length=1, max_length=64)
    passengerIndex: int | None = Field(default=None, ge=0, le=8)

    @field_validator("code", mode="before")
    @classmethod
    def _normalise_code(cls, value: Any) -> Any:
        return value.strip().lower() if isinstance(value, str) else value


class AddOnsPutRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    selections: list[AddOnSelection] = Field(default_factory=list, max_length=40)


class PaymentRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    method: Literal["card", "bkash", "nagad", "rocket", "bank", "emi"]

    @field_validator("method", mode="before")
    @classmethod
    def _normalise_method(cls, value: Any) -> Any:
        return value.strip().lower() if isinstance(value, str) else value


class CancelRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    reason: str | None = Field(default=None, max_length=240)


# --------------------------------------------------------------------------
# Small helpers
# --------------------------------------------------------------------------
def _owner_email(user: Any) -> str:
    email = getattr(user, "email", None)
    if email is None and isinstance(user, dict):
        email = user.get("email")
    return str(email or "").strip().lower()


def _to_number(value: Any, default: float | None = 0.0) -> float | None:
    if isinstance(value, bool) or value is None:
        return default
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        try:
            return float(value.strip().replace(",", ""))
        except ValueError:
            return default
    return default


def _first_number(source: dict[str, Any], keys: tuple[str, ...]) -> float | None:
    for key in keys:
        if key in source and source[key] is not None:
            value = _to_number(source[key], None)
            if value is not None:
                return value
    return None


def _round_money(value: float) -> int | float:
    rounded = round(float(value) + 0.0, 2)
    return int(rounded) if rounded.is_integer() else rounded


def _money_amount(value: Any, currency: str) -> tuple[float | None, str]:
    if isinstance(value, dict):
        amount = _to_number(value.get("amount", value.get("total", value.get("value"))), None)
        cur = value.get("currency")
        return amount, (
            str(cur).strip().upper() if isinstance(cur, str) and cur.strip() else currency
        )
    return _to_number(value, None), currency


def _flight_store(app: Any) -> Any:
    if get_flight_store is None:
        return None
    try:
        return get_flight_store(app)
    except TypeError:  # pragma: no cover - tolerate a zero-arg accessor
        return get_flight_store()


def _collect_itineraries(container: Any) -> list[dict[str, Any]]:
    """Collect itinerary dicts from a session/results object (flat, multi-leg, return)."""
    if not isinstance(container, dict):
        return []
    found: list[dict[str, Any]] = []

    def extend_list(items: Any) -> None:
        if isinstance(items, list):
            found.extend(item for item in items if isinstance(item, dict))

    extend_list(container.get("itineraries"))
    extend_list(container.get("return_itineraries"))
    legs = container.get("legs")
    if isinstance(legs, list):
        for leg in legs:
            if isinstance(leg, dict):
                extend_list(leg.get("itineraries"))
                extend_list(leg.get("return_itineraries"))
    return found


def _collect_return_itineraries(container: Any) -> list[dict[str, Any]]:
    """Collect return-leg itinerary dicts from a session/results container."""
    if not isinstance(container, dict):
        return []
    found: list[dict[str, Any]] = []

    def extend_list(items: Any) -> None:
        if isinstance(items, list):
            found.extend(item for item in items if isinstance(item, dict))

    extend_list(container.get("return_itineraries"))
    extend_list(container.get("returnItineraries"))
    legs = container.get("legs")
    if isinstance(legs, list):
        for leg in legs:
            if isinstance(leg, dict):
                extend_list(leg.get("return_itineraries"))
                extend_list(leg.get("returnItineraries"))
    return found


def _session_trip_type(session: dict[str, Any]) -> str:
    sources = (session.get("criteria"), session.get("query"), session)
    for source in sources:
        if isinstance(source, dict):
            value = source.get("tripType")
            if isinstance(value, str) and value.strip():
                return value.strip().lower()
    return ""


def _load_session(request: Request, search_id: str) -> dict[str, Any]:
    store = _flight_store(request.app)
    if store is None:
        raise _ApiError(501, "CAPABILITY_UNAVAILABLE", "Flight search sessions are not available.")
    session = store.get(search_id)
    if not isinstance(session, dict):
        raise _ApiError(410, "SEARCH_EXPIRED", "This search has expired. Please search again.")
    if session.get("expired") is True or session.get("status") == "expired":
        raise _ApiError(410, "SEARCH_EXPIRED", "This search has expired. Please search again.")
    expires = parse_iso(session.get("expiresAt"))
    if expires is not None and expires <= utc_now():
        raise _ApiError(410, "SEARCH_EXPIRED", "This search has expired. Please search again.")
    return session


def _load_itinerary(
    request: Request, search_id: str, itinerary_id: str
) -> tuple[dict[str, Any], dict[str, Any]]:
    session = _load_session(request, search_id)
    candidates = _collect_itineraries(session)
    results = session.get("results")
    if isinstance(results, dict):
        candidates.extend(_collect_itineraries(results))
    elif isinstance(results, list):
        candidates.extend(item for item in results if isinstance(item, dict))
    wanted = str(itinerary_id)
    for itinerary in candidates:
        ident = itinerary.get("id")
        if ident is None:
            ident = itinerary.get("itineraryId")
        if ident is not None and str(ident) == wanted:
            return session, itinerary
    raise _ApiError(404, "NOT_FOUND", "Itinerary not found in this search.")


def _load_return_itinerary(session: dict[str, Any], return_itinerary_id: str) -> dict[str, Any]:
    candidates = _collect_return_itineraries(session)
    results = session.get("results")
    if isinstance(results, dict):
        candidates.extend(_collect_return_itineraries(results))
    if not candidates and _session_trip_type(session) == "round_trip":
        # Tolerate session shapes that expose the return leg as the second entry
        # of a legs array rather than a top-level return_itineraries list.
        for container in (session, results):
            if not isinstance(container, dict):
                continue
            legs = container.get("legs")
            if not isinstance(legs, list) or len(legs) < 2:
                continue
            second = legs[1]
            if isinstance(second, dict):
                items = second.get("itineraries")
                if isinstance(items, list):
                    candidates.extend(item for item in items if isinstance(item, dict))
    if not candidates:
        if _session_trip_type(session) == "round_trip":
            message = "No return itineraries are available for this search."
        else:
            message = "Return itinerary is only available for round-trip searches."
        raise _ApiError(422, "VALIDATION_FAILED", message)
    wanted = str(return_itinerary_id)
    for itinerary in candidates:
        ident = itinerary.get("id")
        if ident is None:
            ident = itinerary.get("itineraryId")
        if ident is not None and str(ident) == wanted:
            return itinerary
    raise _ApiError(422, "VALIDATION_FAILED", "Return itinerary not found in this search.")


def _session_counts(session: dict[str, Any]) -> dict[str, int]:
    criteria = session.get("criteria")
    query = session.get("query")
    sources = [src for src in (criteria, query, session) if isinstance(src, dict)]

    def pick(*names: str) -> int | None:
        for source in sources:
            for name in names:
                if name in source and source[name] is not None:
                    number = _to_number(source[name], None)
                    if number is not None and number >= 0:
                        return int(number)
        return None

    adults = pick("adults", "adult")
    children = pick("children", "child")
    infants = pick("infants", "infant")
    return {
        "adults": 1 if adults is None else adults,
        "children": 0 if children is None else children,
        "infants": 0 if infants is None else infants,
    }


def _passenger_type(passenger: Any) -> str:
    raw = passenger.get("type") if isinstance(passenger, dict) else getattr(passenger, "type", None)
    value = str(raw or "").strip().lower()
    return value if value in {"adult", "child", "infant"} else ""


def _describe_counts(counts: dict[str, int]) -> str:
    labels = (
        ("adults", "adult", "adults"),
        ("children", "child", "children"),
        ("infants", "infant", "infants"),
    )
    parts = []
    for key, singular, plural in labels:
        count = int(counts.get(key, 0) or 0)
        parts.append(f"{count} {singular if count == 1 else plural}")
    return ", ".join(parts)


def _check_pax_count(counts: dict[str, int], passengers: list[Any]) -> None:
    expected_counts = {
        key: max(0, int(counts.get(key, 0) or 0)) for key in ("adults", "children", "infants")
    }
    expected = sum(expected_counts.values())
    if len(passengers) != expected:
        noun = "traveller" if expected == 1 else "travellers"
        raise _ApiError(
            422,
            "VALIDATION_FAILED",
            f"Passenger count must match the search ({expected} {noun}).",
        )
    actual = {"adults": 0, "children": 0, "infants": 0}
    type_keys = {"adult": "adults", "child": "children", "infant": "infants"}
    for passenger in passengers:
        bucket = type_keys.get(_passenger_type(passenger))
        if bucket is not None:
            actual[bucket] += 1
    if actual != expected_counts:
        raise _ApiError(
            422,
            "VALIDATION_FAILED",
            f"Passenger types must match the search ({_describe_counts(expected_counts)}).",
        )


def _clean_contact(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict):
        return {}
    contact = copy.deepcopy(value)
    email = contact.get("email")
    if isinstance(email, str):
        cleaned = email.strip().lower()
        if cleaned and not _EMAIL_RE.fullmatch(cleaned):
            raise _ApiError(
                422, "VALIDATION_FAILED", "contact.email must be a valid email address."
            )
        contact["email"] = cleaned
    mobile = contact.get("mobile")
    if isinstance(mobile, str):
        contact["mobile"] = mobile.strip()
    return contact


# --------------------------------------------------------------------------
# Fare selection & pricing
# --------------------------------------------------------------------------
def _iter_families(itinerary: dict[str, Any]) -> list[dict[str, Any]]:
    families = itinerary.get("fareFamilies")
    if not isinstance(families, list):
        return []
    return [family for family in families if isinstance(family, dict)]


def _family_id(family: dict[str, Any]) -> str:
    for key in ("fareId", "id", "code"):
        value = family.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return ""


def _family_name(family: dict[str, Any]) -> str:
    for key in ("fareName", "brandName", "name"):
        value = family.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return ""


def _select_fare(itinerary: dict[str, Any], requested_fare_id: str | None) -> dict[str, Any] | None:
    families = _iter_families(itinerary)
    if requested_fare_id:
        if families:
            for family in families:
                if requested_fare_id in (_family_id(family), _family_name(family)):
                    return family
            raise _ApiError(422, "VALIDATION_FAILED", "Unknown fare for this itinerary.")
        return None
    if not families:
        return None
    for family in families:
        if (
            family.get("isPrimary")
            or family.get("primary")
            or family.get("isDefault")
            or family.get("default")
        ):
            return family
    current_id = itinerary.get("fareId") if isinstance(itinerary.get("fareId"), str) else ""
    current_name = itinerary.get("fareName") if isinstance(itinerary.get("fareName"), str) else ""
    for family in families:
        if current_id and _family_id(family) == current_id:
            return family
        if current_name and _family_name(family) == current_name:
            return family
    return families[0]


def _resolve_fare_labels(
    itinerary: dict[str, Any], family: dict[str, Any] | None, requested: str | None
) -> tuple[str, str]:
    it_fare_id = itinerary.get("fareId") if isinstance(itinerary.get("fareId"), str) else ""
    it_fare_name = itinerary.get("fareName") if isinstance(itinerary.get("fareName"), str) else ""
    if family is not None:
        fare_id = _family_id(family) or requested or it_fare_id or "standard"
        brand = family.get("brandName")
        brand_name = brand.strip() if isinstance(brand, str) and brand.strip() else ""
        fare_name = brand_name or _family_name(family) or it_fare_name or fare_id
        return fare_id, fare_name
    fare_id = requested or it_fare_id or "standard"
    return fare_id, it_fare_name or fare_id


def _fare_data(itinerary: dict[str, Any], family: dict[str, Any] | None) -> dict[str, Any]:
    if family is not None:
        return dict(family)
    return itinerary


def _fare_currency(fare: dict[str, Any], itinerary: dict[str, Any]) -> str:
    for source in (fare, itinerary):
        if not isinstance(source, dict):
            continue
        for key in ("totalPrice", "price"):
            value = source.get(key)
            if isinstance(value, dict):
                cur = value.get("currency")
                if isinstance(cur, str) and cur.strip():
                    return cur.strip().upper()
        cur = source.get("currency")
        if isinstance(cur, str) and cur.strip():
            return cur.strip().upper()
    return "BDT"


def _breakdown_mapping(breakdown: Any) -> dict[str, Any] | None:
    if isinstance(breakdown, dict):
        return breakdown
    if isinstance(breakdown, list):
        pax_keys = {
            "ADT": "adults",
            "ADULT": "adults",
            "ADULTS": "adults",
            "CHD": "children",
            "CHILD": "children",
            "CHILDREN": "children",
            "INF": "infants",
            "INFANT": "infants",
            "INFANTS": "infants",
        }
        mapped: dict[str, Any] = {}
        for row in breakdown:
            if not isinstance(row, dict):
                continue
            key = pax_keys.get(str(row.get("paxType") or row.get("type") or "").upper())
            if key:
                mapped[key] = row
        return mapped or None
    return None


def _fare_party_amounts(
    fare: dict[str, Any], counts: dict[str, int], currency: str
) -> tuple[float, float, str]:
    """Return (base, tax, currency) for the whole party, from the fare breakdown."""
    breakdown = _breakdown_mapping(fare.get("fareBreakdown"))
    if breakdown is None:
        breakdown = _breakdown_mapping(fare.get("breakdown"))

    party_total: float | None = None
    party_tax = 0.0
    resolved_currency = currency

    if breakdown:
        total_sum = 0.0
        tax_sum = 0.0
        seen = False
        valid = True
        aliases = (
            ("adults", ("adults", "adult", "ADT")),
            ("children", ("children", "child", "CHD")),
            ("infants", ("infants", "infant", "INF")),
        )
        for plural, keys in aliases:
            count = int(counts.get(plural, 0) or 0)
            bucket: Any = None
            for key in keys:
                if key in breakdown:
                    bucket = breakdown[key]
                    break
            if bucket is None:
                if count:
                    valid = False
                    break
                continue
            if isinstance(bucket, (int, float)) and not isinstance(bucket, bool):
                if count:
                    total_sum += float(bucket) * count
                    seen = True
                continue
            if not isinstance(bucket, dict):
                if count:
                    valid = False
                    break
                continue
            if count == 0 and not bucket:
                continue
            bucket_count = _to_number(bucket.get("count"), float(count))
            if bucket_count is None:
                bucket_count = float(count)
            subtotal = _first_number(
                bucket, ("subtotal", "subTotal", "subtotalAmount", "totalAmount")
            )
            unit = _first_number(
                bucket,
                (
                    "unit",
                    "unitPrice",
                    "unitFare",
                    "perPax",
                    "perPassenger",
                    "base",
                    "fare",
                    "price",
                ),
            )
            inclusive = _first_number(bucket, ("total", "totalPrice", "amount"))
            tax_total = _first_number(bucket, ("taxTotal", "taxSubtotal", "totalTax", "taxesTotal"))
            tax_unit = _first_number(bucket, ("tax", "taxes", "taxPerPax", "taxPerUnit"))
            if subtotal is None:
                if unit is not None:
                    subtotal = unit * bucket_count
                elif inclusive is not None:
                    subtotal = inclusive * bucket_count
                else:
                    if count:
                        valid = False
                        break
                    continue
            if tax_total is not None:
                tax_amount = tax_total
            elif tax_unit is not None:
                tax_amount = tax_unit * bucket_count
            else:
                tax_amount = 0.0
            total_sum += subtotal
            tax_sum += tax_amount
            seen = True
        if valid and seen:
            party_total = total_sum
            party_tax = tax_sum

    if party_total is None:
        total_amt, resolved_currency = _money_amount(fare.get("totalPrice"), resolved_currency)
        if total_amt is None:
            total_amt, resolved_currency = _money_amount(fare.get("total"), resolved_currency)
        if total_amt is not None:
            party_total = total_amt
        else:
            unit_amt, resolved_currency = _money_amount(fare.get("price"), resolved_currency)
            if unit_amt is None:
                unit_amt, resolved_currency = _money_amount(fare.get("amount"), resolved_currency)
            pax_total = sum(
                int(counts.get(key, 0) or 0) for key in ("adults", "children", "infants")
            )
            party_total = (unit_amt * (pax_total or 1)) if unit_amt is not None else 0.0

    if party_tax < 0 or party_tax > party_total:
        party_tax = 0.0
    base = party_total - party_tax
    return base, party_tax, resolved_currency


def _build_addons(
    selections: list[Any], passengers: list[Any]
) -> tuple[list[dict[str, Any]], float]:
    addons: list[dict[str, Any]] = []
    total = 0.0
    seen: set[tuple[str, int | None]] = set()
    for selection in selections:
        if isinstance(selection, str):
            code = selection.strip().lower()
            passenger_index: int | None = None
        elif isinstance(selection, dict):
            code = str(selection.get("code") or "").strip().lower()
            passenger_index = selection.get("passengerIndex")
        else:
            code = str(getattr(selection, "code", "") or "").strip().lower()
            passenger_index = getattr(selection, "passengerIndex", None)
        item = _ADD_ON_BY_CODE.get(code)
        if item is None:
            raise _ApiError(422, "VALIDATION_FAILED", f"Unknown add-on code: {code or '(empty)'}.")
        if passenger_index is not None:
            if (
                isinstance(passenger_index, bool)
                or not isinstance(passenger_index, int)
                or passenger_index < 0
            ):
                raise _ApiError(
                    422, "VALIDATION_FAILED", "passengerIndex must be a non-negative whole number."
                )
            if passengers and passenger_index >= len(passengers):
                raise _ApiError(
                    422,
                    "VALIDATION_FAILED",
                    "passengerIndex is out of range for the passenger list.",
                )
        dedupe_key = (code, passenger_index)
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)
        addons.append(
            {
                "code": item["code"],
                "type": item["type"],
                "label": item["label"],
                "price": item["price"],
                "currency": item["currency"],
            }
        )
        total += float(item["price"])
    return addons, total


def _addons_total(booking: dict[str, Any]) -> float:
    total = 0.0
    for item in booking.get("addOns") or []:
        if isinstance(item, dict):
            total += float(_to_number(item.get("price"), 0.0) or 0.0)
    return total


def _compose_price(meta: dict[str, Any], addons_total: float) -> dict[str, Any]:
    base = float(_to_number(meta.get("fareBase"), 0.0) or 0.0)
    tax = float(_to_number(meta.get("fareTax"), 0.0) or 0.0)
    fees = 0.0
    discount = 0.0
    addons = float(addons_total)
    total = base + tax + addons + fees - discount
    return {
        "base": _round_money(base),
        "tax": _round_money(tax),
        "addOns": _round_money(addons),
        "fees": 0,
        "discount": 0,
        "total": _round_money(total),
        "currency": str(meta.get("currency") or "BDT"),
    }


def _refresh_price(booking: dict[str, Any], meta: dict[str, Any]) -> None:
    booking["price"] = _compose_price(meta, _addons_total(booking))


# --------------------------------------------------------------------------
# Booking helpers
# --------------------------------------------------------------------------
def _dump_passengers(passengers: list[PassengerIn]) -> list[dict[str, Any]]:
    return [passenger.model_dump(mode="json", exclude_none=True) for passenger in passengers]


def _ensure_legs(snapshot: dict[str, Any]) -> None:
    """Derive a legs list from a flat itinerary so the snapshot matches the DTO."""
    legs = snapshot.get("legs")
    if isinstance(legs, list) and legs:
        return
    departure = snapshot.get("departure")
    arrival = snapshot.get("arrival")
    if isinstance(departure, dict) and isinstance(arrival, dict) and (departure or arrival):
        snapshot["legs"] = [
            {
                "departure": copy.deepcopy(departure),
                "arrival": copy.deepcopy(arrival),
                "segments": copy.deepcopy(snapshot.get("segments") or []),
                "durationMinutes": snapshot.get("durationMinutes"),
                "stops": snapshot.get("stops", 0),
                "stopAirports": copy.deepcopy(snapshot.get("stopAirports") or []),
            }
        ]


def _itinerary_snapshot(
    itinerary: dict[str, Any],
    fare: dict[str, Any],
    fare_id: str,
    fare_name: str,
) -> dict[str, Any]:
    snapshot = copy.deepcopy(itinerary)
    if isinstance(fare, dict):
        for key in (
            "price",
            "totalPrice",
            "fareBreakdown",
            "refundable",
            "baggageKg",
            "baggage",
            "cabin",
            "brandName",
            "bookingCode",
            "fareBasis",
            "changeable",
            "rules",
        ):
            if key not in fare:
                continue
            value = fare[key]
            if value is None:
                continue
            if isinstance(value, (str, dict, list)) and len(value) == 0:
                continue
            snapshot[key] = copy.deepcopy(value)
        brand = fare.get("brandName")
        if isinstance(brand, str) and brand.strip():
            brand_name = brand.strip()
            fare_name = brand_name
            snapshot["brandName"] = brand_name
        baggage = fare.get("baggage")
        if isinstance(baggage, dict):
            checked = baggage.get("checkedKg")
            if isinstance(checked, (int, float)) and not isinstance(checked, bool):
                snapshot["baggageKg"] = checked
        elif fare.get("baggageKg") is not None:
            checked = _to_number(fare.get("baggageKg"), None)
            if checked is not None:
                snapshot["baggageKg"] = checked
    snapshot["fareId"] = fare_id
    snapshot["fareName"] = fare_name
    _ensure_legs(snapshot)
    return snapshot


def _itinerary_route(itinerary: dict[str, Any]) -> dict[str, str]:
    departure: dict[str, Any] = {}
    arrival: dict[str, Any] = {}
    depart_at = ""
    legs = itinerary.get("legs")
    if isinstance(legs, list) and legs:
        first = legs[0] if isinstance(legs[0], dict) else {}
        last = legs[-1] if isinstance(legs[-1], dict) else {}
        if isinstance(first.get("departure"), dict):
            departure = first["departure"]
        if isinstance(last.get("arrival"), dict):
            arrival = last["arrival"]
        first_segments = first.get("segments")
        if not departure and isinstance(first_segments, list) and first_segments:
            segment = first_segments[0] if isinstance(first_segments[0], dict) else {}
            departure = {"airport": segment.get("from"), "at": segment.get("departAt")}
            depart_at = str(segment.get("departAt") or "")
        last_segments = last.get("segments")
        if not arrival and isinstance(last_segments, list) and last_segments:
            segment = last_segments[-1] if isinstance(last_segments[-1], dict) else {}
            arrival = {"airport": segment.get("to"), "at": segment.get("arriveAt")}
    if not departure and isinstance(itinerary.get("departure"), dict):
        departure = itinerary["departure"]
    if not arrival and isinstance(itinerary.get("arrival"), dict):
        arrival = itinerary["arrival"]
    origin = departure.get("airport") or departure.get("code") or departure.get("city") or ""
    destination = arrival.get("airport") or arrival.get("code") or arrival.get("city") or ""
    at = (
        depart_at
        or departure.get("at")
        or departure.get("departAt")
        or itinerary.get("departAt")
        or ""
    )
    return {"from": str(origin), "to": str(destination), "departAt": str(at)}


def _booking_summary(booking: dict[str, Any]) -> dict[str, Any]:
    itinerary = booking.get("itinerary") if isinstance(booking.get("itinerary"), dict) else {}
    route = _itinerary_route(itinerary)
    airline = itinerary.get("airline") if isinstance(itinerary.get("airline"), dict) else {}
    price = booking.get("price") if isinstance(booking.get("price"), dict) else {}
    airline_code = str(airline.get("code") or "")
    summary: dict[str, Any] = {
        "bookingId": booking.get("bookingId") or "",
        "status": booking.get("status") or "DRAFT",
        "searchId": booking.get("searchId") or "",
        "route": {"from": route["from"], "to": route["to"]},
        "departAt": route["departAt"],
        "airline": {
            "code": airline_code,
            "name": str(airline.get("name") or airline_code),
        },
        "total": {
            "amount": price.get("total", 0),
            "currency": price.get("currency") or "BDT",
        },
        "passengerCount": len(booking.get("passengers") or []),
        "holdExpiresAt": booking.get("holdExpiresAt"),
        "createdAt": booking.get("createdAt") or "",
        "updatedAt": booking.get("updatedAt") or "",
    }
    confirmation = booking.get("confirmation")
    if isinstance(confirmation, dict) and confirmation.get("pnr"):
        summary["pnr"] = confirmation["pnr"]
    return summary


def _load_booking(
    request: Request, user: Any, booking_id: str, *, mutation: bool = False
) -> tuple[dict[str, Any], dict[str, Any], Any]:
    store = get_booking_store(request.app)
    booking = store.get(booking_id, _owner_email(user))
    if booking is None:
        raise _ApiError(404, "NOT_FOUND", "Booking not found.")
    meta = store.context(booking_id)
    if not isinstance(meta, dict):
        meta = {}
    if mutation:
        status = booking.get("status")
        if status == "EXPIRED":
            raise _ApiError(
                410, "HOLD_EXPIRED", "This booking hold has expired. Please search again."
            )
        if status not in ACTIVE_STATUSES:
            raise _ApiError(409, "CONFLICT", "This booking can no longer be changed.")
    return booking, meta, store


def _new_booking_id() -> str:
    return f"bkg_{secrets.token_hex(8)}"


def _generate_pnr(store: Any) -> str:
    for _ in range(20):
        candidate = "UD" + "".join(secrets.choice(_PNR_ALPHABET) for _ in range(6))
        if not store.pnr_exists(candidate):
            return candidate
    return "UD" + "".join(secrets.choice(_PNR_ALPHABET) for _ in range(6))


# --------------------------------------------------------------------------
# Routes
# --------------------------------------------------------------------------
@router.post("/bookings")
async def create_booking(
    request: Request,
    body: BookingCreateRequest,
    user: AuthContext = Depends(require_user),
):
    store = get_booking_store(request.app)
    email = _owner_email(user)
    idempotency_key = body.idempotencyKey
    if idempotency_key:
        existing = store.find_idempotent(email, idempotency_key)
        if existing is not None:
            return ok(existing)
    try:
        itinerary_id, requested_fare_id = body.resolve_itinerary()
        session, itinerary = _load_itinerary(request, body.searchId, itinerary_id)
        counts = _session_counts(session)
        family = _select_fare(itinerary, requested_fare_id)
        fare = _fare_data(itinerary, family)
        fare_id, fare_name = _resolve_fare_labels(itinerary, family, requested_fare_id)
        base, tax, currency = _fare_party_amounts(fare, counts, _fare_currency(fare, itinerary))

        return_snapshot: dict[str, Any] | None = None
        return_fare_id: str | None = None
        return_base = 0.0
        return_tax = 0.0
        return_currency = currency
        if body.returnItineraryId:
            return_itinerary = _load_return_itinerary(session, body.returnItineraryId)
            return_family = _select_fare(return_itinerary, body.returnFareId)
            return_fare = _fare_data(return_itinerary, return_family)
            return_fare_id, return_fare_name = _resolve_fare_labels(
                return_itinerary, return_family, body.returnFareId
            )
            return_base, return_tax, return_currency = _fare_party_amounts(
                return_fare, counts, _fare_currency(return_fare, return_itinerary)
            )
            return_snapshot = _itinerary_snapshot(
                return_itinerary, return_fare, return_fare_id, return_fare_name
            )

        passengers = body.passengers or []
        if passengers:
            _check_pax_count(counts, passengers)
        contact = _clean_contact(body.contact)
        selections: list[Any] = [{"code": code} for code in (body.addOns or [])]
        addons, addons_total = _build_addons(selections, passengers)
        now = utc_now()
        hold_expires = now + timedelta(seconds=BOOKING_HOLD_SECONDS)
        context: dict[str, Any] = {
            "paxCounts": counts,
            "fareBase": base + return_base,
            "fareTax": tax + return_tax,
            "outboundFareBase": base,
            "outboundFareTax": tax,
            "currency": currency or return_currency,
            "searchId": body.searchId,
        }
        if return_snapshot is not None:
            context["returnFareBase"] = return_base
            context["returnFareTax"] = return_tax
            context["returnCurrency"] = return_currency
        booking: dict[str, Any] = {
            "bookingId": _new_booking_id(),
            "status": "DRAFT",
            "searchId": body.searchId,
            "itinerary": _itinerary_snapshot(itinerary, fare, fare_id, fare_name),
            "passengers": _dump_passengers(passengers),
            "contact": contact,
            "addOns": addons,
            "price": _compose_price(context, addons_total),
            "holdExpiresAt": hold_expires.isoformat(),
            "expiresAt": hold_expires.isoformat(),
            "createdAt": now.isoformat(),
            "updatedAt": now.isoformat(),
            "sampleData": True,
        }
        if return_snapshot is not None:
            booking["returnItinerary"] = return_snapshot
            booking["returnFareId"] = return_fare_id
        stored = store.create(booking, email, idempotency_key=idempotency_key, context=context)
    except _ApiError as exc:
        return _fail(request, exc)
    return ok(stored)


@router.get("/bookings")
async def list_bookings(
    request: Request,
    user: AuthContext = Depends(require_user),
):
    store = get_booking_store(request.app)
    rows = store.list_for_user(_owner_email(user))
    summaries = [_booking_summary(row) for row in rows if isinstance(row, dict)]
    return ok({"bookings": summaries, "total": len(summaries)})


@router.get("/bookings/{booking_id}")
async def get_booking(
    booking_id: str,
    request: Request,
    user: AuthContext = Depends(require_user),
):
    try:
        booking, _, _ = _load_booking(request, user, booking_id)
    except _ApiError as exc:
        return _fail(request, exc)
    return ok(booking)


@router.patch("/bookings/{booking_id}")
async def patch_booking(
    booking_id: str,
    request: Request,
    body: BookingPatchRequest,
    user: AuthContext = Depends(require_user),
):
    try:
        booking, meta, store = _load_booking(request, user, booking_id, mutation=True)
        provided = body.model_fields_set
        if "contact" in provided and body.contact is not None:
            booking["contact"] = _clean_contact(body.contact)
        if "fareId" in provided and body.fareId:
            itinerary = (
                booking.get("itinerary") if isinstance(booking.get("itinerary"), dict) else {}
            )
            current_fare_id = itinerary.get("fareId")
            if body.fareId != current_fare_id:
                family = _select_fare(itinerary, body.fareId)
                fare = _fare_data(itinerary, family)
                fare_id, fare_name = _resolve_fare_labels(itinerary, family, body.fareId)
                counts = meta.get("paxCounts")
                if not isinstance(counts, dict):
                    counts = {"adults": 1, "children": 0, "infants": 0}
                base, tax, currency = _fare_party_amounts(
                    fare, counts, _fare_currency(fare, itinerary)
                )
                return_base = float(_to_number(meta.get("returnFareBase"), 0.0) or 0.0)
                return_tax = float(_to_number(meta.get("returnFareTax"), 0.0) or 0.0)
                meta["outboundFareBase"] = base
                meta["outboundFareTax"] = tax
                meta["fareBase"] = base + return_base
                meta["fareTax"] = tax + return_tax
                meta["currency"] = currency
                booking["itinerary"] = _itinerary_snapshot(itinerary, fare, fare_id, fare_name)
        if "addOns" in provided and body.addOns is not None:
            selections = [{"code": code} for code in body.addOns]
            addons, _total = _build_addons(selections, booking.get("passengers") or [])
            booking["addOns"] = addons
        _refresh_price(booking, meta)
        booking["updatedAt"] = iso_utc()
        store.save(booking)
    except _ApiError as exc:
        return _fail(request, exc)
    return ok(booking)


@router.post("/bookings/{booking_id}/passengers")
async def replace_passengers(
    booking_id: str,
    request: Request,
    body: PassengersRequest,
    user: AuthContext = Depends(require_user),
):
    try:
        booking, meta, store = _load_booking(request, user, booking_id, mutation=True)
        counts = meta.get("paxCounts")
        if not isinstance(counts, dict):
            counts = {"adults": 1, "children": 0, "infants": 0}
        _check_pax_count(counts, body.passengers)
        booking["passengers"] = _dump_passengers(body.passengers)
        _refresh_price(booking, meta)
        booking["updatedAt"] = iso_utc()
        store.save(booking)
    except _ApiError as exc:
        return _fail(request, exc)
    return ok({"passengers": booking["passengers"], "price": booking["price"]})


@router.get("/bookings/{booking_id}/add-ons")
async def get_add_ons(
    booking_id: str,
    request: Request,
    user: AuthContext = Depends(require_user),
):
    try:
        _load_booking(request, user, booking_id)
    except _ApiError as exc:
        return _fail(request, exc)
    return ok({"items": [dict(item) for item in _ADD_ON_CATALOG], "currency": "BDT"})


@router.put("/bookings/{booking_id}/add-ons")
async def put_add_ons(
    booking_id: str,
    request: Request,
    body: AddOnsPutRequest,
    user: AuthContext = Depends(require_user),
):
    try:
        booking, meta, store = _load_booking(request, user, booking_id, mutation=True)
        selections = [selection.model_dump() for selection in body.selections]
        addons, _total = _build_addons(selections, booking.get("passengers") or [])
        booking["addOns"] = addons
        _refresh_price(booking, meta)
        booking["updatedAt"] = iso_utc()
        store.save(booking)
    except _ApiError as exc:
        return _fail(request, exc)
    return ok({"addOns": booking["addOns"], "price": booking["price"]})


@router.post("/bookings/{booking_id}/payment")
async def pay_booking(
    booking_id: str,
    request: Request,
    body: PaymentRequest,
    user: AuthContext = Depends(require_user),
):
    try:
        booking, meta, store = _load_booking(request, user, booking_id)
        status = booking.get("status")
        if status == "EXPIRED":
            raise _ApiError(
                410, "HOLD_EXPIRED", "This booking hold has expired. Please search again."
            )
        if status == "CONFIRMED":
            raise _ApiError(409, "CONFLICT", "This booking is already confirmed.")
        if status not in ACTIVE_STATUSES:
            raise _ApiError(409, "CONFLICT", "This booking can no longer be paid.")
        now = utc_now()
        price = booking.get("price") if isinstance(booking.get("price"), dict) else {}
        currency = str(price.get("currency") or meta.get("currency") or "BDT")
        amount = price.get("total", 0)
        payment: dict[str, Any] = {
            "paymentId": f"pay_{secrets.token_hex(6)}",
            "bookingId": booking_id,
            "status": "PAID",
            "method": body.method,
            "amount": amount,
            "currency": currency,
            "expiresAt": (now + timedelta(seconds=PAYMENT_TTL_SECONDS)).isoformat(),
        }
        pnr = _generate_pnr(store)
        invoice = {
            "id": f"inv_{secrets.token_hex(6)}",
            "number": f"UD-INV-{now:%Y%m%d}-{secrets.randbelow(9000) + 1000}",
            "issuedAt": now.isoformat(),
            "total": amount,
            "currency": currency,
        }
        confirmation: dict[str, Any] = {
            "pnr": pnr,
            "ticketNumbers": [],
            "invoice": invoice,
            "itinerary": copy.deepcopy(booking.get("itinerary") or {}),
            "passengers": copy.deepcopy(booking.get("passengers") or []),
            "baggage": [],
        }
        return_itinerary = booking.get("returnItinerary")
        if isinstance(return_itinerary, dict):
            confirmation["returnItinerary"] = copy.deepcopy(return_itinerary)
        booking["status"] = "CONFIRMED"
        booking["payment"] = payment
        booking["confirmation"] = confirmation
        booking["updatedAt"] = now.isoformat()
        store.save(booking)
    except _ApiError as exc:
        return _fail(request, exc)
    return ok({"payment": payment, "booking": booking})


@router.get("/bookings/{booking_id}/payment")
async def get_payment(
    booking_id: str,
    request: Request,
    user: AuthContext = Depends(require_user),
):
    try:
        booking, _, _ = _load_booking(request, user, booking_id)
    except _ApiError as exc:
        return _fail(request, exc)
    payment = booking.get("payment")
    if not isinstance(payment, dict):
        return _fail(
            request, _ApiError(404, "NOT_FOUND", "No payment has been initiated for this booking.")
        )
    return ok(payment)


@router.post("/bookings/{booking_id}/cancel")
async def cancel_booking(
    booking_id: str,
    request: Request,
    body: CancelRequest | None = None,
    user: AuthContext = Depends(require_user),
):
    try:
        booking, _meta, store = _load_booking(request, user, booking_id)
        status = booking.get("status")
        if status == "EXPIRED":
            raise _ApiError(
                410, "HOLD_EXPIRED", "This booking hold has expired. Please search again."
            )
        if status not in ACTIVE_STATUSES:
            raise _ApiError(409, "CONFLICT", "This booking can no longer be cancelled.")
        now = utc_now()
        reason = None
        if body is not None and isinstance(body.reason, str) and body.reason.strip():
            reason = body.reason.strip()
        booking["status"] = "CANCELLED"
        booking["cancellation"] = {"reason": reason, "cancelledAt": now.isoformat()}
        booking["updatedAt"] = now.isoformat()
        store.save(booking)
    except _ApiError as exc:
        return _fail(request, exc)
    return ok(booking)


@router.get("/bookings/{booking_id}/confirmation")
async def get_confirmation(
    booking_id: str,
    request: Request,
    user: AuthContext = Depends(require_user),
):
    try:
        booking, _, _ = _load_booking(request, user, booking_id)
    except _ApiError as exc:
        return _fail(request, exc)
    confirmation = booking.get("confirmation")
    if booking.get("status") != "CONFIRMED" or not isinstance(confirmation, dict):
        return _fail(
            request,
            _ApiError(409, "NOT_CONFIRMED", "Confirmation is available once the booking is paid."),
        )
    return ok(confirmation)
