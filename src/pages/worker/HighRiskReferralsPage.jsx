import React, { useState } from 'react';
import { AlertTriangle, PhoneCall, CheckCircle2, ShieldAlert } from 'lucide-react';
import { t } from '../../i18n/translations.js';
import { REFERRAL_STATUS } from '../../models/domain.js';
import { updateReferralRecord } from '../../services/storageService.js';

export default function HighRiskReferralsPage({ lang, session, referrals, onDataChanged, onSyncNeeded }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [outcomeNotes, setOutcomeNotes] = useState({});
  const [errorMsg, setErrorMsg] = useState(null);

  const filtered = referrals.filter((r) => statusFilter === 'all' || r.status === statusFilter);

  const handleStatusChange = async (refItem, nextStatus) => {
    setErrorMsg(null);
    try {
      const note = outcomeNotes[refItem.id] ?? refItem.followUpOutcome ?? '';
      await updateReferralRecord({
        referralId: refItem.id,
        status: nextStatus,
        followUpOutcome: note,
        actorId: session?.id || 'worker',
        actorRole: session?.role || 'worker',
      });
      await onDataChanged();
      await onSyncNeeded?.();
    } catch (err) {
      if (err.message === 'OUTCOME_REQUIRED_TO_RESOLVE') {
        setErrorMsg('Please enter a follow-up outcome note before marking a referral resolved.');
      } else {
        setErrorMsg(err.message);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-[#D93636]" />
          <h2 className="text-base font-bold text-[#17251D]">
            {t(lang, 'modules.referrals')} ({filtered.length})
          </h2>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[#DCE5DF] text-xs font-semibold bg-white"
        >
          <option value="all">All Statuses</option>
          {Object.values(REFERRAL_STATUS).map((st) => (
            <option key={st} value={st}>
              {t(lang, `referralStatuses.${st}`)}
            </option>
          ))}
        </select>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-[#92400E] text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-8 text-center text-sm text-[#718078]">
          No high-risk referrals recorded.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((refItem) => (
            <div
              key={refItem.id}
              data-testid={`referral-card-${refItem.id}`}
              className="bg-white rounded-2xl border border-red-200 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-[#17251D]">{refItem.patient}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#EAF5EE] text-[#145A32] text-xs font-bold">
                      {t(lang, `categories.${refItem.category}`)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-[#D93636] text-xs font-bold">
                      {t(lang, `referralStatuses.${refItem.status}`)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#D93636] mt-1">
                    {t(lang, `riskReasons.${refItem.triggerCode}`)} ({refItem.triggeringObservation})
                  </p>
                  <p className="text-[11px] text-[#718078] mt-1">
                    Rule {refItem.ruleId} v{refItem.ruleVersion} • Detected: {new Date(refItem.detectedAt).toLocaleString()}
                  </p>
                </div>

                <a
                  href="tel:108"
                  role="button"
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#D93636] text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>108</span>
                </a>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#E6ECE8]">
                <input
                  type="text"
                  value={outcomeNotes[refItem.id] ?? refItem.followUpOutcome ?? ''}
                  onChange={(e) =>
                    setOutcomeNotes((prev) => ({ ...prev, [refItem.id]: e.target.value }))
                  }
                  placeholder="Follow-up outcome note (required to resolve)..."
                  className="h-11 rounded-xl border border-[#DCE5DF] px-3 text-xs"
                />

                <div className="flex flex-wrap items-center gap-1.5">
                  {['acknowledged', 'referred', 'follow_up_pending', 'resolved'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={refItem.status === st}
                      onClick={() => handleStatusChange(refItem, st)}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 ${
                        st === 'resolved'
                          ? 'bg-[#145A32] text-white'
                          : 'bg-[#F6F8F6] border border-[#DCE5DF] text-[#17251D]'
                      }`}
                    >
                      {st === 'resolved' && <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />}
                      {t(lang, `referralStatuses.${st}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="p-3 rounded-xl bg-[#F6F8F6] border border-[#DCE5DF] text-xs text-[#718078] flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-[#145A32] shrink-0" />
        <span>{t(lang, 'clinicalReviewNote')}</span>
      </div>
    </div>
  );
}
