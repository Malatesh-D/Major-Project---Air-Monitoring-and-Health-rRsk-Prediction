from fastapi import APIRouter
from backend.app.api.v1.health import router as health_router
from backend.app.api.v1.air_quality import router as air_quality_router
from backend.app.api.v1.forecasts import router as forecasts_router
from backend.app.api.v1.map import router as map_router
from backend.app.api.v1.alerts import router as alerts_router
from backend.app.api.v1.advisories import router as advisories_router
from backend.app.api.v1.preferences import router as preferences_router
from backend.app.api.v1.auth import router as auth_router
from backend.app.api.v1.admin import router as admin_router

api_router = APIRouter()

api_router.include_router(health_router)
api_router.include_router(air_quality_router)
api_router.include_router(forecasts_router)
api_router.include_router(map_router)
api_router.include_router(alerts_router)
api_router.include_router(advisories_router)
api_router.include_router(preferences_router)
api_router.include_router(auth_router)
api_router.include_router(admin_router)

