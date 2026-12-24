import { apiRequest, AUTH_STORAGE_KEY } from './api';

export async function signup({ name, email, password }) {
  const data = await apiRequest('/api/auth/signup', {
    method: 'POST',
    body: { name, email, password },
    token: null,
  });
  saveAuth(data);
  return data;
}

export async function login({ email, password }) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    token: null,
  });
  saveAuth(data);
  return data;
}

export async function getProfile() {
  return apiRequest('/api/auth/me');
}

export async function updateProfile(payload) {
  const data = await apiRequest('/api/auth/profile', {
    method: 'PATCH',
    body: payload,
  });
  saveAuth(data);
  return data;
}

export function saveAuth(authData) {
  if (typeof window === 'undefined' || !authData?.token || !authData?.user) return;
  window.localStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({
      token: authData.token,
      user: authData.user,
    })
  );
}

export function getStoredAuth() {
  if (typeof window === 'undefined') return { token: null, user: null };
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.user) return { token: null, user: null };
    return { token: parsed.token, user: parsed.user };
  } catch {
    return { token: null, user: null };
  }
}

export function clearAuth() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
}
