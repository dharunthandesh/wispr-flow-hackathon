import React from 'react';
import { Mic, ShieldCheck } from 'lucide-react';
import { LANGUAGES } from '../i18n/translations.js';

export default function LanguageSelector({ onSelectLanguage }) {
  return (
    <div className="min-h-screen bg-[#F6F8F6] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-[#DCE5DF] p-6 sm:p-8 text-center">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-[#145A32] text-white flex items-center justify-center mb-4">
          <Mic className="w-8 h-8" />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF5EE] text-[#145A32] text-xs font-semibold mb-3">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>ASHA Udhavi Clinical Operations</span>
        </div>

        <h1 className="text-2xl font-bold text-[#17251D] mb-1">
          மொழியைத் தேர்ந்தெடுக்கவும்
        </h1>
        <p className="text-lg font-semibold text-[#145A32] mb-2">
          भाषा चुनें
        </p>
        <p className="text-sm text-[#718078] mb-6">
          உங்கள் குரல் வழி சுகாதார பணி தளம் • आवाज़-संचालित स्वास्थ्य कार्य मंच
        </p>

        <div className="space-y-3.5">
          <button
            type="button"
            onClick={() => onSelectLanguage('ta')}
            data-testid="select-lang-ta"
            className="w-full min-h-[96px] rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white flex flex-col items-center justify-center px-6 py-4 transition-colors cursor-pointer"
          >
            <span className="text-3xl font-bold tracking-wide mb-1">
              {LANGUAGES.ta.nativeName}
            </span>
            <span className="text-xs text-[#EAF5EE] font-medium">
              Tamil Nadu • தொடர தட்டவும்
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectLanguage('hi')}
            data-testid="select-lang-hi"
            className="w-full min-h-[96px] rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white flex flex-col items-center justify-center px-6 py-4 transition-colors cursor-pointer"
          >
            <span className="text-3xl font-bold tracking-wide mb-1">
              {LANGUAGES.hi.nativeName}
            </span>
            <span className="text-xs text-[#EAF5EE] font-medium">
              Bihar • शुरू करने के लिए दबाएं
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
