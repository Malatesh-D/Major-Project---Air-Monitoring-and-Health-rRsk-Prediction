import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.core.config import settings
from backend.app.core.database import engine, Base, SessionLocal
import backend.app.models  # Register all models with Base
from backend.app.api.v1.api import api_router
from backend.app.services.data_ingestion import seed_realistic_historical_and_live_data
from backend.app.services.alert_engine import evaluate_all_stations
from backend.app.services.ml_forecaster import forecaster

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("airguard.app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Security validation
    settings.validate_production_security()

    # Startup sequence
    logger.info("Initializing AirGuard AI Database Tables...")
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        logger.info("Ensuring Bengaluru reference stations & environmental observations...")
        seed_realistic_historical_and_live_data(db, hours_back=72)
        
        logger.info("Evaluating real-time risk conditions and baseline alerts...")
        evaluate_all_stations(db)
    except Exception as exc:
        logger.error(f"Startup data preparation warning: {exc}", exc_info=True)
    finally:
        db.close()

    logger.info(f"AirGuard AI ready (ML forecaster ready: {forecaster.is_ready()})")
    yield
    # Teardown sequence
    logger.info("Shutting down AirGuard AI platform.")


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Real-Time Air Pollution Monitoring, AI Forecasting, Geospatial Risk Detection and Intelligent Health Alerts",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
    lifespan=lifespan,
)

# CORS Middleware (supports explicit origins + Vercel preview/production & localhost with credentials)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_origin_regex=r"^https://.*\.vercel\.app$|^http://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/")
def root():
    return {
        "platform": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "operational",
        "documentation": f"{settings.API_V1_STR}/docs",
        "api_v1": settings.API_V1_STR,
    }

