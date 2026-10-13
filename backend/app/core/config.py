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
    
    # Security
    SECRET_KEY: str = "airguard-ai-secret-key-development-minimum-32-chars-long"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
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
