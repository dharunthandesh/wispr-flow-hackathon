import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, ShieldAlert } from 'lucide-react';
import { t } from '../../i18n/translations.js';
import { resolveSyncConflict } from '../../services/storageService.js';

export default function SyncCentrePage({
  lang,
  syncQueue,
  syncEvents,
  isOnline,
  onTriggerSync,
  onDataChanged,
}) {
  const [syncResult, setSyncResult] = useState(null);

  const pending = syncQueue.filter((i) => i.status === 'pending' || i.status === 'failed');
  const conflicts = syncQueue.filter((i) => i.status === 'conflict');
  const synced = syncQueue.filter((i) => i.status === 'synced');

  const handleSync = async () => {
    const res = await onTriggerSync();
    setSyncResult(res);
  };

  return (
    <div className="space-y-5">
      {/* Sync Header */}
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.sync')}</h2>
          <p className="text-xs text-[#718078] mt-0.5">{t(lang, 'simulatedSyncBadge')}</p>
        </div>

        <button
          type="button"
          onClick={handleSync}
          data-testid="sync-now-btn"
          className="min-h-[48px] px-5 rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>{t(lang, 'syncNow')}</span>
        </button>
      </div>

      {syncResult && (
        <div className="p-3 rounded-xl bg-[#EAF5EE] border border-[#145A32] text-xs font-bold text-[#145A32]">
          {syncResult.offline
            ? t(lang, 'errors.networkDisconnected')
            : `Mode: ${syncResult.mode} • Synced: ${syncResult.syncedCount} • Pending: ${syncResult.pendingCount} • Conflicts: ${syncResult.conflictCount}`}
        </div>
      )}

      {/* Status Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E59B28]">
            <Clock className="w-4 h-4" />
            <span>{t(lang, 'awaitingSyncCount')}</span>
          </div>
          <p className="text-2xl font-extrabold tabular-nums mt-1">{pending.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D93636]">
            <ShieldAlert className="w-4 h-4" />
            <span>Conflicts</span>
          </div>
          <p className="text-2xl font-extrabold tabular-nums mt-1 text-[#D93636]">{conflicts.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#145A32]">
            <CheckCircle2 className="w-4 h-4" />
            <span>{t(lang, 'synced')}</span>
          </div>
          <p className="text-2xl font-extrabold tabular-nums mt-1 text-[#145A32]">{synced.length}</p>
        </div>
      </div>

      {!isOnline && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-[#92400E]">
          {t(lang, 'errors.networkDisconnected')}
        </div>
      )}

      {/* Conflict Review Section */}
      {conflicts.length > 0 && (
        <section className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-[#D93636] font-bold text-sm">
            <AlertTriangle className="w-5 h-5" />
            <span>Conflicts Requiring Review ({conflicts.length})</span>
          </div>
          {conflicts.map((item) => (
            <div key={item.id} className="bg-white rounded-xl p-3.5 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <p className="font-bold text-[#17251D]">
                  {item.payload?.patient} • {item.entityId}
                </p>
                <p className="text-[#D93636] mt-0.5">{item.errorDetail}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await resolveSyncConflict({ queueItemId: item.id, resolution: 'keep_local' });
                    await onDataChanged();
                  }}
                  className="min-h-[40px] px-3 rounded-lg bg-[#145A32] text-white text-xs font-bold cursor-pointer"
                >
                  Keep Local & Re-queue
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await resolveSyncConflict({ queueItemId: item.id, resolution: 'discard_duplicate' });
                    await onDataChanged();
                  }}
                  className="min-h-[40px] px-3 rounded-lg border border-[#DCE5DF] text-xs font-bold cursor-pointer"
                >
                  Mark Reviewed
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Sync Queue & History */}
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#17251D]">Synchronization History</h3>
        {syncEvents.length === 0 ? (
          <p className="text-xs text-[#718078]">No sync events recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {[...syncEvents].reverse().slice(0, 20).map((ev) => (
              <div key={ev.id} className="p-3 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8] flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-[#17251D]">{ev.entityId}</p>
                  <p className="text-[#718078]">{ev.detail}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white border border-[#DCE5DF] font-bold">
                  {ev.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
