from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select, func

from backend.app.api.deps import get_db, get_current_user_optional
from backend.app.core.config import settings
from backend.app.models.station import MonitoringStation
from backend.app.models.observation import PollutionObservation
from backend.app.models.alert import AlertRecord
from backend.app.models.audit import IngestionJob
from backend.app.schemas.common import APIResponse
from backend.app.services.data_ingestion import run_ingestion_pipeline
from backend.app.services.ml_forecaster import forecaster
from backend.app.ml.train_models import train_and_evaluate_pipeline

router = APIRouter(prefix="/admin", tags=["Admin & System Health"])


@router.post("/ingest", response_model=APIResponse[Dict[str, Any]])
async def trigger_manual_ingestion(db: Session = Depends(get_db)):
    """Triggers official government data ingestion cycle."""
    job = await run_ingestion_pipeline(db)
    return APIResponse(
        success=job.status == "SUCCESS",
        message=f"Ingestion finished with status: {job.status}",
        data={
            "job_id": job.id,
            "status": job.status,
            "records_ingested": job.records_ingested,
            "error_message": job.error_message,
            "started_at": job.started_at.isoformat() if job.started_at else None,
            "completed_at": job.completed_at.isoformat() if job.completed_at else None,
        },
    )


@router.post("/retrain", response_model=APIResponse[Dict[str, Any]])
def trigger_model_retraining():
    """Triggers ML training pipeline on chronological dataset and updates serialized models."""
    try:
        metadata = train_and_evaluate_pipeline(settings.MODEL_ARTIFACTS_DIR)
        forecaster._load_artifacts()
        return APIResponse(
            success=True,
            message="Model pipeline retraining completed successfully",
            data=metadata,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Model retraining failed: {exc}")


@router.get("/stats", response_model=APIResponse[Dict[str, Any]])
def get_system_admin_stats(db: Session = Depends(get_db)):
    """Returns administrative telemetry: ingestion latency, station availability, model status."""
    total_stations = db.scalar(select(func.count(MonitoringStation.id))) or 0
    total_observations = db.scalar(select(func.count(PollutionObservation.id))) or 0
    total_alerts = db.scalar(select(func.count(AlertRecord.id))) or 0
    unread_alerts = db.scalar(select(func.count(AlertRecord.id)).where(AlertRecord.is_read == False)) or 0

    # Recent ingestion jobs
    jobs_stmt = select(IngestionJob).order_by(IngestionJob.started_at.desc()).limit(5)
    recent_jobs = [
        {
            "id": j.id,
            "source": j.source_name,
            "status": j.status,
            "records": j.records_ingested,
            "started_at": j.started_at.isoformat() if j.started_at else None,
            "duration_sec": round((j.completed_at - j.started_at).total_seconds(), 2) if j.completed_at and j.started_at else 0,
        }
        for j in db.execute(jobs_stmt).scalars().all()
    ]

    return APIResponse(
        success=True,
        data={
            "platform_version": settings.VERSION,
            "environment": settings.ENVIRONMENT,
            "total_stations": total_stations,
            "total_observations": total_observations,
            "total_alerts": total_alerts,
            "unread_alerts": unread_alerts,
            "ml_models_ready": forecaster.is_ready(),
            "ml_model_version": "xgb-v1.0",
            "active_government_adapter": "CPCB / Data.gov.in CAAQMS Adapter",
            "demo_fallback_active": not bool(settings.DATA_GOV_IN_API_KEY),
            "recent_ingestion_jobs": recent_jobs,
        },
    )

