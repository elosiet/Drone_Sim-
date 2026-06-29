import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { User, USERS, PASSWORDS } from './types';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Events from './pages/Events';
import DroneSettings from './pages/DroneSettings';
import Reports from './pages/Reports';

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('drone_user');
    return saved ? JSON.parse(saved) : null;
  });

  const login = (username: string, password: string): boolean => {
    if (PASSWORDS[username] === password) {
      const u = USERS.find(u => u.username === username)!;
      setUser(u);
      localStorage.setItem('drone_user', JSON.stringify(u));
      return true;
    }
    return false;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('drone_user');
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Login onLogin={login} />} />
        <Route path="/dashboard" element={user ? <Dashboard user={user} onLogout={logout} /> : <Navigate to="/login" />} />
        <Route path="/events" element={user ? <Events user={user} onLogout={logout} /> : <Navigate to="/login" />} />
        <Route path="/drone" element={user ? <DroneSettings user={user} onLogout={logout} /> : <Navigate to="/login" />} />
        <Route path="/reports" element={user ? <Reports user={user} onLogout={logout} /> : <Navigate to="/login" />} />
        <Route path="*" element={<Navigate to={user ? "/dashboard" : "/login"} />} />
      </Routes>
    </BrowserRouter>
  );
}