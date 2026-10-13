from typing import List, Optional
from pydantic import BaseModel


class AdvisoryItem(BaseModel):
    category: str  # general, exercise, outdoor, indoor, sensitive
    recommendation: str
    precaution_level: str  # low, moderate, high, extreme


class HealthAdvisoryOut(BaseModel):
    aqi: float
    aqi_category: str
    primary_pollutant: str
    language: str
    target_group: str  # general, children, elderly, respiratory
    headline: str
    description: str
    actionable_precautions: List[AdvisoryItem]
    official_reference: str = "Central Pollution Control Board (CPCB) Health Breakpoints Guidelines"

