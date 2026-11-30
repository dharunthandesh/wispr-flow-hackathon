import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Volume2,
  AudioLines,
  Hand,
  X,
} from 'lucide-react';
import { t } from '../i18n/translations.js';
import {
  checkSpeechCapabilities,
  startSpeechCapture,
  startMediaAudioRecorder,
} from '../services/speechService.js';
import {
  parseVisitTranscript,
  parseConfirmationIntent,
  parseCorrectionTarget,
} from '../services/parserService.js';
import { matchHousehold } from '../services/patientMatcher.js';
import {
  assessTranscriptConfidence,
  validateVisitRecord,
} from '../services/validationService.js';
import { evaluateHealthRisk } from '../services/riskEngine.js';
import {
  saveConfirmedVisit,
  savePendingAudio,
  deletePendingAudio,
} from '../services/storageService.js';

const BP_PRESETS = [
  [110, 70],
  [120, 80],
  [130, 80],
  [140, 90],
  [150, 100],
  [160, 110],
];

export default function RecordVisitFlow({
  lang,
  households,
  riskRules,
  workerId = 'wrk-anitha',
  initialTranscriptPayload,
  preselectedHousehold,
  pendingAudioToTranscribe,
  isOnline,
  onClearInitialPayloads,
  onSpeak,
  onListeningChange,
  onSavedSuccess,
  onHighRiskAlert,
  onSyncNeeded,
}) {
  const [phase, setPhase] = useState('record');
  const [isListening, setIsListening] = useState(false);
  const [isAudioRecording, setIsAudioRecording] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [errorBanner, setErrorBanner] = useState(null);
  const [failureCount, setFailureCount] = useState(0);

  const [ambiguousCandidates, setAmbiguousCandidates] = useState([]);
  const [validationState, setValidationState] = useState(null);
  const [correctionField, setCorrectionField] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState(false);

  const [draft, setDraft] = useState({
    householdId: null,
    patient: null,
    category: 'general',
    pregnancy_month: null,
    bp_systolic: null,
    bp_diastolic: null,
    symptoms: [],
    iron_tablet: null,
    baby_feeding: null,
    tb_missed_doses: null,
    fever_days: null,
    follow_up_days: 7,
  });

  const captureRef = useRef(null);
  const mediaRecRef = useRef(null);
  const cancelledRef = useRef(false);
  const caps = checkSpeechCapabilities();

  useEffect(() => {
    if (!isListening && !isAudioRecording) {
      setDurationSec(0);
      return;
    }
    const timer = setInterval(() => setDurationSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isListening, isAudioRecording]);

  useEffect(() => {
    return () => {
      captureRef.current?.stop();
      mediaRecRef.current?.stop();
      onListeningChange(false);
    };
  }, [onListeningChange]);

  useEffect(() => {
    if (initialTranscriptPayload?.transcript) {
      processSpokenTranscript(
        initialTranscriptPayload.transcript,
        initialTranscriptPayload.confidence
      );
      onClearInitialPayloads?.();
    } else if (preselectedHousehold) {
      setDraft((prev) => ({
        ...prev,
        householdId: preselectedHousehold.id,
        patient: preselectedHousehold.name,
        category: preselectedHousehold.category,
      }));
      setPhase('record');
      onSpeak(t(lang, 'stepPromptSpeak'));
    } else if (pendingAudioToTranscribe) {
      setPhase('tap_fallback');
    } else {
      onSpeak(t(lang, 'stepPromptSpeak'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buildConfirmationSummaryText = (rec) => {
    const parts = [rec.patient || '', t(lang, `categories.${rec.category}`)];
    if (rec.category === 'pregnancy' && rec.pregnancy_month) {
      parts.push(`${rec.pregnancy_month} ${t(lang, 'monthsUnit')}`);
    }
    if (rec.bp_systolic && rec.bp_diastolic) {
      parts.push(`BP ${rec.bp_systolic}/${rec.bp_diastolic}`);
    }
    if (rec.symptoms?.length) {
      parts.push(rec.symptoms.map((s) => t(lang, `symptomLabels.${s}`)).join(', '));
    }
    if (rec.category === 'pregnancy' && rec.iron_tablet) {
      parts.push(rec.iron_tablet === 'taken' ? t(lang, 'ironTaken') : t(lang, 'ironNotTaken'));
    }
    if (rec.category === 'newborn' && rec.baby_feeding) {
      parts.push(
        rec.baby_feeding === 'normal' ? t(lang, 'feedingNormal') : t(lang, 'feedingNotFeeding')
      );
    }
    if (rec.category === 'tb' && rec.tb_missed_doses !== null && rec.tb_missed_doses !== undefined) {
      parts.push(`${rec.tb_missed_doses} ${t(lang, 'daysUnit')}`);
    }
    return parts.filter(Boolean).join('. ');
  };

  const evaluateDraftAndRoute = (nextDraft) => {
    const validation = validateVisitRecord(nextDraft);
    setValidationState(validation);

    if (validation.hasFieldErrors) {
      const err = validation.errors[0];
      if (err.code === 'INVALID_BP') {
        setErrorBanner(t(lang, 'invalidBpMsg'));
        onSpeak(t(lang, 'invalidBpMsg'));
      } else if (err.code === 'INVALID_PREGNANCY_MONTH') {
        setErrorBanner(t(lang, 'invalidPregnancyMonthMsg'));
        onSpeak(t(lang, 'invalidPregnancyMonthMsg'));
      }
      setPhase('invalid_field');
      return;
    }

    if (validation.nextMissingField) {
      if (validation.nextMissingField === 'patient') {
        setPhase('unknown_household');
        onSpeak(t(lang, 'unknownHouseholdSpeak'));
        return;
      }
      const promptMap = {
        bp: 'askBpPrompt',
        pregnancy_month: 'askPregnancyMonthPrompt',
        baby_feeding: 'askBabyFeedingPrompt',
        tb_missed_doses: 'askTbMissedPrompt',
      };
      onSpeak(t(lang, promptMap[validation.nextMissingField] || 'missingFieldTitle'));
      setPhase('missing_field');
      return;
    }

    setErrorBanner(null);
    setPhase('confirm');
    const summary = buildConfirmationSummaryText(nextDraft);
    onSpeak(`${summary}. ${t(lang, 'confirmSpokenSuffix')}`);
  };

  const mergeParsedIntoDraft = (base, parsed, hh) => {
    const resolvedCategory = parsed.category || hh?.category || base.category || 'general';
    return {
      ...base,
      householdId: hh ? hh.id : base.householdId,
      patient: hh ? hh.name : base.patient,
      category: resolvedCategory,
      pregnancy_month: parsed.pregnancy_month ?? base.pregnancy_month,
      bp_systolic: parsed.bp_systolic ?? base.bp_systolic,
      bp_diastolic: parsed.bp_diastolic ?? base.bp_diastolic,
      symptoms:
        parsed.symptoms.length > 0
          ? parsed.symptoms
          : parsed.hasExplicitNoSymptoms
          ? []
          : base.symptoms,
      iron_tablet: parsed.iron_tablet ?? base.iron_tablet,
      baby_feeding: parsed.baby_feeding ?? base.baby_feeding,
      tb_missed_doses: parsed.tb_missed_doses ?? base.tb_missed_doses,
      fever_days: parsed.fever_days ?? base.fever_days,
      follow_up_days: parsed.follow_up_days ?? base.follow_up_days ?? 7,
    };
  };

  const processSpokenTranscript = (transcript, confidence) => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }

    const confCheck = assessTranscriptConfidence(transcript, confidence);
    if (!confCheck.ok) {
      const nextFailures = failureCount + 1;
      setFailureCount(nextFailures);
      setErrorBanner(t(lang, 'repeatPromptTitle'));
      onSpeak(t(lang, 'repeatPromptSpeak'));
      if (nextFailures >= 2) {
        setPhase('tap_fallback');
      }
      return;
    }

    const parsed = parseVisitTranscript(transcript, households);

    // Flag unsupported speech clearly instead of silently producing incorrect medical records
    if (parsed.isUnsupportedSpeech && !preselectedHousehold) {
      const nextFailures = failureCount + 1;
      setFailureCount(nextFailures);
      setErrorBanner(t(lang, 'unsupportedSpeechBanner'));
      onSpeak(t(lang, 'repeatPromptSpeak'));
      if (nextFailures >= 2) {
        setPhase('tap_fallback');
      }
      return;
    }

    let matchedHh = preselectedHousehold || null;
    if (!matchedHh) {
      const matchInput = parsed.matchedHouseholdToken ? parsed.patientHint : transcript;
      const match = matchHousehold(matchInput, households);
      if (match.status === 'ambiguous') {
        setAmbiguousCandidates(match.candidates);
        setDraft((prev) => mergeParsedIntoDraft(prev, parsed, null));
        setPhase('ambiguous');
        return;
      }
      if (match.status === 'unknown') {
        setDraft((prev) => mergeParsedIntoDraft(prev, parsed, null));
        setPhase('unknown_household');
        onSpeak(t(lang, 'unknownHouseholdSpeak'));
        return;
      }
      matchedHh = match.household;
    }

    const updatedDraft = mergeParsedIntoDraft(draft, parsed, matchedHh);
    setDraft(updatedDraft);
    evaluateDraftAndRoute(updatedDraft);
  };

  const cancelCapture = () => {
    cancelledRef.current = true;
    captureRef.current?.stop();
    mediaRecRef.current?.stop();
    setIsListening(false);
    setIsAudioRecording(false);
    setLiveTranscript('');
    onListeningChange(false);
  };

  const startVoiceVisitCapture = () => {
    if (isListening) {
      cancelledRef.current = false;
      captureRef.current?.stop();
      setIsListening(false);
      onListeningChange(false);
      return;
    }

    if (!caps.hasSpeechRecognition || !caps.isOnline) {
      setErrorBanner(
        !caps.isOnline
          ? t(lang, 'recognitionOfflineWarning')
          : t(lang, 'errors.speechUnavailable')
      );
      return;
    }

    cancelledRef.current = false;
    setErrorBanner(null);
    setLiveTranscript('');
    setIsListening(true);
    onListeningChange(true);

    captureRef.current = startSpeechCapture({
      language: lang,
      silenceTimeoutMs: 2000,
      onInterim: (txt) => setLiveTranscript(txt),
      onAudioLevel: (lvl) => setAudioLevel(lvl),
      onResult: ({ transcript, confidence }) => {
        setIsListening(false);
        setAudioLevel(0);
        onListeningChange(false);
        processSpokenTranscript(transcript, confidence);
      },
      onError: ({ code }) => {
        setIsListening(false);
        setAudioLevel(0);
        onListeningChange(false);
        if (code === 'MIC_DENIED') {
          setErrorBanner(t(lang, 'errors.micDenied'));
          setPhase('tap_fallback');
        } else if (code === 'NO_MIC') {
          setErrorBanner(t(lang, 'errors.noMic'));
          setPhase('tap_fallback');
        } else if (code === 'NETWORK_ERROR') {
          setErrorBanner(t(lang, 'errors.networkDisconnected'));
        } else {
          const nextFailures = failureCount + 1;
          setFailureCount(nextFailures);
          setErrorBanner(t(lang, 'errors.speechError'));
          if (nextFailures >= 2) {
            setPhase('tap_fallback');
          }
        }
      },
    });
  };

  const handleFallbackAudioToggle = () => {
    if (isAudioRecording) {
      mediaRecRef.current?.stop();
      setIsAudioRecording(false);
      onListeningChange(false);
      return;
    }
    setErrorBanner(null);
    setIsAudioRecording(true);
    onListeningChange(true);
    mediaRecRef.current = startMediaAudioRecorder({
      onComplete: async ({ audioDataUrl, mimeType, durationMs }) => {
        setIsAudioRecording(false);
        onListeningChange(false);
        await savePendingAudio({ audioDataUrl, mimeType, durationMs, language: lang });
        setPhase('pending_audio_saved');
        await onSavedSuccess?.();
      },
      onError: ({ code }) => {
        setIsAudioRecording(false);
        onListeningChange(false);
        setErrorBanner(
          code === 'MIC_DENIED' ? t(lang, 'errors.micDenied') : t(lang, 'errors.noMic')
        );
        setPhase('tap_fallback');
      },
    });
  };

  const handleVoiceConfirmation = () => {
    if (!caps.hasSpeechRecognition || !caps.isOnline) return;
    setIsListening(true);
    onListeningChange(true);
    captureRef.current = startSpeechCapture({
      language: lang,
      silenceTimeoutMs: 2000,
      onInterim: (txt) => setLiveTranscript(txt),
      onResult: ({ transcript }) => {
        setIsListening(false);
        onListeningChange(false);
        const intent = parseConfirmationIntent(transcript);
        if (intent === 'yes') {
          handleConfirmAndSave();
        } else if (intent === 'no') {
          handleRejectConfirmation();
        } else {
          onSpeak(t(lang, 'confirmCardQuestion'));
        }
      },
      onError: () => {
        setIsListening(false);
        onListeningChange(false);
      },
    });
  };

  const handleRejectConfirmation = () => {
    setPhase('correct_choose_field');
    onSpeak(t(lang, 'whichFieldCorrectSpeak'));
  };

  const handleVoiceCorrectionFieldChoice = () => {
    if (!caps.hasSpeechRecognition || !caps.isOnline) return;
    setIsListening(true);
    onListeningChange(true);
    captureRef.current = startSpeechCapture({
      language: lang,
      silenceTimeoutMs: 2000,
      onResult: ({ transcript }) => {
        setIsListening(false);
        onListeningChange(false);
        const { field, parsed } = parseCorrectionTarget(transcript, households);
        if (!field) {
          onSpeak(t(lang, 'whichFieldCorrectSpeak'));
          return;
        }
        applySingleFieldCorrection(field, parsed);
      },
      onError: () => {
        setIsListening(false);
        onListeningChange(false);
      },
    });
  };

  const applySingleFieldCorrection = (field, parsed) => {
    const next = { ...draft };
    let changed = false;

    if (field === 'bp' && parsed.bp_systolic && parsed.bp_diastolic) {
      next.bp_systolic = parsed.bp_systolic;
      next.bp_diastolic = parsed.bp_diastolic;
      changed = true;
    } else if (field === 'pregnancy_month' && parsed.pregnancy_month !== null) {
      next.pregnancy_month = parsed.pregnancy_month;
      changed = true;
    } else if (field === 'iron_tablet' && parsed.iron_tablet) {
      next.iron_tablet = parsed.iron_tablet;
      changed = true;
    } else if (field === 'baby_feeding' && parsed.baby_feeding) {
      next.baby_feeding = parsed.baby_feeding;
      changed = true;
    } else if (field === 'tb_missed_doses' && parsed.tb_missed_doses !== null) {
      next.tb_missed_doses = parsed.tb_missed_doses;
      changed = true;
    } else if (
      field === 'symptoms' &&
      (parsed.symptoms.length > 0 || parsed.hasExplicitNoSymptoms)
    ) {
      next.symptoms = parsed.hasExplicitNoSymptoms ? [] : parsed.symptoms;
      changed = true;
    }

    if (changed) {
      setDraft(next);
      evaluateDraftAndRoute(next);
    } else {
      setCorrectionField(field);
      setPhase('correct_field_value');
      onSpeak(t(lang, 'speakCorrectionPrompt'));
    }
  };

  const handleConfirmAndSave = async () => {
    try {
      const confirmedRecord = { ...draft, confirmed: true };
      const riskEvaluation = evaluateHealthRisk(confirmedRecord, riskRules);
      const result = await saveConfirmedVisit({
        record: confirmedRecord,
        riskEvaluation,
        isOnline,
        workerId,
      });

      if (result.duplicate) {
        setDuplicateWarning(true);
        setPhase('saved');
        return;
      }

      if (pendingAudioToTranscribe?.id) {
        await deletePendingAudio(pendingAudioToTranscribe.id);
      }

      setDuplicateWarning(false);
      await onSavedSuccess?.();
      await onSyncNeeded?.();

      if (riskEvaluation.isHighRisk) {
        onHighRiskAlert({
          patient: confirmedRecord.patient,
          category: confirmedRecord.category,
          triggers: riskEvaluation.triggers,
        });
      } else {
        onSpeak(t(lang, 'savedSuccessShort'));
      }
      setPhase('saved');
    } catch {
      setErrorBanner(t(lang, 'errors.storageError'));
    }
  };

  const selectHousehold = (hh) => {
    const next = {
      ...draft,
      householdId: hh.id,
      patient: hh.name,
      category: draft.category === 'general' && hh.category ? hh.category : draft.category,
    };
    setDraft(next);
    evaluateDraftAndRoute(next);
  };

  const resetFlow = () => {
    setDraft({
      householdId: null,
      patient: null,
      category: 'general',
      pregnancy_month: null,
      bp_systolic: null,
      bp_diastolic: null,
      symptoms: [],
      iron_tablet: null,
      baby_feeding: null,
      tb_missed_doses: null,
      fever_days: null,
      follow_up_days: 7,
    });
    setLiveTranscript('');
    setErrorBanner(null);
    setFailureCount(0);
    setDuplicateWarning(false);
    setCorrectionField(null);
    setPhase('record');
  };

  const renderFieldValueControls = (targetField) => {
    if (targetField === 'bp') {
      return (
        <div className="space-y-3">
          <p className="text-sm font-bold text-[#17251D]">{t(lang, 'askBpPrompt')}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {BP_PRESETS.map(([sys, dia]) => (
              <button
                key={`${sys}/${dia}`}
                type="button"
                data-testid={`bp-preset-${sys}-${dia}`}
                onClick={() => {
                  const next = { ...draft, bp_systolic: sys, bp_diastolic: dia };
                  setDraft(next);
                  evaluateDraftAndRoute(next);
                }}
                className="min-h-[52px] rounded-xl bg-[#F6F8F6] hover:bg-[#EAF5EE] border border-[#145A32] font-bold text-base text-[#145A32] cursor-pointer"
              >
                {sys}/{dia}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (targetField === 'pregnancy_month') {
      return (
        <div className="space-y-3">
          <p className="text-sm font-bold text-[#17251D]">{t(lang, 'askPregnancyMonthPrompt')}</p>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  const next = { ...draft, category: 'pregnancy', pregnancy_month: m };
                  setDraft(next);
                  evaluateDraftAndRoute(next);
                }}
                className="min-h-[52px] rounded-xl bg-[#F6F8F6] hover:bg-[#EAF5EE] border border-[#145A32] font-bold text-base text-[#145A32] cursor-pointer"
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (targetField === 'iron_tablet') {
      return (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              const next = { ...draft, iron_tablet: 'taken' };
              setDraft(next);
              evaluateDraftAndRoute(next);
            }}
            className="min-h-[52px] rounded-xl bg-[#EAF5EE] border border-[#145A32] font-bold text-[#145A32] cursor-pointer"
          >
            {t(lang, 'ironTaken')}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = { ...draft, iron_tablet: 'not_taken' };
              setDraft(next);
              evaluateDraftAndRoute(next);
            }}
            className="min-h-[52px] rounded-xl bg-amber-50 border border-[#E59B28] font-bold text-[#92400E] cursor-pointer"
          >
            {t(lang, 'ironNotTaken')}
          </button>
        </div>
      );
    }

    if (targetField === 'baby_feeding') {
      return (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              const next = { ...draft, category: 'newborn', baby_feeding: 'normal' };
              setDraft(next);
              evaluateDraftAndRoute(next);
            }}
            className="min-h-[52px] rounded-xl bg-[#EAF5EE] border border-[#145A32] font-bold text-[#145A32] cursor-pointer"
          >
            {t(lang, 'feedingNormal')}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = { ...draft, category: 'newborn', baby_feeding: 'not_feeding' };
              setDraft(next);
              evaluateDraftAndRoute(next);
            }}
            className="min-h-[52px] rounded-xl bg-red-50 border border-[#D93636] font-bold text-[#D93636] cursor-pointer"
          >
            {t(lang, 'feedingNotFeeding')}
          </button>
        </div>
      );
    }

    if (targetField === 'tb_missed_doses') {
      return (
        <div className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                const next = { ...draft, category: 'tb', tb_missed_doses: d };
                setDraft(next);
                evaluateDraftAndRoute(next);
              }}
              className="min-h-[52px] rounded-xl bg-[#F6F8F6] hover:bg-[#EAF5EE] border border-[#145A32] font-bold text-base text-[#145A32] cursor-pointer"
            >
              {d}
            </button>
          ))}
        </div>
      );
    }

    if (targetField === 'symptoms') {
      const symKeys = ['none', 'headache', 'fever', 'bleeding', 'fits', 'swelling'];
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {symKeys.map((sk) => (
            <button
              key={sk}
              type="button"
              onClick={() => {
                const next = { ...draft, symptoms: sk === 'none' ? [] : [sk] };
                setDraft(next);
                evaluateDraftAndRoute(next);
              }}
              className="min-h-[52px] rounded-xl bg-[#F6F8F6] hover:bg-[#EAF5EE] border border-[#145A32] font-bold text-xs text-[#145A32] cursor-pointer"
            >
              {t(lang, `symptomLabels.${sk}`)}
            </button>
          ))}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-[#DCE5DF] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#145A32]">{t(lang, 'recordTitle')}</h2>
          {draft.patient && (
            <span className="px-3 py-1 rounded-full bg-[#EAF5EE] text-[#145A32] text-xs font-bold">
              {draft.patient}
            </span>
          )}
        </div>

        {pendingAudioToTranscribe && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
            <p className="text-xs font-bold text-[#92400E]">{t(lang, 'pendingTranscriptBadge')}</p>
            <audio controls src={pendingAudioToTranscribe.audioDataUrl} className="w-full" />
            <p className="text-xs font-medium text-[#17251D]">{t(lang, 'manualTranscriptPrompt')}</p>
          </div>
        )}

        {errorBanner && (
          <div
            data-testid="record-error-banner"
            className="p-3.5 rounded-xl bg-amber-50 border-l-4 border-[#E59B28] text-[#92400E] text-xs font-bold flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorBanner}</span>
          </div>
        )}

        {phase === 'record' && (
          <div className="text-center space-y-4 py-2">
            <p className="text-sm font-semibold text-[#17251D]">{t(lang, 'stepPromptSpeak')}</p>

            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={startVoiceVisitCapture}
                data-testid="record-mic-btn"
                className={`w-32 h-32 rounded-full flex flex-col items-center justify-center text-white shadow-md cursor-pointer ${
                  isListening
                    ? 'bg-[#D93636] mic-listening-ring'
                    : 'bg-[#145A32] hover:bg-[#1E7A49]'
                }`}
              >
                {isListening ? <MicOff className="w-10 h-10 mb-1" /> : <Mic className="w-10 h-10 mb-1" />}
                <span className="text-xs font-bold">
                  {isListening ? t(lang, 'stopRecording') : t(lang, 'startRecording')}
                </span>
              </button>

              {(isListening || isAudioRecording) && (
                <div className="w-full max-w-xs mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#145A32] tabular-nums">
                    <span>00:{String(durationSec).padStart(2, '0')}</span>
                    <button
                      type="button"
                      onClick={cancelCapture}
                      className="inline-flex items-center gap-1 text-[#D93636] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                  <div className="h-2 bg-stone-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#145A32] transition-all duration-100"
                      style={{ width: `${Math.max(12, Math.round(audioLevel * 100))}%` }}
                    />
                  </div>
                  <p className="text-xs font-semibold text-[#718078]">
                    {t(lang, 'recordingStatusListening')}
                  </p>
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-[#F6F8F6] border border-[#E6ECE8] text-left">
              <p className="text-[11px] font-bold text-[#718078]">{t(lang, 'liveTranscriptLabel')}</p>
              <p className="text-sm font-medium text-[#17251D] mt-1">
                {liveTranscript || t(lang, 'emptyTranscript')}
              </p>
            </div>

            {!caps.recognitionUsableNow && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#92400E] bg-amber-50 p-2.5 rounded-xl">
                  {t(lang, 'recognitionOfflineWarning')}
                </p>
                <button
                  type="button"
                  onClick={handleFallbackAudioToggle}
                  data-testid="fallback-audio-btn"
                  className={`w-full min-h-[52px] rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer ${
                    isAudioRecording ? 'bg-[#D93636] text-white' : 'bg-[#145A32] text-white'
                  }`}
                >
                  <AudioLines className="w-4 h-4" />
                  <span>
                    {isAudioRecording ? t(lang, 'stopRecording') : t(lang, 'useAudioFallback')}
                  </span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPhase('tap_fallback')}
              data-testid="switch-tap-mode-btn"
              className="w-full min-h-[52px] rounded-xl border border-[#145A32] text-[#145A32] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Hand className="w-4 h-4" />
              <span>{t(lang, 'recoverTapMode')}</span>
            </button>
          </div>
        )}

        {phase === 'pending_audio_saved' && (
          <div data-testid="pending-audio-saved-card" className="space-y-4 text-center py-3">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-50 text-[#92400E] text-xs font-bold">
              {t(lang, 'pendingTranscriptBadge')}
            </span>
            <p className="text-sm font-bold text-[#17251D]">{t(lang, 'pendingAudioSavedMsg')}</p>
            <button
              type="button"
              onClick={resetFlow}
              className="w-full min-h-[48px] rounded-xl bg-[#145A32] text-white text-xs font-bold cursor-pointer"
            >
              {t(lang, 'recoverRetry')}
            </button>
          </div>
        )}

        {phase === 'ambiguous' && (
          <div data-testid="ambiguous-household-card" className="space-y-3">
            <h3 className="text-base font-bold text-[#17251D]">{t(lang, 'ambiguousTitle')}</h3>
            <p className="text-xs text-[#718078]">{t(lang, 'ambiguousSubtitle')}</p>
            <div className="space-y-2">
              {ambiguousCandidates.map((hh) => (
                <button
                  key={hh.id}
                  type="button"
                  onClick={() => selectHousehold(hh)}
                  className="w-full min-h-[56px] rounded-xl bg-[#EAF5EE] border border-[#145A32] px-4 py-3 text-left font-bold text-sm text-[#145A32] cursor-pointer"
                >
                  {hh.name} — {t(lang, `categories.${hh.category}`)}
                </button>
              ))}
            </div>
          </div>
        )}

        {(phase === 'unknown_household' || phase === 'tap_fallback') && (
          <div data-testid="tap-fallback-card" className="space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#17251D]">
                {phase === 'unknown_household'
                  ? t(lang, 'unknownHouseholdTitle')
                  : t(lang, 'tapChoicesFallbackTitle')}
              </h3>
              <p className="text-xs text-[#718078]">
                {phase === 'unknown_household'
                  ? t(lang, 'unknownHouseholdSpeak')
                  : t(lang, 'tapChoicesFallbackSubtitle')}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-2">
              {households.map((hh) => (
                <button
                  key={hh.id}
                  type="button"
                  data-testid={`pick-household-${hh.id}`}
                  onClick={() => selectHousehold(hh)}
                  className={`min-h-[52px] rounded-xl border px-3.5 py-2.5 text-left font-bold text-xs flex items-center justify-between cursor-pointer ${
                    draft.householdId === hh.id
                      ? 'bg-[#145A32] border-[#145A32] text-white'
                      : 'bg-[#F6F8F6] border-[#DCE5DF] text-[#17251D]'
                  }`}
                >
                  <span>{hh.name}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-white text-[#145A32]">
                    {t(lang, `categories.${hh.category}`)}
                  </span>
                </button>
              ))}
            </div>

            {draft.householdId && (
              <div className="pt-3 space-y-3 border-t border-[#E6ECE8]">
                {draft.category === 'pregnancy' && (
                  <>
                    {renderFieldValueControls('pregnancy_month')}
                    {renderFieldValueControls('bp')}
                    {renderFieldValueControls('iron_tablet')}
                  </>
                )}
                {draft.category === 'newborn' && renderFieldValueControls('baby_feeding')}
                {draft.category === 'tb' && renderFieldValueControls('tb_missed_doses')}
                {renderFieldValueControls('symptoms')}
              </div>
            )}
          </div>
        )}

        {(phase === 'missing_field' || phase === 'invalid_field') && (
          <div data-testid="field-prompt-card" className="space-y-4">
            <h3 className="text-base font-bold text-[#17251D]">{t(lang, 'missingFieldTitle')}</h3>
            {renderFieldValueControls(
              phase === 'invalid_field'
                ? validationState?.errors?.[0]?.field
                : validationState?.nextMissingField
            )}
            <button
              type="button"
              onClick={startVoiceVisitCapture}
              className="w-full min-h-[48px] rounded-xl bg-[#145A32] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>{t(lang, 'tryVoiceAgain')}</span>
            </button>
          </div>
        )}

        {phase === 'confirm' && (
          <div data-testid="confirmation-card" className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#145A32]">{t(lang, 'confirmCardTitle')}</h3>
              <button
                type="button"
                onClick={() =>
                  onSpeak(`${buildConfirmationSummaryText(draft)}. ${t(lang, 'confirmSpokenSuffix')}`)
                }
                className="min-h-[40px] px-3 rounded-lg bg-[#EAF5EE] text-[#145A32] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F6F8F6] rounded-xl p-4 border border-[#145A32] space-y-1.5 text-sm">
              <p className="text-lg font-extrabold text-[#17251D]">{draft.patient}</p>
              <p className="font-semibold text-[#145A32]">
                {t(lang, `categories.${draft.category}`)}
                {draft.category === 'pregnancy' && draft.pregnancy_month
                  ? ` • ${draft.pregnancy_month} ${t(lang, 'monthsUnit')}`
                  : ''}
              </p>

              {draft.bp_systolic && draft.bp_diastolic && (
                <p className="font-bold text-[#17251D]">
                  {t(lang, 'fieldLabels.bp')}: {draft.bp_systolic}/{draft.bp_diastolic}
                </p>
              )}

              <p className="text-xs text-[#4B5B52]">
                {t(lang, 'fieldLabels.symptoms')}:{' '}
                {draft.symptoms?.length
                  ? draft.symptoms.map((s) => t(lang, `symptomLabels.${s}`)).join(', ')
                  : t(lang, 'noSymptoms')}
              </p>

              {draft.category === 'pregnancy' && draft.iron_tablet && (
                <p className="text-xs text-[#4B5B52]">
                  {t(lang, 'fieldLabels.iron_tablet')}:{' '}
                  {draft.iron_tablet === 'taken' ? t(lang, 'ironTaken') : t(lang, 'ironNotTaken')}
                </p>
              )}

              {draft.category === 'newborn' && draft.baby_feeding && (
                <p className="text-xs text-[#4B5B52]">
                  {t(lang, 'fieldLabels.baby_feeding')}:{' '}
                  {draft.baby_feeding === 'normal'
                    ? t(lang, 'feedingNormal')
                    : t(lang, 'feedingNotFeeding')}
                </p>
              )}

              {draft.category === 'tb' &&
                draft.tb_missed_doses !== null &&
                draft.tb_missed_doses !== undefined && (
                  <p className="text-xs text-[#4B5B52]">
                    {t(lang, 'fieldLabels.tb_missed_doses')}: {draft.tb_missed_doses}{' '}
                    {t(lang, 'daysUnit')}
                  </p>
                )}
            </div>

            <p className="text-sm font-bold text-center text-[#17251D]">
              {t(lang, 'confirmCardQuestion')}
            </p>

            {caps.recognitionUsableNow && (
              <button
                type="button"
                onClick={handleVoiceConfirmation}
                className="w-full min-h-[48px] rounded-xl border border-[#145A32] bg-[#EAF5EE] text-[#145A32] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>{t(lang, 'confirmByVoice')}</span>
              </button>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleConfirmAndSave}
                data-testid="confirm-save-btn"
                className="min-h-[54px] rounded-xl bg-[#145A32] hover:bg-[#1E7A49] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{t(lang, 'btnYesConfirm')}</span>
              </button>

              <button
                type="button"
                onClick={handleRejectConfirmation}
                data-testid="reject-correct-btn"
                className="min-h-[54px] rounded-xl bg-amber-50 border border-[#E59B28] text-[#92400E] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
                <span>{t(lang, 'btnNoCorrect')}</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'correct_choose_field' && (
          <div data-testid="correction-field-picker" className="space-y-4">
            <h3 className="text-base font-bold text-[#92400E]">
              {t(lang, 'whichFieldCorrectTitle')}
            </h3>

            {caps.recognitionUsableNow && (
              <button
                type="button"
                onClick={handleVoiceCorrectionFieldChoice}
                className="w-full min-h-[48px] rounded-xl bg-[#145A32] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>{t(lang, 'confirmByVoice')}</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {['bp', 'pregnancy_month', 'symptoms', 'iron_tablet', 'baby_feeding', 'tb_missed_doses'].map(
                (fk) => (
                  <button
                    key={fk}
                    type="button"
                    data-testid={`correct-field-${fk}`}
                    onClick={() => {
                      setCorrectionField(fk);
                      setPhase('correct_field_value');
                      onSpeak(t(lang, 'speakCorrectionPrompt'));
                    }}
                    className="min-h-[48px] rounded-xl bg-[#F6F8F6] hover:bg-[#EAF5EE] border border-[#145A32] px-3 font-bold text-xs text-[#145A32] cursor-pointer"
                  >
                    {t(lang, `fieldLabels.${fk}`)}
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {phase === 'correct_field_value' && (
          <div data-testid="correction-value-card" className="space-y-4">
            <h3 className="text-base font-bold text-[#145A32]">
              {t(lang, `fieldLabels.${correctionField}`)}
            </h3>
            {renderFieldValueControls(correctionField)}
          </div>
        )}

        {phase === 'saved' && (
          <div data-testid="saved-success-card" className="text-center space-y-4 py-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-[#EAF5EE] text-[#145A32] flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <p className="text-base font-bold text-[#145A32]">
              {duplicateWarning ? t(lang, 'duplicateWarning') : t(lang, 'savedSuccessMsg')}
            </p>
            <button
              type="button"
              onClick={resetFlow}
              data-testid="record-another-btn"
              className="w-full min-h-[48px] rounded-xl bg-[#145A32] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t(lang, 'navRecord')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
