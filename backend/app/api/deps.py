from typing import Generator, Optional
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import SessionLocal
from backend.app.models.user import User
from backend.app.services.session_service import SessionService

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login", auto_error=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user_optional(
    request: Request,
    db: Session = Depends(get_db),
    token: Optional[str] = Depends(oauth2_scheme),
) -> Optional[User]:
    # 1. First priority: Check HTTP-only session cookie
    cookie_token = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if cookie_token:
        user_from_cookie = SessionService.validate_session(db, cookie_token)
        if user_from_cookie:
            return user_from_cookie

    # 2. Second priority: Check Bearer token (JWT or session token)
    if not token:
        return None

    # Check if token is a database session token
    user_from_session = SessionService.validate_session(db, token)
    if user_from_session:
        return user_from_session

    # 3. Third priority: Check Firebase ID Token
    try:
        from backend.app.services.firebase_service import verify_firebase_id_token
        claims = verify_firebase_id_token(token)
        uid = claims.get("uid")
        if uid:
            user = db.query(User).filter(User.firebase_uid == uid).first()
            if user:
                return user
    except Exception:
        pass

    # 4. Check if token is a local signed JWT
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            return None
        return db.get(User, int(user_id))
    except JWTError:
        return None


def get_current_user(
    current_user: Optional[User] = Depends(get_current_user_optional),
) -> User:
    if not current_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not current_user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Inactive user")
    return current_user


def get_current_active_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The user does not have sufficient administrative privileges",
        )
    return current_user

