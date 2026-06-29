import React, { useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import { User, Event, SEV_COLOR, SEV_BG, SEV_LABEL } from '../types';
import { api } from '../api';

interface Props { user: User; onLogout: () => void; }

export default function Events({ user, onLogout }: Props) {
  const [events, setEvents] = useState<Event[]>([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const load = async () => {
    const r = await api.getEvents();
    setEvents(r.data);
  };

  useEffect(() => { load(); }, []);

  const deleteEvent = async (id: number) => {
    await api.deleteEvent(id);
    setEvents(prev => prev.filter(e => e.id !== id));
  };

  const clearAll = async () => {
    if (!window.confirm('Tüm olaylar silinecek. Emin misiniz?')) return;
    await api.clearEvents();
    setEvents([]);
  };

  const filtered = events.filter(e => {
    if (filter !== 'all' && e.severity !== filter) return false;
    if (search && !e.type.toLowerCase().includes(search.toLowerCase()) &&
        !e.description.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#020817', fontFamily: 'sans-serif' }}>
      <Sidebar user={user} onLogout={onLogout} activeCount={events.length} />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Başlık */}
        <div style={{
          padding: '16px 24px', borderBottom: '1px solid #1e293b',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#e2e8f0' }}>🚨 Olay Kayıtları</div>
            <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
              Toplam {events.length} olay kayıtlı
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={load} style={{
              background: '#1e293b', color: '#94a3b8', border: '1px solid #334155',
              borderRadius: 6, padding: '8px 14px', cursor: 'pointer', fontSize: 12
            }}>🔄 Yenile</button>
            {user.role === 'admin' && (
              <button onClick={clearAll} style={{
                background: '#450a0a', color: '#fca5a5', border: '1px solid #dc2626',
                borderRadius: 6, padding: '8px 14px', cursor: 'pointer', fontSize: 12, fontWeight: 600
              }}>🗑 Tümünü Sil</button>
            )}
          </div>
        </div>

        {/* Filtreler */}
        <div style={{ padding: '12px 24px', borderBottom: '1px solid #1e293b', display: 'flex', gap: 8 }}>
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="🔍 Olay ara..."
            style={{
              background: '#1e293b', border: '1px solid #334155', borderRadius: 6,
              padding: '8px 12px', color: '#e2e8f0', fontSize: 12, outline: 'none', width: 200
            }}
          />
          {['all','critical','warning','info'].map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{
              background: filter === f ? '#1d4ed8' : '#1e293b',
              color: filter === f ? '#fff' : '#94a3b8',
              border: '1px solid #334155', borderRadius: 6,
              padding: '8px 14px', cursor: 'pointer', fontSize: 12, fontWeight: 600
            }}>
              {f === 'all' ? 'Tümü' : f === 'critical' ? '🔴 Kritik' : f === 'warning' ? '🟡 Uyarı' : '🔵 Bilgi'}
            </button>
          ))}
        </div>

        {/* Tablo */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #1e293b' }}>
                {['ID','TİP','AÇIKLAMA','ŞİDDET','KONUM','SAAT','İŞLEM'].map(h => (
                  <th key={h} style={{
                    padding: '10px 12px', textAlign: 'left',
                    fontSize: 10, fontWeight: 700, color: '#475569', letterSpacing: 1
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(ev => (
                <tr key={ev.id} style={{
                  borderBottom: '1px solid #1e293b',
                  background: 'transparent'
                }}>
                  <td style={{ padding: '10px 12px', fontSize: 12, color: '#475569' }}>#{ev.id}</td>
                  <td style={{ padding: '10px 12px' }}>
                    <span style={{
                      fontSize: 11, fontWeight: 700, color: SEV_COLOR[ev.severity],
                      background: SEV_BG[ev.severity], padding: '3px 8px', borderRadius: 20
                    }}>{ev.type}</span>
                  </td>
                  <td style={{ padding: '10px 12px', fontSize: 12, color: '#94a3b8', maxWidth: 250 }}>
                    {ev.description}
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    <span style={{
                      fontSize: 10, fontWeight: 700,
                      color: SEV_COLOR[ev.severity]
                    }}>{SEV_LABEL[ev.severity]}</span>
                  </td>
                  <td style={{ padding: '10px 12px', fontSize: 11, color: '#475569', fontFamily: 'monospace' }}>
                    {ev.lat.toFixed(4)}, {ev.lng.toFixed(4)}
                  </td>
                  <td style={{ padding: '10px 12px', fontSize: 11, color: '#475569' }}>
                    {new Date(ev.timestamp).toLocaleString('tr-TR')}
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    <button onClick={() => deleteEvent(ev.id)} style={{
                      background: '#450a0a', color: '#fca5a5', border: '1px solid #dc2626',
                      borderRadius: 5, padding: '4px 10px', cursor: 'pointer', fontSize: 11
                    }}>🗑 Sil</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', color: '#334155', fontSize: 14, padding: '40px 0' }}>
              Kayıt bulunamadı
            </div>
          )}
        </div>
      </div>
    </div>
  );
}