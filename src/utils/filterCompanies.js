import { parseIsoDate } from './normalize.js';

export const DEFAULT_FILTERS = {
  state: '',
  status: '',
  dateFrom: '',
  dateTo: '',
  capitalMin: '',
  capitalMax: '',
};

/**
 * Derives unique filter options and dataset bounds dynamically from the dataset.
 */
export function deriveFilterOptions(companies) {
  const statesSet = new Set();
  const statusesSet = new Set();
  let minDate = '';
  let maxDate = '';
  let minCapital = Infinity;
  let maxCapital = -Infinity;

  for (const company of companies) {
    if (company.state) statesSet.add(company.state);
    if (company.status) statusesSet.add(company.status);
    if (company.incorporated) {
      if (!minDate || company.incorporated < minDate) minDate = company.incorporated;
      if (!maxDate || company.incorporated > maxDate) maxDate = company.incorporated;
    }
    const cap = Number(company.paid_up_capital_inr);
    if (Number.isFinite(cap)) {
      if (cap < minCapital) minCapital = cap;
      if (cap > maxCapital) maxCapital = cap;
    }
  }

  return {
    states: Array.from(statesSet).sort((a, b) => a.localeCompare(b)),
    statuses: Array.from(statusesSet).sort((a, b) => a.localeCompare(b)),
    minDate,
    maxDate,
    minCapital: Number.isFinite(minCapital) ? minCapital : 0,
    maxCapital: Number.isFinite(maxCapital) ? maxCapital : 0,
  };
}

/**
 * Checks whether any filter field currently has a non-empty value.
 */
export function hasActiveFilters(filters) {
  return Boolean(
    filters.state ||
      filters.status ||
      filters.dateFrom ||
      filters.dateTo ||
      filters.capitalMin !== '' ||
      filters.capitalMax !== ''
  );
}

/**
 * Counts how many individual filter categories are active.
 */
export function countActiveFilters(filters) {
  let count = 0;
  if (filters.state) count += 1;
  if (filters.status) count += 1;
  if (filters.dateFrom || filters.dateTo) count += 1;
  if (filters.capitalMin !== '' || filters.capitalMax !== '') count += 1;
  return count;
}

/**
 * Validates range inputs (date range and paid-up capital range).
 */
export function validateFilters(filters) {
  const errors = {
    date: '',
    capital: '',
  };

  if (filters.dateFrom && filters.dateTo) {
    const fromMs = parseIsoDate(filters.dateFrom);
    const toMs = parseIsoDate(filters.dateTo);
    if (fromMs !== null && toMs !== null && fromMs > toMs) {
      errors.date = '"From" date cannot be later than "To" date.';
    }
  }

  const hasMin = filters.capitalMin !== '' && filters.capitalMin !== null && filters.capitalMin !== undefined;
  const hasMax = filters.capitalMax !== '' && filters.capitalMax !== null && filters.capitalMax !== undefined;

  const minVal = hasMin ? Number(filters.capitalMin) : null;
  const maxVal = hasMax ? Number(filters.capitalMax) : null;

  if (hasMin && (!Number.isFinite(minVal) || minVal < 0)) {
    errors.capital = 'Minimum capital must be a valid non-negative amount in INR.';
  } else if (hasMax && (!Number.isFinite(maxVal) || maxVal < 0)) {
    errors.capital = 'Maximum capital must be a valid non-negative amount in INR.';
  } else if (hasMin && hasMax && minVal > maxVal) {
    errors.capital = 'Minimum paid-up capital cannot exceed maximum paid-up capital.';
  }

  return {
    isValid: !errors.date && !errors.capital,
    errors,
  };
}

/**
 * Executes the exact 4-stage filtering pipeline before search runs:
 *   1. State filter
 *   2. Company status filter
 *   3. Incorporation date range (inclusive)
 *   4. Paid-up capital range in INR (inclusive)
 */
export function filterCompanies(companies, filters) {
  const validation = validateFilters(filters);
  if (!validation.isValid) {
    return {
      filtered: [],
      validation,
    };
  }

  const fromMs = filters.dateFrom ? parseIsoDate(filters.dateFrom) : null;
  const toMs = filters.dateTo ? parseIsoDate(filters.dateTo) : null;
  const minCap = filters.capitalMin !== '' ? Number(filters.capitalMin) : null;
  const maxCap = filters.capitalMax !== '' ? Number(filters.capitalMax) : null;

  // Stage 1: State filter
  let result = companies;
  if (filters.state) {
    result = result.filter((c) => c.state === filters.state);
  }

  // Stage 2: Company status filter
  if (filters.status) {
    result = result.filter((c) => c.status === filters.status);
  }

  // Stage 3: Incorporation date range (inclusive)
  if (fromMs !== null || toMs !== null) {
    result = result.filter((c) => {
      const dateMs = c._dateMs ?? parseIsoDate(c.incorporated);
      if (dateMs === null) return false;
      if (fromMs !== null && dateMs < fromMs) return false;
      if (toMs !== null && dateMs > toMs) return false;
      return true;
    });
  }

  // Stage 4: Paid-up capital range (inclusive)
  if (minCap !== null || maxCap !== null) {
    result = result.filter((c) => {
      const cap = Number(c.paid_up_capital_inr);
      if (!Number.isFinite(cap)) return false;
      if (minCap !== null && cap < minCap) return false;
      if (maxCap !== null && cap > maxCap) return false;
      return true;
    });
  }

  return {
    filtered: result,
    validation,
  };
}
