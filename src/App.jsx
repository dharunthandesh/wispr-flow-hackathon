import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { t } from './i18n/translations.js';
import { ROLES, canAccessModule, getDefaultModuleForRole } from './models/domain.js';
import {
  STORES,
  ensureDemoSeeded,
  getAll,
  getPendingAudioList,
  getSetting,
} from './services/storageService.js';
import { processSyncQueue } from './services/syncService.js';
import { speak } from './services/speechService.js';
import { checkBackendHealth } from './services/apiClient.js';
import { getSavedSession, logoutSession } from './services/authService.js';

import LanguageSelector from './components/LanguageSelector.jsx';
import LoginScreen from './components/auth/LoginScreen.jsx';
import AppShell from './components/layout/AppShell.jsx';
import HighRiskAlertModal from './components/HighRiskAlertModal.jsx';
import RecordVisitFlow from './components/RecordVisitFlow.jsx';

import WorkerOverviewPage from './pages/worker/WorkerOverviewPage.jsx';
import HouseholdRegistryPage from './pages/worker/HouseholdRegistryPage.jsx';
import PatientProfilePage from './pages/worker/PatientProfilePage.jsx';
import VisitRecordsPage from './pages/worker/VisitRecordsPage.jsx';
import FollowUpManagementPage from './pages/worker/FollowUpManagementPage.jsx';
import HighRiskReferralsPage from './pages/worker/HighRiskReferralsPage.jsx';
import MonthlyReportsPage from './pages/worker/MonthlyReportsPage.jsx';
import SyncCentrePage from './pages/worker/SyncCentrePage.jsx';

import SupervisorWorkspace from './pages/supervisor/SupervisorWorkspace.jsx';
import AdminWorkspace from './pages/admin/AdminWorkspace.jsx';

const LANG_STORAGE_KEY = 'asha_udhavi_lang';

export default function App() {
  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'ta' || saved === 'hi' ? saved : null;
    } catch {
      return null;
    }
  });

  const [session, setSession] = useState(() => getSavedSession());
  const [activeModule, setActiveModule] = useState(() =>
    getDefaultModuleForRole(getSavedSession()?.role || ROLES.WORKER)
  );
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [backendReachable, setBackendReachable] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceUnavailableInfo, setVoiceUnavailableInfo] = useState(null);
  const [storageError, setStorageError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const [households, setHouseholds] = useState([]);
  const [visits, setVisits] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [riskRules, setRiskRules] = useState([]);
  const [syncQueue, setSyncQueue] = useState([]);
  const [syncEvents, setSyncEvents] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [pendingAudioList, setPendingAudioList] = useState([]);
  const [incentiveEligibleCategories, setIncentiveEligibleCategories] = useState(null);

  const [initialTranscriptPayload, setInitialTranscriptPayload] = useState(null);
  const [preselectedHousehold, setPreselectedHousehold] = useState(null);
  const [profileHousehold, setProfileHousehold] = useState(null);
  const [pendingAudioToTranscribe, setPendingAudioToTranscribe] = useState(null);
  const [highRiskAlertData, setHighRiskAlertData] = useState(null);

  const hasSpokenWelcomeRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      await ensureDemoSeeded();
      const [hh, vs, rems, refs, al, wrks, rules, sq, sevs, audits, pa, incCats] = await Promise.all([
        getAll(STORES.HOUSEHOLDS),
        getAll(STORES.VISITS),
        getAll(STORES.REMINDERS),
        getAll(STORES.REFERRALS),
        getAll(STORES.ALERTS),
        getAll(STORES.WORKERS),
        getAll(STORES.RISK_RULES),
        getAll(STORES.SYNC_QUEUE),
        getAll(STORES.SYNC_EVENTS),
        getAll(STORES.AUDIT_LOGS),
        getPendingAudioList(),
        getSetting('incentive_eligible_categories', null),
      ]);
      if (!mountedRef.current) return;
      setHouseholds(hh);
      setVisits(vs);
      setReminders(rems);
      setReferrals(refs);
      setAlerts(al);
      setWorkers(wrks);
      setRiskRules(rules);
      setSyncQueue(sq);
      setSyncEvents(sevs);
      setAuditLogs(audits);
      setPendingAudioList(pa);
      setIncentiveEligibleCategories(incCats);
      setStorageError(null);
    } catch {
      if (mountedRef.current) setStorageError('STORAGE_ERROR');
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, []);

  const triggerSync = useCallback(async () => {
    const res = await processSyncQueue({ isOnline });
    await loadAllData();
    return res;
  }, [isOnline, loadAllData]);

  useEffect(() => {
    loadAllData();
    checkBackendHealth().then((h) => setBackendReachable(h.reachable));
  }, [loadAllData]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      processSyncQueue({ isOnline: true }).then(() => loadAllData());
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [loadAllData]);

  const handleSpeak = useCallback(
    async (text) => {
      if (!lang || !text) return;
      setIsSpeaking(true);
      const res = await speak(text, lang);
      setIsSpeaking(false);
      if (!res.played && res.reason === 'VOICE_UNAVAILABLE') {
        setVoiceUnavailableInfo({ text, locale: res.locale });
      }
    },
    [lang]
  );

  const handleSelectLanguage = (selectedLang) => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, selectedLang);
    } catch {
      // Ignore quota errors
    }
    hasSpokenWelcomeRef.current = false;
    setVoiceUnavailableInfo(null);
    setLang(selectedLang);
  };

  const handleToggleLanguage = () => {
    handleSelectLanguage(lang === 'ta' ? 'hi' : 'ta');
  };

  const handleNavigate = (moduleId) => {
    const role = session?.role || ROLES.WORKER;
    if (!canAccessModule(role, moduleId)) return;
    if (moduleId !== 'voice') {
      setPreselectedHousehold(null);
      setPendingAudioToTranscribe(null);
      setInitialTranscriptPayload(null);
    }
    setActiveModule(moduleId);
  };

  if (!lang) {
    return <LanguageSelector onSelectLanguage={handleSelectLanguage} />;
  }

  if (!session) {
    return (
      <LoginScreen
        lang={lang}
        onToggleLanguage={handleToggleLanguage}
        backendReachable={backendReachable}
        onAuthenticated={async (newSession) => {
          setSession(newSession);
          setActiveModule(getDefaultModuleForRole(newSession.role));
          if (newSession.authMode === 'backend_jwt' && isOnline) {
            await processSyncQueue({ isOnline: true });
            await loadAllData();
          }
        }}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F6F8F6] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <RefreshCw className="w-9 h-9 text-[#145A32] animate-spin mx-auto" />
          <p className="text-base font-bold text-[#145A32]">{t(lang, 'appName')}</p>
        </div>
      </div>
    );
  }

  const pendingSyncCount = syncQueue.filter((i) => i.status !== 'synced').length;
  const unresolvedReferralsCount = referrals.filter((r) => r.status !== 'resolved').length;
  const role = session.role || ROLES.WORKER;

  return (
    <AppShell
      lang={lang}
      session={session}
      activeModule={activeModule}
      onNavigate={handleNavigate}
      onToggleLanguage={handleToggleLanguage}
      onSignOut={async () => {
        await logoutSession();
        setSession(null);
      }}
      isOnline={isOnline}
      isListening={isListening}
      isSpeaking={isSpeaking}
      pendingSyncCount={pendingSyncCount}
      notificationsCount={unresolvedReferralsCount}
      voiceUnavailableInfo={voiceUnavailableInfo}
      onDismissVoiceBanner={() => setVoiceUnavailableInfo(null)}
    >
      {storageError && (
        <div className="mb-4 p-4 rounded-xl bg-red-50 border border-[#D93636] text-[#D93636] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-xs">
            <AlertCircle className="w-5 h-5" />
            <span>{t(lang, 'errors.storageError')}</span>
          </div>
          <button
            type="button"
            onClick={loadAllData}
            className="px-3 py-1.5 rounded-lg bg-[#D93636] text-white text-xs font-bold cursor-pointer"
          >
            {t(lang, 'recoverRetry')}
          </button>
        </div>
      )}

      {/* WORKER MODULES */}
      {role === ROLES.WORKER && (
        <>
          {activeModule === 'overview' && (
            <WorkerOverviewPage
              lang={lang}
              session={session}
              households={households}
              visits={visits}
              reminders={reminders}
              referrals={referrals}
              alerts={alerts}
              syncQueue={syncQueue}
              onSpeak={handleSpeak}
              onListeningChange={setIsListening}
              onStartRecordWithTranscript={(payload) => {
                setInitialTranscriptPayload(payload);
                setPreselectedHousehold(null);
                setPendingAudioToTranscribe(null);
                setActiveModule('voice');
              }}
              onNavigateModule={handleNavigate}
              onDataChanged={loadAllData}
              hasSpokenWelcomeRef={hasSpokenWelcomeRef}
            />
          )}

          {activeModule === 'voice' && (
            <RecordVisitFlow
              lang={lang}
              households={households}
              riskRules={riskRules}
              workerId={session.workerId || 'wrk-anitha'}
              initialTranscriptPayload={initialTranscriptPayload}
              preselectedHousehold={preselectedHousehold}
              pendingAudioToTranscribe={pendingAudioToTranscribe}
              isOnline={isOnline}
              onClearInitialPayloads={() => setInitialTranscriptPayload(null)}
              onSpeak={handleSpeak}
              onListeningChange={setIsListening}
              onSavedSuccess={loadAllData}
              onHighRiskAlert={(alert) => setHighRiskAlertData(alert)}
              onSyncNeeded={triggerSync}
            />
          )}

          {activeModule === 'households' && (
            <HouseholdRegistryPage
              lang={lang}
              session={session}
              households={households}
              alerts={alerts}
              referrals={referrals}
              pendingAudioList={pendingAudioList}
              onSelectHouseholdForVisit={(hh) => {
                setPreselectedHousehold(hh);
                setInitialTranscriptPayload(null);
                setPendingAudioToTranscribe(null);
                setActiveModule('voice');
              }}
              onViewProfile={(hh) => {
                setProfileHousehold(hh);
                setActiveModule('profile');
              }}
              onTranscribePendingAudio={(audioItem) => {
                setPendingAudioToTranscribe(audioItem);
                setPreselectedHousehold(null);
                setInitialTranscriptPayload(null);
                setActiveModule('voice');
              }}
              onDataChanged={loadAllData}
              onSyncNeeded={triggerSync}
              onListeningChange={setIsListening}
            />
          )}

          {activeModule === 'profile' && (
            <PatientProfilePage
              lang={lang}
              session={session}
              household={profileHousehold}
              households={households}
              visits={visits}
              referrals={referrals}
              onSelectHousehold={(hh) => setProfileHousehold(hh)}
              onRecordVisit={(hh) => {
                setPreselectedHousehold(hh);
                setActiveModule('voice');
              }}
              onDataChanged={loadAllData}
              onSyncNeeded={triggerSync}
              onBack={() => setActiveModule('households')}
            />
          )}

          {activeModule === 'visits' && <VisitRecordsPage lang={lang} visits={visits} />}

          {activeModule === 'followups' && (
            <FollowUpManagementPage
              lang={lang}
              reminders={reminders}
              households={households}
              onRecordForHousehold={(hh) => {
                setPreselectedHousehold(hh);
                setActiveModule('voice');
              }}
              onDataChanged={loadAllData}
              onSyncNeeded={triggerSync}
              onSpeak={handleSpeak}
            />
          )}

          {activeModule === 'referrals' && (
            <HighRiskReferralsPage
              lang={lang}
              session={session}
              referrals={referrals}
              onDataChanged={loadAllData}
              onSyncNeeded={triggerSync}
            />
          )}

          {activeModule === 'reports' && (
            <MonthlyReportsPage
              lang={lang}
              visits={visits}
              reminders={reminders}
              referrals={referrals}
              alerts={alerts}
              syncQueue={syncQueue}
              pendingAudioList={pendingAudioList}
              incentiveEligibleCategories={incentiveEligibleCategories}
              onDataChanged={loadAllData}
              allowDemoControls={true}
            />
          )}

          {activeModule === 'sync' && (
            <SyncCentrePage
              lang={lang}
              syncQueue={syncQueue}
              syncEvents={syncEvents}
              isOnline={isOnline}
              onTriggerSync={triggerSync}
              onDataChanged={loadAllData}
            />
          )}
        </>
      )}

      {/* SUPERVISOR MODULES */}
      {(role === ROLES.SUPERVISOR || (role === ROLES.ADMIN && activeModule.startsWith('sup_'))) && (
        <SupervisorWorkspace
          lang={lang}
          session={session}
          activeModule={activeModule}
          workers={workers}
          households={households}
          visits={visits}
          reminders={reminders}
          referrals={referrals}
          syncQueue={syncQueue}
          syncEvents={syncEvents}
          pendingAudioList={pendingAudioList}
          auditLogs={auditLogs}
          incentiveEligibleCategories={incentiveEligibleCategories}
          onDataChanged={loadAllData}
          onSyncNeeded={triggerSync}
        />
      )}

      {/* ADMIN MODULES */}
      {role === ROLES.ADMIN && activeModule.startsWith('adm_') && (
        <AdminWorkspace
          lang={lang}
          session={session}
          activeModule={activeModule}
          riskRules={riskRules}
          households={households}
          visits={visits}
          referrals={referrals}
          syncQueue={syncQueue}
          syncEvents={syncEvents}
          isOnline={isOnline}
          backendReachable={backendReachable}
          onTriggerSync={triggerSync}
          onDataChanged={loadAllData}
        />
      )}

      <HighRiskAlertModal
        lang={lang}
        alertData={highRiskAlertData}
        onSpeak={handleSpeak}
        onClose={() => {
          setHighRiskAlertData(null);
          setActiveModule(role === ROLES.WORKER ? 'overview' : 'sup_dashboard');
        }}
      />
    </AppShell>
  );
}
