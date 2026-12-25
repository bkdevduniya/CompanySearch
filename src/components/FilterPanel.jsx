import React from 'react';
import { AlertCircle, SlidersHorizontal, X } from 'lucide-react';
import { formatINRCompact } from '../utils/normalize.js';

export default function FilterPanel({
  filters,
  options,
  validation,
  activeCount,
  onChangeFilter,
  onResetAll,
  isMobileOpen,
  onCloseMobile,
}) {
  const { errors } = validation;

  return (
    <>
      <div
        className={`filter-backdrop-mobile ${isMobileOpen ? 'is-open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        className={`filter-panel ${isMobileOpen ? 'is-open' : ''}`}
        aria-label="Company filters"
        data-tour="filters"
      >
        <div className="filter-panel-header">
          <h2 className="filter-panel-title">
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Filters</span>
            {activeCount > 0 && (
              <span className="filter-count-badge" aria-label={`${activeCount} active filter groups`}>
                {activeCount}
              </span>
            )}
          </h2>

          <div className="filter-panel-actions">
            <button
              type="button"
              className="filter-reset-link"
              onClick={onResetAll}
              disabled={activeCount === 0}
            >
              Clear all
            </button>
            <button
              type="button"
              className="filter-mobile-close"
              onClick={onCloseMobile}
              aria-label="Close filters"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="filter-body">
          {/* State Filter */}
          <div className="filter-group">
            <div className="filter-group-head">
              <label htmlFor="filter-state" className="filter-label">
                State
              </label>
              {filters.state && (
                <button
                  type="button"
                  className="filter-inline-clear"
                  onClick={() => onChangeFilter('state', '')}
                >
                  Clear
                </button>
              )}
            </div>
            <select
              id="filter-state"
              className="filter-select"
              value={filters.state}
              onChange={(e) => onChangeFilter('state', e.target.value)}
            >
              <option value="">All states</option>
              {options.states.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </div>

          {/* Company Status Filter */}
          <div className="filter-group">
            <div className="filter-group-head">
              <label htmlFor="filter-status" className="filter-label">
                Company Status
              </label>
              {filters.status && (
                <button
                  type="button"
                  className="filter-inline-clear"
                  onClick={() => onChangeFilter('status', '')}
                >
                  Clear
                </button>
              )}
            </div>
            <select
              id="filter-status"
              className="filter-select"
              value={filters.status}
              onChange={(e) => onChangeFilter('status', e.target.value)}
            >
              <option value="">All statuses</option>
              {options.statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-divider" />

          {/* Date of Incorporation Range */}
          <div className="filter-group">
            <div className="filter-group-head">
              <span className="filter-label">Incorporation Date</span>
              {(filters.dateFrom || filters.dateTo) && (
                <button
                  type="button"
                  className="filter-inline-clear"
                  onClick={() => {
                    onChangeFilter('dateFrom', '');
                    onChangeFilter('dateTo', '');
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            <div className="filter-range-stack">
              <div>
                <label htmlFor="filter-date-from" className="filter-sublabel">
                  From date
                </label>
                <input
                  id="filter-date-from"
                  type="date"
                  className={`filter-input ${errors.date ? 'is-invalid' : ''}`}
                  value={filters.dateFrom}
                  min={options.minDate || undefined}
                  max={options.maxDate || undefined}
                  onChange={(e) => onChangeFilter('dateFrom', e.target.value)}
                  aria-invalid={Boolean(errors.date)}
                />
              </div>

              <div>
                <label htmlFor="filter-date-to" className="filter-sublabel">
                  To date
                </label>
                <input
                  id="filter-date-to"
                  type="date"
                  className={`filter-input ${errors.date ? 'is-invalid' : ''}`}
                  value={filters.dateTo}
                  min={options.minDate || undefined}
                  max={options.maxDate || undefined}
                  onChange={(e) => onChangeFilter('dateTo', e.target.value)}
                  aria-invalid={Boolean(errors.date)}
                />
              </div>
            </div>

            {errors.date ? (
              <p className="filter-error" role="alert">
                <AlertCircle size={13} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>{errors.date}</span>
              </p>
            ) : (
              options.minDate &&
              options.maxDate && (
                <p className="filter-hint">
                  Dataset range: {options.minDate.slice(0, 4)} – {options.maxDate.slice(0, 4)}
                </p>
              )
            )}
          </div>

          <div className="filter-divider" />

          {/* Paid-up Capital Range (INR) */}
          <div className="filter-group">
            <div className="filter-group-head">
              <span className="filter-label">Paid-up Capital (INR)</span>
              {(filters.capitalMin !== '' || filters.capitalMax !== '') && (
                <button
                  type="button"
                  className="filter-inline-clear"
                  onClick={() => {
                    onChangeFilter('capitalMin', '');
                    onChangeFilter('capitalMax', '');
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            <div className="filter-range-stack">
              <div>
                <label htmlFor="filter-capital-min" className="filter-sublabel">
                  Minimum (₹)
                </label>
                <div className="filter-input-prefix-wrap">
                  <span className="filter-input-prefix" aria-hidden="true">
                    ₹
                  </span>
                  <input
                    id="filter-capital-min"
                    type="number"
                    min="0"
                    step="100000"
                    inputMode="numeric"
                    className={`filter-input has-prefix ${errors.capital ? 'is-invalid' : ''}`}
                    placeholder="e.g. 5000000"
                    value={filters.capitalMin}
                    onChange={(e) => onChangeFilter('capitalMin', e.target.value)}
                    aria-invalid={Boolean(errors.capital)}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="filter-capital-max" className="filter-sublabel">
                  Maximum (₹)
                </label>
                <div className="filter-input-prefix-wrap">
                  <span className="filter-input-prefix" aria-hidden="true">
                    ₹
                  </span>
                  <input
                    id="filter-capital-max"
                    type="number"
                    min="0"
                    step="100000"
                    inputMode="numeric"
                    className={`filter-input has-prefix ${errors.capital ? 'is-invalid' : ''}`}
                    placeholder="e.g. 50000000"
                    value={filters.capitalMax}
                    onChange={(e) => onChangeFilter('capitalMax', e.target.value)}
                    aria-invalid={Boolean(errors.capital)}
                  />
                </div>
              </div>
            </div>

            {errors.capital ? (
              <p className="filter-error" role="alert">
                <AlertCircle size={13} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>{errors.capital}</span>
              </p>
            ) : (
              <p className="filter-hint">
                Range: {formatINRCompact(options.minCapital)} – {formatINRCompact(options.maxCapital)}
              </p>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
