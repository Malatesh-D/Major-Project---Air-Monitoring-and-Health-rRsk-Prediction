from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class WeatherObservation(Base):
    __tablename__ = "weather_observations"

    id = Column(Integer, primary_key=True, index=True)
    station_id = Column(Integer, ForeignKey("monitoring_stations.id", ondelete="CASCADE"), index=True, nullable=False)
    
    temperature = Column(Float, nullable=True)         # Celsius
    relative_humidity = Column(Float, nullable=True)   # %
    wind_speed = Column(Float, nullable=True)          # km/h or m/s
    wind_direction = Column(Float, nullable=True)      # Degrees
    rainfall = Column(Float, nullable=True)            # mm
    pressure = Column(Float, nullable=True)            # hPa
    
    source_timestamp = Column(DateTime, index=True, nullable=False)
    ingested_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    source_provenance = Column(String(150), default="IMD / Open-Meteo")

    station = relationship("MonitoringStation", back_populates="weather_records")

    __table_args__ = (
        Index("ix_weather_station_timestamp", "station_id", "source_timestamp", unique=True),
    )

