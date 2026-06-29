export interface DroneStatus {
  lat: number;
  lng: number;
  altitude: number;
  battery: number;
  mode: string;
  armed: boolean;
  speed: number;
  heading: number;
  connected: boolean;
  frame?: string;
  recording?: boolean;
}

export interface Event {
  id: number;
  type: string;
  description: string;
  lat: number;
  lng: number;
  severity: string;
  timestamp: string;
  status?: 'active' | 'resolved' | 'failed';
}

export interface User {
  username: string;
  role: 'admin' | 'officer';
  name: string;
}

export const USERS: User[] = [
  { username: 'admin', role: 'admin', name: 'Sistem Yöneticisi' },
  { username: 'komiser', role: 'officer', name: 'Komiser Ahmet Yılmaz' },
  { username: 'memur1', role: 'officer', name: 'Memur Mehmet Kaya' },
];

export const PASSWORDS: Record<string, string> = {
  admin: 'admin123',
  komiser: 'polis123',
  memur1: 'polis123',
};

export const SEV_COLOR: Record<string, string> = {
  critical: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
};

export const SEV_BG: Record<string, string> = {
  critical: '#450a0a',
  warning: '#431407',
  info: '#0c1a2e',
};

export const SEV_LABEL: Record<string, string> = {
  critical: 'KRİTİK',
  warning: 'UYARI',
  info: 'BİLGİ',
};