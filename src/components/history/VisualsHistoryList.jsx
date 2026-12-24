import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getVisualHistory,
  fetchVisualHistoryFromCloud,
  renameVisualRecord,
  deleteVisualRecord,
  clearVisualHistory,
} from '../../services/api';
import {
  VISUAL_MODULE_META,
  getModulesForCourse,
  resolveVisualCourse,
} from '../../services/visual/visualModulesRegistry';
import { exportHistoryToJSON } from '../../services/exportService';
import { TrashIcon } from '../common/RetroIcons';
import CourseFilterBar, { useCourseFilter } from '../common/CourseFilterBar';

const HISTORY_COURSE_OPTIONS = [
  { id: 'ALL', label: 'ALL' },
  { id: 'OR1', label: 'OR I' },
  { id: 'OR2', label: 'OR II' },
  { id: 'OM', label: 'OM' },
];

const SOURCE_LABELS = {
  SAVE: 'SAVED',
  EXPORT_SVG: 'SVG',
  EXPORT_PNG: 'PNG',
  EXPORT_JSON: 'JSON',
};

const VisualsHistoryList = () => {
  const navigate = useNavigate();
  const [course, setCourse] = useCourseFilter({ includeAll: true });
  const [history, setHistory] = useState([]);
  const [selectedModule, setSelectedModule] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draftName, setDraftName] = useState('');

  useEffect(() => {
    setSelectedModule('ALL');
    setConfirmClear(false);
    setEditingId(null);
  }, [course]);

  useEffect(() => {
    let active = true;
    setHistory(getVisualHistory());
    fetchVisualHistoryFromCloud().then((records) => {
      if (active && records && Array.isArray(records)) {
        setHistory(records);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const isOR2 = course === 'OR2';
  const isOM = course === 'OM';

  const courseHistory = useMemo(() => {
    if (course === 'ALL') return history;
    return history.filter((item) => {
      const resolved = item?.course || resolveVisualCourse(item?.moduleId, item?.config || {});
      return String(resolved).toUpperCase() === course;
    });
  }, [history, course]);

  const filterModules = useMemo(
    () => (course === 'ALL' ? ['ALL', ...Object.keys(VISUAL_MODULE_META)] : ['ALL', ...getModulesForCourse(course)]),
    [course]
  );

  const filteredHistory = useMemo(() => {
    return courseHistory.filter((item) => {
      const modSlug = String(item.moduleId || '');
      const matchesModule = selectedModule === 'ALL' || modSlug === selectedModule;
      if (!matchesModule) return false;

      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      const meta = VISUAL_MODULE_META[modSlug];
      const desc = String(item.description || '').toLowerCase();
      const time = String(item.timestamp || '').toLowerCase();
      const source = String(SOURCE_LABELS[item.source] || item.source || '').toLowerCase();
      const title = String(meta?.title || modSlug).toLowerCase();
      const shortLabel = String(meta?.shortLabel || '').toLowerCase();
      return (
        desc.includes(q) ||
        time.includes(q) ||
        source.includes(q) ||
        title.includes(q) ||
        shortLabel.includes(q) ||
        modSlug.toLowerCase().includes(q)
      );
    });
  }, [courseHistory, selectedModule, searchQuery]);

  const handleReload = (item) => {
    if (editingId === item.id) return;
    if (!item?.moduleId) {
      navigate('/visuals');
      return;
    }
    navigate(`/visuals/${item.moduleId}`, {
      state: {
        visualRecord: {
          id: item.id,
          moduleId: item.moduleId,
          config: item.config || {},
        },
      },
    });
  };

  const handleDeleteItem = (e, item) => {
    e.stopPropagation();
    if (editingId === item.id) setEditingId(null);
    const updated = deleteVisualRecord(item.id);
    setHistory(updated);
  };

  const handleStartRename = (e, item) => {
    e.stopPropagation();
    setEditingId(item.id);
    setDraftName(item.description || VISUAL_MODULE_META[item.moduleId]?.title || '');
  };

  const handleSaveRename = (e, item) => {
    e.stopPropagation();
    const trimmed = draftName.trim();
    if (!trimmed) return;
    const updated = renameVisualRecord(item.id, trimmed);
    setHistory(updated);
    setEditingId(null);
  };

  const handleCancelRename = (e) => {
    e.stopPropagation();
    setEditingId(null);
    setDraftName('');
  };

  const handleClearAll = () => {
    const remaining = clearVisualHistory(course === 'ALL' ? null : course);
    setHistory(remaining);
    setConfirmClear(false);
    setEditingId(null);
  };

  return (
    <div className="retro-window" style={{ maxWidth: '850px', width: '100%' }}>
      <div className="retro-window-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div className="window-title" style={{ minWidth: 0, flex: '1 1 auto' }}>
          {course === 'ALL'
            ? 'ALL VISUALS HISTORY'
            : isOM
            ? 'OPERATIONS MANAGEMENT VISUALS HISTORY'
            : isOR2
            ? 'OPERATIONS RESEARCH II VISUALS HISTORY'
            : 'OPERATIONS RESEARCH I VISUALS HISTORY'}
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', letterSpacing: '0.1em', fontWeight: 700, flexShrink: 0 }}>
          {courseHistory.length} {courseHistory.length === 1 ? 'RECORD' : 'RECORDS'}
        </div>
      </div>

      <div className="retro-window-body" style={{ minHeight: '340px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Controls Bar: Course Chips, Module Filter Tabs & Search */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <CourseFilterBar
            compact
            value={course}
            onChange={setCourse}
            options={HISTORY_COURSE_OPTIONS}
            ariaLabel="Visuals history course filter"
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-dim)', marginRight: '4px' }}>
              FILTER:
            </span>
            {filterModules.map((slug) => {
              const active = selectedModule === slug;
              const label = slug === 'ALL' ? 'ALL' : VISUAL_MODULE_META[slug]?.shortLabel || slug.toUpperCase();
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setSelectedModule(slug)}
                  style={{
                    backgroundColor: active ? 'var(--neon)' : 'var(--btn-bg)',
                    color: active ? 'var(--bg-panel)' : 'var(--text-main)',
                    border: '1px solid var(--btn-border)',
                    borderRadius: '4px',
                    fontSize: '0.80rem',
                    fontWeight: 700,
                    padding: '4px 10px',
                    cursor: 'pointer',
                    letterSpacing: '0.08em',
                    fontFamily: 'inherit',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Search Box & Export/Clear Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <input
              type="text"
              placeholder="SEARCH BY MODULE, LABEL, DATE, OR SOURCE..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="retro-input"
              style={{
                flex: '1 1 240px',
                fontSize: '0.85rem',
                padding: '6px 10px',
                backgroundColor: 'var(--input-bg)',
                color: 'var(--text-main)',
                border: '1px solid var(--border-panel)',
                borderRadius: '4px',
                fontFamily: 'inherit',
                letterSpacing: '0.08em',
                outline: 'none',
              }}
            />

            {courseHistory.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => exportHistoryToJSON(courseHistory, `visuals_history_${course.toLowerCase()}`)}
                  className="retro-btn"
                  title="Export course visuals history records to a JSON file"
                  style={{
                    fontSize: '0.80rem',
                    padding: '5px 12px',
                    color: 'var(--btn-text)',
                    border: '1px solid var(--btn-border)',
                    backgroundColor: 'var(--surface-highlight)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    letterSpacing: '0.08em',
                    fontWeight: 700,
                  }}
                >
                  EXPORT LOGS (JSON) ⤓
                </button>

                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="retro-btn"
                    style={{
                      fontSize: '0.80rem',
                      padding: '5px 12px',
                      color: 'var(--error-text)',
                      border: '1px solid var(--error-border)',
                      backgroundColor: 'var(--error-bg)',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      letterSpacing: '0.08em',
                      fontWeight: 700,
                    }}
                  >
                    CLEAR HISTORY
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--error-text)', fontWeight: 700 }}>
                      CONFIRM?
                    </span>
                    <button
                      type="button"
                      onClick={handleClearAll}
                      style={{
                        fontSize: '0.78rem',
                        padding: '3px 8px',
                        color: '#ffffff',
                        backgroundColor: 'var(--error-border)',
                        border: '1px solid var(--error-border)',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontFamily: 'inherit',
                      }}
                    >
                      YES, CLEAR
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      style={{
                        fontSize: '0.78rem',
                        padding: '3px 8px',
                        color: 'var(--text-main)',
                        backgroundColor: 'transparent',
                        border: '1px solid var(--border-panel)',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontWeight: 700,
                      }}
                    >
                      CANCEL
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* List of Visuals Records */}
        <div style={{ flex: 1 }}>
          {filteredHistory.length === 0 ? (
            <div
              style={{
                opacity: 0.88,
                color: 'var(--text-dim)',
                fontSize: '0.85rem',
                letterSpacing: '0.1em',
                padding: '28px 0',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <span>
                {courseHistory.length === 0
                  ? course === 'ALL'
                    ? 'NO SAVED VISUALS FOUND. SAVE OR EXPORT A DIAGRAM TO BEGIN.'
                    : 'NO SAVED VISUALS FOUND FOR THIS COURSE. SAVE OR EXPORT A DIAGRAM TO BEGIN.'
                  : 'NO RECORDS MATCH THE APPLIED FILTER.'}
              </span>
              {courseHistory.length === 0 ? (
                <button
                  type="button"
                  onClick={() => navigate('/visuals')}
                  className="pill-button"
                  style={{ fontSize: '0.8rem', padding: '6px 16px' }}
                >
                  OPEN VISUALS ↗
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedModule('ALL');
                    setSearchQuery('');
                  }}
                  className="retro-btn"
                  style={{
                    fontSize: '0.78rem',
                    padding: '4px 12px',
                    color: 'var(--btn-text)',
                    backgroundColor: 'var(--surface-highlight)',
                    border: '1px solid var(--btn-border)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    letterSpacing: '0.08em',
                    fontWeight: 700,
                  }}
                >
                  RESET FILTER
                </button>
              )}
            </div>
          ) : (
            <ul
              style={{
                listStyle: 'none',
                padding: 0,
                margin: 0,
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              {filteredHistory.map((item) => {
                const modMeta = VISUAL_MODULE_META[item.moduleId];
                const isEditing = editingId === item.id;
                const sourceTag = SOURCE_LABELS[item.source] || 'SAVED';

                return (
                  <li
                    key={item.id}
                    role="button"
                    tabIndex={isEditing ? -1 : 0}
                    aria-label={`Reload ${item.description || modMeta?.title || 'saved visual'} into Visuals`}
                    onClick={() => handleReload(item)}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget || isEditing) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleReload(item);
                      }
                    }}
                    title={isEditing ? 'Editing label' : 'Click to reload this diagram into Visuals'}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px 10px',
                      fontSize: '0.86rem',
                      letterSpacing: '0.06em',
                      cursor: isEditing ? 'default' : 'pointer',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--surface-subtle)',
                      color: 'var(--text-main)',
                      transition: 'all 0.15s ease',
                    }}
                    className="history-item"
                  >
                    <span
                      style={{
                        display: 'inline-block',
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        background: 'var(--neon)',
                        boxShadow: 'var(--glow-shadow)',
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 800,
                        color: 'var(--bg-panel)',
                        backgroundColor: 'var(--neon)',
                        padding: '2px 7px',
                        borderRadius: '3px',
                        flexShrink: 0,
                      }}
                    >
                      {modMeta?.shortLabel || String(item.moduleId || '').toUpperCase()}
                    </span>
                    <span
                      style={{
                        fontSize: '0.70rem',
                        fontWeight: 700,
                        color: 'var(--text-dim)',
                        border: '1px solid var(--border-panel)',
                        padding: '1px 6px',
                        borderRadius: '3px',
                        flexShrink: 0,
                      }}
                    >
                      {sourceTag}
                    </span>

                    {isEditing ? (
                      <div
                        style={{ display: 'flex', flex: '1 1 220px', alignItems: 'center', gap: '6px', minWidth: 0 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={draftName}
                          maxLength={200}
                          autoFocus
                          aria-label="Edit saved visual name"
                          onChange={(e) => setDraftName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename(e, item);
                            if (e.key === 'Escape') handleCancelRename(e);
                          }}
                          style={{
                            flex: 1,
                            minWidth: '120px',
                            fontSize: '0.82rem',
                            padding: '4px 8px',
                            backgroundColor: 'var(--input-bg)',
                            color: 'var(--text-main)',
                            border: '1px solid var(--neon)',
                            borderRadius: '4px',
                            fontFamily: 'inherit',
                            outline: 'none',
                          }}
                        />
                        <button
                          type="button"
                          onClick={(e) => handleSaveRename(e, item)}
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '4px 8px',
                            borderRadius: '4px',
                            border: '1px solid var(--btn-border)',
                            backgroundColor: 'var(--neon)',
                            color: 'var(--bg-panel)',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          }}
                        >
                          SAVE
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelRename}
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '4px 8px',
                            borderRadius: '4px',
                            border: '1px solid var(--border-panel)',
                            backgroundColor: 'transparent',
                            color: 'var(--text-main)',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          }}
                        >
                          CANCEL
                        </button>
                      </div>
                    ) : (
                      <span
                        style={{
                          flex: '1 1 180px',
                          minWidth: 0,
                          overflowWrap: 'break-word',
                        }}
                      >
                        {item.description || `${modMeta?.title || item.moduleId} · ${item.timestamp || ''}`}
                      </span>
                    )}

                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 }}>
                      {!isEditing && (
                        <button
                          type="button"
                          onClick={(e) => handleStartRename(e, item)}
                          title="Rename saved visual"
                          aria-label="Rename saved visual"
                          style={{
                            background: 'transparent',
                            color: 'var(--text-dim)',
                            border: '1px solid var(--border-subtle)',
                            padding: '2px 7px',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            fontFamily: 'inherit',
                          }}
                        >
                          ✎
                        </button>
                      )}
                      <span
                        style={{
                          fontSize: '0.76rem',
                          border: '1px solid var(--badge-border)',
                          backgroundColor: 'var(--badge-bg)',
                          color: 'var(--badge-text)',
                          padding: '2px 8px',
                          borderRadius: '12px',
                          textTransform: 'uppercase',
                          fontWeight: 700,
                        }}
                      >
                        RELOAD ↗
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteItem(e, item)}
                        title="Delete this record"
                        aria-label="Delete saved visual"
                        className="row-del-btn"
                        style={{
                          background: 'transparent',
                          padding: '3px',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <TrashIcon size={13} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default VisualsHistoryList;
