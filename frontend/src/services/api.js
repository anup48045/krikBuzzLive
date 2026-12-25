export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:5000';

function resolveWsBaseUrl() {
  const configured =
    process.env.NEXT_PUBLIC_WS_URL?.replace(/\/$/, '') ||
    API_BASE_URL.replace(/^http/, 'ws');

  // Browsers block ws:// on HTTPS pages (Mixed Content); upgrade to wss:// automatically.
  if (
    typeof window !== 'undefined' &&
    window.location?.protocol === 'https:' &&
    configured.startsWith('ws://')
  ) {
    return configured.replace(/^ws:\/\//, 'wss://');
  }

  return configured;
}

export const WS_BASE_URL = resolveWsBaseUrl();

export const AUTH_STORAGE_KEY = 'krikbuzz_auth_v1';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getStoredToken() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token || null;
  } catch {
    return null;
  }
}

/**
 * Shared REST API client with timeout, bearer auth, and consistent error normalization.
 */
export async function apiRequest(
  path,
  { method = 'GET', body = undefined, token = undefined, timeoutMs = 12000, headers = {} } = {}
) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const authToken = token !== undefined ? token : getStoredToken();
  const requestHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (authToken) {
    requestHeaders.Authorization = `Bearer ${authToken}`;
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      cache: 'no-store',
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json().catch(() => null) : null;

    if (!response.ok) {
      const errObj = payload?.error || {};
      const message =
        errObj.message ||
        payload?.message ||
        `Request failed with status ${response.status}`;
      const code = errObj.code || `HTTP_${response.status}`;

      if (response.status === 401 && unauthorizedHandler) {
        unauthorizedHandler();
      }

      throw new ApiError(message, {
        status: response.status,
        code,
        details: payload,
      });
    }

    return payload;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error?.name === 'AbortError') {
      throw new ApiError('The server took too long to respond. Please try again.', {
        status: 408,
        code: 'REQUEST_TIMEOUT',
      });
    }
    throw new ApiError(
      'Unable to reach the server. Check your connection or backend status.',
      {
        status: 0,
        code: 'NETWORK_ERROR',
      }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
