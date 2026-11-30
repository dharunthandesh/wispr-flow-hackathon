/**
 * REST API Client for FastAPI backend integration.
 * Gracefully identifies when running without a live backend server so offline-first
 * local mode never falsely claims remote server persistence.
 */

const DEFAULT_API_BASE =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL !== undefined
    ? import.meta.env.VITE_API_BASE_URL
    : 'http://localhost:8000';

const TOKEN_KEY = 'asha_udhavi_access_token';

export function getStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage unavailability
  }
}

export async function apiRequest(path, { method = 'GET', body = null, token = null } = {}) {
  const authToken = token || getStoredToken();
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response;
  try {
    response = await fetch(`${DEFAULT_API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new Error('BACKEND_UNREACHABLE');
    err.code = 'BACKEND_UNREACHABLE';
    throw err;
  }

  if (response.status === 401) {
    setStoredToken(null);
    const err = new Error('UNAUTHORIZED');
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  if (response.status === 403) {
    const err = new Error('FORBIDDEN');
    err.code = 'FORBIDDEN';
    throw err;
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const err = new Error(errBody.detail || `HTTP_${response.status}`);
    err.code = `HTTP_${response.status}`;
    throw err;
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    return response.text();
  }
  return response.json();
}

export async function checkBackendHealth() {
  try {
    const res = await apiRequest('/api/health');
    return { reachable: res?.status === 'ok', env: res?.env || 'unknown' };
  } catch {
    return { reachable: false, env: 'offline' };
  }
}
