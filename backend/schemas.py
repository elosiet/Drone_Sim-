from pydantic import BaseModel
from typing import Optional
import datetime

class EventCreate(BaseModel):
    type: str
    description: str
    lat: float
    lng: float
    severity: str = "warning"

class EventOut(BaseModel):
    id: int
    type: str
    description: str
    lat: float
    lng: float
    severity: str
    timestamp: datetime.datetime

    class Config:
        from_attributes = True