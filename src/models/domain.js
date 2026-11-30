export const ROLES = {
  WORKER: 'worker',
  SUPERVISOR: 'supervisor',
  ADMIN: 'admin',
};

export const WORKER_MODULES = [
  'overview',
  'voice',
  'households',
  'profile',
  'visits',
  'followups',
  'referrals',
  'reports',
  'sync',
];

export const SUPERVISOR_MODULES = [
  'sup_dashboard',
  'sup_workers',
  'sup_households',
  'sup_referrals',
  'sup_followups',
  'sup_analytics',
  'sup_quality',
  'sup_audit',
];

export const ADMIN_MODULES = [
  'adm_users',
  'adm_roles',
  'adm_languages',
  'adm_risk_rules',
  'adm_programme',
  'adm_health',
  'adm_sync',
];

export const ROLE_ALLOWED_MODULES = {
  worker: WORKER_MODULES,
  supervisor: SUPERVISOR_MODULES,
  admin: [...ADMIN_MODULES, ...SUPERVISOR_MODULES],
};

export const SYNC_STATUS = {
  LOCAL_ONLY: 'local_only',
  WAITING_TO_SYNC: 'waiting_to_sync',
  SYNCING: 'syncing',
  SYNCED: 'synced',
  FAILED: 'failed',
  CONFLICT: 'conflict',
};

export const REFERRAL_STATUS = {
  NEW: 'new',
  ACKNOWLEDGED: 'acknowledged',
  REFERRED: 'referred',
  FOLLOW_UP_PENDING: 'follow_up_pending',
  RESOLVED: 'resolved',
};

export function canAccessModule(role, moduleId) {
  const allowed = ROLE_ALLOWED_MODULES[role] || [];
  return allowed.includes(moduleId);
}

export function getDefaultModuleForRole(role) {
  if (role === ROLES.ADMIN) return 'adm_users';
  if (role === ROLES.SUPERVISOR) return 'sup_dashboard';
  return 'overview';
}
