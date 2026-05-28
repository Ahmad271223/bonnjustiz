import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || process.env.REACT_APP_BACKEND_URL || '';

export const API = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  withCredentials: false,
});

// Attach Bearer token from localStorage
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('bfj_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global 401 handler
API.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401 && !err.config.url?.includes('/auth/')) {
      localStorage.removeItem('bfj_token');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export function formatApiError(err) {
  const d = err?.response?.data?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) return d.map(e => e?.msg || JSON.stringify(e)).join(' ');
  if (d?.msg) return d.msg;
  return err?.message || 'Ein Fehler ist aufgetreten';
}

export { BACKEND_URL };
