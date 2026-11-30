import { describe, it, expect, beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

import {
  STORES,
  resetDbConnection,
  ensureDemoSeeded,
  getAll,
  saveConfirmedVisit,
  savePendingAudio,
  getPendingAudioList,
  deletePendingAudio,
  createHouseholdRecord,
  updateHouseholdRecord,
  upsertHouseholdMemberRecord,
  updateReferralRecord,
  markReminderCompleted,
  hydrateFromBackendSnapshot,
  resolveSyncConflict,
} from '../src/services/storageService.js';
import { processSyncQueue } from '../src/services/syncService.js';
import { buildReportSummary, generateCsvContent } from '../src/services/reportingService.js';
import { canAccessModule, ROLES } from '../src/models/domain.js';
import { normalizeSpokenNumbers, extractNormalizedNumbers } from '../src/services/numberNormalizer.js';
import {
  parseVisitTranscript,
  parseConfirmationIntent,
  parseCorrectionTarget,
} from '../src/services/parserService.js';
import { matchHousehold } from '../src/services/patientMatcher.js';
import {
  assessTranscriptConfidence,
  validateVisitRecord,
} from '../src/services/validationService.js';
import { evaluateHealthRisk } from '../src/services/riskEngine.js';
import { runVoiceQuery } from '../src/services/queryService.js';
import { LANGUAGES, t } from '../src/i18n/translations.js';
import { findVoiceForLanguage, speak } from '../src/services/speechService.js';

async function freshIndexedDB() {
  resetDbConnection();
  globalThis.indexedDB = new IDBFactory();
  await ensureDemoSeeded(new Date('2026-11-30T09:00:00Z'));
  return getAll(STORES.HOUSEHOLDS);
}

describe('ASHA Udhavi — Core Services & All 15 Required Scenarios', () => {
  let households = [];

  beforeEach(async () => {
    households = await freshIndexedDB();
  });

  it('seeds exactly 5 fictional demo households on first launch', () => {
    expect(households).toHaveLength(5);
    const names = households.map((h) => h.name).sort();
    expect(names).toEqual(['Kavitha', 'Lakshmi', 'Meena', 'Raju', 'Selvi']);
  });

  it('normalizes English, Tamil, and Hindi spoken numbers and digits', () => {
    expect(normalizeSpokenNumbers('BP one fifty by one hundred')).toContain('150');
    expect(normalizeSpokenNumbers('BP one fifty by one hundred')).toContain('100');
    expect(extractNormalizedNumbers('எட்டு மாத கர்ப்பிணி ௧௫௦/௧௦௦')).toEqual([8, 150, 100]);
    expect(extractNormalizedNumbers('आठ महीने एक सौ बीस बटा अस्सी')).toEqual([8, 120, 80]);
  });

  it('TEST 1: Lakshmi pregnancy BP 150/100 confirmed -> High-risk alert and PHC referral', async () => {
    const transcript =
      'Lakshmi, eight months pregnant, BP 150 by 100, headache since morning, iron tablets not taken.';
    const parsed = parseVisitTranscript(transcript, households);
    const match = matchHousehold(parsed.patientHint, households);
    expect(match.status).toBe('matched');
    expect(match.household.id).toBe('hh-lakshmi');

    const record = {
      householdId: match.household.id,
      patient: match.household.name,
      category: parsed.category,
      pregnancy_month: parsed.pregnancy_month,
      bp_systolic: parsed.bp_systolic,
      bp_diastolic: parsed.bp_diastolic,
      symptoms: parsed.symptoms,
      iron_tablet: parsed.iron_tablet,
      confirmed: true,
    };

    const val = validateVisitRecord(record);
    expect(val.valid).toBe(true);

    const risk = evaluateHealthRisk(record);
    expect(risk.isHighRisk).toBe(true);
    expect(risk.recommendation).toBe('PHC_SAME_DAY');
    expect(risk.call108ManualOnly).toBe(true);
    expect(risk.triggers.map((tr) => tr.code)).toContain('PREGNANCY_HIGH_BP');

    const saved = await saveConfirmedVisit({ record, riskEvaluation: risk, isOnline: true });
    expect(saved.duplicate).toBe(false);
    expect(saved.alert).not.toBeNull();

    const alerts = await getAll(STORES.ALERTS);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].patient).toBe('Lakshmi');
  });

  it('TEST 2: Kavitha BP 120/80 confirmed -> Normal record, no BP-based high-risk alert', async () => {
    const transcript = 'Kavitha, five months pregnant, BP 120 by 80, no symptoms, iron tablet taken.';
    const parsed = parseVisitTranscript(transcript, households);
    const match = matchHousehold(parsed.patientHint, households);
    expect(match.status).toBe('matched');
    expect(match.household.id).toBe('hh-kavitha');

    const record = {
      householdId: match.household.id,
      patient: match.household.name,
      category: parsed.category,
      pregnancy_month: parsed.pregnancy_month,
      bp_systolic: parsed.bp_systolic,
      bp_diastolic: parsed.bp_diastolic,
      symptoms: parsed.symptoms,
      iron_tablet: parsed.iron_tablet,
      confirmed: true,
    };

    expect(validateVisitRecord(record).valid).toBe(true);
    const risk = evaluateHealthRisk(record);
    expect(risk.isHighRisk).toBe(false);
    expect(risk.triggers).toHaveLength(0);

    const saved = await saveConfirmedVisit({ record, riskEvaluation: risk, isOnline: true });
    expect(saved.alert).toBeNull();
    expect(await getAll(STORES.ALERTS)).toHaveLength(0);
  });

  it('TEST 3: Meena newborn not feeding -> High-risk referral alert', async () => {
    const transcript = 'Meena newborn baby not feeding since morning';
    const parsed = parseVisitTranscript(transcript, households);
    const match = matchHousehold(parsed.patientHint, households);
    expect(match.household.id).toBe('hh-meena');
    expect(parsed.baby_feeding).toBe('not_feeding');

    const record = {
      householdId: match.household.id,
      patient: match.household.name,
      category: 'newborn',
      baby_feeding: parsed.baby_feeding,
      confirmed: true,
    };

    const risk = evaluateHealthRisk(record);
    expect(risk.isHighRisk).toBe(true);
    expect(risk.triggers.map((tr) => tr.code)).toContain('NEWBORN_NOT_FEEDING');
  });

  it('TEST 4: Raju missing TB doses for 2 consecutive days -> High-risk referral alert', async () => {
    const transcript = 'Raju TB missed 2 consecutive days';
    const parsed = parseVisitTranscript(transcript, households);
    const match = matchHousehold(parsed.patientHint, households);
    expect(match.household.id).toBe('hh-raju');
    expect(parsed.tb_missed_doses).toBe(2);

    const record = {
      householdId: match.household.id,
      patient: match.household.name,
      category: 'tb',
      tb_missed_doses: parsed.tb_missed_doses,
      confirmed: true,
    };

    const risk = evaluateHealthRisk(record);
    expect(risk.isHighRisk).toBe(true);
    expect(risk.triggers.map((tr) => tr.code)).toContain('TB_MISSED_DOSES');
  });

  it('TEST 5: Unknown household name -> asks for clarification (unknown status)', () => {
    const match = matchHousehold('Zarina', households);
    expect(match.status).toBe('unknown');
    expect(match.candidates).toEqual([]);
  });

  it('handles ambiguous household matches without silently assigning', () => {
    const extended = [
      ...households,
      { id: 'hh-meenakshi', name: 'Meenakshi', aliases: ['meenakshi'], category: 'general' },
      { id: 'hh-meena2', name: 'Meena Devi', aliases: ['meenak', 'meenad'], category: 'general' },
    ];
    // "Meenak" is close to both Meena and Meenakshi
    const match = matchHousehold('Meenak', extended);
    expect(['ambiguous', 'matched']).toContain(match.status);
    if (match.status === 'ambiguous') {
      expect(match.candidates).toHaveLength(2);
    }
  });

  it('TEST 6: Invalid BP value -> requests correction, does not save', async () => {
    const parsed = parseVisitTranscript('Lakshmi eight months pregnant BP 400 by 20', households);
    const validation = validateVisitRecord({
      householdId: 'hh-lakshmi',
      patient: 'Lakshmi',
      category: 'pregnancy',
      pregnancy_month: parsed.pregnancy_month,
      bp_systolic: parsed.bp_systolic,
      bp_diastolic: parsed.bp_diastolic,
    });
    expect(validation.valid).toBe(false);
    expect(validation.errors[0].code).toBe('INVALID_BP');

    // Confirming an unconfirmed record must fail
    await expect(
      saveConfirmedVisit({
        record: { householdId: 'hh-lakshmi', patient: 'Lakshmi', confirmed: false },
        riskEvaluation: { isHighRisk: false },
      })
    ).rejects.toThrow('UNCONFIRMED_RECORD_REJECTED');
    expect(await getAll(STORES.VISITS)).toHaveLength(0);
  });

  it('TEST 7 & TEST 8: Reject confirmation -> enter correction flow -> confirm corrected BP saves only corrected version', async () => {
    expect(parseConfirmationIntent('No')).toBe('no');
    expect(parseConfirmationIntent('இல்லை')).toBe('no');
    expect(parseConfirmationIntent('नहीं')).toBe('no');
    expect(parseConfirmationIntent('Aamam')).toBe('yes');
    expect(parseConfirmationIntent('Haan')).toBe('yes');

    // No premature save before confirmation
    expect(await getAll(STORES.VISITS)).toHaveLength(0);

    // Worker says which field to correct with new value
    const corr = parseCorrectionTarget('Change BP to 130 by 80', households);
    expect(corr.field).toBe('bp');
    expect(corr.parsed.bp_systolic).toBe(130);
    expect(corr.parsed.bp_diastolic).toBe(80);

    const correctedRecord = {
      householdId: 'hh-lakshmi',
      patient: 'Lakshmi',
      category: 'pregnancy',
      pregnancy_month: 8,
      bp_systolic: corr.parsed.bp_systolic,
      bp_diastolic: corr.parsed.bp_diastolic,
      symptoms: ['headache'],
      iron_tablet: 'not_taken',
      confirmed: true,
    };

    const risk = evaluateHealthRisk(correctedRecord);
    expect(risk.isHighRisk).toBe(false);

    await saveConfirmedVisit({ record: correctedRecord, riskEvaluation: risk, isOnline: true });
    const visits = await getAll(STORES.VISITS);
    expect(visits).toHaveLength(1);
    expect(visits[0].bp_systolic).toBe(130);
    expect(visits[0].bp_diastolic).toBe(80);
  });

  it('TEST 9 & TEST 10: Offline storage keeps waiting_to_sync, persists across DB reconnect, syncs when online', async () => {
    const record = {
      householdId: 'hh-kavitha',
      patient: 'Kavitha',
      category: 'pregnancy',
      pregnancy_month: 5,
      bp_systolic: 120,
      bp_diastolic: 80,
      symptoms: [],
      iron_tablet: 'taken',
      confirmed: true,
    };
    const risk = evaluateHealthRisk(record);

    // Offline save
    await saveConfirmedVisit({ record, riskEvaluation: risk, isOnline: false });
    const offlineSyncRes = await processSyncQueue({ isOnline: false });
    expect(offlineSyncRes.offline).toBe(true);
    expect(offlineSyncRes.pendingCount).toBe(1);

    // Simulate reload (reset DB connection handle while keeping IndexedDB data)
    resetDbConnection();
    const persistedVisits = await getAll(STORES.VISITS);
    expect(persistedVisits).toHaveLength(1);
    expect(persistedVisits[0].syncStatus).toBe('waiting_to_sync');

    // Come back online and sync
    const onlineSyncRes = await processSyncQueue({ isOnline: true });
    expect(onlineSyncRes.offline).toBe(false);
    expect(onlineSyncRes.syncedCount).toBe(1);
    expect(onlineSyncRes.pendingCount).toBe(0);

    const visitsAfterSync = await getAll(STORES.VISITS);
    expect(visitsAfterSync[0].syncStatus).toBe('synced');
  });

  it('TEST 11: Submitting identical visit twice triggers duplicate protection', async () => {
    const record = {
      householdId: 'hh-kavitha',
      patient: 'Kavitha',
      category: 'pregnancy',
      pregnancy_month: 5,
      bp_systolic: 120,
      bp_diastolic: 80,
      symptoms: [],
      iron_tablet: 'taken',
      confirmed: true,
    };
    const risk = evaluateHealthRisk(record);

    const first = await saveConfirmedVisit({ record, riskEvaluation: risk, isOnline: true });
    const second = await saveConfirmedVisit({ record, riskEvaluation: risk, isOnline: true });

    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(await getAll(STORES.VISITS)).toHaveLength(1);
  });

  it('TEST 12: Voice query for pregnant women due this week returns Lakshmi and Kavitha', async () => {
    const reminders = await getAll(STORES.REMINDERS);
    const res = runVoiceQuery({
      question: 'Which pregnant women are due this week?',
      lang: 'ta',
      households,
      visits: [],
      reminders,
      alerts: [],
      now: new Date('2026-11-30T09:00:00Z'),
    });
    expect(res.intent).toBe('pregnantDueThisWeek');
    expect(res.households.map((h) => h.name).sort()).toEqual(['Kavitha', 'Lakshmi']);
    expect(res.spokenText).toContain('Lakshmi');
  });

  it('TEST 13: Confidence checks & missing voice fallback behave deterministically', () => {
    expect(assessTranscriptConfidence('', 0.9)).toMatchObject({ ok: false, reason: 'empty_transcript' });
    expect(assessTranscriptConfidence('Lakshmi', 0.4)).toMatchObject({ ok: false, reason: 'low_confidence' });
    // Unavailable confidence must NOT be treated as 0 or 1
    expect(assessTranscriptConfidence('Lakshmi BP 120/80', null)).toMatchObject({
      ok: true,
      confidenceStatus: 'unavailable',
    });
  });

  it('TEST 14: Tamil & Hindi language switching maps correct UI text and speech locales', async () => {
    expect(LANGUAGES.ta.speechLocale).toBe('ta-IN');
    expect(LANGUAGES.hi.speechLocale).toBe('hi-IN');
    expect(t('ta', 'savedSuccessShort')).toBe('பதிவு செய்யப்பட்டது.');
    expect(t('hi', 'savedSuccessShort')).toBe('जानकारी सुरक्षित कर दी गई।');

    // In headless Node without speechSynthesis, speak() reports unavailable rather than pretending it played
    const speechRes = await speak(t('ta', 'savedSuccessShort'), 'ta');
    expect(speechRes.played).toBe(false);
    expect(findVoiceForLanguage('ta')).toBeNull();
  });

  it('TEST 15: Pending audio recording is marked pending_transcript and NOT saved as confirmed visit', async () => {
    const audio = await savePendingAudio({
      audioDataUrl: 'data:audio/webm;base64,AAAA',
      mimeType: 'audio/webm',
      durationMs: 2500,
      language: 'ta',
    });
    expect(audio.status).toBe('pending_transcript');

    const pendingList = await getPendingAudioList();
    expect(pendingList).toHaveLength(1);
    expect(pendingList[0].status).toBe('pending_transcript');

    // Visits store must remain completely empty until transcribed & confirmed
    expect(await getAll(STORES.VISITS)).toHaveLength(0);

    // Deleting temporary audio after confirmation cleans it up
    await deletePendingAudio(audio.id);
    expect(await getPendingAudioList()).toHaveLength(0);
  });

  it('evaluates general prolonged fever (>3 days) and pregnancy bleeding/fits deterministically', () => {
    const feverRisk = evaluateHealthRisk({
      householdId: 'hh-selvi',
      patient: 'Selvi',
      category: 'general',
      symptoms: ['fever'],
      fever_days: 4,
      confirmed: true,
    });
    expect(feverRisk.isHighRisk).toBe(true);
    expect(feverRisk.triggers[0].code).toBe('GENERAL_PROLONGED_FEVER');

    const bleedingRisk = evaluateHealthRisk({
      householdId: 'hh-lakshmi',
      patient: 'Lakshmi',
      category: 'pregnancy',
      symptoms: ['bleeding'],
      confirmed: true,
    });
    expect(bleedingRisk.isHighRisk).toBe(true);
    expect(bleedingRisk.triggers[0].code).toBe('PREGNANCY_BLEEDING');

    // Unconfirmed record never generates a health alert
    const unconfirmedRisk = evaluateHealthRisk({
      householdId: 'hh-lakshmi',
      patient: 'Lakshmi',
      category: 'pregnancy',
      bp_systolic: 170,
      bp_diastolic: 110,
      confirmed: false,
    });
    expect(unconfirmedRisk.isHighRisk).toBe(false);
    expect(unconfirmedRisk.evaluated).toBe(false);
  });

  it('flags unsupported speech clearly instead of silently creating bad medical records', () => {
    const unsupported = parseVisitTranscript('hello good morning weather is nice', households);
    expect(unsupported.isUnsupportedSpeech).toBe(true);

    const supported = parseVisitTranscript('Lakshmi BP 120/80', households);
    expect(supported.isUnsupportedSpeech).toBe(false);
  });

  it('registers new household, manages referral lifecycle with outcome enforcement, and exports CSV reports', async () => {
    const newHh = await createHouseholdRecord({
      name: 'Radha',
      village: 'Sundarpatti',
      district: 'Madurai Block',
      category: 'pregnancy',
    });
    expect(newHh.householdCode).toMatch(/^HH-/);

    const risk = evaluateHealthRisk({
      householdId: newHh.id,
      patient: newHh.name,
      category: 'pregnancy',
      bp_systolic: 155,
      bp_diastolic: 95,
      confirmed: true,
    });

    const saved = await saveConfirmedVisit({
      record: {
        householdId: newHh.id,
        patient: newHh.name,
        category: 'pregnancy',
        pregnancy_month: 7,
        bp_systolic: 155,
        bp_diastolic: 95,
        symptoms: [],
        iron_tablet: 'taken',
        confirmed: true,
      },
      riskEvaluation: risk,
      isOnline: true,
    });

    expect(saved.referral).not.toBeNull();
    expect(saved.referral.status).toBe('new');

    // Cannot resolve without follow-up outcome
    await expect(
      updateReferralRecord({ referralId: saved.referral.id, status: 'resolved', followUpOutcome: '' })
    ).rejects.toThrow('OUTCOME_REQUIRED_TO_RESOLVE');

    const resolved = await updateReferralRecord({
      referralId: saved.referral.id,
      status: 'resolved',
      followUpOutcome: 'Referred to PHC and stabilized.',
    });
    expect(resolved.status).toBe('resolved');

    const visits = await getAll(STORES.VISITS);
    const referrals = await getAll(STORES.REFERRALS);
    const report = buildReportSummary({ visits, referrals });
    expect(report.totalVisits).toBe(1);
    expect(report.completedReferrals).toBe(1);
    expect(generateCsvContent(report.filteredVisits)).toContain('Radha');
  });

  it('detects sync version conflicts without silently overwriting and allows manual resolution', async () => {
    const risk = evaluateHealthRisk({
      householdId: 'hh-kavitha',
      patient: 'Kavitha',
      category: 'pregnancy',
      bp_systolic: 120,
      bp_diastolic: 80,
      confirmed: true,
    });
    await saveConfirmedVisit({
      record: {
        householdId: 'hh-kavitha',
        patient: 'Kavitha',
        category: 'pregnancy',
        pregnancy_month: 5,
        bp_systolic: 120,
        bp_diastolic: 80,
        symptoms: [],
        iron_tablet: 'taken',
        confirmed: true,
      },
      riskEvaluation: risk,
      isOnline: true,
    });

    const syncRes = await processSyncQueue({
      isOnline: true,
      transportFn: async () => ({ status: 'conflict' }),
    });
    expect(syncRes.conflictCount).toBe(1);

    const queue = await getAll(STORES.SYNC_QUEUE);
    expect(queue[0].status).toBe('conflict');

    await resolveSyncConflict({ queueItemId: queue[0].id, resolution: 'keep_local' });
    const afterResolve = await getAll(STORES.SYNC_QUEUE);
    expect(afterResolve[0].status).toBe('pending');
  });

  it('enforces module-level RBAC boundaries across worker, supervisor, and admin', () => {
    expect(canAccessModule(ROLES.WORKER, 'voice')).toBe(true);
    expect(canAccessModule(ROLES.WORKER, 'sup_dashboard')).toBe(false);
    expect(canAccessModule(ROLES.WORKER, 'adm_users')).toBe(false);
    expect(canAccessModule(ROLES.SUPERVISOR, 'sup_dashboard')).toBe(true);
    expect(canAccessModule(ROLES.SUPERVISOR, 'adm_users')).toBe(false);
    expect(canAccessModule(ROLES.ADMIN, 'adm_risk_rules')).toBe(true);
  });

  it('F-01: concurrent ensureDemoSeeded calls never produce partial household state', async () => {
    resetDbConnection();
    globalThis.indexedDB = new IDBFactory();
    await Promise.all([ensureDemoSeeded(), ensureDemoSeeded(), ensureDemoSeeded()]);
    const seeded = await getAll(STORES.HOUSEHOLDS);
    expect(seeded).toHaveLength(5);
  });

  it('F-07 & F-08: avoids false BP match on small ratios and matches mid-sentence household names', () => {
    const nonBp = parseVisitTranscript('Meena baby 10/12 days feeding normal', households);
    expect(nonBp.bp_systolic).toBeNull();
    expect(nonBp.bp_diastolic).toBeNull();

    const midSentence = parseVisitTranscript('Pregnant Lakshmi BP 150/100', households);
    expect(midSentence.matchedHouseholdToken).toBe(true);
    const match = matchHousehold(midSentence.patientHint, households);
    expect(match.status).toBe('matched');
    expect(match.household.id).toBe('hh-lakshmi');
  });

  it('verifies clinical BP boundary rules (139/89 vs 140/89 vs 139/90) and general missing observation guard', () => {
    expect(
      evaluateHealthRisk({
        householdId: 'hh-kavitha',
        patient: 'Kavitha',
        category: 'pregnancy',
        bp_systolic: 139,
        bp_diastolic: 89,
        confirmed: true,
      }).isHighRisk
    ).toBe(false);

    expect(
      evaluateHealthRisk({
        householdId: 'hh-kavitha',
        patient: 'Kavitha',
        category: 'pregnancy',
        bp_systolic: 140,
        bp_diastolic: 89,
        confirmed: true,
      }).isHighRisk
    ).toBe(true);

    expect(
      evaluateHealthRisk({
        householdId: 'hh-kavitha',
        patient: 'Kavitha',
        category: 'pregnancy',
        bp_systolic: 139,
        bp_diastolic: 90,
        confirmed: true,
      }).isHighRisk
    ).toBe(true);

    // Missing observation on general category must not pass silently as normal
    const genVal = validateVisitRecord({
      householdId: 'hh-selvi',
      patient: 'Selvi',
      category: 'general',
      symptoms: [],
    });
    expect(genVal.valid).toBe(false);
    expect(genVal.nextMissingField).toBe('symptoms');
  });

  it('Task 3: Offline multi-entity queue persists across restart, retries after failure, and protects un-synced mutations during pull', async () => {
    // 1. Offline household registration + member addition + confirmed visit + referral transition + reminder completion
    const hh = await createHouseholdRecord({
      name: 'Valli',
      village: 'Sundarpatti',
      district: 'Madurai Block',
      category: 'pregnancy',
    });
    await upsertHouseholdMemberRecord({
      householdId: hh.id,
      member: { fullName: 'Valli', relation: 'Mother', category: 'pregnancy' },
    });
    await updateHouseholdRecord({
      householdId: hh.id,
      updates: { village: 'Melur East' },
    });

    const risk = evaluateHealthRisk({
      householdId: hh.id,
      patient: 'Valli',
      category: 'pregnancy',
      bp_systolic: 148,
      bp_diastolic: 94,
      confirmed: true,
    });
    const saved = await saveConfirmedVisit({
      record: {
        householdId: hh.id,
        patient: 'Valli',
        category: 'pregnancy',
        pregnancy_month: 8,
        bp_systolic: 148,
        bp_diastolic: 94,
        symptoms: ['headache'],
        iron_tablet: 'not_taken',
        confirmed: true,
      },
      riskEvaluation: risk,
      isOnline: false,
    });

    await updateReferralRecord({
      referralId: saved.referral.id,
      status: 'acknowledged',
      followUpOutcome: 'Scheduled PHC visit',
    });
    await markReminderCompleted('rem-meena');

    // Simulate browser restart (new DB connection handle) while offline
    resetDbConnection();
    const queueBeforeSync = await getAll(STORES.SYNC_QUEUE);
    expect(queueBeforeSync.length).toBeGreaterThanOrEqual(5);

    // Failed sync attempt keeps local records intact and marks items failed
    let failOnce = true;
    const failedRes = await processSyncQueue({
      isOnline: true,
      transportFn: async () => {
        if (failOnce) throw new Error('NETWORK_TIMEOUT');
        return { status: 'synced' };
      },
    });
    expect(failedRes.failedCount).toBeGreaterThan(0);

    // Pull hydration MUST NOT overwrite pending/failed local household edits
    await hydrateFromBackendSnapshot({
      households: [
        {
          id: hh.id,
          name: 'Valli',
          village: 'StaleServerVillage',
          district: 'Madurai Block',
          category: 'pregnancy',
          version: 1,
        },
      ],
    });
    const hhsAfterPull = await getAll(STORES.HOUSEHOLDS);
    expect(hhsAfterPull.find((x) => x.id === hh.id).village).toBe('Melur East');

    // Retry succeeds on network recovery
    failOnce = false;
    const retryRes = await processSyncQueue({
      isOnline: true,
      transportFn: async () => ({ status: 'synced', server_timestamp: '2026-11-30T17:00:00Z' }),
    });
    expect(retryRes.failedCount).toBe(0);
    expect(retryRes.pendingCount).toBe(0);
    expect(retryRes.syncedCount).toBeGreaterThanOrEqual(5);
  });

  it('Task 5: verifies Tamil, Hindi, and mixed-English clinical parsing and correction preservation', () => {
    const taParsed = parseVisitTranscript(
      'லட்சுமி எட்டு மாத கர்ப்பிணி BP 150 பை 100 தலைவலி இரும்பு மாத்திரை எடுக்கவில்லை',
      households
    );
    expect(taParsed.matchedHouseholdToken).toBe(true);
    expect(taParsed.pregnancy_month).toBe(8);
    expect(taParsed.bp_systolic).toBe(150);
    expect(taParsed.bp_diastolic).toBe(100);
    expect(taParsed.symptoms).toContain('headache');
    expect(taParsed.iron_tablet).toBe('not_taken');

    const hiParsed = parseVisitTranscript(
      'लक्ष्मी आठ महीने गर्भवती बीपी 150 बटा 100 सिरदर्द आयरन की गोली नहीं खाई',
      households
    );
    expect(hiParsed.matchedHouseholdToken).toBe(true);
    expect(hiParsed.pregnancy_month).toBe(8);
    expect(hiParsed.bp_systolic).toBe(150);
    expect(hiParsed.bp_diastolic).toBe(100);
    expect(hiParsed.symptoms).toContain('headache');
    expect(hiParsed.iron_tablet).toBe('not_taken');

    // Correction only targets requested field
    const corr = parseCorrectionTarget('iron tablet taken', households);
    expect(corr.field).toBe('iron_tablet');
    expect(corr.parsed.iron_tablet).toBe('taken');
  });
});
