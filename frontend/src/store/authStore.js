'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { setUnauthorizedHandler } from '@/services/api';
import {
  clearAuth,
  getStoredAuth,
  login as loginApi,
  signup as signupApi,
  updateProfile as updateProfileApi,
} from '@/services/auth.service';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    const stored = getStoredAuth();
    setUser(stored.user);
    setToken(stored.token);
    setHydrated(true);

    setUnauthorizedHandler(() => {
      clearAuth();
      setUser(null);
      setToken(null);
      setSessionExpired(true);
    });

    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await loginApi(credentials);
    setUser(data.user);
    setToken(data.token);
    setSessionExpired(false);
    return data;
  }, []);

  const signup = useCallback(async (payload) => {
    const data = await signupApi(payload);
    setUser(data.user);
    setToken(data.token);
    setSessionExpired(false);
    return data;
  }, []);

  const logout = useCallback(() => {
    clearAuth();
    setUser(null);
    setToken(null);
    setSessionExpired(false);
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const data = await updateProfileApi(payload);
    if (data?.user) setUser(data.user);
    if (data?.token) setToken(data.token);
    return data;
  }, []);

  const dismissSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        hydrated,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === 'admin',
        sessionExpired,
        dismissSessionExpired,
        login,
        signup,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthContext must be used inside AuthProvider');
  }
  return ctx;
}
