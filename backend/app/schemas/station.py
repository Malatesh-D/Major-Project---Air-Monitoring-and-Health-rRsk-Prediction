from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class MonitoringStationBase(BaseModel):
    code: str
    name: str
    city: str
    state: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    elevation: Optional[float] = None
    source: str = "CPCB"
    is_active: bool = True


class MonitoringStationOut(MonitoringStationBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StationWithCurrentAQI(MonitoringStationOut):
    current_aqi: Optional[float] = None
    aqi_category: Optional[str] = None
    pm25: Optional[float] = None
    pm10: Optional[float] = None
    prominent_pollutant: Optional[str] = None
    last_updated: Optional[datetime] = None
    data_freshness_minutes: Optional[int] = None
    is_demo: bool = False
    distance_km: Optional[float] = None
