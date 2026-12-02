from typing import List, Optional
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.app.api.deps import get_db
from backend.app.models.station import MonitoringStation
from backend.app.schemas.common import APIResponse
from backend.app.schemas.forecast import StationForecastOut, ModelPerformanceMetric
from backend.app.services.ml_forecaster import forecaster

router = APIRouter(prefix="/forecasts", tags=["Forecasts"])


@router.get("", response_model=APIResponse[StationForecastOut])
def get_station_forecasts(
    station_id: Optional[int] = Query(None, description="Station ID (defaults to primary station)"),
    db: Session = Depends(get_db),
):
    """
    Executes ML inference pipeline for multi-horizon air quality forecasting (+1h, +3h, +6h, +24h).
    Returns confidence intervals and SHAP explainability attributes.
    """
    target_station_id = station_id
    if not target_station_id:
        st = db.execute(select(MonitoringStation).limit(1)).scalar_one_or_none()
        if not st:
            raise HTTPException(status_code=404, detail="No stations configured")
        target_station_id = st.id

    result = forecaster.predict_station_forecasts(db, target_station_id)
    if not result:
        raise HTTPException(
            status_code=422,
            detail="Insufficient historical observations for this station to produce a reliable ML forecast",
        )

    return APIResponse(success=True, data=result)


@router.get("/all", response_model=APIResponse[List[StationForecastOut]])
def get_all_stations_forecasts(db: Session = Depends(get_db)):
    """Executes ML forecasts for all active stations across all horizons."""
    stations = db.execute(select(MonitoringStation).where(MonitoringStation.is_active == True)).scalars().all()
    all_forecasts = []
    for s in stations:
        res = forecaster.predict_station_forecasts(db, s.id)
        if res:
            all_forecasts.append(res)
    return APIResponse(success=True, data=all_forecasts)


@router.get("/performance", response_model=APIResponse[List[ModelPerformanceMetric]])
def get_model_evaluation_metrics():
    """Returns validated test metrics (MAE, RMSE, R²) on held-out chronological data."""
    metrics = forecaster.get_evaluation_metrics()
    return APIResponse(success=True, data=metrics)

