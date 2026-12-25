import React from 'react';
import { getHighlightSegments } from '../utils/fuzzySearch.js';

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

export default function Autocomplete({
  suggestions,
  query,
  activeIndex,
  onHover,
  onSelect,
  listboxId,
}) {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <div className="autocomplete-dropdown" role="presentation">
      <div className="autocomplete-header">
        <span>Suggested companies</span>
        <span>{suggestions.length} shown</span>
      </div>
      <ul id={listboxId} className="autocomplete-list" role="listbox" aria-label="Company suggestions">
        {suggestions.map((item, idx) => {
          const { company, matchKind, matchedFields, score } = item;
          const isActive = idx === activeIndex;
          const hlMode = matchKind === 'exact' ? 'exact' : matchKind === 'fuzzy' ? 'fuzzy' : 'substring';
          const nameMatched = matchedFields.includes('name');
          const oldMatched = matchedFields.includes('old_name');
          const cinMatched = matchedFields.includes('company_number');

          let badgeLabel = 'Match';
          if (matchKind === 'exact') badgeLabel = 'Exact';
          else if (matchKind === 'partial') badgeLabel = 'Partial';
          else if (matchKind === 'fuzzy' && score !== null) badgeLabel = `${Math.round(score)}% similar`;

          return (
            <li
              key={company.company_number}
              id={`${listboxId}-option-${idx}`}
              role="option"
              aria-selected={isActive}
              className={`autocomplete-item ${isActive ? 'is-active' : ''}`}
              onMouseEnter={() => onHover(idx)}
              onMouseDown={(e) => {
                // Prevent input blur before selection triggers
                e.preventDefault();
                onSelect(item);
              }}
            >
              <div className="autocomplete-item-main">
                <div className="autocomplete-name">
                  <HighlightedText
                    text={company.name}
                    query={query}
                    mode={nameMatched ? hlMode : 'none'}
                  />
                </div>
                <div className="autocomplete-sub">
                  <span className="autocomplete-cin">
                    <HighlightedText
                      text={company.company_number}
                      query={query}
                      mode={cinMatched ? hlMode : 'none'}
                      isCin
                    />
                  </span>
                  <span>{company.state}</span>
                  {company.old_name && (
                    <span className="autocomplete-old">
                      fka{' '}
                      <HighlightedText
                        text={company.old_name}
                        query={query}
                        mode={oldMatched ? hlMode : 'none'}
                      />
                    </span>
                  )}
                </div>
              </div>
              <span className={`autocomplete-badge ${matchKind}`}>{badgeLabel}</span>
            </li>
          );
        })}
      </ul>
      <div className="autocomplete-footer">
        <span>↑↓ to navigate</span>
        <span>Enter to select</span>
        <span>Esc to close</span>
      </div>
    </div>
  );
}
