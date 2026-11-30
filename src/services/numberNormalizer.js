/**
 * Deterministic multilingual number normalization for English, Tamil, and Hindi
 * (native scripts + common Romanized/speech-to-text variants).
 */

const TAMIL_DIGITS = {
  '௦': '0', '௧': '1', '௨': '2', '௩': '3', '௪': '4',
  '௫': '5', '௬': '6', '௭': '7', '௮': '8', '௯': '9',
};

const DEVANAGARI_DIGITS = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const WORD_NUMBERS = {
  // English
  zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  hundred: 100,

  // Tamil script
  'பூஜ்ஜியம்': 0, 'ஒன்று': 1, 'ஒண்ணு': 1, 'ஒரு': 1,
  'இரண்டு': 2, 'ரெண்டு': 2, 'மூன்று': 3, 'மூணு': 3,
  'நான்கு': 4, 'நாலு': 4, 'ஐந்து': 5, 'அஞ்சு': 5,
  'ஆறு': 6, 'ஏழு': 7, 'எட்டு': 8, 'ஒன்பது': 9, 'பத்து': 10,
  'பதினொன்று': 11, 'பன்னிரண்டு': 12,
  'இருபது': 20, 'முப்பது': 30, 'நாற்பது': 40, 'ஐம்பது': 50,
  'அறுபது': 60, 'எழுபது': 70, 'எண்பது': 80, 'தொண்ணூறு': 90,
  'நூறு': 100, 'நூற்று': 100,

  // Romanized Tamil
  onnu: 1, ondru: 1, oru: 1, rendu: 2, irandu: 2, moonu: 3, moondru: 3,
  naalu: 4, nangu: 4, anju: 5, aindhu: 5, aaru: 6, ezhu: 7, ettu: 8,
  onbathu: 9, paththu: 10, pathu: 10,
  irupathu: 20, muppathu: 30, naarpathu: 40, aimbathu: 50,
  arupathu: 60, ezhupathu: 70, enbathu: 80, thonnooru: 90,
  nooru: 100, nootru: 100,

  // Hindi Devanagari
  'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5,
  'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'ग्यारह': 11, 'बारह': 12, 'बीस': 20, 'तीस': 30, 'चालीस': 40, 'पचास': 50,
  'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90, 'सौ': 100,
  'एक सौ बीस': 120, 'एक सौ तीस': 130, 'एक सौ चालीस': 140, 'एक सौ पचास': 150,

  // Romanized Hindi
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
  chhah: 6, cheh: 6, saat: 7, aath: 8, nau: 9, das: 10,
  bees: 20, tees: 30, chalis: 40, pachas: 50, pachaas: 50,
  saath: 60, sattar: 70, assi: 80, nabbe: 90, sau: 100,
};

/**
 * Converts Tamil and Devanagari digits to ASCII digits.
 */
export function normalizeUnicodeDigits(text) {
  if (!text) return '';
  return String(text).replace(/[௦-௯०-९]/g, (ch) => TAMIL_DIGITS[ch] ?? DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Converts spoken multi-word numbers (e.g. "one fifty", "ek sau pachas", "நூற்று ஐம்பது",
 * "eight", "எட்டு", "आठ") inside text into normalized ASCII integer tokens.
 */
export function normalizeSpokenNumbers(input) {
  if (!input) return '';
  let text = normalizeUnicodeDigits(String(input));

  // Normalize common multi-word Indian medical speech patterns first
  const phraseReplacements = [
    [/\b(one\s+hundred\s+and\s+fifty|one\s+hundred\s+fifty|one\s+fifty)\b/gi, '150'],
    [/\b(one\s+hundred\s+and\s+forty|one\s+hundred\s+forty|one\s+forty)\b/gi, '140'],
    [/\b(one\s+hundred\s+and\s+thirty|one\s+hundred\s+thirty|one\s+thirty)\b/gi, '130'],
    [/\b(one\s+hundred\s+and\s+twenty|one\s+hundred\s+twenty|one\s+twenty)\b/gi, '120'],
    [/\b(one\s+hundred\s+and\s+ten|one\s+hundred\s+ten|one\s+ten)\b/gi, '110'],
    [/\b(one\s+hundred|a\s+hundred)\b/gi, '100'],
    [/\b(two\s+hundred)\b/gi, '200'],
    [/\b(ek\s+sau\s+pachas|ek\s+sau\s+pachaas)\b/gi, '150'],
    [/\b(ek\s+sau\s+chalis)\b/gi, '140'],
    [/\b(ek\s+sau\s+tees)\b/gi, '130'],
    [/\b(ek\s+sau\s+bees)\b/gi, '120'],
    [/\b(ek\s+sau\s+das)\b/gi, '110'],
    [/\b(ek\s+sau)\b/gi, '100'],
    [/एक\s+सौ\s+(पचास|चालीस|तीस|बीस|दस)/g, (_, unit) => String(100 + (WORD_NUMBERS[unit] || 0))],
    [/एक\s+सौ/g, '100'],
    [/நூற்று\s+(ஐம்பது|நாற்பது|முப்பது|இருபது|பத்து|அறுபது|எழுபது|எண்பது)/g, (_, unit) => String(100 + (WORD_NUMBERS[unit] || 0))],
    [/\b(nootru\s+(aimbathu|naarpathu|muppathu|irupathu|paththu|arupathu|ezhupathu|enbathu))\b/gi, (_, _full, unit) => String(100 + (WORD_NUMBERS[unit.toLowerCase()] || 0))],
  ];

  for (const [pattern, replacement] of phraseReplacements) {
    text = text.replace(pattern, replacement);
  }

  // Split by whitespace while keeping punctuation intact around tokens
  const tokens = text.split(/(\s+|[.,!?;:/])/);
  const out = [];

  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    const clean = raw.toLowerCase().trim();
    if (clean && Object.prototype.hasOwnProperty.call(WORD_NUMBERS, clean)) {
      const val = WORD_NUMBERS[clean];
      // Combine tens + units like "eighty five" -> 85
      if (val >= 20 && val < 100 && val % 10 === 0 && i + 2 < tokens.length) {
        const nextClean = tokens[i + 2].toLowerCase().trim();
        const nextVal = WORD_NUMBERS[nextClean];
        if (nextVal !== undefined && nextVal >= 1 && nextVal <= 9) {
          out.push(String(val + nextVal));
          i += 2;
          continue;
        }
      }
      out.push(String(val));
    } else {
      out.push(raw);
    }
  }

  return out.join('');
}

/**
 * Extracts all integers from a text after multilingual number normalization.
 */
export function extractNormalizedNumbers(input) {
  const normalized = normalizeSpokenNumbers(input);
  const matches = normalized.match(/\d+/g);
  return matches ? matches.map((n) => parseInt(n, 10)) : [];
}
