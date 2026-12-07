import axios from 'axios';

const CLOUD_API_V1_URL = 'https://api.jobuffer.com/api/v1';

const getBaseUrl = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    // On localhost or local development, use relative path so Vite proxy forwards to local backend
    if (host === 'localhost' || host === '127.0.0.1') {
      return '/api/v1';
    }
  }
  const envApiUrl = (import.meta.env.VITE_API_URL || '').trim();
  if (envApiUrl && (envApiUrl.startsWith('http://') || envApiUrl.startsWith('https://'))) {
    return envApiUrl;
  }
  return CLOUD_API_V1_URL;
};

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Global response interceptor: auto-heal static host 405/HTML responses to live Cloud API; 401 resets session
api.interceptors.response.use(
  (response) => {
    const orig: any = response.config;
    if (
      typeof response.data === 'string' &&
      response.data.trim().toLowerCase().startsWith('<!doctype') &&
      orig &&
      !orig._cloudRetried
    ) {
      orig._cloudRetried = true;
      orig.baseURL = CLOUD_API_V1_URL;
      api.defaults.baseURL = CLOUD_API_V1_URL;
      return api(orig);
    }
    return response;
  },
  (error) => {
    const orig = error.config;
    if (error.response?.status === 405 && orig && !orig._cloudRetried) {
      orig._cloudRetried = true;
      orig.baseURL = CLOUD_API_V1_URL;
      api.defaults.baseURL = CLOUD_API_V1_URL;
      return api(orig);
    }
    if (error.response && error.response.status === 401) {
      // Don't redirect if already on login or register
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
