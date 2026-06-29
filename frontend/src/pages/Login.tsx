import React, { useState } from 'react';

interface Props { onLogin: (u: string, p: string) => boolean; }

export default function Login({ onLogin }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handle = async () => {
    setLoading(true);
    setError('');
    await new Promise(r => setTimeout(r, 600));
    if (!onLogin(username, password)) {
      setError('Kullanıcı adı veya şifre hatalı');
    }
    setLoading(false);
  };

  return (
    <div style={{
      height:'100vh', background:'#020817',
      display:'flex', alignItems:'center', justifyContent:'center',
      fontFamily:"'Inter',sans-serif"
    }}>
      <div style={{
        position:'fixed', inset:0,
        backgroundImage:'radial-gradient(#1e293b 1px, transparent 1px)',
        backgroundSize:'32px 32px', opacity:0.3
      }}/>
      <div style={{
        position:'relative', width:420,
        background:'linear-gradient(135deg,#0a0f1e,#080d18)',
        borderRadius:16, border:'1px solid #1e3a5f',
        padding:40, boxShadow:'0 25px 60px rgba(0,0,0,0.6)'
      }}>
        <div style={{ textAlign:'center', marginBottom:32 }}>
          <div style={{ fontSize:52, marginBottom:10 }}>🚁</div>
          <div style={{ fontSize:22, fontWeight:800, color:'#38bdf8', letterSpacing:3 }}>
            AKSARAY DRONE
          </div>
          <div style={{ fontSize:12, color:'#334155', marginTop:5 }}>
            Otonom Polis Devriye Sistemi
          </div>
          <div style={{
            display:'inline-block', marginTop:12, fontSize:10, fontWeight:700,
            padding:'4px 14px', borderRadius:20,
            background:'#14532d', color:'#4ade80', border:'1px solid #16a34a'
          }}>● SİSTEM AKTİF</div>
        </div>

        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div>
            <label style={{ fontSize:10, color:'#334155', fontWeight:700, display:'block', marginBottom:6, letterSpacing:1 }}>
              KULLANICI ADI
            </label>
            <input value={username} onChange={e => setUsername(e.target.value)}
              onKeyDown={e => e.key==='Enter' && handle()}
              placeholder="admin / komiser / memur1"
              style={{
                width:'100%', background:'#0d1f35',
                border:'1px solid #1e3a5f', borderRadius:8,
                padding:'11px 14px', color:'#e2e8f0',
                fontSize:13, outline:'none', boxSizing:'border-box'
              }}/>
          </div>
          <div>
            <label style={{ fontSize:10, color:'#334155', fontWeight:700, display:'block', marginBottom:6, letterSpacing:1 }}>
              ŞİFRE
            </label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key==='Enter' && handle()}
              placeholder="••••••••"
              style={{
                width:'100%', background:'#0d1f35',
                border:'1px solid #1e3a5f', borderRadius:8,
                padding:'11px 14px', color:'#e2e8f0',
                fontSize:13, outline:'none', boxSizing:'border-box'
              }}/>
          </div>

          {error && (
            <div style={{
              background:'#450a0a', border:'1px solid #dc2626',
              borderRadius:8, padding:'8px 12px',
              fontSize:12, color:'#fca5a5'
            }}>❌ {error}</div>
          )}

          <button onClick={handle} disabled={loading} style={{
            background: loading ? '#0d1f35' : 'linear-gradient(135deg,#1d4ed8,#2563eb)',
            color:'#fff', border:'none', borderRadius:8,
            padding:'13px', fontSize:14, fontWeight:700,
            cursor: loading ? 'not-allowed' : 'pointer',
            marginTop:4, boxShadow:'0 4px 20px #2563eb44'
          }}>
            {loading ? '⏳ Giriş yapılıyor...' : '🔐 GİRİŞ YAP'}
          </button>
        </div>

        <div style={{ marginTop:24, background:'#0d1f35', borderRadius:10, padding:14, border:'1px solid #1e3a5f' }}>
          <div style={{ fontSize:10, color:'#334155', fontWeight:700, marginBottom:8, letterSpacing:1 }}>DEMO HESAPLAR</div>
          {[
            { u:'admin',   p:'admin123', r:'⭐ Admin' },
            { u:'komiser', p:'polis123', r:'👮 Komiser' },
            { u:'memur1',  p:'polis123', r:'👮 Memur' },
          ].map(acc => (
            <div key={acc.u} onClick={() => { setUsername(acc.u); setPassword(acc.p); }}
              style={{
                display:'flex', justifyContent:'space-between',
                padding:'6px 8px', cursor:'pointer', borderRadius:6,
                fontSize:11, color:'#475569', marginBottom:2,
                transition:'background 0.15s'
              }}>
              <span>{acc.r}: <b style={{ color:'#64748b' }}>{acc.u}</b></span>
              <span style={{ color:'#334155' }}>{acc.p}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}