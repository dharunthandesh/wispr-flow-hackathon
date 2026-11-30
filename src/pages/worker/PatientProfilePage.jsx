import React, { useState } from 'react';
import { ArrowLeft, Baby, HeartPulse, MapPin, Pill, Plus, PlusCircle, AlertTriangle } from 'lucide-react';
import { t } from '../../i18n/translations.js';
import { upsertHouseholdMemberRecord } from '../../services/storageService.js';

export default function PatientProfilePage({
  lang,
  session,
  household,
  households,
  visits,
  referrals,
  onSelectHousehold,
  onRecordVisit,
  onDataChanged,
  onSyncNeeded,
  onBack,
}) {
  const [showAddMember, setShowAddMember] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberRelation, setMemberRelation] = useState('Mother');
  const [memberCat, setMemberCat] = useState('pregnancy');
  const [memberDob, setMemberDob] = useState('');
  const activeHh = household || households[0];
  if (!activeHh) {
    return (
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-8 text-center text-sm text-[#718078]">
        No household selected.
      </div>
    );
  }

  const hhVisits = visits
    .filter((v) => v.householdId === activeHh.id)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const hhReferrals = referrals.filter((r) => r.householdId === activeHh.id);

  return (
    <div className="space-y-5">
      {/* Selector & Header */}
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] w-10 h-10 rounded-xl border border-[#DCE5DF] flex items-center justify-center text-[#17251D] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-[#17251D]">{activeHh.name}</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EAF5EE] text-[#145A32] text-xs font-bold">
                {t(lang, `categories.${activeHh.category}`)}
              </span>
              <span className="text-xs font-mono text-[#718078]">{activeHh.householdCode}</span>
            </div>
            <p className="text-xs text-[#718078] flex items-center gap-1 mt-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {activeHh.village}, {activeHh.district} • Worker: {activeHh.assignedWorkerName || 'Anitha Devi'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={activeHh.id}
            onChange={(e) => {
              const found = households.find((h) => h.id === e.target.value);
              if (found) onSelectHousehold(found);
            }}
            className="h-11 px-3 rounded-xl border border-[#DCE5DF] text-xs font-semibold bg-white"
          >
            {households.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} ({t(lang, `categories.${h.category}`)})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onRecordVisit(activeHh)}
            className="min-h-[44px] px-4 rounded-xl bg-[#145A32] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t(lang, 'recordVisitFor')}</span>
          </button>
        </div>
      </div>

      {/* Category-Specific Clinical Profile */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-4">
          <h3 className="text-base font-bold text-[#17251D] flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-[#145A32]" />
            <span>{t(lang, `categories.${activeHh.category}`)} Clinical Profile</span>
          </h3>

          {activeHh.category === 'pregnancy' && (
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
                <p className="text-xs text-[#718078] font-semibold">{t(lang, 'fieldLabels.pregnancy_month')}</p>
                <p className="text-xl font-extrabold text-[#17251D] mt-1">
                  {activeHh.pregnancy_month ?? '—'} {t(lang, 'monthsUnit')}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
                <p className="text-xs text-[#718078] font-semibold">{t(lang, 'fieldLabels.bp')}</p>
                <p className="text-xl font-extrabold text-[#145A32] mt-1">
                  {activeHh.last_bp || '—'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
                <p className="text-xs text-[#718078] font-semibold">{t(lang, 'fieldLabels.iron_tablet')}</p>
                <p className="text-sm font-bold text-[#17251D] mt-2">
                  {activeHh.iron_tablet === 'taken' ? t(lang, 'ironTaken') : t(lang, 'ironNotTaken')}
                </p>
              </div>
            </div>
          )}

          {activeHh.category === 'newborn' && (
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
                <p className="text-xs text-[#718078] font-semibold">DOB</p>
                <p className="text-base font-bold text-[#17251D] mt-1">{activeHh.baby_dob || '—'}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
                <p className="text-xs text-[#718078] font-semibold">Age</p>
                <p className="text-base font-bold text-[#17251D] mt-1">
                  {activeHh.baby_dob
                    ? Math.max(
                        0,
                        Math.floor((Date.now() - new Date(activeHh.baby_dob).getTime()) / 86400000)
                      )
                    : activeHh.baby_age_days ?? '—'}{' '}
                  {t(lang, 'daysUnit')}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
                <p className="text-xs text-[#718078] font-semibold">{t(lang, 'fieldLabels.baby_feeding')}</p>
                <p className="text-sm font-bold text-[#145A32] mt-1 flex items-center gap-1">
                  <Baby className="w-4 h-4" />
                  <span>
                    {activeHh.baby_feeding === 'not_feeding'
                      ? t(lang, 'feedingNotFeeding')
                      : t(lang, 'feedingNormal')}
                  </span>
                </p>
              </div>
            </div>
          )}

          {activeHh.category === 'tb' && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
                <p className="text-xs text-[#718078] font-semibold">Treatment</p>
                <p className="text-base font-bold text-[#17251D] mt-1">
                  {activeHh.treatment_status || 'Ongoing'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
                <p className="text-xs text-[#718078] font-semibold">{t(lang, 'fieldLabels.tb_missed_doses')}</p>
                <p className="text-xl font-extrabold text-[#D93636] mt-1 flex items-center gap-1.5">
                  <Pill className="w-4 h-4" />
                  <span>{activeHh.tb_missed_doses ?? 0} {t(lang, 'daysUnit')}</span>
                </p>
              </div>
            </div>
          )}

          {activeHh.category === 'general' && (
            <div className="p-4 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
              <p className="text-xs text-[#718078] font-semibold">Condition</p>
              <p className="text-base font-bold text-[#17251D] mt-1">
                {activeHh.condition_local?.[lang] || activeHh.condition || 'General follow-up'}
              </p>
            </div>
          )}

          {/* Visit History Timeline */}
          <div className="pt-2">
            <h4 className="text-sm font-bold text-[#17251D] mb-2">{t(lang, 'visitHistory')}</h4>
            {hhVisits.length === 0 ? (
              <p className="text-xs text-[#718078]">No recorded visits in local history yet.</p>
            ) : (
              <div className="space-y-2">
                {hhVisits.map((v) => (
                  <div key={v.id} className="p-3 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8] flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-[#17251D]">
                        {v.visitDate} {v.bp_systolic ? `• BP ${v.bp_systolic}/${v.bp_diastolic}` : ''}
                      </p>
                      <p className="text-[#718078]">
                        {v.symptoms?.length ? v.symptoms.join(', ') : t(lang, 'noSymptoms')}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-[#DCE5DF] font-semibold">
                      {v.syncStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Members & Referrals */}
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#17251D]">Household Members</h3>
              <button
                type="button"
                data-testid="add-member-btn"
                onClick={() => setShowAddMember((v) => !v)}
                className="min-h-[36px] px-2.5 rounded-lg bg-[#EAF5EE] text-[#145A32] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {showAddMember && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!memberName.trim()) return;
                  await upsertHouseholdMemberRecord({
                    householdId: activeHh.id,
                    member: {
                      fullName: memberName,
                      relation: memberRelation,
                      category: memberCat,
                      dob: memberDob || null,
                    },
                    actorId: session?.id || 'worker',
                    actorRole: session?.role || 'worker',
                  });
                  setMemberName('');
                  setMemberDob('');
                  setShowAddMember(false);
                  await onDataChanged?.();
                  await onSyncNeeded?.();
                }}
                className="p-3 rounded-xl bg-[#F6F8F6] border border-[#DCE5DF] space-y-2 text-xs"
              >
                <input
                  type="text"
                  required
                  placeholder="Member full name"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-[#DCE5DF] px-2.5 bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Relation"
                    value={memberRelation}
                    onChange={(e) => setMemberRelation(e.target.value)}
                    className="h-10 rounded-lg border border-[#DCE5DF] px-2.5 bg-white"
                  />
                  <select
                    value={memberCat}
                    onChange={(e) => setMemberCat(e.target.value)}
                    className="h-10 rounded-lg border border-[#DCE5DF] px-2 bg-white"
                  >
                    <option value="pregnancy">{t(lang, 'categories.pregnancy')}</option>
                    <option value="newborn">{t(lang, 'categories.newborn')}</option>
                    <option value="tb">{t(lang, 'categories.tb')}</option>
                    <option value="general">{t(lang, 'categories.general')}</option>
                  </select>
                </div>
                <input
                  type="date"
                  aria-label="Member DOB"
                  value={memberDob}
                  onChange={(e) => setMemberDob(e.target.value)}
                  className="w-full h-10 rounded-lg border border-[#DCE5DF] px-2.5 bg-white"
                />
                <button
                  type="submit"
                  className="w-full min-h-[40px] rounded-lg bg-[#145A32] text-white font-bold cursor-pointer"
                >
                  Save Member
                </button>
              </form>
            )}
            <div className="space-y-2">
              {(activeHh.members || []).map((m) => (
                <div key={m.id} className="p-3 rounded-xl bg-[#F6F8F6] text-xs">
                  <p className="font-bold text-[#17251D]">{m.fullName}</p>
                  <p className="text-[#718078]">{m.relation} • {m.ageLabel || m.category}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#D93636] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>{t(lang, 'referralHistory')}</span>
            </h3>
            {hhReferrals.length === 0 ? (
              <p className="text-xs text-[#718078]">No referrals triggered.</p>
            ) : (
              <div className="space-y-2">
                {hhReferrals.map((r) => (
                  <div key={r.id} className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs">
                    <p className="font-bold text-[#D93636]">{r.triggerCode}</p>
                    <p className="text-[#17251D] mt-0.5">{r.triggeringObservation}</p>
                    <p className="text-[#718078] mt-1">Status: {t(lang, `referralStatuses.${r.status}`)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
