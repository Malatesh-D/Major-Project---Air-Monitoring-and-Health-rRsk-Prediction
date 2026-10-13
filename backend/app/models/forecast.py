from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Index, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class ForecastRecord(Base):
    __tablename__ = "forecast_records"

    id = Column(Integer, primary_key=True, index=True)
    station_id = Column(Integer, ForeignKey("monitoring_stations.id", ondelete="CASCADE"), index=True, nullable=False)
    
    horizon_hours = Column(Integer, nullable=False)  # 1, 3, 6, 24
    target_timestamp = Column(DateTime, index=True, nullable=False)
    
    predicted_aqi = Column(Float, nullable=False)
    predicted_pm25 = Column(Float, nullable=True)
    predicted_pm10 = Column(Float, nullable=True)
    
    confidence_lower = Column(Float, nullable=True)
    confidence_upper = Column(Float, nullable=True)
    
    model_version = Column(String(50), default="xgb-v1.0")
    model_name = Column(String(50), default="XGBoost Regressor")
    feature_importance_json = Column(Text, nullable=True)  # JSON string of top SHAP contributors
    
    generated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    station = relationship("MonitoringStation", back_populates="forecasts")

    __table_args__ = (
        Index("ix_forecast_station_horizon", "station_id", "horizon_hours", "target_timestamp"),
    )

