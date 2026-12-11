import axios from 'axios';
import { resolvePublicFallback } from '../data/fallbackData';

const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;
export const TOKEN_KEY = 'ro_admin_token';

const api = axios.create({ baseURL: API_URL, timeout: 60000 });

api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token && config.url?.match(/^\/(admin|auth\/(me|profile|password))/)) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    /* storage unavailable */
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401 && error.config?.url?.startsWith('/admin')) {
      try {
        localStorage.removeItem(TOKEN_KEY);
      } catch {
        /* ignore */
      }
      if (!window.location.pathname.startsWith('/admin/login')) window.location.assign('/admin/login');
    }
    return Promise.reject(error);
  }
);

export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ERR_NETWORK') return 'Cannot reach the server. Check your connection and try again.';
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  return fallback;
}

// unwrap { success, data, ...extra } into { data, ...extra }
const unwrap = (res) => res.data;

const PUBLIC_CACHE_TTL_MS = 15000;
const getCache = new Map();

function clearPublicCache() {
  getCache.clear();
}

export const get = (url, params) => {
  const isPrivate = url.startsWith('/admin') || url.startsWith('/auth');
  if (isPrivate) return api.get(url, { params }).then(unwrap);

  const cacheKey = `${url}?${JSON.stringify(params || {})}`;
  const cached = getCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.promise;
  }

  const promise = api
    .get(url, { params })
    .then(unwrap)
    .catch((err) => {
      getCache.delete(cacheKey);
      const isNetworkOrServerDown = !err?.response || err.response.status >= 500;
      if (isNetworkOrServerDown) {
        const fallback = resolvePublicFallback(url, params);
        if (fallback) return fallback;
      }
      throw err;
    });

  getCache.set(cacheKey, { promise, expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS });
  return promise;
};

export const post = (url, body) => {
  if (url.startsWith('/admin')) clearPublicCache();
  return api.post(url, body).then(unwrap);
};
export const put = (url, body) => {
  if (url.startsWith('/admin')) clearPublicCache();
  return api.put(url, body).then(unwrap);
};
export const del = (url, params) => {
  if (url.startsWith('/admin')) clearPublicCache();
  return api.delete(url, { params }).then(unwrap);
};

export async function uploadImages(files, folder = 'misc') {
  const form = new FormData();
  [...files].forEach((f) => form.append('images', f));
  form.append('folder', folder);
  const res = await api.post('/admin/upload', form, { timeout: 120000 });
  return res.data.data; // [{ url, publicId }]
}

export default api;
