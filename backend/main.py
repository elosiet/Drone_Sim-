from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import asyncio, json, datetime
from database import engine, Base, get_db, AsyncSessionLocal
import models, schemas

app = FastAPI(title="Aksaray Drone API")
app.add_middleware(CORSMiddleware,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

connected_clients = []

@app.on_event("startup")
async def startup():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    # Her başlangıçta olayları temizle
    async with AsyncSessionLocal() as db:
        await db.execute(models.Event.__table__.delete())
        await db.commit()
    try:
        import ps4_controller
        ps4_controller.start_ps4()
    except Exception as e:
        print(f"PS4: {e}")
    try:
        import geofence
        from drone_controller import drone_state
        geofence.start_geofence(
            lambda: drone_state["lat"],
            lambda: drone_state["lng"]
        )
    except Exception as e:
        print(f"Geofence: {e}")
    print("✅ Aksaray Drone Sistemi Hazır")

# ── EVENTS ──────────────────────────────────────────
@app.get("/api/events")
async def get_events(db: AsyncSession = Depends(get_db)):
    r = await db.execute(
        select(models.Event).order_by(models.Event.id.desc()).limit(100))
    return r.scalars().all()

@app.post("/api/events")
async def create_event(event: schemas.EventCreate, db: AsyncSession = Depends(get_db)):
    db_event = models.Event(
        type=event.type, description=event.description,
        lat=event.lat, lng=event.lng, severity=event.severity,
        timestamp=datetime.datetime.now()
    )
    db.add(db_event)
    await db.commit()
    await db.refresh(db_event)
    msg = json.dumps({"type":"new_event","data":{
        "id":db_event.id,"type":db_event.type,
        "description":db_event.description,
        "lat":db_event.lat,"lng":db_event.lng,
        "severity":db_event.severity,
        "timestamp":str(db_event.timestamp)
    }})
    for c in connected_clients:
        try: await c.send_text(msg)
        except: pass
    return db_event

@app.delete("/api/events")
async def clear_events(db: AsyncSession = Depends(get_db)):
    await db.execute(models.Event.__table__.delete())
    await db.commit()
    return {"status":"ok"}

@app.delete("/api/events/{event_id}")
async def delete_event(event_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.Event).where(models.Event.id == event_id))
    event = result.scalar_one_or_none()
    if event:
        await db.delete(event)
        await db.commit()
    return {"status": "ok"}


# ── DRONE ────────────────────────────────────────────
@app.get("/api/drone/status")
async def drone_status():
    from drone_controller import get_drone_status
    return get_drone_status()

@app.post("/api/drone/command")
async def drone_command(cmd: dict):
    from drone_controller import send_command
    return send_command(cmd)

# ── AI ───────────────────────────────────────────────
@app.post("/api/ai/start")
async def start_ai(body: dict):
    from drone_controller import drone_state
    import ai_detector, video_stream
    source = body.get("video", "sim")
    try: source = int(source)
    except: pass
    video_stream.start_stream(source)
    ai_detector.start_detection(
        source,
        lambda: drone_state["lat"],
        lambda: drone_state["lng"]
    )
    return {"status":"ok","msg":"AI başladı"}

@app.post("/api/ai/stop")
async def stop_ai():
    import ai_detector, video_stream
    ai_detector.stop_detection()
    video_stream.stop_stream()
    return {"status":"ok"}

@app.post("/api/ai/scenario/{sc}")
async def set_scenario(sc: str):
    import sim_video
    sim_video.set_scenario(sc)
    return {"status":"ok","scenario":sc}

# ── CAPTURE ──────────────────────────────────────────
@app.post("/api/capture/photo")
async def take_photo():
    import video_stream, capture
    path = capture.capture_photo(video_stream.get_frame())
    return {"status":"ok","path":path}

@app.post("/api/capture/video")
async def toggle_video():
    import video_stream, capture
    if capture.recording:
        capture.stop_recording()
        return {"status":"ok","recording":False}
    path = capture.start_recording(video_stream.get_frame())
    return {"status":"ok","recording":True,"path":path}

# ── GEOFENCE ─────────────────────────────────────────
@app.get("/api/geofence/zones")
async def get_zones():
    import geofence
    return geofence.get_zones()

@app.post("/api/geofence/zones")
async def add_zone(body: dict):
    import geofence
    zone = geofence.add_zone(
        body["name"], body["lat"], body["lng"], body["radius"]
    )
    return zone

# ── WEBSOCKET ─────────────────────────────────────────
@app.websocket("/ws/live")
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    connected_clients.append(websocket)
    try:
        while True:
            from drone_controller import get_drone_status
            import video_stream, capture
            data = get_drone_status()
            data["recording"] = capture.recording
            # Frame sadece 5 saniyede bir gönder (bant genişliği için)
            frame = video_stream.get_frame()
            if frame:
                data["frame"] = frame
            await websocket.send_text(json.dumps({
                "type": "drone_status", "data": data
            }))
            await asyncio.sleep(0.2)
    except WebSocketDisconnect:
        connected_clients.remove(websocket)