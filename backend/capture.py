import cv2
import os
import time
import base64
from datetime import datetime

SAVE_DIR = "captures"
os.makedirs(SAVE_DIR, exist_ok=True)

recording = False
video_writer = None

def capture_photo(frame_b64: str) -> str:
    """Base64 frame'den fotoğraf kaydet"""
    if not frame_b64:
        return None
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    path = f"{SAVE_DIR}/photo_{ts}.jpg"
    img_bytes = base64.b64decode(frame_b64)
    with open(path, "wb") as f:
        f.write(img_bytes)
    print(f"📸 Fotoğraf kaydedildi: {path}")
    return path

def start_recording(frame_b64: str) -> str:
    global recording, video_writer
    if recording:
        return "Zaten kayıt yapılıyor"
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    path = f"{SAVE_DIR}/video_{ts}.avi"
    video_writer = cv2.VideoWriter(path,
        cv2.VideoWriter_fourcc(*"XVID"), 20, (480, 270))
    recording = True
    print(f"🎥 Video kaydı başladı: {path}")
    return path

def stop_recording():
    global recording, video_writer
    if video_writer:
        video_writer.release()
        video_writer = None
    recording = False
    print("🛑 Video kaydı durduruldu")

def write_frame(frame_b64: str):
    global video_writer
    if recording and video_writer and frame_b64:
        import numpy as np
        img_bytes = base64.b64decode(frame_b64)
        arr = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is not None:
            video_writer.write(frame)