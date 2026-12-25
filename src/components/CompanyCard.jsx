import React from 'react';
import { ChevronRight, CheckCircle2, Sparkles } from 'lucide-react';
import { getHighlightSegments } from '../utils/fuzzySearch.js';
import { formatDate, formatINR } from '../utils/normalize.js';
import { getMatchReasonLabel } from '../utils/searchCompanies.js';

function getStatusClass(status) {
  switch (status) {
    case 'Active':
      return 'status-active';
    case 'Strike Off':
      return 'status-strike';
    case 'Amalgamated':
      return 'status-amalg';
    case 'Under Liquidation':
      return 'status-liq';
    default:
      return 'status-amalg';
  }
}

function HighlightedText({ text, query, mode, isCin = false }) {
  const segments = getHighlightSegments(text, query, mode, isCin);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.highlight ? (
          <mark key={idx} className="match-hl">
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
}

const CompanyCard = React.memo(function CompanyCard({
  item,
  query,
  onSelect,
  isTourTarget = false,
}) {
  const { company, score, matchedFields = [], matchType = 'filter_only' } = item;

  const isExact = matchType === 'exact';
  const isFuzzy = matchType === 'fuzzy';
  const highlightMode = isExact ? 'exact' : isFuzzy ? 'fuzzy' : 'none';

  const nameMatched = matchedFields.includes('name');
  const oldNameMatched = matchedFields.includes('old_name');
  const cinMatched = matchedFields.includes('company_number');

  const matchReason =
    (isExact || isFuzzy) && matchedFields.length > 0
      ? getMatchReasonLabel(matchedFields, matchType)
      : '';

  return (
    <button
      type="button"
      className={`company-card ${isExact || isFuzzy ? 'is-highlighted' : ''}`}
      onClick={() => onSelect(company, item)}
      data-tour={isTourTarget ? 'card' : undefined}
      aria-label={`View details for ${company.name}, CIN ${company.company_number}`}
    >
      <div className="card-top">
        <div className="card-title-block">
          <h3 className="card-company-name">
            <HighlightedText
              text={company.name}
              query={query}
              mode={nameMatched ? highlightMode : 'none'}
            />
          </h3>

          <div className="card-cin-row">
            <span className="card-cin">
              <HighlightedText
                text={company.company_number}
                query={query}
                mode={cinMatched ? highlightMode : 'none'}
                isCin
              />
            </span>
          </div>

          {company.old_name && (
            <p className="card-old-name">
              <span className="card-old-name-label">Previously</span>
              <span>
                <HighlightedText
                  text={company.old_name}
                  query={query}
                  mode={oldNameMatched ? highlightMode : 'none'}
                />
              </span>
            </p>
          )}
        </div>

        <div className="card-badges">
          {isExact && (
            <span className="score-badge exact">
              <CheckCircle2 size={12} aria-hidden="true" />
              Exact match
            </span>
          )}
          {isFuzzy && score !== null && (
            <span className="score-badge fuzzy" title={`Damerau-Levenshtein similarity: ${score.toFixed(1)}%`}>
              <Sparkles size={12} aria-hidden="true" />
              {score.toFixed(1)}% match
            </span>
          )}
          <span className={`status-badge ${getStatusClass(company.status)}`}>
            <span className="status-dot" aria-hidden="true" />
            {company.status}
          </span>
        </div>
      </div>

      {matchReason && (
        <div className={`card-match-reason ${isFuzzy ? 'fuzzy' : ''}`}>
          <span>{matchReason}</span>
        </div>
      )}

      <div className="card-meta-grid">
        <div className="card-meta-item">
          <span className="card-meta-label">State</span>
          <span className="card-meta-value">{company.state}</span>
        </div>

        <div className="card-meta-item">
          <span className="card-meta-label">Incorporated</span>
          <span className="card-meta-value">{formatDate(company.incorporated)}</span>
        </div>

        <div className="card-meta-item">
          <span className="card-meta-label">Paid-up Capital</span>
          <span className="card-meta-value capital">{formatINR(company.paid_up_capital_inr)}</span>
        </div>

        <span className="card-view-link" aria-hidden="true">
          <span>Details</span>
          <ChevronRight size={14} />
        </span>
      </div>
    </button>
  );
});

export default CompanyCard;
