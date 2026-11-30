import { LANGUAGES } from '../i18n/translations.js';

/**
 * Browser speech capability detection.
 * IMPORTANT: Web Speech API SpeechRecognition typically relies on remote cloud engines
 * and is NOT reliably offline. Never claim SpeechRecognition works without internet.
 */
export function checkSpeechCapabilities() {
  const hasWindow = typeof window !== 'undefined';
  const SpeechRecognitionCtor = hasWindow
    ? window.SpeechRecognition || window.webkitSpeechRecognition || null
    : null;
  const hasSynthesis = hasWindow && 'speechSynthesis' in window;
  const hasMediaRecorder = hasWindow && 'MediaRecorder' in window;
  const hasGetUserMedia =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  return {
    hasSpeechRecognition: Boolean(SpeechRecognitionCtor),
    SpeechRecognitionCtor,
    hasSynthesis,
    hasMediaRecorder,
    hasGetUserMedia,
    isOnline,
    recognitionUsableNow: Boolean(SpeechRecognitionCtor) && isOnline,
  };
}

/**
 * Finds an installed SpeechSynthesis voice for the selected language.
 */
export function findVoiceForLanguage(language) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const locale = LANGUAGES[language]?.speechLocale || 'ta-IN';
  const prefix = locale.split('-')[0].toLowerCase();
  const voices = window.speechSynthesis.getVoices() || [];

  return (
    voices.find((v) => v.lang && v.lang.toLowerCase() === locale.toLowerCase()) ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix)) ||
    null
  );
}

/**
 * Reusable SpeechSynthesis helper.
 * If a Tamil or Hindi voice is unavailable, returns { played: false, reason: 'VOICE_UNAVAILABLE' }
 * and NEVER pretends speech was played.
 */
export function speak(text, language = 'ta') {
  if (!text) {
    return Promise.resolve({ played: false, reason: 'EMPTY_TEXT', text: '' });
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve({ played: false, reason: 'SYNTHESIS_UNSUPPORTED', text });
  }

  const locale = LANGUAGES[language]?.speechLocale || 'ta-IN';
  const matchedVoice = findVoiceForLanguage(language);

  if (!matchedVoice) {
    return Promise.resolve({
      played: false,
      reason: 'VOICE_UNAVAILABLE',
      locale,
      text,
    });
  }

  return new Promise((resolve) => {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = matchedVoice;
      utterance.lang = locale;
      utterance.rate = 0.95;
      utterance.pitch = 1.0;

      let settled = false;
      const done = (result) => {
        if (!settled) {
          settled = true;
          resolve(result);
        }
      };

      utterance.onend = () => done({ played: true, locale, text });
      utterance.onerror = () => done({ played: false, reason: 'SYNTHESIS_ERROR', locale, text });

      window.speechSynthesis.speak(utterance);

      // Safety resolve if browser doesn't fire onend reliably
      setTimeout(() => done({ played: true, locale, text }), 6000);
    } catch {
      resolve({ played: false, reason: 'SYNTHESIS_ERROR', locale, text });
    }
  });
}

/**
 * Starts browser SpeechRecognition with an optional AudioContext silence detector (~2 seconds)
 * so recording stops cleanly after speech ends.
 */
export function startSpeechCapture({
  language = 'ta',
  silenceTimeoutMs = 2000,
  onInterim,
  onResult,
  onError,
  onAudioLevel,
  onStop,
}) {
  const caps = checkSpeechCapabilities();
  if (!caps.hasSpeechRecognition) {
    onError?.({ code: 'SPEECH_UNAVAILABLE' });
    return { stop: () => {} };
  }

  const locale = LANGUAGES[language]?.speechLocale || 'ta-IN';
  const recognition = new caps.SpeechRecognitionCtor();
  recognition.lang = locale;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 3;

  let stopped = false;
  let finalTranscript = '';
  let lastConfidence = null; // null = unavailable
  let silenceTimer = null;
  let audioStream = null;
  let audioCtx = null;
  let levelRaf = null;
  let heardSpeech = false;

  const clearTimersAndAudio = () => {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    if (levelRaf) {
      cancelAnimationFrame(levelRaf);
      levelRaf = null;
    }
    if (audioStream) {
      audioStream.getTracks().forEach((tr) => tr.stop());
      audioStream = null;
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimersAndAudio();
    try {
      recognition.stop();
    } catch {
      // Ignore if already stopped
    }
  };

  const resetSilenceTimer = () => {
    if (silenceTimer) clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      if (!stopped) {
        stop();
      }
    }, silenceTimeoutMs);
  };

  // Optional audio-level silence detector
  if (caps.hasGetUserMedia && typeof AudioContext !== 'undefined') {
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        audioStream = stream;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new Ctx();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        let silentSince = Date.now();

        const tick = () => {
          if (stopped) return;
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          onAudioLevel?.(Math.min(1, rms * 5));

          if (rms > 0.03) {
            heardSpeech = true;
            silentSince = Date.now();
          } else if (heardSpeech && Date.now() - silentSince >= silenceTimeoutMs) {
            stop();
            return;
          }
          levelRaf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch((err) => {
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          stop();
          onError?.({ code: 'MIC_DENIED' });
        } else if (err?.name === 'NotFoundError') {
          stop();
          onError?.({ code: 'NO_MIC' });
        }
      });
  }

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const alt = res[0];
      if (res.isFinal) {
        finalTranscript += (finalTranscript ? ' ' : '') + alt.transcript;
        if (typeof alt.confidence === 'number' && alt.confidence > 0) {
          lastConfidence = alt.confidence;
        }
      } else {
        interim += alt.transcript;
      }
    }
    heardSpeech = true;
    resetSilenceTimer();
    onInterim?.((finalTranscript + (interim ? ' ' + interim : '')).trim());
  };

  recognition.onerror = (event) => {
    const err = event?.error;
    clearTimersAndAudio();
    if (err === 'not-allowed' || err === 'service-not-allowed') {
      onError?.({ code: 'MIC_DENIED' });
    } else if (err === 'audio-capture') {
      onError?.({ code: 'NO_MIC' });
    } else if (err === 'network') {
      onError?.({ code: 'NETWORK_ERROR' });
    } else if (err === 'no-speech') {
      onError?.({ code: 'NO_SPEECH' });
    } else {
      onError?.({ code: 'SPEECH_ERROR' });
    }
  };

  recognition.onend = () => {
    clearTimersAndAudio();
    const transcript = finalTranscript.trim();
    onResult?.({ transcript, confidence: lastConfidence });
    onStop?.();
  };

  try {
    recognition.start();
    // Initial max idle guard (8 seconds if user never speaks)
    silenceTimer = setTimeout(() => {
      if (!stopped && !heardSpeech) {
        stop();
      }
    }, 8000);
  } catch {
    clearTimersAndAudio();
    onError?.({ code: 'SPEECH_ERROR' });
  }

  return { stop };
}

/**
 * MediaRecorder fallback when SpeechRecognition is unavailable or offline.
 * Stores audio temporarily as a DataURL for later transcription and confirmation.
 */
export function startMediaAudioRecorder({ onComplete, onError }) {
  const caps = checkSpeechCapabilities();
  if (!caps.hasMediaRecorder || !caps.hasGetUserMedia) {
    onError?.({ code: 'NO_MIC' });
    return { stop: () => {} };
  }

  let mediaRecorder = null;
  let streamRef = null;
  const chunks = [];
  const startedAt = Date.now();
  let stopped = false;

  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((stream) => {
      if (stopped) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef = stream;
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data);
        }
      };
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          onComplete?.({
            audioDataUrl: reader.result,
            mimeType: blob.type,
            durationMs: Date.now() - startedAt,
          });
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorder.start();
    })
    .catch((err) => {
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        onError?.({ code: 'MIC_DENIED' });
      } else {
        onError?.({ code: 'NO_MIC' });
      }
    });

  return {
    stop: () => {
      stopped = true;
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
      } else if (streamRef) {
        streamRef.getTracks().forEach((t) => t.stop());
      }
    },
  };
}
