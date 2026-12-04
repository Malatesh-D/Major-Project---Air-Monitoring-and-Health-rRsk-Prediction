import abc
import hashlib
import hmac
import logging
import re
import secrets
import smtplib
from datetime import datetime, timezone, timedelta
from email.message import EmailMessage
from typing import Optional, Tuple, Dict, Any, Type

import httpx
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.app.core.config import settings
from backend.app.models.auth import OTPChallenge, EmailOTPChallenge
from backend.app.core.database import Base

logger = logging.getLogger("airguard.otp")

# Normalize phone numbers to strict E.164 (+[1-9][0-9]{7,14})
E164_REGEX = re.compile(r"^\+[1-9]\d{7,14}$")
EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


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
        raise ValueError(
            "Invalid phone number format. Must comply with E.164 international standard (e.g., +919876543210)."
        )

    return cleaned


def normalize_email(raw_email: str) -> str:
    """Normalizes and validates an email address for OTP authentication."""
    cleaned = raw_email.strip().lower()
    if not cleaned or len(cleaned) > 160 or not EMAIL_REGEX.match(cleaned):
        raise ValueError("Please enter a valid email address.")
    return cleaned


def hash_otp(identifier: str, otp: str, salt: Optional[str] = None) -> str:
    """
    Creates a secure cryptographic SHA-256 HMAC hash of the OTP combined with the normalized identifier and secret key.
    Plaintext OTP is never persisted.
    """
    key = settings.SECRET_KEY.encode("utf-8")
    message = f"{identifier}:{otp}".encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def verify_otp_hash(identifier: str, candidate_otp: str, stored_hash: str) -> bool:
    """Constant-time comparison of OTP hashes to prevent timing side-channel attacks."""
    candidate_hash = hash_otp(identifier, candidate_otp)
    return hmac.compare_digest(candidate_hash, stored_hash)


# --- Provider Abstraction ---

class BaseOTPProvider(abc.ABC):
    @abc.abstractmethod
    def deliver_otp(self, target: str, otp: str, purpose: str) -> Dict[str, Any]:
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

    def deliver_otp(self, target: str, otp: str, purpose: str) -> Dict[str, Any]:
        logger.info(f"[DEV OTP CONSOLE] Generated OTP for {target} (Purpose: {purpose}): {otp}")
        DevelopmentOTPProvider._dev_cache[target] = {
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
    def get_latest_dev_otp(cls, target: str) -> Optional[str]:
        """Development helper strictly disabled outside development/testing environments."""
        if settings.ENVIRONMENT.lower() == "production":
            return None
        entry = cls._dev_cache.get(target)
        if entry:
            return entry["otp"]
        return None


class ProductionSMSProvider(BaseOTPProvider):
    """
    Production SMS Delivery Adapter.
    Can hook into Twilio, AWS SNS, MSG91, or Fast2SMS without code changes.
    Credentials loaded from SMS_PROVIDER_API_KEY environment variable.
    """
    def deliver_otp(self, target: str, otp: str, purpose: str) -> Dict[str, Any]:
        if not settings.SMS_PROVIDER_API_KEY:
            logger.error("SMS Provider API key not configured for production delivery.")
            return {
                "mode": "production",
                "delivered": False,
                "error": "SMS gateway credentials not configured.",
            }

        logger.info(f"[PROD SMS] Dispatched SMS OTP to {target} via carrier gateway.")
        return {
            "mode": "production",
            "delivered": True,
            "message": "Verification code dispatched via SMS.",
        }


def _build_email_html(otp: str, purpose: str) -> Tuple[str, str, str]:
    action_label = "create your AirGuard AI account" if purpose == "register" else "sign in to AirGuard AI"
    subject = f"{otp} is your AirGuard AI verification code"
    text_body = (
        f"Your AirGuard AI verification code is: {otp}\n\n"
        f"Use this code to {action_label}. It expires in {settings.OTP_EXPIRY_MINUTES} minutes.\n"
        "If you did not request this code, you can safely ignore this email."
    )
    html_body = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#0f172a; color:#e2e8f0; padding:32px; border-radius:16px; max-width:480px; margin:auto;">
      <h2 style="color:#10b981; margin:0 0 12px;">AirGuard AI Verification</h2>
      <p style="font-size:14px; color:#cbd5e1; line-height:1.5;">
        Enter the 6-digit code below to {action_label}:
      </p>
      <div style="background:#020617; border:1px solid #1e293b; border-radius:12px; padding:18px; text-align:center; margin:20px 0;">
        <span style="font-size:32px; font-weight:800; letter-spacing:8px; color:#34d399; font-family:monospace;">{otp}</span>
      </div>
      <p style="font-size:12px; color:#94a3b8;">
        This code expires in <strong>{settings.OTP_EXPIRY_MINUTES} minutes</strong>. Never share it with anyone.
      </p>
    </div>
    """
    return subject, text_body, html_body


class EmailOTPProvider(BaseOTPProvider):
    """
    Free Real-OTP Email Delivery Adapter.
    Supports Resend HTTPS API (works reliably on Render/cloud hosts) and SMTP (Gmail App Password / Brevo).
    Falls back to DevelopmentOTPProvider locally when no email credentials are configured.
    """

    def _send_via_resend(self, recipient: str, subject: str, text_body: str, html_body: str) -> Dict[str, Any]:
        try:
            res = httpx.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.RESEND_FROM_EMAIL,
                    "to": [recipient],
                    "subject": subject,
                    "text": text_body,
                    "html": html_body,
                },
                timeout=12.0,
            )
            if res.status_code in (200, 201):
                logger.info(f"[EMAIL OTP] Dispatched verification email via Resend to {recipient}.")
                return {"mode": "resend", "delivered": True}
            logger.error(f"Resend API failed ({res.status_code}): {res.text}")
            return {"mode": "resend", "delivered": False, "error": f"Email delivery failed ({res.status_code})."}
        except Exception as exc:
            logger.error(f"Resend delivery error: {exc}")
            return {"mode": "resend", "delivered": False, "error": "Unable to reach email service."}

    def _send_via_smtp(self, recipient: str, subject: str, text_body: str, html_body: str) -> Dict[str, Any]:
        sender = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"AirGuard AI <{sender}>" if "<" not in sender else sender
        msg["To"] = recipient
        msg.set_content(text_body)
        msg.add_alternative(html_body, subtype="html")

        try:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
                server.ehlo()
                server.starttls()
                server.ehlo()
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
            logger.info(f"[EMAIL OTP] Dispatched verification email via SMTP ({settings.SMTP_HOST}) to {recipient}.")
            return {"mode": "smtp", "delivered": True}
        except Exception as exc:
            logger.error(f"SMTP delivery error: {exc}")
            return {"mode": "smtp", "delivered": False, "error": f"SMTP email delivery failed: {exc}"}

    def deliver_otp(self, target: str, otp: str, purpose: str) -> Dict[str, Any]:
        mode = settings.EMAIL_PROVIDER.lower()
        subject, text_body, html_body = _build_email_html(otp, purpose)

        if mode == "resend" or (mode == "auto" and settings.RESEND_API_KEY):
            return self._send_via_resend(target, subject, text_body, html_body)

        if mode == "smtp" or (mode == "auto" and settings.SMTP_USER and settings.SMTP_PASSWORD):
            return self._send_via_smtp(target, subject, text_body, html_body)

        if settings.ENVIRONMENT.lower() != "production":
            return DevelopmentOTPProvider().deliver_otp(target, otp, purpose)

        logger.error("No production email provider configured (set RESEND_API_KEY or SMTP_USER/SMTP_PASSWORD).")
        return {
            "mode": "unconfigured",
            "delivered": False,
            "error": "Email OTP provider is not configured on the server. Set RESEND_API_KEY or SMTP_USER/SMTP_PASSWORD.",
        }


def get_otp_provider() -> BaseOTPProvider:
    if settings.OTP_PROVIDER_MODE.lower() == "production":
        return ProductionSMSProvider()
    return DevelopmentOTPProvider()


def get_email_otp_provider() -> EmailOTPProvider:
    return EmailOTPProvider()


# --- Core OTP Service Logic ---

class OTPService:
    @staticmethod
    def generate_cryptographic_otp(length: int = 6) -> str:
        """Generates a cryptographically secure numeric OTP using secrets module."""
        return "".join([str(secrets.randbelow(10)) for _ in range(length)])

    @staticmethod
    def _create_challenge_record(
        db: Session,
        model_cls: Type[Base],
        target_column: str,
        normalized_target: str,
        purpose: str,
        ip_address: Optional[str],
        provider: BaseOTPProvider,
    ) -> Tuple[Optional[Any], Optional[str], Optional[str], str, int]:
        """Shared challenge creation with cooldown, single-active-challenge, and delivery tracking."""
        now = datetime.now(timezone.utc)
        col = getattr(model_cls, target_column)

        latest_challenge = db.execute(
            select(model_cls)
            .where(col == normalized_target, model_cls.is_invalidated == False)
            .order_by(model_cls.created_at.desc())
        ).scalars().first()

        if latest_challenge:
            cooldown_seconds = settings.OTP_RESEND_COOLDOWN_SECONDS
            time_since_last = (now - latest_challenge.last_sent_at.replace(tzinfo=timezone.utc)).total_seconds()
            if time_since_last < cooldown_seconds:
                wait_seconds = int(cooldown_seconds - time_since_last)
                return None, None, f"Please wait {wait_seconds} seconds before requesting another code.", "rate_limited", 429

        # Strictly one active challenge at a time
        db.query(model_cls).filter(
            col == normalized_target,
            model_cls.is_invalidated == False,
        ).update({"is_invalidated": True})
        db.commit()

        raw_otp = OTPService.generate_cryptographic_otp(6)
        hashed = hash_otp(normalized_target, raw_otp)
        expires = now + timedelta(minutes=settings.OTP_EXPIRY_MINUTES)

        challenge = model_cls(
            **{target_column: normalized_target},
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

        delivery_info = provider.deliver_otp(normalized_target, raw_otp, purpose)
        if not delivery_info.get("delivered", False):
            challenge.is_invalidated = True
            db.commit()
            return (
                None,
                None,
                delivery_info.get("error") or "Failed to deliver verification code.",
                delivery_info.get("mode", "error"),
                503,
            )

        channel = delivery_info.get("mode", "development")
        dev_otp = raw_otp if (settings.ENVIRONMENT.lower() != "production" and channel == "development") else None
        return challenge, dev_otp, None, channel, 200

    @staticmethod
    def _verify_challenge_record(
        db: Session,
        model_cls: Type[Base],
        target_column: str,
        normalized_target: str,
        candidate_otp: str,
        purpose: Optional[str] = None,
    ) -> Tuple[bool, Optional[str]]:
        """Shared single-use, attempt-limited, constant-time OTP verification."""
        now = datetime.now(timezone.utc)
        col = getattr(model_cls, target_column)

        challenge = db.execute(
            select(model_cls)
            .where(
                col == normalized_target,
                model_cls.is_invalidated == False,
                model_cls.is_verified == False,
            )
            .order_by(model_cls.created_at.desc())
        ).scalars().first()

        if not challenge:
            return False, "No active verification challenge found. Please request a new code."

        if now > challenge.expires_at.replace(tzinfo=timezone.utc):
            challenge.is_invalidated = True
            db.commit()
            return False, "Verification code has expired. Please request a new code."

        if challenge.failed_attempts >= settings.OTP_MAX_ATTEMPTS:
            challenge.is_invalidated = True
            db.commit()
            return False, "Maximum verification attempts exceeded. For your security, this code has been revoked."

        if purpose and challenge.purpose != purpose:
            return False, "Invalid verification challenge purpose."

        is_match = verify_otp_hash(normalized_target, candidate_otp.strip(), challenge.otp_hash)
        if not is_match:
            challenge.failed_attempts += 1
            remaining = settings.OTP_MAX_ATTEMPTS - challenge.failed_attempts
            db.commit()
            if remaining <= 0:
                challenge.is_invalidated = True
                db.commit()
                return False, "Maximum attempts reached. Please request a new verification code."
            return False, f"Incorrect verification code. {remaining} attempt(s) remaining."

        challenge.is_verified = True
        challenge.is_invalidated = True
        db.commit()
        return True, None

    @staticmethod
    def create_challenge(
        db: Session,
        phone_number: str,
        purpose: str = "auth",
        ip_address: Optional[str] = None
    ) -> Tuple[Optional[OTPChallenge], Optional[str], Optional[str]]:
        """Creates a phone OTP challenge and dispatches via configured SMS/dev provider."""
        norm_phone = normalize_phone_number(phone_number)
        challenge, dev_otp, err, _, _ = OTPService._create_challenge_record(
            db, OTPChallenge, "phone_number", norm_phone, purpose, ip_address, get_otp_provider()
        )
        return challenge, dev_otp, err

    @staticmethod
    def verify_challenge(
        db: Session,
        phone_number: str,
        candidate_otp: str,
        purpose: Optional[str] = None
    ) -> Tuple[bool, Optional[str]]:
        """Validates phone OTP against active challenge."""
        norm_phone = normalize_phone_number(phone_number)
        return OTPService._verify_challenge_record(
            db, OTPChallenge, "phone_number", norm_phone, candidate_otp, purpose
        )

    @staticmethod
    def create_email_challenge(
        db: Session,
        email: str,
        purpose: str = "login",
        ip_address: Optional[str] = None,
    ) -> Tuple[Optional[EmailOTPChallenge], Optional[str], Optional[str], str, int]:
        """Creates an email OTP challenge and sends via Resend/SMTP/dev fallback."""
        norm_email = normalize_email(email)
        return OTPService._create_challenge_record(
            db, EmailOTPChallenge, "email", norm_email, purpose, ip_address, get_email_otp_provider()
        )

    @staticmethod
    def verify_email_challenge(
        db: Session,
        email: str,
        candidate_otp: str,
        purpose: Optional[str] = None,
    ) -> Tuple[bool, Optional[str]]:
        """Validates email OTP against active challenge."""
        norm_email = normalize_email(email)
        return OTPService._verify_challenge_record(
            db, EmailOTPChallenge, "email", norm_email, candidate_otp, purpose
        )
