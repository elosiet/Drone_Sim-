import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { User } from '../types';

interface Props {
  user: User;
  onLogout: () => void;
  activeCount?: number;
}

const MENU = [
  { path: '/dashboard', icon: '🗺', label: 'Kontrol Merkezi' },
  { path: '/events',    icon: '🚨', label: 'Olaylar' },
  { path: '/drone',     icon: '🚁', label: 'Drone Ayarları' },
  { path: '/reports',   icon: '📊', label: 'Raporlar' },
];

export default function Sidebar({ user, onLogout, activeCount = 0 }: Props) {
  const nav = useNavigate();
  const loc = useLocation();

  return (
    <div style={{
      width: 220, background: '#020817', display: 'flex',
      flexDirection: 'column', borderRight: '1px solid #1e293b',
      fontFamily: 'sans-serif'
    }}>
      {/* Logo */}
      <div style={{ padding: '20px 16px', borderBottom: '1px solid #1e293b' }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#38bdf8', letterSpacing: 1 }}>
          🚁 AKSARAY
        </div>
        <div style={{ fontSize: 10, color: '#475569', marginTop: 2 }}>
          Otonom Polis Drone Sistemi
        </div>
      </div>

      {/* Kullanıcı */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #1e293b' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 34, height: 34, borderRadius: '50%',
            background: user.role === 'admin' ? '#1d4ed8' : '#15803d',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, fontWeight: 700, color: '#fff'
          }}>
            {user.name[0]}
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#e2e8f0' }}>{user.name}</div>
            <div style={{ fontSize: 10, color: user.role === 'admin' ? '#60a5fa' : '#4ade80' }}>
              {user.role === 'admin' ? '⭐ Admin' : '👮 Memur'}
            </div>
          </div>
        </div>
      </div>

      {/* Menü */}
      <nav style={{ flex: 1, padding: '8px 0' }}>
        {MENU.map(m => {
          const active = loc.pathname === m.path;
          return (
            <div key={m.path} onClick={() => nav(m.path)} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 16px', cursor: 'pointer', position: 'relative',
              background: active ? '#0f172a' : 'transparent',
              borderLeft: active ? '3px solid #38bdf8' : '3px solid transparent',
              color: active ? '#38bdf8' : '#94a3b8',
              fontSize: 13, fontWeight: active ? 600 : 400,
              transition: 'all 0.15s'
            }}>
              <span style={{ fontSize: 16 }}>{m.icon}</span>
              {m.label}
              {m.path === '/events' && activeCount > 0 && (
                <span style={{
                  marginLeft: 'auto', background: '#ef4444', color: '#fff',
                  borderRadius: 20, fontSize: 10, fontWeight: 700,
                  padding: '1px 7px'
                }}>{activeCount}</span>
              )}
            </div>
          );
        })}
      </nav>

      {/* Çıkış */}
      <div style={{ padding: '12px 16px', borderTop: '1px solid #1e293b' }}>
        <button onClick={onLogout} style={{
          width: '100%', background: '#1e293b', color: '#94a3b8',
          border: '1px solid #334155', borderRadius: 6, padding: '8px',
          cursor: 'pointer', fontSize: 12, fontWeight: 600
        }}>
          🚪 Çıkış Yap
        </button>
      </div>
    </div>
  );
}