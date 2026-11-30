import React, { useEffect, useState } from 'react';
import { Database, Globe, Plus, Shield, Sliders, Users } from 'lucide-react';
import { LANGUAGES, t } from '../../i18n/translations.js';
import { DEMO_PROFILES } from '../../services/authService.js';
import { apiRequest } from '../../services/apiClient.js';
import { saveRiskRuleRecord, setSetting } from '../../services/storageService.js';
import { checkSpeechCapabilities } from '../../services/speechService.js';
import { ROLE_ALLOWED_MODULES } from '../../models/domain.js';
import SyncCentrePage from '../worker/SyncCentrePage.jsx';

export default function AdminWorkspace({
  lang,
  session,
  activeModule,
  riskRules,
  households,
  visits,
  referrals,
  syncQueue,
  syncEvents,
  isOnline,
  backendReachable,
  onTriggerSync,
  onDataChanged,
}) {
  const bpRule = riskRules.find((r) => r.code === 'PREGNANCY_HIGH_BP');
  const [bpSys, setBpSys] = useState(bpRule?.thresholds?.systolicMax ?? 140);
  const [bpDia, setBpDia] = useState(bpRule?.thresholds?.diastolicMax ?? 90);
  const [saveNotice, setSaveNotice] = useState(null);
  const [eligibleCats, setEligibleCats] = useState(['pregnancy', 'newborn', 'tb']);

  const [usersList, setUsersList] = useState([]);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [newUser, setNewUser] = useState({
    username: '',
    full_name: '',
    password: '',
    role_name: 'worker',
    district: 'Madurai Block',
    village: 'Sundarpatti',
  });

  useEffect(() => {
    if (bpRule?.thresholds) {
      setBpSys(bpRule.thresholds.systolicMax ?? 140);
      setBpDia(bpRule.thresholds.diastolicMax ?? 90);
    }
  }, [bpRule]);

  useEffect(() => {
    if (activeModule === 'adm_users' && session?.authMode === 'backend_jwt' && isOnline) {
      apiRequest('/api/admin/users')
        .then((rows) => {
          if (Array.isArray(rows)) setUsersList(rows);
        })
        .catch(() => {});
    }
  }, [activeModule, session?.authMode, isOnline]);

  if (activeModule === 'adm_sync') {
    return (
      <SyncCentrePage
        lang={lang}
        syncQueue={syncQueue}
        syncEvents={syncEvents}
        isOnline={isOnline}
        onTriggerSync={onTriggerSync}
        onDataChanged={onDataChanged}
      />
    );
  }

  if (activeModule === 'adm_roles') {
    return (
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#145A32]" />
          <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.adm_roles')}</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {Object.entries(ROLE_ALLOWED_MODULES).map(([roleName, mods]) => (
            <div key={roleName} className="p-4 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8] space-y-2">
              <h3 className="text-sm font-bold text-[#145A32] uppercase">{t(lang, `roles.${roleName}`)}</h3>
              <ul className="space-y-1 text-xs text-[#4B5B52]">
                {mods.map((m) => (
                  <li key={m}>• {t(lang, `modules.${m}`)}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeModule === 'adm_languages') {
    return (
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#145A32]" />
          <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.adm_languages')}</h2>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          {Object.values(LANGUAGES).map((l) => (
            <div key={l.code} className="p-4 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8] space-y-1">
              <p className="text-lg font-bold text-[#145A32]">{l.nativeName} ({l.englishName})</p>
              <p className="text-xs text-[#718078]">Speech Locale: {l.speechLocale} • Region: {l.region}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-[#718078]">
          Mixed English medical vocabulary supported across Tamil and Hindi: BP, TB, Sugar, Iron tablet, PHC, Pregnancy.
        </p>
      </div>
    );
  }

  if (activeModule === 'adm_risk_rules') {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#145A32]" />
            <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.adm_risk_rules')}</h2>
          </div>

          <p className="text-xs text-[#92400E] bg-amber-50 border border-amber-200 rounded-xl p-3 font-semibold">
            {t(lang, 'clinicalReviewNote')}
          </p>

          <div className="space-y-3">
            {riskRules.map((rule) => (
              <div key={rule.id} className="p-4 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#17251D]">{rule.code}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#EAF5EE] text-[#145A32] text-[11px] font-bold">
                      v{rule.version}
                    </span>
                  </div>
                  <p className="text-xs text-[#718078] mt-1">{rule.description}</p>
                  <p className="text-xs font-mono text-[#145A32] mt-1">
                    {JSON.stringify(rule.thresholds)}
                  </p>
                </div>

                {rule.code === 'PREGNANCY_HIGH_BP' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      aria-label="Systolic threshold"
                      value={bpSys}
                      onChange={(e) => setBpSys(Number(e.target.value))}
                      className="w-20 h-10 rounded-lg border border-[#DCE5DF] px-2 text-xs font-bold"
                    />
                    <span>/</span>
                    <input
                      type="number"
                      aria-label="Diastolic threshold"
                      value={bpDia}
                      onChange={(e) => setBpDia(Number(e.target.value))}
                      className="w-20 h-10 rounded-lg border border-[#DCE5DF] px-2 text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (session?.authMode === 'backend_jwt' && isOnline) {
                          await apiRequest(`/api/admin/risk-rules/${rule.id}`, {
                            method: 'PUT',
                            body: {
                              threshold_json: { systolic_max: bpSys, diastolic_max: bpDia },
                              is_active: true,
                            },
                          });
                        }
                        const updated = await saveRiskRuleRecord({
                          ruleId: rule.id,
                          thresholds: { systolicMax: bpSys, diastolicMax: bpDia },
                          isActive: true,
                          actorId: session?.id || 'admin',
                        });
                        setSaveNotice(`Updated ${updated.code} to v${updated.version}`);
                        await onDataChanged();
                      }}
                      className="min-h-[40px] px-3 rounded-lg bg-[#145A32] text-white text-xs font-bold cursor-pointer"
                    >
                      Save Rule
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          {saveNotice && <p className="text-xs font-bold text-[#145A32]">{saveNotice}</p>}
        </div>
      </div>
    );
  }

  if (activeModule === 'adm_programme') {
    const cats = ['pregnancy', 'newborn', 'tb', 'general'];
    return (
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-4">
        <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.adm_programme')}</h2>
        <p className="text-xs text-[#718078]">{t(lang, 'incentiveDisclaimer')}</p>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => {
            const active = eligibleCats.includes(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() =>
                  setEligibleCats((prev) =>
                    prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
                  )
                }
                className={`min-h-[44px] px-4 rounded-xl text-xs font-bold border cursor-pointer ${
                  active ? 'bg-[#145A32] border-[#145A32] text-white' : 'bg-white border-[#DCE5DF] text-[#17251D]'
                }`}
              >
                {t(lang, `categories.${c}`)}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={async () => {
            await setSetting('incentive_eligible_categories', eligibleCats);
            await onDataChanged();
            setSaveNotice('Programme configuration saved.');
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#145A32] text-white text-xs font-bold cursor-pointer"
        >
          Save Configuration
        </button>
        {saveNotice && <p className="text-xs font-bold text-[#145A32]">{saveNotice}</p>}
      </div>
    );
  }

  if (activeModule === 'adm_health') {
    const caps = checkSpeechCapabilities();
    return (
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#145A32]" />
          <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.adm_health')}</h2>
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
            <p className="text-[#718078]">Backend API</p>
            <p className="font-bold text-sm mt-1">
              {backendReachable ? 'Connected (FastAPI)' : 'Not Running (Local-First Mode)'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
            <p className="text-[#718078]">SpeechRecognition / Synthesis</p>
            <p className="font-bold text-sm mt-1">
              SR: {caps.hasSpeechRecognition ? 'Supported' : 'Unavailable'} • TTS: {caps.hasSynthesis ? 'Supported' : 'Unavailable'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
            <p className="text-[#718078]">IndexedDB Records</p>
            <p className="font-bold text-sm mt-1">
              Households: {households.length} • Visits: {visits.length} • Referrals: {referrals.length}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8]">
            <p className="text-[#718078]">Service Worker</p>
            <p className="font-bold text-sm mt-1">
              {typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? 'Supported' : 'Unavailable'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const displayedUsers =
    usersList.length > 0
      ? usersList.map((u) => ({
          id: u.id,
          fullName: u.full_name,
          username: u.username,
          role: u.role,
          district: u.district,
        }))
      : DEMO_PROFILES;

  return (
    <div className="space-y-4" data-testid="admin-users-panel">
      <div className="bg-white rounded-2xl border border-[#DCE5DF] overflow-hidden">
        <div className="p-5 border-b border-[#E2EAE5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#145A32]" />
            <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'modules.adm_users')}</h2>
          </div>
          {session?.authMode === 'backend_jwt' && (
            <button
              type="button"
              onClick={() => setShowCreateUser((v) => !v)}
              className="min-h-[40px] px-3 rounded-xl bg-[#145A32] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add User
            </button>
          )}
        </div>

        {showCreateUser && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/api/admin/users', { method: 'POST', body: newUser });
              const refreshed = await apiRequest('/api/admin/users');
              setUsersList(refreshed);
              setShowCreateUser(false);
              setNewUser({
                username: '',
                full_name: '',
                password: '',
                role_name: 'worker',
                district: 'Madurai Block',
                village: 'Sundarpatti',
              });
            }}
            className="p-4 bg-[#F6F8F6] border-b border-[#E2EAE5] grid sm:grid-cols-3 gap-2 text-xs"
          >
            <input
              type="text"
              required
              placeholder="Username"
              value={newUser.username}
              onChange={(e) => setNewUser((p) => ({ ...p, username: e.target.value }))}
              className="h-10 rounded-lg border border-[#DCE5DF] px-2.5 bg-white"
            />
            <input
              type="text"
              required
              placeholder="Full Name"
              value={newUser.full_name}
              onChange={(e) => setNewUser((p) => ({ ...p, full_name: e.target.value }))}
              className="h-10 rounded-lg border border-[#DCE5DF] px-2.5 bg-white"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Password (min 8 chars)"
              value={newUser.password}
              onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
              className="h-10 rounded-lg border border-[#DCE5DF] px-2.5 bg-white"
            />
            <select
              value={newUser.role_name}
              onChange={(e) => setNewUser((p) => ({ ...p, role_name: e.target.value }))}
              className="h-10 rounded-lg border border-[#DCE5DF] px-2 bg-white"
            >
              <option value="worker">Worker</option>
              <option value="supervisor">Supervisor</option>
              <option value="admin">Admin</option>
            </select>
            <input
              type="text"
              required
              placeholder="District"
              value={newUser.district}
              onChange={(e) => setNewUser((p) => ({ ...p, district: e.target.value }))}
              className="h-10 rounded-lg border border-[#DCE5DF] px-2.5 bg-white"
            />
            <button type="submit" className="h-10 rounded-lg bg-[#145A32] text-white font-bold cursor-pointer">
              Create User
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8F6] border-b border-[#E2EAE5] text-[#718078] font-bold">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">District</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECE8]">
              {displayedUsers.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-bold text-[#17251D]">{u.fullName}</td>
                  <td className="px-4 py-3 font-mono">{u.username}</td>
                  <td className="px-4 py-3">{t(lang, `roles.${u.role}`)}</td>
                  <td className="px-4 py-3">{u.district}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
