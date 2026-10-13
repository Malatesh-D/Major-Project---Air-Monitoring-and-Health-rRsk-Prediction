from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.api.deps import get_db, get_current_user_optional
from backend.app.models.user import User
from backend.app.models.preferences import UserPreferences
from backend.app.schemas.common import APIResponse
from backend.app.schemas.alert import AlertPreferencesOut, AlertPreferencesUpdate

router = APIRouter(prefix="/preferences", tags=["User Preferences"])


@router.get("", response_model=APIResponse[AlertPreferencesOut])
def get_user_preferences(
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """Retrieves user preferences or system defaults."""
    if current_user and current_user.preferences:
        pref = current_user.preferences
        return APIResponse(
            success=True,
            data=AlertPreferencesOut(
                alert_aqi_threshold=pref.alert_aqi_threshold,
                notify_spikes=pref.notify_spikes,
                notify_forecast_risk=pref.notify_forecast_risk,
                sensitive_groups=pref.sensitive_groups,
                preferred_language=pref.preferred_language,
                preferred_station_id=pref.preferred_station_id,
            ),
        )

    # Default settings
    return APIResponse(
        success=True,
        data=AlertPreferencesOut(
            alert_aqi_threshold=150,
            notify_spikes=True,
            notify_forecast_risk=True,
            sensitive_groups="none",
            preferred_language="en",
            preferred_station_id=1,
        ),
    )


@router.put("", response_model=APIResponse[AlertPreferencesOut])
def update_user_preferences(
    update_data: AlertPreferencesUpdate,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    """Updates user preferences."""
    if current_user:
        pref = current_user.preferences
        if not pref:
            pref = UserPreferences(user_id=current_user.id)
            db.add(pref)
        
        if update_data.alert_aqi_threshold is not None:
            pref.alert_aqi_threshold = update_data.alert_aqi_threshold
        if update_data.notify_spikes is not None:
            pref.notify_spikes = update_data.notify_spikes
        if update_data.notify_forecast_risk is not None:
            pref.notify_forecast_risk = update_data.notify_forecast_risk
        if update_data.sensitive_groups is not None:
            pref.sensitive_groups = update_data.sensitive_groups
        if update_data.preferred_language is not None:
            pref.preferred_language = update_data.preferred_language
        if update_data.preferred_station_id is not None:
            pref.preferred_station_id = update_data.preferred_station_id

        db.commit()
        db.refresh(pref)
        return APIResponse(
            success=True,
            message="Preferences updated",
            data=AlertPreferencesOut(
                alert_aqi_threshold=pref.alert_aqi_threshold,
                notify_spikes=pref.notify_spikes,
                notify_forecast_risk=pref.notify_forecast_risk,
                sensitive_groups=pref.sensitive_groups,
                preferred_language=pref.preferred_language,
                preferred_station_id=pref.preferred_station_id,
            ),
        )

    # Return sanitized applied preferences for non-authenticated session
    return APIResponse(
        success=True,
        message="Preferences applied to session",
        data=AlertPreferencesOut(
            alert_aqi_threshold=update_data.alert_aqi_threshold or 150,
            notify_spikes=update_data.notify_spikes if update_data.notify_spikes is not None else True,
            notify_forecast_risk=update_data.notify_forecast_risk if update_data.notify_forecast_risk is not None else True,
            sensitive_groups=update_data.sensitive_groups or "none",
            preferred_language=update_data.preferred_language or "en",
            preferred_station_id=update_data.preferred_station_id or 1,
        ),
    )

