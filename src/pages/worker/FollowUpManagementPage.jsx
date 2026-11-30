import React from 'react';
import { CalendarClock, CheckCircle2, PlusCircle } from 'lucide-react';
import { t } from '../../i18n/translations.js';
import { markReminderCompleted } from '../../services/storageService.js';

export default function FollowUpManagementPage({
  lang,
  reminders,
  households,
  onRecordForHousehold,
  onDataChanged,
  onSyncNeeded,
  onSpeak,
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const sorted = [...reminders].sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));

  const handleComplete = async (remId) => {
    await markReminderCompleted(remId);
    onSpeak(t(lang, 'savedSuccessShort'));
    await onDataChanged();
    await onSyncNeeded?.();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-[#145A32]" />
          <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.followups')}</h2>
        </div>
        <span className="text-xs font-bold text-[#718078]">
          Pending: {reminders.filter((r) => r.status === 'pending').length}
        </span>
      </div>

      <div className="space-y-3">
        {sorted.map((rem) => {
          const isOverdue = rem.status === 'pending' && rem.dueDate < todayIso;
          const isDueToday = rem.status === 'pending' && rem.dueDate === todayIso;
          const hh = households.find((h) => h.id === rem.householdId);
          return (
            <div
              key={rem.id}
              className="bg-white rounded-2xl border border-[#DCE5DF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-bold text-[#17251D]">{rem.householdName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#EAF5EE] text-[#145A32] text-xs font-bold">
                    {t(lang, `categories.${rem.category}`)}
                  </span>
                  {isOverdue && (
                    <span className="px-2 py-0.5 rounded-full bg-red-50 text-[#D93636] text-xs font-bold">
                      Overdue
                    </span>
                  )}
                  {isDueToday && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-[#B45309] text-xs font-bold">
                      Due Today
                    </span>
                  )}
                  {rem.status === 'completed' && (
                    <span className="px-2 py-0.5 rounded-full bg-[#EAF5EE] text-[#145A32] text-xs font-bold">
                      Completed
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#718078] mt-1">
                  {rem.reason?.[lang]} • Due: {rem.dueDate}
                </p>
              </div>

              {rem.status === 'pending' && (
                <div className="flex items-center gap-2">
                  {hh && (
                    <button
                      type="button"
                      onClick={() => onRecordForHousehold(hh)}
                      className="min-h-[44px] px-3 rounded-xl border border-[#145A32] text-[#145A32] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>{t(lang, 'recordVisitFor')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleComplete(rem.id)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#145A32] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t(lang, 'markDone')}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
