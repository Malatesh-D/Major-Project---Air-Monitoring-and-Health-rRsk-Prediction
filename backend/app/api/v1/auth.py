from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.app.api.deps import get_db, get_current_user
from backend.app.core.config import settings
from backend.app.core.security import verify_password, get_password_hash, create_access_token
from backend.app.models.user import User
from backend.app.models.preferences import UserPreferences
from backend.app.schemas.common import APIResponse
from backend.app.schemas.user import UserRegister, UserLogin, TokenOut, UserProfileOut

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=APIResponse[TokenOut])
def register(user_in: UserRegister, db: Session = Depends(get_db)):
    """Registers a new user account."""
    existing = db.execute(select(User).where(User.email == user_in.email)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    # First user can be made admin
    is_admin = db.execute(select(User)).first() is None

    user = User(
        email=user_in.email,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        is_active=True,
        is_admin=is_admin,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Initialize default preferences
    pref = UserPreferences(user_id=user.id)
    db.add(pref)
    db.commit()

    token = create_access_token(user.id)
    return APIResponse(
        success=True,
        message="Registration successful",
        data=TokenOut(
            access_token=token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user_id=user.id,
            email=user.email,
            full_name=user.full_name,
            is_admin=user.is_admin,
        ),
    )


@router.post("/login", response_model=APIResponse[TokenOut])
def login(login_in: UserLogin, db: Session = Depends(get_db)):
    """Authenticates credentials and returns a JWT bearer token."""
    user = db.execute(select(User).where(User.email == login_in.email)).scalar_one_or_none()
    if not user or not verify_password(login_in.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Account is disabled")

    token = create_access_token(user.id)
    return APIResponse(
        success=True,
        message="Login successful",
        data=TokenOut(
            access_token=token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user_id=user.id,
            email=user.email,
            full_name=user.full_name,
            is_admin=user.is_admin,
        ),
    )


@router.get("/me", response_model=APIResponse[UserProfileOut])
def get_me(current_user: User = Depends(get_current_user)):
    """Returns the authenticated user profile."""
    return APIResponse(success=True, data=UserProfileOut.model_validate(current_user))

