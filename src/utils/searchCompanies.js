import { MAX_QUERY_LENGTH, normalizeCin, normalizeText, parseIsoDate } from './normalize.js';
import { calculateFieldSimilarity } from './fuzzySearch.js';

export const FUZZY_THRESHOLD = 70;
export const FALLBACK_LIMIT = 5;
const SCORE_EPSILON = 1e-6;

/**
 * Precomputes normalized search fields once for fast repeated filtering & fuzzy matching.
 */
export function preprocessCompanies(companies) {
  return companies.map((company) => ({
    ...company,
    _normName: normalizeText(company.name),
    _normOldName: company.old_name ? normalizeText(company.old_name) : '',
    _normCin: normalizeCin(company.company_number),
    _dateMs: parseIsoDate(company.incorporated),
  }));
}

/**
 * Tie-breaking comparator required by the specification:
 *   1. Higher paid_up_capital_inr first
 *   2. Earlier incorporation date first
 *   3. Preserve both records deterministically
 */
export function compareTieBreak(a, b) {
  const capDiff = (Number(b.paid_up_capital_inr) || 0) - (Number(a.paid_up_capital_inr) || 0);
  if (capDiff !== 0) return capDiff;

  const dateA = a._dateMs ?? parseIsoDate(a.incorporated) ?? Number.MAX_SAFE_INTEGER;
  const dateB = b._dateMs ?? parseIsoDate(b.incorporated) ?? Number.MAX_SAFE_INTEGER;
  if (dateA !== dateB) return dateA - dateB;

  return 0;
}

/**
 * Scores a single company against normalized text and CIN queries.
 */
function scoreCompany(company, normQuery, cinQuery) {
  const nameScore = normQuery ? calculateFieldSimilarity(normQuery, company._normName) : 0;
  const oldNameScore =
    normQuery && company._normOldName ? calculateFieldSimilarity(normQuery, company._normOldName) : 0;
  const cinScore = cinQuery ? calculateFieldSimilarity(cinQuery, company._normCin) : 0;

  const finalScore = Math.max(nameScore, oldNameScore, cinScore);
  const matchedFields = [];

  if (finalScore > 0) {
    if (Math.abs(cinScore - finalScore) <= SCORE_EPSILON) matchedFields.push('company_number');
    if (Math.abs(nameScore - finalScore) <= SCORE_EPSILON) matchedFields.push('name');
    if (company._normOldName && Math.abs(oldNameScore - finalScore) <= SCORE_EPSILON) {
      matchedFields.push('old_name');
    }
  }

  return {
    company,
    score: finalScore,
    fieldScores: {
      name: nameScore,
      old_name: oldNameScore,
      company_number: cinScore,
    },
    matchedFields,
    matchType: 'fuzzy',
  };
}

/**
 * Exact-match priority rank:
 *   company_number (0) > name (1) > old_name (2)
 */
function getExactPriority(matchedFields) {
  if (matchedFields.includes('company_number')) return 0;
  if (matchedFields.includes('name')) return 1;
  return 2;
}

/**
 * Runs the intelligent search pipeline on the already-filtered company list:
 *   1. Query normalization (with max length safeguard)
 *   2. Exact matching (company_number > name > old_name; preserves duplicates)
 *   3. Fuzzy matching (Damerau-Levenshtein similarity >= 70%)
 *   4. Zero-results fallback (top 3–5 suggestions ranked by similarity + tie-break)
 */
export function searchCompanies(filteredCompanies, rawQuery) {
  const originalQuery = typeof rawQuery === 'string' ? rawQuery : '';
  const wasTruncated = originalQuery.length > MAX_QUERY_LENGTH;
  const safeQuery = wasTruncated ? originalQuery.slice(0, MAX_QUERY_LENGTH) : originalQuery;

  const normQuery = normalizeText(safeQuery);
  const cinQuery = normalizeCin(safeQuery);

  if (!normQuery && !cinQuery) {
    return {
      mode: 'filter_only',
      query: safeQuery,
      wasTruncated,
      results: filteredCompanies.map((company) => ({
        company,
        score: null,
        matchedFields: [],
        matchType: 'filter_only',
      })),
      suggestions: [],
    };
  }

  if (filteredCompanies.length === 0) {
    return {
      mode: 'empty_filtered',
      query: safeQuery,
      wasTruncated,
      results: [],
      suggestions: [],
    };
  }

  // Step 2: Exact Matching across company_number, name, old_name
  const exactMatches = [];
  for (const company of filteredCompanies) {
    const matchedFields = [];
    if (cinQuery && company._normCin === cinQuery) matchedFields.push('company_number');
    if (normQuery && company._normName === normQuery) matchedFields.push('name');
    if (normQuery && company._normOldName && company._normOldName === normQuery) {
      matchedFields.push('old_name');
    }

    if (matchedFields.length > 0) {
      exactMatches.push({
        company,
        score: 100,
        fieldScores: {
          company_number: matchedFields.includes('company_number') ? 100 : 0,
          name: matchedFields.includes('name') ? 100 : 0,
          old_name: matchedFields.includes('old_name') ? 100 : 0,
        },
        matchedFields,
        matchType: 'exact',
      });
    }
  }

  if (exactMatches.length > 0) {
    exactMatches.sort((a, b) => {
      const pDiff = getExactPriority(a.matchedFields) - getExactPriority(b.matchedFields);
      if (pDiff !== 0) return pDiff;
      return compareTieBreak(a.company, b.company);
    });

    return {
      mode: 'exact',
      query: safeQuery,
      wasTruncated,
      results: exactMatches,
      suggestions: [],
    };
  }

  // Step 3: Fuzzy Matching (Damerau-Levenshtein) across all 3 fields
  const scored = filteredCompanies.map((company) => scoreCompany(company, normQuery, cinQuery));

  const fuzzyMatches = scored
    .filter((item) => item.score >= FUZZY_THRESHOLD - SCORE_EPSILON)
    .sort((a, b) => {
      if (Math.abs(b.score - a.score) > SCORE_EPSILON) return b.score - a.score;
      return compareTieBreak(a.company, b.company);
    });

  if (fuzzyMatches.length > 0) {
    return {
      mode: 'fuzzy',
      query: safeQuery,
      wasTruncated,
      results: fuzzyMatches,
      suggestions: [],
    };
  }

  // Step 4: Zero-Results Fallback — top 3–5 companies ranked by similarity + tie-break
  const suggestions = scored
    .sort((a, b) => {
      if (Math.abs(b.score - a.score) > SCORE_EPSILON) return b.score - a.score;
      return compareTieBreak(a.company, b.company);
    })
    .slice(0, FALLBACK_LIMIT)
    .map((item) => ({
      ...item,
      matchType: 'suggestion',
    }));

  return {
    mode: 'fallback',
    query: safeQuery,
    wasTruncated,
    results: [],
    suggestions,
  };
}

/**
 * Generates autocomplete / typeahead suggestions supporting exact, partial/substring,
 * and fuzzy matches across name, old_name, and company_number.
 */
export function getAutocompleteSuggestions(filteredCompanies, rawQuery, limit = 7) {
  const safeQuery = typeof rawQuery === 'string' ? rawQuery.slice(0, MAX_QUERY_LENGTH) : '';
  const normQuery = normalizeText(safeQuery);
  const cinQuery = normalizeCin(safeQuery);

  if (!normQuery && !cinQuery) return [];
  if (filteredCompanies.length === 0) return [];

  const exactAndPartial = [];
  const remaining = [];

  for (const company of filteredCompanies) {
    const exactCin = cinQuery && company._normCin === cinQuery;
    const exactName = normQuery && company._normName === normQuery;
    const exactOld = normQuery && company._normOldName && company._normOldName === normQuery;

    if (exactCin || exactName || exactOld) {
      const matchedFields = [];
      if (exactCin) matchedFields.push('company_number');
      if (exactName) matchedFields.push('name');
      if (exactOld) matchedFields.push('old_name');
      exactAndPartial.push({
        company,
        rank: exactCin ? 0 : exactName ? 1 : 2,
        matchKind: 'exact',
        matchedFields,
        score: 100,
      });
      continue;
    }

    const prefixCin = cinQuery.length >= 2 && company._normCin.startsWith(cinQuery);
    const subCin = cinQuery.length >= 3 && company._normCin.includes(cinQuery);
    const prefixName = normQuery && company._normName.startsWith(normQuery);
    const subName = normQuery && company._normName.includes(normQuery);
    const prefixOld = normQuery && company._normOldName && company._normOldName.startsWith(normQuery);
    const subOld = normQuery && company._normOldName && company._normOldName.includes(normQuery);

    if (prefixCin || subCin || prefixName || subName || prefixOld || subOld) {
      const matchedFields = [];
      if (prefixCin || subCin) matchedFields.push('company_number');
      if (prefixName || subName) matchedFields.push('name');
      if (prefixOld || subOld) matchedFields.push('old_name');

      const rank = prefixCin ? 3 : prefixName ? 4 : prefixOld ? 5 : subCin ? 6 : subName ? 7 : 8;
      exactAndPartial.push({
        company,
        rank,
        matchKind: 'partial',
        matchedFields,
        score: null,
      });
      continue;
    }

    remaining.push(company);
  }

  exactAndPartial.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return compareTieBreak(a.company, b.company);
  });

  if (exactAndPartial.length >= limit) {
    return exactAndPartial.slice(0, limit);
  }

  // Supplement with top fuzzy suggestions when fewer than `limit` partial matches exist
  const needed = limit - exactAndPartial.length;
  const fuzzyCandidates = remaining
    .map((company) => scoreCompany(company, normQuery, cinQuery))
    .filter((item) => item.score >= 45)
    .sort((a, b) => {
      if (Math.abs(b.score - a.score) > SCORE_EPSILON) return b.score - a.score;
      return compareTieBreak(a.company, b.company);
    })
    .slice(0, needed)
    .map((item) => ({
      company: item.company,
      rank: 9,
      matchKind: 'fuzzy',
      matchedFields: item.matchedFields,
      score: item.score,
    }));

  return [...exactAndPartial, ...fuzzyCandidates];
}

/**
 * Sorts result items according to the selected sort option.
 * Preserves search engine relevance ranking when sortBy === 'relevance'.
 */
export function sortResults(results, sortBy, searchMode) {
  if (!results || results.length <= 1) return results;

  const copy = results.slice();

  switch (sortBy) {
    case 'name_asc':
      return copy.sort((a, b) => {
        const nameCmp = a.company.name.localeCompare(b.company.name);
        if (nameCmp !== 0) return nameCmp;
        return a.company.company_number.localeCompare(b.company.company_number);
      });

    case 'capital_desc':
      return copy.sort((a, b) => {
        const capDiff =
          (Number(b.company.paid_up_capital_inr) || 0) -
          (Number(a.company.paid_up_capital_inr) || 0);
        if (capDiff !== 0) return capDiff;
        return a.company.name.localeCompare(b.company.name);
      });

    case 'date_asc':
      return copy.sort((a, b) => {
        const dA = a.company._dateMs ?? parseIsoDate(a.company.incorporated) ?? Number.MAX_SAFE_INTEGER;
        const dB = b.company._dateMs ?? parseIsoDate(b.company.incorporated) ?? Number.MAX_SAFE_INTEGER;
        if (dA !== dB) return dA - dB;
        return a.company.name.localeCompare(b.company.name);
      });

    case 'date_desc':
      return copy.sort((a, b) => {
        const dA = a.company._dateMs ?? parseIsoDate(a.company.incorporated) ?? 0;
        const dB = b.company._dateMs ?? parseIsoDate(b.company.incorporated) ?? 0;
        if (dB !== dA) return dB - dA;
        return a.company.name.localeCompare(b.company.name);
      });

    case 'relevance':
    default:
      if (searchMode === 'filter_only') {
        return copy.sort((a, b) => compareTieBreak(a.company, b.company));
      }
      return copy;
  }
}

/**
 * Formats a human-readable explanation of which field(s) matched.
 */
export function getMatchReasonLabel(matchedFields, matchType) {
  if (!matchedFields || matchedFields.length === 0) return '';
  const labels = {
    company_number: 'company number',
    name: 'company name',
    old_name: 'previous company name',
  };
  const parts = matchedFields.map((f) => labels[f] || f);
  let joined;
  if (parts.length === 1) joined = parts[0];
  else if (parts.length === 2) joined = `${parts[0]} and ${parts[1]}`;
  else joined = `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;

  return matchType === 'exact' ? `Exact match on ${joined}` : `Matched against ${joined}`;
}
