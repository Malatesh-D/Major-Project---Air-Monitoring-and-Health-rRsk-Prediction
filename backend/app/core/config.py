from typing import List, Any
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, field_validator


class Settings(BaseSettings):
    PROJECT_NAME: str = "AirGuard AI"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Environment
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug(cls, v: Any) -> bool:
        if isinstance(v, str):
            return v.lower() in ("true", "1", "yes", "development", "dev", "debug")
        return bool(v)
    
    # Database
    DATABASE_URL: str = "sqlite:///./airguard.db"  # Defaults to SQLite; override with postgresql+psycopg2://user:pass@localhost:5432/airguard in Docker/Production
    
    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    
    # Security & Sessions
    SECRET_KEY: str = "airguard-ai-secret-key-development-minimum-32-chars-long"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    SESSION_COOKIE_NAME: str = "airguard_session"
    SESSION_COOKIE_SECURE: bool = False  # Set to True in production (HTTPS)
    SESSION_COOKIE_SAMESITE: str = "lax"  # lax or strict
    
    # Firebase Authentication
    FIREBASE_PROJECT_ID: str = "airguard-ai-dev"
    FIREBASE_CREDENTIALS_PATH: str = ""  # Path to serviceAccountKey.json if using file
    FIREBASE_SERVICE_ACCOUNT_JSON: str = ""  # Raw JSON string if using env variable
    FIREBASE_AUTH_EMULATOR_HOST: str = ""  # e.g. "localhost:9099" if using emulator
    ALLOW_MOCK_FIREBASE_IN_DEV: bool = True  # Allows mocked/simulated Firebase verification in test & dev when credentials are not yet linked

    # Phone Number & OTP Authentication
    OTP_EXPIRY_MINUTES: int = 5
    OTP_MAX_ATTEMPTS: int = 3
    OTP_RESEND_COOLDOWN_SECONDS: int = 60
    OTP_PROVIDER_MODE: str = "development"  # "development" | "production" (SMS)
    SMS_PROVIDER_API_KEY: str = ""
    SMS_PROVIDER_SENDER_ID: str = "AIRGRD"

    # Free Real-OTP Email Delivery (Resend HTTPS API or SMTP such as Gmail App Password)
    EMAIL_PROVIDER: str = "auto"  # "auto" | "resend" | "smtp" | "development"
    RESEND_API_KEY: str = ""
    RESEND_FROM_EMAIL: str = "AirGuard AI <onboarding@resend.dev>"
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""

    @field_validator("OTP_PROVIDER_MODE")
    @classmethod
    def validate_otp_provider_mode(cls, v: str, info: Any) -> str:
        v = v.lower()
        if v not in ("development", "production"):
            raise ValueError("OTP_PROVIDER_MODE must be either 'development' or 'production'")
        return v

    def validate_production_security(self) -> None:
        """Fails startup if insecure development mode or default secret keys are enabled in production."""
        if self.ENVIRONMENT.lower() == "production":
            if self.ALLOW_MOCK_FIREBASE_IN_DEV:
                raise RuntimeError(
                    "FATAL SECURITY VIOLATION: ALLOW_MOCK_FIREBASE_IN_DEV cannot be True in production."
                )
            if "development" in self.SECRET_KEY.lower() or len(self.SECRET_KEY) < 32:
                raise RuntimeError(
                    "FATAL SECURITY VIOLATION: Insecure or default SECRET_KEY detected in production environment."
                )
            if not self.SESSION_COOKIE_SECURE:
                raise RuntimeError(
                    "FATAL SECURITY VIOLATION: SESSION_COOKIE_SECURE must be True in production environments."
                )
    
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ]
    
    # Government & Data APIs
    DATA_GOV_IN_API_KEY: str = ""  # Set via environment variable if available
    CPCB_API_BASE_URL: str = "https://airquality.cpcb.gov.in/AQI_India/"
    ENABLE_DEMO_DATA_FALLBACK: bool = True
    
    # Alert Configuration
    ALERT_DEDUPLICATION_WINDOW_MINUTES: int = 60
    DEFAULT_AQI_ALERT_THRESHOLD: int = 150  # Unhealthy for sensitive groups
    
    # ML Models path
    MODEL_ARTIFACTS_DIR: str = "./ml_artifacts"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
