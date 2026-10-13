from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text, select

from backend.app.api.deps import get_db
from backend.app.core.config import settings
from backend.app.models.audit import IngestionJob
from backend.app.schemas.common import HealthCheckResponse, APIResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=APIResponse[HealthCheckResponse])
def get_health_status(db: Session = Depends(get_db)):
    """Health check endpoint to verify database connectivity and operational status."""
    db_connected = False
    try:
        db.execute(text("SELECT 1"))
        db_connected = True
    except Exception:
        db_connected = False

    # Get latest ingestion job
    stmt = select(IngestionJob).order_by(IngestionJob.started_at.desc()).limit(1)
    last_job = db.execute(stmt).scalars().first()
    last_ingestion_time = last_job.completed_at.isoformat() if last_job and last_job.completed_at else None

    data_mode = "live" if bool(settings.DATA_GOV_IN_API_KEY) else "demo"

    return APIResponse(
        success=True,
        message="AirGuard AI operational",
        data=HealthCheckResponse(
            status="healthy" if db_connected else "degraded",
            version=settings.VERSION,
            environment=settings.ENVIRONMENT,
            database_connected=db_connected,
            data_mode=data_mode,
            last_ingestion=last_ingestion_time,
        ),
    )

