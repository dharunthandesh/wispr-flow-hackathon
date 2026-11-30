import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  Shield,
  Users,
} from 'lucide-react';
import { t } from '../../i18n/translations.js';
import { updateHouseholdRecord } from '../../services/storageService.js';
import HighRiskReferralsPage from '../worker/HighRiskReferralsPage.jsx';
import MonthlyReportsPage from '../worker/MonthlyReportsPage.jsx';

export default function SupervisorWorkspace({
  lang,
  session,
  activeModule,
  workers,
  households,
  visits,
  reminders,
  referrals,
  syncQueue,
  syncEvents,
  pendingAudioList,
  auditLogs,
  incentiveEligibleCategories,
  onDataChanged,
  onSyncNeeded,
}) {
  const [villageFilter, setVillageFilter] = useState('all');

  const pendingFollowups = reminders.filter((r) => r.status === 'pending');
  const unresolvedReferrals = referrals.filter((r) => r.status !== 'resolved');
  const confirmedVisits = visits.filter((v) => v.confirmed);

  // Worker performance computed strictly from actual records
  const workerMetrics = workers.map((w) => {
    const wVisits = confirmedVisits.filter((v) => v.workerId === w.id);
    const wRems = reminders.filter((r) => r.workerId === w.id);
    const wCompleted = wRems.filter((r) => r.status === 'completed').length;
    const wPending = wRems.filter((r) => r.status === 'pending').length;
    const completionPct = wRems.length ? Math.round((wCompleted / wRems.length) * 100) : 100;
    const completenessPct = wVisits.length
      ? Math.round((wVisits.reduce((acc, v) => acc + (v.completenessScore ?? 1), 0) / wVisits.length) * 100)
      : 100;

    return {
      ...w,
      visitsCount: wVisits.length,
      pendingFollowups: wPending,
      completionPct,
      completenessPct,
    };
  });

  // Data quality checks from real records
  const missingFieldsCount = confirmedVisits.filter(
    (v) => v.category === 'pregnancy' && (!v.bp_systolic || !v.bp_diastolic)
  ).length;
  const duplicatesBlocked = auditLogs.filter((l) => l.action === 'DUPLICATE_VISIT_BLOCKED').length;
  const failedSyncs = syncQueue.filter((s) => s.status === 'failed').length;
  const conflicts = syncQueue.filter((s) => s.status === 'conflict').length;

  if (activeModule === 'sup_referrals') {
    return (
      <HighRiskReferralsPage
        lang={lang}
        session={session}
        referrals={referrals}
        onDataChanged={onDataChanged}
        onSyncNeeded={onSyncNeeded}
      />
    );
  }

  if (activeModule === 'sup_analytics') {
    return (
      <MonthlyReportsPage
        lang={lang}
        visits={visits}
        reminders={reminders}
        referrals={referrals}
        alerts={[]}
        syncQueue={syncQueue}
        pendingAudioList={pendingAudioList}
        incentiveEligibleCategories={incentiveEligibleCategories}
        onDataChanged={onDataChanged}
        allowDemoControls={false}
      />
    );
  }

  if (activeModule === 'sup_workers') {
    return (
      <div className="bg-white rounded-2xl border border-[#DCE5DF] overflow-hidden">
        <div className="p-5 border-b border-[#E2EAE5]">
          <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.sup_workers')}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8F6] border-b border-[#E2EAE5] text-[#718078] font-bold">
              <tr>
                <th className="px-4 py-3">Worker</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Village / District</th>
                <th className="px-4 py-3">Visits</th>
                <th className="px-4 py-3">Pending Follow-ups</th>
                <th className="px-4 py-3">Completion %</th>
                <th className="px-4 py-3">Completeness %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECE8]">
              {workerMetrics.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3 font-bold text-[#17251D]">{w.fullName}</td>
                  <td className="px-4 py-3 font-mono">{w.workerCode}</td>
                  <td className="px-4 py-3">{w.village}, {w.district}</td>
                  <td className="px-4 py-3 font-bold tabular-nums">{w.visitsCount}</td>
                  <td className="px-4 py-3 tabular-nums">{w.pendingFollowups}</td>
                  <td className="px-4 py-3 font-bold text-[#145A32] tabular-nums">{w.completionPct}%</td>
                  <td className="px-4 py-3 font-bold text-[#1E7A49] tabular-nums">{w.completenessPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeModule === 'sup_households') {
    const villages = ['all', ...new Set(households.map((h) => h.village).filter(Boolean))];
    const filtered = households.filter((h) => villageFilter === 'all' || h.village === villageFilter);
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.sup_households')}</h2>
          <select
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-[#DCE5DF] text-xs font-semibold bg-white"
          >
            {villages.map((v) => (
              <option key={v} value={v}>
                {v === 'all' ? 'All Villages' : v}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE5DF] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F6] border-b border-[#E2EAE5] text-[#718078] font-bold">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Household</th>
                  <th className="px-4 py-3">Village</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Assigned ASHA</th>
                  <th className="px-4 py-3">Next Visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6ECE8]">
                {filtered.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-3 font-mono">{h.householdCode || h.id}</td>
                    <td className="px-4 py-3 font-bold text-[#17251D]">{h.name}</td>
                    <td className="px-4 py-3">{h.village}, {h.district}</td>
                    <td className="px-4 py-3">{t(lang, `categories.${h.category}`)}</td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Assign worker for ${h.name}`}
                        value={h.assignedWorkerId || 'wrk-anitha'}
                        onChange={async (e) => {
                          const targetWorker = workers.find((w) => w.id === e.target.value);
                          await updateHouseholdRecord({
                            householdId: h.id,
                            updates: {
                              assignedWorkerId: e.target.value,
                              assignedWorkerName: targetWorker?.fullName || e.target.value,
                            },
                            actorId: session?.id || 'supervisor',
                            actorRole: session?.role || 'supervisor',
                          });
                          await onDataChanged();
                          await onSyncNeeded?.();
                        }}
                        className="h-9 px-2 rounded-lg border border-[#DCE5DF] text-xs bg-white"
                      >
                        {workers.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.fullName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{h.next_visit_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'sup_followups') {
    return (
      <div className="bg-white rounded-2xl border border-[#DCE5DF] overflow-hidden">
        <div className="p-5 border-b border-[#E2EAE5] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.sup_followups')}</h2>
          <span className="text-xs font-bold text-[#E59B28]">Pending: {pendingFollowups.length}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8F6] border-b border-[#E2EAE5] text-[#718078] font-bold">
              <tr>
                <th className="px-4 py-3">Household</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECE8]">
              {reminders.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-bold">{r.householdName}</td>
                  <td className="px-4 py-3">{t(lang, `categories.${r.category}`)}</td>
                  <td className="px-4 py-3 tabular-nums">{r.dueDate}</td>
                  <td className="px-4 py-3">{r.reason?.[lang]}</td>
                  <td className="px-4 py-3 font-bold">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeModule === 'sup_quality') {
    const qualityCards = [
      { label: 'Missing Required Fields', value: missingFieldsCount },
      { label: 'Duplicate Attempts Blocked', value: duplicatesBlocked },
      { label: 'Pending Audio Transcripts (Unconfirmed)', value: pendingAudioList.length },
      { label: 'Failed Sync Events', value: failedSyncs },
      { label: 'Sync Conflicts Requiring Review', value: conflicts },
    ];
    return (
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {qualityCards.map((c) => (
            <div key={c.label} className="bg-white rounded-2xl border border-[#DCE5DF] p-5">
              <p className="text-xs font-semibold text-[#718078]">{c.label}</p>
              <p className="text-3xl font-extrabold text-[#17251D] tabular-nums mt-1.5">{c.value}</p>
            </div>
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5">
          <h3 className="text-sm font-bold text-[#17251D] mb-2">Recent Sync Events</h3>
          <p className="text-xs text-[#718078]">
            Total sync events logged: {syncEvents.length}
          </p>
        </div>
      </div>
    );
  }

  if (activeModule === 'sup_audit') {
    return (
      <div className="bg-white rounded-2xl border border-[#DCE5DF] overflow-hidden">
        <div className="p-5 border-b border-[#E2EAE5] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#145A32]" />
          <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.sup_audit')}</h2>
        </div>
        {auditLogs.length === 0 ? (
          <p className="p-6 text-xs text-[#718078]">No audit entries recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F6] border-b border-[#E2EAE5] text-[#718078] font-bold">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor / Role</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6ECE8]">
                {[...auditLogs].reverse().slice(0, 50).map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 tabular-nums">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold">{log.actorId} ({log.actorRole})</td>
                    <td className="px-4 py-3 font-bold text-[#145A32]">{log.action}</td>
                    <td className="px-4 py-3 font-mono">{log.entityType}:{log.entityId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // Default: sup_dashboard
  const kpis = [
    { label: 'Active ASHA Workers', value: workers.filter((w) => w.status === 'active').length, icon: Users, color: 'text-[#145A32]' },
    { label: 'Registered Households', value: households.length, icon: Activity, color: 'text-[#17251D]' },
    { label: 'Visits Completed', value: confirmedVisits.length, icon: CheckCircle2, color: 'text-[#1E7A49]' },
    { label: 'Follow-ups Pending', value: pendingFollowups.length, icon: CalendarClock, color: 'text-[#E59B28]' },
    { label: 'High-Risk Referrals', value: referrals.length, icon: AlertTriangle, color: 'text-[#D93636]' },
    { label: 'Unresolved Referrals', value: unresolvedReferrals.length, icon: FileCheck2, color: 'text-[#D93636]' },
  ];

  return (
    <div className="space-y-6" data-testid="supervisor-dashboard">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-2xl border border-[#DCE5DF] p-5">
              <div className={`flex items-center gap-2 text-xs font-semibold ${k.color}`}>
                <Icon className="w-4 h-4" />
                <span>{k.label}</span>
              </div>
              <p className={`text-3xl font-extrabold tabular-nums mt-2 ${k.color}`}>{k.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE5DF] p-5">
          <h3 className="text-sm font-bold text-[#17251D] mb-4">Worker Performance</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F6] text-[#718078] font-bold">
                <tr>
                  <th className="px-3 py-2.5">ASHA Worker</th>
                  <th className="px-3 py-2.5">District</th>
                  <th className="px-3 py-2.5">Visits</th>
                  <th className="px-3 py-2.5">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6ECE8]">
                {workerMetrics.map((w) => (
                  <tr key={w.id}>
                    <td className="px-3 py-2.5 font-bold">{w.fullName}</td>
                    <td className="px-3 py-2.5">{w.district}</td>
                    <td className="px-3 py-2.5 tabular-nums">{w.visitsCount}</td>
                    <td className="px-3 py-2.5 font-bold text-[#145A32] tabular-nums">{w.completionPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#17251D]">Referral Pipeline</h3>
          {['new', 'acknowledged', 'referred', 'follow_up_pending', 'resolved'].map((st) => {
            const count = referrals.filter((r) => r.status === st).length;
            return (
              <div key={st} className="flex items-center justify-between text-xs py-1.5 border-b border-[#E6ECE8]">
                <span className="font-semibold text-[#718078]">{t(lang, `referralStatuses.${st}`)}</span>
                <span className="font-extrabold tabular-nums text-[#17251D]">{count}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
