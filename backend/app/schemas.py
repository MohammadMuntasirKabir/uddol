from __future__ import annotations

import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

_MOBILE_RE = re.compile(r"^(?:(?:\+?880)|0)?(1[3-9]\d{8})$")
_TEXT_FIELDS = (
    "company_name",
    "trade_license_number",
    "civil_aviation_license_number",
    "nid_number",
    "passport_number",
    "division",
    "district",
    "zone",
    "first_name",
    "last_name",
    "address",
    "zip",
)


class RegisterRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    email: EmailStr
    mobile: str = Field(pattern=r"^1[3-9][0-9]{8}$")
    company_name: str = Field(alias="companyName", min_length=1, max_length=160)
    password: str = Field(min_length=8, max_length=128)
    trade_license_number: str = Field(alias="tradeLicenseNumber", min_length=1, max_length=80)
    civil_aviation_license_number: str = Field(
        alias="civilAviationLicenseNumber", min_length=1, max_length=80
    )
    nid_number: str = Field(alias="NID_Number", min_length=1, max_length=80)
    passport_number: str = Field(alias="passportNumber", min_length=1, max_length=80)
    division: str = Field(min_length=1, max_length=80)
    district: str = Field(min_length=1, max_length=80)
    zone: str = Field(min_length=1, max_length=80)
    title: Literal["MR", "MRS", "MS"]
    first_name: str = Field(alias="firstName", min_length=1, max_length=80)
    last_name: str = Field(alias="lastName", min_length=1, max_length=80)
    address: str = Field(min_length=1, max_length=240)
    zip: str = Field(min_length=4, max_length=4, pattern=r"^[0-9]{4}$")

    @field_validator(*_TEXT_FIELDS, mode="before")
    @classmethod
    def _strip_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            value = value.strip()
        return value

    @field_validator("mobile", mode="before")
    @classmethod
    def _normalise_mobile(cls, value: Any) -> Any:
        if isinstance(value, str):
            match = _MOBILE_RE.fullmatch(value.strip())
            if match is None:
                raise ValueError("Mobile must be a 10-digit Bangladeshi number, e.g. 17XXXXXXXX.")
            return match.group(1)
        return value

    @field_validator("title", mode="before")
    @classmethod
    def _normalise_title(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().upper()
        return value

    @field_validator("password")
    @classmethod
    def _validate_password(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Password cannot be blank.")
        if any(ord(char) < 32 for char in value):
            raise ValueError("Password cannot contain control characters.")
        return value

    @field_validator("email")
    @classmethod
    def _canonical_email(cls, value: str) -> str:
        return value.strip().lower()

    def to_upstream(self) -> dict[str, Any]:
        return self.model_dump(by_alias=True, exclude_none=True)


class VerifyOtpRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    otp: str = Field(min_length=4, max_length=6, pattern=r"^[0-9]+$")

    @field_validator("email")
    @classmethod
    def _canonical_email(cls, value: str) -> str:
        return value.strip().lower()


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    remember: bool = False

    @field_validator("email")
    @classmethod
    def _canonical_email(cls, value: str) -> str:
        return value.strip().lower()


class ForgotPasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr

    @field_validator("email")
    @classmethod
    def _canonical_email(cls, value: str) -> str:
        return value.strip().lower()
