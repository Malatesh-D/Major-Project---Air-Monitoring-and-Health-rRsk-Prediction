import logging
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.app.api.deps import get_db, get_current_user
from backend.app.core.config import settings
from backend.app.core.security import create_access_token, verify_password, get_password_hash
from backend.app.models.user import User
from backend.app.models.preferences import UserPreferences
from backend.app.schemas.common import APIResponse
from backend.app.schemas.user import (
    FirebaseSyncRequest,
    PhoneOTPRequest,
    PhoneRegisterRequest,
    PhoneOTPVerify,
    OTPChallengeOut,
    EmailOTPRequest,
    EmailRegisterRequest,
    EmailOTPVerify,
    EmailOTPChallengeOut,
    TokenOut,
    UserProfileOut,
    UpdateProfileRequest,
    UserRegister,
    UserLogin,
)
from backend.app.services.otp_service import (
    OTPService,
    normalize_phone_number,
    normalize_email,
    DevelopmentOTPProvider,
)
from backend.app.services.session_service import SessionService
from backend.app.services.firebase_service import verify_firebase_id_token

logger = logging.getLogger("airguard.auth")
router = APIRouter(prefix="/auth", tags=["Authentication & Accounts"])


def set_auth_cookie(response: Response, session_token: str) -> None:
    """Sets a secure HTTP-only session cookie adhering to OWASP recommendations."""
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=session_token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True,
        secure=settings.SESSION_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE,
        path="/",
    )


def clear_auth_cookie(response: Response) -> None:
    """Clears the HTTP-only session cookie."""
    response.delete_cookie(
        key=settings.SESSION_COOKIE_NAME,
        path="/",
        secure=settings.SESSION_COOKIE_SECURE,
        samesite=settings.SESSION_COOKIE_SAMESITE,
    )


# -------------------------------------------------------------------------
# 0. Firebase Authentication: Token Verification & User Synchronization
# -------------------------------------------------------------------------

@router.post("/firebase-sync", response_model=APIResponse[TokenOut])
def sync_firebase_user(
    sync_req: FirebaseSyncRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    """
    Primary Firebase Auth Integration Endpoint:
    1. Cryptographically verifies the Firebase ID token using Firebase Admin SDK.
    2. Extracts trusted claims (Firebase UID, verified phone number).
    3. Concurrency-safe lookup or creation of User profile in PostgreSQL/SQLite.
    4. Issues a secure HTTP-only session cookie and returns a session access token.
    """
    try:
        claims = verify_firebase_id_token(sync_req.id_token)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(e))

    firebase_uid = claims.get("uid")
    if not firebase_uid:
        raise HTTPException(status_code=400, detail="Firebase token does not contain a valid user ID (uid).")

    phone_number = claims.get("phone_number")
    now = datetime.now(timezone.utc)

    # Concurrency safe: Lookup existing user by firebase_uid or verified phone_number
    user = None
    if firebase_uid:
        user = db.execute(select(User).where(User.firebase_uid == firebase_uid)).scalar_one_or_none()
    
    if not user and phone_number:
        user = db.execute(select(User).where(User.phone_number == phone_number)).scalar_one_or_none()
        if user:
            # Associate newly authenticated Firebase UID to existing phone account
            user.firebase_uid = firebase_uid

    if not user:
        # Determine if first user in database (grant admin)
        is_first_user = db.execute(select(User)).first() is None
        user = User(
            firebase_uid=firebase_uid,
            phone_number=phone_number,
            is_phone_verified=bool(phone_number),
            phone_verified_at=now if phone_number else None,
            full_name=sync_req.full_name or "AirGuard Member",
            preferred_language=sync_req.preferred_language or "en",
            is_active=True,
            is_admin=is_first_user,
            terms_accepted_at=now if sync_req.terms_accepted else None,
            location_consent_at=now if sync_req.location_consent else None,
            last_login_at=now,
            created_at=now,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        # Initialize user preferences if not existing
        existing_pref = db.query(UserPreferences).filter(UserPreferences.user_id == user.id).first()
        if not existing_pref:
            pref = UserPreferences(
                user_id=user.id,
                preferred_language=sync_req.preferred_language or "en",
            )
            db.add(pref)
            db.commit()
    else:
        # Update existing user verification status and timestamps
        if phone_number and not user.phone_number:
            user.phone_number = phone_number
        if phone_number:
            user.is_phone_verified = True
            if not user.phone_verified_at:
                user.phone_verified_at = now
        if sync_req.full_name and (not user.full_name or user.full_name == "AirGuard User"):
            user.full_name = sync_req.full_name
        if sync_req.location_consent:
            user.location_consent_at = now
        user.last_login_at = now
        db.commit()
        db.refresh(user)

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account has been suspended.")

    # Create server session & set HTTP-only cookie
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")
    user_session = SessionService.create_session(
        db, user_id=user.id, ip_address=client_ip, user_agent=user_agent
    )
    set_auth_cookie(response, user_session.session_token)

    # Return access token
    token = create_access_token(user.id)

    return APIResponse(
        success=True,
        message="Firebase authentication synchronized successfully.",
        data=TokenOut(
            access_token=token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user_id=user.id,
            firebase_uid=user.firebase_uid,
            phone_number=user.phone_number,
            email=user.email,
            full_name=user.full_name,
            preferred_language=user.preferred_language,
            is_admin=user.is_admin,
        ),
    )


# -------------------------------------------------------------------------
# 1. Phone Registration Flow
# -------------------------------------------------------------------------

@router.post("/register", response_model=APIResponse[OTPChallengeOut])
def register_phone(
    req: PhoneRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Step 1 of Registration: Validates E.164 phone number, checks terms consent,
    generates OTP challenge, and initiates verification.
    """
    try:
        norm_phone = normalize_phone_number(req.phone_number)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not req.terms_accepted:
        raise HTTPException(
            status_code=400,
            detail="You must accept the terms of service and privacy policy to register.",
        )

    # Check if verified account already exists
    existing_user = db.execute(
        select(User).where(User.phone_number == norm_phone, User.phone_verified_at.is_not(None))
    ).scalar_one_or_none()
    if existing_user:
        # Generic message or clear guidance to login
        raise HTTPException(
            status_code=400,
            detail="This phone number is already registered. Please proceed to log in.",
        )

    client_ip = request.client.host if request.client else None
    challenge, dev_otp, err = OTPService.create_challenge(
        db, norm_phone, purpose="register", ip_address=client_ip
    )
    if err:
        raise HTTPException(status_code=429, detail=err)

    return APIResponse(
        success=True,
        message="Verification code generated and dispatched.",
        data=OTPChallengeOut(
            phone_number=norm_phone,
            purpose="register",
            expires_in_seconds=settings.OTP_EXPIRY_MINUTES * 60,
            cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
            dev_otp=dev_otp,
        ),
    )


# -------------------------------------------------------------------------
# 2. Phone Login Flow (Request OTP)
# -------------------------------------------------------------------------

@router.post("/request-otp", response_model=APIResponse[OTPChallengeOut])
def request_otp(
    req: PhoneOTPRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Step 1 of Login / Verification: Initiates short-lived OTP challenge.
    Protects against phone-enumeration attacks.
    """
    try:
        norm_phone = normalize_phone_number(req.phone_number)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Rate limiting & challenge creation
    client_ip = request.client.host if request.client else None
    challenge, dev_otp, err = OTPService.create_challenge(
        db, norm_phone, purpose=req.purpose, ip_address=client_ip
    )
    if err:
        raise HTTPException(status_code=429, detail=err)

    return APIResponse(
        success=True,
        message="If the phone number is valid, a verification code has been dispatched.",
        data=OTPChallengeOut(
            phone_number=norm_phone,
            purpose=req.purpose,
            expires_in_seconds=settings.OTP_EXPIRY_MINUTES * 60,
            cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
            dev_otp=dev_otp,
        ),
    )


# -------------------------------------------------------------------------
# 3. Resend OTP
# -------------------------------------------------------------------------

@router.post("/resend-otp", response_model=APIResponse[OTPChallengeOut])
def resend_otp(
    req: PhoneOTPRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Resends OTP subject to strict cooldown and rate limit policy."""
    return request_otp(req, request, db)


# -------------------------------------------------------------------------
# 4. Verify OTP & Establish Session
# -------------------------------------------------------------------------

@router.post("/verify-otp", response_model=APIResponse[TokenOut])
def verify_otp(
    req: PhoneOTPVerify,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    """
    Step 2 of Registration or Login:
    Verifies OTP with single-use guarantee, creates user account if new,
    issues secure HTTP-only session cookie, and returns access token.
    """
    try:
        norm_phone = normalize_phone_number(req.phone_number)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Verify Challenge
    is_valid, err_msg = OTPService.verify_challenge(
        db, norm_phone, candidate_otp=req.otp, purpose=req.purpose
    )
    if not is_valid:
        raise HTTPException(status_code=400, detail=err_msg or "Verification failed.")

    now = datetime.now(timezone.utc)

    # Find or Create User
    user = db.execute(select(User).where(User.phone_number == norm_phone)).scalar_one_or_none()
    if not user:
        # Determine if first user
        is_first_user = db.execute(select(User)).first() is None
        user = User(
            phone_number=norm_phone,
            phone_verified_at=now,
            full_name=req.full_name or "AirGuard User",
            preferred_language=req.preferred_language or "en",
            is_active=True,
            is_admin=is_first_user,
            terms_accepted_at=now if req.terms_accepted else None,
            location_consent_at=now if req.location_consent else None,
            created_at=now,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        # Initialize user preferences if not existing
        existing_pref = db.query(UserPreferences).filter(UserPreferences.user_id == user.id).first()
        if not existing_pref:
            pref = UserPreferences(
                user_id=user.id,
                preferred_language=req.preferred_language or "en",
            )
            db.add(pref)
            db.commit()
    else:
        # Existing user logging in: ensure verified timestamp is recorded
        if not user.phone_verified_at:
            user.phone_verified_at = now
        if req.full_name and not user.full_name:
            user.full_name = req.full_name
        if req.location_consent:
            user.location_consent_at = now
        db.commit()
        db.refresh(user)

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account has been suspended.")

    # Create Database Session
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")
    user_session = SessionService.create_session(
        db, user_id=user.id, ip_address=client_ip, user_agent=user_agent
    )

    # Set HTTP-only Cookie
    set_auth_cookie(response, user_session.session_token)

    # Also issue a signed JWT access token for API/mobile clients
    access_token = create_access_token(user.id)

    return APIResponse(
        success=True,
        message="Authentication successful.",
        data=TokenOut(
            access_token=access_token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user_id=user.id,
            phone_number=user.phone_number,
            email=user.email,
            full_name=user.full_name,
            preferred_language=user.preferred_language,
            is_admin=user.is_admin,
        ),
    )


def _issue_session_token_response(
    db: Session,
    request: Request,
    response: Response,
    user: User,
    message: str = "Authentication successful.",
) -> APIResponse[TokenOut]:
    """Creates a DB session, sets HTTP-only cookie, and returns signed JWT TokenOut."""
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")
    user_session = SessionService.create_session(
        db, user_id=user.id, ip_address=client_ip, user_agent=user_agent
    )
    set_auth_cookie(response, user_session.session_token)
    access_token = create_access_token(user.id)

    return APIResponse(
        success=True,
        message=message,
        data=TokenOut(
            access_token=access_token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user_id=user.id,
            firebase_uid=user.firebase_uid,
            phone_number=user.phone_number,
            email=user.email,
            full_name=user.full_name,
            preferred_language=user.preferred_language,
            is_admin=user.is_admin,
        ),
    )


# -------------------------------------------------------------------------
# 4B. Free Real-OTP Authentication via Email (No Firebase SMS Billing)
# -------------------------------------------------------------------------

@router.post("/email/register", response_model=APIResponse[EmailOTPChallengeOut])
def register_email(
    req: EmailRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Step 1 of Free Email Registration: validates email & consent, sends 6-digit OTP."""
    try:
        norm_email = normalize_email(req.email)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if req.phone_number:
        try:
            normalize_phone_number(req.phone_number)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    if not req.terms_accepted:
        raise HTTPException(
            status_code=400,
            detail="You must accept the terms of service and privacy policy to register.",
        )

    existing_user = db.execute(select(User).where(User.email == norm_email)).scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="An account with this email is already registered. Please sign in instead.",
        )

    client_ip = request.client.host if request.client else None
    _, dev_otp, err, channel, err_status = OTPService.create_email_challenge(
        db, norm_email, purpose="register", ip_address=client_ip
    )
    if err:
        raise HTTPException(status_code=err_status, detail=err)

    return APIResponse(
        success=True,
        message="Verification code sent to your email address.",
        data=EmailOTPChallengeOut(
            email=norm_email,
            purpose="register",
            expires_in_seconds=settings.OTP_EXPIRY_MINUTES * 60,
            cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
            delivery_channel=channel,
            dev_otp=dev_otp,
        ),
    )


@router.post("/email/request-otp", response_model=APIResponse[EmailOTPChallengeOut])
def request_email_otp(
    req: EmailOTPRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Step 1 of Free Email Login: generates and emails a 6-digit OTP challenge."""
    try:
        norm_email = normalize_email(req.email)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    client_ip = request.client.host if request.client else None
    _, dev_otp, err, channel, err_status = OTPService.create_email_challenge(
        db, norm_email, purpose=req.purpose, ip_address=client_ip
    )
    if err:
        raise HTTPException(status_code=err_status, detail=err)

    return APIResponse(
        success=True,
        message="Verification code sent to your email address.",
        data=EmailOTPChallengeOut(
            email=norm_email,
            purpose=req.purpose,
            expires_in_seconds=settings.OTP_EXPIRY_MINUTES * 60,
            cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
            delivery_channel=channel,
            dev_otp=dev_otp,
        ),
    )


@router.post("/email/resend-otp", response_model=APIResponse[EmailOTPChallengeOut])
def resend_email_otp(
    req: EmailOTPRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Resends an email OTP challenge subject to cooldown."""
    return request_email_otp(req, request, db)


@router.post("/email/verify-otp", response_model=APIResponse[TokenOut])
def verify_email_otp(
    req: EmailOTPVerify,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    """Step 2 of Free Email Auth: verifies 6-digit email OTP, creates/logs in user, returns session & JWT."""
    try:
        norm_email = normalize_email(req.email)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    norm_phone: Optional[str] = None
    if req.phone_number:
        try:
            norm_phone = normalize_phone_number(req.phone_number)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    is_valid, err_msg = OTPService.verify_email_challenge(
        db, norm_email, candidate_otp=req.otp, purpose=req.purpose
    )
    if not is_valid:
        raise HTTPException(status_code=400, detail=err_msg or "Verification failed.")

    now = datetime.now(timezone.utc)
    user = db.execute(select(User).where(User.email == norm_email)).scalar_one_or_none()

    if not user:
        is_first_user = db.execute(select(User)).first() is None
        # Attach optional phone only if not already linked to another user
        safe_phone = None
        if norm_phone:
            phone_owner = db.execute(select(User).where(User.phone_number == norm_phone)).scalar_one_or_none()
            if not phone_owner:
                safe_phone = norm_phone

        user = User(
            email=norm_email,
            phone_number=safe_phone,
            full_name=req.full_name or norm_email.split("@")[0],
            preferred_language=req.preferred_language or "en",
            is_active=True,
            is_admin=is_first_user,
            terms_accepted_at=now if req.terms_accepted else None,
            location_consent_at=now if req.location_consent else None,
            last_login_at=now,
            created_at=now,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        existing_pref = db.query(UserPreferences).filter(UserPreferences.user_id == user.id).first()
        if not existing_pref:
            db.add(
                UserPreferences(
                    user_id=user.id,
                    preferred_language=req.preferred_language or "en",
                )
            )
            db.commit()
    else:
        if req.full_name and not user.full_name:
            user.full_name = req.full_name
        if req.location_consent and not user.location_consent_at:
            user.location_consent_at = now
        user.last_login_at = now
        db.commit()
        db.refresh(user)

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account has been suspended.")

    return _issue_session_token_response(db, request, response, user, "Email verification successful.")


# -------------------------------------------------------------------------
# 5. Logout & Session Revocation
# -------------------------------------------------------------------------

@router.post("/logout", response_model=APIResponse[bool])
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    """Revokes session token and clears the authentication cookie."""
    cookie_token = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if cookie_token:
        SessionService.revoke_session(db, cookie_token)

    clear_auth_cookie(response)
    return APIResponse(success=True, message="Successfully logged out.", data=True)


# -------------------------------------------------------------------------
# 6. Current User Profile (/me)
# -------------------------------------------------------------------------

@router.get("/me", response_model=APIResponse[UserProfileOut])
def get_me(current_user: User = Depends(get_current_user)):
    """Returns current authenticated profile with verification and consent timestamps."""
    return APIResponse(success=True, data=UserProfileOut.model_validate(current_user))


@router.patch("/me", response_model=APIResponse[UserProfileOut])
def update_profile(
    update_data: UpdateProfileRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Updates user profile settings (display name, language, location consent)."""
    if update_data.full_name is not None:
        current_user.full_name = update_data.full_name
    if update_data.preferred_language is not None:
        current_user.preferred_language = update_data.preferred_language
        if current_user.preferences:
            current_user.preferences.preferred_language = update_data.preferred_language
    if update_data.location_consent is not None:
        current_user.location_consent_at = datetime.now(timezone.utc) if update_data.location_consent else None

    db.commit()
    db.refresh(current_user)
    return APIResponse(success=True, message="Profile updated successfully.", data=UserProfileOut.model_validate(current_user))


# -------------------------------------------------------------------------
# 7. Account Deletion (GDPR / Data Privacy)
# -------------------------------------------------------------------------

@router.delete("/account", response_model=APIResponse[bool])
def delete_account(
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Permanently deletes the user account, associated sessions, and preferences."""
    user_id = current_user.id
    SessionService.revoke_all_user_sessions(db, user_id)
    db.delete(current_user)
    db.commit()

    clear_auth_cookie(response)
    return APIResponse(
        success=True,
        message="Your account and all associated personal data have been permanently deleted.",
        data=True,
    )


# -------------------------------------------------------------------------
# 8. Development-Only Helper: Inspect Latest OTP
# -------------------------------------------------------------------------

@router.get("/dev-otp", response_model=APIResponse[dict])
def get_dev_otp_inspection(phone_number: str):
    """
    SAFE DEVELOPMENT-ONLY VERIFICATION MECHANISM.
    Returns the latest OTP for local development without paying for SMS.
    STRICTLY DISABLED in production environments.
    """
    if settings.ENVIRONMENT.lower() == "production":
        raise HTTPException(
            status_code=403,
            detail="Development OTP inspection is strictly disabled in production environments.",
        )

    try:
        norm_phone = normalize_phone_number(phone_number)
    except ValueError:
        norm_phone = phone_number

    dev_otp = DevelopmentOTPProvider.get_latest_dev_otp(norm_phone)
    if not dev_otp:
        raise HTTPException(
            status_code=404,
            detail="No active development OTP found for this phone number.",
        )

    return APIResponse(
        success=True,
        message="Development OTP inspection retrieved.",
        data={"phone_number": norm_phone, "latest_otp": dev_otp},
    )
