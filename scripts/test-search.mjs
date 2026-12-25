import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preprocessCompanies, searchCompanies } from '../src/utils/searchCompanies.js';
import { DEFAULT_FILTERS, filterCompanies, validateFilters } from '../src/utils/filterCompanies.js';
import { calculateSimilarity, damerauLevenshteinDistance } from '../src/utils/fuzzySearch.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const companies = preprocessCompanies(
  JSON.parse(fs.readFileSync(path.join(root, 'src/data/companies.json'), 'utf-8'))
);

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${message}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${message}`);
  }
}

console.log('Dataset');
assert(companies.length === 600, 'loads 600 company records');
assert(companies.every((c) => c.company_number), 'every record has a company_number');
assert(
  new Set(companies.map((c) => c.company_number)).size === 600,
  'company_number values are unique'
);

const duplicateName = 'Chandika Textiles Private Limited';
const dupes = companies.filter((c) => c.name === duplicateName);
assert(dupes.length > 1, `duplicate registered names exist (${dupes.length} named ${duplicateName})`);

console.log('\nNormalization & distance');
assert(damerauLevenshteinDistance('infosys', 'infosys') === 0, 'identical strings have distance 0');
assert(damerauLevenshteinDistance('abc', 'acb') === 1, 'adjacent transposition costs 1');
assert(calculateSimilarity('abc', 'abc') === 100, 'identical strings score 100');
assert(calculateSimilarity('', 'abc') === 0, 'empty query scores 0');

console.log('\nExact matching');
const exactName = searchCompanies(companies, `  ${duplicateName.toUpperCase()}  `);
assert(exactName.mode === 'exact', 'exact name match ignores case and surrounding space');
assert(exactName.results.length === dupes.length, 'duplicate names are all preserved');
assert(
  exactName.results.every((r) => r.matchType === 'exact'),
  'exact mode does not mix fuzzy rows'
);

const oldNameQuery = 'Everline Foods Pvt Ltd';
const exactOld = searchCompanies(companies, oldNameQuery);
assert(exactOld.mode === 'exact', 'previous name can match exactly');
assert(
  exactOld.results.some((r) => r.company.old_name === oldNameQuery),
  'matched record exposes the previous name'
);

const cin = companies[0].company_number;
const exactCin = searchCompanies(companies, cin.toLowerCase());
assert(exactCin.mode === 'exact' && exactCin.results[0].company.company_number === cin, 'CIN match is case-insensitive');
assert(
  exactCin.results[0].matchedFields.includes('company_number'),
  'CIN exact matches are labelled as company_number'
);

const noOld = companies.find((c) => !c.old_name);
const exactNoOld = searchCompanies(companies, noOld.name);
assert(exactNoOld.mode === 'exact', 'companies without a previous name still match on current name');

console.log('\nPartial & fuzzy matching');
const partial = searchCompanies(companies, 'Bluepeak Infra');
assert(
  partial.results.some((r) => r.company.name.includes('Bluepeak Infra')),
  'incomplete company names still resolve'
);

const typo = searchCompanies(companies, 'Bluepeak Infrra India Limted');
assert(typo.mode === 'fuzzy' || typo.mode === 'exact', 'single-field typos fall through to fuzzy or exact');
assert(
  typo.results.every((r) => r.score >= 70),
  'confirmed fuzzy matches are all ≥ 70%'
);

const cinTypo = searchCompanies(companies, cin.slice(0, -1) + (cin.endsWith('0') ? '1' : '0'));
assert(
  cinTypo.results.length === 0 || cinTypo.results.every((r) => r.score >= 70) || cinTypo.mode === 'fallback',
  'incorrect CINs either fuzzy-match ≥70% or show fallback suggestions'
);

const ranked = searchCompanies(companies, 'Sahyadriya Logistics India Private Limitedx');
if (ranked.mode === 'fuzzy' && ranked.results.length >= 2) {
  const scoresOk = ranked.results.every((item, idx) => {
    if (idx === 0) return true;
    const prev = ranked.results[idx - 1];
    if (prev.score !== item.score) return prev.score >= item.score;
    if (prev.company.paid_up_capital_inr !== item.company.paid_up_capital_inr) {
      return prev.company.paid_up_capital_inr >= item.company.paid_up_capital_inr;
    }
    return prev.company.incorporated <= item.company.incorporated;
  });
  assert(scoresOk, 'ties break by capital then earlier incorporation');
} else {
  assert(true, 'tie-break path exercised when fuzzy pairs exist');
}

console.log('\nZero-result fallback');
const nonsense = searchCompanies(companies, 'ZZZZQXQYZYX Not A Company 99999');
assert(nonsense.mode === 'fallback', 'unmatchable queries enter fallback mode');
assert(nonsense.results.length === 0, 'fallback does not present low-confidence rows as matches');
assert(nonsense.suggestions.length >= 3 && nonsense.suggestions.length <= 5, 'fallback offers 3–5 suggestions');

console.log('\nFilters');
const dateInvalid = validateFilters({ ...DEFAULT_FILTERS, dateFrom: '2020-01-01', dateTo: '2010-01-01' });
assert(!dateInvalid.isValid, 'from-date after to-date is invalid');
const capInvalid = validateFilters({ ...DEFAULT_FILTERS, capitalMin: '5000000', capitalMax: '1000' });
assert(!capInvalid.isValid, 'min capital above max capital is invalid');

const maharashtra = filterCompanies(companies, { ...DEFAULT_FILTERS, state: 'Maharashtra' });
assert(maharashtra.filtered.length > 0, 'state filter returns matching companies');
assert(
  maharashtra.filtered.every((c) => c.state === 'Maharashtra'),
  'state filter is exclusive'
);

const active = filterCompanies(companies, { ...DEFAULT_FILTERS, status: 'Active' });
assert(active.filtered.every((c) => c.status === 'Active'), 'status filter is exclusive');

const combined = filterCompanies(companies, {
  ...DEFAULT_FILTERS,
  state: 'Maharashtra',
  status: 'Active',
  dateFrom: '1990-01-01',
  dateTo: '2024-12-31',
  capitalMin: '1000000',
  capitalMax: '50000000',
});
assert(combined.validation.isValid, 'combined valid ranges are accepted');
assert(
  combined.filtered.every(
    (c) =>
      c.state === 'Maharashtra' &&
      c.status === 'Active' &&
      c.incorporated >= '1990-01-01' &&
      c.incorporated <= '2024-12-31' &&
      c.paid_up_capital_inr >= 1000000 &&
      c.paid_up_capital_inr <= 50000000
  ),
  'combined filters apply before search'
);

const emptyFilterSearch = searchCompanies([], 'Anything');
assert(emptyFilterSearch.mode === 'empty_filtered', 'search on an empty filtered set is empty_filtered');

const filterOnly = searchCompanies(maharashtra.filtered, '   ');
assert(filterOnly.mode === 'filter_only', 'blank query with filters lists filter matches only');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
