export const MAX_QUERY_LENGTH = 120;

/**
 * Normalizes general text (company name, old name, or free-text query) for
 * consistent, punctuation- and case-insensitive matching.
 */
export function normalizeText(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes a company registration number (CIN) by lowercasing and stripping
 * spaces/punctuation while preserving its full alphanumeric structure.
 */
export function normalizeCin(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/**
 * Formats a number in Indian Rupee notation with Indian comma separators.
 * Example: 14200000 -> "₹1,42,00,000"
 */
export function formatINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  return inrFormatter.format(num);
}

/**
 * Formats large INR values into a compact label (Cr / L / K) for quick scanning.
 */
export function formatINRCompact(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  if (num >= 1e7) {
    const cr = num / 1e7;
    return `₹${Number.isInteger(cr) ? cr : cr.toFixed(2).replace(/\.?0+$/, '')} Cr`;
  }
  if (num >= 1e5) {
    const l = num / 1e5;
    return `₹${Number.isInteger(l) ? l : l.toFixed(2).replace(/\.?0+$/, '')} L`;
  }
  return formatINR(num);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats an ISO date string (YYYY-MM-DD) safely without timezone drift.
 * Example: "2023-07-22" -> "22 Jul 2023"
 */
export function formatDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '—';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return isoDate;
  return `${day} ${MONTHS[monthIdx]} ${year}`;
}

/**
 * Parses an ISO date string (YYYY-MM-DD) into UTC epoch milliseconds for safe comparisons.
 */
export function parseIsoDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}
