/**
 * Fuzzy household matching against stored IndexedDB households.
 * Never silently assigns an uncertain or ambiguous household.
 */

function levenshtein(a, b) {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function similarity(a, b) {
  if (!a || !b) return 0;
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (cleanA === cleanB) return 1;
  const maxLen = Math.max(cleanA.length, cleanB.length);
  if (maxLen === 0) return 0;
  return 1 - levenshtein(cleanA, cleanB) / maxLen;
}

/**
 * Matches a spoken transcript (or extracted name hint) against households.
 * Returns:
 * - { status: 'matched', household, score, candidates }
 * - { status: 'ambiguous', candidates }
 * - { status: 'unknown', candidates: [] }
 */
export function matchHousehold(transcriptOrName, households = []) {
  const input = String(transcriptOrName || '').trim();
  if (!input || households.length === 0) {
    return { status: 'unknown', candidates: [] };
  }

  // Tokenize spoken input to compare each token against household names & aliases
  const tokens = input
    .split(/[\s,.;:!?/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) {
    tokens.push(input);
  }

  const scored = households.map((hh) => {
    const names = [hh.name, ...(hh.aliases || [])].filter(Boolean);
    let bestScore = 0;

    for (const candidateName of names) {
      // Full-string exact substring check
      if (input.toLowerCase().includes(candidateName.toLowerCase())) {
        bestScore = Math.max(bestScore, 0.99);
      }
      for (const token of tokens) {
        const sim = similarity(token, candidateName);
        if (sim > bestScore) {
          bestScore = sim;
        }
      }
    }

    return { household: hh, score: bestScore };
  });

  scored.sort((a, b) => b.score - a.score);

  const top = scored[0];
  const second = scored[1];

  // Threshold below 0.58 => unknown household
  if (!top || top.score < 0.58) {
    return { status: 'unknown', candidates: [] };
  }

  // If top two households are closely matched (e.g., within 0.12 and second >= 0.58), ask worker to confirm
  if (second && second.score >= 0.58 && top.score - second.score <= 0.12 && top.score < 0.98) {
    return {
      status: 'ambiguous',
      candidates: [top.household, second.household],
    };
  }

  return {
    status: 'matched',
    household: top.household,
    score: top.score,
    candidates: [top.household],
  };
}
