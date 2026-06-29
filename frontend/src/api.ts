import axios from 'axios';

const BASE = 'http://localhost:8000';
export const WS_URL = 'ws://localhost:8000/ws/live';


export const api = {
  getEvents: () => axios.get(`${BASE}/api/events`),
  deleteEvent: (id: number) => axios.delete(`${BASE}/api/events/${id}`),
  clearEvents: () => axios.delete(`${BASE}/api/events`),
  createEvent: (data: any) => axios.post(`${BASE}/api/events`, data),

  droneStatus: () => axios.get(`${BASE}/api/drone/status`),
  droneCommand: (cmd: any) => axios.post(`${BASE}/api/drone/command`, cmd),

  startAI: (video: any) => axios.post(`${BASE}/api/ai/start`, { video }),
  stopAI: () => axios.post(`${BASE}/api/ai/stop`),
  setScenario: (sc: string) => axios.post(`${BASE}/api/ai/scenario/${sc}`),

  takePhoto: () => axios.post(`${BASE}/api/capture/photo`),
  toggleVideo: () => axios.post(`${BASE}/api/capture/video`),

  getZones: () => axios.get(`${BASE}/api/geofence/zones`),
  addZone: (data: any) => axios.post(`${BASE}/api/geofence/zones`, data),
};