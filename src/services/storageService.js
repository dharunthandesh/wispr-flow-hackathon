import {
  INITIAL_VERSIONED_RISK_RULES,
  createDemoHouseholds,
  createDemoReminders,
  createDemoWorkers,
} from '../data/demoHouseholds.js';
import { REFERRAL_STATUS, SYNC_STATUS } from '../models/domain.js';

const DB_NAME = 'asha_udhavi_db';
const DB_VERSION = 3;

export const STORES = {
  HOUSEHOLDS: 'households',
  VISITS: 'visits',
  REMINDERS: 'reminders',
  ALERTS: 'alerts',
  REFERRALS: 'referrals',
  WORKERS: 'workers',
  RISK_RULES: 'riskRules',
  SYNC_QUEUE: 'syncQueue',
  SYNC_EVENTS: 'syncEvents',
  AUDIT_LOGS: 'auditLogs',
  SETTINGS: 'settings',
  PENDING_AUDIO: 'pendingAudio',
};

let dbPromise = null;
let seedPromise = null;

export function resetDbConnection() {
  seedPromise = null;
  if (dbPromise) {
    dbPromise.then((db) => db.close()).catch(() => {});
  }
  dbPromise = null;
}

export function openDatabase() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('STORAGE_UNAVAILABLE'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORES.HOUSEHOLDS)) {
        db.createObjectStore(STORES.HOUSEHOLDS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.VISITS)) {
        const visitStore = db.createObjectStore(STORES.VISITS, { keyPath: 'id' });
        visitStore.createIndex('householdId', 'householdId', { unique: false });
        visitStore.createIndex('createdAt', 'createdAt', { unique: false });
        visitStore.createIndex('fingerprint', 'fingerprint', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.REMINDERS)) {
        const remStore = db.createObjectStore(STORES.REMINDERS, { keyPath: 'id' });
        remStore.createIndex('householdId', 'householdId', { unique: false });
        remStore.createIndex('dueDate', 'dueDate', { unique: false });
        remStore.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.ALERTS)) {
        const alertStore = db.createObjectStore(STORES.ALERTS, { keyPath: 'id' });
        alertStore.createIndex('householdId', 'householdId', { unique: false });
        alertStore.createIndex('visitId', 'visitId', { unique: false });
        alertStore.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.REFERRALS)) {
        const refStore = db.createObjectStore(STORES.REFERRALS, { keyPath: 'id' });
        refStore.createIndex('householdId', 'householdId', { unique: false });
        refStore.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.WORKERS)) {
        db.createObjectStore(STORES.WORKERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.RISK_RULES)) {
        db.createObjectStore(STORES.RISK_RULES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
        const syncStore = db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: 'id' });
        syncStore.createIndex('status', 'status', { unique: false });
        syncStore.createIndex('entityId', 'entityId', { unique: false });
        syncStore.createIndex('idempotencyKey', 'idempotencyKey', { unique: true });
      } else {
        const syncStore = event.target.transaction.objectStore(STORES.SYNC_QUEUE);
        if (syncStore.indexNames.contains('entityId')) {
          syncStore.deleteIndex('entityId');
        }
        syncStore.createIndex('entityId', 'entityId', { unique: false });
        if (!syncStore.indexNames.contains('idempotencyKey')) {
          syncStore.createIndex('idempotencyKey', 'idempotencyKey', { unique: true });
        }
      }
      if (!db.objectStoreNames.contains(STORES.SYNC_EVENTS)) {
        db.createObjectStore(STORES.SYNC_EVENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.AUDIT_LOGS)) {
        db.createObjectStore(STORES.AUDIT_LOGS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.PENDING_AUDIO)) {
        db.createObjectStore(STORES.PENDING_AUDIO, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(new Error('STORAGE_OPEN_FAILED'));
    };
  });

  return dbPromise;
}

function runTx(storeName, mode, operation) {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        try {
          const tx = db.transaction(storeName, mode);
          const store = tx.objectStore(storeName);
          const req = operation(store);

          tx.oncomplete = () => resolve(req ? req.result : undefined);
          tx.onerror = () => reject(new Error('STORAGE_TX_FAILED'));
          tx.onabort = () => reject(new Error('STORAGE_TX_ABORTED'));
        } catch {
          reject(new Error('STORAGE_TX_ERROR'));
        }
      })
  );
}

export async function getAll(storeName) {
  return runTx(storeName, 'readonly', (store) => store.getAll());
}

export async function getOne(storeName, key) {
  return runTx(storeName, 'readonly', (store) => store.get(key));
}

export async function putOne(storeName, value) {
  return runTx(storeName, 'readwrite', (store) => store.put(value));
}

export async function deleteOne(storeName, key) {
  return runTx(storeName, 'readwrite', (store) => store.delete(key));
}

export async function clearStore(storeName) {
  return runTx(storeName, 'readwrite', (store) => store.clear());
}

export async function getSetting(key, defaultValue = null) {
  const rec = await getOne(STORES.SETTINGS, key);
  return rec ? rec.value : defaultValue;
}

export async function setSetting(key, value) {
  return putOne(STORES.SETTINGS, { key, value, updatedAt: new Date().toISOString() });
}

export function generateUniqueId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function logAuditEvent({ actorId = 'local-user', actorRole = 'worker', action, entityType, entityId, detail = {} }) {
  return putOne(STORES.AUDIT_LOGS, {
    id: generateUniqueId('audit'),
    actorId,
    actorRole,
    action,
    entityType,
    entityId,
    detail,
    createdAt: new Date().toISOString(),
  });
}

export async function recordSyncEvent({ workerId = 'wrk-anitha', entityType, entityId, idempotencyKey, status, detail }) {
  return putOne(STORES.SYNC_EVENTS, {
    id: generateUniqueId('sev'),
    workerId,
    entityType,
    entityId,
    idempotencyKey,
    status,
    detail,
    createdAt: new Date().toISOString(),
  });
}

export function ensureDemoSeeded(now = new Date()) {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const userCleared = await getSetting('user_cleared_demo', false);
    if (userCleared) return false;

    const db = await openDatabase();
    const existingHouseholds = await getAll(STORES.HOUSEHOLDS);
    const existingRules = await getAll(STORES.RISK_RULES);
    const existingWorkers = await getAll(STORES.WORKERS);

    if (
      existingHouseholds.length > 0 &&
      existingRules.length > 0 &&
      existingWorkers.length > 0
    ) {
      return false;
    }

    const households = existingHouseholds.length === 0 ? createDemoHouseholds(now) : [];
    const reminders = existingHouseholds.length === 0 ? createDemoReminders(now) : [];
    const rules = existingRules.length === 0 ? INITIAL_VERSIONED_RISK_RULES : [];
    const workers = existingWorkers.length === 0 ? createDemoWorkers() : [];

    // Atomic single multi-store transaction prevents concurrent callers from seeing partial seed state
    await new Promise((resolve, reject) => {
      const tx = db.transaction(
        [STORES.RISK_RULES, STORES.WORKERS, STORES.HOUSEHOLDS, STORES.REMINDERS, STORES.SETTINGS],
        'readwrite'
      );
      for (const rule of rules) tx.objectStore(STORES.RISK_RULES).put(rule);
      for (const w of workers) tx.objectStore(STORES.WORKERS).put(w);
      for (const h of households) tx.objectStore(STORES.HOUSEHOLDS).put(h);
      for (const r of reminders) tx.objectStore(STORES.REMINDERS).put(r);
      tx.objectStore(STORES.SETTINGS).put({
        key: 'seeded_v2',
        value: true,
        updatedAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(new Error('STORAGE_SEED_FAILED'));
      tx.onabort = () => reject(new Error('STORAGE_SEED_ABORTED'));
    });

    return households.length > 0;
  })().finally(() => {
    seedPromise = null;
  });

  return seedPromise;
}

export async function resetDemoData(now = new Date()) {
  await Promise.all([
    clearStore(STORES.HOUSEHOLDS),
    clearStore(STORES.VISITS),
    clearStore(STORES.REMINDERS),
    clearStore(STORES.ALERTS),
    clearStore(STORES.REFERRALS),
    clearStore(STORES.WORKERS),
    clearStore(STORES.RISK_RULES),
    clearStore(STORES.SYNC_QUEUE),
    clearStore(STORES.SYNC_EVENTS),
    clearStore(STORES.AUDIT_LOGS),
    clearStore(STORES.PENDING_AUDIO),
  ]);
  await setSetting('user_cleared_demo', false);
  await setSetting('synced_entity_ids', []);
  return ensureDemoSeeded(now);
}

export async function clearAllLocalData() {
  await Promise.all([
    clearStore(STORES.HOUSEHOLDS),
    clearStore(STORES.VISITS),
    clearStore(STORES.REMINDERS),
    clearStore(STORES.ALERTS),
    clearStore(STORES.REFERRALS),
    clearStore(STORES.SYNC_QUEUE),
    clearStore(STORES.SYNC_EVENTS),
    clearStore(STORES.AUDIT_LOGS),
    clearStore(STORES.PENDING_AUDIO),
  ]);
  await setSetting('user_cleared_demo', true);
  await setSetting('synced_entity_ids', []);
}

export function buildVisitFingerprint(record) {
  const day = (record.createdAt || new Date().toISOString()).slice(0, 10);
  const symptoms = Array.isArray(record.symptoms) ? [...record.symptoms].sort().join(',') : '';
  return [
    record.householdId || '',
    record.category || '',
    day,
    record.pregnancy_month ?? '',
    record.bp_systolic ?? '',
    record.bp_diastolic ?? '',
    symptoms,
    record.iron_tablet ?? '',
    record.baby_feeding ?? '',
    record.tb_missed_doses ?? '',
    record.fever_days ?? '',
  ].join('|');
}

function computeCompleteness(record) {
  const category = record.category || 'general';
  if (category === 'pregnancy') {
    const checks = [
      record.pregnancy_month != null,
      record.bp_systolic != null && record.bp_diastolic != null,
      record.iron_tablet != null,
    ];
    return checks.filter(Boolean).length / checks.length;
  }
  if (category === 'newborn') {
    return record.baby_feeding ? 1 : 0.5;
  }
  if (category === 'tb') {
    return record.tb_missed_doses != null ? 1 : 0.5;
  }
  return 1;
}

export async function createHouseholdRecord({ name, village, district, category, assignedWorkerId = 'wrk-anitha', assignedWorkerName = 'Anitha Devi', actorRole = 'worker' }) {
  const nowIso = new Date().toISOString().slice(0, 10);
  const fullNow = new Date().toISOString();
  const id = generateUniqueId('hh');
  const idempotencyKey = generateUniqueId('idem-hh');
  const hh = {
    id,
    idempotencyKey,
    householdCode: `HH-${id.slice(-6).toUpperCase()}`,
    name: name.trim(),
    aliases: [name.trim().toLowerCase()],
    village: village.trim(),
    district: district.trim(),
    assignedWorkerId,
    assignedWorkerName,
    category,
    last_visit_date: null,
    next_visit_date: nowIso,
    next_visit_label: { ta: 'இன்று', hi: 'आज' },
    version: 1,
    syncStatus: SYNC_STATUS.WAITING_TO_SYNC,
    members: [
      { id: generateUniqueId('mem'), fullName: name.trim(), relation: 'Primary', category },
    ],
    summary: {
      ta: `${village} • ${category}`,
      hi: `${village} • ${category}`,
    },
  };
  await putOne(STORES.HOUSEHOLDS, hh);
  await putOne(STORES.SYNC_QUEUE, {
    id: generateUniqueId('sync'),
    entityType: 'household',
    entityId: hh.id,
    idempotencyKey,
    workerId: assignedWorkerId,
    payload: hh,
    status: 'pending',
    createdAt: fullNow,
    attempts: 0,
    lastAttemptAt: null,
    errorDetail: null,
  });
  await logAuditEvent({
    actorId: assignedWorkerId,
    actorRole,
    action: 'HOUSEHOLD_REGISTERED',
    entityType: 'household',
    entityId: hh.id,
    detail: { village, category },
  });
  return hh;
}

export async function updateHouseholdRecord({ householdId, updates, actorId = 'supervisor', actorRole = 'supervisor' }) {
  const existing = await getOne(STORES.HOUSEHOLDS, householdId);
  if (!existing) throw new Error('HOUSEHOLD_NOT_FOUND');

  const expectedVersion = existing.version || 1;
  const idempotencyKey = generateUniqueId('idem-hhupd');
  const nowIso = new Date().toISOString();
  const updated = {
    ...existing,
    ...updates,
    version: expectedVersion + 1,
    syncStatus: SYNC_STATUS.WAITING_TO_SYNC,
  };
  await putOne(STORES.HOUSEHOLDS, updated);
  await putOne(STORES.SYNC_QUEUE, {
    id: generateUniqueId('sync'),
    entityType: 'household_update',
    entityId: householdId,
    idempotencyKey,
    workerId: updated.assignedWorkerId || 'wrk-anitha',
    payload: {
      id: householdId,
      idempotency_key: idempotencyKey,
      name: updates.name,
      village: updates.village,
      district: updates.district,
      primary_category: updates.category,
      assigned_worker_id: updates.assignedWorkerId,
      expected_version: expectedVersion,
    },
    status: 'pending',
    createdAt: nowIso,
    attempts: 0,
    lastAttemptAt: null,
    errorDetail: null,
  });
  await logAuditEvent({
    actorId,
    actorRole,
    action: 'HOUSEHOLD_UPDATED',
    entityType: 'household',
    entityId: householdId,
    detail: updates,
  });
  return updated;
}

export async function upsertHouseholdMemberRecord({ householdId, member, actorId = 'worker', actorRole = 'worker' }) {
  const hh = await getOne(STORES.HOUSEHOLDS, householdId);
  if (!hh) throw new Error('HOUSEHOLD_NOT_FOUND');

  const memberId = member.id || generateUniqueId('mem');
  const nextMember = {
    id: memberId,
    fullName: member.fullName.trim(),
    relation: member.relation || 'Member',
    category: member.category || hh.category,
    dob: member.dob || null,
    ageLabel: member.ageLabel || null,
    clinicalMeta: member.clinicalMeta || {},
  };

  const prevMembers = Array.isArray(hh.members) ? hh.members : [];
  const existsIdx = prevMembers.findIndex((m) => m.id === memberId);
  const nextMembers =
    existsIdx >= 0
      ? prevMembers.map((m, idx) => (idx === existsIdx ? nextMember : m))
      : [...prevMembers, nextMember];

  const updatedHh = {
    ...hh,
    members: nextMembers,
    version: (hh.version || 1) + 1,
    syncStatus: SYNC_STATUS.WAITING_TO_SYNC,
  };
  await putOne(STORES.HOUSEHOLDS, updatedHh);

  const idempotencyKey = generateUniqueId('idem-mem');
  await putOne(STORES.SYNC_QUEUE, {
    id: generateUniqueId('sync'),
    entityType: 'household_member',
    entityId: memberId,
    idempotencyKey,
    workerId: hh.assignedWorkerId || 'wrk-anitha',
    payload: {
      household_id: householdId,
      id: memberId,
      idempotency_key: idempotencyKey,
      full_name: nextMember.fullName,
      relation: nextMember.relation,
      category: nextMember.category,
      dob: nextMember.dob,
      age_label: nextMember.ageLabel,
      clinical_meta: nextMember.clinicalMeta,
    },
    status: 'pending',
    createdAt: new Date().toISOString(),
    attempts: 0,
    lastAttemptAt: null,
    errorDetail: null,
  });

  await logAuditEvent({
    actorId,
    actorRole,
    action: existsIdx >= 0 ? 'MEMBER_UPDATED' : 'MEMBER_CREATED',
    entityType: 'household_member',
    entityId: memberId,
    detail: { householdId },
  });
  return updatedHh;
}

/**
 * Saves an explicitly confirmed visit with UUID, idempotencyKey, timestamps, completeness score,
 * creates structured Referral records on high risk, updates household & reminders, and enqueues sync.
 */
export async function saveConfirmedVisit({ record, riskEvaluation, isOnline = false, workerId = 'wrk-anitha' }) {
  if (!record || !record.confirmed) {
    throw new Error('UNCONFIRMED_RECORD_REJECTED');
  }

  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);
  const fingerprint = buildVisitFingerprint({ ...record, createdAt: nowIso });

  const existingVisits = await getAll(STORES.VISITS);
  const duplicate = existingVisits.find((v) => v.fingerprint === fingerprint);
  if (duplicate) {
    await logAuditEvent({
      actorId: workerId,
      actorRole: 'worker',
      action: 'DUPLICATE_VISIT_BLOCKED',
      entityType: 'visit',
      entityId: duplicate.id,
    });
    return { duplicate: true, visit: duplicate, alert: null, referral: null };
  }

  const visitId = generateUniqueId('visit');
  const idempotencyKey = generateUniqueId('idem');
  const household = await getOne(STORES.HOUSEHOLDS, record.householdId);
  const nextFollowUpDays = record.follow_up_days || (riskEvaluation?.isHighRisk ? 1 : 7);
  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + nextFollowUpDays);
  const nextVisitIso = nextDate.toISOString().slice(0, 10);

  const visitEntry = {
    id: visitId,
    idempotencyKey,
    householdId: record.householdId,
    workerId: household?.assignedWorkerId || workerId,
    patient: record.patient,
    category: record.category,
    pregnancy_month: record.pregnancy_month ?? null,
    bp_systolic: record.bp_systolic ?? null,
    bp_diastolic: record.bp_diastolic ?? null,
    symptoms: Array.isArray(record.symptoms) ? record.symptoms : [],
    iron_tablet: record.iron_tablet ?? null,
    baby_feeding: record.baby_feeding ?? null,
    tb_missed_doses: record.tb_missed_doses ?? null,
    fever_days: record.fever_days ?? null,
    follow_up_days: nextFollowUpDays,
    next_visit_date: nextVisitIso,
    confirmed: true,
    confirmedAt: nowIso,
    createdAt: nowIso,
    localTimestamp: nowIso,
    serverTimestamp: null,
    visitDate: todayIso,
    recordVersion: 1,
    expectedHouseholdVersion: household?.version ?? 1,
    completenessScore: computeCompleteness(record),
    isHighRisk: Boolean(riskEvaluation?.isHighRisk),
    riskReasons: riskEvaluation?.triggers?.map((tr) => tr.code) || [],
    syncStatus: SYNC_STATUS.WAITING_TO_SYNC,
    fingerprint,
  };

  await putOne(STORES.VISITS, visitEntry);

  if (household) {
    const updatedHousehold = {
      ...household,
      last_visit_date: todayIso,
      next_visit_date: nextVisitIso,
      version: (household.version || 1) + 1,
      ...(record.pregnancy_month ? { pregnancy_month: record.pregnancy_month } : {}),
      ...(record.bp_systolic && record.bp_diastolic
        ? {
            last_bp_systolic: record.bp_systolic,
            last_bp_diastolic: record.bp_diastolic,
            last_bp: `${record.bp_systolic}/${record.bp_diastolic}`,
          }
        : {}),
      ...(record.symptoms ? { symptoms: record.symptoms } : {}),
      ...(record.iron_tablet ? { iron_tablet: record.iron_tablet } : {}),
      ...(record.baby_feeding ? { baby_feeding: record.baby_feeding } : {}),
      ...(record.tb_missed_doses !== null && record.tb_missed_doses !== undefined
        ? { tb_missed_doses: record.tb_missed_doses }
        : {}),
      hasActiveHighRisk: Boolean(riskEvaluation?.isHighRisk),
    };
    await putOne(STORES.HOUSEHOLDS, updatedHousehold);
  }

  let alertEntry = null;
  let referralEntry = null;
  if (riskEvaluation?.isHighRisk) {
    alertEntry = {
      id: generateUniqueId('alert'),
      visitId,
      householdId: record.householdId,
      patient: record.patient,
      category: record.category,
      triggers: riskEvaluation.triggers,
      recommendation: riskEvaluation.recommendation,
      status: 'active',
      createdAt: nowIso,
    };
    await putOne(STORES.ALERTS, alertEntry);

    const primaryTrigger = riskEvaluation.triggers[0] || {};
    referralEntry = {
      id: generateUniqueId('ref'),
      householdId: record.householdId,
      patient: record.patient,
      visitId,
      workerId: visitEntry.workerId,
      category: record.category,
      ruleId: primaryTrigger.ruleId || 'rule-deterministic',
      ruleVersion: primaryTrigger.ruleVersion || '1.0.0',
      triggerCode: primaryTrigger.code || 'HIGH_RISK',
      triggeringObservation: riskEvaluation.triggers.map((t) => `${t.code}: ${t.observed || ''}`).join('; '),
      recommendation: riskEvaluation.recommendation || 'PHC_SAME_DAY',
      status: REFERRAL_STATUS.NEW,
      workerConfirmed: true,
      followUpOutcome: '',
      detectedAt: nowIso,
      updatedAt: nowIso,
    };
    await putOne(STORES.REFERRALS, referralEntry);
  }

  const reminders = await getAll(STORES.REMINDERS);
  for (const rem of reminders) {
    if (rem.householdId === record.householdId && rem.status === 'pending') {
      await putOne(STORES.REMINDERS, {
        ...rem,
        status: 'completed',
        completedAt: nowIso,
      });
    }
  }

  const existingQueue = await getAll(STORES.SYNC_QUEUE);
  if (!existingQueue.some((item) => item.entityId === visitId)) {
    await putOne(STORES.SYNC_QUEUE, {
      id: generateUniqueId('sync'),
      entityType: 'visit',
      entityId: visitId,
      idempotencyKey,
      workerId: visitEntry.workerId,
      payload: visitEntry,
      status: 'pending',
      createdAt: nowIso,
      attempts: 0,
      lastAttemptAt: null,
      errorDetail: null,
      networkHintAtCreate: isOnline ? 'online' : 'offline',
    });
  }

  await logAuditEvent({
    actorId: visitEntry.workerId,
    actorRole: 'worker',
    action: 'VISIT_CONFIRMED',
    entityType: 'visit',
    entityId: visitId,
    detail: { category: record.category, isHighRisk: visitEntry.isHighRisk },
  });

  return { duplicate: false, visit: visitEntry, alert: alertEntry, referral: referralEntry };
}

export async function updateReferralRecord({ referralId, status, followUpOutcome, actorId = 'local-user', actorRole = 'worker' }) {
  const ref = await getOne(STORES.REFERRALS, referralId);
  if (!ref) throw new Error('REFERRAL_NOT_FOUND');

  if (status === REFERRAL_STATUS.RESOLVED && (!followUpOutcome || !followUpOutcome.trim())) {
    throw new Error('OUTCOME_REQUIRED_TO_RESOLVE');
  }

  const prevStatus = ref.status;
  const expectedVersion = ref.version || 1;
  const nowIso = new Date().toISOString();
  const updated = {
    ...ref,
    status,
    version: expectedVersion + 1,
    syncStatus: SYNC_STATUS.WAITING_TO_SYNC,
    followUpOutcome: followUpOutcome !== undefined ? followUpOutcome : ref.followUpOutcome,
    updatedAt: nowIso,
  };
  await putOne(STORES.REFERRALS, updated);

  const idempotencyKey = generateUniqueId('idem-ref');
  await putOne(STORES.SYNC_QUEUE, {
    id: generateUniqueId('sync'),
    entityType: 'referral_update',
    entityId: referralId,
    idempotencyKey,
    workerId: ref.workerId || 'wrk-anitha',
    payload: {
      id: referralId,
      idempotency_key: idempotencyKey,
      status,
      follow_up_outcome: updated.followUpOutcome,
      expected_version: expectedVersion,
    },
    status: 'pending',
    createdAt: nowIso,
    attempts: 0,
    lastAttemptAt: null,
    errorDetail: null,
  });

  // If resolved, update matching alert status too
  if (status === REFERRAL_STATUS.RESOLVED) {
    const alerts = await getAll(STORES.ALERTS);
    for (const a of alerts) {
      if (a.visitId === ref.visitId && a.status === 'active') {
        await putOne(STORES.ALERTS, { ...a, status: 'resolved', resolvedAt: updated.updatedAt });
      }
    }
    const hh = await getOne(STORES.HOUSEHOLDS, ref.householdId);
    if (hh) {
      await putOne(STORES.HOUSEHOLDS, { ...hh, hasActiveHighRisk: false });
    }
  }

  await logAuditEvent({
    actorId,
    actorRole,
    action: 'REFERRAL_STATUS_UPDATED',
    entityType: 'referral',
    entityId: referralId,
    detail: { from: prevStatus, to: status },
  });

  return updated;
}

export async function saveRiskRuleRecord({ ruleId, thresholds, isActive, actorId = 'admin', actorRole = 'admin' }) {
  const existing = await getOne(STORES.RISK_RULES, ruleId);
  if (!existing) throw new Error('RULE_NOT_FOUND');
  const [maj, min, pat] = existing.version.split('.').map(Number);
  const updated = {
    ...existing,
    version: `${maj}.${min}.${pat + 1}`,
    thresholds,
    isActive,
    updatedBy: actorId,
    updatedAt: new Date().toISOString(),
  };
  await putOne(STORES.RISK_RULES, updated);
  await logAuditEvent({
    actorId,
    actorRole,
    action: 'RISK_RULE_UPDATED',
    entityType: 'risk_rule',
    entityId: ruleId,
    detail: { version: updated.version, thresholds },
  });
  return updated;
}

export async function markReminderCompleted(reminderId, actorId = 'worker') {
  const rem = await getOne(STORES.REMINDERS, reminderId);
  if (!rem) return null;
  const nowIso = new Date().toISOString();
  const updated = {
    ...rem,
    status: 'completed',
    completedAt: nowIso,
  };
  await putOne(STORES.REMINDERS, updated);
  const idempotencyKey = generateUniqueId('idem-rem');
  await putOne(STORES.SYNC_QUEUE, {
    id: generateUniqueId('sync'),
    entityType: 'reminder_complete',
    entityId: reminderId,
    idempotencyKey,
    workerId: rem.workerId || actorId,
    payload: { id: reminderId, idempotency_key: idempotencyKey },
    status: 'pending',
    createdAt: nowIso,
    attempts: 0,
    lastAttemptAt: null,
    errorDetail: null,
  });
  await logAuditEvent({
    actorId,
    actorRole: 'worker',
    action: 'REMINDER_COMPLETED',
    entityType: 'reminder',
    entityId: reminderId,
  });
  return updated;
}

/**
 * Hydrates IndexedDB from a backend `/api/sync/pull` snapshot WITHOUT overwriting
 * any records that have un-synced or conflicted local mutations in syncQueue.
 */
export async function hydrateFromBackendSnapshot(snapshot) {
  if (!snapshot) return;
  const queue = await getAll(STORES.SYNC_QUEUE);
  const protectedKeys = new Set(
    queue
      .filter((q) => q.status === 'pending' || q.status === 'failed' || q.status === 'conflict')
      .map((q) => `${q.entityType}:${q.entityId}`)
  );

  if (Array.isArray(snapshot.households)) {
    for (const hh of snapshot.households) {
      if (
        protectedKeys.has(`household:${hh.id}`) ||
        protectedKeys.has(`household_update:${hh.id}`)
      ) {
        continue;
      }
      const existing = await getOne(STORES.HOUSEHOLDS, hh.id);
      await putOne(STORES.HOUSEHOLDS, {
        ...(existing || {}),
        ...hh,
        syncStatus: SYNC_STATUS.SYNCED,
      });
    }
  }

  if (Array.isArray(snapshot.workers)) {
    for (const w of snapshot.workers) await putOne(STORES.WORKERS, w);
  }
  if (Array.isArray(snapshot.riskRules)) {
    for (const rr of snapshot.riskRules) await putOne(STORES.RISK_RULES, rr);
  }
  if (Array.isArray(snapshot.visits)) {
    for (const v of snapshot.visits) {
      if (protectedKeys.has(`visit:${v.id}`)) continue;
      await putOne(STORES.VISITS, { ...v, syncStatus: SYNC_STATUS.SYNCED });
    }
  }
  if (Array.isArray(snapshot.reminders)) {
    for (const r of snapshot.reminders) {
      if (protectedKeys.has(`reminder_complete:${r.id}`)) continue;
      await putOne(STORES.REMINDERS, r);
    }
  }
  if (Array.isArray(snapshot.referrals)) {
    for (const ref of snapshot.referrals) {
      if (protectedKeys.has(`referral_update:${ref.id}`)) continue;
      await putOne(STORES.REFERRALS, { ...ref, syncStatus: SYNC_STATUS.SYNCED });
    }
  }
  if (Array.isArray(snapshot.syncEvents)) {
    for (const ev of snapshot.syncEvents) await putOne(STORES.SYNC_EVENTS, ev);
  }
  if (Array.isArray(snapshot.auditLogs)) {
    for (const al of snapshot.auditLogs) await putOne(STORES.AUDIT_LOGS, al);
  }
}

export async function resolveSyncConflict({ queueItemId, resolution = 'keep_local', actorId = 'supervisor' }) {
  const item = await getOne(STORES.SYNC_QUEUE, queueItemId);
  if (!item) return null;

  if (resolution === 'keep_local') {
    await putOne(STORES.SYNC_QUEUE, {
      ...item,
      status: 'pending',
      errorDetail: null,
      payload: {
        ...item.payload,
        expectedHouseholdVersion: null, // Re-queue after explicit manual review
      },
    });
    const visit = await getOne(STORES.VISITS, item.entityId);
    if (visit) {
      await putOne(STORES.VISITS, { ...visit, syncStatus: SYNC_STATUS.WAITING_TO_SYNC });
    }
  } else if (resolution === 'discard_duplicate') {
    await putOne(STORES.SYNC_QUEUE, { ...item, status: 'synced', errorDetail: 'Discarded as reviewed duplicate' });
  }

  await logAuditEvent({
    actorId,
    actorRole: 'supervisor',
    action: 'SYNC_CONFLICT_RESOLVED',
    entityType: 'sync_queue',
    entityId: queueItemId,
    detail: { resolution },
  });
  return true;
}

export async function savePendingAudio({ audioDataUrl, mimeType, durationMs, language }) {
  const entry = {
    id: generateUniqueId('audio'),
    status: 'pending_transcript',
    audioDataUrl,
    mimeType: mimeType || 'audio/webm',
    durationMs: durationMs || 0,
    language: language || 'ta',
    createdAt: new Date().toISOString(),
  };
  await putOne(STORES.PENDING_AUDIO, entry);
  return entry;
}

export async function getPendingAudioList() {
  return getAll(STORES.PENDING_AUDIO);
}

export async function deletePendingAudio(id) {
  return deleteOne(STORES.PENDING_AUDIO, id);
}
