import cv2
import numpy as np
import threading
import time
import random
import math

running = False
frame_data = {"frame": None}
current_scenario = "patrol"

# Aksaray sokak renkleri
ROAD_COLOR    = (60, 60, 65)
BUILDING_COLOR= (45, 50, 55)
SIDEWALK_COLOR= (80, 82, 85)
GRASS_COLOR   = (34, 80, 34)
SKY_COLOR     = (20, 25, 35)

def draw_drone_hud(frame, t, scenario):
    h, w = frame.shape[:2]

    # HUD çerçeve köşeleri
    color = (0, 255, 100)
    thick = 1
    s = 20
    for (x, y) in [(10,10),(w-10,10),(10,h-10),(w-10,h-10)]:
        dx = 1 if x < w//2 else -1
        dy = 1 if y < h//2 else -1
        cv2.line(frame, (x,y), (x+dx*s,y), color, thick)
        cv2.line(frame, (x,y), (x,y+dy*s), color, thick)

    # Merkez nişangah
    cx, cy = w//2, h//2
    cv2.line(frame, (cx-15,cy), (cx-5,cy), color, 1)
    cv2.line(frame, (cx+5,cy), (cx+15,cy), color, 1)
    cv2.line(frame, (cx,cy-15), (cx,cy-5), color, 1)
    cv2.line(frame, (cx,cy+5), (cx,cy+15), color, 1)
    cv2.circle(frame, (cx,cy), 3, color, 1)

    # Horizon line
    horizon = cy + int(15 * math.sin(t*0.3))
    cv2.line(frame, (cx-40,horizon), (cx+40,horizon), (0,200,200), 1)

    # Sol panel bilgiler
    infos = [
        f"ALT: 30.0m",
        f"SPD: 8.2m/s",
        f"HDG: {int(t*20)%360:03d}",
        f"BAT: {max(20,100-int(t*0.5))}%",
        f"GPS: OK",
        f"MODE: AUTO",
    ]
    for i, info in enumerate(infos):
        cv2.putText(frame, info, (8, 20+i*16),
            cv2.FONT_HERSHEY_DUPLEX, 0.35, color, 1)

    # Sağ panel
    cv2.putText(frame, f"REC", (w-45, 20),
        cv2.FONT_HERSHEY_DUPLEX, 0.4,
        (0,0,255) if int(t*2)%2==0 else (50,50,50), 1)
    cv2.putText(frame, f"CAM-1", (w-55, 36),
        cv2.FONT_HERSHEY_DUPLEX, 0.35, color, 1)

    # Senaryo uyarısı
    if scenario != "patrol":
        warn_colors = {
            "fire":   (0,50,255),
            "motion": (0,165,255),
            "smoke":  (150,150,150),
        }
        wc = warn_colors.get(scenario, (0,255,0))
        warn_texts = {
            "fire":   "! YANGIN TESPİT !",
            "motion": "! HAREKET TESPİT !",
            "smoke":  "! DUMAN TESPİT !",
        }
        wt = warn_texts.get(scenario, "")
        if int(t*3)%2==0:
            cv2.putText(frame, wt, (cx-80, 30),
                cv2.FONT_HERSHEY_DUPLEX, 0.6, wc, 2)

    # Alt bilgi
    import datetime
    ts = datetime.datetime.now().strftime("%H:%M:%S")
    cv2.putText(frame, f"AKSARAY PD DRONE-1  {ts}", (8, h-8),
        cv2.FONT_HERSHEY_DUPLEX, 0.32, color, 1)

    return frame

def generate_patrol_frame(t):
    """Gerçekçi drone bakış açısı — sokak görünümü"""
    frame = np.zeros((480, 640, 3), dtype=np.uint8)

    # Gökyüzü / zemin
    frame[:] = (30, 35, 40)

    # Zemin (gri asfalt)
    cv2.rectangle(frame, (0,200),(640,480), ROAD_COLOR, -1)

    # Ana yol — drone yavaş hareket ediyor
    offset = int(t * 30) % 200
    road_x1 = 220 + int(20*math.sin(t*0.5))
    road_x2 = 420 + int(20*math.sin(t*0.5))

    # Yol çizgileri (kesik)
    for i in range(0, 480, 40):
        y = (i + offset) % 480
        cv2.rectangle(frame, (road_x1-2, y),(road_x1+2, y+20),(200,200,200),-1)
        cv2.rectangle(frame, (road_x2-2, y),(road_x2+2, y+20),(200,200,200),-1)

    # Orta çizgi
    for i in range(0,480,30):
        y = (i+offset)%480
        cv2.rectangle(frame,(315,y),(325,y+15),(200,180,0),-1)

    # Binalar (sol)
    buildings_left = [
        (0,200,120,200,45,52,58),
        (130,200,200,200,38,44,50),
        (0,200,60,200,55,48,52),
    ]
    for (x1,y1,x2,y2,r,g,b) in [
        (0,60,110,200,45,52,58),
        (120,80,200,200,38,44,50),
        (10,100,80,200,55,48,52),
    ]:
        cv2.rectangle(frame,(x1,y1),(x2,y2),(r,g,b),-1)
        # Pencereler
        for wy in range(y1+10,y2-10,25):
            for wx in range(x1+8,x2-8,18):
                wc = (200,210,220) if random.random()>0.4 else (40,60,80)
                cv2.rectangle(frame,(wx,wy),(wx+10,wy+15),wc,-1)

    # Binalar (sağ)
    for (x1,y1,x2,y2,r,g,b) in [
        (440,70,560,200,42,50,55),
        (570,50,640,200,35,42,48),
        (450,100,520,200,50,55,52),
    ]:
        cv2.rectangle(frame,(x1,y1),(x2,y2),(r,g,b),-1)
        for wy in range(y1+10,y2-10,25):
            for wx in range(x1+8,x2-8,18):
                wc = (200,210,220) if random.random()>0.4 else (40,60,80)
                cv2.rectangle(frame,(wx,wy),(wx+10,wy+15),wc,-1)

    # Araçlar
    for i in range(3):
        car_y = int((t*60 + i*150) % 500) - 20
        car_x = [260,300,360][i]
        car_colors = [(0,0,180),(0,100,0),(100,50,0)]
        cv2.rectangle(frame,(car_x,car_y),(car_x+35,car_y+20),car_colors[i],-1)
        cv2.rectangle(frame,(car_x+5,car_y-8),(car_x+30,car_y+2),(150,150,180),-1)

    # Karşı yön araçlar
    for i in range(2):
        car_y = int(480 - (t*50 + i*200) % 500)
        cv2.rectangle(frame,(340,car_y),(375,car_y+20),(80,0,0),-1)

    # Yayalar
    for i in range(2):
        px = 210 + i*210
        py = int((t*20 + i*100) % 200) + 200
        cv2.circle(frame,(px,py),5,(200,160,120),-1)
        cv2.rectangle(frame,(px-3,py+5),(px+3,py+18),(random.randint(50,200),random.randint(50,200),random.randint(50,200)),-1)

    # Hafif blur — kamera efekti
    frame = cv2.GaussianBlur(frame,(3,3),0)

    # Film grain efekti
    noise = np.random.randint(0,15,(480,640,3),dtype=np.uint8)
    frame = cv2.add(frame, noise)

    return frame

def generate_fire_frame(t):
    frame = generate_patrol_frame(t)

    # Yangın bölgesi
    cx, cy = 300, 350
    for _ in range(40):
        x = cx + random.randint(-60,60)
        y = cy + random.randint(-40,40)
        r = random.randint(5,25)
        b = 0
        g = random.randint(50,150)
        rv = random.randint(200,255)
        alpha_circle = np.zeros_like(frame)
        cv2.circle(alpha_circle,(x,y),r,(b,g,rv),-1)
        frame = cv2.addWeighted(frame,1,alpha_circle,0.7,0)

    # Duman
    for i in range(5):
        sx = cx + random.randint(-30,30)
        sy = cy - random.randint(20,80) - int(t*5)%100
        cv2.circle(frame,(sx,sy),random.randint(15,35),(120,120,120),-1)

    frame = cv2.GaussianBlur(frame,(3,3),0)
    return frame

def generate_motion_frame(t):
    frame = generate_patrol_frame(t)

    # Kavga — hızlı hareket eden figürler
    for i in range(3):
        angle = t*3 + i*2
        fx = int(300 + 50*math.cos(angle))
        fy = int(350 + 30*math.sin(angle))
        cv2.circle(frame,(fx,fy),8,(200,160,120),-1)
        cv2.rectangle(frame,(fx-4,fy+8),(fx+4,fy+22),(0,0,200),-1)
        # Hareket izi
        for j in range(3):
            px = fx + random.randint(-15,15)
            py = fy + random.randint(-15,15)
            cv2.circle(frame,(px,py),3,(100,100,200),1)

    # Uyarı kutusu
    if int(t*2)%2==0:
        cv2.rectangle(frame,(220,290),(420,390),(0,0,255),2)

    return frame

def generate_smoke_frame(t):
    frame = generate_patrol_frame(t)

    # Duman kaplama
    smoke_layer = np.zeros_like(frame)
    for i in range(15):
        sx = 320 + random.randint(-80,80)
        sy = 300 + random.randint(-60,60)
        cv2.circle(smoke_layer,(sx,sy),random.randint(30,70),(160,160,160),-1)
    smoke_layer = cv2.GaussianBlur(smoke_layer,(45,45),0)
    frame = cv2.addWeighted(frame,0.5,smoke_layer,0.5,0)

    return frame

def generate_loop():
    global running, current_scenario
    t = 0.0
    scenario_timer = 0.0
    auto_scenarios = ["patrol","patrol","patrol","patrol","fire","patrol","motion","patrol","smoke","patrol"]
    idx = 0

    while running:
        t += 0.033
        scenario_timer += 0.033

        # Her 12 saniyede senaryo değiştir (otomatik)
        if scenario_timer > 12:
            scenario_timer = 0
            idx = (idx+1) % len(auto_scenarios)
            current_scenario = auto_scenarios[idx]
            print(f"🎬 Senaryo: {current_scenario}")

        # Frame üret
        if current_scenario == "fire":
            frame = generate_fire_frame(t)
        elif current_scenario == "motion":
            frame = generate_motion_frame(t)
        elif current_scenario == "smoke":
            frame = generate_smoke_frame(t)
        else:
            frame = generate_patrol_frame(t)

        # HUD ekle
        frame = draw_drone_hud(frame, t, current_scenario)
        frame_data["frame"] = frame
        time.sleep(0.033)

def get_sim_frame():
    return frame_data["frame"]

def start_sim():
    global running
    running = True
    threading.Thread(target=generate_loop, daemon=True).start()
    print("✅ Sim video başladı")

def stop_sim():
    global running
    running = False

def set_scenario(sc: str):
    global current_scenario
    current_scenario = sc
    print(f"🎬 Manuel senaryo: {sc}")