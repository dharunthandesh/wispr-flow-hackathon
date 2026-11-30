/**
 * Deterministic validation for speech transcripts, confidence levels, and extracted medical fields.
 */

export const VALIDATION_LIMITS = {
  BP_SYSTOLIC_MIN: 60,
  BP_SYSTOLIC_MAX: 250,
  BP_DIASTOLIC_MIN: 30,
  BP_DIASTOLIC_MAX: 150,
  PREGNANCY_MONTH_MIN: 1,
  PREGNANCY_MONTH_MAX: 10,
  MIN_CONFIDENCE: 0.6,
};

/**
 * Evaluates speech recognition confidence safely.
 * If confidence is unavailable (null/undefined), returns 'unavailable' rather than 0 or 1.
 */
export function assessTranscriptConfidence(transcript, confidence) {
  const clean = String(transcript || '').trim();
  if (!clean) {
    return { ok: false, reason: 'empty_transcript', confidenceStatus: 'empty' };
  }

  if (confidence === null || confidence === undefined || Number.isNaN(confidence)) {
    return { ok: true, reason: null, confidenceStatus: 'unavailable' };
  }

  if (typeof confidence === 'number' && confidence < VALIDATION_LIMITS.MIN_CONFIDENCE) {
    return { ok: false, reason: 'low_confidence', confidenceStatus: 'low', confidence };
  }

  return { ok: true, reason: null, confidenceStatus: 'high', confidence };
}

/**
 * Validates extracted visit fields and identifies invalid values or missing essential fields
 * (requesting one missing field at a time).
 */
export function validateVisitRecord(record) {
  const errors = [];
  const missingFields = [];

  if (!record) {
    return {
      valid: false,
      errors: [{ field: 'record', code: 'EMPTY_RECORD' }],
      missingFields: ['patient'],
      nextMissingField: 'patient',
    };
  }

  // Validate BP if present (either systolic or diastolic provided)
  const hasSys = record.bp_systolic !== null && record.bp_systolic !== undefined;
  const hasDia = record.bp_diastolic !== null && record.bp_diastolic !== undefined;

  if (hasSys || hasDia) {
    if (!hasSys || !hasDia) {
      errors.push({ field: 'bp', code: 'INVALID_BP' });
    } else if (
      record.bp_systolic < VALIDATION_LIMITS.BP_SYSTOLIC_MIN ||
      record.bp_systolic > VALIDATION_LIMITS.BP_SYSTOLIC_MAX ||
      record.bp_diastolic < VALIDATION_LIMITS.BP_DIASTOLIC_MIN ||
      record.bp_diastolic > VALIDATION_LIMITS.BP_DIASTOLIC_MAX ||
      record.bp_systolic <= record.bp_diastolic
    ) {
      errors.push({ field: 'bp', code: 'INVALID_BP' });
    }
  }

  // Validate pregnancy month if present
  if (record.pregnancy_month !== null && record.pregnancy_month !== undefined) {
    if (
      record.pregnancy_month < VALIDATION_LIMITS.PREGNANCY_MONTH_MIN ||
      record.pregnancy_month > VALIDATION_LIMITS.PREGNANCY_MONTH_MAX
    ) {
      errors.push({ field: 'pregnancy_month', code: 'INVALID_PREGNANCY_MONTH' });
    }
  }

  // Check essential missing fields (one at a time)
  if (!record.householdId) {
    missingFields.push('patient');
  }

  const category = record.category || 'general';

  if (category === 'pregnancy') {
    if (record.pregnancy_month === null || record.pregnancy_month === undefined) {
      missingFields.push('pregnancy_month');
    }
    if (!hasSys || !hasDia) {
      missingFields.push('bp');
    }
  } else if (category === 'newborn') {
    if (!record.baby_feeding) {
      missingFields.push('baby_feeding');
    }
  } else if (category === 'tb') {
    if (record.tb_missed_doses === null || record.tb_missed_doses === undefined) {
      missingFields.push('tb_missed_doses');
    }
  } else if (category === 'general') {
    const hasSymptoms = Array.isArray(record.symptoms) && record.symptoms.length > 0;
    const hasExplicitNone = record.hasExplicitNoSymptoms === true;
    const hasObs = hasSys || hasDia || record.fever_days != null;
    if (!hasSymptoms && !hasExplicitNone && !hasObs) {
      missingFields.push('symptoms');
    }
  }

  return {
    valid: errors.length === 0 && missingFields.length === 0,
    hasFieldErrors: errors.length > 0,
    errors,
    missingFields,
    nextMissingField: missingFields[0] || null,
  };
}
