import math
import requests
import threading
import time

API_URL = "http://localhost:8000"

# Yasak bölgeler listesi
forbidden_zones = [
    {
        "id": 1,
        "name": "Aksaray Merkez Park (Gece Yasak)",
        "lat": 38.3700,
        "lng": 34.0350,
        "radius": 150,  # metre
        "active_hours": (22, 6),  # 22:00 - 06:00
    },
    {
        "id": 2,
        "name": "İnşaat Alanı",
        "lat": 38.3730,
        "lng": 34.0400,
        "radius": 100,
        "active_hours": (0, 24),  # Her zaman
    },
]

# Haberdar edilen kişiler (tekrar alarm verme)
alerted = set()
running = False

def haversine(lat1, lng1, lat2, lng2):
    R = 6371000
    p = math.pi / 180
    a = (math.sin((lat2-lat1)*p/2)**2 +
         math.cos(lat1*p) * math.cos(lat2*p) *
         math.sin((lng2-lng1)*p/2)**2)
    return 2 * R * math.asin(math.sqrt(a))

def is_active(zone):
    import datetime
    h = datetime.datetime.now().hour
    s, e = zone["active_hours"]
    if s < e:
        return s <= h < e
    else:
        return h >= s or h < e

def check_geofence(drone_lat, drone_lng):
    for zone in forbidden_zones:
        if not is_active(zone):
            continue
        dist = haversine(drone_lat, drone_lng, zone["lat"], zone["lng"])
        if dist < zone["radius"] and zone["id"] not in alerted:
            alerted.add(zone["id"])
            try:
                requests.post(f"{API_URL}/api/events", json={
                    "type": "GEOFENCE İHLALİ",
                    "description": f"{zone['name']} bölgesine izinsiz giriş! Mesafe: {dist:.0f}m",
                    "lat": drone_lat,
                    "lng": drone_lng,
                    "severity": "critical"
                }, timeout=2)
                print(f"🚫 GEOFENCE: {zone['name']}")
            except:
                pass
        elif dist >= zone["radius"] and zone["id"] in alerted:
            alerted.discard(zone["id"])

def add_zone(name, lat, lng, radius):
    zone = {
        "id": len(forbidden_zones) + 1,
        "name": name,
        "lat": lat,
        "lng": lng,
        "radius": radius,
        "active_hours": (0, 24),
    }
    forbidden_zones.append(zone)
    return zone

def get_zones():
    return forbidden_zones

def start_geofence(drone_lat_func, drone_lng_func):
    global running
    running = True
    def loop():
        while running:
            check_geofence(drone_lat_func(), drone_lng_func())
            time.sleep(2)
    threading.Thread(target=loop, daemon=True).start()
    print("✅ Geofence sistemi başladı")

def stop_geofence():
    global running
    running = False