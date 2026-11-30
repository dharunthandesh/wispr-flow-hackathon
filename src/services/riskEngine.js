import { DEFAULT_RISK_THRESHOLDS, INITIAL_VERSIONED_RISK_RULES } from '../data/demoHouseholds.js';

function resolveThresholds(thresholdsOrRules) {
  if (Array.isArray(thresholdsOrRules)) {
    const byCode = Object.fromEntries(thresholdsOrRules.filter((r) => r.isActive).map((r) => [r.code, r]));
    const bp = byCode.PREGNANCY_HIGH_BP?.thresholds;
    const fever = byCode.GENERAL_PROLONGED_FEVER?.thresholds;
    const tb = byCode.TB_MISSED_DOSES?.thresholds;
    return {
      pregnancySystolicMax: bp?.systolicMax ?? DEFAULT_RISK_THRESHOLDS.pregnancySystolicMax,
      pregnancyDiastolicMax: bp?.diastolicMax ?? DEFAULT_RISK_THRESHOLDS.pregnancyDiastolicMax,
      generalFeverDaysMax: fever?.feverDaysMax ?? DEFAULT_RISK_THRESHOLDS.generalFeverDaysMax,
      tbConsecutiveMissedMax: tb?.consecutiveMissedMax ?? DEFAULT_RISK_THRESHOLDS.tbConsecutiveMissedMax,
      rulesByCode: byCode,
    };
  }

  const defaultsByCode = Object.fromEntries(INITIAL_VERSIONED_RISK_RULES.map((r) => [r.code, r]));
  return {
    ...DEFAULT_RISK_THRESHOLDS,
    ...(thresholdsOrRules || {}),
    rulesByCode: defaultsByCode,
  };
}

/**
 * Deterministic, Versioned Health-Risk Detection Engine.
 * - Never uses generative AI or speech confidence to override safety rules.
 * - Never diagnoses, prescribes medication, or suggests stopping medication.
 * - Never generates an alert from unconfirmed or missing data.
 */
export function evaluateHealthRisk(record, thresholdsOrRules = DEFAULT_RISK_THRESHOLDS) {
  if (!record || !record.confirmed) {
    return {
      evaluated: false,
      isHighRisk: false,
      triggers: [],
      recommendation: null,
      call108ManualOnly: true,
      requiresMedicalReviewNote: true,
      blockedReason: 'UNCONFIRMED_RECORD',
    };
  }

  const cfg = resolveThresholds(thresholdsOrRules);
  const rulesByCode = cfg.rulesByCode || {};
  const triggers = [];
  const category = record.category || 'general';
  const symptoms = Array.isArray(record.symptoms) ? record.symptoms : [];

  const metaFor = (code, fallbackId) => ({
    ruleId: rulesByCode[code]?.id || fallbackId,
    ruleVersion: rulesByCode[code]?.version || '1.0.0',
  });

  if (category === 'pregnancy') {
    const hasBp = typeof record.bp_systolic === 'number' && typeof record.bp_diastolic === 'number';

    if (
      hasBp &&
      (record.bp_systolic >= cfg.pregnancySystolicMax || record.bp_diastolic >= cfg.pregnancyDiastolicMax)
    ) {
      triggers.push({
        code: 'PREGNANCY_HIGH_BP',
        ...metaFor('PREGNANCY_HIGH_BP', 'rule-preg-bp'),
        category: 'pregnancy',
        threshold: `${cfg.pregnancySystolicMax}/${cfg.pregnancyDiastolicMax}`,
        observed: `${record.bp_systolic}/${record.bp_diastolic}`,
      });
    }

    if (symptoms.includes('bleeding')) {
      triggers.push({
        code: 'PREGNANCY_BLEEDING',
        ...metaFor('PREGNANCY_BLEEDING', 'rule-preg-bleed'),
        category: 'pregnancy',
        observed: 'bleeding',
      });
    }

    if (symptoms.includes('fits')) {
      triggers.push({
        code: 'PREGNANCY_FITS',
        ...metaFor('PREGNANCY_FITS', 'rule-preg-fits'),
        category: 'pregnancy',
        observed: 'fits',
      });
    }
  }

  if (category === 'newborn' && record.baby_feeding === 'not_feeding') {
    triggers.push({
      code: 'NEWBORN_NOT_FEEDING',
      ...metaFor('NEWBORN_NOT_FEEDING', 'rule-newborn-feed'),
      category: 'newborn',
      observed: 'not_feeding',
    });
  }

  if (
    symptoms.includes('fever') &&
    typeof record.fever_days === 'number' &&
    record.fever_days > cfg.generalFeverDaysMax
  ) {
    triggers.push({
      code: 'GENERAL_PROLONGED_FEVER',
      ...metaFor('GENERAL_PROLONGED_FEVER', 'rule-fever'),
      category,
      threshold: `>${cfg.generalFeverDaysMax} days`,
      observed: `${record.fever_days} days`,
    });
  }

  if (
    category === 'tb' &&
    typeof record.tb_missed_doses === 'number' &&
    record.tb_missed_doses >= cfg.tbConsecutiveMissedMax
  ) {
    triggers.push({
      code: 'TB_MISSED_DOSES',
      ...metaFor('TB_MISSED_DOSES', 'rule-tb'),
      category: 'tb',
      threshold: `>=${cfg.tbConsecutiveMissedMax} consecutive days`,
      observed: `${record.tb_missed_doses} days`,
    });
  }

  const isHighRisk = triggers.length > 0;

  return {
    evaluated: true,
    isHighRisk,
    triggers,
    recommendation: isHighRisk ? 'PHC_SAME_DAY' : 'ROUTINE_FOLLOW_UP',
    call108ManualOnly: true,
    requiresMedicalReviewNote: true,
  };
}
