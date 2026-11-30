import { DEFAULT_INCENTIVE_RULES } from '../data/demoHouseholds.js';
import { REFERRAL_STATUS, SYNC_STATUS } from '../models/domain.js';

/**
 * Real IndexedDB-backed Reporting Engine.
 * Supports date-range filtering, completeness scoring, configurable incentive eligibility,
 * and RFC-4180 CSV export.
 */
export function buildReportSummary({
  visits = [],
  reminders = [],
  referrals = [],
  alerts = [],
  syncQueue = [],
  pendingAudioList = [],
  startDate = '',
  endDate = '',
  incentiveRules = DEFAULT_INCENTIVE_RULES,
}) {
  const confirmedVisits = visits.filter((v) => v.confirmed);
  const filteredVisits = confirmedVisits.filter((v) => {
    const d = (v.visitDate || v.createdAt || '').slice(0, 10);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  });

  const pendingReminders = reminders.filter((r) => r.status === 'pending');
  const activeReferrals = referrals.length > 0 ? referrals : alerts;
  const resolvedReferrals = referrals.filter((r) => r.status === REFERRAL_STATUS.RESOLVED).length;

  const avgCompletenessPct = filteredVisits.length
    ? Math.round(
        (filteredVisits.reduce((acc, v) => acc + (v.completenessScore ?? 1), 0) /
          filteredVisits.length) *
          100
      )
    : 100;

  const incentiveEligibleCount = filteredVisits.filter(
    (v) =>
      (!incentiveRules.requireCompletedAndConfirmed || v.confirmed) &&
      incentiveRules.eligibleCategories.includes(v.category) &&
      (!incentiveRules.requireSyncedForClaim || v.syncStatus === SYNC_STATUS.SYNCED)
  ).length;

  const incentivePendingCount = pendingReminders.filter((r) =>
    incentiveRules.eligibleCategories.includes(r.category)
  ).length;

  return {
    totalVisits: filteredVisits.length,
    pregnancyVisits: filteredVisits.filter((v) => v.category === 'pregnancy').length,
    newbornVisits: filteredVisits.filter((v) => v.category === 'newborn').length,
    tbFollowups: filteredVisits.filter((v) => v.category === 'tb').length,
    generalVisits: filteredVisits.filter((v) => v.category === 'general').length,
    highRiskReferrals: activeReferrals.length,
    completedReferrals: resolvedReferrals,
    pendingFollowups: pendingReminders.length,
    pendingTranscripts: pendingAudioList.length,
    avgCompletenessPct,
    awaitingSyncCount: syncQueue.filter((s) => s.status === 'pending' || s.status === 'failed').length,
    conflictSyncCount: syncQueue.filter((s) => s.status === 'conflict').length,
    syncedCount: syncQueue.filter((s) => s.status === 'synced').length,
    incentiveEligibleCount,
    incentivePendingCount,
    filteredVisits,
  };
}

export function generateCsvContent(visits = []) {
  const escape = (val) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const headers = [
    'Visit ID',
    'Visit Date',
    'Household',
    'Category',
    'BP',
    'Pregnancy Month',
    'Symptoms',
    'High Risk',
    'Completeness %',
    'Sync Status',
  ];

  const rows = visits.map((v) => [
    v.id,
    v.visitDate || (v.createdAt || '').slice(0, 10),
    v.patient,
    v.category,
    v.bp_systolic && v.bp_diastolic ? `${v.bp_systolic}/${v.bp_diastolic}` : '',
    v.pregnancy_month ?? '',
    Array.isArray(v.symptoms) ? v.symptoms.join('; ') : '',
    v.isHighRisk ? 'Yes' : 'No',
    Math.round((v.completenessScore ?? 1) * 100),
    v.syncStatus || 'waiting_to_sync',
  ]);

  return [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
}

export function downloadCsvReport(visits = [], filename = 'asha-udhavi-monthly-report.csv') {
  const csv = generateCsvContent(visits);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
