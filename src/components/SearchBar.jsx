import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertCircle, Search, X } from 'lucide-react';
import Autocomplete from './Autocomplete.jsx';
import { getAutocompleteSuggestions } from '../utils/searchCompanies.js';
import { MAX_QUERY_LENGTH } from '../utils/normalize.js';

export default function SearchBar({
  value,
  onChange,
  onSubmitQuery,
  onClear,
  filteredCompanies,
  isDebouncing,
  inputRef,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);
  const listboxId = useId();
  const inputId = useId();

  const isTooLong = value.length > MAX_QUERY_LENGTH;

  // Compute autocomplete suggestions against the currently filtered dataset
  const suggestions = useMemo(() => {
    if (!value.trim() || !isOpen) return [];
    return getAutocompleteSuggestions(filteredCompanies, value, 7);
  }, [filteredCompanies, value, isOpen]);

  // Reset highlighted row when suggestions list changes
  useEffect(() => {
    setActiveIndex(-1);
  }, [suggestions.length, value]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutsideClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Global "/" keyboard shortcut to focus search
  useEffect(() => {
    function handleGlobalKey(event) {
      const tag = event.target?.tagName?.toLowerCase();
      if (event.key === '/' && tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
        event.preventDefault();
        inputRef.current?.focus();
      }
    }
    document.addEventListener('keydown', handleGlobalKey);
    return () => document.removeEventListener('keydown', handleGlobalKey);
  }, [inputRef]);

  const handleSelectSuggestion = (item) => {
    const targetQuery = item.matchedFields.includes('company_number')
      ? item.company.company_number
      : item.matchedFields.includes('old_name') && !item.matchedFields.includes('name')
        ? item.company.old_name
        : item.company.name;

    onSubmitQuery(targetQuery);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      if (isOpen) {
        setIsOpen(false);
        setActiveIndex(-1);
      } else if (value) {
        onClear();
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      if (!isOpen && value.trim()) {
        setIsOpen(true);
        return;
      }
      if (suggestions.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      if (suggestions.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      }
      return;
    }

    if (event.key === 'Enter') {
      if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
        event.preventDefault();
        handleSelectSuggestion(suggestions[activeIndex]);
      } else {
        event.preventDefault();
        onSubmitQuery(value);
        setIsOpen(false);
      }
    }
  };

  const showDropdown = isOpen && value.trim().length > 0 && suggestions.length > 0;
  const activeOptionId =
    showDropdown && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className="search-bar-container" data-tour="search">
      <label htmlFor={inputId} className="sr-only">
        Search companies by name, previous name, or CIN registration number
      </label>
      <div className="search-input-wrap">
        <span className="search-input-icon" aria-hidden="true">
          <Search size={19} strokeWidth={2} />
        </span>

        <input
          ref={inputRef}
          id={inputId}
          type="search"
          className="search-input"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (value.trim()) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search by company name, previous name or CIN (e.g. Infosys or U12345DL2020PTC123456)"
          maxLength={MAX_QUERY_LENGTH + 80}
          autoComplete="off"
          spellCheck="false"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={showDropdown ? listboxId : undefined}
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          aria-describedby="search-helper-text"
        />

        <div className="search-input-actions">
          {isDebouncing && <span className="search-spinner" aria-label="Searching" />}
          {value ? (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => {
                onClear();
                setIsOpen(false);
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              title="Clear search"
            >
              <X size={16} />
            </button>
          ) : (
            <kbd className="search-kbd" title="Press / to focus search" aria-hidden="true">
              /
            </kbd>
          )}
        </div>
      </div>

      {showDropdown && (
        <Autocomplete
          suggestions={suggestions}
          query={value}
          activeIndex={activeIndex}
          onHover={setActiveIndex}
          onSelect={handleSelectSuggestion}
          listboxId={listboxId}
        />
      )}

      <div className="search-meta-row">
        <p id="search-helper-text" className="search-helper">
          Searches current name, previous registered name, and CIN automatically — handles typos, case &amp; punctuation.
        </p>
        {isTooLong && (
          <p className="search-warning" role="alert">
            <AlertCircle size={13} aria-hidden="true" />
            <span>
              Query truncated to {MAX_QUERY_LENGTH} characters for matching ({value.length} entered).
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
