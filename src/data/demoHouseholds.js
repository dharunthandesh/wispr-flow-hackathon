/**
 * Five fictional demo households, demo workers, versioned clinical rules, and configurable incentive criteria.
 * IMPORTANT: Clinical thresholds and incentive rules are configurable prototype defaults
 * requiring qualified medical and government programme review before real deployment.
 */

export const DEFAULT_RISK_THRESHOLDS = {
  pregnancySystolicMax: 140,
  pregnancyDiastolicMax: 90,
  generalFeverDaysMax: 3,
  tbConsecutiveMissedMax: 2,
};

export const INITIAL_VERSIONED_RISK_RULES = [
  {
    id: 'rule-preg-bp',
    code: 'PREGNANCY_HIGH_BP',
    version: '1.0.0',
    category: 'pregnancy',
    thresholds: { systolicMax: 140, diastolicMax: 90 },
    description: 'Pregnancy systolic BP >= 140 OR diastolic BP >= 90 triggers same-day PHC referral.',
    isActive: true,
    updatedAt: '2026-11-30T00:00:00Z',
  },
  {
    id: 'rule-preg-bleed',
    code: 'PREGNANCY_BLEEDING',
    version: '1.0.0',
    category: 'pregnancy',
    thresholds: { symptom: 'bleeding' },
    description: 'Reported vaginal bleeding during pregnancy triggers immediate PHC referral.',
    isActive: true,
    updatedAt: '2026-11-30T00:00:00Z',
  },
  {
    id: 'rule-preg-fits',
    code: 'PREGNANCY_FITS',
    version: '1.0.0',
    category: 'pregnancy',
    thresholds: { symptom: 'fits' },
    description: 'Reported fits or seizures during pregnancy triggers immediate PHC referral.',
    isActive: true,
    updatedAt: '2026-11-30T00:00:00Z',
  },
  {
    id: 'rule-newborn-feed',
    code: 'NEWBORN_NOT_FEEDING',
    version: '1.0.0',
    category: 'newborn',
    thresholds: { babyFeeding: 'not_feeding' },
    description: 'Newborn not feeding triggers immediate PHC referral.',
    isActive: true,
    updatedAt: '2026-11-30T00:00:00Z',
  },
  {
    id: 'rule-fever',
    code: 'GENERAL_PROLONGED_FEVER',
    version: '1.0.0',
    category: 'general',
    thresholds: { feverDaysMax: 3 },
    description: 'Fever lasting more than 3 days triggers PHC referral.',
    isActive: true,
    updatedAt: '2026-11-30T00:00:00Z',
  },
  {
    id: 'rule-tb',
    code: 'TB_MISSED_DOSES',
    version: '1.0.0',
    category: 'tb',
    thresholds: { consecutiveMissedMax: 2 },
    description: 'Two or more consecutive missed TB doses trigger PHC referral.',
    isActive: true,
    updatedAt: '2026-11-30T00:00:00Z',
  },
];

export const DEFAULT_INCENTIVE_RULES = {
  requireCompletedAndConfirmed: true,
  eligibleCategories: ['pregnancy', 'newborn', 'tb'],
  requireSyncedForClaim: false,
  ruleVersion: '1.0.0',
  note: 'Configurable prototype criteria. Does not represent official government incentive payment amounts or approval.',
};

export function createDemoWorkers() {
  return [
    {
      id: 'wrk-anitha',
      workerCode: 'TN-ASHA-101',
      fullName: 'Anitha Devi',
      village: 'Sundarpatti',
      district: 'Madurai Block',
      preferredLanguage: 'ta',
      status: 'active',
    },
    {
      id: 'wrk-priya',
      workerCode: 'BR-ASHA-204',
      fullName: 'Priya Kumari',
      village: 'Rampur',
      district: 'Patna Rural',
      preferredLanguage: 'hi',
      status: 'active',
    },
  ];
}

export function createDemoHouseholds(now = new Date()) {
  const isoDay = (offsetDays) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  return [
    {
      id: 'hh-lakshmi',
      householdCode: 'HH-TN-001',
      name: 'Lakshmi',
      aliases: ['lakshmi', 'laxmi', 'லக்ஷ்மி', 'லட்சுமி', 'लक्ष्मी'],
      village: 'Sundarpatti',
      district: 'Madurai Block',
      assignedWorkerId: 'wrk-anitha',
      assignedWorkerName: 'Anitha Devi',
      category: 'pregnancy',
      pregnancy_month: 8,
      last_bp_systolic: 150,
      last_bp_diastolic: 100,
      last_bp: '150/100',
      symptoms: ['headache'],
      iron_tablet: 'not_taken',
      next_visit_date: isoDay(0),
      next_visit_label: { ta: 'இன்று', hi: 'आज' },
      last_visit_date: isoDay(-7),
      version: 1,
      members: [
        { id: 'mem-lakshmi', fullName: 'Lakshmi', relation: 'Mother', ageLabel: '26 yrs', category: 'pregnancy' },
      ],
      summary: {
        ta: '8 மாத கர்ப்பிணி • கடைசி BP: 150/100 • தலைவலி • இரும்பு மாத்திரை எடுக்கவில்லை',
        hi: '8 महीने की गर्भवती • पिछला BP: 150/100 • सिरदर्द • आयरन गोली नहीं खाई',
      },
    },
    {
      id: 'hh-meena',
      householdCode: 'HH-TN-002',
      name: 'Meena',
      aliases: ['meena', 'mina', 'மீனா', 'मीना'],
      village: 'Sundarpatti',
      district: 'Madurai Block',
      assignedWorkerId: 'wrk-anitha',
      assignedWorkerName: 'Anitha Devi',
      category: 'newborn',
      baby_dob: isoDay(-12),
      baby_age_days: 12,
      baby_feeding: 'normal',
      next_visit_date: isoDay(0),
      next_visit_label: { ta: 'இன்று நிலுவை', hi: 'आज बाकी' },
      last_visit_date: isoDay(-5),
      version: 1,
      members: [
        { id: 'mem-meena-m', fullName: 'Meena', relation: 'Mother', ageLabel: '23 yrs', category: 'general' },
        { id: 'mem-meena-b', fullName: 'Baby of Meena', relation: 'Newborn', ageLabel: '12 days', dob: isoDay(-12), category: 'newborn' },
      ],
      summary: {
        ta: 'பச்சிளம் குழந்தை (12 நாட்கள்) • 5 நாட்களுக்கு முன் பார்வை • பால் குடித்தல்: சாதாரணம்',
        hi: 'नवजात शिशु (12 दिन) • 5 दिन पहले दौरा • दूध पीना: सामान्य',
      },
    },
    {
      id: 'hh-raju',
      householdCode: 'HH-TN-003',
      name: 'Raju',
      aliases: ['raju', 'raj', 'ராஜு', 'राजू'],
      village: 'Melur East',
      district: 'Madurai Block',
      assignedWorkerId: 'wrk-anitha',
      assignedWorkerName: 'Anitha Devi',
      category: 'tb',
      treatment_status: 'ongoing',
      tb_missed_doses: 2,
      next_visit_date: isoDay(0),
      next_visit_label: { ta: 'இன்று பின்தொடர்தல்', hi: 'आज फॉलो-अप' },
      last_visit_date: isoDay(-3),
      version: 1,
      members: [
        { id: 'mem-raju', fullName: 'Raju', relation: 'Primary', ageLabel: '42 yrs', category: 'tb' },
      ],
      summary: {
        ta: 'TB சிகிச்சை தொடர்ந்து • 2 நாட்கள் தொடர்ந்து மாத்திரை தவறியது',
        hi: 'TB इलाज जारी • लगातार 2 दिन दवा छूटी',
      },
    },
    {
      id: 'hh-kavitha',
      householdCode: 'HH-TN-004',
      name: 'Kavitha',
      aliases: ['kavitha', 'kavita', 'கவிதா', 'कविता'],
      village: 'Sundarpatti',
      district: 'Madurai Block',
      assignedWorkerId: 'wrk-anitha',
      assignedWorkerName: 'Anitha Devi',
      category: 'pregnancy',
      pregnancy_month: 5,
      last_bp_systolic: 120,
      last_bp_diastolic: 80,
      last_bp: '120/80',
      symptoms: [],
      iron_tablet: 'taken',
      next_visit_date: isoDay(3),
      next_visit_label: { ta: '3 நாட்களில்', hi: '3 दिन में' },
      last_visit_date: isoDay(-11),
      version: 1,
      members: [
        { id: 'mem-kavitha', fullName: 'Kavitha', relation: 'Mother', ageLabel: '24 yrs', category: 'pregnancy' },
      ],
      summary: {
        ta: '5 மாத கர்ப்பிணி • கடைசி BP: 120/80 • அறிகுறி இல்லை • இரும்பு மாத்திரை எடுத்தார்',
        hi: '5 महीने की गर्भवती • पिछला BP: 120/80 • कोई लक्षण नहीं • आयरन गोली खाई',
      },
    },
    {
      id: 'hh-selvi',
      householdCode: 'HH-TN-005',
      name: 'Selvi',
      aliases: ['selvi', 'chelvi', 'செல்வி', 'सेल्वी'],
      village: 'Melur East',
      district: 'Madurai Block',
      assignedWorkerId: 'wrk-anitha',
      assignedWorkerName: 'Anitha Devi',
      category: 'general',
      condition: 'Diabetes follow-up',
      condition_local: { ta: 'சர்க்கரை நோய் பின்தொடர்தல்', hi: 'शुगर (मधुमेह) फॉलो-अप' },
      next_visit_date: isoDay(1),
      next_visit_label: { ta: 'நாளை நிலுவை', hi: 'कल बाकी' },
      last_visit_date: isoDay(-7),
      version: 1,
      members: [
        { id: 'mem-selvi', fullName: 'Selvi', relation: 'Primary', ageLabel: '49 yrs', category: 'general' },
      ],
      summary: {
        ta: 'சர்க்கரை நோய் பின்தொடர்தல் • 7 நாட்களுக்கு முன் பார்வை',
        hi: 'शुगर फॉलो-अप • 7 दिन पहले दौरा',
      },
    },
  ];
}

export function createDemoReminders(now = new Date()) {
  const isoDay = (offsetDays) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  return [
    {
      id: 'rem-meena',
      householdId: 'hh-meena',
      householdName: 'Meena',
      workerId: 'wrk-anitha',
      category: 'newborn',
      dueDate: isoDay(0),
      status: 'pending',
      reason: {
        ta: 'பச்சிளம் குழந்தை பின்தொடர்தல் நிலுவை',
        hi: 'नवजात शिशु फॉलो-अप बाकी',
      },
    },
    {
      id: 'rem-raju',
      householdId: 'hh-raju',
      householdName: 'Raju',
      workerId: 'wrk-anitha',
      category: 'tb',
      dueDate: isoDay(0),
      status: 'pending',
      reason: {
        ta: 'TB மாத்திரை பின்தொடர்தல்',
        hi: 'TB दवा फॉलो-अप',
      },
    },
    {
      id: 'rem-lakshmi',
      householdId: 'hh-lakshmi',
      householdName: 'Lakshmi',
      workerId: 'wrk-anitha',
      category: 'pregnancy',
      dueDate: isoDay(0),
      status: 'pending',
      reason: {
        ta: 'கர்ப்பிணி பரிசோதனை',
        hi: 'गर्भावस्था जांच',
      },
    },
    {
      id: 'rem-selvi',
      householdId: 'hh-selvi',
      householdName: 'Selvi',
      workerId: 'wrk-anitha',
      category: 'general',
      dueDate: isoDay(1),
      status: 'pending',
      reason: {
        ta: 'சர்க்கரை நோய் பின்தொடர்தல்',
        hi: 'शुगर फॉलो-अप',
      },
    },
    {
      id: 'rem-kavitha',
      householdId: 'hh-kavitha',
      householdName: 'Kavitha',
      workerId: 'wrk-anitha',
      category: 'pregnancy',
      dueDate: isoDay(3),
      status: 'pending',
      reason: {
        ta: '5 மாத கர்ப்பிணி பின்தொடர்தல்',
        hi: '5 माह गर्भवती फॉलो-अप',
      },
    },
  ];
}
