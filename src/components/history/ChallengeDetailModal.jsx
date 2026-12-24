import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { buildChallengePath } from '../../services/challengeRoutes';
import { getDayKey } from '../../services/dailyChallengesService';
import DailyModelDisplay from '../challenge/DailyModelDisplay';
import OR2ChallengeDisplay from '../challenge/OR2ChallengeDisplay';
import OMChallengeDisplay from '../challenge/OMChallengeDisplay';
import { FractionValue } from '../solver/SimplexTableau';
import { useNumberFormat } from '../../context/NumberFormatContext';
import { formatNumericValue, formatEmbeddedFractions } from '../../services/numberFormatService';
import MathText from '../common/MathText';
import { formatVariable } from '../../services/mathFormatting';
import {
  isCurrentDailyDate,
  isPastDailyDate,
  isFutureDailyDate,
  isBeforeAppLaunch,
  formatDateKeyLabel,
} from '../../services/dailyChallengesService';
import { solveBigM } from '../../services/bigMEngine';
import { solveCuttingPlane } from '../../services/cuttingPlaneEngine';

/* ─────────────────────────────────────────────────
   Challenge Detail / Archive Modal Component
   Allows inspecting current or past archived challenges:
   - Rejects future / pre-launch dates defensively.
   - Blocks solver execution for today's active challenge.
   - Runs past archived challenges DIRECTLY in solvers (autoRun: true).
───────────────────────────────────────────────── */
const ChallengeDetailModal = ({ track, dateKey, record, model, onClose }) => {
  const navigate = useNavigate();
  const { formatConfig } = useNumberFormat();
  const [showSolution, setShowSolution] = useState(false);

  const isSolved = Boolean(record);
  const isCurrentDate = isCurrentDailyDate(dateKey);
  const isPastDate = isPastDailyDate(dateKey);
  const isUnavailableDate = isFutureDailyDate(dateKey) || isBeforeAppLaunch(dateKey);

  const trackTitle =
    track === 'LP'
      ? 'DAILY LINEAR PROGRAMMING'
      : track === 'IP'
      ? 'DAILY INTEGER PROGRAMMING'
      : track === 'SA'
      ? 'DAILY SENSITIVITY ANALYSIS'
      : track === 'OR2_DP'
      ? 'DAILY OPERATIONS RESEARCH II — DYNAMIC & GOAL PROGRAMMING'
      : track === 'OR2_ST'
      ? 'DAILY OPERATIONS RESEARCH II — QUEUEING & MARKOV CHAINS'
      : track === 'OR2_DG'
      ? 'DAILY OPERATIONS RESEARCH II — INVENTORY, DECISION & GAME THEORY'
      : track === 'OR2_NL'
      ? 'DAILY OPERATIONS RESEARCH II — NONLINEAR PROGRAMMING'
      : track === 'OM_ST'
      ? 'DAILY OPERATIONS MANAGEMENT — SCHEDULING THEORY'
      : track === 'OM_FL'
      ? 'DAILY OPERATIONS MANAGEMENT — FACILITY LOCATION'
      : track === 'OM_LY'
      ? 'DAILY OPERATIONS MANAGEMENT — FACILITY LAYOUT & LINE BALANCING'
      : track === 'OM_FC'
      ? 'DAILY OPERATIONS MANAGEMENT — FORECASTING & AGGREGATE PLANNING'
      : track === 'OM_CB'
      ? 'DAILY OPERATIONS MANAGEMENT — COST–BENEFIT ANALYSIS'
      : track === 'OM_LQ'
      ? 'DAILY OPERATIONS MANAGEMENT — LEAN, MAINTENANCE & QUALITY'
      : 'DAILY SPECIAL MODELS';

  // Compute exact optimal LP/IP key only when the user has already solved it and expands the solution key
  const computedLpIpKey = useMemo(() => {
    if (!isSolved || !showSolution || (track !== 'LP' && track !== 'IP') || !model) {
      return null;
    }
    try {
      const solver = track === 'IP' ? solveCuttingPlane : solveBigM;
      const sol = solver({
        isMax: model.isMax,
        objective: model.rawObjective,
        constraints: model.constraints,
      });
      if (sol && !sol.error && sol.optimalZ !== undefined) {
        return sol;
      }
    } catch {
      // fallback gracefully
    }
    return null;
  }, [isSolved, showSolution, track, model]);

  const handleRunDirectlyInSolver = () => {
    if (!isPastDate || !model) return;

    const navMeta = { autoRun: true, archiveDateKey: dateKey };

    if ((String(track).startsWith('OR2_') || String(track).startsWith('OM_')) && model.solverRoute && model.solverModel) {
      navigate(model.solverRoute, {
        state: {
          model: model.solverModel,
          ...navMeta,
        },
      });
      return;
    }

    if (track === 'LP') {
      const formattedModel = {
        solverType: 'LP',
        method: 'BIG M',
        numVars: model.numVars || 2,
        isMax: model.isMax !== undefined ? model.isMax : true,
        objective: (model.rawObjective || []).map(String),
        constraints: (model.constraints || []).map((c) => ({
          coefficients: (c.coefficients || []).map(String),
          relation: c.relation || '<=',
          rhs: String(c.rhs ?? ''),
        })),
      };
      navigate('/solver/lp', { state: { model: formattedModel, ...navMeta } });
    } else if (track === 'IP') {
      const formattedModel = {
        solverType: 'IP',
        method: 'CUTTING PLANE',
        numVars: model.numVars || 2,
        isMax: model.isMax !== undefined ? model.isMax : false,
        objective: (model.rawObjective || []).map(String),
        constraints: (model.constraints || []).map((c) => ({
          coefficients: (c.coefficients || []).map(String),
          relation: c.relation || '<=',
          rhs: String(c.rhs ?? ''),
        })),
      };
      navigate('/solver/ip', { state: { model: formattedModel, ...navMeta } });
    } else if (track === 'SA') {
      const primal = model.primalModel || {
        isMax: true,
        numVars: 2,
        rawObjective: [3, 4],
        constraints: [
          { coefficients: [1, 2], relation: '<=', rhs: 8 },
          { coefficients: [1, 1], relation: '<=', rhs: 6 },
        ],
      };
      navigate('/solver/sensitivity', {
        state: {
          model: {
            title: 'SENSITIVITY ANALYSIS',
            isMax: primal.isMax !== undefined ? primal.isMax : true,
            numVars: primal.numVars || (primal.rawObjective?.length ?? 2),
            rawObjective: (primal.rawObjective || []).map(String),
            objective: (primal.rawObjective || []).map(String),
            constraints: (primal.constraints || []).map((c) => ({
              coefficients: (c.coefficients || []).map(String),
              relation: c.relation || '<=',
              rhs: String(c.rhs ?? ''),
            })),
          },
          ...navMeta,
        },
      });
    } else if (track === 'SP') {
      if (model.tableType === 'TRANSPORTATION') {
        navigate('/solver/special/transportation', {
          state: {
            model: {
              sources: model.sources,
              dests: model.dests,
              costMatrix: (model.costMatrix || []).map((row) => row.map(String)),
              supply: (model.supply || []).map(String),
              demand: (model.demand || []).map(String),
              method: model.method || 'STEPPING STONE',
              isMax: false,
            },
            ...navMeta,
          },
        });
      } else if (model.tableType === 'ASSIGNMENT') {
        navigate('/solver/special/assignment', {
          state: {
            model: {
              workers: model.workers,
              tasks: model.tasks,
              costMatrix: (model.costMatrix || []).map((row) => row.map(String)),
              method: 'HUNGARIAN METHOD',
              isMax: false,
            },
            ...navMeta,
          },
        });
      } else if (model.tableType === 'EDGES') {
        navigate('/solver/special/shortest-route', {
          state: {
            model: {
              method: "DIJKSTRA'S METHOD",
              startNode: model.startNode || 'A',
              targetNode: model.targetNode || 'D',
              edges: (model.edges || []).map((e) => ({
                from: String(e.from),
                to: String(e.to),
                weight: String(e.weight),
              })),
            },
            ...navMeta,
          },
        });
      } else if (model.tableType === 'CAPACITIES') {
        navigate('/solver/special/network-flow', {
          state: {
            model: {
              method: 'MAXIMUM FLOW/ MINIMUM CUT',
              sourceNode: model.sourceNode || 'S',
              sinkNode: model.sinkNode || 'T',
              edges: (model.edges || []).map((e) => ({
                from: String(e.from),
                to: String(e.to),
                capacity: String(e.capacity),
              })),
            },
            ...navMeta,
          },
        });
      } else if (model.tableType === 'TASKS') {
        navigate('/solver/special/project-scheduling', {
          state: {
            model: {
              method: 'PERT/CPM',
              tasks: (model.tasks || []).map((t) => ({
                task: String(t.task),
                predecessor: String(t.predecessor),
                optTime: String(t.optTime),
                likelyTime: String(t.likelyTime),
                pessTime: String(t.pessTime),
              })),
            },
            ...navMeta,
          },
        });
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleAttemptChallenge = () => {
    if (isUnavailableDate) return;
    navigate(buildChallengePath(track, dateKey, getDayKey()));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Challenge Details"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.72)',
        backdropFilter: 'blur(5px)',
        zIndex: 2000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="retro-window"
        style={{
          maxWidth: '820px',
          width: '100%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: 'var(--dialog-shadow)',
        }}
      >
        {/* Modal Window Header */}
        <div
          className="retro-window-header"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 16px',
          }}
        >
          <div className="window-title" style={{ fontSize: '0.96rem' }}>
            {isCurrentDate ? 'ACTIVE CHALLENGE' : 'CHALLENGE ARCHIVE'} // {track} // {dateKey}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-main)',
              cursor: 'pointer',
              fontWeight: 800,
              fontSize: '1rem',
              lineHeight: 1,
            }}
          >
            [X]
          </button>
        </div>

        {/* Defensive Guard for Future or Pre-Launch Dates */}
        {isUnavailableDate ? (
          <div
            className="retro-window-body"
            style={{
              padding: '28px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              alignItems: 'center',
              textAlign: 'center',
              color: 'var(--text-main)',
            }}
          >
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--warning-text)' }}>
              CHALLENGE DATE UNAVAILABLE ({dateKey})
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-dim)', maxWidth: '520px', lineHeight: 1.5 }}>
              Challenges are strictly available from August 1, 2026 through today. Future challenges remain locked until their scheduled date arrives.
            </div>
            <button
              type="button"
              onClick={onClose}
              className="retro-btn"
              style={{
                fontSize: '0.85rem',
                padding: '8px 20px',
                color: 'var(--btn-text)',
                border: '1.5px solid var(--btn-border)',
                backgroundColor: 'var(--btn-bg)',
                borderRadius: '4px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontWeight: 700,
              }}
            >
              CLOSE
            </button>
          </div>
        ) : (
          <>
            {/* Modal Window Body */}
            <div
              className="retro-window-body"
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '18px',
                padding: '20px',
              }}
            >
              {/* Status and Meta Info Banner */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                  padding: '12px 14px',
                  backgroundColor: isSolved ? 'var(--success-bg)' : 'var(--surface-elevated)',
                  border: `1.5px solid ${isSolved ? 'var(--success-border)' : 'var(--border-panel)'}`,
                  borderRadius: '6px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '0.1em' }}>
                    {trackTitle}
                  </div>
                  <div style={{ fontSize: '0.80rem', color: 'var(--text-dim)', marginTop: '2px' }}>
                    SCHEDULED DATE: {formatDateKeyLabel(dateKey)} ({dateKey})
                  </div>
                </div>

                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {isCurrentDate && (
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          color: 'var(--warning-text)',
                          backgroundColor: 'var(--warning-bg)',
                          border: '1px solid var(--warning-border)',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          letterSpacing: '0.08em',
                        }}
                      >
                        TODAY · ACTIVE
                      </span>
                    )}
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: isSolved ? 'var(--success-text)' : 'var(--badge-text)',
                        backgroundColor: isSolved ? 'var(--success-bg)' : 'var(--badge-bg)',
                        border: `1px solid ${isSolved ? 'var(--success-border)' : 'var(--badge-border)'}`,
                        padding: '3px 9px',
                        borderRadius: '4px',
                        letterSpacing: '0.08em',
                      }}
                    >
                      {isSolved ? 'COMPLETED ✔' : isCurrentDate ? 'UNSOLVED' : 'UNSOLVED ARCHIVE'}
                    </span>
                  </div>
                  {isSolved && record?.solvedAt && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-dim)' }}>
                      SOLVED: {new Date(record.solvedAt).toLocaleDateString()} {new Date(record.solvedAt).toLocaleTimeString()}
                    </div>
                  )}
                </div>
              </div>

              {/* Model Formulation / Matrix Viewer */}
              <div
                style={{
                  padding: '16px',
                  backgroundColor: 'var(--surface-subtle)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                }}
              >
                <div
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    letterSpacing: '0.12em',
                    marginBottom: '14px',
                    borderBottom: '1px solid var(--border-subtle)',
                    paddingBottom: '6px',
                  }}
                >
                  PROBLEM FORMULATION &amp; INPUTS:
                </div>

                {/* Render based on Track */}
                {String(track).startsWith('OM_') ? (
                  <OMChallengeDisplay model={model} />
                ) : String(track).startsWith('OR2_') ? (
                  <OR2ChallengeDisplay model={model} />
                ) : track === 'LP' || track === 'IP' ? (
                  <DailyModelDisplay model={model} />
                ) : track === 'SA' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', color: 'var(--text-main)' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, letterSpacing: '0.08em' }}>
                      <MathText text={formatEmbeddedFractions(model.prompt, formatConfig)} />
                    </div>

                    {/* Canonical Simplex Tableau */}
                    <div style={{ overflowX: 'auto', width: '100%' }}>
                      <table className="retro-matrix-table">
                        <thead>
                          <tr>
                            <th className="dim-header">I2</th>
                            <th>BV</th>
                            <th>Z</th>
                            <th>X<sub>1</sub></th>
                            <th>X<sub>2</sub></th>
                            <th>S<sub>1</sub></th>
                            <th>S<sub>2</sub></th>
                            <th className="dim-header">RHS</th>
                            <th>R</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(model.tableau?.rows || []).map((row, r) => (
                            <tr key={r}>
                              <td className="dim-header" style={{ fontWeight: 700 }}>
                                R{r + 1}
                              </td>
                              <td style={{ fontWeight: 700 }}>
                                {formatVariable(row.bv)}
                              </td>
                              <td><FractionValue value={row.z} /></td>
                              <td><FractionValue value={row.x1} /></td>
                              <td><FractionValue value={row.x2} /></td>
                              <td><FractionValue value={row.s1} /></td>
                              <td><FractionValue value={row.s2} /></td>
                              <td className="dim-header" style={{ fontWeight: 700 }}>
                                <FractionValue value={row.rhs} />
                              </td>
                              <td>-</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  /* SP Track */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', color: 'var(--text-main)' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, letterSpacing: '0.08em' }}>
                      <MathText text={formatEmbeddedFractions(model.prompt, formatConfig)} />
                    </div>

                    {/* Transportation Matrix */}
                    {model.tableType === 'TRANSPORTATION' && (
                      <div style={{ overflowX: 'auto', width: '100%' }}>
                        <table className="retro-matrix-table">
                          <thead>
                            <tr>
                              <th>FROM / TO</th>
                              {(model.dests || []).map((d, i) => (
                                <th key={i}>{d}</th>
                              ))}
                              <th>SUPPLY</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(model.sources || []).map((s, r) => (
                              <tr key={r}>
                                <td className="dim-header" style={{ fontWeight: 700 }}>{s}</td>
                                {(model.costMatrix?.[r] || []).map((val, c) => (
                                  <td key={c}><FractionValue value={val} /></td>
                                ))}
                                <td style={{ fontWeight: 700 }}>
                                  <FractionValue value={model.supply?.[r]} />
                                </td>
                              </tr>
                            ))}
                            <tr>
                              <td className="dim-header" style={{ fontWeight: 700 }}>DEMAND</td>
                              {(model.demand || []).map((dem, c) => (
                                <td key={c} style={{ fontWeight: 700 }}>
                                  <FractionValue value={dem} />
                                </td>
                              ))}
                              <td style={{ opacity: 0.5, fontWeight: 700 }}>Σ</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Assignment Matrix */}
                    {model.tableType === 'ASSIGNMENT' && (
                      <div style={{ overflowX: 'auto', width: '100%' }}>
                        <table className="retro-matrix-table">
                          <thead>
                            <tr>
                              <th>FROM / TO</th>
                              {(model.tasks || []).map((t, i) => (
                                <th key={i}>{t}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {(model.workers || []).map((w, r) => (
                              <tr key={r}>
                                <td className="dim-header" style={{ fontWeight: 700 }}>{w}</td>
                                {(model.costMatrix?.[r] || []).map((val, c) => (
                                  <td key={c}><FractionValue value={val} /></td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Edges or Capacities Table */}
                    {(model.tableType === 'EDGES' || model.tableType === 'CAPACITIES') && (
                      <div style={{ overflowX: 'auto', width: '100%' }}>
                        <table className="retro-matrix-table">
                          <thead>
                            <tr>
                              <th>FROM</th>
                              <th>TO</th>
                              <th>
                                {model.tableType === 'EDGES' ? 'WEIGHT / DISTANCE' : 'CAPACITY'}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {(model.edges || []).map((e, i) => (
                              <tr key={i}>
                                <td>{e.from}</td>
                                <td>{e.to}</td>
                                <td style={{ fontWeight: 700 }}>
                                  <FractionValue value={e.weight ?? e.capacity} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Tasks Table (PERT/CPM) */}
                    {model.tableType === 'TASKS' && (
                      <div style={{ overflowX: 'auto', width: '100%' }}>
                        <table className="retro-matrix-table">
                          <thead>
                            <tr>
                              <th>TASK</th>
                              <th>PREDECESSOR</th>
                              <th>a (OPT)</th>
                              <th>m (LIKELY)</th>
                              <th>b (PESS)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(model.tasks || []).map((t, i) => (
                              <tr key={i}>
                                <td className="dim-header" style={{ fontWeight: 700 }}>{t.task}</td>
                                <td>{t.predecessor}</td>
                                <td><FractionValue value={t.optTime} /></td>
                                <td><FractionValue value={t.likelyTime} /></td>
                                <td><FractionValue value={t.pessTime} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Solution & Explanation Key */}
              <div>
                {!isSolved ? (
                  <div
                    style={{
                      padding: '14px 16px',
                      backgroundColor: 'var(--warning-bg)',
                      border: '1px solid var(--warning-border)',
                      borderRadius: '6px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: 'var(--warning-text)',
                        fontWeight: 800,
                        fontSize: '0.85rem',
                        letterSpacing: '0.08em',
                      }}
                    >
                      <span>🔒 SOLUTION KEY LOCKED</span>
                    </div>
                    <div style={{ fontSize: '0.80rem', color: 'var(--warning-text)', opacity: 0.95, lineHeight: 1.45 }}>
                      {isCurrentDate
                        ? 'The verified solution key remains locked until you submit the correct answer in the Daily Challenge track. Current daily problems are blocked from solvers.'
                        : 'Submit the correct answer in the Daily Challenge track to unlock the verified solution key, or run this archived problem directly in the solver below.'}
                    </div>
                  </div>
                ) : !showSolution ? (
                  <button
                    type="button"
                    onClick={() => setShowSolution(true)}
                    className="retro-btn"
                    style={{
                      fontSize: '0.8rem',
                      padding: '7px 14px',
                      color: 'var(--btn-text)',
                      border: '1.5px solid var(--btn-border)',
                      backgroundColor: 'var(--surface-highlight)',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      letterSpacing: '0.08em',
                      fontWeight: 700,
                    }}
                  >
                    VIEW VERIFIED SOLUTION KEY ▼
                  </button>
                ) : (
                  <div
                    style={{
                      padding: '14px',
                      backgroundColor: 'var(--success-bg)',
                      border: '1.5px solid var(--success-border)',
                      borderRadius: '6px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--success-text)', letterSpacing: '0.1em' }}>
                        VERIFIED COMPLETION KEY:
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowSolution(false)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--success-text)',
                          cursor: 'pointer',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                        }}
                      >
                        [HIDE]
                      </button>
                    </div>

                    {model.correctValue !== undefined && (
                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-main)' }}>
                        CORRECT VALUE: {formatNumericValue(model.correctValue, formatConfig)}
                      </div>
                    )}

                    {model.explanation && (
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: 1.45 }}>
                        <MathText text={formatEmbeddedFractions(model.explanation, formatConfig)} />
                      </div>
                    )}

                    {computedLpIpKey && (
                      <div style={{ fontSize: '0.86rem', color: 'var(--text-main)', lineHeight: 1.5, fontWeight: 700 }}>
                        <div>Z* = {formatNumericValue(computedLpIpKey.optimalZ, formatConfig)}</div>
                        <div>
                          {Array.from({ length: model.numVars || 2 }, (_, idx) => {
                            const varName = `X${idx + 1}`;
                            const val = computedLpIpKey.variables?.[varName] ?? 0;
                            return `${formatVariable(varName)}* = ${formatNumericValue(val, formatConfig)}`;
                          }).join('  |  ')}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Window Footer Actions */}
            <div
              style={{
                padding: '14px 20px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
                backgroundColor: 'var(--header-bg)',
              }}
            >
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                {isCurrentDate ? (
                  <div
                    style={{
                      fontSize: '0.78rem',
                      padding: '7px 12px',
                      color: 'var(--warning-text)',
                      border: '1px solid var(--warning-border)',
                      backgroundColor: 'var(--warning-bg)',
                      borderRadius: '4px',
                      fontFamily: 'inherit',
                      fontWeight: 800,
                      letterSpacing: '0.07em',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                    title="Current active daily challenge problems are locked and cannot be run in general solvers."
                  >
                    <span>🔒 SOLVER LOCKED (CURRENT DAILY CHALLENGE)</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleRunDirectlyInSolver}
                    className="retro-btn"
                    style={{
                      fontSize: '0.82rem',
                      padding: '7px 14px',
                      color: 'var(--btn-text)',
                      border: '1.5px solid var(--btn-border)',
                      backgroundColor: 'var(--surface-highlight)',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      fontWeight: 800,
                      letterSpacing: '0.08em',
                    }}
                  >
                    RUN DIRECTLY IN SOLVER ▶
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleAttemptChallenge}
                  className="retro-btn"
                  style={{
                    fontSize: '0.82rem',
                    padding: '7px 14px',
                    color: 'var(--bg-panel)',
                    backgroundColor: 'var(--neon)',
                    border: '1.5px solid var(--neon)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                  }}
                >
                  {isCurrentDate ? "ATTEMPT TODAY'S CHALLENGE ↗" : 'ATTEMPT ARCHIVE CHALLENGE ↗'}
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="retro-btn"
                style={{
                  fontSize: '0.82rem',
                  padding: '7px 14px',
                  color: 'var(--text-main)',
                  border: '1px solid var(--border-panel)',
                  backgroundColor: 'transparent',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                }}
              >
                CLOSE
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ChallengeDetailModal;
