import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Filter } from 'lucide-react';
import Header from './components/Header.jsx';
import SearchBar from './components/SearchBar.jsx';
import FilterPanel from './components/FilterPanel.jsx';
import ActiveFilters from './components/ActiveFilters.jsx';
import SearchResults from './components/SearchResults.jsx';
import CompanyDetails from './components/CompanyDetails.jsx';
import OnboardingTour from './components/OnboardingTour.jsx';
import rawCompanies from './data/companies.json';
import {
  countActiveFilters,
  DEFAULT_FILTERS,
  deriveFilterOptions,
  filterCompanies,
  hasActiveFilters,
} from './utils/filterCompanies.js';
import { preprocessCompanies, searchCompanies, sortResults } from './utils/searchCompanies.js';

const TOUR_STORAGE_KEY = 'filesure.search.tourCompleted';
const RECENT_STORAGE_KEY = 'filesure.search.recentQueries';
const DEBOUNCE_MS = 300;

function ensureSearchRoute() {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== '/search') {
    window.history.replaceState(null, '', '/search');
  }
}

function readTourCompleted() {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function readRecentQueries() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((q) => typeof q === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const searchInputRef = useRef(null);

  const [inputValue, setInputValue] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('relevance');
  const [selected, setSelected] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [recentQueries, setRecentQueries] = useState([]);

  useEffect(() => {
    ensureSearchRoute();
    setRecentQueries(readRecentQueries());
    if (!readTourCompleted()) {
      const timer = window.setTimeout(() => setTourOpen(true), 500);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, []);

  useEffect(() => {
    const handlePopState = () => ensureSearchRoute();
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const trimmed = inputValue;
    if (trimmed === debouncedQuery) {
      setIsDebouncing(false);
      return undefined;
    }
    setIsDebouncing(true);
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
      setIsDebouncing(false);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [inputValue, debouncedQuery]);

  const companies = useMemo(() => preprocessCompanies(rawCompanies), []);
  const filterOptions = useMemo(() => deriveFilterOptions(companies), [companies]);
  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);
  const filtersAreActive = useMemo(() => hasActiveFilters(filters), [filters]);

  const { filtered, validation } = useMemo(
    () => filterCompanies(companies, filters),
    [companies, filters]
  );

  const searchOutput = useMemo(
    () => searchCompanies(filtered, debouncedQuery),
    [filtered, debouncedQuery]
  );

  const sortedResults = useMemo(
    () => sortResults(searchOutput.results, sortBy, searchOutput.mode),
    [searchOutput.results, searchOutput.mode, sortBy]
  );

  const sampleCompanies = useMemo(() => {
    const picks = [];
    const withOldName = companies.find((c) => c.old_name);
    if (withOldName) picks.push(withOldName);
    const ranked = companies
      .filter((c) => c.status === 'Active')
      .slice()
      .sort((a, b) => (b.paid_up_capital_inr || 0) - (a.paid_up_capital_inr || 0));
    for (const company of ranked) {
      if (picks.length >= 4) break;
      if (!picks.some((p) => p.company_number === company.company_number)) {
        picks.push(company);
      }
    }
    return picks;
  }, [companies]);

  const rememberQuery = useCallback((query) => {
    const next = query.trim();
    if (!next) return;
    setRecentQueries((prev) => {
      const updated = [next, ...prev.filter((item) => item !== next)].slice(0, 5);
      try {
        window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        /* ignore quota / private mode */
      }
      return updated;
    });
  }, []);

  const handleInputChange = useCallback((value) => {
    setInputValue(value);
  }, []);

  const handleSubmitQuery = useCallback(
    (query) => {
      const next = typeof query === 'string' ? query : '';
      setInputValue(next);
      setDebouncedQuery(next);
      setIsDebouncing(false);
      rememberQuery(next);
    },
    [rememberQuery]
  );

  const handleClearSearch = useCallback(() => {
    setInputValue('');
    setDebouncedQuery('');
    setIsDebouncing(false);
  }, []);

  const handleChangeFilter = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setFiltersOpen(false);
  }, []);

  const handleRemoveFilter = useCallback((key) => {
    setFilters((prev) => {
      if (key === 'dateRange') return { ...prev, dateFrom: '', dateTo: '' };
      if (key === 'capitalRange') return { ...prev, capitalMin: '', capitalMax: '' };
      return { ...prev, [key]: '' };
    });
  }, []);

  const handleSelectCompany = useCallback((company, item) => {
    setSelected({
      company,
      matchMeta: item
        ? {
            score: item.score,
            matchType: item.matchType,
            matchedFields: item.matchedFields,
          }
        : null,
    });
  }, []);

  const handleCloseDetails = useCallback(() => {
    setSelected(null);
  }, []);

  const handleTourComplete = useCallback(() => {
    setTourOpen(false);
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      /* ignore */
    }
  }, []);

  const handleStartTour = useCallback(() => {
    setTourOpen(true);
  }, []);

  return (
    <div className="app-shell">
      <Header totalCompanies={companies.length} onStartTour={handleStartTour} />

      <section className="search-hero">
        <div className="search-hero-inner">
          <div className="search-hero-heading">
            <h1 className="search-hero-title">Company Search</h1>
            <p className="search-hero-desc">
              Look up Indian company records by current name, previous name, or CIN. Typo-tolerant
              matching and precise filters help CAs, lawyers, and founders identify the right entity.
            </p>
          </div>

          <SearchBar
            value={inputValue}
            onChange={handleInputChange}
            onSubmitQuery={handleSubmitQuery}
            onClear={handleClearSearch}
            filteredCompanies={filtered}
            isDebouncing={isDebouncing}
            inputRef={searchInputRef}
          />
        </div>
      </section>

      <main className="workspace">
        <div className="mobile-filter-bar">
          <button
            type="button"
            className="mobile-filter-trigger"
            onClick={() => setFiltersOpen(true)}
            aria-expanded={filtersOpen}
          >
            <Filter size={15} aria-hidden="true" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="filter-count-badge">{activeFilterCount}</span>
            )}
          </button>
        </div>

        <FilterPanel
          filters={filters}
          options={filterOptions}
          validation={validation}
          activeCount={activeFilterCount}
          onChangeFilter={handleChangeFilter}
          onResetAll={handleResetFilters}
          isMobileOpen={filtersOpen}
          onCloseMobile={() => setFiltersOpen(false)}
        />

        <section className="results-column" aria-label="Search results">
          {filtersAreActive && (
            <ActiveFilters
              filters={filters}
              onRemoveFilter={handleRemoveFilter}
              onClearAll={handleResetFilters}
            />
          )}

          <SearchResults
            searchOutput={searchOutput}
            sortedResults={sortedResults}
            sampleCompanies={sampleCompanies}
            hasActiveFilters={filtersAreActive}
            validation={validation}
            sortBy={sortBy}
            onSortChange={setSortBy}
            onSelectCompany={handleSelectCompany}
            onTryExample={handleSubmitQuery}
            onClearFilters={handleResetFilters}
            onClearSearch={handleClearSearch}
            recentQueries={recentQueries}
          />
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <span>FileSure Company Search · Demonstration dataset of 600 fictional entities</span>
          <span>CIN is the unique identifier when names collide</span>
        </div>
      </footer>

      {selected && (
        <CompanyDetails
          company={selected.company}
          matchMeta={selected.matchMeta}
          onClose={handleCloseDetails}
        />
      )}

      <OnboardingTour isOpen={tourOpen} onComplete={handleTourComplete} />
    </div>
  );
}
