import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line } from 'recharts';
import Sidebar from '../components/Sidebar';
import { User, Event, SEV_COLOR } from '../types';
import { api } from '../api';

interface Props { user: User; onLogout: () => void; }

export default function Reports({ user, onLogout }: Props) {
  const [events, setEvents] = useState<Event[]>([]);

  useEffect(() => { api.getEvents().then(r => setEvents(r.data)); }, []);

  // Olay tipi dağılımı
  const typeData = Object.entries(
    events.reduce((acc: any, e) => {
      acc[e.type] = (acc[e.type] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value })).sort((a: any, b: any) => b.value - a.value).slice(0, 8);

  // Şiddet dağılımı
  const sevData = [
    { name: 'Kritik', value: events.filter(e => e.severity === 'critical').length, color: '#ef4444' },
    { name: 'Uyarı',  value: events.filter(e => e.severity === 'warning').length,  color: '#f59e0b' },
    { name: 'Bilgi',  value: events.filter(e => e.severity === 'info').length,     color: '#3b82f6' },
  ];

  // Saatlik dağılım
  const hourData = Array.from({ length: 24 }, (_, h) => ({
    saat: `${h}:00`,
    olay: events.filter(e => new Date(e.timestamp).getHours() === h).length
  }));

  const COLORS = ['#ef4444','#f59e0b','#3b82f6','#22c55e','#a78bfa','#f472b6','#34d399','#fb923c'];

  const Stat = ({ label, value, color, sub }: any) => (
    <div style={{ background: '#0f172a', borderRadius: 10, padding: 16, border: '1px solid #1e293b' }}>
      <div style={{ fontSize: 11, color: '#475569', fontWeight: 600, marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700, color: color || '#e2e8f0' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>{sub}</div>}
    </div>
  );

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#020817', fontFamily: 'sans-serif' }}>
      <Sidebar user={user} onLogout={onLogout} />

      <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: '#e2e8f0', marginBottom: 20 }}>
          📊 Raporlar & İstatistikler
        </div>

        {/* Özet */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 24 }}>
          <Stat label="TOPLAM OLAY" value={events.length} color="#38bdf8" />
          <Stat label="KRİTİK" value={events.filter(e=>e.severity==='critical').length} color="#ef4444" />
          <Stat label="UYARI" value={events.filter(e=>e.severity==='warning').length} color="#f59e0b" />
          <Stat label="BİLGİ" value={events.filter(e=>e.severity==='info').length} color="#3b82f6" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          {/* Olay tipi bar chart */}
          <div style={{ background: '#0f172a', borderRadius: 12, padding: 20, border: '1px solid #1e293b' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#94a3b8', marginBottom: 16 }}>
              Olay Tipi Dağılımı
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={typeData} layout="vertical">
                <XAxis type="number" stroke="#334155" tick={{ fill: '#64748b', fontSize: 11 }} />
                <YAxis type="category" dataKey="name" stroke="#334155" tick={{ fill: '#94a3b8', fontSize: 10 }} width={100} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', color: '#e2e8f0', fontSize: 12 }} />
                <Bar dataKey="value" fill="#38bdf8" radius={[0,4,4,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Şiddet pie chart */}
          <div style={{ background: '#0f172a', borderRadius: 12, padding: 20, border: '1px solid #1e293b' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#94a3b8', marginBottom: 16 }}>
              Şiddet Seviyesi Dağılımı
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={sevData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                  {sevData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', color: '#e2e8f0', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Saatlik dağılım */}
        <div style={{ background: '#0f172a', borderRadius: 12, padding: 20, border: '1px solid #1e293b' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#94a3b8', marginBottom: 16 }}>
            Saatlik Olay Dağılımı (24 Saat)
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={hourData}>
              <XAxis dataKey="saat" stroke="#334155" tick={{ fill: '#64748b', fontSize: 10 }} />
              <YAxis stroke="#334155" tick={{ fill: '#64748b', fontSize: 10 }} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', color: '#e2e8f0', fontSize: 12 }} />
              <Line type="monotone" dataKey="olay" stroke="#38bdf8" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}