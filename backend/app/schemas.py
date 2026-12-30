from __future__ import annotations

import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

_MOBILE_RE = re.compile(r"^(?:(?:\+?880)|0)?([0-9]{10})$")
_MOBILE_ERROR = "Mobile must be a 10-digit Bangladeshi number, e.g. 17XXXXXXXX."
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


def _normalise_mobile_value(value: Any) -> Any:
    if isinstance(value, str):
        match = _MOBILE_RE.fullmatch(value.strip())
        if match is None:
            raise ValueError(_MOBILE_ERROR)
        return match.group(1)
    return value


def _validate_password_value(value: str) -> str:
    if not value.strip():
        raise ValueError("Password cannot be blank.")
    if any(ord(char) < 32 for char in value):
        raise ValueError("Password cannot contain control characters.")
    return value


class RegisterRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    email: EmailStr
    mobile: str = Field(pattern=r"^[0-9]{10}$")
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
    title: Literal["MR", "MRS", "MS", "DR"]
    first_name: str = Field(alias="firstName", min_length=1, max_length=80)
    last_name: str = Field(alias="lastName", min_length=1, max_length=80)
    address: str = Field(min_length=1, max_length=240)
    zip: str = Field(min_length=4, max_length=4, pattern=r"^[0-9]{4}$")
    terms_accepted: bool | None = Field(default=None, alias="termsAccepted")
    terms_version: str | None = Field(default=None, alias="termsVersion")

    @field_validator(*_TEXT_FIELDS, mode="before")
    @classmethod
    def _strip_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            value = value.strip()
        return value

    @field_validator("mobile", mode="before")
    @classmethod
    def _normalise_mobile(cls, value: Any) -> Any:
        return _normalise_mobile_value(value)

    @field_validator("title", mode="before")
    @classmethod
    def _normalise_title(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().upper()
        return value

    @field_validator("password")
    @classmethod
    def _validate_password(cls, value: str) -> str:
        return _validate_password_value(value)

    @field_validator("email")
    @classmethod
    def _canonical_email(cls, value: str) -> str:
        return value.strip().lower()

    def to_upstream(self) -> dict[str, Any]:
        return self.model_dump(
            by_alias=True,
            exclude_none=True,
            exclude={"terms_accepted", "terms_version"},
        )


class VerifyOtpRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    otp: str = Field(min_length=4, max_length=6, pattern=r"^[0-9]+$")
    purpose: Literal["signup", "login", "reset"] = "signup"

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


class ResetPasswordRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    token: str = Field(min_length=1, max_length=256)
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(alias="confirmPassword")

    @field_validator("password")
    @classmethod
    def _validate_password(cls, value: str) -> str:
        return _validate_password_value(value)

    @model_validator(mode="after")
    def _passwords_match(self) -> ResetPasswordRequest:
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self


class IndividualRegisterRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    first_name: str = Field(alias="firstName", min_length=1, max_length=80)
    last_name: str = Field(alias="lastName", min_length=1, max_length=80)
    email: EmailStr
    mobile: str = Field(pattern=r"^[0-9]{10}$")
    password: str = Field(min_length=8, max_length=128)
    terms_accepted: bool | None = Field(default=None, alias="termsAccepted")
    terms_version: str | None = Field(default=None, alias="termsVersion")

    @field_validator("first_name", "last_name", mode="before")
    @classmethod
    def _strip_name(cls, value: Any) -> Any:
        if isinstance(value, str):
            value = value.strip()
        return value

    @field_validator("mobile", mode="before")
    @classmethod
    def _normalise_mobile(cls, value: Any) -> Any:
        return _normalise_mobile_value(value)

    @field_validator("password")
    @classmethod
    def _validate_password(cls, value: str) -> str:
        return _validate_password_value(value)

    @field_validator("email")
    @classmethod
    def _canonical_email(cls, value: str) -> str:
        return value.strip().lower()

    def to_upstream(self) -> dict[str, Any]:
        return self.model_dump(
            by_alias=True,
            exclude_none=True,
            exclude={"terms_accepted", "terms_version"},
        )


class OtpResendRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    purpose: Literal["signup", "login", "reset"] = "signup"

    @field_validator("email")
    @classmethod
    def _canonical_email(cls, value: str) -> str:
        return value.strip().lower()


class LoginOtpVerifyRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    challenge_id: str = Field(alias="challengeId", min_length=1, max_length=256)
    otp: str = Field(min_length=4, max_length=6, pattern=r"^[0-9]{4,6}$")
    remember_device: bool = Field(default=False, alias="rememberDevice")


class SocialAuthRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    id_token: str | None = Field(default=None, alias="idToken", max_length=4096)
    access_token: str | None = Field(default=None, alias="accessToken", max_length=4096)


class RefreshRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    refresh_token: str = Field(alias="refreshToken", min_length=1, max_length=1024)


class AccountPatchRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    title: Literal["MR", "MRS", "MS", "DR"] | None = None
    first_name: str | None = Field(default=None, alias="firstName", max_length=80)
    last_name: str | None = Field(default=None, alias="lastName", max_length=80)
    company_name: str | None = Field(default=None, alias="companyName", max_length=160)
    address: str | None = Field(default=None, max_length=240)
    phone: str | None = Field(default=None, max_length=24)

    @field_validator("title", mode="before")
    @classmethod
    def _normalise_title(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip().upper()
        return value

    @field_validator("first_name", "last_name", "company_name", "address", "phone", mode="before")
    @classmethod
    def _strip_optional_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip()
        return value
