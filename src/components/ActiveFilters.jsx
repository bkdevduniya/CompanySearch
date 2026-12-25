import React from 'react';
import { X } from 'lucide-react';
import { formatDate, formatINRCompact } from '../utils/normalize.js';

export default function ActiveFilters({ filters, onRemoveFilter, onClearAll }) {
  const chips = [];

  if (filters.state) {
    chips.push({
      key: 'state',
      label: `State: ${filters.state}`,
      onRemove: () => onRemoveFilter('state'),
    });
  }

  if (filters.status) {
    chips.push({
      key: 'status',
      label: `Status: ${filters.status}`,
      onRemove: () => onRemoveFilter('status'),
    });
  }

  if (filters.dateFrom || filters.dateTo) {
    const fromLabel = filters.dateFrom ? formatDate(filters.dateFrom) : 'Any';
    const toLabel = filters.dateTo ? formatDate(filters.dateTo) : 'Present';
    chips.push({
      key: 'dateRange',
      label: `Incorporated: ${fromLabel} – ${toLabel}`,
      onRemove: () => onRemoveFilter('dateRange'),
    });
  }

  if (filters.capitalMin !== '' || filters.capitalMax !== '') {
    const minLabel =
      filters.capitalMin !== '' && Number.isFinite(Number(filters.capitalMin))
        ? formatINRCompact(Number(filters.capitalMin))
        : 'Any';
    const maxLabel =
      filters.capitalMax !== '' && Number.isFinite(Number(filters.capitalMax))
        ? formatINRCompact(Number(filters.capitalMax))
        : 'Any';
    chips.push({
      key: 'capitalRange',
      label: `Capital: ${minLabel} – ${maxLabel}`,
      onRemove: () => onRemoveFilter('capitalRange'),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="active-filters-bar" aria-label="Active filters">
      <span className="active-filters-label">Active filters:</span>
      {chips.map((chip) => (
        <span key={chip.key} className="filter-chip">
          <span>{chip.label}</span>
          <button
            type="button"
            className="filter-chip-remove"
            onClick={chip.onRemove}
            aria-label={`Remove ${chip.label} filter`}
          >
            <X size={12} />
          </button>
        </span>
      ))}
      <button type="button" className="chip-clear-all" onClick={onClearAll}>
        Clear all
      </button>
    </div>
  );
}
