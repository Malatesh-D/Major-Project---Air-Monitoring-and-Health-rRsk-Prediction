import secrets
from datetime import datetime, timezone, timedelta
from typing import Optional, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.app.core.config import settings
from backend.app.models.auth import UserSession
from backend.app.models.user import User


class SessionService:
    @staticmethod
    def create_session(
        db: Session,
        user_id: int,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None
    ) -> UserSession:
        """
        Creates a high-entropy session token, records session in DB with expiry.
        Rotates/revokes previous sessions if desired.
        """
        token = secrets.token_urlsafe(48)
        now = datetime.now(timezone.utc)
        expires = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

        session = UserSession(
            session_token=token,
            user_id=user_id,
            user_agent=user_agent[:250] if user_agent else None,
            ip_address=ip_address[:60] if ip_address else None,
            is_revoked=False,
            expires_at=expires,
            created_at=now,
            last_accessed_at=now,
        )
        db.add(session)
        db.commit()
        db.refresh(session)
        return session

    @staticmethod
    def validate_session(db: Session, session_token: str) -> Optional[User]:
        """Validates session token from cookie/header against database, verifies expiry and revocation."""
        if not session_token:
            return None

        session = db.execute(
            select(UserSession)
            .where(
                UserSession.session_token == session_token,
                UserSession.is_revoked == False,
            )
        ).scalar_one_or_none()

        if not session:
            return None

        now = datetime.now(timezone.utc)
        if now > session.expires_at.replace(tzinfo=timezone.utc):
            session.is_revoked = True
            db.commit()
            return None

        # Update last accessed
        session.last_accessed_at = now
        db.commit()

        # Fetch active user
        user = db.get(User, session.user_id)
        if not user or not user.is_active:
            return None

        return user

    @staticmethod
    def revoke_session(db: Session, session_token: str) -> bool:
        """Revokes an active session token upon logout."""
        session = db.execute(
            select(UserSession).where(UserSession.session_token == session_token)
        ).scalar_one_or_none()
        if session:
            session.is_revoked = True
            db.commit()
            return True
        return False

    @staticmethod
    def revoke_all_user_sessions(db: Session, user_id: int) -> int:
        """Revokes all sessions for a user (e.g. security reset or account deletion)."""
        count = db.query(UserSession).filter(
            UserSession.user_id == user_id,
            UserSession.is_revoked == False
        ).update({"is_revoked": True})
        db.commit()
        return count

