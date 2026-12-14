/**
 * QuickBasket – Axios instance
 * Automatically attaches Bearer token from storage and handles 401 by clearing session.
 */

import axios from 'axios';
import { getStoredUser, clearUser } from '../utils/storage';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach token to every request
api.interceptors.request.use((config) => {
  const user = getStoredUser();
  if (user?.token) {
    config.headers.Authorization = `Bearer ${user.token}`;
  }
  return config;
});

// Handle 401 (token expired) globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const reqUrl = err.config?.url || '';
    const isAuthRequest = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register');
    if (err.response?.status === 401 && !isAuthRequest && window.location.pathname !== '/login') {
      clearUser();
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;
