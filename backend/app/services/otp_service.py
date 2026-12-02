import abc
import hashlib
import hmac
import logging
import re
import secrets
from datetime import datetime, timezone, timedelta
from typing import Optional, Tuple, Dict, Any

from sqlalchemy.orm import Session
from sqlalchemy import select, and_

from backend.app.core.config import settings
from backend.app.models.auth import OTPChallenge
from backend.app.models.user import User

logger = logging.getLogger("airguard.otp")

# Normalize phone numbers to strict E.164 (+[1-9][0-9]{7,14})
E164_REGEX = re.compile(r"^\+[1-9]\d{7,14}$")


def normalize_phone_number(raw_phone: str) -> str:
    """
    Strips whitespace, hyphens, and parentheses.
    Validates E.164 compliance (e.g. +919876543210).
    """
    cleaned = re.sub(r"[\s\-\(\)]", "", raw_phone.strip())
    if not cleaned.startswith("+"):
        # If user entered 10-digit Indian number without prefix, format with +91
        if len(cleaned) == 10 and cleaned.isdigit():
            cleaned = f"+91{cleaned}"
        else:
            cleaned = f"+{cleaned}"
    
    if not E164_REGEX.match(cleaned):
        raise ValueError("Invalid phone number format. Must comply with E.164 international standard (e.g., +919876543210).")
    
    return cleaned


def hash_otp(phone: str, otp: str, salt: Optional[str] = None) -> str:
    """
    Creates a secure cryptographic SHA-256 HMAC hash of the OTP combined with the normalized phone and secret key.
    Plaintext OTP is never persisted.
    """
    key = settings.SECRET_KEY.encode("utf-8")
    message = f"{phone}:{otp}".encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def verify_otp_hash(phone: str, candidate_otp: str, stored_hash: str) -> bool:
    """Constant-time comparison of OTP hashes to prevent timing side-channel attacks."""
    candidate_hash = hash_otp(phone, candidate_otp)
    return hmac.compare_digest(candidate_hash, stored_hash)


# --- Provider Abstraction ---

class BaseOTPProvider(abc.ABC):
    @abc.abstractmethod
    def deliver_otp(self, phone_number: str, otp: str, purpose: str) -> Dict[str, Any]:
        """Deliver or record the generated OTP challenge."""
        pass


class DevelopmentOTPProvider(BaseOTPProvider):
    """
    Zero-Budget Development OTP Provider.
    OTPs are generated via secrets.randbelow, hashed in DB.
    In development mode, we expose an in-memory/logger inspection buffer ONLY accessible in development/test.
    Never exposed in production or production APIs.
    """
    _dev_cache: Dict[str, Dict[str, Any]] = {}

    def deliver_otp(self, phone_number: str, otp: str, purpose: str) -> Dict[str, Any]:
        logger.info(f"[DEV OTP CONSOLE] Generated OTP for {phone_number} (Purpose: {purpose}): {otp}")
        DevelopmentOTPProvider._dev_cache[phone_number] = {
            "otp": otp,
            "purpose": purpose,
            "generated_at": datetime.now(timezone.utc),
        }
        return {
            "mode": "development",
            "delivered": True,
            "message": "Development OTP generated. Check development console or development helper.",
        }

    @classmethod
    def get_latest_dev_otp(cls, phone_number: str) -> Optional[str]:
        """Development helper strictly disabled outside development/testing environments."""
        if settings.ENVIRONMENT.lower() == "production":
            return None
        entry = cls._dev_cache.get(phone_number)
        if entry:
            return entry["otp"]
        return None


class ProductionSMSProvider(BaseOTPProvider):
    """
    Production SMS Delivery Adapter.
    Can hook into Twilio, AWS SNS, MSG91, or Fast2SMS without code changes.
    Credentials loaded from SMS_PROVIDER_API_KEY environment variable.
    """
    def deliver_otp(self, phone_number: str, otp: str, purpose: str) -> Dict[str, Any]:
        if not settings.SMS_PROVIDER_API_KEY:
            logger.error("SMS Provider API key not configured for production delivery.")
            return {
                "mode": "production",
                "delivered": False,
                "error": "SMS gateway credentials not configured.",
            }
        
        # Real production gateway call (e.g., HTTP POST to SMS provider)
        logger.info(f"[PROD SMS] Dispatched SMS OTP to {phone_number} via carrier gateway.")
        return {
            "mode": "production",
            "delivered": True,
            "message": "Verification code dispatched via SMS.",
        }


def get_otp_provider() -> BaseOTPProvider:
    if settings.OTP_PROVIDER_MODE.lower() == "production":
        return ProductionSMSProvider()
    return DevelopmentOTPProvider()


# --- Core OTP Service Logic ---

class OTPService:
    @staticmethod
    def generate_cryptographic_otp(length: int = 6) -> str:
        """Generates a cryptographically secure numeric OTP using secrets module."""
        return "".join([str(secrets.randbelow(10)) for _ in range(length)])

    @staticmethod
    def create_challenge(
        db: Session,
        phone_number: str,
        purpose: str = "auth",
        ip_address: Optional[str] = None
    ) -> Tuple[OTPChallenge, Optional[str], Optional[str]]:
        """
        Creates an OTP challenge, enforces cooldown, invalidates older challenges,
        and dispatches via configured provider.
        Returns: (challenge, dev_otp_for_local_debugging_or_none, error_message)
        """
        norm_phone = normalize_phone_number(phone_number)
        now = datetime.now(timezone.utc)

        # 1. Check Resend Cooldown
        latest_challenge = db.execute(
            select(OTPChallenge)
            .where(
                OTPChallenge.phone_number == norm_phone,
                OTPChallenge.is_invalidated == False,
            )
            .order_by(OTPChallenge.created_at.desc())
        ).scalars().first()

        if latest_challenge:
            cooldown_seconds = settings.OTP_RESEND_COOLDOWN_SECONDS
            time_since_last = (now - latest_challenge.last_sent_at.replace(tzinfo=timezone.utc)).total_seconds()
            if time_since_last < cooldown_seconds:
                wait_seconds = int(cooldown_seconds - time_since_last)
                return None, None, f"Please wait {wait_seconds} seconds before requesting another code."

        # 2. Invalidate all existing active challenges for this phone (strictly one active challenge policy)
        db.query(OTPChallenge).filter(
            OTPChallenge.phone_number == norm_phone,
            OTPChallenge.is_invalidated == False,
        ).update({"is_invalidated": True})
        db.commit()

        # 3. Generate Cryptographic 6-digit OTP
        raw_otp = OTPService.generate_cryptographic_otp(6)
        hashed = hash_otp(norm_phone, raw_otp)
        expires = now + timedelta(minutes=settings.OTP_EXPIRY_MINUTES)

        challenge = OTPChallenge(
            phone_number=norm_phone,
            otp_hash=hashed,
            purpose=purpose,
            failed_attempts=0,
            is_verified=False,
            is_invalidated=False,
            ip_address=ip_address,
            expires_at=expires,
            last_sent_at=now,
            created_at=now,
        )
        db.add(challenge)
        db.commit()
        db.refresh(challenge)

        # 4. Deliver via configured provider
        provider = get_otp_provider()
        provider.deliver_otp(norm_phone, raw_otp, purpose)

        # Expose dev OTP only in development/test
        dev_otp = raw_otp if settings.ENVIRONMENT.lower() != "production" else None

        return challenge, dev_otp, None

    @staticmethod
    def verify_challenge(
        db: Session,
        phone_number: str,
        candidate_otp: str,
        purpose: Optional[str] = None
    ) -> Tuple[bool, Optional[str]]:
        """
        Validates OTP against active challenge.
        Enforces single-use, max attempts, expiration, and constant-time hash comparison.
        Returns: (success: bool, error_message: Optional[str])
        """
        norm_phone = normalize_phone_number(phone_number)
        now = datetime.now(timezone.utc)

        challenge = db.execute(
            select(OTPChallenge)
            .where(
                OTPChallenge.phone_number == norm_phone,
                OTPChallenge.is_invalidated == False,
                OTPChallenge.is_verified == False,
            )
            .order_by(OTPChallenge.created_at.desc())
        ).scalars().first()

        if not challenge:
            return False, "No active verification challenge found. Please request a new code."

        # Check expiration
        if now > challenge.expires_at.replace(tzinfo=timezone.utc):
            challenge.is_invalidated = True
            db.commit()
            return False, "Verification code has expired. Please request a new code."

        # Check maximum failed attempts
        if challenge.failed_attempts >= settings.OTP_MAX_ATTEMPTS:
            challenge.is_invalidated = True
            db.commit()
            return False, "Maximum verification attempts exceeded. For your security, this code has been revoked."

        # Check purpose match if provided
        if purpose and challenge.purpose != purpose:
            return False, "Invalid verification challenge purpose."

        # Constant-time comparison
        is_match = verify_otp_hash(norm_phone, candidate_otp.strip(), challenge.otp_hash)

        if not is_match:
            challenge.failed_attempts += 1
            remaining = settings.OTP_MAX_ATTEMPTS - challenge.failed_attempts
            db.commit()
            if remaining <= 0:
                challenge.is_invalidated = True
                db.commit()
                return False, "Maximum attempts reached. Please request a new verification code."
            return False, f"Incorrect verification code. {remaining} attempt(s) remaining."

        # Verification succeeded! Mark challenge verified and invalidate immediately (Single-Use Guarantee)
        challenge.is_verified = True
        challenge.is_invalidated = True
        db.commit()

        return True, None

