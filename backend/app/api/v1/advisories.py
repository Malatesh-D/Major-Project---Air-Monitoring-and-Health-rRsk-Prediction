from typing import Optional
from fastapi import APIRouter, Query
from backend.app.schemas.common import APIResponse
from backend.app.schemas.health import HealthAdvisoryOut
from backend.app.services.health_advisory import get_health_advisory
from backend.app.services.cpcb_calculator import get_aqi_category

router = APIRouter(prefix="/advisories", tags=["Health Advisories"])


@router.get("", response_model=APIResponse[HealthAdvisoryOut])
def get_personalized_advisory(
    aqi: float = Query(110.0, ge=0, le=500),
    prominent_pollutant: str = Query("PM2.5"),
    language: str = Query("en", description="Language code: en (English), hi (Hindi), kn (Kannada)"),
    sensitive_group: str = Query("general", description="Target group: general, children, elderly, respiratory"),
):
    """Returns reviewed precautionary health guidance in English, Hindi, or Kannada."""
    cat = get_aqi_category(aqi)
    advisory = get_health_advisory(
        aqi=aqi,
        aqi_category=cat,
        prominent_pollutant=prominent_pollutant,
        language=language,
        sensitive_group=sensitive_group,
    )
    return APIResponse(success=True, data=advisory)

