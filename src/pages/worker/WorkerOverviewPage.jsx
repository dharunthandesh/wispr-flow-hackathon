import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  HelpCircle,
  Mic,
  MicOff,
  RefreshCw,
  Users,
  Volume2,
} from 'lucide-react';
import { t } from '../../i18n/translations.js';
import { checkSpeechCapabilities, startSpeechCapture } from '../../services/speechService.js';
import { parseConfirmationIntent } from '../../services/parserService.js';
import { detectQueryIntent, runVoiceQuery } from '../../services/queryService.js';
import { markReminderCompleted } from '../../services/storageService.js';

export default function WorkerOverviewPage({
  lang,
  session,
  households,
  visits,
  reminders,
  referrals,
  alerts,
  syncQueue,
  onSpeak,
  onListeningChange,
  onStartRecordWithTranscript,
  onNavigateModule,
  onDataChanged,
  hasSpokenWelcomeRef,
}) {
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState(null);
  const [queryResult, setQueryResult] = useState(null);
  const [listeningReminderId, setListeningReminderId] = useState(null);
  const captureRef = useRef(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayVisits = visits.filter(
    (v) => v.confirmed && (v.visitDate || v.createdAt || '').startsWith(todayIso)
  );
  const pendingReminders = reminders.filter((r) => r.status === 'pending');
  const todayPending = pendingReminders.filter((r) => r.dueDate <= todayIso);
  const unresolvedReferrals = referrals.filter((r) => r.status !== 'resolved');
  const activeHighRiskCount = unresolvedReferrals.length || alerts.filter((a) => a.status === 'active').length;
  const awaitingSyncCount = syncQueue.filter((s) => s.status !== 'synced').length;

  useEffect(() => {
    if (hasSpokenWelcomeRef.current) return;
    hasSpokenWelcomeRef.current = true;
    const firstRem = todayPending[0];
    const greeting = t(lang, 'greetingShort');
    if (firstRem) {
      onSpeak(`${greeting} ${firstRem.householdName} — ${firstRem.reason?.[lang] || ''}`);
    } else {
      onSpeak(greeting);
    }
  }, [lang, todayPending, onSpeak, hasSpokenWelcomeRef]);

  useEffect(() => () => captureRef.current?.stop(), []);

  const handleMainMicTap = () => {
    if (isListening) {
      captureRef.current?.stop();
      setIsListening(false);
      onListeningChange(false);
      return;
    }

    const caps = checkSpeechCapabilities();
    if (!caps.hasSpeechRecognition || !caps.isOnline) {
      onNavigateModule('voice');
      return;
    }

    setVoiceError(null);
    setLiveTranscript('');
    setIsListening(true);
    onListeningChange(true);

    captureRef.current = startSpeechCapture({
      language: lang,
      silenceTimeoutMs: 2000,
      onInterim: (txt) => setLiveTranscript(txt),
      onResult: ({ transcript, confidence }) => {
        setIsListening(false);
        onListeningChange(false);
        if (!transcript) {
          onNavigateModule('voice');
          return;
        }
        const intent = detectQueryIntent(transcript);
        if (intent) {
          const res = runVoiceQuery({
            question: transcript,
            forcedIntent: intent,
            lang,
            households,
            visits,
            reminders,
            alerts,
            referrals,
          });
          setQueryResult(res);
          onSpeak(res.spokenText);
        } else {
          onStartRecordWithTranscript({ transcript, confidence });
        }
      },
      onError: ({ code }) => {
        setIsListening(false);
        onListeningChange(false);
        setVoiceError(
          code === 'MIC_DENIED'
            ? t(lang, 'errors.micDenied')
            : code === 'NO_MIC'
            ? t(lang, 'errors.noMic')
            : t(lang, 'errors.speechError')
        );
      },
    });
  };

  const handleQuickQuestion = (intentKey, label) => {
    const res = runVoiceQuery({
      question: label,
      forcedIntent: intentKey,
      lang,
      households,
      visits,
      reminders,
      alerts,
      referrals,
    });
    setQueryResult(res);
    onSpeak(res.spokenText);
  };

  const handleCompleteReminder = async (remId) => {
    await markReminderCompleted(remId, session?.workerId || 'worker');
    onSpeak(t(lang, 'savedSuccessShort'));
    await onDataChanged();
  };

  const handleVoiceConfirmReminder = (rem) => {
    const caps = checkSpeechCapabilities();
    if (!caps.hasSpeechRecognition || !caps.isOnline) {
      handleCompleteReminder(rem.id);
      return;
    }
    setListeningReminderId(rem.id);
    setIsListening(true);
    onListeningChange(true);
    onSpeak(`${rem.householdName}. ${t(lang, 'confirmCardQuestion')}`);

    captureRef.current = startSpeechCapture({
      language: lang,
      silenceTimeoutMs: 2000,
      onResult: async ({ transcript }) => {
        setIsListening(false);
        setListeningReminderId(null);
        onListeningChange(false);
        if (parseConfirmationIntent(transcript) === 'yes') {
          await handleCompleteReminder(rem.id);
        }
      },
      onError: () => {
        setIsListening(false);
        setListeningReminderId(null);
        onListeningChange(false);
      },
    });
  };

  const quickIntents = [
    { key: 'pregnantDueThisWeek', label: t(lang, 'quickQuestionPrompts')[0] },
    { key: 'newbornsNeedVisit', label: t(lang, 'quickQuestionPrompts')[1] },
    { key: 'tbDoseDue', label: t(lang, 'quickQuestionPrompts')[2] },
    { key: 'pendingFollowups', label: t(lang, 'quickQuestionPrompts')[3] },
    { key: 'visitsThisMonth', label: t(lang, 'quickQuestionPrompts')[4] },
    { key: 'highRiskCases', label: t(lang, 'quickQuestionPrompts')[5] },
  ];

  const stats = [
    { label: t(lang, 'totalHouseholds'), value: households.length, icon: Users, color: 'text-[#145A32]', testId: 'stat-total-households' },
    { label: t(lang, 'visitsCompleted'), value: todayVisits.length, icon: CheckCircle2, color: 'text-[#1E7A49]', testId: 'stat-visits-completed' },
    { label: t(lang, 'pendingFollowups'), value: pendingReminders.length, icon: Clock, color: 'text-[#E59B28]', testId: 'stat-pending-followups' },
    { label: t(lang, 'highRiskCases'), value: activeHighRiskCount, icon: AlertTriangle, color: 'text-[#D93636]', testId: 'stat-high-risk' },
    { label: t(lang, 'awaitingSyncCount'), value: awaitingSyncCount, icon: RefreshCw, color: 'text-[#718078]', testId: 'stat-awaiting-sync' },
    { label: t(lang, 'modules.followups'), value: todayPending.length, icon: CalendarClock, color: 'text-[#145A32]', testId: 'stat-due-today' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Hero: Voice Assistant + Worker Context */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE5DF] p-5 flex flex-col items-center justify-center text-center">
          <p className="text-xs font-semibold text-[#718078] mb-1">
            {todayIso} • {session?.village || 'Sundarpatti'}
          </p>
          <p className="text-sm font-bold text-[#145A32] mb-4">
            {t(lang, 'greetingBanner')}
          </p>

          <button
            type="button"
            onClick={handleMainMicTap}
            data-testid="home-mic-btn"
            aria-label={isListening ? t(lang, 'tapMicToStop') : t(lang, 'tapMicToSpeak')}
            className={`w-32 h-32 rounded-full flex flex-col items-center justify-center text-white shadow-md transition-transform active:scale-95 cursor-pointer ${
              isListening
                ? 'bg-[#D93636] mic-listening-ring'
                : 'bg-[#145A32] hover:bg-[#1E7A49]'
            }`}
          >
            {isListening ? <MicOff className="w-10 h-10 mb-1" /> : <Mic className="w-10 h-10 mb-1" />}
            <span className="text-xs font-bold px-2">
              {isListening ? t(lang, 'listening') : t(lang, 'tapMicToSpeak')}
            </span>
          </button>

          <p className="text-xs text-[#718078] mt-3">
            {isListening ? t(lang, 'tapMicToStop') : t(lang, 'askQuestionHint')}
          </p>

          {liveTranscript && (
            <div className="w-full mt-3 p-3 rounded-xl bg-[#EAF5EE] text-[#145A32] text-left text-xs font-semibold">
              {liveTranscript}
            </div>
          )}

          {voiceError && (
            <div className="w-full mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[#92400E] text-xs font-semibold space-y-2">
              <p>{voiceError}</p>
              <button
                type="button"
                onClick={() => onNavigateModule('voice')}
                className="w-full min-h-[44px] rounded-lg bg-[#145A32] text-white font-bold cursor-pointer"
              >
                {t(lang, 'recoverTapMode')}
              </button>
            </div>
          )}
        </section>

        {/* Operational Summary Grid (Real IndexedDB Metrics) */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE5DF] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'todaysOverview')}</h2>
            <button
              type="button"
              onClick={() => onNavigateModule('voice')}
              className="text-xs font-bold text-[#145A32] hover:underline cursor-pointer"
            >
              {t(lang, 'modules.voice')} →
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {stats.map((st) => {
              const Icon = st.icon;
              return (
                <div
                  key={st.testId}
                  className="rounded-xl border border-[#E6ECE8] bg-[#F6F8F6] p-3.5"
                >
                  <div className={`flex items-center gap-1.5 text-xs font-semibold ${st.color}`}>
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{st.label}</span>
                  </div>
                  <p
                    data-testid={st.testId}
                    className={`text-2xl font-extrabold tabular-nums mt-1.5 ${st.color}`}
                  >
                    {st.value}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Main Content Grid: Today's Schedule + High-Risk / Quick Voice Queries */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Today's Reminders & Schedule */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#17251D]">{t(lang, 'todaysReminders')}</h2>
            <button
              type="button"
              onClick={() => onNavigateModule('followups')}
              className="text-xs font-bold text-[#145A32] hover:underline cursor-pointer"
            >
              {t(lang, 'modules.followups')} →
            </button>
          </div>

          {todayPending.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#F6F8F6] text-center text-sm text-[#718078]">
              {t(lang, 'noRemindersToday')}
            </div>
          ) : (
            <div className="space-y-3">
              {todayPending.map((rem) => (
                <div
                  key={rem.id}
                  data-testid={`reminder-${rem.householdId}`}
                  className="p-4 rounded-xl border border-[#E6ECE8] bg-[#F6F8F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-[#17251D]">
                        {rem.householdName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EAF5EE] text-[#145A32]">
                        {t(lang, `categories.${rem.category}`)}
                      </span>
                    </div>
                    <p className="text-xs text-[#718078] mt-1 font-medium">
                      {rem.reason?.[lang]}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCompleteReminder(rem.id)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t(lang, 'markDone')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVoiceConfirmReminder(rem)}
                      className={`min-h-[44px] px-3.5 rounded-xl border font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
                        listeningReminderId === rem.id
                          ? 'bg-[#D93636] border-[#D93636] text-white'
                          : 'bg-white border-[#145A32] text-[#145A32]'
                      }`}
                    >
                      <Mic className="w-4 h-4" />
                      <span>{t(lang, 'confirmByVoice')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* High-risk action banner if unresolved referrals exist */}
          {unresolvedReferrals.length > 0 && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#D93636]">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div>
                  <p className="text-sm font-bold">
                    {t(lang, 'highRiskCases')}: {unresolvedReferrals.length}
                  </p>
                  <p className="text-xs text-red-700">{t(lang, 'highRiskRecommendation')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateModule('referrals')}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#D93636] text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                {t(lang, 'modules.referrals')}
              </button>
            </div>
          )}
        </section>

        {/* Quick Voice Questions */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE5DF] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#145A32]" />
            <h2 className="text-base font-bold text-[#17251D]">
              {t(lang, 'quickQuestionsTitle')}
            </h2>
          </div>

          {queryResult && (
            <div
              data-testid="query-answer-card"
              className="bg-[#EAF5EE] border border-[#145A32] rounded-xl p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold text-[#145A32]">{queryResult.spokenText}</p>
                <button
                  type="button"
                  onClick={() => onSpeak(queryResult.spokenText)}
                  className="p-2 rounded-lg bg-white text-[#145A32] shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              {queryResult.households.length > 0 && (
                <div className="space-y-1.5">
                  {queryResult.households.map((hh) => (
                    <div
                      key={hh.id}
                      className="bg-white rounded-lg p-2.5 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold text-[#17251D]">{hh.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#EAF5EE] text-[#145A32] font-semibold">
                        {t(lang, `categories.${hh.category}`)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            {quickIntents.map((item) => (
              <button
                key={item.key}
                type="button"
                data-testid={`quick-q-${item.key}`}
                onClick={() => handleQuickQuestion(item.key, item.label)}
                className="w-full min-h-[48px] text-left bg-[#F6F8F6] hover:bg-[#EAF5EE] border border-[#E6ECE8] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#17251D] flex items-center justify-between gap-2 cursor-pointer"
              >
                <span>{item.label}</span>
                <Volume2 className="w-4 h-4 text-[#145A32] shrink-0" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
