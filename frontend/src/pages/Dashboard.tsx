import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Sidebar from '../components/Sidebar';
import { User, DroneStatus, Event, SEV_COLOR } from '../types';
import { api, WS_URL } from '../api';

const SCHOOL = { lat: 38.3659, lng: 34.0310 };

const TILES = {
  dark:      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
  satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
};

const droneIcon = (armed: boolean) => L.divIcon({
  html: `<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center">
    <div style="position:absolute;width:44px;height:44px;border-radius:50%;
      background:${armed ? '#38bdf822' : '#64748b22'};
      border:2px solid ${armed ? '#38bdf8' : '#64748b'};
      box-shadow:0 0 ${armed ? '16px #38bdf8,0 0 32px #38bdf855' : 'none'}"></div>
    <span style="font-size:22px;z-index:1">🚁</span>
  </div>`,
  className: '', iconSize: [44, 44], iconAnchor: [22, 22],
});

const waypointIcon = (n: number) => L.divIcon({
  html: `<div style="background:#1d4ed8;border:2px solid #60a5fa;border-radius:50%;
    width:24px;height:24px;display:flex;align-items:center;justify-content:center;
    color:#fff;font-size:11px;font-weight:700;box-shadow:0 0 8px #3b82f655">${n}</div>`,
  className: '', iconSize: [24, 24], iconAnchor: [12, 12],
});

const eventIcon = (severity: string) => L.divIcon({
  html: `<div style="width:32px;height:32px;border-radius:50%;
    background:${SEV_COLOR[severity]}22;border:2px solid ${SEV_COLOR[severity]};
    display:flex;align-items:center;justify-content:center;font-size:16px;
    box-shadow:0 0 12px ${SEV_COLOR[severity]}66">
    ${severity==='critical'?'🔴':severity==='warning'?'🟡':'🔵'}</div>`,
  className: '', iconSize: [32, 32], iconAnchor: [16, 16],
});

const homeIcon = L.divIcon({
  html: `<div style="background:#14532d;border:2px solid #22c55e;border-radius:8px;
    width:36px;height:36px;display:flex;align-items:center;justify-content:center;
    font-size:20px;box-shadow:0 0 12px #22c55e55">🏫</div>`,
  className: '', iconSize: [36, 36], iconAnchor: [18, 18],
});

function MapClickHandler({ onMapClick, addingWaypoint }: any) {
  useMapEvents({
    click: (e) => { if (addingWaypoint) onMapClick(e.latlng.lat, e.latlng.lng); }
  });
  return null;
}

function MapFollower({ lat, lng, follow }: any) {
  const map = useMap();
  useEffect(() => {
    if (follow) map.setView([lat, lng], map.getZoom(), { animate: true });
  }, [lat, lng, follow]);
  return null;
}

interface Props { user: User; onLogout: () => void; }

export default function Dashboard({ user, onLogout }: Props) {
  const [drone, setDrone] = useState<DroneStatus>({
    lat: SCHOOL.lat, lng: SCHOOL.lng, altitude: 0, battery: 100,
    mode: 'BEKLIYOR', armed: false, speed: 0, heading: 0, connected: false
  });
  const [events, setEvents] = useState<Event[]>([]);
  const [trail, setTrail] = useState<[number,number][]>([]);
  const [patrolling, setPatrolling] = useState(false);
  const [aiActive, setAiActive] = useState(false);
  const [mapType, setMapType] = useState<'dark'|'satellite'>('dark');
  const [followDrone, setFollowDrone] = useState(true);
  const [waypoints, setWaypoints] = useState<{lat:number,lng:number}[]>([]);
  const [addingWaypoint, setAddingWaypoint] = useState(false);
  const [activeTab, setActiveTab] = useState<'control'|'events'|'camera'>('control');
  const [resolvedCount, setResolvedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [cmdLoading, setCmdLoading] = useState<string|null>(null);
  const [resolvingIds, setResolvingIds] = useState<number[]>([]);
  const ws = useRef<WebSocket|null>(null);

  useEffect(() => {
    ws.current = new WebSocket(WS_URL);
    ws.current.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'drone_status') {
        setDrone(msg.data);
        setTrail(prev => [...prev.slice(-300), [msg.data.lat, msg.data.lng]]);
      }
      if (msg.type === 'new_event') {
        setEvents(prev => [{ ...msg.data, status: 'active' }, ...prev]);
      }
    };
    api.getEvents().then((r:any) =>
      setEvents(r.data.map((e:Event) => ({ ...e, status: 'active' })))
    );
    return () => ws.current?.close();
  }, []);

  const cmd = async (action: string, extra = {}) => {
    if (cmdLoading) return;
    setCmdLoading(action);
    try {
      await api.droneCommand({ action, ...extra });
      if (action === 'start_patrol') setPatrolling(true);
      if (action === 'stop_patrol') setPatrolling(false);
    } finally {
      setTimeout(() => setCmdLoading(null), 800);
    }
  };

  const resolveEvent = async (id: number, result: 'resolved'|'failed') => {
    if (resolvingIds.includes(id)) return;
    setResolvingIds(prev => [...prev, id]);
    try {
      await api.deleteEvent(id);
      setEvents(prev => prev.filter(e => e.id !== id));
      if (result === 'resolved') setResolvedCount(c => c + 1);
      else setFailedCount(c => c + 1);
    } finally {
      setResolvingIds(prev => prev.filter(i => i !== id));
    }
  };

  const startPatrol = async () => {
    if (cmdLoading) return;
    setCmdLoading('start_patrol');
    try {
      if (waypoints.length > 0) {
        await api.droneCommand({ action: 'set_waypoints', waypoints: [SCHOOL, ...waypoints, SCHOOL] });
      }
      await api.droneCommand({ action: 'start_patrol' });
      await api.startAI('sim');
      setPatrolling(true);
      setAiActive(true);
    } finally {
      setTimeout(() => setCmdLoading(null), 800);
    }
  };

  const stopPatrol = async () => {
    if (cmdLoading) return;
    setCmdLoading('stop_patrol');
    try {
      await api.droneCommand({ action: 'stop_patrol' });
      await api.stopAI();
      setPatrolling(false);
      setAiActive(false);
    } finally {
      setTimeout(() => setCmdLoading(null), 800);
    }
  };

  const active = events.filter(e => e.status === 'active');
  const battColor = drone.battery > 50 ? '#22c55e' : drone.battery > 20 ? '#f59e0b' : '#ef4444';
  const isLoading = cmdLoading !== null;

  const GradBtn = ({ bg, border, onClick, children, full, disabled, small }: any) => (
    <button onClick={onClick} disabled={disabled || isLoading} style={{
      background: (disabled || isLoading) ? '#0d1f35' : bg,
      color: (disabled || isLoading) ? '#334155' : '#fff',
      border: `1px solid ${border || 'transparent'}`,
      borderRadius: 8, padding: small ? '7px 4px' : '10px 6px',
      cursor: (disabled || isLoading) ? 'not-allowed' : 'pointer',
      fontWeight: 700, fontSize: small ? 10 : 11,
      width: full ? '100%' : undefined,
      flex: full ? undefined : 1,
      opacity: (disabled || isLoading) ? 0.5 : 1,
      transition: 'all 0.15s'
    }}>{children}</button>
  );

  return (
    <div style={{ display:'flex', height:'100vh', background:'#020817', fontFamily:"'Inter',sans-serif", color:'#e2e8f0' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        @keyframes pulse2{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.7;transform:scale(1.05)}}
        @keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
        ::-webkit-scrollbar{width:3px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:#1e293b;border-radius:2px}
        .leaflet-container{background:#020817!important}
      `}</style>

      <Sidebar user={user} onLogout={onLogout} activeCount={active.length} />

      {/* SOL PANEL */}
      <div style={{
        width:300, background:'linear-gradient(180deg,#080f1e,#050c18)',
        borderRight:'1px solid #0d1f35',
        display:'flex', flexDirection:'column', overflow:'hidden'
      }}>
        {/* Header */}
        <div style={{ padding:'14px 16px', background:'linear-gradient(90deg,#0d1f35,#091628)', borderBottom:'1px solid #0d1f35' }}>
          <div style={{ fontSize:11, fontWeight:800, color:'#38bdf8', letterSpacing:2, marginBottom:5 }}>
            🚔 AKSARAY POLİS DRONE
          </div>
          <div style={{ display:'flex', gap:8, alignItems:'center' }}>
            <div style={{
              width:7, height:7, borderRadius:'50%',
              background: drone.armed ? '#22c55e' : '#475569',
              boxShadow: drone.armed ? '0 0 6px #22c55e' : 'none',
              animation: drone.armed ? 'pulse2 2s infinite' : 'none'
            }}/>
            <span style={{ fontSize:11, color:'#475569' }}>{drone.armed ? 'Sistem Aktif' : 'Bekleniyor'}</span>
            <span style={{ marginLeft:'auto', fontSize:11, color:battColor, fontWeight:700 }}>🔋 {drone.battery}%</span>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display:'flex', borderBottom:'1px solid #0d1f35', background:'#050c18' }}>
          {[
            { id:'control', label:'🎮 Kontrol' },
            { id:'events',  label:`🚨 Olaylar${active.length>0?` (${active.length})`:''}` },
            { id:'camera',  label:'📷 Kamera' },
          ].map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id as any)} style={{
              flex:1, padding:'10px 4px',
              background: activeTab===t.id ? '#0d1f35' : 'transparent',
              color: activeTab===t.id ? '#38bdf8' : '#334155',
              border:'none',
              borderBottom: activeTab===t.id ? '2px solid #38bdf8' : '2px solid transparent',
              cursor:'pointer', fontSize:10, fontWeight:700,
              transition:'all 0.2s'
            }}>{t.label}</button>
          ))}
        </div>

        {/* İçerik */}
        <div style={{ flex:1, overflowY:'auto', padding:12, display:'flex', flexDirection:'column', gap:10 }}>

          {/* KONTROL TAB */}
          {activeTab === 'control' && (
            <div style={{ display:'flex', flexDirection:'column', gap:10, animation:'fadeIn 0.2s' }}>

              {/* İstatistik */}
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:6 }}>
                {[
                  { l:'AKTİF', v:active.length, c:'#f59e0b' },
                  { l:'TAMAM', v:resolvedCount,  c:'#22c55e' },
                  { l:'HATA',  v:failedCount,    c:'#ef4444' },
                ].map(s => (
                  <div key={s.l} style={{
                    background:'linear-gradient(135deg,#0d1f35,#091628)',
                    borderRadius:8, padding:'8px 4px',
                    textAlign:'center', border:'1px solid #1e3a5f'
                  }}>
                    <div style={{ fontSize:22, fontWeight:800, color:s.c }}>{s.v}</div>
                    <div style={{ fontSize:9, color:'#334155', fontWeight:600 }}>{s.l}</div>
                  </div>
                ))}
              </div>

              {/* Drone durum */}
              <div style={{ background:'linear-gradient(135deg,#0d1f35,#091628)', borderRadius:12, padding:14, border:'1px solid #1e3a5f' }}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6, marginBottom:10 }}>
                  {[
                    { k:'MOD',    v:drone.mode,           c:'#38bdf8', icon:'📡' },
                    { k:'İRTİFA', v:`${drone.altitude}m`, c:'#a78bfa', icon:'📊' },
                    { k:'HIZ',    v:`${drone.speed}m/s`,  c:'#34d399', icon:'💨' },
                    { k:'YÖN',    v:`${drone.heading}°`,  c:'#fb923c', icon:'🧭' },
                  ].map(item => (
                    <div key={item.k} style={{ background:'#020817', borderRadius:8, padding:'8px 10px', border:'1px solid #0d1f35' }}>
                      <div style={{ fontSize:9, color:'#334155', fontWeight:600, marginBottom:3 }}>{item.icon} {item.k}</div>
                      <div style={{ fontSize:13, fontWeight:700, color:item.c }}>{item.v}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', fontSize:10, marginBottom:5 }}>
                  <span style={{ color:'#334155', fontWeight:600 }}>⚡ BATARYA</span>
                  <span style={{ color:battColor, fontWeight:800 }}>{drone.battery}%</span>
                </div>
                <div style={{ background:'#020817', borderRadius:6, height:8, border:'1px solid #0d1f35', overflow:'hidden' }}>
                  <div style={{
                    width:`${drone.battery}%`, height:'100%',
                    background:`linear-gradient(90deg,${battColor}88,${battColor})`,
                    borderRadius:6, transition:'width 0.8s',
                    boxShadow:`0 0 8px ${battColor}44`
                  }}/>
                </div>
              </div>

              {/* Uçuş kontrol */}
              <div style={{ background:'linear-gradient(135deg,#0d1f35,#091628)', borderRadius:12, padding:14, border:'1px solid #1e3a5f' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                  <div style={{ fontSize:10, color:'#334155', fontWeight:700, letterSpacing:1 }}>🎮 UÇUŞ KONTROL</div>
                  {isLoading && (
                    <div style={{ fontSize:9, color:'#38bdf8', animation:'pulse2 1s infinite' }}>⏳ İşleniyor...</div>
                  )}
                </div>
                <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                  <GradBtn
                    bg="linear-gradient(135deg,#14532d,#16a34a)"
                    border="#22c55e33"
                    onClick={() => cmd('takeoff')}
                    full>
                    {cmdLoading==='takeoff' ? '⏳ Havalanıyor...' : '🛫 HAVALN'}
                  </GradBtn>

                  <div style={{ display:'flex', gap:6 }}>
                    <GradBtn
                      bg={patrolling ? 'linear-gradient(135deg,#1e3a8a,#1d4ed8)' : 'linear-gradient(135deg,#1d4ed8,#2563eb)'}
                      border="#3b82f633"
                      onClick={startPatrol}>
                      {cmdLoading==='start_patrol' ? '⏳ Başlıyor...' : patrolling ? '✅ DEVRİYEDE' : '🔄 DEVRİYE'}
                    </GradBtn>
                    <GradBtn
                      bg="linear-gradient(135deg,#78350f,#b45309)"
                      border="#f59e0b33"
                      onClick={stopPatrol}>
                      {cmdLoading==='stop_patrol' ? '⏳...' : '⏹ DUR'}
                    </GradBtn>
                  </div>

                  <div style={{ display:'flex', gap:6 }}>
                    <GradBtn
                      bg="linear-gradient(135deg,#4c1d95,#6d28d9)"
                      border="#7c3aed33"
                      onClick={() => cmd('return_home')}>
                      {cmdLoading==='return_home' ? '⏳...' : '🏠 ŞARJ'}
                    </GradBtn>
                    <GradBtn
                      bg="linear-gradient(135deg,#7f1d1d,#dc2626)"
                      border="#ef444433"
                      onClick={() => cmd('land')}>
                      {cmdLoading==='land' ? '⏳...' : '🛬 İNDİR'}
                    </GradBtn>
                  </div>
                </div>
              </div>

              {/* Rota planlama */}
              <div style={{ background:'linear-gradient(135deg,#0d1f35,#091628)', borderRadius:12, padding:14, border:'1px solid #1e3a5f' }}>
                <div style={{ fontSize:10, color:'#334155', fontWeight:700, letterSpacing:1, marginBottom:10 }}>📍 ROTA PLANLAMA</div>
                <div style={{ fontSize:11, color:'#475569', marginBottom:8 }}>
                  {addingWaypoint ? '🖱 Haritaya tıkla → nokta ekle' : `${waypoints.length} waypoint eklendi`}
                </div>
                <div style={{ display:'flex', gap:6 }}>
                  <GradBtn
                    bg={addingWaypoint ? 'linear-gradient(135deg,#0f766e,#0d9488)' : 'linear-gradient(135deg,#134e4a,#0f766e)'}
                    border="#14b8a633"
                    onClick={() => setAddingWaypoint(!addingWaypoint)}
                    disabled={false}>
                    {addingWaypoint ? '✅ EKLEME MODU' : '➕ NOKTA EKLE'}
                  </GradBtn>
                  <GradBtn
                    bg="linear-gradient(135deg,#1e293b,#334155)"
                    border="#33415533"
                    onClick={() => setWaypoints([])}
                    disabled={false}>
                    🗑 TEMİZLE
                  </GradBtn>
                </div>
                {waypoints.length > 0 && (
                  <div style={{ marginTop:8, display:'flex', flexDirection:'column', gap:3 }}>
                    {waypoints.map((wp, i) => (
                      <div key={i} style={{
                        background:'#020817', borderRadius:6, padding:'5px 8px',
                        fontSize:10, color:'#475569',
                        display:'flex', justifyContent:'space-between', alignItems:'center',
                        border:'1px solid #0d1f35'
                      }}>
                        <span>📍 {i+1}. {wp.lat.toFixed(4)}, {wp.lng.toFixed(4)}</span>
                        <button onClick={() => setWaypoints(prev=>prev.filter((_,j)=>j!==i))} style={{
                          background:'none', border:'none', color:'#ef4444', cursor:'pointer', fontSize:14
                        }}>×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* AI Senaryo */}
              <div style={{ background:'linear-gradient(135deg,#0d1f35,#091628)', borderRadius:12, padding:14, border:'1px solid #1e3a5f' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                  <div style={{ fontSize:10, color:'#334155', fontWeight:700, letterSpacing:1 }}>🤖 AI SENARYO</div>
                  {aiActive && (
                    <div style={{
                      fontSize:9, fontWeight:700, padding:'2px 8px', borderRadius:20,
                      background:'#14532d', color:'#4ade80', border:'1px solid #16a34a',
                      animation:'pulse2 2s infinite'
                    }}>● CANLI</div>
                  )}
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:5 }}>
                  {[
                    { sc:'fire',   label:'🔥 Yangın',  bg:'linear-gradient(135deg,#7f1d1d,#991b1b)', border:'#ef444433' },
                    { sc:'motion', label:'👊 Kavga',   bg:'linear-gradient(135deg,#78350f,#92400e)', border:'#f59e0b33' },
                    { sc:'smoke',  label:'💨 Duman',   bg:'linear-gradient(135deg,#1e3a5f,#1e4080)', border:'#60a5fa33' },
                    { sc:'normal', label:'🟢 Normal',  bg:'linear-gradient(135deg,#14532d,#166534)', border:'#22c55e33' },
                  ].map(s => (
                    <button key={s.sc}
                      onClick={() => { api.setScenario(s.sc); if(!aiActive){ api.startAI('sim'); setAiActive(true); } }}
                      style={{
                        background:s.bg, color:'#fff', border:`1px solid ${s.border}`,
                        borderRadius:8, padding:'9px 4px', cursor:'pointer', fontSize:11, fontWeight:600,
                        transition:'all 0.15s'
                      }}>{s.label}</button>
                  ))}
                </div>
              </div>

              {/* Harita */}
              <div style={{ background:'linear-gradient(135deg,#0d1f35,#091628)', borderRadius:12, padding:14, border:'1px solid #1e3a5f' }}>
                <div style={{ fontSize:10, color:'#334155', fontWeight:700, letterSpacing:1, marginBottom:10 }}>🗺 HARİTA</div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6, marginBottom:6 }}>
                  {[{t:'dark',l:'🌑 Karanlık'},{t:'satellite',l:'🛰 Uydu'}].map(m => (
                    <button key={m.t} onClick={() => setMapType(m.t as any)} style={{
                      background: mapType===m.t ? 'linear-gradient(135deg,#1d4ed8,#2563eb)' : '#020817',
                      color: mapType===m.t ? '#fff' : '#334155',
                      border:`1px solid ${mapType===m.t ? '#3b82f633' : '#0d1f35'}`,
                      borderRadius:8, padding:'9px 6px', cursor:'pointer', fontSize:11, fontWeight:600
                    }}>{m.l}</button>
                  ))}
                </div>
                <button onClick={() => setFollowDrone(!followDrone)} style={{
                  background: followDrone ? 'linear-gradient(135deg,#134e4a,#0f766e)' : '#020817',
                  color: followDrone ? '#2dd4bf' : '#334155',
                  border:`1px solid ${followDrone ? '#14b8a633' : '#0d1f35'}`,
                  borderRadius:8, padding:'9px', cursor:'pointer',
                  fontSize:11, fontWeight:600, width:'100%'
                }}>{followDrone ? '🔒 Drone Takip Aktif' : '🔓 Drone Takip Kapalı'}</button>
              </div>
            </div>
          )}

          {/* OLAYLAR TAB */}
          {activeTab === 'events' && (
            <div style={{ display:'flex', flexDirection:'column', gap:8, animation:'fadeIn 0.2s' }}>
              {active.length === 0 ? (
                <div style={{ textAlign:'center', padding:'50px 0', color:'#1e3a5f' }}>
                  <div style={{ fontSize:36, marginBottom:8 }}>✅</div>
                  <div style={{ fontSize:13 }}>Aktif olay yok</div>
                </div>
              ) : active.map(ev => (
                <div key={ev.id} style={{
                  background:`linear-gradient(135deg,${SEV_COLOR[ev.severity]}0a,${SEV_COLOR[ev.severity]}05)`,
                  borderRadius:10, padding:12,
                  border:`1px solid ${SEV_COLOR[ev.severity]}33`,
                  animation:'fadeIn 0.3s'
                }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                    <div style={{ fontSize:12, fontWeight:700, color:SEV_COLOR[ev.severity] }}>
                      {ev.severity==='critical'?'🔴':ev.severity==='warning'?'🟡':'🔵'} {ev.type}
                    </div>
                    <div style={{ fontSize:10, color:'#1e3a5f' }}>
                      {new Date(ev.timestamp).toLocaleTimeString('tr-TR')}
                    </div>
                  </div>
                  <div style={{ fontSize:11, color:'#475569', marginBottom:5, lineHeight:1.5 }}>{ev.description}</div>
                  <div style={{ fontSize:10, color:'#1e3a5f', marginBottom:8, fontFamily:'monospace' }}>
                    📍 {ev.lat.toFixed(4)}, {ev.lng.toFixed(4)}
                  </div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:5 }}>
                    <button
                      onClick={() => resolveEvent(ev.id, 'resolved')}
                      disabled={resolvingIds.includes(ev.id)}
                      style={{
                        background:'linear-gradient(135deg,#14532d,#16a34a)',
                        color:'#86efac', border:'1px solid #22c55e33',
                        borderRadius:6, padding:'7px', cursor: resolvingIds.includes(ev.id) ? 'not-allowed' : 'pointer',
                        fontSize:11, fontWeight:700,
                        opacity: resolvingIds.includes(ev.id) ? 0.5 : 1,
                        transition:'all 0.15s'
                      }}>
                      {resolvingIds.includes(ev.id) ? '⏳...' : '✅ TAMAMLANDI'}
                    </button>
                    <button
                      onClick={() => resolveEvent(ev.id, 'failed')}
                      disabled={resolvingIds.includes(ev.id)}
                      style={{
                        background:'linear-gradient(135deg,#450a0a,#7f1d1d)',
                        color:'#fca5a5', border:'1px solid #ef444433',
                        borderRadius:6, padding:'7px', cursor: resolvingIds.includes(ev.id) ? 'not-allowed' : 'pointer',
                        fontSize:11, fontWeight:700,
                        opacity: resolvingIds.includes(ev.id) ? 0.5 : 1,
                        transition:'all 0.15s'
                      }}>
                      {resolvingIds.includes(ev.id) ? '⏳...' : '❌ BAŞARISIZ'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* KAMERA TAB */}
          {activeTab === 'camera' && (
            <div style={{ display:'flex', flexDirection:'column', gap:10, animation:'fadeIn 0.2s' }}>
              <div style={{ background:'linear-gradient(135deg,#0d1f35,#091628)', borderRadius:12, padding:14, border:'1px solid #1e3a5f' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                  <div style={{ fontSize:10, color:'#334155', fontWeight:700, letterSpacing:1 }}>📷 DRONE KAMERASI</div>
                  {drone.recording && (
                    <div style={{
                      fontSize:9, fontWeight:700, padding:'2px 8px', borderRadius:20,
                      background:'#7f1d1d', color:'#fca5a5', border:'1px solid #ef4444',
                      animation:'pulse2 1s infinite'
                    }}>⏺ KAYIT</div>
                  )}
                </div>
                {drone.frame ? (
                  <div style={{ position:'relative' }}>
                    <img src={`data:image/jpeg;base64,${drone.frame}`}
                      style={{ width:'100%', borderRadius:8, border:'1px solid #1e3a5f', boxShadow:'0 4px 20px #000a' }}
                      alt="drone kamera" />
                    <div style={{ position:'absolute', top:6, left:6, fontSize:9, color:'#22c55e', fontFamily:'monospace', textShadow:'0 0 4px #000' }}>
                      ● CANLI CAM-1
                    </div>
                    <div style={{ position:'absolute', bottom:6, right:6, fontSize:9, color:'#22c55e', fontFamily:'monospace', textShadow:'0 0 4px #000' }}>
                      {drone.lat.toFixed(4)},{drone.lng.toFixed(4)}
                    </div>
                  </div>
                ) : (
                  <div style={{ background:'#020817', borderRadius:8, padding:'40px 20px', textAlign:'center', color:'#1e3a5f', border:'1px dashed #1e3a5f' }}>
                    <div style={{ fontSize:32, marginBottom:8 }}>📷</div>
                    <div style={{ fontSize:11 }}>Devriye başlatınca görünür</div>
                  </div>
                )}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6, marginTop:10 }}>
                  <button onClick={() => api.takePhoto()} style={{
                    background:'linear-gradient(135deg,#1e3a8a,#1d4ed8)',
                    color:'#fff', border:'1px solid #3b82f633',
                    borderRadius:8, padding:'9px', cursor:'pointer', fontWeight:700, fontSize:11
                  }}>📸 FOTOĞRAF</button>
                  <button onClick={() => api.toggleVideo()} style={{
                    background: drone.recording ? 'linear-gradient(135deg,#7f1d1d,#b91c1c)' : 'linear-gradient(135deg,#991b1b,#dc2626)',
                    color:'#fff', border:'1px solid #ef444433',
                    borderRadius:8, padding:'9px', cursor:'pointer', fontWeight:700, fontSize:11
                  }}>{drone.recording ? '⏹ DURDUR' : '🔴 VİDEO'}</button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Alt çubuk */}
        <div style={{ padding:'8px 14px', background:'#020817', borderTop:'1px solid #0d1f35', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div style={{ fontSize:10, color:'#1e3a5f' }}>{new Date().toLocaleTimeString('tr-TR')}</div>
          <div style={{ display:'flex', gap:8 }}>
            {aiActive && <span style={{ fontSize:9, color:'#22c55e', fontWeight:700 }}>🤖 AI AKTİF</span>}
            {addingWaypoint && <span style={{ fontSize:9, color:'#38bdf8', fontWeight:700, animation:'pulse2 1s infinite' }}>✏️ TIKla</span>}
            {isLoading && <span style={{ fontSize:9, color:'#f59e0b', fontWeight:700 }}>⏳ İşleniyor</span>}
          </div>
        </div>
      </div>

      {/* HARITA */}
      <div style={{ flex:1, position:'relative' }}>
        <MapContainer center={[SCHOOL.lat, SCHOOL.lng]} zoom={16}
          style={{ height:'100%', width:'100%' }} zoomControl={false}>
          <TileLayer url={TILES[mapType]} attribution="" maxZoom={20} />
          <MapClickHandler
            onMapClick={(lat:number, lng:number) => setWaypoints(prev=>[...prev,{lat,lng}])}
            addingWaypoint={addingWaypoint}
          />
          <MapFollower lat={drone.lat} lng={drone.lng} follow={followDrone} />

          {/* Rota */}
          {waypoints.length > 0 && <>
            <Polyline
              positions={[[SCHOOL.lat,SCHOOL.lng],...waypoints.map(w=>[w.lat,w.lng] as [number,number]),[SCHOOL.lat,SCHOOL.lng]]}
              pathOptions={{ color:'#3b82f6', weight:2, opacity:0.5, dashArray:'6 4' }}
            />
            {waypoints.map((wp,i) => (
              <Marker key={i} position={[wp.lat,wp.lng]} icon={waypointIcon(i+1)}>
                <Popup>
                  <div style={{ background:'#0f172a', color:'#e2e8f0', padding:8, borderRadius:6 }}>
                    <b>Waypoint {i+1}</b><br/>{wp.lat.toFixed(5)}, {wp.lng.toFixed(5)}
                  </div>
                </Popup>
              </Marker>
            ))}
          </>}

          {/* Okul */}
          <Marker position={[SCHOOL.lat, SCHOOL.lng]} icon={homeIcon}>
            <Popup>
              <div style={{ background:'#0f172a', color:'#e2e8f0', padding:10, borderRadius:8 }}>
                <b>🏫 Şehit Yavuz Çoban MTAL</b><br/>
                <span style={{ color:'#22c55e' }}>🔋 Şarj & Kalkış Noktası</span>
              </div>
            </Popup>
          </Marker>

          <Circle center={[SCHOOL.lat, SCHOOL.lng]} radius={50}
            pathOptions={{ color:'#22c55e', fillColor:'#22c55e', fillOpacity:0.08, weight:1, dashArray:'4 4' }}
          />

          {/* Drone */}
          <Marker position={[drone.lat, drone.lng]} icon={droneIcon(drone.armed)}>
            <Popup>
              <div style={{ background:'#0f172a', color:'#e2e8f0', padding:10, borderRadius:8 }}>
                <b style={{ color:'#38bdf8' }}>🚁 Drone-1</b><br/>
                Mod: {drone.mode}<br/>
                Batarya: <span style={{ color:battColor }}>{drone.battery}%</span><br/>
                İrtifa: {drone.altitude}m
              </div>
            </Popup>
          </Marker>

          {trail.length > 1 && (
            <Polyline positions={trail}
              pathOptions={{ color:'#38bdf8', weight:2, opacity:0.4, dashArray:'3 6' }}
            />
          )}

          {/* Olaylar */}
          {active.map(ev => (
            <React.Fragment key={ev.id}>
              <Circle center={[ev.lat,ev.lng]} radius={60}
                pathOptions={{ color:SEV_COLOR[ev.severity], fillColor:SEV_COLOR[ev.severity], fillOpacity:0.12, weight:2 }}
              />
              <Marker position={[ev.lat,ev.lng]} icon={eventIcon(ev.severity)}>
                <Popup>
                  <div style={{ background:'#0f172a', color:'#e2e8f0', padding:12, borderRadius:10, minWidth:200 }}>
                    <div style={{ fontWeight:700, fontSize:13, color:SEV_COLOR[ev.severity], marginBottom:6 }}>{ev.type}</div>
                    <div style={{ fontSize:12, marginBottom:8, lineHeight:1.5 }}>{ev.description}</div>
                    <div style={{ fontSize:11, color:'#475569', marginBottom:10 }}>
                      🕐 {new Date(ev.timestamp).toLocaleTimeString('tr-TR')}
                    </div>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6 }}>
                      <button onClick={() => resolveEvent(ev.id,'resolved')}
                        disabled={resolvingIds.includes(ev.id)} style={{
                        background:'#14532d', color:'#86efac', border:'1px solid #16a34a',
                        borderRadius:6, padding:'7px', cursor:'pointer', fontSize:11, fontWeight:700,
                        opacity: resolvingIds.includes(ev.id) ? 0.5 : 1
                      }}>✅ TAMAM</button>
                      <button onClick={() => resolveEvent(ev.id,'failed')}
                        disabled={resolvingIds.includes(ev.id)} style={{
                        background:'#450a0a', color:'#fca5a5', border:'1px solid #dc2626',
                        borderRadius:6, padding:'7px', cursor:'pointer', fontSize:11, fontWeight:700,
                        opacity: resolvingIds.includes(ev.id) ? 0.5 : 1
                      }}>❌ BAŞARISIZ</button>
                    </div>
                  </div>
                </Popup>
              </Marker>
            </React.Fragment>
          ))}
        </MapContainer>

        {/* Sağ üst */}
        <div style={{ position:'absolute', top:16, right:16, zIndex:1000, display:'flex', gap:5 }}>
          {[{t:'dark',l:'🌑 Karanlık'},{t:'satellite',l:'🛰 Uydu'}].map(m => (
            <button key={m.t} onClick={() => setMapType(m.t as any)} style={{
              background: mapType===m.t ? 'rgba(29,78,216,0.9)' : 'rgba(2,8,23,0.85)',
              color:'#fff', border:'1px solid #1e3a5f', borderRadius:8,
              padding:'7px 12px', cursor:'pointer', fontSize:11, fontWeight:600,
              backdropFilter:'blur(8px)', boxShadow:'0 4px 12px #000a'
            }}>{m.l}</button>
          ))}
        </div>

        {/* Sağ alt */}
        <div style={{
          position:'absolute', bottom:16, right:16, zIndex:1000,
          background:'rgba(2,8,23,0.92)', borderRadius:10, padding:'8px 16px',
          border:'1px solid #0d1f35', backdropFilter:'blur(12px)',
          display:'flex', gap:14, alignItems:'center',
          fontSize:11, color:'#334155', boxShadow:'0 4px 20px #000a'
        }}>
          <span style={{ fontFamily:'monospace' }}>📍 {drone.lat.toFixed(5)}, {drone.lng.toFixed(5)}</span>
          <span>🔋 <span style={{ color:battColor, fontWeight:700 }}>{drone.battery}%</span></span>
          <span>📡 <span style={{ color:'#38bdf8', fontWeight:700 }}>{drone.mode}</span></span>
          {aiActive && <span style={{ color:'#22c55e', fontWeight:700, animation:'pulse2 2s infinite' }}>🤖 AI</span>}
        </div>

        {addingWaypoint && (
          <div style={{
            position:'absolute', top:16, left:16, zIndex:1000,
            background:'rgba(14,116,144,0.92)', borderRadius:10, padding:'10px 16px',
            border:'1px solid #22d3ee', backdropFilter:'blur(8px)',
            fontSize:12, color:'#fff', fontWeight:700,
            animation:'pulse2 1.5s infinite'
          }}>✏️ Haritaya tıklayarak waypoint ekle</div>
        )}
      </div>
    </div>
  );
}