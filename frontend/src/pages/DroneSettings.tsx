import React, { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import { User } from '../types';
import { api } from '../api';

interface Props { user: User; onLogout: () => void; }

export default function DroneSettings({ user, onLogout }: Props) {
  const [zones, setZones] = useState<any[]>([]);
  const [newZone, setNewZone] = useState({ name: '', lat: '38.3687', lng: '34.0370', radius: '100' });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.getZones().then(r => setZones(r.data));
  }, []);

  const addZone = async () => {
    if (!newZone.name) return;
    const r = await api.addZone({
      name: newZone.name,
      lat: parseFloat(newZone.lat),
      lng: parseFloat(newZone.lng),
      radius: parseInt(newZone.radius)
    });
    setZones(prev => [...prev, r.data]);
    setMsg('✅ Bölge eklendi');
    setTimeout(() => setMsg(''), 2000);
  };

  const Input = ({ label, value, onChange }: any) => (
    <div>
      <label style={{ fontSize: 11, color: '#64748b', fontWeight: 600, display: 'block', marginBottom: 5 }}>
        {label}
      </label>
      <input value={value} onChange={e => onChange(e.target.value)} style={{
        width: '100%', background: '#1e293b', border: '1px solid #334155',
        borderRadius: 6, padding: '8px 12px', color: '#e2e8f0',
        fontSize: 13, outline: 'none', boxSizing: 'border-box' as any
      }} />
    </div>
  );

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#020817', fontFamily: 'sans-serif' }}>
      <Sidebar user={user} onLogout={onLogout} />

      <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: '#e2e8f0', marginBottom: 20 }}>
          🚁 Drone Ayarları
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* Devriye Ayarları */}
          <div style={{ background: '#0f172a', borderRadius: 12, padding: 20, border: '1px solid #1e293b' }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#38bdf8', marginBottom: 16 }}>
              🔄 Devriye Ayarları
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ background: '#1e293b', borderRadius: 8, padding: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 4 }}>Devriye Hızı</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#38bdf8' }}>8 m/s</div>
              </div>
              <div style={{ background: '#1e293b', borderRadius: 8, padding: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 4 }}>Uçuş İrtifası</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#38bdf8' }}>30 m</div>
              </div>
              <div style={{ background: '#1e293b', borderRadius: 8, padding: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 4 }}>Şarj Eşiği</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#f59e0b' }}>%20</div>
              </div>
              <div style={{ background: '#1e293b', borderRadius: 8, padding: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', marginBottom: 4 }}>Toplam Waypoint</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#22c55e' }}>8</div>
              </div>
            </div>
          </div>

          {/* Geofence */}
          <div style={{ background: '#0f172a', borderRadius: 12, padding: 20, border: '1px solid #1e293b' }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#38bdf8', marginBottom: 16 }}>
              🚫 Yasak Bölge Ekle
            </div>
            {user.role === 'admin' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Input label="BÖLGE ADI" value={newZone.name}
                  onChange={(v: string) => setNewZone(p => ({ ...p, name: v }))} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <Input label="LAT" value={newZone.lat}
                    onChange={(v: string) => setNewZone(p => ({ ...p, lat: v }))} />
                  <Input label="LNG" value={newZone.lng}
                    onChange={(v: string) => setNewZone(p => ({ ...p, lng: v }))} />
                </div>
                <Input label="YARI CAP (metre)" value={newZone.radius}
                  onChange={(v: string) => setNewZone(p => ({ ...p, radius: v }))} />
                {msg && <div style={{ color: '#4ade80', fontSize: 12 }}>{msg}</div>}
                <button onClick={addZone} style={{
                  background: '#1d4ed8', color: '#fff', border: 'none',
                  borderRadius: 6, padding: '10px', cursor: 'pointer', fontWeight: 700, fontSize: 13
                }}>➕ Bölge Ekle</button>
              </div>
            ) : (
              <div style={{ color: '#475569', fontSize: 12 }}>Bu özellik sadece admin kullanıcılar içindir.</div>
            )}
          </div>
        </div>

        {/* Mevcut Bölgeler */}
        <div style={{ background: '#0f172a', borderRadius: 12, padding: 20, border: '1px solid #1e293b', marginTop: 20 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#38bdf8', marginBottom: 16 }}>
            📍 Aktif Yasak Bölgeler ({zones.length})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
            {zones.map(z => (
              <div key={z.id} style={{ background: '#1e293b', borderRadius: 8, padding: 12, border: '1px solid #334155' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#e2e8f0', marginBottom: 6 }}>🚫 {z.name}</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>
                  📍 {z.lat}, {z.lng}<br />
                  ⭕ Yarıçap: {z.radius}m<br />
                  🕐 {z.active_hours?.[0]}:00 - {z.active_hours?.[1]}:00
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}