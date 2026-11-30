import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  FileAudio,
  MapPin,
  Mic,
  Plus,
  PlusCircle,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { t } from '../../i18n/translations.js';
import { checkSpeechCapabilities, startSpeechCapture } from '../../services/speechService.js';
import { matchHousehold } from '../../services/patientMatcher.js';
import { createHouseholdRecord, deletePendingAudio } from '../../services/storageService.js';

export default function HouseholdRegistryPage({
  lang,
  session,
  households,
  alerts,
  referrals,
  pendingAudioList,
  onSelectHouseholdForVisit,
  onViewProfile,
  onTranscribePendingAudio,
  onDataChanged,
  onSyncNeeded,
  onListeningChange,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [isListening, setIsListening] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);

  const [newName, setNewName] = useState('');
  const [newVillage, setNewVillage] = useState(session?.village || 'Sundarpatti');
  const [newDistrict, setNewDistrict] = useState(session?.district || 'Madurai Block');
  const [newCategory, setNewCategory] = useState('pregnancy');

  const activeAlertHhIds = new Set([
    ...alerts.filter((a) => a.status === 'active').map((a) => a.householdId),
    ...referrals.filter((r) => r.status !== 'resolved').map((r) => r.householdId),
  ]);

  const handleVoiceSearch = () => {
    const caps = checkSpeechCapabilities();
    if (!caps.hasSpeechRecognition || !caps.isOnline) return;
    setIsListening(true);
    onListeningChange(true);
    startSpeechCapture({
      language: lang,
      silenceTimeoutMs: 2000,
      onResult: ({ transcript }) => {
        setIsListening(false);
        onListeningChange(false);
        if (!transcript) {
          setSearchQuery('');
          return;
        }
        const match = matchHousehold(transcript, households);
        setSearchQuery(match.status === 'matched' ? match.household.name : transcript);
      },
      onError: () => {
        setIsListening(false);
        onListeningChange(false);
      },
    });
  };

  const handleCreateHousehold = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createHouseholdRecord({
      name: newName,
      village: newVillage,
      district: newDistrict,
      category: newCategory,
      assignedWorkerId: session?.workerId || 'wrk-anitha',
      assignedWorkerName: session?.fullName || 'Anitha Devi',
      actorRole: session?.role || 'worker',
    });
    setNewName('');
    setShowRegisterModal(false);
    await onDataChanged();
    await onSyncNeeded?.();
  };

  const filtered = households.filter((hh) => {
    if (categoryFilter !== 'all' && hh.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        hh.name.toLowerCase().includes(q) ||
        (hh.village || '').toLowerCase().includes(q) ||
        (hh.householdCode || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#718078] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(lang, 'searchByVoice')}
              className="w-full h-11 pl-9 pr-3 rounded-xl border border-[#DCE5DF] text-sm focus:outline-none focus:border-[#145A32]"
            />
          </div>
          <button
            type="button"
            onClick={handleVoiceSearch}
            aria-label={t(lang, 'searchByVoice')}
            className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
              isListening ? 'bg-[#D93636] text-white' : 'bg-[#EAF5EE] text-[#145A32]'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-11 px-3 rounded-xl border border-[#DCE5DF] text-xs font-semibold bg-white"
          >
            <option value="all">All</option>
            <option value="pregnancy">{t(lang, 'categories.pregnancy')}</option>
            <option value="newborn">{t(lang, 'categories.newborn')}</option>
            <option value="tb">{t(lang, 'categories.tb')}</option>
            <option value="general">{t(lang, 'categories.general')}</option>
          </select>

          <button
            type="button"
            onClick={() => setShowRegisterModal(true)}
            data-testid="open-register-household-btn"
            className="min-h-[44px] px-3.5 rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'registerHousehold')}</span>
          </button>
        </div>
      </div>

      {/* Pending Audio Banner */}
      {pendingAudioList.length > 0 && (
        <section className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-[#92400E]">
            <FileAudio className="w-5 h-5" />
            <h3 className="font-bold text-sm">{t(lang, 'pendingAudioTitle')}</h3>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {pendingAudioList.map((item) => (
              <div
                key={item.id}
                data-testid={`pending-audio-${item.id}`}
                className="bg-white rounded-xl p-3 border border-amber-200 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-[#92400E] font-bold">
                    {t(lang, 'pendingTranscriptBadge')}
                  </span>
                  <span className="text-[#718078]">
                    {new Date(item.createdAt).toLocaleTimeString()}
                  </span>
                </div>
                <audio controls src={item.audioDataUrl} className="w-full" />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onTranscribePendingAudio(item)}
                    className="min-h-[44px] rounded-xl bg-[#145A32] text-white text-xs font-bold px-2 cursor-pointer"
                  >
                    {t(lang, 'transcribeAndConfirm')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deletePendingAudio(item.id);
                      await onDataChanged();
                    }}
                    className="min-h-[44px] rounded-xl bg-red-50 text-[#D93636] text-xs font-bold flex items-center justify-center gap-1 px-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{t(lang, 'deleteAudio')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Household Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-8 text-center text-sm text-[#718078]">
          No households match your filter.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((hh) => {
            const isHighRisk = activeAlertHhIds.has(hh.id) || hh.hasActiveHighRisk;
            return (
              <div
                key={hh.id}
                data-testid={`household-card-${hh.id}`}
                className={`bg-white rounded-2xl p-4 border flex flex-col justify-between space-y-4 ${
                  isHighRisk ? 'border-[#D93636]' : 'border-[#DCE5DF]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-bold text-[#17251D]">{hh.name}</h3>
                        <span className="text-[11px] font-mono text-[#718078]">
                          {hh.householdCode || hh.id}
                        </span>
                      </div>
                      <p className="text-xs text-[#718078] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {hh.village || 'Sundarpatti'}, {hh.district || 'Madurai Block'}
                        </span>
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EAF5EE] text-[#145A32] text-xs font-bold shrink-0">
                      {t(lang, `categories.${hh.category}`)}
                    </span>
                  </div>

                  {isHighRisk && (
                    <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 text-[#D93636] text-xs font-bold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>HIGH RISK</span>
                    </div>
                  )}

                  <p className="text-xs text-[#4B5B52] font-medium">
                    {hh.summary?.[lang]}
                  </p>

                  <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-[#718078] pt-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#145A32]" />
                      {t(lang, 'lastVisitLabel')}: {hh.last_visit_date || '—'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#E59B28]" />
                      {t(lang, 'nextVisitLabel')}: {hh.next_visit_label?.[lang] || hh.next_visit_date}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E6ECE8]">
                  <button
                    type="button"
                    onClick={() => onViewProfile(hh)}
                    data-testid={`profile-for-${hh.id}`}
                    className="min-h-[44px] rounded-xl border border-[#DCE5DF] hover:bg-[#F6F8F6] text-[#17251D] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4 text-[#145A32]" />
                    <span>{t(lang, 'viewProfile')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectHouseholdForVisit(hh)}
                    data-testid={`record-for-${hh.id}`}
                    className="min-h-[44px] rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>{t(lang, 'recordVisitFor')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Register New Household Modal */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateHousehold}
            className="w-full max-w-md bg-white rounded-2xl border border-[#DCE5DF] p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#17251D]">{t(lang, 'registerHousehold')}</h3>
            <div>
              <label className="block text-xs font-bold text-[#17251D] mb-1">
                {t(lang, 'fieldLabels.patient')}
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full h-11 rounded-xl border border-[#DCE5DF] px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#17251D] mb-1">Village</label>
                <input
                  type="text"
                  required
                  value={newVillage}
                  onChange={(e) => setNewVillage(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#DCE5DF] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#17251D] mb-1">District</label>
                <input
                  type="text"
                  required
                  value={newDistrict}
                  onChange={(e) => setNewDistrict(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#DCE5DF] px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#17251D] mb-1">
                {t(lang, 'fieldLabels.category')}
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full h-11 rounded-xl border border-[#DCE5DF] px-3 text-sm bg-white"
              >
                <option value="pregnancy">{t(lang, 'categories.pregnancy')}</option>
                <option value="newborn">{t(lang, 'categories.newborn')}</option>
                <option value="tb">{t(lang, 'categories.tb')}</option>
                <option value="general">{t(lang, 'categories.general')}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRegisterModal(false)}
                className="min-h-[48px] rounded-xl border border-[#DCE5DF] font-bold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[48px] rounded-xl bg-[#145A32] text-white font-bold text-sm cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
