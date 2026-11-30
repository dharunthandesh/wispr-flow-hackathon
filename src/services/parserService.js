import { normalizeSpokenNumbers } from './numberNormalizer.js';

const SYMPTOM_PATTERNS = [
  { key: 'headache', regex: /\b(headache|head ache|sar\s*dard|sir\s*dard)\b|தலைவலி|सिरदर्द|सर\s*दर्द/i },
  { key: 'bleeding', regex: /\b(bleeding|vaginal bleeding|blood loss|raktasrav)\b|ரத்தப்போக்கு|ரத்தப்\s*போக்கு|खून\s*बहना|रक्तस्राव|ब्लीडिंग/i },
  { key: 'fits', regex: /\b(fits|fit|seizure|seizures|convulsion)\b|வலிப்பு|दौरे|झटके/i },
  { key: 'fever', regex: /\b(fever|bukhar|bukhaar|jukham)\b|காய்ச்சல்|बुखार|बुख़ार/i },
  { key: 'swelling', regex: /\b(swelling|edema|sujan)\b|வீக்கம்|सूजन/i },
  { key: 'dizziness', regex: /\b(dizziness|dizzy|giddiness|chakkar)\b|தலைசுற்றல்|மயக்கம்|चक्कर/i },
  { key: 'cough', regex: /\b(cough|khansi|khaansi)\b|இருமல்|खांसी|खाँसी/i },
];

const NO_SYMPTOM_REGEX = /\b(no symptoms|symptoms none|nothing wrong|normal|no problem|theek)\b|அறிகுறி\s*இல்லை|ஒன்றும்\s*இல்லை|कोई\s*लक्षण\s*नहीं|कोई\s*समस्या\s*नहीं/i;

/**
 * Extracts structured clinical/visit fields from a multilingual transcript.
 * Clearly flags unsupported speech (when zero clinical tokens and zero household names match)
 * instead of silently fabricating a record.
 */
export function parseVisitTranscript(rawTranscript, households = []) {
  const original = String(rawTranscript || '').trim();
  const normalized = normalizeSpokenNumbers(original);
  const lower = normalized.toLowerCase();

  let bp_systolic = null;
  let bp_diastolic = null;

  const bpExplicitMatch = normalized.match(
    /(?:bp|b\.p\.?|bee\s*pee|blood\s*pressure|pressure|ரத்த\s*அழுத்தம்|बीपी|ब्लड\s*प्रेशर)\s*(?:is|to|at|was|hai|था|है|:)?\s*(\d{2,3})\s*(?:\/|by|over|on|bai|bata|बटा|பை|-|\s)\s*(\d{2,3})/i
  );
  if (bpExplicitMatch) {
    bp_systolic = parseInt(bpExplicitMatch[1], 10);
    bp_diastolic = parseInt(bpExplicitMatch[2], 10);
  } else {
    // Only match unlabelled BP ratios when systolic >= 50 (avoids "10/12" or "2-3 days")
    const bpRatioMatch = normalized.match(/\b(\d{2,3})\s*(?:\/|by|over|bai|bata|बटा|பை)\s*(\d{2,3})\b/i);
    if (bpRatioMatch && parseInt(bpRatioMatch[1], 10) >= 50) {
      bp_systolic = parseInt(bpRatioMatch[1], 10);
      bp_diastolic = parseInt(bpRatioMatch[2], 10);
    }
  }

  let pregnancy_month = null;
  const monthMatch = normalized.match(
    /(\d{1,2})\s*(?:th|st|nd|rd)?\s*(?:months?\s*(?:pregnant|pregnancy)?|மாத\s*(?:கர்ப்பிணி|கர்ப்பம்)?|மாதம்|माह|महीने\s*(?:गर्भवती|गर्भ)?|महीना)/i
  );
  if (monthMatch) {
    pregnancy_month = parseInt(monthMatch[1], 10);
  }

  const symptoms = [];
  for (const sym of SYMPTOM_PATTERNS) {
    if (sym.regex.test(normalized)) {
      symptoms.push(sym.key);
    }
  }
  const hasExplicitNoSymptoms = symptoms.length === 0 && NO_SYMPTOM_REGEX.test(normalized);

  let fever_days = null;
  const feverDaysMatch = normalized.match(
    /(?:fever|bukhar|காய்ச்சல்|बुखार).*?(\d{1,2})\s*(?:days?|நாட்கள்|நாள்|दिन)|(\d{1,2})\s*(?:days?|நாட்கள்|நாள்|दिन).*?(?:fever|bukhar|காய்ச்சல்|बुखार)/i
  );
  if (feverDaysMatch) {
    fever_days = parseInt(feverDaysMatch[1] || feverDaysMatch[2], 10);
  }

  let iron_tablet = null;
  if (
    /(?:iron|tablet|tablets|goli|மாத்திரை|இரும்பு|गोली|आयरन).*?(?:not\s*taken|not\s*taking|did\s*not\s*take|missed|nahi|nahin|எடுக்கவில்லை|எடுக்கல|சாப்பிடவில்லை|नहीं\s*खाई|नहीं\s*ली|छूट)/i.test(normalized) ||
    /(?:not\s*taken|missed)\s*(?:iron|tablet)/i.test(normalized)
  ) {
    iron_tablet = 'not_taken';
  } else if (
    /(?:iron|tablet|tablets|goli|மாத்திரை|இரும்பு|गोली|आयरन).*?(?:taken|took|taking|regular|haa|haan|எடுத்தார்|எடுத்தாச்சு|சாப்பிட்டார்|खाई\s*है|खा\s*ली|ली\s*है)/i.test(normalized)
  ) {
    iron_tablet = 'taken';
  }

  let baby_feeding = null;
  if (
    /(?:not\s*feeding|not\s*drinking|refusing\s*feed|unable\s*to\s*feed|பால்\s*குடிக்கவில்லை|குடிக்கல|குடிக்க\s*மாட்டேங்குது|दूध\s*नहीं\s*पी|नहीं\s*पी\s*रहा|नहीं\s*पी\s*रही)/i.test(normalized)
  ) {
    baby_feeding = 'not_feeding';
  } else if (
    /(?:feeding\s*(?:normal|well|ok|fine)|drinking\s*milk|பால்\s*குடிக்கிறது|நன்றாக\s*குடிக்கிறது|சாதாரணமாக\s*குடிக்கிறது|दूध\s*पी\s*रहा|दूध\s*पी\s*रही|सामान्य\s*दूध)/i.test(normalized)
  ) {
    baby_feeding = 'normal';
  }

  let tb_missed_doses = null;
  const tbMissedMatch = normalized.match(
    /(?:missed|miss|skipped|தவறியது|தவறவிட்ட|छूटी|छूट\s*गई|नहीं\s*खाई).*?(\d{1,2})\s*(?:consecutive\s*)?(?:days?|doses?|நாட்கள்|முறை|दिन|खुराक)?|(\d{1,2})\s*(?:consecutive\s*)?(?:days?|doses?|நாட்கள்|दिन)\s*(?:missed|miss|skipped|தவறியது|छूटी|छूट)/i
  );
  if (tbMissedMatch) {
    tb_missed_doses = parseInt(tbMissedMatch[1] || tbMissedMatch[2], 10);
  } else if (/(?:tb|medicine|dose|மருந்து|दवा).*?(?:no\s*missed|not\s*missed|regular|தவறவில்லை|नहीं\s*छूटी)/i.test(normalized)) {
    tb_missed_doses = 0;
  }

  let follow_up_days = null;
  const followUpMatch = normalized.match(
    /(?:follow\s*up|next\s*visit|அடுத்த\s*பார்வை|अगला\s*दौरा).*?(\d{1,2})\s*(?:days?|நாட்கள்|दिन)/i
  );
  if (followUpMatch) {
    follow_up_days = parseInt(followUpMatch[1], 10);
  } else if (/\btomorrow\b|நாளை|कल/i.test(normalized)) {
    follow_up_days = 1;
  }

  let category = null;
  if (
    pregnancy_month !== null ||
    iron_tablet !== null ||
    /\b(pregnant|pregnancy|anc)\b|கர்ப்பிணி|கர்ப்பம்|गर्भवती|गर्भावस्था/i.test(lower)
  ) {
    category = 'pregnancy';
  } else if (
    baby_feeding !== null ||
    /\b(newborn|baby|infant|child|pnc)\b|பச்சிளம்|குழந்தை|नवजात|शिशु|बच्चा|बच्ची/i.test(lower)
  ) {
    category = 'newborn';
  } else if (
    tb_missed_doses !== null ||
    /\b(tb|tuberculosis|dots|sputum)\b|காசநோய்|டிபி|टीबी/i.test(lower)
  ) {
    category = 'tb';
  } else if (/\b(diabetes|sugar|general|fever|checkup)\b|சர்க்கரை|பொது|शुगर|बुखार|सामान्य/i.test(lower)) {
    category = 'general';
  }

  let patientHint = null;
  let matchedHouseholdToken = false;
  if (households.length > 0) {
    for (const hh of households) {
      const namesToCheck = [hh.name, ...(hh.aliases || [])];
      for (const alias of namesToCheck) {
        if (!alias) continue;
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`(?:^|\\s|,)${escaped}(?:$|\\s|,)`, 'i').test(original)) {
          patientHint = alias;
          matchedHouseholdToken = true;
          break;
        }
      }
      if (patientHint) break;
    }
  }
  if (!patientHint) {
    const firstWordMatch = original.match(/^([^\s,0-9]+)/);
    if (firstWordMatch) {
      patientHint = firstWordMatch[1];
    }
  }

  const hasAnyClinicalToken =
    bp_systolic !== null ||
    pregnancy_month !== null ||
    symptoms.length > 0 ||
    hasExplicitNoSymptoms ||
    iron_tablet !== null ||
    baby_feeding !== null ||
    tb_missed_doses !== null ||
    category !== null;

  const isUnsupportedSpeech = Boolean(original) && !matchedHouseholdToken && !hasAnyClinicalToken;

  return {
    rawTranscript: original,
    normalizedTranscript: normalized,
    patientHint,
    matchedHouseholdToken,
    patient: patientHint,
    category,
    pregnancy_month,
    bp_systolic,
    bp_diastolic,
    symptoms,
    hasExplicitNoSymptoms,
    iron_tablet,
    baby_feeding,
    tb_missed_doses,
    fever_days,
    follow_up_days,
    isUnsupportedSpeech,
  };
}

export function parseConfirmationIntent(rawTranscript) {
  const text = String(rawTranscript || '').trim().toLowerCase();
  if (!text) return 'unknown';

  const yesRegex =
    /^(?:yes|yeah|yep|correct|right|ok|okay|save|aamam|aam|aama|haan|ha|sari|theek\s*hai)\b|ஆமாம்|ஆம்|சரி|சேமி|हाँ|हां|सही|ठीक\s*है/i;
  const noRegex =
    /^(?:no|nope|wrong|incorrect|change|correct\s*it|illai|illa|nahi|nahin|na)\b|இல்லை|தவறு|மாற்று|नहीं|गलत|बदल/i;

  if (yesRegex.test(text) || /\b(aamam|haan|yes|correct)\b|ஆமாம்|ஆம்|हाँ|हां/i.test(text)) {
    if (!/\b(no|not|illai|nahi|nahin)\b|இல்லை|नहीं/i.test(text)) {
      return 'yes';
    }
  }
  if (noRegex.test(text) || /\b(no|wrong|illai|nahi|nahin)\b|இல்லை|नहीं/i.test(text)) {
    return 'no';
  }
  return 'unknown';
}

export function parseCorrectionTarget(rawTranscript, households = []) {
  const normalized = normalizeSpokenNumbers(String(rawTranscript || '').trim());
  const parsed = parseVisitTranscript(rawTranscript, households);

  if (/(?:bp|b\.p\.?|bee\s*pee|pressure|ரத்த\s*அழுத்தம்|बीपी)/i.test(normalized) || (parsed.bp_systolic && parsed.bp_diastolic)) {
    return { field: 'bp', parsed };
  }
  if (/(?:month|pregnancy|pregnant|மாதம்|கர்ப்ப|महीना|माह|गर्भ)/i.test(normalized) || parsed.pregnancy_month !== null) {
    return { field: 'pregnancy_month', parsed };
  }
  if (/(?:iron|tablet|medicine|மாத்திரை|இரும்பு|गोली|आयरन)/i.test(normalized) || parsed.iron_tablet !== null) {
    return { field: 'iron_tablet', parsed };
  }
  if (/(?:feeding|milk|baby|குடிக்க|பால்|दूध|बच्चा)/i.test(normalized) || parsed.baby_feeding !== null) {
    return { field: 'baby_feeding', parsed };
  }
  if (/(?:tb|missed|dose|தவறிய|டிபி|टीबी|छूटी|खुराक)/i.test(normalized) || parsed.tb_missed_doses !== null) {
    return { field: 'tb_missed_doses', parsed };
  }
  if (/(?:symptom|headache|fever|bleeding|fits|அறிகுறி|தலைவலி|காய்ச்சல்|लक्षण|सिरदर्द|बुखार)/i.test(normalized) || parsed.symptoms.length > 0 || parsed.hasExplicitNoSymptoms) {
    return { field: 'symptoms', parsed };
  }
  if (/(?:name|patient|household|பெயர்|नाम)/i.test(normalized)) {
    return { field: 'patient', parsed };
  }

  return { field: null, parsed };
}
