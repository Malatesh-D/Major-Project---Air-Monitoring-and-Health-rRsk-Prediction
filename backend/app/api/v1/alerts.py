import json
import asyncio
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, HTTPException, Request
from sse_starlette.sse import EventSourceResponse
from sqlalchemy.orm import Session
from sqlalchemy import select, update

from backend.app.api.deps import get_db
from backend.app.models.alert import AlertRecord
from backend.app.models.station import MonitoringStation
from backend.app.schemas.common import APIResponse
from backend.app.schemas.alert import AlertOut
from backend.app.services.alert_engine import (
    register_subscriber,
    remove_subscriber,
    evaluate_all_stations,
    broadcast_alert,
)

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.get("", response_model=APIResponse[List[AlertOut]])
def get_alerts(
    unread_only: bool = Query(False, description="Filter for unread alerts only"),
    severity: Optional[str] = Query(None, description="Filter by severity: INFO, WARNING, DANGER, CRITICAL"),
    limit: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Retrieves list of active alerts with optional unread and severity filtering."""
    stmt = select(AlertRecord).where(AlertRecord.is_active == True)
    if unread_only:
        stmt = stmt.where(AlertRecord.is_read == False)
    if severity:
        stmt = stmt.where(AlertRecord.severity == severity.upper())

    stmt = stmt.order_by(AlertRecord.created_at.desc()).limit(limit)
    alerts = list(db.execute(stmt).scalars().all())

    # Map station names
    result = []
    for a in alerts:
        st = db.get(MonitoringStation, a.station_id)
        result.append(
            AlertOut(
                id=a.id,
                station_id=a.station_id,
                station_name=st.name if st else "Bengaluru Station",
                alert_type=a.alert_type,
                severity=a.severity,
                title=a.title,
                message=a.message,
                aqi_value=a.aqi_value,
                threshold_value=a.threshold_value,
                is_read=a.is_read,
                is_active=a.is_active,
                created_at=a.created_at,
            )
        )

    return APIResponse(success=True, data=result)


@router.patch("/{alert_id}/read", response_model=APIResponse[bool])
def mark_alert_read(alert_id: int, db: Session = Depends(get_db)):
    """Marks a single notification as read."""
    alert = db.get(AlertRecord, alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.is_read = True
    db.commit()
    return APIResponse(success=True, data=True, message="Alert marked as read")


@router.post("/read-all", response_model=APIResponse[int])
def mark_all_alerts_read(db: Session = Depends(get_db)):
    """Marks all active notifications as read."""
    stmt = update(AlertRecord).where(AlertRecord.is_read == False).values(is_read=True)
    res = db.execute(stmt)
    db.commit()
    return APIResponse(success=True, data=res.rowcount, message=f"Marked {res.rowcount} alerts as read")


@router.post("/trigger-evaluation", response_model=APIResponse[List[AlertOut]])
async def trigger_risk_evaluation(db: Session = Depends(get_db)):
    """Triggers risk evaluation across all stations and broadcasts newly generated alerts."""
    new_alerts = evaluate_all_stations(db)
    result = []
    for a in new_alerts:
        st = db.get(MonitoringStation, a.station_id)
        alert_out = AlertOut(
            id=a.id,
            station_id=a.station_id,
            station_name=st.name if st else "Bengaluru Station",
            alert_type=a.alert_type,
            severity=a.severity,
            title=a.title,
            message=a.message,
            aqi_value=a.aqi_value,
            threshold_value=a.threshold_value,
            is_read=a.is_read,
            is_active=a.is_active,
            created_at=a.created_at,
        )
        result.append(alert_out)
        await broadcast_alert(alert_out.model_dump(mode="json"))

    return APIResponse(success=True, data=result, message=f"Generated {len(result)} new alerts")


@router.get("/stream")
async def stream_live_alerts(request: Request):
    """
    Server-Sent Events (SSE) endpoint: streams real-time alerts directly to the frontend.
    Allows instant notification push with zero high-frequency polling.
    """
    queue = await register_subscriber()

    async def event_generator():
        try:
            # Send initial connection confirmation ping
            yield {
                "event": "connected",
                "data": json.dumps({"status": "connected", "channel": "airguard_alerts"}),
            }
            while True:
                if await request.is_disconnected():
                    break
                try:
                    alert_data = await asyncio.wait_for(queue.get(), timeout=25.0)
                    yield {
                        "event": "alert",
                        "data": json.dumps(alert_data),
                    }
                except asyncio.TimeoutError:
                    # Keep-alive heartbeat comment
                    yield {"event": "ping", "data": "keep-alive"}
        finally:
            remove_subscriber(queue)

    return EventSourceResponse(event_generator())

