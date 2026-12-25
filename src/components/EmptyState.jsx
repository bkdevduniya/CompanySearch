import React from 'react';
import { ArrowRight, FilterX, SearchX, AlertTriangle } from 'lucide-react';
import { formatINRCompact } from '../utils/normalize.js';

export default function EmptyState({
  type,
  query,
  suggestions = [],
  validationErrors,
  onSelectSuggestion,
  onClearFilters,
  onClearSearch,
}) {
  if (type === 'invalid_filters') {
    const messages = [validationErrors?.date, validationErrors?.capital].filter(Boolean);
    return (
      <div className="empty-state-card empty-state-center" role="alert">
        <div className="empty-icon-wrap warn">
          <AlertTriangle size={22} aria-hidden="true" />
        </div>
        <h3 className="empty-title">Please fix the filter range</h3>
        <p className="empty-desc">{messages.join(' ')}</p>
        <div className="empty-actions">
          <button type="button" className="btn-secondary" onClick={onClearFilters}>
            Reset filters
          </button>
        </div>
      </div>
    );
  }

  if (type === 'empty_filtered') {
    return (
      <div className="empty-state-card empty-state-center">
        <div className="empty-icon-wrap">
          <FilterX size={22} aria-hidden="true" />
        </div>
        <h3 className="empty-title">No companies match your selected filters</h3>
        <p className="empty-desc">
          Try widening the incorporation date or paid-up capital range, or remove one or more
          active filters to view more companies.
        </p>
        <div className="empty-actions">
          <button type="button" className="btn-primary" onClick={onClearFilters}>
            Clear all filters
          </button>
          {query && (
            <button type="button" className="btn-secondary" onClick={onClearSearch}>
              Clear search text
            </button>
          )}
        </div>
      </div>
    );
  }

  if (type === 'fallback') {
    return (
      <div className="empty-state-card">
        <div className="suggestions-header">
          <div className="empty-icon-wrap warn" style={{ marginBottom: 0, flexShrink: 0 }}>
            <SearchX size={22} aria-hidden="true" />
          </div>
          <div>
            <h3 className="empty-title">
              Couldn&apos;t find an exact match. Did you mean one of these?
            </h3>
            <p className="empty-desc" style={{ margin: '4px 0 0' }}>
              No companies scored 70% or higher for &ldquo;<strong>{query}</strong>&rdquo;. These
              are the closest alternatives within your active filters — they are suggestions, not
              confirmed matches.
            </p>
          </div>
        </div>

        <div className="suggestions-list" role="list" aria-label="Alternative company suggestions">
          {suggestions.map((item) => (
            <button
              key={item.company.company_number}
              type="button"
              className="suggestion-item"
              onClick={() => onSelectSuggestion(item.company.name)}
            >
              <div className="suggestion-main">
                <div className="suggestion-name">{item.company.name}</div>
                <div className="suggestion-meta">
                  <span className="suggestion-cin">{item.company.company_number}</span>
                  <span>{item.company.state}</span>
                  <span>{item.company.status}</span>
                  <span>{formatINRCompact(item.company.paid_up_capital_inr)}</span>
                  {item.company.old_name && <span>fka {item.company.old_name}</span>}
                </div>
              </div>
              <div className="suggestion-right">
                <span className="suggestion-score">{item.score.toFixed(1)}% similar</span>
                <ArrowRight size={15} color="#0D7A7A" aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>

        <div className="empty-actions" style={{ justifyContent: 'flex-start' }}>
          <button type="button" className="btn-secondary" onClick={onClearSearch}>
            Clear search
          </button>
        </div>
      </div>
    );
  }

  return null;
}
