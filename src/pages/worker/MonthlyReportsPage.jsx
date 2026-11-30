import React, { useState } from 'react';
import {
  Download,
  Info,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { t } from '../../i18n/translations.js';
import { DEFAULT_INCENTIVE_RULES } from '../../data/demoHouseholds.js';
import { buildReportSummary, downloadCsvReport } from '../../services/reportingService.js';
import { clearAllLocalData, resetDemoData } from '../../services/storageService.js';

export default function MonthlyReportsPage({
  lang,
  visits,
  reminders,
  referrals,
  alerts,
  syncQueue,
  pendingAudioList,
  incentiveEligibleCategories = null,
  onDataChanged,
  allowDemoControls = true,
}) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dataMessage, setDataMessage] = useState(null);

  const effectiveIncentiveRules = incentiveEligibleCategories
    ? { ...DEFAULT_INCENTIVE_RULES, eligibleCategories: incentiveEligibleCategories }
    : DEFAULT_INCENTIVE_RULES;

  const summary = buildReportSummary({
    visits,
    reminders,
    referrals,
    alerts,
    syncQueue,
    pendingAudioList,
    startDate,
    endDate,
    incentiveRules: effectiveIncentiveRules,
  });

  const categories = [
    { key: 'pregnancy', count: summary.pregnancyVisits },
    { key: 'newborn', count: summary.newbornVisits },
    { key: 'tb', count: summary.tbFollowups },
    { key: 'general', count: summary.generalVisits },
  ];
  const maxCat = Math.max(1, ...categories.map((c) => c.count));

  const handleResetDemo = async () => {
    await resetDemoData();
    await onDataChanged();
    setDataMessage('Demo data restored.');
  };

  const handleClearAll = async () => {
    await clearAllLocalData();
    await onDataChanged();
    setDataMessage(t(lang, 'dataClearedMsg'));
  };

  return (
    <div className="space-y-5">
      {/* Filter & Export Bar */}
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-10 px-3 rounded-xl border border-[#DCE5DF] text-xs font-semibold"
          />
          <span className="text-xs text-[#718078]">to</span>
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-10 px-3 rounded-xl border border-[#DCE5DF] text-xs font-semibold"
          />
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="h-10 px-3 rounded-xl bg-[#F6F8F6] text-xs font-bold cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="export-csv-btn"
            onClick={() => downloadCsvReport(summary.filteredVisits)}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t(lang, 'exportCsvBtn')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#DCE5DF] text-[#17251D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{t(lang, 'printPdfBtn')}</span>
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-[#DCE5DF]">
          <p className="text-xs font-semibold text-[#718078]">{t(lang, 'thisMonthVisits')}</p>
          <p data-testid="report-month-visits" className="text-2xl font-extrabold text-[#145A32] tabular-nums mt-1">
            {summary.totalVisits}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#DCE5DF]">
          <p className="text-xs font-semibold text-[#718078]">{t(lang, 'highRiskReferrals')}</p>
          <p data-testid="report-high-risk" className="text-2xl font-extrabold text-[#D93636] tabular-nums mt-1">
            {summary.highRiskReferrals}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#DCE5DF]">
          <p className="text-xs font-semibold text-[#718078]">Completeness</p>
          <p className="text-2xl font-extrabold text-[#1E7A49] tabular-nums mt-1">
            {summary.avgCompletenessPct}%
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#DCE5DF]">
          <p className="text-xs font-semibold text-[#718078]">{t(lang, 'incentiveEligible')}</p>
          <p className="text-2xl font-extrabold text-[#145A32] tabular-nums mt-1">
            {summary.incentiveEligibleCount}
          </p>
        </div>
      </div>

      <div className="bg-[#EAF5EE] border border-[#DCE5DF] rounded-xl p-3 text-xs text-[#17251D] flex items-start gap-2">
        <Info className="w-4 h-4 text-[#145A32] shrink-0 mt-0.5" />
        <span>{t(lang, 'incentiveDisclaimer')}</span>
      </div>

      {/* Category Distribution Chart */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="bg-white rounded-2xl p-5 border border-[#DCE5DF] space-y-3">
          <h3 className="font-bold text-sm text-[#17251D]">Visits by Category</h3>
          <div className="space-y-3">
            {categories.map((c) => {
              const pct = Math.round((c.count / maxCat) * 100);
              return (
                <div key={c.key} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{t(lang, `categories.${c.key}`)}</span>
                    <span className="tabular-nums font-bold">{c.count}</span>
                  </div>
                  <div className="h-2.5 bg-[#F6F8F6] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#145A32] rounded-full"
                      style={{ width: `${c.count > 0 ? Math.max(8, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white rounded-2xl p-5 border border-[#DCE5DF] space-y-2.5 text-xs">
          <h3 className="font-bold text-sm text-[#17251D]">Operational & Sync Breakdown</h3>
          <div className="flex justify-between py-1.5 border-b border-[#E6ECE8]">
            <span className="text-[#718078]">Resolved Referrals</span>
            <span className="font-bold tabular-nums">{summary.completedReferrals}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#E6ECE8]">
            <span className="text-[#718078]">{t(lang, 'pendingFollowups')}</span>
            <span className="font-bold tabular-nums">{summary.pendingFollowups}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#E6ECE8]">
            <span className="text-[#718078]">{t(lang, 'incentivePending')}</span>
            <span className="font-bold tabular-nums">{summary.incentivePendingCount}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#E6ECE8]">
            <span className="text-[#718078]">{t(lang, 'awaitingSyncCount')}</span>
            <span className="font-bold tabular-nums">{summary.awaitingSyncCount}</span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-[#718078]">{t(lang, 'synced')}</span>
            <span className="font-bold tabular-nums text-[#145A32]">{summary.syncedCount}</span>
          </div>
        </section>
      </div>

      {/* Demo Data Management */}
      {allowDemoControls && (
        <section className="bg-white rounded-2xl p-4 border border-[#DCE5DF] space-y-3 no-print">
          <h3 className="font-bold text-sm text-[#17251D]">{t(lang, 'demoDataControls')}</h3>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleResetDemo}
              data-testid="reset-demo-btn"
              className="min-h-[44px] px-4 rounded-xl bg-[#EAF5EE] text-[#145A32] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t(lang, 'resetDemoData')}</span>
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              data-testid="clear-all-btn"
              className="min-h-[44px] px-4 rounded-xl bg-red-50 text-[#D93636] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>{t(lang, 'clearAllData')}</span>
            </button>
          </div>
          {dataMessage && <p className="text-xs font-bold text-[#145A32]">{dataMessage}</p>}
        </section>
      )}
    </div>
  );
}
