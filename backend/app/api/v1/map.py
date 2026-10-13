from datetime import datetime, timezone
from typing import List, Dict, Any
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.app.api.deps import get_db
from backend.app.models.station import MonitoringStation
from backend.app.models.observation import PollutionObservation
from backend.app.services.cpcb_calculator import get_aqi_color
from backend.app.schemas.common import APIResponse

router = APIRouter(prefix="/map", tags=["Geospatial Map"])


@router.get("/stations", response_model=APIResponse[List[Dict[str, Any]]])
def get_map_stations(db: Session = Depends(get_db)):
    """Returns all active stations formatted for MapLibre GL JS markers and popups."""
    stations = db.execute(select(MonitoringStation).where(MonitoringStation.is_active == True)).scalars().all()
    feature_list = []

    for s in stations:
        obs_stmt = (
            select(PollutionObservation)
            .where(PollutionObservation.station_id == s.id)
            .order_by(PollutionObservation.source_timestamp.desc())
            .limit(1)
        )
        obs = db.execute(obs_stmt).scalar_one_or_none()

        aqi = obs.aqi if obs else 65.0
        category = obs.aqi_category if obs else "Satisfactory"
        color = get_aqi_color(aqi)

        freshness = None
        if obs:
            obs_time = obs.source_timestamp
            if obs_time.tzinfo is None:
                obs_time = obs_time.replace(tzinfo=timezone.utc)
            freshness = max(0, int((datetime.now(timezone.utc) - obs_time).total_seconds() / 60))

        feature_list.append({
            "id": s.id,
            "code": s.code,
            "name": s.name,
            "city": s.city,
            "state": s.state,
            "latitude": s.latitude,
            "longitude": s.longitude,
            "elevation": s.elevation,
            "source": s.source,
            "aqi": aqi,
            "aqi_category": category,
            "color": color,
            "pm25": obs.pm25 if obs else None,
            "pm10": obs.pm10 if obs else None,
            "prominent_pollutant": obs.prominent_pollutant if obs else "PM2.5",
            "last_updated": obs.source_timestamp.isoformat() if obs else None,
            "freshness_minutes": freshness,
            "is_demo": obs.is_demo if obs else False,
        })

    return APIResponse(success=True, data=feature_list)


@router.get("/risk-zones", response_model=APIResponse[List[Dict[str, Any]]])
def get_geospatial_risk_zones():
    """Returns defined geospatial risk hot-spots in the Bengaluru metropolitan area."""
    zones = [
        {
            "id": "zone_silkboard",
            "name": "Hosur Road - Silk Board Transit Corridor",
            "center": [77.6238, 12.9176],
            "radius_km": 3.5,
            "risk_level": "HIGH",
            "primary_source": "Heavy vehicular congestion, intercity diesel buses, and flyover bottlenecks",
            "peak_risk_hours": "08:30 - 11:30 & 18:00 - 21:30",
            "recommendation": "Avoid prolonged outdoor commuting without N95 protection during evening peaks.",
        },
        {
            "id": "zone_peenya",
            "name": "Peenya Industrial Area Industrial Cluster",
            "center": [77.5197, 13.0285],
            "radius_km": 4.2,
            "risk_level": "MODERATE_HIGH",
            "primary_source": "Metal fabrication, combustion emissions, and heavy commercial freight",
            "peak_risk_hours": "10:00 - 17:00",
            "recommendation": "Maintain closed windows for facilities within 2 km of fabrication corridors.",
        },
        {
            "id": "zone_orr_kadabesanahalli",
            "name": "Outer Ring Road (ORR) Tech Belt",
            "center": [77.6917, 12.9366],
            "radius_km": 3.0,
            "risk_level": "MODERATE",
            "primary_source": "Fleet traffic, ongoing infrastructure construction, and localized particulate resuspension",
            "peak_risk_hours": "09:00 - 11:00 & 17:30 - 20:00",
            "recommendation": "Consider non-peak travel or carpooling to reduce localized exposure.",
        },
    ]
    return APIResponse(success=True, data=zones)

