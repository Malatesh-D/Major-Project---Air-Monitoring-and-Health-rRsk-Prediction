import json
import logging
import os
from typing import Optional, Dict, Any

from backend.app.core.config import settings

logger = logging.getLogger("airguard.firebase")

_firebase_app_initialized = False


def initialize_firebase_admin():
    """
    Initializes Firebase Admin SDK singleton with server-side credentials.
    Supports credentials file path, raw JSON environment variable, or Google Application Default Credentials.
    """
    global _firebase_app_initialized
    if _firebase_app_initialized:
        return

    try:
        import firebase_admin
        from firebase_admin import credentials

        # If already initialized by other module
        if firebase_admin._apps:
            _firebase_app_initialized = True
            return

        cred = None
        if settings.FIREBASE_SERVICE_ACCOUNT_JSON:
            try:
                cert_dict = json.loads(settings.FIREBASE_SERVICE_ACCOUNT_JSON)
                cred = credentials.Certificate(cert_dict)
                logger.info("Firebase Admin initialized via FIREBASE_SERVICE_ACCOUNT_JSON.")
            except Exception as e:
                logger.warning(f"Could not parse FIREBASE_SERVICE_ACCOUNT_JSON: {e}")

        elif settings.FIREBASE_CREDENTIALS_PATH and os.path.exists(settings.FIREBASE_CREDENTIALS_PATH):
            cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
            logger.info(f"Firebase Admin initialized via service account file: {settings.FIREBASE_CREDENTIALS_PATH}")

        if cred:
            firebase_admin.initialize_app(cred, {"projectId": settings.FIREBASE_PROJECT_ID})
        else:
            # Fall back to default project or application default credentials
            firebase_admin.initialize_app(options={"projectId": settings.FIREBASE_PROJECT_ID})
            logger.info(f"Firebase Admin initialized with project ID: {settings.FIREBASE_PROJECT_ID}")

        _firebase_app_initialized = True

    except Exception as exc:
        logger.warning(f"Firebase Admin initialization deferred: {exc}")


def verify_firebase_id_token(id_token: str, check_revoked: bool = False) -> Dict[str, Any]:
    """
    Verifies a Firebase ID token using the official Firebase Admin SDK.
    Returns decoded token dictionary containing 'uid', 'phone_number', etc.
    Raises ValueError on invalid, expired, or revoked tokens.
    """
    if not id_token:
        raise ValueError("Missing ID token")

    # In local testing or zero-budget development where Firebase service account is not yet configured,
    # allow secure mocked token verification for automated tests and local dev
    if settings.ALLOW_MOCK_FIREBASE_IN_DEV and id_token.startswith("mock_firebase_token:"):
        # Format: mock_firebase_token:<uid>:<phone>
        parts = id_token.split(":")
        uid = parts[1] if len(parts) > 1 else "mock-user-123"
        phone = parts[2] if len(parts) > 2 else "+919876543210"
        return {
            "uid": uid,
            "sub": uid,
            "phone_number": phone,
            "firebase": {"sign_in_provider": "phone"},
            "auth_time": 1700000000,
        }

    try:
        from firebase_admin import auth

        initialize_firebase_admin()
        decoded_claims = auth.verify_id_token(id_token, check_revoked=check_revoked)
        return decoded_claims
    except Exception as exc:
        logger.warning(f"Firebase token verification failed: {exc}")
        raise ValueError(f"Invalid or expired Firebase authentication token: {exc}")
