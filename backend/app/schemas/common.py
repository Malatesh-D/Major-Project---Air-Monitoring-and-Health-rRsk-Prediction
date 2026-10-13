from typing import Generic, TypeVar, Optional, List, Any
from pydantic import BaseModel

T = TypeVar("T")


class APIResponse(BaseModel, Generic[T]):
    success: bool = True
    message: str = "Operation successful"
    data: Optional[T] = None
    meta: Optional[dict] = None


class HealthCheckResponse(BaseModel):
    status: str
    version: str
    environment: str
    database_connected: bool
    data_mode: str  # "live" or "demo"
    last_ingestion: Optional[str] = None

