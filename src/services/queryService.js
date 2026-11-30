import { translations } from '../i18n/translations.js';

/**
 * Deterministic voice Q&A intent matcher and IndexedDB query executor.
 */
export function detectQueryIntent(rawQuestion) {
  const q = String(rawQuestion || '').trim().toLowerCase();
  if (!q) return null;

  // 1. High-risk cases
  if (/(high\s*risk|danger|critical|emergency|அதிக\s*ஆபத்து|ஆபத்து|हाई\s*रिस्क|खतरा|गंभीर)/i.test(q)) {
    return 'highRiskCases';
  }
  // 2. Visits completed this month
  if (/(how\s*many|visits?.*month|month.*visits?|completed|எத்தனை\s*பார்வை|இந்த\s*மாதம்|कितने\s*दौरे|इस\s*महीने|पूरे\s*किए)/i.test(q)) {
    return 'visitsThisMonth';
  }
  // 3. Pregnant women due this week
  if (/(pregnant|pregnancy|anc|கர்ப்பிணி|கர்ப்ப|गर्भवती|गर्भावस्था)/i.test(q)) {
    return 'pregnantDueThisWeek';
  }
  // 4. Newborns needing a visit
  if (/(newborn|baby|infant|பச்சிளம்|குழந்தை|नवजात|शिशु|बच्च)/i.test(q)) {
    return 'newbornsNeedVisit';
  }
  // 5. TB dose due
  if (/(tb|tuberculosis|dose|டிபி|காசநோய்|மருந்து|टीबी|दवा|खुराक)/i.test(q)) {
    return 'tbDoseDue';
  }
  // 6. Pending follow-ups
  if (/(pending|follow\s*up|due|households|நிலுவை|பின்தொடர்தல்|குடும்ப|बाकी|फॉलो|परिवार)/i.test(q)) {
    return 'pendingFollowups';
  }

  return null;
}

export function runVoiceQuery({
  question,
  forcedIntent = null,
  lang = 'ta',
  households = [],
  visits = [],
  reminders = [],
  alerts = [],
  referrals = [],
  now = new Date(),
}) {
  const intent = forcedIntent || detectQueryIntent(question);
  const dict = translations[lang] || translations.ta;

  const todayIso = now.toISOString().slice(0, 10);
  const weekEnd = new Date(now);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const weekEndIso = weekEnd.toISOString().slice(0, 10);
  const monthPrefix = todayIso.slice(0, 7);

  if (!intent) {
    return {
      intent: 'unknown',
      spokenText: dict.queryResponses.unknownQuery,
      households: [],
      count: 0,
    };
  }

  if (intent === 'pregnantDueThisWeek') {
    const pendingHhIds = new Set(
      reminders.filter((r) => r.status === 'pending' && r.dueDate <= weekEndIso).map((r) => r.householdId)
    );
    const matched = households.filter(
      (h) =>
        h.category === 'pregnancy' &&
        (pendingHhIds.has(h.id) || (h.next_visit_date && h.next_visit_date <= weekEndIso))
    );
    return {
      intent,
      spokenText: dict.queryResponses.pregnantDueThisWeek(matched.map((m) => m.name)),
      households: matched,
      count: matched.length,
    };
  }

  if (intent === 'newbornsNeedVisit') {
    const pendingHhIds = new Set(
      reminders.filter((r) => r.status === 'pending').map((r) => r.householdId)
    );
    const matched = households.filter(
      (h) =>
        h.category === 'newborn' &&
        (pendingHhIds.has(h.id) || (h.next_visit_date && h.next_visit_date <= todayIso))
    );
    return {
      intent,
      spokenText: dict.queryResponses.newbornsNeedVisit(matched.map((m) => m.name)),
      households: matched,
      count: matched.length,
    };
  }

  if (intent === 'tbDoseDue') {
    const pendingHhIds = new Set(
      reminders.filter((r) => r.status === 'pending').map((r) => r.householdId)
    );
    const matched = households.filter(
      (h) =>
        h.category === 'tb' &&
        (pendingHhIds.has(h.id) || (h.tb_missed_doses && h.tb_missed_doses > 0))
    );
    return {
      intent,
      spokenText: dict.queryResponses.tbDoseDue(matched.map((m) => m.name)),
      households: matched,
      count: matched.length,
    };
  }

  if (intent === 'pendingFollowups') {
    const pendingHhIds = new Set(
      reminders.filter((r) => r.status === 'pending').map((r) => r.householdId)
    );
    const matched = households.filter((h) => pendingHhIds.has(h.id));
    return {
      intent,
      spokenText: dict.queryResponses.pendingFollowups(matched.map((m) => m.name)),
      households: matched,
      count: matched.length,
    };
  }

  if (intent === 'visitsThisMonth') {
    const monthVisits = visits.filter(
      (v) => v.confirmed && (v.visitDate || v.createdAt || '').startsWith(monthPrefix)
    );
    return {
      intent,
      spokenText: dict.queryResponses.visitsThisMonth(monthVisits.length),
      households: [],
      count: monthVisits.length,
    };
  }

  if (intent === 'highRiskCases') {
    const unresolvedReferralHhIds = new Set(
      referrals.filter((r) => r.status !== 'resolved').map((r) => r.householdId)
    );
    const alertHhIds = new Set(
      alerts.filter((a) => a.status === 'active').map((a) => a.householdId)
    );
    const matched = households.filter((h) =>
      referrals.length > 0
        ? unresolvedReferralHhIds.has(h.id)
        : alertHhIds.has(h.id) || h.hasActiveHighRisk
    );
    return {
      intent,
      spokenText: dict.queryResponses.highRiskCases(matched.map((m) => m.name)),
      households: matched,
      count: matched.length,
    };
  }

  return {
    intent: 'unknown',
    spokenText: dict.queryResponses.unknownQuery,
    households: [],
    count: 0,
  };
}
