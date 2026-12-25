import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info, Sparkles } from 'lucide-react';
import CompanyCard from './CompanyCard.jsx';
import EmptyState from './EmptyState.jsx';

const PAGE_SIZE = 20;

const EXAMPLE_QUERIES = [
  { label: 'Duplicate name', query: 'Chandika Textiles Private Limited' },
  { label: 'Previous name', query: 'Everline Foods Pvt Ltd' },
  { label: 'Exact CIN', query: 'U91543WB1991PTC100411' },
  { label: 'With typo', query: 'Bluepeak Infrra India Limted' },
  { label: 'CIN typo', query: 'U63241UP2023PTC100001' },
  { label: 'Punctuation', query: 'Girnar Infra India Limited' },
];

export default function SearchResults({
  searchOutput,
  sortedResults,
  sampleCompanies,
  hasActiveFilters,
  validation,
  sortBy,
  onSortChange,
  onSelectCompany,
  onTryExample,
  onClearFilters,
  onClearSearch,
  recentQueries = [],
}) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Reset pagination whenever the query, sort, or result set mode changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchOutput.query, searchOutput.mode, sortBy, sortedResults.length]);

  const isInitialState = searchOutput.mode === 'filter_only' && !hasActiveFilters;
  const isFilterOnly = searchOutput.mode === 'filter_only' && hasActiveFilters;

  if (!validation.isValid) {
    return (
      <div data-tour="results">
        <EmptyState
          type="invalid_filters"
          validationErrors={validation.errors}
          onClearFilters={onClearFilters}
        />
      </div>
    );
  }

  // Initial welcome state (no query, no filters)
  if (isInitialState) {
    const sampleItems = sampleCompanies.map((company) => ({
      company,
      score: null,
      matchedFields: [],
      matchType: 'filter_only',
    }));

    return (
      <div data-tour="results">
        <div className="initial-welcome-box">
          <h2 className="welcome-title">Find any company in seconds</h2>
          <p className="welcome-desc">
            Enter a current company name, a previous registered name, or a 21-character CIN above.
            Exact matches are prioritized; typos are automatically resolved using edit-distance
            matching.
          </p>
          <div className="example-queries-grid" aria-label="Example searches">
            {EXAMPLE_QUERIES.map((ex) => (
              <button
                key={ex.query}
                type="button"
                className="example-query-btn"
                onClick={() => onTryExample(ex.query)}
              >
                <span className="example-tag">{ex.label}</span>
                <span>{ex.query}</span>
              </button>
            ))}
          </div>
          {recentQueries.length > 0 && (
            <p className="welcome-desc" style={{ marginTop: 16 }}>
              Recent searches:{' '}
              {recentQueries.map((q, idx) => (
                <React.Fragment key={q}>
                  {idx > 0 ? ', ' : ''}
                  <button type="button" className="chip-clear-all" onClick={() => onTryExample(q)}>
                    {q}
                  </button>
                </React.Fragment>
              ))}
            </p>
          )}
        </div>

        <div className="sample-section-header">
          <h3 className="sample-section-title">Featured Records</h3>
          <span className="sample-section-note">
            Click any company to inspect its complete filing summary
          </span>
        </div>

        <div className="cards-list">
          {sampleItems.map((item, idx) => (
            <CompanyCard
              key={item.company.company_number}
              item={item}
              query=""
              onSelect={onSelectCompany}
              isTourTarget={idx === 0}
            />
          ))}
        </div>
      </div>
    );
  }

  // No companies satisfy filters
  if (searchOutput.mode === 'empty_filtered' || (isFilterOnly && sortedResults.length === 0)) {
    return (
      <div data-tour="results">
        <EmptyState
          type="empty_filtered"
          query={searchOutput.query}
          onClearFilters={onClearFilters}
          onClearSearch={onClearSearch}
        />
      </div>
    );
  }

  // Fallback suggestions (no exact match & no fuzzy >= 70%)
  if (searchOutput.mode === 'fallback') {
    return (
      <div data-tour="results">
        <div className="results-toolbar">
          <div className="results-summary" aria-live="polite">
            <p className="results-count">No matching companies found</p>
            <span className="match-mode-badge fallback">Alternative suggestions</span>
          </div>
        </div>
        <EmptyState
          type="fallback"
          query={searchOutput.query}
          suggestions={searchOutput.suggestions}
          onSelectSuggestion={onTryExample}
          onClearSearch={onClearSearch}
        />
      </div>
    );
  }

  const totalCount = sortedResults.length;
  const displayed = sortedResults.slice(0, visibleCount);
  const countLabel =
    searchOutput.mode === 'exact' || searchOutput.mode === 'fuzzy'
      ? `${totalCount} matching ${totalCount === 1 ? 'company' : 'companies'}`
      : `${totalCount} ${totalCount === 1 ? 'company' : 'companies'} found`;

  return (
    <div data-tour="results">
      <div className="results-toolbar">
        <div className="results-summary" aria-live="polite">
          <p className="results-count">{countLabel}</p>
          {searchOutput.mode === 'exact' && (
            <span className="match-mode-badge exact">
              <CheckCircle2 size={12} aria-hidden="true" />
              Exact match
            </span>
          )}
          {searchOutput.mode === 'fuzzy' && (
            <span className="match-mode-badge fuzzy">
              <Sparkles size={12} aria-hidden="true" />
              Fuzzy matches (≥70%)
            </span>
          )}
          {isFilterOnly && (
            <span className="match-mode-badge filter_only">Filter results</span>
          )}
        </div>

        <div className="sort-control">
          <label htmlFor="results-sort" className="sort-label">
            Sort by
          </label>
          <select
            id="results-sort"
            className="sort-select"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
          >
            <option value="relevance">Most relevant</option>
            <option value="name_asc">Company name (A–Z)</option>
            <option value="capital_desc">Highest paid-up capital</option>
            <option value="date_asc">Earliest incorporation date</option>
            <option value="date_desc">Latest incorporation date</option>
          </select>
        </div>
      </div>

      {searchOutput.mode === 'fuzzy' && (
        <div className="results-notice info">
          <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>
            No exact match was found for &ldquo;<strong>{searchOutput.query}</strong>&rdquo;. Showing
            closest matches scoring 70% or above using Damerau-Levenshtein similarity.
          </span>
        </div>
      )}

      {searchOutput.mode === 'exact' && totalCount > 1 && (
        <div className="results-notice info">
          <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>
            Multiple companies match this exact query. Every record is preserved — use the unique
            CIN, state, status, or capital to distinguish them.
          </span>
        </div>
      )}

      <div className="cards-list">
        {displayed.map((item, idx) => (
          <CompanyCard
            key={item.company.company_number}
            item={item}
            query={searchOutput.query}
            onSelect={onSelectCompany}
            isTourTarget={idx === 0}
          />
        ))}
      </div>

      {totalCount > PAGE_SIZE && (
        <div className="results-footer-bar">
          <span className="results-showing-text">
            Showing {displayed.length} of {totalCount} companies
          </span>
          {displayed.length < totalCount && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            >
              Show {Math.min(PAGE_SIZE, totalCount - displayed.length)} more
            </button>
          )}
        </div>
      )}
    </div>
  );
}
