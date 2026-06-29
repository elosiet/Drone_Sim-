import threading, time, math, random, requests

API_URL = "http://localhost:8000"

drone_state = {
    "lat": 38.3659, "lng": 34.0310,
    "altitude": 0.0, "battery": 100.0,
    "mode": "BEKLIYOR", "armed": False,
    "speed": 0.0, "heading": 0.0,
    "connected": True
}

PATROL_WAYPOINTS = [
    {"lat": 38.3659, "lng": 34.0310},
    {"lat": 38.3670, "lng": 34.0330},
    {"lat": 38.3680, "lng": 34.0360},
    {"lat": 38.3687, "lng": 34.0390},
    {"lat": 38.3710, "lng": 34.0380},
    {"lat": 38.3725, "lng": 34.0350},
    {"lat": 38.3715, "lng": 34.0320},
    {"lat": 38.3695, "lng": 34.0300},
    {"lat": 38.3659, "lng": 34.0310},
]

HOME_BASE = {"lat": 38.3659, "lng": 34.0310}
BATTERY_CRITICAL = 20.0

current_waypoint = 0
patrolling = False
returning_home = False
charging = False

EVENT_TYPES = [
    {"type": "YANGIN",         "severity": "critical", "weight": 5,  "desc": "Yangın tespit edildi"},
    {"type": "KAVGA",          "severity": "critical", "weight": 8,  "desc": "Kavga tespit edildi"},
    {"type": "HIRSIZLIK",      "severity": "critical", "weight": 7,  "desc": "Hırsızlık tespit edildi"},
    {"type": "SİLAH",          "severity": "critical", "weight": 3,  "desc": "Silahlı şahıs tespit edildi"},
    {"type": "PLAKA",          "severity": "warning",  "weight": 15, "desc": "Aranan araç tespit edildi"},
    {"type": "DUMAN",          "severity": "warning",  "weight": 10, "desc": "Duman tespit edildi"},
    {"type": "GEOFENCE",       "severity": "warning",  "weight": 8,  "desc": "Yasak bölge ihlali"},
    {"type": "ŞÜPHELİ PAKET", "severity": "warning",  "weight": 10, "desc": "Sahipsiz paket tespit edildi"},
    {"type": "KIRMIZI IŞIK",   "severity": "info",     "weight": 20, "desc": "Kırmızı ışık ihlali"},
    {"type": "KAYIP ŞAHIS",    "severity": "critical", "weight": 4,  "desc": "Kayıp şahıs tespit edildi"},
]

def get_drone_status():
    return {
        "lat":       drone_state["lat"],
        "lng":       drone_state["lng"],
        "altitude":  round(drone_state["altitude"], 1),
        "battery":   round(drone_state["battery"], 1),
        "mode":      drone_state["mode"],
        "armed":     drone_state["armed"],
        "speed":     round(drone_state["speed"], 1),
        "heading":   round(drone_state["heading"], 1),
        "connected": drone_state["connected"]
    }

def send_command(cmd: dict):
    global patrolling, returning_home, charging, current_waypoint, PATROL_WAYPOINTS
    action = cmd.get("action")

    if action == "takeoff":
        drone_state["armed"] = True
        drone_state["altitude"] = 30.0
        drone_state["mode"] = "HAZIR"
        charging = False
        return {"status": "ok", "msg": "Drone havalandı"}

    elif action == "land":
        drone_state["altitude"] = 0.0
        drone_state["armed"] = False
        drone_state["mode"] = "YERDE"
        drone_state["speed"] = 0.0
        patrolling = False
        _stop_ai()
        return {"status": "ok", "msg": "Drone indi"}

    elif action == "start_patrol":
        if not drone_state["armed"]:
            drone_state["armed"] = True
            drone_state["altitude"] = 30.0
        patrolling = True
        returning_home = False
        current_waypoint = 0
        drone_state["mode"] = "DEVRİYE"
        _start_ai()
        return {"status": "ok", "msg": "Devriye başladı"}

    elif action == "stop_patrol":
        patrolling = False
        drone_state["mode"] = "BEKLIYOR"
        drone_state["speed"] = 0.0
        _stop_ai()
        return {"status": "ok", "msg": "Devriye durduruldu"}

    elif action == "return_home":
        patrolling = False
        returning_home = True
        drone_state["mode"] = "ŞARJA DÖNÜYOR"
        _stop_ai()
        return {"status": "ok", "msg": "Şarja dönüyor"}

    elif action == "move":
        drone_state["lat"] += cmd.get("dlat", 0)
        drone_state["lng"] += cmd.get("dlng", 0)
        drone_state["altitude"] += cmd.get("dalt", 0)
        drone_state["mode"] = "MANUEL"
        return {"status": "ok"}

    elif action == "set_waypoints":
        wps = cmd.get("waypoints", [])
        if wps:
            PATROL_WAYPOINTS = wps
        return {"status": "ok", "msg": f"{len(wps)} waypoint ayarlandı"}

    return {"status": "error", "msg": "Bilinmeyen komut"}

def _start_ai():
    try:
        import ai_detector, video_stream
        video_stream.start_stream("sim")
        ai_detector.start_detection(
            "sim",
            lambda: drone_state["lat"],
            lambda: drone_state["lng"]
        )
    except Exception as e:
        print(f"AI başlatılamadı: {e}")

def _stop_ai():
    try:
        import ai_detector, video_stream
        ai_detector.stop_detection()
        video_stream.stop_stream()
    except:
        pass

def _move_towards(tlat, tlng, speed=0.0004):
    dlat = tlat - drone_state["lat"]
    dlng = tlng - drone_state["lng"]
    dist = math.sqrt(dlat**2 + dlng**2)
    if dist < 0.0002:
        return True
    drone_state["lat"] += (dlat / dist) * speed
    drone_state["lng"] += (dlng / dist) * speed
    drone_state["speed"] = 8.0
    drone_state["heading"] = math.degrees(math.atan2(dlng, dlat)) % 360
    return False

def _pick_event():
    total = sum(e["weight"] for e in EVENT_TYPES)
    r = random.uniform(0, total)
    c = 0
    for e in EVENT_TYPES:
        c += e["weight"]
        if r <= c:
            return e
    return EVENT_TYPES[0]

def _post_event(ev):
    try:
        requests.post(f"{API_URL}/api/events", json={
            "type":        ev["type"],
            "description": ev["desc"],
            "lat":         drone_state["lat"] + random.uniform(-0.002, 0.002),
            "lng":         drone_state["lng"] + random.uniform(-0.002, 0.002),
            "severity":    ev["severity"]
        }, timeout=2)
    except:
        pass

def _sim_loop():
    global current_waypoint, patrolling, returning_home, charging
    tick = 0
    next_event = random.randint(20, 40)

    while True:
        time.sleep(0.5)
        tick += 1

        if charging:
            drone_state["battery"] = min(100, drone_state["battery"] + 1.0)
            if drone_state["battery"] >= 100:
                charging = False
                drone_state["mode"] = "HAZIR"
                drone_state["battery"] = 100
                print("✅ Şarj tamamlandı")
            continue

        if drone_state["armed"]:
            drone_state["battery"] = max(0, drone_state["battery"] - 0.05)

        if drone_state["battery"] <= BATTERY_CRITICAL and drone_state["armed"] and not returning_home:
            patrolling = False
            returning_home = True
            drone_state["mode"] = "ŞARJA DÖNÜYOR"
            _stop_ai()
            print("⚠️ Kritik batarya!")

        if returning_home:
            arrived = _move_towards(HOME_BASE["lat"], HOME_BASE["lng"], speed=0.0008)
            if arrived:
                drone_state["lat"] = HOME_BASE["lat"]
                drone_state["lng"] = HOME_BASE["lng"]
                drone_state["mode"] = "ŞARJ OLUYOR"
                drone_state["armed"] = False
                drone_state["altitude"] = 0.0
                drone_state["speed"] = 0.0
                returning_home = False
                charging = True
                print("🔌 Şarj başladı")
            continue

        if patrolling:
            wp = PATROL_WAYPOINTS[current_waypoint % len(PATROL_WAYPOINTS)]
            arrived = _move_towards(wp["lat"], wp["lng"])
            if arrived:
                current_waypoint = (current_waypoint + 1) % len(PATROL_WAYPOINTS)

            if tick >= next_event:
                tick = 0
                next_event = random.randint(20, 40)
                ev = _pick_event()
                threading.Thread(target=_post_event, args=(ev,), daemon=True).start()
        else:
            drone_state["speed"] = 0.0

threading.Thread(target=_sim_loop, daemon=True).start()