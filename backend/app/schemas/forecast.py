from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel


class SingleHorizonForecast(BaseModel):
    horizon_hours: int
    target_timestamp: datetime
    predicted_aqi: float
    predicted_category: str
    predicted_pm25: Optional[float] = None
    predicted_pm10: Optional[float] = None
    confidence_lower: float
    confidence_upper: float
    confidence_interval_width: float


class ForecastExplainability(BaseModel):
    summary: str
    top_contributing_factors: List[Dict[str, Any]]
    explanation_method: str = "SHAP TreeExplainer"


class StationForecastOut(BaseModel):
    station_id: int
    station_name: str
    generated_at: datetime
    model_name: str
    model_version: str
    forecasts: List[SingleHorizonForecast]
    explainability: ForecastExplainability


class ModelPerformanceMetric(BaseModel):
    model_name: str
    horizon_hours: int
    mae: float
    rmse: float
    r2: float
    evaluated_at: datetime
    samples_count: int

