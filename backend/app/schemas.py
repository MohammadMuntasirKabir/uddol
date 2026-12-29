from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    email: EmailStr
    mobile: str = Field(pattern=r"^\+?[0-9]{10,15}$")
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
    title: str = Field(min_length=1, max_length=12)
    first_name: str = Field(alias="firstName", min_length=1, max_length=80)
    last_name: str = Field(alias="lastName", min_length=1, max_length=80)
    address: str = Field(min_length=1, max_length=240)
    zip: str = Field(min_length=1, max_length=12)

    def to_upstream(self) -> dict[str, Any]:
        return self.model_dump(by_alias=True, exclude_none=True)


class VerifyOtpRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    otp: str = Field(min_length=4, max_length=6, pattern=r"^[0-9]+$")


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    remember: bool = False


class ForgotPasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
