import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getSolveHistory,
  fetchSolveHistoryFromCloud,
  deleteSolveRecord,
  clearSolveHistory,
} from '../../services/api';
import { checkMatchesCurrentDailyProblem } from '../../services/dailyChallengesService';
import { exportHistoryToJSON } from '../../services/exportService';
import { TrashIcon } from '../common/RetroIcons';

const SolverHistoryList = () => {
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);
  const [selectedType, setSelectedType] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setHistory(getSolveHistory());
    fetchSolveHistoryFromCloud().then((records) => {
      if (records && Array.isArray(records)) {
        setHistory(records);
      }
    });
  }, []);

  const handleReload = (item) => {
    if (!item.details) {
      navigate('/solver');
      return;
    }

    const rawModel = item.details.model || item.details;
    const normType = String(item.type || 'LP').toUpperCase();
    const trackForCheck = normType === 'SENSITIVITY' ? 'SA' : normType;

    // Defensively strip any cached results if the reloaded model happens to match today's active daily challenge
    const lockout = checkMatchesCurrentDailyProblem(trackForCheck, rawModel);
    const modelToLoad =
      lockout.isMatch && rawModel && typeof rawModel === 'object'
        ? { ...rawModel, results: undefined }
        : rawModel;

    if (normType === 'SENSITIVITY' || normType === 'SA') {
      navigate('/solver/sensitivity', { state: { model: modelToLoad } });
    } else if (normType === 'IP') {
      navigate('/solver/ip', { state: { model: modelToLoad } });
    } else if (normType === 'TP') {
      navigate('/solver/special/transportation', { state: { model: modelToLoad } });
    } else if (normType === 'AS') {
      navigate('/solver/special/assignment', { state: { model: modelToLoad } });
    } else if (normType === 'SR') {
      navigate('/solver/special/shortest-route', { state: { model: modelToLoad } });
    } else if (normType === 'NF') {
      navigate('/solver/special/network-flow', { state: { model: modelToLoad } });
    } else if (normType === 'PS') {
      navigate('/solver/special/project-scheduling', { state: { model: modelToLoad } });
    } else {
      navigate('/solver/lp', { state: { model: modelToLoad } });
    }
  };

  const handleDeleteItem = (e, item) => {
    e.stopPropagation();
    const updated = deleteSolveRecord(item.id);
    setHistory(updated);
  };

  const handleClearAll = () => {
    clearSolveHistory();
    setHistory([]);
    setConfirmClear(false);
  };

  const filterTabs = ['ALL', 'LP', 'IP', 'SA', 'TP', 'AS', 'SR', 'NF', 'PS'];

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const normType = String(item.type || '').toUpperCase();
      const matchesType =
        selectedType === 'ALL' ||
        normType === selectedType ||
        (selectedType === 'SA' && normType === 'SENSITIVITY');

      if (!matchesType) return false;

      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      const desc = String(item.description || '').toLowerCase();
      const time = String(item.timestamp || '').toLowerCase();
      const method = String(item.details?.method || '').toLowerCase();
      return desc.includes(q) || time.includes(q) || method.includes(q) || normType.includes(q);
    });
  }, [history, selectedType, searchQuery]);

  return (
    <div className="retro-window" style={{ maxWidth: '850px', width: '100%' }}>
      <div className="retro-window-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="window-title">SOLVER HISTORY</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', letterSpacing: '0.1em', fontWeight: 700 }}>
          {history.length} {history.length === 1 ? 'RECORD' : 'RECORDS'}
        </div>
      </div>

      <div className="retro-window-body" style={{ minHeight: '340px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Controls Bar: Type Tabs & Search */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Type Filter Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-dim)', marginRight: '4px' }}>
              FILTER:
            </span>
            {filterTabs.map((t) => {
              const active = selectedType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedType(t)}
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
                  {t}
                </button>
              );
            })}
          </div>

          {/* Search Box & Clear Button Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <input
              type="text"
              placeholder="SEARCH BY DATE, SOLVER, OR METHOD..."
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

            {history.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => exportHistoryToJSON(history)}
                  className="retro-btn"
                  title="Export all solve history records to a JSON file"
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

        {/* List of Records */}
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
                gap: '10px',
              }}
            >
              <span>
                {history.length === 0
                  ? 'NO SOLVE RECORDS FOUND. RUN AN ANALYSIS TO BEGIN.'
                  : 'NO RECORDS MATCH THE APPLIED FILTER.'}
              </span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType('ALL');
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
              {filteredHistory.map((item) => (
                <li
                  key={item.id}
                  onClick={() => handleReload(item)}
                  title="Click to reload this model into solver"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    fontSize: '0.86rem',
                    letterSpacing: '0.08em',
                    cursor: 'pointer',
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
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      color: 'var(--bg-panel)',
                      backgroundColor: 'var(--neon)',
                      padding: '2px 7px',
                      borderRadius: '3px',
                      flexShrink: 0,
                    }}
                  >
                    {item.type}
                  </span>
                  <span
                    style={{
                      flex: 1,
                      textTransform: 'uppercase',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.description || `SOLVED ${item.type} PROBLEM ${item.timestamp}`}
                  </span>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 }}>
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
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default SolverHistoryList;
