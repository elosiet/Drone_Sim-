import threading
import time
import requests
import hid

API_URL = "http://localhost:8000"
running = False

# Senin PS4 kolunun path'i
PS4_PATH = b'\\\\?\\HID#VID_054C&PID_09CC&MI_03#8&197e3897&0&0000#{4d1e55b2-f16f-11cf-88cb-001111000030}'

def start_ps4():
    global running
    running = True
    t = threading.Thread(target=_loop, daemon=True)
    t.start()
    print("✅ PS4 kol dinleniyor")

def stop_ps4():
    global running
    running = False

def _loop():
    device = None
    prev = {}
    last_move = 0

    while running:
        # Bağlan
        if device is None:
            try:
                device = hid.device()
                device.open_path(PS4_PATH)
                device.set_nonblocking(True)
                print("🎮 PS4 Kol bağlandı!")
            except Exception as e:
                print(f"⚠️ Bağlanamadı: {e}, bekleniyor...")
                device = None
                time.sleep(2)
                continue

        try:
            data = device.read(64)
            if not data or len(data) < 10:
                time.sleep(0.01)
                continue

            # Stick değerleri (0-255 → -1.0 ile 1.0)
            lx = (data[1] - 128) / 128.0
            ly = (data[2] - 128) / 128.0

            # Buton byte'ları
            btn1 = data[5]
            btn2 = data[6]

            kare   = bool(btn1 & 0x10)
            carpi  = bool(btn1 & 0x20)
            daire  = bool(btn1 & 0x40)
            ucgen  = bool(btn1 & 0x80)
            l1     = bool(btn2 & 0x01)
            r1     = bool(btn2 & 0x02)
            options= bool(btn2 & 0x20)

            now = time.time()

            # Sol stick hareketi
            if (abs(lx) > 0.15 or abs(ly) > 0.15) and now - last_move > 0.08:
                try:
                    requests.post(f"{API_URL}/api/drone/command", json={
                        "action": "move",
                        "dlat": -ly * 0.0004,
                        "dlng":  lx * 0.0004
                    }, timeout=1)
                except:
                    pass
                last_move = now

            # X (çarpı) — Fotoğraf
            if carpi and not prev.get("carpi"):
                try:
                    requests.post(f"{API_URL}/api/capture/photo", timeout=1)
                    print("📸 Fotoğraf")
                except:
                    pass

            # Üçgen — Video
            if ucgen and not prev.get("ucgen"):
                try:
                    requests.post(f"{API_URL}/api/capture/video", timeout=1)
                    print("🎥 Video toggle")
                except:
                    pass

            # Daire — Devriye başlat
            if daire and not prev.get("daire"):
                try:
                    requests.post(f"{API_URL}/api/drone/command",
                        json={"action": "start_patrol"}, timeout=1)
                    print("🔄 Devriye başladı")
                except:
                    pass

            # Kare — Devriye durdur
            if kare and not prev.get("kare"):
                try:
                    requests.post(f"{API_URL}/api/drone/command",
                        json={"action": "stop_patrol"}, timeout=1)
                    print("⏹ Devriye durduruldu")
                except:
                    pass

            # L1 — Şarja dön
            if l1 and not prev.get("l1"):
                try:
                    requests.post(f"{API_URL}/api/drone/command",
                        json={"action": "return_home"}, timeout=1)
                    print("🏠 Şarja dönüyor")
                except:
                    pass

            # R1 — Havaln
            if r1 and not prev.get("r1"):
                try:
                    requests.post(f"{API_URL}/api/drone/command",
                        json={"action": "takeoff"}, timeout=1)
                    print("🛫 Havalandı")
                except:
                    pass

            # Options — İniş
            if options and not prev.get("options"):
                try:
                    requests.post(f"{API_URL}/api/drone/command",
                        json={"action": "land"}, timeout=1)
                    print("🛬 İniş")
                except:
                    pass

            prev = {
                "carpi": carpi, "ucgen": ucgen,
                "daire": daire, "kare": kare,
                "l1": l1, "r1": r1, "options": options
            }
            time.sleep(0.02)

        except Exception as e:
            print(f"⚠️ Kol bağlantısı kesildi: {e}")
            device = None
            time.sleep(1)