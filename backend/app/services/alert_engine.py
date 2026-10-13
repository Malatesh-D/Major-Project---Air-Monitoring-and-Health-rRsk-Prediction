"""
AirGuard Intelligence Engine: Real-Time Risk & Alert Processor.
Handles:
- Statistical anomaly & sudden spike detection
- Threshold crossing alerts (observed and forecasted)
- Duplicate event suppression within configurable time windows
- Server-Sent Events (SSE) broadcast queue for zero-polling browser delivery
"""
import asyncio
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Set, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import select, and_

from backend.app.core.config import settings
from backend.app.models.station import MonitoringStation
from backend.app.models.observation import PollutionObservation
from backend.app.models.alert import AlertRecord
from backend.app.models.preferences import UserPreferences
from backend.app.services.ml_forecaster import forecaster

logger = logging.getLogger("airguard.alerts")

# In-memory SSE subscribers
_subscribers: Set[asyncio.Queue] = set()


async def register_subscriber() -> asyncio.Queue:
    queue = asyncio.Queue()
    _subscribers.add(queue)
    return queue


def remove_subscriber(queue: asyncio.Queue):
    _subscribers.discard(queue)


async def broadcast_alert(alert_dict: Dict[str, Any]):
    """Pushes alert JSON to all connected browser SSE streams."""
    for queue in list(_subscribers):
        try:
            await queue.put(alert_dict)
        except Exception:
            _subscribers.discard(queue)


def is_duplicate_alert(db: Session, station_id: int, alert_type: str, window_minutes: int = 60) -> bool:
    """Checks if a matching alert was recently generated for this station."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)
    stmt = (
        select(AlertRecord)
        .where(
            and_(
                AlertRecord.station_id == station_id,
                AlertRecord.alert_type == alert_type,
                AlertRecord.created_at >= cutoff,
            )
        )
        .limit(1)
    )
    return db.execute(stmt).scalars().first() is not None


def evaluate_station_risk(db: Session, station_id: int, user_threshold: int = 150) -> List[AlertRecord]:
    """
    Evaluates current and forecasted readings for a station to detect:
    1. Threshold Exceeded (observed AQI > threshold)
    2. Sudden Pollution Spike (rapid jump vs 3-hour moving average)
    3. High-Risk Forecast (model predicts crossing into Poor/Very Poor)
    """
    station = db.get(MonitoringStation, station_id)
    if not station:
        return []

    # Get recent observations
    obs_stmt = (
        select(PollutionObservation)
        .where(PollutionObservation.station_id == station_id)
        .order_by(PollutionObservation.source_timestamp.desc())
        .limit(4)
    )
    recent_obs = list(db.execute(obs_stmt).scalars().all())
    if not recent_obs:
        return []

    latest = recent_obs[0]
    current_aqi = latest.aqi or 0.0
    generated_alerts: List[AlertRecord] = []

    # 1. Threshold Crossing Check
    if current_aqi >= user_threshold:
        if not is_duplicate_alert(db, station_id, "THRESHOLD_EXCEEDED", settings.ALERT_DEDUPLICATION_WINDOW_MINUTES):
            severity = "CRITICAL" if current_aqi >= 300 else ("DANGER" if current_aqi >= 200 else "WARNING")
            alert = AlertRecord(
                station_id=station_id,
                alert_type="THRESHOLD_EXCEEDED",
                severity=severity,
                title=f"High Pollution Alert: {station.name}",
                message=f"Current AQI reached {current_aqi:.0f} ({latest.aqi_category}), exceeding your health threshold of {user_threshold}.",
                aqi_value=current_aqi,
                threshold_value=float(user_threshold),
                is_read=False,
                is_active=True,
                created_at=datetime.now(timezone.utc),
            )
            db.add(alert)
            generated_alerts.append(alert)

    # 2. Sudden Spike Detection
    if len(recent_obs) >= 3:
        past_aqis = [o.aqi for o in recent_obs[1:] if o.aqi is not None]
        if past_aqis:
            avg_past = sum(past_aqis) / len(past_aqis)
            spike_delta = current_aqi - avg_past
            if spike_delta >= 30.0 and current_aqi > 100.0:
                if not is_duplicate_alert(db, station_id, "POLLUTION_SPIKE", settings.ALERT_DEDUPLICATION_WINDOW_MINUTES):
                    alert = AlertRecord(
                        station_id=station_id,
                        alert_type="POLLUTION_SPIKE",
                        severity="WARNING",
                        title=f"Emerging Pollution Spike Detected: {station.name}",
                        message=f"AQI increased rapidly by +{spike_delta:.0f} points over the last 3 hours (current AQI: {current_aqi:.0f}).",
                        aqi_value=current_aqi,
                        threshold_value=avg_past,
                        is_read=False,
                        is_active=True,
                        created_at=datetime.now(timezone.utc),
                    )
                    db.add(alert)
                    generated_alerts.append(alert)

    # 3. Forecast High-Risk Detection
    fc = forecaster.predict_station_forecasts(db, station_id)
    if fc and fc.forecasts:
        for f in fc.forecasts:
            if f.predicted_aqi >= 200.0 and current_aqi < 200.0:
                if not is_duplicate_alert(db, station_id, "FORECAST_HIGH_RISK", settings.ALERT_DEDUPLICATION_WINDOW_MINUTES * 2):
                    alert = AlertRecord(
                        station_id=station_id,
                        alert_type="FORECAST_HIGH_RISK",
                        severity="DANGER",
                        title=f"AI Forecast Alert (+{f.horizon_hours}h): {station.name}",
                        message=f"Machine learning model forecasts air quality will deteriorate into {f.predicted_category} ({f.predicted_aqi:.0f} AQI) in {f.horizon_hours} hours.",
                        aqi_value=f.predicted_aqi,
                        threshold_value=200.0,
                        is_read=False,
                        is_active=True,
                        created_at=datetime.now(timezone.utc),
                    )
                    db.add(alert)
                    generated_alerts.append(alert)
                break

    if generated_alerts:
        db.commit()
        for a in generated_alerts:
            db.refresh(a)

    return generated_alerts


def evaluate_all_stations(db: Session) -> List[AlertRecord]:
    """Runs risk evaluation across all active stations."""
    stations = db.execute(select(MonitoringStation).where(MonitoringStation.is_active == True)).scalars().all()
    all_new_alerts = []
    for s in stations:
        alerts = evaluate_station_risk(db, s.id)
        all_new_alerts.extend(alerts)
    return all_new_alerts

