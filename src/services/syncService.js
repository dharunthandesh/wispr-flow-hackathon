import { SYNC_STATUS } from '../models/domain.js';
import { apiRequest, getStoredToken } from './apiClient.js';
import {
  STORES,
  getAll,
  getOne,
  getSetting,
  hydrateFromBackendSnapshot,
  putOne,
  recordSyncEvent,
  setSetting,
} from './storageService.js';

/**
 * Offline-first Bi-Directional Synchronization Engine.
 * - Supports live FastAPI `/api/sync/push` + `/api/sync/pull` for ALL entities
 *   (households, household_updates, household_members, visits, referral_updates, reminder_completions)
 *   when authenticated (`getStoredToken()`) and reachable.
 * - Falls back to clearly labelled SIMULATED LOCAL SYNC MODE when running standalone without backend.
 * - Never deletes local data prior to server acknowledgement.
 * - Never silently overwrites conflicting records (preserves 'conflict' state for review).
 */
export async function processSyncQueue({
  isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true,
  transportFn = null,
} = {}) {
  const queue = await getAll(STORES.SYNC_QUEUE);
  const pendingItems = queue.filter((item) => item.status === 'pending' || item.status === 'failed');

  if (!isOnline) {
    return {
      mode: transportFn ? 'remote' : 'simulated',
      offline: true,
      syncedCount: 0,
      pendingCount: pendingItems.length,
      failedCount: 0,
      conflictCount: queue.filter((i) => i.status === 'conflict').length,
    };
  }

  const hasJwtToken = Boolean(getStoredToken());
  const useLiveBackend = !transportFn && hasJwtToken;
  const mode = transportFn || useLiveBackend ? 'remote' : 'simulated';

  if (useLiveBackend) {
    const res = await _syncWithLiveBackend(pendingItems);
    const updatedQueue = await getAll(STORES.SYNC_QUEUE);
    return {
      mode: 'remote',
      offline: false,
      syncedCount: res.syncedCount,
      pendingCount: updatedQueue.filter((i) => i.status === 'pending' || i.status === 'failed').length,
      failedCount: res.failedCount,
      conflictCount: updatedQueue.filter((i) => i.status === 'conflict').length,
    };
  }

  // Simulated or custom-transport per-item sync (used in unit tests & standalone local demo mode)
  const syncedIds = new Set(await getSetting('synced_entity_ids', []));
  let syncedCount = 0;
  let failedCount = 0;
  let conflictCount = 0;

  for (const item of pendingItems) {
    const nowIso = new Date().toISOString();
    const dedupeKey = `${item.entityType}:${item.idempotencyKey || item.entityId}`;

    if (syncedIds.has(dedupeKey) || (item.entityType === 'visit' && syncedIds.has(item.entityId))) {
      await putOne(STORES.SYNC_QUEUE, {
        ...item,
        status: 'synced',
        syncedAt: item.syncedAt || nowIso,
        syncMode: mode,
      });
      continue;
    }

    try {
      const visit =
        item.entityType === 'visit'
          ? (await getAll(STORES.VISITS)).find((v) => v.id === item.entityId)
          : null;
      if (visit) {
        await putOne(STORES.VISITS, { ...visit, syncStatus: SYNC_STATUS.SYNCING });
      }

      let serverResult = null;
      if (transportFn) {
        serverResult = await transportFn(item);
      }

      if (serverResult && serverResult.status === 'conflict') {
        conflictCount += 1;
        await putOne(STORES.SYNC_QUEUE, {
          ...item,
          status: 'conflict',
          attempts: (item.attempts || 0) + 1,
          lastAttemptAt: nowIso,
          errorDetail: 'Version conflict detected on server — requires manual review',
        });
        if (visit) {
          await putOne(STORES.VISITS, { ...visit, syncStatus: SYNC_STATUS.CONFLICT });
        }
        await recordSyncEvent({
          workerId: item.workerId || 'wrk-anitha',
          entityType: item.entityType,
          entityId: item.entityId,
          idempotencyKey: item.idempotencyKey || item.entityId,
          status: SYNC_STATUS.CONFLICT,
          detail: 'Version mismatch detected; local record preserved for review.',
        });
        continue;
      }

      const serverTs = serverResult?.server_timestamp || (mode === 'remote' ? nowIso : null);
      await putOne(STORES.SYNC_QUEUE, {
        ...item,
        status: 'synced',
        syncedAt: nowIso,
        attempts: (item.attempts || 0) + 1,
        lastAttemptAt: nowIso,
        syncMode: mode,
        errorDetail: null,
      });

      if (visit) {
        await putOne(STORES.VISITS, {
          ...visit,
          syncStatus: SYNC_STATUS.SYNCED,
          syncedAt: nowIso,
          serverTimestamp: serverTs,
          syncMode: mode,
        });
      }

      await recordSyncEvent({
        workerId: item.workerId || 'wrk-anitha',
        entityType: item.entityType,
        entityId: item.entityId,
        idempotencyKey: item.idempotencyKey || item.entityId,
        status: SYNC_STATUS.SYNCED,
        detail: mode === 'remote' ? 'Server acknowledged record.' : 'Simulated local sync completed.',
      });

      syncedIds.add(dedupeKey);
      if (item.entityType === 'visit') syncedIds.add(item.entityId);
      syncedCount += 1;
    } catch (err) {
      failedCount += 1;
      const errMsg = err?.message || 'SYNC_FAILED';
      await putOne(STORES.SYNC_QUEUE, {
        ...item,
        status: 'failed',
        attempts: (item.attempts || 0) + 1,
        lastAttemptAt: nowIso,
        errorDetail: errMsg,
      });
      if (item.entityType === 'visit') {
        const visit = (await getAll(STORES.VISITS)).find((v) => v.id === item.entityId);
        if (visit) {
          await putOne(STORES.VISITS, { ...visit, syncStatus: SYNC_STATUS.FAILED });
        }
      }
      await recordSyncEvent({
        workerId: item.workerId || 'wrk-anitha',
        entityType: item.entityType,
        entityId: item.entityId,
        idempotencyKey: item.idempotencyKey || item.entityId,
        status: SYNC_STATUS.FAILED,
        detail: errMsg,
      });
    }
  }

  await setSetting('synced_entity_ids', Array.from(syncedIds));

  const updatedQueue = await getAll(STORES.SYNC_QUEUE);
  return {
    mode,
    offline: false,
    syncedCount,
    pendingCount: updatedQueue.filter((i) => i.status === 'pending' || i.status === 'failed').length,
    failedCount,
    conflictCount: updatedQueue.filter((i) => i.status === 'conflict').length,
  };
}

async function _syncWithLiveBackend(pendingItems) {
  let syncedCount = 0;
  let failedCount = 0;
  const nowIso = new Date().toISOString();

  if (pendingItems.length > 0) {
    const batch = {
      households: [],
      household_updates: [],
      household_members: [],
      visits: [],
      referral_updates: [],
      reminder_completions: [],
    };

    const itemByKey = new Map();
    for (const item of pendingItems) {
      const key = item.idempotencyKey || item.entityId;
      itemByKey.set(`${item.entityType}:${key}`, item);

      if (item.entityType === 'household') {
        const hh = item.payload;
        batch.households.push({
          id: hh.id,
          idempotency_key: key,
          name: hh.name,
          village: hh.village,
          district: hh.district,
          primary_category: hh.category,
          assigned_worker_id: hh.assignedWorkerId,
          aliases: hh.aliases || [],
        });
      } else if (item.entityType === 'household_update') {
        batch.household_updates.push(item.payload);
      } else if (item.entityType === 'household_member') {
        batch.household_members.push(item.payload);
      } else if (item.entityType === 'visit') {
        const v = item.payload;
        batch.visits.push({
          id: v.id,
          idempotency_key: key,
          household_id: v.householdId,
          worker_id: v.workerId,
          category: v.category,
          confirmed: true,
          visit_date: v.visitDate,
          follow_up_days: v.follow_up_days || 7,
          next_visit_date: v.next_visit_date,
          record_version: v.recordVersion || 1,
          expected_household_version: v.expectedHouseholdVersion ?? null,
          observation: {
            pregnancy_month: v.pregnancy_month,
            bp_systolic: v.bp_systolic,
            bp_diastolic: v.bp_diastolic,
            symptoms: v.symptoms || [],
            iron_tablet: v.iron_tablet,
            baby_feeding: v.baby_feeding,
            tb_missed_doses: v.tb_missed_doses,
            fever_days: v.fever_days,
          },
        });
      } else if (item.entityType === 'referral_update') {
        batch.referral_updates.push(item.payload);
      } else if (item.entityType === 'reminder_complete') {
        batch.reminder_completions.push(item.payload);
      }
    }

    try {
      const pushRes = await apiRequest('/api/sync/push', { method: 'POST', body: batch });

      const applyResults = async (entityType, resultList = []) => {
        for (const r of resultList) {
          const item = itemByKey.get(`${entityType}:${r.idempotency_key}`);
          if (!item) continue;
          if (r.status === 'synced') {
            syncedCount += 1;
            await putOne(STORES.SYNC_QUEUE, {
              ...item,
              status: 'synced',
              syncedAt: nowIso,
              attempts: (item.attempts || 0) + 1,
              lastAttemptAt: nowIso,
              syncMode: 'remote',
              errorDetail: null,
            });
            if (entityType === 'visit') {
              const v = await getOne(STORES.VISITS, item.entityId);
              if (v) {
                await putOne(STORES.VISITS, {
                  ...v,
                  syncStatus: SYNC_STATUS.SYNCED,
                  serverTimestamp: r.server_timestamp || nowIso,
                });
              }
            }
          } else if (r.status === 'conflict') {
            await putOne(STORES.SYNC_QUEUE, {
              ...item,
              status: 'conflict',
              attempts: (item.attempts || 0) + 1,
              lastAttemptAt: nowIso,
              errorDetail: `Version conflict (server v${r.server_version})`,
            });
            if (entityType === 'visit') {
              const v = await getOne(STORES.VISITS, item.entityId);
              if (v) await putOne(STORES.VISITS, { ...v, syncStatus: SYNC_STATUS.CONFLICT });
            }
          } else {
            failedCount += 1;
            await putOne(STORES.SYNC_QUEUE, {
              ...item,
              status: 'failed',
              attempts: (item.attempts || 0) + 1,
              lastAttemptAt: nowIso,
              errorDetail: r.error || 'SYNC_FAILED',
            });
          }
        }
      };

      await applyResults('household', pushRes.household_results);
      await applyResults('household_update', pushRes.household_results);
      await applyResults('household_member', pushRes.member_results);
      await applyResults('visit', pushRes.results);
      await applyResults('referral_update', pushRes.referral_results);
      await applyResults('reminder_complete', pushRes.reminder_results);
    } catch (err) {
      failedCount = pendingItems.length;
      for (const item of pendingItems) {
        await putOne(STORES.SYNC_QUEUE, {
          ...item,
          status: 'failed',
          attempts: (item.attempts || 0) + 1,
          lastAttemptAt: nowIso,
          errorDetail: err?.message || 'SYNC_FAILED',
        });
      }
      return { syncedCount: 0, failedCount };
    }
  }

  // Pull latest role-scoped state from backend without clobbering un-synced local items
  try {
    const snapshot = await apiRequest('/api/sync/pull');
    await hydrateFromBackendSnapshot(snapshot);
  } catch {
    // Pull failure does not invalidate already-acknowledged push items
  }

  return { syncedCount, failedCount };
}
