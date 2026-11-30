import { ROLES, ROLE_ALLOWED_MODULES } from '../models/domain.js';
import { apiRequest, setStoredToken } from './apiClient.js';

const SESSION_STORAGE_KEY = 'asha_udhavi_session_v2';

export const DEMO_PROFILES = [
  {
    id: 'user-worker-anitha',
    username: 'asha_anitha',
    fullName: 'Anitha Devi',
    role: ROLES.WORKER,
    district: 'Madurai Block',
    village: 'Sundarpatti',
    workerId: 'wrk-anitha',
    workerCode: 'TN-ASHA-101',
    preferredLanguage: 'ta',
  },
  {
    id: 'user-supervisor-kalyani',
    username: 'supervisor_kalyani',
    fullName: 'Dr. Kalyani Sundaram',
    role: ROLES.SUPERVISOR,
    district: 'Madurai Block',
    village: 'Block PHC',
    workerId: null,
    workerCode: null,
    preferredLanguage: 'ta',
  },
  {
    id: 'user-admin-karthik',
    username: 'admin_karthik',
    fullName: 'Karthik Subramanian',
    role: ROLES.ADMIN,
    district: 'State HQ',
    village: 'Directorate',
    workerId: null,
    workerCode: null,
    preferredLanguage: 'ta',
  },
];

export function getSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage issues
  }
}

/**
 * Authenticates via live FastAPI backend if reachable; otherwise allows clearly-labelled
 * local demo mode so offline field work and evaluation never fail silently.
 */
export async function loginWithBackend({ username, password }) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  setStoredToken(data.access_token);
  const session = {
    id: data.user.id,
    username: data.user.username,
    fullName: data.user.full_name,
    role: data.user.role,
    permissions: data.user.permissions || ROLE_ALLOWED_MODULES[data.user.role] || [],
    district: data.user.district,
    village: data.user.village,
    workerId: data.user.worker_id,
    workerCode: data.user.worker_code,
    authMode: 'backend_jwt',
    loggedInAt: new Date().toISOString(),
  };
  saveSession(session);
  return session;
}

export function isDemoAuthEnabled({ backendReachable = false } = {}) {
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    if (import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_AUTH === 'true') {
      return true;
    }
    // In standalone static builds (e.g. Vercel without VITE_API_BASE_URL and no backend reachable),
    // allow Local Offline Demo Mode so the PWA remains accessible without locking out the user.
    const hasConfiguredRemoteApi = Boolean(import.meta.env.VITE_API_BASE_URL);
    if (!hasConfiguredRemoteApi && !backendReachable) {
      return true;
    }
  }
  return false;
}

export function startLocalDemoSession(profileId, options = {}) {
  if (!isDemoAuthEnabled(options)) {
    throw new Error('DEMO_AUTH_DISABLED_IN_PRODUCTION');
  }
  const profile = DEMO_PROFILES.find((p) => p.id === profileId) || DEMO_PROFILES[0];
  setStoredToken(null);
  const session = {
    ...profile,
    permissions: ROLE_ALLOWED_MODULES[profile.role] || [],
    authMode: 'local_demo_mode',
    loggedInAt: new Date().toISOString(),
  };
  saveSession(session);
  return session;
}

export async function logoutSession() {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // Ignore when offline/local mode
  }
  setStoredToken(null);
  saveSession(null);
}
