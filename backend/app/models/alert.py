from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class AlertRecord(Base):
    __tablename__ = "alert_records"

    id = Column(Integer, primary_key=True, index=True)
    station_id = Column(Integer, ForeignKey("monitoring_stations.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)  # None = Global station alert
    
    alert_type = Column(String(50), nullable=False)  # THRESHOLD_EXCEEDED, POLLUTION_SPIKE, FORECAST_HIGH_RISK
    severity = Column(String(20), nullable=False)    # INFO, WARNING, DANGER, CRITICAL
    
    title = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    
    aqi_value = Column(Float, nullable=False)
    threshold_value = Column(Float, nullable=True)
    
    is_read = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    station = relationship("MonitoringStation", back_populates="alerts")
    user = relationship("User", back_populates="alerts")

