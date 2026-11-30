import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { t } from '../../i18n/translations.js';

export default function VisitRecordsPage({ lang, visits }) {
  const [catFilter, setCatFilter] = useState('all');

  const filtered = [...visits]
    .filter((v) => catFilter === 'all' || v.category === catFilter)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.visits')} ({filtered.length})</h2>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#DCE5DF] text-xs font-semibold bg-white"
        >
          <option value="all">All Categories</option>
          <option value="pregnancy">{t(lang, 'categories.pregnancy')}</option>
          <option value="newborn">{t(lang, 'categories.newborn')}</option>
          <option value="tb">{t(lang, 'categories.tb')}</option>
          <option value="general">{t(lang, 'categories.general')}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-8 text-center text-sm text-[#718078]">
          No confirmed visit records yet.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DCE5DF] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F6] border-b border-[#E2EAE5] text-[#718078] font-bold">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">{t(lang, 'fieldLabels.patient')}</th>
                  <th className="px-4 py-3">{t(lang, 'fieldLabels.category')}</th>
                  <th className="px-4 py-3">Observations</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">Sync</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6ECE8]">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-[#F6F8F6]/60">
                    <td className="px-4 py-3 font-medium tabular-nums">{v.visitDate}</td>
                    <td className="px-4 py-3 font-bold text-[#17251D]">{v.patient}</td>
                    <td className="px-4 py-3">{t(lang, `categories.${v.category}`)}</td>
                    <td className="px-4 py-3 text-[#4B5B52]">
                      {v.bp_systolic ? `BP ${v.bp_systolic}/${v.bp_diastolic} ` : ''}
                      {v.pregnancy_month ? `M${v.pregnancy_month} ` : ''}
                      {v.baby_feeding ? `${v.baby_feeding} ` : ''}
                      {v.tb_missed_doses != null ? `Missed: ${v.tb_missed_doses}d ` : ''}
                    </td>
                    <td className="px-4 py-3">
                      {v.isHighRisk ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-[#D93636] font-bold">
                          <AlertTriangle className="w-3 h-3" /> High Risk
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EAF5EE] text-[#145A32] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> Routine
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold">{v.syncStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
