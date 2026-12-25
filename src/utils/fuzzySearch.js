/**
 * Optimal String Alignment (Damerau-Levenshtein) edit distance.
 * Counts insertions, deletions, substitutions, and adjacent transpositions as cost 1.
 */
export function damerauLevenshteinDistance(a, b) {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  // Use 3 rolling rows for O(min(m, n)) memory usage
  let strA = a;
  let strB = b;
  if (lenA < lenB) {
    strA = b;
    strB = a;
  }

  const m = strA.length;
  const n = strB.length;

  let prevPrev = new Array(n + 1).fill(0);
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);

  for (let j = 0; j <= n; j += 1) prev[j] = j;

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const chA = strA.charCodeAt(i - 1);

    for (let j = 1; j <= n; j += 1) {
      const chB = strB.charCodeAt(j - 1);
      const cost = chA === chB ? 0 : 1;

      let val = Math.min(
        prev[j] + 1,       // deletion
        curr[j - 1] + 1,   // insertion
        prev[j - 1] + cost // substitution
      );

      if (
        i > 1 &&
        j > 1 &&
        chA === strB.charCodeAt(j - 2) &&
        strA.charCodeAt(i - 2) === chB
      ) {
        val = Math.min(val, prevPrev[j - 2] + 1); // transposition
      }

      curr[j] = val;
    }

    const tmp = prevPrev;
    prevPrev = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[n];
}

/**
 * Normalized similarity percentage:
 *   Similarity = (1 - Edit Distance / Maximum String Length) × 100
 * Safely handles empty strings.
 */
export function calculateSimilarity(query, target) {
  if (!query || !target) return 0;
  if (query === target) return 100;
  const maxLen = Math.max(query.length, target.length);
  if (maxLen === 0) return 0;
  const distance = damerauLevenshteinDistance(query, target);
  return Math.max(0, (1 - distance / maxLen) * 100);
}

/**
 * Field similarity using the specified formula, plus a sliding-window pass so
 * incomplete names/CINs still score highly against longer registered strings.
 */
export function calculateFieldSimilarity(query, target) {
  if (!query || !target) return 0;
  if (query === target) return 100;

  const full = calculateSimilarity(query, target);
  // Sliding windows on 1–3 character queries would over-match common letters.
  if (query.length < 4) return full;

  if (target.includes(query)) return 100;
  if (target.length <= query.length) return full;

  let best = full;
  const qLen = query.length;
  const lastStart = target.length - qLen;
  for (let i = 0; i <= lastStart; i += 1) {
    const windowScore = calculateSimilarity(query, target.slice(i, i + qLen));
    if (windowScore > best) best = windowScore;
    if (best === 100) return 100;
  }
  return best;
}

/**
 * Merges overlapping or adjacent [start, end) highlight ranges.
 */
function mergeRanges(ranges) {
  if (ranges.length <= 1) return ranges;
  const sorted = ranges.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged = [sorted[0].slice()];
  for (let i = 1; i < sorted.length; i += 1) {
    const last = merged[merged.length - 1];
    const [start, end] = sorted[i];
    if (start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}

/**
 * Converts a text string and [start, end) highlight ranges into safe React segments.
 */
function buildSegments(text, ranges) {
  const merged = mergeRanges(ranges.filter(([s, e]) => s < e && e > 0 && s < text.length));
  if (merged.length === 0) return [{ text, highlight: false }];

  const segments = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    const safeStart = Math.max(cursor, start);
    const safeEnd = Math.min(text.length, end);
    if (safeStart > cursor) {
      segments.push({ text: text.slice(cursor, safeStart), highlight: false });
    }
    if (safeEnd > safeStart) {
      segments.push({ text: text.slice(safeStart, safeEnd), highlight: true });
      cursor = safeEnd;
    }
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlight: false });
  }
  return segments;
}

/**
 * Finds highlight ranges for fuzzy-matched text by highlighting tokens that match
 * closely and aligning characters for single-token identifiers like CINs.
 */
function findFuzzyRanges(text, query, isCin = false) {
  if (isCin) {
    const qClean = query.toLowerCase().replace(/[^a-z0-9]/g, '');
    const tLower = text.toLowerCase();
    const ranges = [];
    let qi = 0;
    for (let ti = 0; ti < tLower.length && qi < qClean.length; ti += 1) {
      const tc = tLower[ti];
      if (!/[a-z0-9]/.test(tc)) continue;
      if (tc === qClean[qi]) {
        ranges.push([ti, ti + 1]);
        qi += 1;
      } else if (qi + 1 < qClean.length && tc === qClean[qi + 1]) {
        // query had an extra character
        qi += 1;
        ranges.push([ti, ti + 1]);
        qi += 1;
      } else if (ti + 1 < tLower.length && tLower[ti + 1] === qClean[qi]) {
        // target had an extra character; skip ti
        continue;
      } else {
        // substitution; advance both
        qi += 1;
      }
    }
    return ranges;
  }

  // Word-level highlighting for company names / old names
  const queryTokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 0);
  if (queryTokens.length === 0) return [];

  const ranges = [];
  const tokenRegex = /[a-z0-9]+/gi;
  let match;
  while ((match = tokenRegex.exec(text)) !== null) {
    const word = match[0].toLowerCase();
    const start = match.index;
    const end = start + match[0].length;

    const isExactOrSub = queryTokens.some((qt) => word === qt || (qt.length >= 2 && word.includes(qt)));
    if (isExactOrSub) {
      ranges.push([start, end]);
      continue;
    }

    const isFuzzyWord = queryTokens.some((qt) => {
      if (qt.length < 3 || word.length < 3) return false;
      return calculateSimilarity(qt, word) >= 65;
    });
    if (isFuzzyWord) {
      ranges.push([start, end]);
    }
  }

  return ranges;
}

/**
 * Produces an array of { text, highlight } segments for rendering highlighted matches safely.
 *
 * @param {string} text Original display string
 * @param {string} rawQuery Raw user search input
 * @param {'exact'|'substring'|'fuzzy'|'none'} mode Matching mode
 * @param {boolean} isCin Whether the field is a CIN registration number
 */
export function getHighlightSegments(text, rawQuery, mode = 'substring', isCin = false) {
  if (!text) return [];
  const query = (rawQuery || '').trim();
  if (!query || mode === 'none') return [{ text, highlight: false }];

  if (mode === 'exact') {
    return [{ text, highlight: true }];
  }

  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();

  // Direct substring match first
  const directIdx = lowerText.indexOf(lowerQuery);
  if (directIdx !== -1) {
    return buildSegments(text, [[directIdx, directIdx + lowerQuery.length]]);
  }

  // Space/punctuation-stripped substring match for CINs or punctuated names
  if (isCin) {
    const cleanQ = lowerQuery.replace(/[^a-z0-9]/g, '');
    if (cleanQ) {
      const charMap = [];
      let cleanT = '';
      for (let i = 0; i < lowerText.length; i += 1) {
        if (/[a-z0-9]/.test(lowerText[i])) {
          charMap.push(i);
          cleanT += lowerText[i];
        }
      }
      const idx = cleanT.indexOf(cleanQ);
      if (idx !== -1) {
        const start = charMap[idx];
        const end = charMap[idx + cleanQ.length - 1] + 1;
        return buildSegments(text, [[start, end]]);
      }
    }
  }

  // Token-level substring fallback for partial multi-word queries
  if (mode === 'substring') {
    const tokens = lowerQuery.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
    const ranges = [];
    for (const token of tokens) {
      let from = 0;
      let pos;
      while ((pos = lowerText.indexOf(token, from)) !== -1) {
        ranges.push([pos, pos + token.length]);
        from = pos + token.length;
      }
    }
    if (ranges.length > 0) {
      return buildSegments(text, ranges);
    }
  }

  if (mode === 'fuzzy') {
    const fuzzyRanges = findFuzzyRanges(text, query, isCin);
    if (fuzzyRanges.length > 0) {
      return buildSegments(text, fuzzyRanges);
    }
  }

  return [{ text, highlight: false }];
}
