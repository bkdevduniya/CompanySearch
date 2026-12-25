import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { formatDate, formatINR, formatINRCompact } from '../utils/normalize.js';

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

export default function CompanyDetails({ company, matchMeta, onClose }) {
  const [copied, setCopied] = useState(false);
  const closeBtnRef = useRef(null);

  useEffect(() => {
    setCopied(false);
  }, [company?.company_number]);

  // Focus close button, handle Escape key, and lock body scroll while open
  useEffect(() => {
    if (!company) return undefined;

    const prevFocused = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (prevFocused && typeof prevFocused.focus === 'function') {
        prevFocused.focus();
      }
    };
  }, [company, onClose]);

  if (!company) return null;

  const handleCopyCin = async () => {
    try {
      await navigator.clipboard.writeText(company.company_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for restricted clipboard environments
      const area = document.createElement('textarea');
      area.value = company.company_number;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(area);
      }
    }
  };

  const showScore =
    matchMeta &&
    (matchMeta.matchType === 'exact' || matchMeta.matchType === 'fuzzy') &&
    matchMeta.score !== null;

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="details-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="company-details-title"
      >
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div className="drawer-eyebrow">Company Record</div>
            <h2 id="company-details-title" className="drawer-title">
              {company.name}
            </h2>
            <div className="drawer-cin-row">
              <span className="drawer-cin">{company.company_number}</span>
              <button
                type="button"
                className={`copy-btn ${copied ? 'copied' : ''}`}
                onClick={handleCopyCin}
                aria-label="Copy company registration number"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy CIN'}</span>
              </button>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Close company details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="drawer-status-strip">
            <span className={`status-badge ${getStatusClass(company.status)}`}>
              <span className="status-dot" aria-hidden="true" />
              {company.status}
            </span>
            {showScore && (
              <span className={`score-badge ${matchMeta.matchType}`}>
                {matchMeta.matchType === 'exact'
                  ? 'Exact match'
                  : `${matchMeta.score.toFixed(1)}% similarity`}
              </span>
            )}
          </div>

          <div className="drawer-capital-highlight">
            <div className="drawer-capital-label">Paid-up Capital</div>
            <div className="drawer-capital-value">{formatINR(company.paid_up_capital_inr)}</div>
            <div className="drawer-capital-sub">
              Approx. {formatINRCompact(company.paid_up_capital_inr)} · Indian Rupees (INR)
            </div>
          </div>

          <dl className="details-table">
            <div className="details-row">
              <dt className="details-term">Company Name</dt>
              <dd className="details-value">{company.name}</dd>
            </div>

            <div className="details-row">
              <dt className="details-term">Company Number</dt>
              <dd className="details-value mono">{company.company_number}</dd>
            </div>

            <div className="details-row">
              <dt className="details-term">Previous Name</dt>
              <dd className={`details-value ${company.old_name ? '' : 'muted'}`}>
                {company.old_name || 'No previous name recorded'}
              </dd>
            </div>

            <div className="details-row">
              <dt className="details-term">State</dt>
              <dd className="details-value">{company.state}</dd>
            </div>

            <div className="details-row">
              <dt className="details-term">Incorporation Date</dt>
              <dd className="details-value">{formatDate(company.incorporated)}</dd>
            </div>

            <div className="details-row">
              <dt className="details-term">Company Status</dt>
              <dd className="details-value">{company.status}</dd>
            </div>

            <div className="details-row">
              <dt className="details-term">Paid-up Capital</dt>
              <dd className="details-value">{formatINR(company.paid_up_capital_inr)}</dd>
            </div>
          </dl>

          <p className="drawer-note">
            Company records displayed here are part of FileSure&apos;s fictional demonstration
            dataset of 600 Indian entities. Use the CIN as the unique identifier when comparing
            companies that share the same registered name.
          </p>
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
