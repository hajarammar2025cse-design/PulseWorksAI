import axios from 'axios';

let apiurl = import.meta.env.VITE_API_URL;
if (typeof apiurl !== 'string' || !apiurl.trim()) apiurl = '/api';
apiurl = apiurl.trim().replace(/\/+$/, '') || '/api';
export { apiurl };
const explicitlyAllowedOrigins = (import.meta.env.VITE_API_ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
  .map((origin) => new URL(origin, window.location.origin).origin);
const allowedApiOrigins = new Set([window.location.origin, ...explicitlyAllowedOrigins]);
export const isAllowedApiOrigin = (url) => {
  try { return allowedApiOrigins.has(new URL(url, window.location.origin).origin); }
  catch { return false; }
};

const api = axios.create({ baseURL: apiurl, timeout: 15_000, withCredentials: true });

api.interceptors.request.use((config) => {
  const base = new URL(config.baseURL || apiurl, window.location.origin);
  const requestUrl = new URL(config.url || '', base);
  if (!isAllowedApiOrigin(requestUrl.origin)) {
    return Promise.reject(new Error(`Blocked API request to an untrusted domain: ${requestUrl.origin}`));
  }

  const token = sessionStorage.getItem('pulseworks_authenticated') === 'true'
    ? localStorage.getItem('pulseworks_token')
    : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('pulseworks_token');
      localStorage.removeItem('pulseworks_user');
      sessionStorage.removeItem('pulseworks_authenticated');
      window.dispatchEvent(new Event('pulseworks:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;
