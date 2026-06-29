from sqlalchemy import Column, Integer, String, Float, DateTime
from database import Base
import datetime

class Event(Base):
    __tablename__ = "events"

    id          = Column(Integer, primary_key=True, index=True)
    type        = Column(String)   # YANGIN, KAVGA, PLAKA, HIRSIZLIK vs
    description = Column(String)
    lat         = Column(Float)
    lng         = Column(Float)
    severity    = Column(String)   # critical, warning, info
    timestamp   = Column(DateTime, default=datetime.datetime.now)
    image_path  = Column(String, nullable=True)
    video_path  = Column(String, nullable=True)

class DroneLog(Base):
    __tablename__ = "drone_logs"

    id        = Column(Integer, primary_key=True, index=True)
    lat       = Column(Float)
    lng       = Column(Float)
    altitude  = Column(Float)
    battery   = Column(Float)
    mode      = Column(String)
    timestamp = Column(DateTime, default=datetime.datetime.now)