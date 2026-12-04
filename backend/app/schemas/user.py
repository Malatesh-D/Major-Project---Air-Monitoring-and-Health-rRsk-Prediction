from typing import Optional
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class PhoneOTPRequest(BaseModel):
    phone_number: str = Field(..., description="E.164 formatted phone number (e.g. +919876543210)")
    purpose: str = Field("login", description="auth | login | register")


class PhoneRegisterRequest(BaseModel):
    phone_number: str = Field(..., description="E.164 formatted phone number")
    terms_accepted: bool = Field(..., description="User acceptance of terms of service & privacy policy")
    full_name: Optional[str] = None
    preferred_language: Optional[str] = "en"
    location_consent: Optional[bool] = False


class PhoneOTPVerify(BaseModel):
    phone_number: str = Field(..., description="E.164 formatted phone number")
    otp: str = Field(..., min_length=4, max_length=8, description="Verification code")
    purpose: Optional[str] = None
    # Registration optional profile fields if verifying upon new registration
    full_name: Optional[str] = None
    preferred_language: Optional[str] = "en"
    terms_accepted: Optional[bool] = None
    location_consent: Optional[bool] = False


class OTPChallengeOut(BaseModel):
    phone_number: str
    purpose: str
    expires_in_seconds: int
    cooldown_seconds: int
    dev_otp: Optional[str] = None  # Populated ONLY in development mode for zero-budget local testing


class EmailOTPRequest(BaseModel):
    email: str = Field(..., description="Valid email address for free OTP delivery")
    purpose: str = Field("login", description="auth | login | register")


class EmailRegisterRequest(BaseModel):
    email: str = Field(..., description="Valid email address")
    terms_accepted: bool = Field(..., description="User acceptance of terms of service & privacy policy")
    phone_number: Optional[str] = Field(None, description="Optional mobile number for alerts")
    full_name: Optional[str] = None
    preferred_language: Optional[str] = "en"
    location_consent: Optional[bool] = False


class EmailOTPVerify(BaseModel):
    email: str = Field(..., description="Valid email address")
    otp: str = Field(..., min_length=4, max_length=8, description="6-digit verification code")
    purpose: Optional[str] = None
    phone_number: Optional[str] = None
    full_name: Optional[str] = None
    preferred_language: Optional[str] = "en"
    terms_accepted: Optional[bool] = None
    location_consent: Optional[bool] = False


class EmailOTPChallengeOut(BaseModel):
    email: str
    purpose: str
    expires_in_seconds: int
    cooldown_seconds: int
    delivery_channel: str
    dev_otp: Optional[str] = None  # Populated ONLY in non-production development mode


class UserRegister(BaseModel):
    email: Optional[str] = None
    phone_number: Optional[str] = None
    password: Optional[str] = None
    full_name: Optional[str] = None


class UserLogin(BaseModel):
    email: Optional[str] = None
    phone_number: Optional[str] = None
    password: Optional[str] = None


class FirebaseSyncRequest(BaseModel):
    id_token: str = Field(..., description="Signed Firebase ID token issued by Firebase client SDK")
    terms_accepted: Optional[bool] = Field(None, description="Terms acceptance (required on registration)")
    full_name: Optional[str] = None
    preferred_language: Optional[str] = "en"
    location_consent: Optional[bool] = False


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user_id: int
    firebase_uid: Optional[str] = None
    phone_number: Optional[str] = None
    email: Optional[str] = None
    full_name: Optional[str] = None
    preferred_language: Optional[str] = "en"
    is_admin: bool


class UserProfileOut(BaseModel):
    id: int
    firebase_uid: Optional[str] = None
    phone_number: Optional[str] = None
    is_phone_verified: bool = False
    phone_verified_at: Optional[datetime] = None
    email: Optional[str] = None
    full_name: Optional[str] = None
    preferred_language: Optional[str] = "en"
    is_active: bool
    is_admin: bool
    terms_accepted_at: Optional[datetime] = None
    location_consent_at: Optional[datetime] = None
    last_login_at: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = None
    preferred_language: Optional[str] = None
    location_consent: Optional[bool] = None

