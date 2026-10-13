from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class PollutionObservation(Base):
    __tablename__ = "pollution_observations"

    id = Column(Integer, primary_key=True, index=True)
    station_id = Column(Integer, ForeignKey("monitoring_stations.id", ondelete="CASCADE"), index=True, nullable=False)
    
    # Official / Calculated AQI
    aqi = Column(Float, index=True, nullable=True)
    aqi_category = Column(String(50), nullable=True)  # Good, Satisfactory, Moderate, Poor, Very Poor, Severe
    
    # Key Pollutants (micrograms/m3, CO in mg/m3)
    pm25 = Column(Float, nullable=True)
    pm10 = Column(Float, nullable=True)
    no2 = Column(Float, nullable=True)
    so2 = Column(Float, nullable=True)
    co = Column(Float, nullable=True)
    o3 = Column(Float, nullable=True)
    nh3 = Column(Float, nullable=True)
    pb = Column(Float, nullable=True)
    
    prominent_pollutant = Column(String(50), nullable=True)
    
    # Timestamps & Provenance
    source_timestamp = Column(DateTime, index=True, nullable=False)
    ingested_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)
    source_provenance = Column(String(150), default="CPCB Official Portal")
    is_demo = Column(Boolean, default=False)

    station = relationship("MonitoringStation", back_populates="observations")

    __table_args__ = (
        Index("ix_station_timestamp", "station_id", "source_timestamp", unique=True),
    )

