import React, { useEffect, useLayoutEffect, useState } from 'react';

const TOUR_STEPS = [
  {
    selector: '[data-tour="search"]',
    title: 'Smart Unified Search',
    body: 'Search effortlessly from a single input — no need to pick a search category.',
    bullets: [
      'Current registered company name',
      'Previous registered name (if renamed)',
      'Unique CIN registration number (with typo tolerance)',
    ],
  },
  {
    selector: '[data-tour="filters"]',
    title: 'Precision Filters',
    body: 'Narrow down the dataset before search runs so only eligible companies are matched.',
    bullets: [
      'State & company status dropdowns',
      'Incorporation date range (inclusive)',
      'Paid-up capital range in INR',
    ],
  },
  {
    selector: '[data-tour="results"]',
    title: 'Ranked Exact & Fuzzy Results',
    body: 'Exact matches take priority and preserve duplicate names. If none match, Damerau-Levenshtein fuzzy scoring surfaces matches ≥70% with highlighted fields.',
    bullets: [],
  },
  {
    selector: '[data-tour="card"]',
    title: 'Full Company Record Drawer',
    body: 'Click any company card to open its complete registration details, copy its CIN, and inspect paid-up capital without leaving the search page.',
    bullets: [],
  },
];

function computeCardStyle(rect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardWidth = Math.min(350, vw - 24);
  const cardHeightEstimate = 230;
  const gap = 14;

  if (!rect) {
    return {
      top: Math.max(16, (vh - cardHeightEstimate) / 2),
      left: Math.max(12, (vw - cardWidth) / 2),
      width: cardWidth,
    };
  }

  let left = rect.left;
  if (left + cardWidth > vw - 12) {
    left = vw - cardWidth - 12;
  }
  if (left < 12) left = 12;

  // Prefer placing below target; otherwise place above; otherwise center cleanly
  let top = rect.bottom + gap;
  if (top + cardHeightEstimate > vh - 12) {
    if (rect.top - cardHeightEstimate - gap > 12) {
      top = rect.top - cardHeightEstimate - gap;
    } else {
      top = Math.max(16, Math.min(vh - cardHeightEstimate - 16, (vh - cardHeightEstimate) / 2));
    }
  }

  return { top, left, width: cardWidth };
}

export default function OnboardingTour({ isOpen, onComplete }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState(null);

  useEffect(() => {
    if (isOpen) setStepIdx(0);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onComplete();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onComplete]);

  useLayoutEffect(() => {
    if (!isOpen) return undefined;

    const step = TOUR_STEPS[stepIdx];

    function updatePosition() {
      const el = document.querySelector(step.selector);
      if (!el) {
        setTargetRect(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      // Ignore hidden elements (e.g., collapsed mobile filter drawer)
      if (rect.width === 0 || rect.height === 0) {
        setTargetRect(null);
        return;
      }
      const pad = 6;
      setTargetRect({
        top: Math.max(6, rect.top - pad),
        left: Math.max(6, rect.left - pad),
        width: Math.min(window.innerWidth - 12, rect.width + pad * 2),
        height: rect.height + pad * 2,
        bottom: Math.min(window.innerHeight - 6, rect.bottom + pad),
      });
    }

    const el = document.querySelector(step.selector);
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    updatePosition();
    const timer = setTimeout(updatePosition, 260);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, stepIdx]);

  if (!isOpen) return null;

  const step = TOUR_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const cardStyle = computeCardStyle(targetRect);

  return (
    <div className="tour-overlay" role="dialog" aria-modal="true" aria-label="Search walkthrough">
      {targetRect ? (
        <div
          className="tour-spotlight"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      ) : (
        <div className="tour-backdrop-dim" />
      )}

      <div className="tour-card" style={cardStyle}>
        <div className="tour-step-meta">
          <span className="tour-step-pill">
            Step {stepIdx + 1} of {TOUR_STEPS.length}
          </span>
          <button type="button" className="tour-skip-btn" onClick={onComplete}>
            Skip tour
          </button>
        </div>

        <h3 className="tour-title">{step.title}</h3>
        <p className="tour-body">{step.body}</p>

        {step.bullets.length > 0 && (
          <ul className="tour-list">
            {step.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        )}

        <div className="tour-dots" aria-hidden="true">
          {TOUR_STEPS.map((_, idx) => (
            <span key={idx} className={`tour-dot ${idx === stepIdx ? 'active' : ''}`} />
          ))}
        </div>

        <div className="tour-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={isFirst}
            style={{ opacity: isFirst ? 0.5 : 1 }}
          >
            Back
          </button>

          <div className="tour-actions-right">
            {isLast ? (
              <button type="button" className="btn-primary" onClick={onComplete}>
                Finish
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              >
                Next
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
