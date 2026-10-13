from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class MonitoringStation(Base):
    __tablename__ = "monitoring_stations"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(150), nullable=False)
    city = Column(String(80), index=True, nullable=False)
    state = Column(String(80), index=True, nullable=False)
    latitude = Column(Float, index=True, nullable=False)
    longitude = Column(Float, index=True, nullable=False)
    elevation = Column(Float, nullable=True)
    source = Column(String(50), default="CPCB")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    observations = relationship("PollutionObservation", back_populates="station", cascade="all, delete-orphan")
    weather_records = relationship("WeatherObservation", back_populates="station", cascade="all, delete-orphan")
    forecasts = relationship("ForecastRecord", back_populates="station", cascade="all, delete-orphan")
    alerts = relationship("AlertRecord", back_populates="station", cascade="all, delete-orphan")

