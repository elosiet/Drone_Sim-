import cv2
import threading
import requests
import time
import random
import numpy as np
from collections import defaultdict

API_URL = "http://localhost:8000"
running = False
cap = None

# Olay birleştirme — aynı tip olay 2 dk içinde tekrar gelmesin
last_event_time = defaultdict(float)
EVENT_COOLDOWN = 120  # saniye

# Çoklu frame doğrulama
detection_buffer = defaultdict(int)
CONFIRM_FRAMES = 3  # kaç frame üst üste görülmeli

# Bölge bazlı sessizleştirme
silenced_areas = {}  # (lat_round, lng_round): timestamp

def post_event(event_type, severity, desc, lat, lng):
    now = time.time()
    
    # Cooldown kontrolü
    if now - last_event_time[event_type] < EVENT_COOLDOWN:
        remaining = int(EVENT_COOLDOWN - (now - last_event_time[event_type]))
        print(f"⏳ {event_type} cooldown: {remaining}sn kaldı")
        return False
    
    # Bölge sessizleştirme kontrolü
    area_key = (round(lat, 3), round(lng, 3))
    if area_key in silenced_areas:
        if now - silenced_areas[area_key] < EVENT_COOLDOWN:
            return False
        else:
            del silenced_areas[area_key]
    
    try:
        requests.post(f"{API_URL}/api/events", json={
            "type": event_type,
            "description": desc,
            "lat": lat + random.uniform(-0.001, 0.001),
            "lng": lng + random.uniform(-0.001, 0.001),
            "severity": severity
        }, timeout=2)
        last_event_time[event_type] = now
        silenced_areas[area_key] = now
        print(f"✅ Olay gönderildi: {event_type}")
        return True
    except Exception as e:
        print(f"❌ Olay gönderilemedi: {e}")
        return False

def confirm_detection(key, detected, threshold=CONFIRM_FRAMES):
    """Çoklu frame doğrulama — threshold kadar üst üste görülmeli"""
    if detected:
        detection_buffer[key] += 1
    else:
        detection_buffer[key] = max(0, detection_buffer[key] - 1)
    return detection_buffer[key] >= threshold

def detect_fire(frame):
    """Yangın — HSV + güven skoru"""
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    m1 = cv2.inRange(hsv, np.array([0,150,150]), np.array([15,255,255]))
    m2 = cv2.inRange(hsv, np.array([160,150,150]), np.array([180,255,255]))
    mask = m1 | m2
    px = cv2.countNonZero(mask)
    total = frame.shape[0] * frame.shape[1]
    confidence = px / total
    # Güven skoru %3 üzeri olmalı
    return confidence > 0.03, px, round(confidence * 100, 1)

def detect_motion(frame, prev):
    """Hareket — diff analizi + güven skoru"""
    if prev is None:
        return False, 0, 0
    diff = cv2.absdiff(frame, prev)
    gray = cv2.cvtColor(diff, cv2.COLOR_BGR2GRAY)
    _, th = cv2.threshold(gray, 30, 255, cv2.THRESH_BINARY)
    px = cv2.countNonZero(th)
    total = frame.shape[0] * frame.shape[1]
    confidence = px / total
    # Güven skoru %8 üzeri
    return confidence > 0.08, px, round(confidence * 100, 1)

def detect_smoke(frame):
    """Duman — gri ton analizi + güven skoru"""
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    blur = cv2.GaussianBlur(gray, (21,21), 0)
    mean = float(np.mean(blur))
    std  = float(np.std(blur))
    is_smoke = (90 < mean < 200) and (std < 30)
    confidence = max(0, (1 - std/50) * 100) if is_smoke else 0
    return is_smoke, mean, round(confidence, 1)

def detect_red_light(frame):
    """Kırmızı ışık"""
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    m1 = cv2.inRange(hsv, np.array([0,150,150]), np.array([10,255,255]))
    m2 = cv2.inRange(hsv, np.array([170,150,150]), np.array([180,255,255]))
    px = cv2.countNonZero(m1|m2)
    total = frame.shape[0] * frame.shape[1]
    confidence = px / total
    return confidence > 0.005, round(confidence*100, 1)

def analyze_loop(source, drone_lat_func, drone_lng_func):
    global running, cap

    use_sim = (source == "sim")

    if not use_sim:
        cap = cv2.VideoCapture(source)
        if not cap.isOpened():
            print(f"❌ Kaynak açılamadı, sim moduna geçiliyor")
            use_sim = True

    if use_sim:
        import sim_video
        sim_video.start_sim()

    print(f"✅ AI Dedektör başladı → {'sim' if use_sim else source}")

    prev_frame = None
    frame_count = 0

    while running:
        # Frame al
        if use_sim:
            import sim_video
            frame = sim_video.get_sim_frame()
            if frame is None:
                time.sleep(0.033)
                continue
        else:
            ret, frame = cap.read()
            if not ret:
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                continue

        frame_count += 1

        # Her 3 frame'de bir analiz
        if frame_count % 3 != 0:
            prev_frame = frame.copy()
            continue

        lat = drone_lat_func()
        lng = drone_lng_func()

        if use_sim:
            import sim_video
            scenario = sim_video.current_scenario

            if scenario == "fire":
                is_fire, px, conf = detect_fire(frame)
                if confirm_detection("fire", is_fire):
                    post_event(
                        "YANGIN", "critical",
                        f"Kamera görüntüsünde yangın tespit edildi! (Güven: %{conf}, Alan: {px}px)",
                        lat, lng
                    )
                    detection_buffer["fire"] = 0
                else:
                    if is_fire:
                        print(f"🔥 Yangın doğrulanıyor... ({detection_buffer['fire']}/{CONFIRM_FRAMES}) %{conf}")

            elif scenario == "motion":
                is_motion, px, conf = detect_motion(frame, prev_frame)
                if confirm_detection("motion", is_motion):
                    etype = "KAVGA" if conf > 15 else "ŞÜPHELİ HAREKET"
                    esev  = "critical" if conf > 15 else "warning"
                    edesc = f"Kamera görüntüsünde {etype.lower()} tespit edildi! (Güven: %{conf})"
                    post_event(etype, esev, edesc, lat, lng)
                    detection_buffer["motion"] = 0
                else:
                    if is_motion:
                        print(f"👊 Hareket doğrulanıyor... ({detection_buffer['motion']}/{CONFIRM_FRAMES}) %{conf}")

            elif scenario == "smoke":
                is_smoke, mean, conf = detect_smoke(frame)
                if confirm_detection("smoke", is_smoke):
                    post_event(
                        "DUMAN", "warning",
                        f"Kamera görüntüsünde duman kaynağı tespit edildi! (Yoğunluk: {mean:.0f}, Güven: %{conf})",
                        lat, lng
                    )
                    detection_buffer["smoke"] = 0
                else:
                    if is_smoke:
                        print(f"💨 Duman doğrulanıyor... ({detection_buffer['smoke']}/{CONFIRM_FRAMES}) %{conf}")

            elif scenario == "normal":
                # Normal modda kırmızı ışık kontrolü
                is_red, conf = detect_red_light(frame)
                if confirm_detection("red", is_red):
                    post_event(
                        "KIRMIZI IŞIK", "info",
                        f"Kırmızı ışık ihlali tespit edildi! (Güven: %{conf})",
                        lat, lng
                    )
                    detection_buffer["red"] = 0

        else:
            # Gerçek kamera — tüm dedektörler
            is_fire, px, conf = detect_fire(frame)
            if confirm_detection("fire", is_fire):
                post_event("YANGIN","critical",f"Yangın tespit edildi! (Güven: %{conf})",lat,lng)
                detection_buffer["fire"] = 0

            is_motion, px, conf = detect_motion(frame, prev_frame)
            if confirm_detection("motion", is_motion):
                etype = "KAVGA" if conf > 15 else "ŞÜPHELİ HAREKET"
                post_event(etype,"critical" if conf>15 else "warning",f"Hareket tespit edildi! (Güven: %{conf})",lat,lng)
                detection_buffer["motion"] = 0

            is_smoke, mean, conf = detect_smoke(frame)
            if confirm_detection("smoke", is_smoke):
                post_event("DUMAN","warning",f"Duman tespit edildi! (Güven: %{conf})",lat,lng)
                detection_buffer["smoke"] = 0

        prev_frame = frame.copy()
        time.sleep(0.033)

    if cap:
        cap.release()
    print("🛑 AI durduruldu")

def start_detection(source=0, drone_lat_func=None, drone_lng_func=None):
    global running
    if running:
        stop_detection()
        time.sleep(0.5)
    # Cooldown'ları sıfırla
    last_event_time.clear()
    detection_buffer.clear()
    silenced_areas.clear()
    running = True
    t = threading.Thread(
        target=analyze_loop,
        args=(source, drone_lat_func, drone_lng_func),
        daemon=True
    )
    t.start()
    return t

def stop_detection():
    global running, cap
    running = False
    if cap:
        cap.release()