import math
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.app.api.deps import get_db
from backend.app.models.station import MonitoringStation
from backend.app.models.observation import PollutionObservation
from backend.app.models.weather import WeatherObservation
from backend.app.schemas.common import APIResponse
from backend.app.schemas.observation import (
    CurrentAirQualityOut,
    PollutantBreakdown,
    WeatherContext,
    AirQualityHistoryOut,
    AirQualityHistoryPoint,
)
from backend.app.schemas.station import StationWithCurrentAQI

router = APIRouter(prefix="/air-quality", tags=["Air Quality"])


def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculates great-circle distance between two coordinates in kilometers."""
    R = 6371.0  # Earth's radius in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(R * c, 2)


@router.get("/current", response_model=APIResponse[CurrentAirQualityOut])
def get_current_air_quality(
    station_id: Optional[int] = Query(None, description="Direct station ID"),
    lat: Optional[float] = Query(None, ge=-90, le=90, description="User latitude"),
    lon: Optional[float] = Query(None, ge=-180, le=180, description="User longitude"),
    db: Session = Depends(get_db),
):
    """
    Returns latest air quality observation.
    If lat and lon are provided, automatically identifies nearest station and includes distance.
    """
    selected_station: Optional[MonitoringStation] = None
    calculated_distance: Optional[float] = None

    if station_id:
        selected_station = db.get(MonitoringStation, station_id)
        if not selected_station:
            raise HTTPException(status_code=404, detail="Station not found")
        if lat is not None and lon is not None:
            calculated_distance = haversine_distance(lat, lon, selected_station.latitude, selected_station.longitude)
    elif lat is not None and lon is not None:
        # Find nearest active station
        stations = db.execute(select(MonitoringStation).where(MonitoringStation.is_active == True)).scalars().all()
        if not stations:
            raise HTTPException(status_code=404, detail="No active monitoring stations found")
        
        nearest_pair = min(
            stations,
            key=lambda s: haversine_distance(lat, lon, s.latitude, s.longitude)
        )
        selected_station = nearest_pair
        calculated_distance = haversine_distance(lat, lon, nearest_pair.latitude, nearest_pair.longitude)
    else:
        # Default to first station (e.g. BTM Layout)
        selected_station = db.execute(select(MonitoringStation).limit(1)).scalar_one_or_none()
        if not selected_station:
            raise HTTPException(status_code=404, detail="No monitoring stations available")

    # Fetch latest observation
    obs_stmt = (
        select(PollutionObservation)
        .where(PollutionObservation.station_id == selected_station.id)
        .order_by(PollutionObservation.source_timestamp.desc())
        .limit(1)
    )
    obs = db.execute(obs_stmt).scalar_one_or_none()
    if not obs:
        raise HTTPException(status_code=404, detail="No observations found for this station")

    # Fetch latest weather
    w_stmt = (
        select(WeatherObservation)
        .where(WeatherObservation.station_id == selected_station.id)
        .order_by(WeatherObservation.source_timestamp.desc())
        .limit(1)
    )
    weather_record = db.execute(w_stmt).scalar_one_or_none()
    weather_ctx = None
    if weather_record:
        weather_ctx = WeatherContext(
            temperature=weather_record.temperature,
            relative_humidity=weather_record.relative_humidity,
            wind_speed=weather_record.wind_speed,
            wind_direction=weather_record.wind_direction,
            rainfall=weather_record.rainfall,
            pressure=weather_record.pressure,
        )

    # Freshness
    now_utc = datetime.now(timezone.utc)
    obs_time = obs.source_timestamp
    if obs_time.tzinfo is None:
        obs_time = obs_time.replace(tzinfo=timezone.utc)
    freshness = max(0, int((now_utc - obs_time).total_seconds() / 60))

    data = CurrentAirQualityOut(
        station_id=selected_station.id,
        station_name=selected_station.name,
        station_code=selected_station.code,
        city=selected_station.city,
        state=selected_station.state,
        latitude=selected_station.latitude,
        longitude=selected_station.longitude,
        distance_km=calculated_distance,
        aqi=obs.aqi or 0.0,
        aqi_category=obs.aqi_category or "Moderate",
        prominent_pollutant=obs.prominent_pollutant or "PM2.5",
        pollutants=PollutantBreakdown(
            pm25=obs.pm25,
            pm10=obs.pm10,
            no2=obs.no2,
            so2=obs.so2,
            co=obs.co,
            o3=obs.o3,
            nh3=obs.nh3,
            pb=obs.pb,
        ),
        weather=weather_ctx,
        source_provenance=obs.source_provenance,
        is_demo=obs.is_demo,
        source_timestamp=obs.source_timestamp,
        ingested_at=obs.ingested_at,
        freshness_minutes=freshness,
    )

    return APIResponse(success=True, data=data)


@router.get("/history", response_model=APIResponse[AirQualityHistoryOut])
def get_air_quality_history(
    station_id: int = Query(..., description="Target station ID"),
    hours: int = Query(24, ge=6, le=168, description="History window in hours"),
    db: Session = Depends(get_db),
):
    """Returns chronological observation history for a monitoring station."""
    station = db.get(MonitoringStation, station_id)
    if not station:
        raise HTTPException(status_code=404, detail="Station not found")

    stmt = (
        select(PollutionObservation)
        .where(PollutionObservation.station_id == station_id)
        .order_by(PollutionObservation.source_timestamp.desc())
        .limit(hours)
    )
    records = list(db.execute(stmt).scalars().all())
    records.reverse()  # Chronological order

    points = [
        AirQualityHistoryPoint(
            timestamp=r.source_timestamp,
            aqi=r.aqi,
            pm25=r.pm25,
            pm10=r.pm10,
            no2=r.no2,
            so2=r.so2,
            co=r.co,
            o3=r.o3,
        )
        for r in records
    ]

    return APIResponse(
        success=True,
        data=AirQualityHistoryOut(station_id=station.id, station_name=station.name, history=points),
    )


@router.get("/nearby", response_model=APIResponse[List[StationWithCurrentAQI]])
def get_nearby_stations(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    limit: int = Query(6, ge=1, le=20),
    db: Session = Depends(get_db),
):
    """Calculates distance from provided coordinates to all stations and returns nearest with live status."""
    stations = db.execute(select(MonitoringStation).where(MonitoringStation.is_active == True)).scalars().all()
    results = []

    for s in stations:
        dist = haversine_distance(lat, lon, s.latitude, s.longitude)
        # Fetch latest observation
        obs_stmt = (
            select(PollutionObservation)
            .where(PollutionObservation.station_id == s.id)
            .order_by(PollutionObservation.source_timestamp.desc())
            .limit(1)
        )
        obs = db.execute(obs_stmt).scalar_one_or_none()

        freshness = None
        if obs:
            obs_time = obs.source_timestamp
            if obs_time.tzinfo is None:
                obs_time = obs_time.replace(tzinfo=timezone.utc)
            freshness = max(0, int((datetime.now(timezone.utc) - obs_time).total_seconds() / 60))

        results.append(
            StationWithCurrentAQI(
                id=s.id,
                code=s.code,
                name=s.name,
                city=s.city,
                state=s.state,
                latitude=s.latitude,
                longitude=s.longitude,
                elevation=s.elevation,
                source=s.source,
                is_active=s.is_active,
                created_at=s.created_at,
                updated_at=s.updated_at,
                current_aqi=obs.aqi if obs else None,
                aqi_category=obs.aqi_category if obs else None,
                pm25=obs.pm25 if obs else None,
                pm10=obs.pm10 if obs else None,
                prominent_pollutant=obs.prominent_pollutant if obs else None,
                last_updated=obs.source_timestamp if obs else None,
                data_freshness_minutes=freshness,
                is_demo=obs.is_demo if obs else False,
                distance_km=dist,
            )
        )

    results.sort(key=lambda x: x.distance_km if x.distance_km is not None else 9999)
    return APIResponse(success=True, data=results[:limit])

