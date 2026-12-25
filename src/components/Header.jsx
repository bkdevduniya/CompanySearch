import React from 'react';
import { HelpCircle } from 'lucide-react';

export default function Header({ totalCompanies, onStartTour }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="brand-group">
          <a
            href="/search"
            className="brand-logo"
            aria-label="FileSure Company Search home"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span className="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M5 4h14v3.2H8.8v3.6h8.2v3.2H8.8V20H5V4z" fill="#FFFFFF" />
                <circle cx="17.5" cy="17.5" r="2.6" fill="#2DD4BF" />
              </svg>
            </span>
            <span>CompanySearch</span>
          </a>
          {/* <span className="brand-divider" aria-hidden="true" />
          <span className="brand-subtitle">Company Intelligence</span> */}
        </div>

        <div className="header-actions">
          {/* <div className="dataset-pill" title="Companies indexed in the search directory">
            <span className="dataset-pill-dot" aria-hidden="true" />
            <span>{totalCompanies.toLocaleString('en-IN')} records indexed</span>
          </div> */}
          <button
            type="button"
            className="btn-ghost"
            onClick={onStartTour}
            aria-label="Open guided search walkthrough"
          >
            <HelpCircle size={15} aria-hidden="true" />
            <span>Guide</span>
          </button>
        </div>
      </div>
    </header>
  );
}
