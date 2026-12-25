import React from 'react';

export const HUB_COURSE_LABELS = {
  OR1: 'OR I',
  OR2: 'OR II',
  OM: 'OM',
};

const normalizeText = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[–—]/g, '-');

/**
 * Case-insensitive multi-term matcher across title, altText, course label(s),
 * and keywords array. Matches hyphenated and space-separated variants cleanly.
 */
export const matchesHubQuery = (item, query) => {
  const normalizedQuery = normalizeText(query).trim();
  if (!normalizedQuery) return true;

  const courseTokens = [];
  if (item.course) {
    courseTokens.push(item.course);
    if (HUB_COURSE_LABELS[item.course]) {
      courseTokens.push(HUB_COURSE_LABELS[item.course]);
    }
  }
  if (Array.isArray(item.courses)) {
    item.courses.forEach((c) => {
      courseTokens.push(c);
      if (HUB_COURSE_LABELS[c]) {
        courseTokens.push(HUB_COURSE_LABELS[c]);
      }
    });
  }

  const rawHaystack = [
    item.title,
    item.altText,
    courseTokens.join(' '),
    Array.isArray(item.keywords) ? item.keywords.join(' ') : '',
  ]
    .filter(Boolean)
    .join(' ');

  const haystack = normalizeText(rawHaystack);
  const haystackSpaced = haystack.replace(/-/g, ' ');
  const terms = normalizedQuery.split(/\s+/).filter(Boolean);

  return terms.every((term) => {
    const termSpaced = term.replace(/-/g, ' ');
    return haystack.includes(term) || haystackSpaced.includes(termSpaced);
  });
};

export const HubSearchEmptyState = ({ entityLabel, query, onClear }) => (
  <div className="hub-search-empty" role="status">
    <div>
      NO MATCHING {entityLabel} FOR &ldquo;{String(query || '').trim()}&rdquo;
    </div>
    <button type="button" className="pill-button" onClick={onClear}>
      CLEAR SEARCH
    </button>
  </div>
);

/**
 * Shared compact retro search input for Solver, Visuals, and Daily Challenge hubs.
 */
const HubSearchBar = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search items',
  resultSummary = '',
}) => {
  const handleKeyDown = (e) => {
    if (e.key === 'Escape' && value) {
      e.preventDefault();
      e.stopPropagation();
      onChange('');
    }
  };

  return (
    <div className="hub-search-wrap">
      <div className="hub-search-field">
        <svg
          className="hub-search-icon"
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={ariaLabel}
          autoComplete="off"
          spellCheck={false}
          className="pill-input hub-search-input"
        />
        {value && (
          <button
            type="button"
            className="hub-search-clear"
            onClick={() => onChange('')}
            aria-label="Clear search"
            title="Clear search (Esc)"
          >
            ×
          </button>
        )}
      </div>
      {resultSummary && (
        <div className="hub-search-meta" role="status" aria-live="polite">
          {resultSummary}
        </div>
      )}
    </div>
  );
};

export default HubSearchBar;
