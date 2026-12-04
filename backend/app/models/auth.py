from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class OTPChallenge(Base):
    __tablename__ = "otp_challenges"

    id = Column(Integer, primary_key=True, index=True)
    phone_number = Column(String(30), index=True, nullable=False)
    otp_hash = Column(String(255), nullable=False)
    purpose = Column(String(30), default="auth", nullable=False)  # "register" | "login" | "verify"
    failed_attempts = Column(Integer, default=0, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    is_invalidated = Column(Boolean, default=False, nullable=False)
    ip_address = Column(String(64), nullable=True)
    
    expires_at = Column(DateTime, nullable=False)
    last_sent_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class EmailOTPChallenge(Base):
    __tablename__ = "email_otp_challenges"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(160), index=True, nullable=False)
    otp_hash = Column(String(255), nullable=False)
    purpose = Column(String(30), default="auth", nullable=False)  # "register" | "login" | "verify"
    failed_attempts = Column(Integer, default=0, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    is_invalidated = Column(Boolean, default=False, nullable=False)
    ip_address = Column(String(64), nullable=True)

    expires_at = Column(DateTime, nullable=False)
    last_sent_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class UserSession(Base):
    __tablename__ = "user_sessions"

    id = Column(Integer, primary_key=True, index=True)
    session_token = Column(String(128), unique=True, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    user_agent = Column(String(255), nullable=True)
    ip_address = Column(String(64), nullable=True)
    
    is_revoked = Column(Boolean, default=False, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    last_accessed_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    user = relationship("User", back_populates="sessions")

