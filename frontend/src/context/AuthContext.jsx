/**
 * QuickBasket – AuthContext
 * Provides current user, login, logout, and token refresh across the app.
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { getStoredUser, storeUser, clearUser } from '../utils/storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(() => getStoredUser());
  const [loading, setLoading] = useState(true);

  // Validate stored token on mount
  useEffect(() => {
    const validate = async () => {
      const stored = getStoredUser();
      if (!stored?.token) { setLoading(false); return; }
      try {
        const { data } = await api.get('/auth/me');
        setUser({ ...data.data, token: stored.token });
      } catch {
        clearUser();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    validate();
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    const payload = { ...data.data.user, token: data.data.access_token };
    storeUser(payload);
    setUser(payload);
    return payload;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    clearUser();
    setUser(null);
  }, []);

  const updateUser = useCallback((updates) => {
    setUser((prev) => {
      const updated = { ...prev, ...updates };
      storeUser(updated);
      return updated;
    });
  }, []);

  const setAuthFromToken = useCallback(async (token, fallbackUser = {}) => {
    storeUser({ ...fallbackUser, token });
    try {
      const { data } = await api.get('/auth/me');
      const payload = { ...data.data, token };
      storeUser(payload);
      setUser(payload);
      return payload;
    } catch {
      const payload = { ...fallbackUser, token };
      setUser(payload);
      return payload;
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser, setAuthFromToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
