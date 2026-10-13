from typing import Optional
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class AlertOut(BaseModel):
    id: int
    station_id: int
    station_name: Optional[str] = None
    alert_type: str
    severity: str
    title: str
    message: str
    aqi_value: float
    threshold_value: Optional[float] = None
    is_read: bool
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AlertPreferencesUpdate(BaseModel):
    alert_aqi_threshold: Optional[int] = None
    notify_spikes: Optional[bool] = None
    notify_forecast_risk: Optional[bool] = None
    sensitive_groups: Optional[str] = None
    preferred_language: Optional[str] = None
    preferred_station_id: Optional[int] = None


class AlertPreferencesOut(BaseModel):
    alert_aqi_threshold: int
    notify_spikes: bool
    notify_forecast_risk: bool
    sensitive_groups: str
    preferred_language: str
    preferred_station_id: Optional[int] = None
