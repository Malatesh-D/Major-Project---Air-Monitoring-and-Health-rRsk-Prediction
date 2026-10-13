from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class UserPreferences(Base):
    __tablename__ = "user_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    
    alert_aqi_threshold = Column(Integer, default=150)
    notify_spikes = Column(Boolean, default=True)
    notify_forecast_risk = Column(Boolean, default=True)
    sensitive_groups = Column(String(255), default="none")  # comma-separated: elderly,children,respiratory,pregnant
    preferred_language = Column(String(10), default="en")    # en, hi, kn
    preferred_station_id = Column(Integer, ForeignKey("monitoring_stations.id", ondelete="SET NULL"), nullable=True)
    browser_push_subscription = Column(Text, nullable=True)  # JSON for Web Push if enabled
    
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="preferences")

