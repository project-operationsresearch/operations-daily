import React, { useState, useMemo } from 'react';
import {
  REFERENCES_CATALOG,
  REFERENCE_CATEGORIES,
  REFERENCE_COURSES,
  filterReferences,
} from '../../services/referencesCatalog';

const CATEGORY_LABELS = {
  BOOKS: 'BOOK',
  SOLVERS: 'SOFTWARE / WEBAPP',
  COURSES: 'COURSE / DOCS',
};

const PLATFORM_LABELS = {
  WEB: 'WEB APP',
  DESKTOP: 'DESKTOP',
};

/**
 * ReferencesPanel
 * Settings sub-panel providing curated academic textbooks, online optimization solvers,
 * and open learning resources for OR I, OR II, and OM.
 */
const ReferencesPanel = () => {
  const [category, setCategory] = useState('ALL');
  const [course, setCourse] = useState('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterReferences(REFERENCES_CATALOG, { category, course, query }),
    [category, course, query]
  );

  const hasActiveFilters = category !== 'ALL' || course !== 'ALL' || query.trim() !== '';

  const resetFilters = () => {
    setCategory('ALL');
    setCourse('ALL');
    setQuery('');
  };

  return (
    <div className="retro-window references-window" style={{ maxWidth: '980px', width: '94%' }}>
      <div className="retro-window-header" style={{ justifyContent: 'space-between', gap: '12px' }}>
        <div className="window-title" style={{ minWidth: 0 }}>ADDITIONAL REFERENCES</div>
        <div className="number-display-mode-badge">
          {filtered.length} / {REFERENCES_CATALOG.length} RESOURCES
        </div>
      </div>

      <div
        className="retro-window-body"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          padding: 'clamp(14px, 2.2vw, 22px)',
          color: 'var(--text-main)',
          fontFamily: 'var(--font-retro)',
        }}
      >
        <p style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.5, color: 'var(--text-dim)' }}>
          Curated textbooks, softwares &amp; webapps, and open academic documentation supporting Operations
          Research (OR I &amp; OR II) and Operations Management (OM).
        </p>

        {/* Filter Controls */}
        <div className="references-controls">
          <div className="references-tabs" role="tablist" aria-label="Reference category filter">
            {REFERENCE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat.id)}
                  className={`references-tab-btn ${active ? 'is-active' : ''}`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="references-filter-row">
            <div className="references-course-group" role="group" aria-label="Course filter">
              <span className="references-course-label">COURSE:</span>
              {REFERENCE_COURSES.map((c) => {
                const active = course === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCourse(c.id)}
                    className={`references-course-pill ${active ? 'is-active' : ''}`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            <div className="references-search-wrap">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, author, topic, or tag..."
                aria-label="Search additional references"
                className="pill-input references-search-input"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="references-search-clear"
                  aria-label="Clear search"
                  title="Clear search"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Resource List */}
        <div className="references-list-scroll">
          {filtered.length === 0 ? (
            <div className="references-empty-state">
              <div style={{ fontWeight: 700, letterSpacing: '0.1em' }}>
                NO MATCHING REFERENCES FOUND
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
                Try clearing your search term or switching category and course filters.
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="pill-button"
                  style={{ fontSize: '0.78rem', padding: '6px 16px' }}
                >
                  RESET FILTERS
                </button>
              )}
            </div>
          ) : (
            <div className="references-card-grid">
              {filtered.map((item) => (
                <article key={item.id} className="reference-card">
                  <div className="reference-card-top">
                    <span className="reference-category-label">
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                    <div className="reference-course-badges">
                      {item.platform && (
                        <span
                          className={`ref-platform-badge ${
                            item.platform === 'WEB' ? 'is-web' : 'is-desktop'
                          }`}
                        >
                          {PLATFORM_LABELS[item.platform] || item.platform}
                        </span>
                      )}
                      {item.courses.map((crs) => (
                        <span key={crs} className="reference-course-badge">
                          {crs}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="reference-card-header">
                    <h3 className="reference-card-title">{item.title}</h3>
                    <div className="reference-card-author">{item.authorOrOrg}</div>
                  </div>

                  <p className="reference-card-summary">{item.summary}</p>

                  <div className="reference-card-footer">
                    <div className="reference-tags">
                      {(item.tags || []).slice(0, 4).map((tag) => (
                        <span key={tag} className="reference-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pill-button reference-open-btn"
                      aria-label={`Open ${item.title} in new tab`}
                    >
                      OPEN ↗
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="references-disclaimer">
          External links open official third-party publisher, academic, or open-source websites not affiliated with Operations Daily.
        </div>
      </div>
    </div>
  );
};

export default ReferencesPanel;
