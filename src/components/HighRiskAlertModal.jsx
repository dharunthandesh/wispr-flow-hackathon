import React, { useEffect, useState } from 'react';
import { AlertTriangle, PhoneCall, CheckCircle2, ShieldAlert } from 'lucide-react';
import { t } from '../i18n/translations.js';

export default function HighRiskAlertModal({ lang, alertData, onSpeak, onClose }) {
  const [dialAttempted, setDialAttempted] = useState(false);

  useEffect(() => {
    if (alertData) {
      onSpeak?.(t(lang, 'highRiskSpoken'));
    }
  }, [alertData, lang, onSpeak]);

  if (!alertData) return null;

  const { patient, category, triggers = [] } = alertData;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      data-testid="high-risk-modal"
      className="fixed inset-0 z-50 bg-[#B91C1C] text-white flex flex-col justify-between overflow-y-auto p-5"
    >
      <div className="max-w-md mx-auto w-full space-y-5 pt-4">
        <div className="flex items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-white text-[#D93636] flex items-center justify-center shadow-lg">
            <AlertTriangle className="w-9 h-9" />
          </div>
        </div>

        <div className="text-center">
          <h2 className="text-2xl font-extrabold tracking-wide uppercase">
            {t(lang, 'highRiskTitle')}
          </h2>
          <p className="text-xl font-bold mt-1.5">
            {patient} • {t(lang, `categories.${category}`)}
          </p>
        </div>

        <div className="bg-white text-[#17251D] rounded-2xl p-5 shadow-lg space-y-3">
          {triggers.map((tr) => (
            <div key={tr.code} className="border-l-4 border-[#D93636] pl-3 py-1">
              <p className="text-base font-bold text-[#D93636]">
                {t(lang, `riskReasons.${tr.code}`)}
              </p>
              {tr.observed && (
                <p className="text-xs font-semibold text-[#718078] mt-0.5">
                  ({tr.observed})
                </p>
              )}
            </div>
          ))}

          <div className="bg-red-50 rounded-xl p-3 text-[#D93636] font-bold text-sm">
            {t(lang, 'highRiskRecommendation')}
          </div>
        </div>

        <div className="space-y-2.5">
          <a
            href="tel:108"
            role="button"
            data-testid="call-108-btn"
            onClick={() => setDialAttempted(true)}
            className="w-full min-h-[60px] rounded-xl bg-white hover:bg-stone-100 text-[#D93636] font-extrabold text-lg flex items-center justify-center gap-2.5 shadow-xl cursor-pointer"
          >
            <PhoneCall className="w-6 h-6" />
            <span>{t(lang, 'call108Button')}</span>
          </a>
          <p className="text-xs text-center text-red-100">{t(lang, 'call108Notice')}</p>
          {dialAttempted && (
            <p className="text-xs text-center bg-black/25 rounded-lg p-2 font-semibold">
              tel:108
            </p>
          )}
        </div>

        <div className="bg-black/20 rounded-xl p-3 text-xs text-red-100 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t(lang, 'clinicalReviewNote')}</span>
        </div>
      </div>

      <div className="max-w-md mx-auto w-full pt-5 pb-3">
        <button
          type="button"
          onClick={onClose}
          data-testid="acknowledge-alert-btn"
          className="w-full min-h-[54px] rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white font-bold text-base flex items-center justify-center gap-2 shadow-md cursor-pointer"
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>{t(lang, 'acknowledgeAlert')}</span>
        </button>
      </div>
    </div>
  );
}
