import cv2
import threading
import base64
import time
import numpy as np

frame_data = {"frame": None, "running": False, "sim_mode": False}

def _encode(frame):
    if frame is None:
        return None
    small = cv2.resize(frame, (480, 270))
    _, buf = cv2.imencode(".jpg", small, [cv2.IMWRITE_JPEG_QUALITY, 65])
    return base64.b64encode(buf).decode("utf-8")

def capture_loop(source):
    frame_data["running"] = True
    frame_data["sim_mode"] = False

    if source == "sim":
        # Simülasyon modu
        import sim_video
        sim_video.start_sim()
        frame_data["sim_mode"] = True
        while frame_data["running"]:
            f = sim_video.get_sim_frame()
            if f is not None:
                frame_data["frame"] = _encode(f)
            time.sleep(0.033)
        sim_video.stop_sim()
        return

    # Gerçek kamera / video dosyası
    cap = cv2.VideoCapture(source)
    if not cap.isOpened():
        print(f"❌ Kaynak açılamadı: {source}, sim moduna geçiliyor")
        # Kamera yoksa sim'e geç
        capture_loop("sim")
        return

    while frame_data["running"]:
        ret, frame = cap.read()
        if not ret:
            if isinstance(source, str):
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                continue
            # Kamera koptu, sim'e geç
            break
        frame_data["frame"] = _encode(frame)
        time.sleep(0.033)

    cap.release()

def start_stream(source=0):
    if frame_data["running"]:
        stop_stream()
        time.sleep(0.4)
    t = threading.Thread(target=capture_loop, args=(source,), daemon=True)
    t.start()

def stop_stream():
    frame_data["running"] = False
    frame_data["frame"] = None

def get_frame():
    return frame_data["frame"]