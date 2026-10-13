from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel


class PollutantBreakdown(BaseModel):
    pm25: Optional[float] = None
    pm10: Optional[float] = None
    no2: Optional[float] = None
    so2: Optional[float] = None
    co: Optional[float] = None
    o3: Optional[float] = None
    nh3: Optional[float] = None
    pb: Optional[float] = None


class WeatherContext(BaseModel):
    temperature: Optional[float] = None
    relative_humidity: Optional[float] = None
    wind_speed: Optional[float] = None
    wind_direction: Optional[float] = None
    rainfall: Optional[float] = None
    pressure: Optional[float] = None


class CurrentAirQualityOut(BaseModel):
    station_id: int
    station_name: str
    station_code: str
    city: str
    state: str
    latitude: float
    longitude: float
    distance_km: Optional[float] = None
    
    aqi: float
    aqi_category: str
    prominent_pollutant: str
    pollutants: PollutantBreakdown
    weather: Optional[WeatherContext] = None
    
    source_provenance: str
    is_demo: bool
    source_timestamp: datetime
    ingested_at: datetime
    freshness_minutes: int


class AirQualityHistoryPoint(BaseModel):
    timestamp: datetime
    aqi: Optional[float] = None
    pm25: Optional[float] = None
    pm10: Optional[float] = None
    no2: Optional[float] = None
    so2: Optional[float] = None
    co: Optional[float] = None
    o3: Optional[float] = None


class AirQualityHistoryOut(BaseModel):
    station_id: int
    station_name: str
    history: List[AirQualityHistoryPoint]

