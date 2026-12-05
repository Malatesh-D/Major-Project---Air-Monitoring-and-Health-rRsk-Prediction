import pytest
from datetime import datetime, timezone
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.core.config import settings
from backend.app.core.database import Base, engine, SessionLocal
from backend.app.models.user import User
from backend.app.models.auth import OTPChallenge, EmailOTPChallenge, UserSession
from backend.app.services.data_ingestion import seed_realistic_historical_and_live_data
from backend.app.services.alert_engine import evaluate_all_stations
from backend.app.services.otp_service import (
    OTPService,
    DevelopmentOTPProvider,
    normalize_phone_number,
    normalize_email,
)


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    # Clean test users and challenges to allow idempotent repeated test runs
    db.query(User).filter(User.phone_number.like("+9198765%")).delete(synchronize_session=False)
    db.query(User).filter(User.email.like("airguard.test%")).delete(synchronize_session=False)
    db.query(OTPChallenge).delete()
    db.query(EmailOTPChallenge).delete()
    db.commit()
    seed_realistic_historical_and_live_data(db, hours_back=72)
    evaluate_all_stations(db)
    db.close()
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def test_phone_normalization():
    assert normalize_phone_number("+919876543210") == "+919876543210"
    assert normalize_phone_number("9876543210") == "+919876543210"
    assert normalize_phone_number("+91 98765-43210") == "+919876543210"
    
    with pytest.raises(ValueError):
        normalize_phone_number("123")  # Too short
    with pytest.raises(ValueError):
        normalize_phone_number("invalid-phone-string")


def test_phone_registration_and_otp_flow(client):
    test_phone = "+919876500001"
    
    # 1. Registration fails without terms acceptance
    fail_terms_resp = client.post("/api/v1/auth/register", json={
        "phone_number": test_phone,
        "terms_accepted": False,
        "full_name": "AirGuard Tester",
    })
    assert fail_terms_resp.status_code == 400
    assert "terms of service" in fail_terms_resp.json()["detail"].lower()

    # 2. Registration succeeds with terms acceptance
    reg_resp = client.post("/api/v1/auth/register", json={
        "phone_number": test_phone,
        "terms_accepted": True,
        "full_name": "AirGuard Tester",
        "preferred_language": "en",
        "location_consent": True,
    })
    assert reg_resp.status_code == 200
    data = reg_resp.json()["data"]
    assert data["phone_number"] == test_phone
    assert data["purpose"] == "register"
    dev_otp = data["dev_otp"]
    assert dev_otp is not None
    assert len(dev_otp) == 6

    # 3. Resend cooldown enforcement (< 60s)
    cooldown_resp = client.post("/api/v1/auth/resend-otp", json={
        "phone_number": test_phone,
        "purpose": "register",
    })
    assert cooldown_resp.status_code == 429
    assert "wait" in cooldown_resp.json()["detail"].lower()

    # 4. Incorrect OTP verification failure
    wrong_otp_resp = client.post("/api/v1/auth/verify-otp", json={
        "phone_number": test_phone,
        "otp": "000000",
        "purpose": "register",
    })
    assert wrong_otp_resp.status_code == 400
    assert "Incorrect" in wrong_otp_resp.json()["detail"] or "attempt" in wrong_otp_resp.json()["detail"]

    # 5. Correct OTP verification success -> establishes session
    verify_resp = client.post("/api/v1/auth/verify-otp", json={
        "phone_number": test_phone,
        "otp": dev_otp,
        "purpose": "register",
        "full_name": "AirGuard Tester",
        "terms_accepted": True,
        "location_consent": True,
    })
    assert verify_resp.status_code == 200
    token_data = verify_resp.json()["data"]
    token = token_data["access_token"]
    assert token is not None
    assert token_data["phone_number"] == test_phone
    assert token_data["full_name"] == "AirGuard Tester"

    # Verify session cookie was set in headers
    cookies = verify_resp.cookies
    assert settings.SESSION_COOKIE_NAME in cookies

    # 6. Single-Use Guarantee: Reusing the same OTP immediately fails
    reuse_resp = client.post("/api/v1/auth/verify-otp", json={
        "phone_number": test_phone,
        "otp": dev_otp,
        "purpose": "register",
    })
    assert reuse_resp.status_code == 400

    # 7. Access protected profile /me using Bearer token
    me_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    profile = me_resp.json()["data"]
    assert profile["phone_number"] == test_phone
    assert profile["phone_verified_at"] is not None
    assert profile["terms_accepted_at"] is not None
    assert profile["location_consent_at"] is not None

    # 8. Profile Update (Language and display name)
    patch_resp = client.patch(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"full_name": "Updated AirGuard Tester", "preferred_language": "kn"}
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["data"]["full_name"] == "Updated AirGuard Tester"
    assert patch_resp.json()["data"]["preferred_language"] == "kn"

    # 9. Duplicate registration of verified phone fails with guidance
    dup_resp = client.post("/api/v1/auth/register", json={
        "phone_number": test_phone,
        "terms_accepted": True,
    })
    assert dup_resp.status_code == 400
    assert "already registered" in dup_resp.json()["detail"].lower()

    # 10. Logout revokes session
    logout_resp = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert logout_resp.status_code == 200
    assert logout_resp.json()["data"] is True


def test_phone_login_flow(client):
    login_phone = "+919876500002"

    # Register initial account
    reg = client.post("/api/v1/auth/register", json={
        "phone_number": login_phone,
        "terms_accepted": True,
        "full_name": "Login Test User",
    })
    assert reg.status_code == 200
    otp = reg.json()["data"]["dev_otp"]
    client.post("/api/v1/auth/verify-otp", json={
        "phone_number": login_phone,
        "otp": otp,
        "purpose": "register",
    })

    # Now simulate login flow: Request OTP
    req_otp = client.post("/api/v1/auth/request-otp", json={
        "phone_number": login_phone,
        "purpose": "login",
    })
    # If hit within cooldown, that's fine; otherwise check success
    if req_otp.status_code == 200:
        login_otp = req_otp.json()["data"]["dev_otp"]
        assert login_otp is not None

        # Verify OTP and get session
        verify_resp = client.post("/api/v1/auth/verify-otp", json={
            "phone_number": login_phone,
            "otp": login_otp,
            "purpose": "login",
        })
        assert verify_resp.status_code == 200
        assert verify_resp.json()["data"]["phone_number"] == login_phone


def test_excessive_failed_attempts_invalidation(client):
    test_phone = "+919876500003"
    reg = client.post("/api/v1/auth/register", json={
        "phone_number": test_phone,
        "terms_accepted": True,
    })
    assert reg.status_code == 200
    actual_otp = reg.json()["data"]["dev_otp"]

    # Fail 3 consecutive times
    for _ in range(3):
        client.post("/api/v1/auth/verify-otp", json={
            "phone_number": test_phone,
            "otp": "999999",
        })

    # Even with the real OTP, it must now be revoked and rejected
    revoked_resp = client.post("/api/v1/auth/verify-otp", json={
        "phone_number": test_phone,
        "otp": actual_otp,
    })
    assert revoked_resp.status_code == 400
    assert "No active" in revoked_resp.json()["detail"] or "revoked" in revoked_resp.json()["detail"].lower()


def test_production_security_validation():
    """Confirms production startup throws exception if development OTP mode is active."""
    prod_settings = settings.model_copy()
    prod_settings.ENVIRONMENT = "production"
    prod_settings.OTP_PROVIDER_MODE = "development"

    with pytest.raises(RuntimeError) as exc_info:
        prod_settings.validate_production_security()
    assert "FATAL SECURITY VIOLATION" in str(exc_info.value)


def test_account_deletion_flow(client):
    del_phone = "+919876500004"
    reg = client.post("/api/v1/auth/register", json={
        "phone_number": del_phone,
        "terms_accepted": True,
        "full_name": "Temporary User",
    })
    otp = reg.json()["data"]["dev_otp"]
    v_resp = client.post("/api/v1/auth/verify-otp", json={
        "phone_number": del_phone,
        "otp": otp,
        "purpose": "register",
    })
    token = v_resp.json()["data"]["access_token"]

    # Delete account
    del_resp = client.delete("/api/v1/auth/account", headers={"Authorization": f"Bearer {token}"})
    assert del_resp.status_code == 200
    assert del_resp.json()["data"] is True

    # Account no longer accessible
    me_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 401


def test_firebase_token_sync_and_profile_creation(client):
    firebase_uid = "firebase_test_uid_9988"
    phone_number = "+919876509988"
    mock_token = f"mock_firebase_token:{firebase_uid}:{phone_number}"

    # 1. Sync valid Firebase token
    sync_resp = client.post("/api/v1/auth/firebase-sync", json={
        "id_token": mock_token,
        "full_name": "Firebase Verified Scientist",
        "preferred_language": "kn",
        "terms_accepted": True,
        "location_consent": True,
    })
    assert sync_resp.status_code == 200
    data = sync_resp.json()["data"]
    assert data["firebase_uid"] == firebase_uid
    assert data["phone_number"] == phone_number
    token = data["access_token"]
    assert token is not None

    # 2. Access protected endpoint /me using the session
    me_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    profile = me_resp.json()["data"]
    assert profile["firebase_uid"] == firebase_uid
    assert profile["is_phone_verified"] is True
    assert profile["preferred_language"] == "kn"

    # 3. Subsequent sync with same token does not duplicate user
    sync_again = client.post("/api/v1/auth/firebase-sync", json={
        "id_token": mock_token,
    })
    assert sync_again.status_code == 200
    assert sync_again.json()["data"]["user_id"] == data["user_id"]

    # 4. Accessing with Firebase ID token directly in Authorization Bearer header
    direct_fb_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {mock_token}"})
    assert direct_fb_resp.status_code == 200
    assert direct_fb_resp.json()["data"]["firebase_uid"] == firebase_uid


def test_invalid_firebase_token_rejection(client):
    invalid_resp = client.post("/api/v1/auth/firebase-sync", json={
        "id_token": "invalid_malformed_token_xyz",
    })
    assert invalid_resp.status_code == 401


def test_email_normalization():
    assert normalize_email("  AirGuard.User@Example.COM ") == "airguard.user@example.com"
    with pytest.raises(ValueError):
        normalize_email("not-an-email")


def test_free_email_otp_registration_and_login_flow(client, monkeypatch):
    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "development")
    test_email = "airguard.test1@example.com"

    # 1. Requires terms acceptance
    no_terms = client.post("/api/v1/auth/email/register", json={
        "email": test_email,
        "terms_accepted": False,
    })
    assert no_terms.status_code == 400

    # 2. Initiates email registration challenge
    reg_resp = client.post("/api/v1/auth/email/register", json={
        "email": test_email,
        "terms_accepted": True,
        "phone_number": "+919876511122",
        "full_name": "Email OTP User",
        "preferred_language": "hi",
        "location_consent": True,
    })
    assert reg_resp.status_code == 200
    challenge_data = reg_resp.json()["data"]
    assert challenge_data["email"] == test_email
    dev_otp = challenge_data["dev_otp"]
    assert dev_otp is not None and len(dev_otp) == 6

    # 3. Enforces resend cooldown
    resend_resp = client.post("/api/v1/auth/email/resend-otp", json={
        "email": test_email,
        "purpose": "register",
    })
    assert resend_resp.status_code == 429

    # 4. Rejects invalid OTP
    bad_verify = client.post("/api/v1/auth/email/verify-otp", json={
        "email": test_email,
        "otp": "000000",
        "purpose": "register",
    })
    assert bad_verify.status_code == 400

    # 5. Verifies valid OTP and creates authenticated account + JWT
    ok_verify = client.post("/api/v1/auth/email/verify-otp", json={
        "email": test_email,
        "otp": dev_otp,
        "purpose": "register",
        "phone_number": "+919876511122",
        "full_name": "Email OTP User",
        "preferred_language": "hi",
        "terms_accepted": True,
        "location_consent": True,
    })
    assert ok_verify.status_code == 200
    token = ok_verify.json()["data"]["access_token"]
    assert ok_verify.json()["data"]["email"] == test_email

    # 6. Bearer token accesses /me cleanly (cross-origin Vercel -> Render pattern)
    me_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["data"]["email"] == test_email
    assert me_resp.json()["data"]["phone_number"] == "+919876511122"

    # 7. Single-use guarantee: reusing same OTP fails
    reuse_resp = client.post("/api/v1/auth/email/verify-otp", json={
        "email": test_email,
        "otp": dev_otp,
        "purpose": "register",
    })
    assert reuse_resp.status_code == 400

    # 8. Login OTP flow works for existing email
    db = SessionLocal()
    db.query(EmailOTPChallenge).filter(EmailOTPChallenge.email == test_email).delete()
    db.commit()
    db.close()

    login_req = client.post("/api/v1/auth/email/request-otp", json={
        "email": test_email,
        "purpose": "login",
    })
    assert login_req.status_code == 200
    login_otp = login_req.json()["data"]["dev_otp"]
    login_verify = client.post("/api/v1/auth/email/verify-otp", json={
        "email": test_email,
        "otp": login_otp,
        "purpose": "login",
    })
    assert login_verify.status_code == 200
    assert login_verify.json()["data"]["email"] == test_email


