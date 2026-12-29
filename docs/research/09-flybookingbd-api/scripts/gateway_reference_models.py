"""Reference Pydantic v2 models + result mapping for the flybookingbd (FarhanTrip) gateway.

Matches the captured contract in docs/api/flybookingbd-auth.md exactly:
  POST https://api.flybookingbd.com/v1/register
  POST https://api.flybookingbd.com/v1/register/register_otp_verify

Status: reference only (not wired into backend/app). Importable with pydantic>=2.7 + email-validator.
Fields / constraints marked "provisional" are inferred from a single sample capture and are listed
as unknowns in data/unknowns.json - confirm before tightening.
"""
from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

# --------------------------------------------------------------------------------------
# Upstream contract
# --------------------------------------------------------------------------------------


class UpstreamEnvelope(BaseModel):
    """Every observed flybookingbd response uses this envelope. Extra keys are tolerated."""

    model_config = ConfigDict(extra="allow")

    status: bool
    status_code: int  # application code, NOT the HTTP status (HTTP is 200 even on failure)
    message: str = ""


class RegisterRequest(BaseModel):
    """Exact 16-field payload for POST /v1/register. camelCase except NID_Number."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True, str_strip_whitespace=True)

    email: EmailStr
    mobile: str = Field(min_length=10, max_length=15)
    company_name: str = Field(alias="companyName", min_length=1, max_length=160)
    password: str = Field(min_length=1, max_length=128)
    trade_license_number: str = Field(alias="tradeLicenseNumber", min_length=1, max_length=80)
    civil_aviation_license_number: str = Field(alias="civilAviationLicenseNumber", min_length=1, max_length=80)
    nid_number: str = Field(alias="NID_Number", min_length=1, max_length=80)
    passport_number: str = Field(alias="passportNumber", min_length=1, max_length=80)
    division: str = Field(min_length=1, max_length=80)
    district: str = Field(min_length=1, max_length=80)
    zone: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=12)
    first_name: str = Field(alias="firstName", min_length=1, max_length=80)
    last_name: str = Field(alias="lastName", min_length=1, max_length=80)
    address: str = Field(min_length=1, max_length=240)
    zip: str = Field(min_length=1, max_length=12)

    @field_validator("mobile")
    @classmethod
    def _mobile_shape(cls, value: str) -> str:
        # Provisional (U5): captured sample is 10 local digits ("7XXXXXXXXX", no +880).
        # Relaxed to 10-15 digits with optional leading '+' until the provider states its rule.
        digits = value.lstrip("+")
        if not digits.isdigit() or not (10 <= len(digits) <= 15):
            raise ValueError("Enter a valid mobile number (10-15 digits, optional leading +).")
        return value

    @field_validator("password")
    @classmethod
    def _password_length(cls, value: str) -> str:
        # Provider policy is unknown (U5). Do NOT enforce FlyGhuri's borrowed policy here.
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters.")
        return value

    def to_upstream(self) -> dict[str, Any]:
        return self.model_dump(by_alias=True, exclude_none=True)


class RegisterOtpVerifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    email: EmailStr
    otp: str = Field(min_length=4, max_length=6, pattern=r"^[0-9]+$")
    # Sample OTP is 4 digits; 4-6 accepted until length is confirmed (U6).


# --------------------------------------------------------------------------------------
# Gateway result mapping (HTTP status must be meaningful even though upstream returns 200)
# --------------------------------------------------------------------------------------

# Application codes we can act on. Everything else is an opaque provider failure.
PROVIDER_INVALID_PAYLOAD = 4
_UPSTREAM_CODE_TO_HTTP: dict[int, int] = {
    400: 400,
    401: 401,
    403: 403,
    404: 404,
    409: 409,
    422: 422,
    429: 429,
}
_SAFE_MESSAGES: dict[int, str] = {
    400: "The provider rejected some of the submitted details. Please check them and try again.",
    401: "The provider rejected the credentials.",
    403: "The provider refused the request.",
    404: "The provider could not find the requested record.",
    409: "The provider reports that this record already exists.",
    422: "The provider could not accept the submitted details.",
    429: "The provider is rate limiting requests. Please wait a moment and try again.",
    502: "The booking provider returned an unexpected response.",
    504: "The booking provider timed out. Please try again.",
}


def map_upstream_result(http_status: int, body: Any) -> tuple[int, dict[str, Any]]:
    """Translate (upstream HTTP status, parsed body) into a gateway HTTP status + envelope.

    Rules:
      * never copy the provider's HTTP status blindly - upstream says 200 for failures;
      * never expose raw provider text on 5xx; keep a generic message and log the original.
    """
    if not isinstance(body, dict) or not isinstance(body.get("status"), bool):
        return 502, {
            "status": False,
            "status_code": 502,
            "message": _SAFE_MESSAGES[502],
            "upstream_http": http_status,
        }

    if body["status"] is True:
        return 200, body

    code = body.get("status_code")
    if not isinstance(code, int):
        code = 0

    if code == PROVIDER_INVALID_PAYLOAD:
        # The only failure code captured so far: bodyless / non-JSON request.
        return 422, {
            "status": False,
            "status_code": 422,
            "message": "Some of the submitted details are missing or malformed.",
            "provider_code": code,
        }

    mapped = _UPSTREAM_CODE_TO_HTTP.get(code)
    if mapped is not None:
        return mapped, {
            "status": False,
            "status_code": mapped,
            "message": _SAFE_MESSAGES[mapped],
            "provider_code": code,
        }

    return 502, {
        "status": False,
        "status_code": 502,
        "message": _SAFE_MESSAGES[502],
        "provider_code": code,
    }


# --------------------------------------------------------------------------------------
# OTP step state (server-side, keyed by hashed e-mail; Redis in production)
# --------------------------------------------------------------------------------------


class OtpStage(str, Enum):
    OTP_SENT = "otp_sent"
    VERIFIED = "verified"
    LOCKED = "locked"


class OtpSession(BaseModel):
    """Value stored under reg:otp:{sha256(email)} with a TTL. No password is ever stored."""

    model_config = ConfigDict(extra="forbid")

    email_hash: str
    stage: OtpStage = OtpStage.OTP_SENT
    sent_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    attempts: int = 0
    last_attempt_at: datetime | None = None
    verified_at: datetime | None = None

    @staticmethod
    def hash_email(email: str) -> str:
        return hashlib.sha256(email.strip().lower().encode()).hexdigest()


class GatewayError(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal[False] = False
    status_code: int
    message: str
    request_id: str | None = None
    retry_after: int | None = None
    provider_code: int | None = None


if __name__ == "__main__":  # tiny self-check, no network
    sample = {
        # numeric stand-in for the doc's "7XXXXXXXXX" example mobile
        "email": "user@example.com", "mobile": "1700000000", "companyName": "Example Travels",
        "password": "ExamplePass1!", "tradeLicenseNumber": "00000",
        "civilAviationLicenseNumber": "0000", "NID_Number": "0000000000",
        "passportNumber": "XX0000000", "division": "DHAKA", "district": "DHAKA",
        "zone": "DHAKA", "title": "MR", "firstName": "FIRST", "lastName": "LAST",
        "address": "DHAKA-1212", "zip": "1212",
    }
    req = RegisterRequest.model_validate(sample)
    dumped = req.to_upstream()
    assert set(dumped) == set(sample), set(dumped) ^ set(sample)
    print("register keys ok:", sorted(dumped))
    assert map_upstream_result(200, {"status": False, "status_code": 4, "message": "x"})[0] == 422
    assert map_upstream_result(200, {"status": True, "status_code": 200, "message": "ok"})[0] == 200
    assert map_upstream_result(404, "<html>")[0] == 502
    print("mapping ok")
