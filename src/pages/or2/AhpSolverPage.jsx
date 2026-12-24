import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import AhpResults from '../../components/solver/or2/AhpResults';
import MathText from '../../components/common/MathText';
import {
  AHP_PRESETS,
  SAATY_SCALE_VALUES,
  SAATY_SCALE_LEGEND,
  analyzePairwiseMatrix,
  formatReciprocalDisplay,
  generateRandomAhpProblem,
  normalizeUpperMatrix,
  solveAhp,
} from '../../services/or2/ahpEngine';
import { saveSolveRecord } from '../../services/api';

function resizeUpperMatrix(prev, nextN) {
  return Array.from({ length: nextN }, (_, i) =>
    Array.from({ length: nextN }, (_, j) => {
      if (i === j) return '1';
      if (i > j) return '';
      const existing = prev?.[i]?.[j];
      return existing !== undefined && existing !== null && existing !== '' ? String(existing) : '1';
    })
  );
}

function makeDefaultUpperMatrix(n) {
  return resizeUpperMatrix([], n);
}

const DEFAULT_PRESET = AHP_PRESETS[0];

const PairwiseEditor = ({ labels, matrix, onChangeCell, onRenameLabel, labelPrefix, liveAnalysis }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.06em' }}>
          <MathText text="EDIT UPPER TRIANGLE (a_ij) · LOWER TRIANGLE AUTO-FILLS 1 / a_ij" />
        </div>
        {liveAnalysis && !liveAnalysis.error ? (
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              letterSpacing: '0.06em',
              padding: '4px 10px',
              borderRadius: '999px',
              backgroundColor: liveAnalysis.isConsistent ? 'var(--success-bg, var(--surface-highlight))' : 'var(--error-bg)',
              color: liveAnalysis.isConsistent ? 'var(--success-text, var(--neon))' : 'var(--error-text)',
              border: `1px solid ${liveAnalysis.isConsistent ? 'var(--success-border, var(--neon))' : 'var(--error-border)'}`,
            }}
          >
            <MathText text="λ_max" /> = {liveAnalysis.lambdaMax.toFixed(3)} · CR = {liveAnalysis.cr.toFixed(4)}{' '}
            {liveAnalysis.n <= 2 ? '(n≤2)' : liveAnalysis.isConsistent ? '✔ CONSISTENT' : '⚠ INCONSISTENT'}
          </span>
        ) : (
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '999px',
              backgroundColor: 'var(--error-bg)',
              color: 'var(--error-text)',
              border: '1px solid var(--error-border)',
            }}
          >
            ⚠ INVALID ENTRY
          </span>
        )}
      </div>

      <div className="solver-table-wrapper">
        <table className="solver-table-full">
          <thead>
            <tr>
              <th>{labelPrefix} \ {labelPrefix}</th>
              {labels.map((lbl, j) => (
                <th key={j} style={{ minWidth: '96px' }}>
                  <input
                    type="text"
                    value={lbl}
                    onChange={(e) => onRenameLabel(j, e.target.value)}
                    className="pill-input"
                    aria-label={`${labelPrefix} ${j + 1} name`}
                    style={{ width: '96px', textAlign: 'center', fontSize: '0.78rem', padding: '4px 6px' }}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {labels.map((rowLbl, i) => (
              <tr key={i}>
                <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{rowLbl || `${labelPrefix} ${i + 1}`}</td>
                {labels.map((_, j) => {
                  if (i === j) {
                    return (
                      <td
                        key={j}
                        style={{
                          textAlign: 'center',
                          fontWeight: 800,
                          backgroundColor: 'var(--surface-highlight)',
                          color: 'var(--text-dim)',
                        }}
                      >
                        1
                      </td>
                    );
                  }
                  if (i > j) {
                    const upperVal = matrix?.[j]?.[i];
                    return (
                      <td
                        key={j}
                        style={{
                          textAlign: 'center',
                          color: 'var(--text-dim)',
                          backgroundColor: 'var(--surface-subtle)',
                          fontSize: '0.84rem',
                        }}
                        title={`Automatic reciprocal of (${labels[j]} vs. ${labels[i]})`}
                      >
                        {formatReciprocalDisplay(upperVal)}
                      </td>
                    );
                  }
                  const val = matrix?.[i]?.[j] ?? '1';
                  return (
                    <td key={j} style={{ textAlign: 'center' }}>
                      <input
                        type="text"
                        list="ahp-saaty-scale"
                        value={val}
                        onChange={(e) => onChangeCell(i, j, e.target.value)}
                        className="pill-input"
                        aria-label={`Compare ${labels[i]} versus ${labels[j]}`}
                        placeholder="1 or 1/3"
                        style={{ width: '78px', textAlign: 'center', fontSize: '0.82rem', padding: '4px 6px' }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AhpSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [scope, setScope] = useState(DEFAULT_PRESET.scope);
  const [selectedPreset, setSelectedPreset] = useState(DEFAULT_PRESET.id);
  const [goal, setGoal] = useState(DEFAULT_PRESET.goal);
  const [criteria, setCriteria] = useState(() => [...DEFAULT_PRESET.criteria]);
  const [criteriaMatrix, setCriteriaMatrix] = useState(() =>
    normalizeUpperMatrix(DEFAULT_PRESET.criteria.length, DEFAULT_PRESET.criteriaMatrix)
  );
  const [alternatives, setAlternatives] = useState(() => [...DEFAULT_PRESET.alternatives]);
  const [alternativeMatrices, setAlternativeMatrices] = useState(() =>
    DEFAULT_PRESET.alternativeMatrices.map((m) => normalizeUpperMatrix(DEFAULT_PRESET.alternatives.length, m))
  );
  const [activeAltCriterion, setActiveAltCriterion] = useState(0);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [limitModal, setLimitModal] = useState({ isOpen: false });

  const applyModel = (m) => {
    const nextScope = m.scope === 'CRITERIA_ONLY' ? 'CRITERIA_ONLY' : 'FULL_HIERARCHY';
    const nextCriteria = Array.isArray(m.criteria) && m.criteria.length >= 2 ? m.criteria.map(String) : ['C1', 'C2', 'C3'];
    const nextAlts = Array.isArray(m.alternatives) && m.alternatives.length >= 2 ? m.alternatives.map(String) : ['Option A', 'Option B', 'Option C'];

    setScope(nextScope);
    setGoal(String(m.goal || 'AHP Multi-Criteria Decision'));
    setCriteria(nextCriteria);
    setCriteriaMatrix(normalizeUpperMatrix(nextCriteria.length, m.criteriaMatrix));
    setAlternatives(nextAlts);
    setAlternativeMatrices(
      nextCriteria.map((_, idx) => normalizeUpperMatrix(nextAlts.length, m.alternativeMatrices?.[idx]))
    );
    setActiveAltCriterion(0);
    setResults(null);
    setErrorMsg(null);
  };

  useEffect(() => {
    if (location.state?.model) {
      applyModel(location.state.model);
      setSelectedPreset('');
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const maxCriteria = scope === 'FULL_HIERARCHY' ? 6 : 8;

  const handleScopeChange = (nextScope) => {
    setScope(nextScope);
    setErrorMsg(null);
    if (nextScope === 'FULL_HIERARCHY' && criteria.length > 6) {
      const trimmed = criteria.slice(0, 6);
      setCriteria(trimmed);
      setCriteriaMatrix((prev) => resizeUpperMatrix(prev, 6));
      setAlternativeMatrices((prev) =>
        Array.from({ length: 6 }, (_, i) => resizeUpperMatrix(prev[i], alternatives.length))
      );
      if (activeAltCriterion >= 6) setActiveAltCriterion(0);
    } else if (nextScope === 'FULL_HIERARCHY' && alternativeMatrices.length < criteria.length) {
      setAlternativeMatrices((prev) =>
        Array.from({ length: criteria.length }, (_, i) =>
          prev[i] ? resizeUpperMatrix(prev[i], alternatives.length) : makeDefaultUpperMatrix(alternatives.length)
        )
      );
    }
  };

  const handlePresetChange = (presetId) => {
    setSelectedPreset(presetId);
    const p = AHP_PRESETS.find((item) => item.id === presetId);
    if (p) applyModel(p);
  };

  const adjustCriteria = (delta) => {
    const next = criteria.length + delta;
    if (next < 2 || next > maxCriteria) {
      setLimitModal({
        isOpen: true,
        title: 'CRITERIA LIMIT',
        actionType: 'CRITERIA',
        limitType: delta > 0 ? 'MAX' : 'MIN',
        currentValue: criteria.length,
        boundaryValue: delta > 0 ? maxCriteria : 2,
        message: `AHP (${scope === 'FULL_HIERARCHY' ? 'Full Hierarchy' : 'Criteria Only'}) supports 2 to ${maxCriteria} criteria.`,
        explanation: 'Keeps pairwise comparison matrices concise and readable.',
      });
      return;
    }
    if (delta > 0) {
      setCriteria((prev) => [...prev, `Criterion ${next}`]);
      setCriteriaMatrix((prev) => resizeUpperMatrix(prev, next));
      setAlternativeMatrices((prev) => [...prev, makeDefaultUpperMatrix(alternatives.length)]);
    } else {
      setCriteria((prev) => prev.slice(0, next));
      setCriteriaMatrix((prev) => resizeUpperMatrix(prev, next));
      setAlternativeMatrices((prev) => prev.slice(0, next));
      if (activeAltCriterion >= next) setActiveAltCriterion(Math.max(0, next - 1));
    }
  };

  const adjustAlternatives = (delta) => {
    const next = alternatives.length + delta;
    if (next < 2 || next > 6) {
      setLimitModal({
        isOpen: true,
        title: 'ALTERNATIVES LIMIT',
        actionType: 'ALTERNATIVES',
        limitType: delta > 0 ? 'MAX' : 'MIN',
        currentValue: alternatives.length,
        boundaryValue: delta > 0 ? 6 : 2,
        message: 'AHP Full Hierarchy supports 2 to 6 alternatives.',
        explanation: 'Maintains readable pairwise matrices for every criterion.',
      });
      return;
    }
    if (delta > 0) {
      setAlternatives((prev) => [...prev, `Option ${String.fromCharCode(64 + next)}`]);
      setAlternativeMatrices((prev) => prev.map((m) => resizeUpperMatrix(m, next)));
    } else {
      setAlternatives((prev) => prev.slice(0, next));
      setAlternativeMatrices((prev) => prev.map((m) => resizeUpperMatrix(m, next)));
    }
  };

  const handleRandom = () => {
    const p = generateRandomAhpProblem(scope);
    setSelectedPreset('');
    applyModel(p);
  };

  const handleReset = () => {
    setErrorMsg(null);
    setResults(null);
    setGoal('AHP Multi-Criteria Decision');
    const cCount = 3;
    setCriteria(['Criterion 1', 'Criterion 2', 'Criterion 3']);
    setCriteriaMatrix(makeDefaultUpperMatrix(cCount));
    setAlternatives(['Option A', 'Option B', 'Option C']);
    setAlternativeMatrices(Array.from({ length: cCount }, () => makeDefaultUpperMatrix(3)));
    setActiveAltCriterion(0);
    setSelectedPreset('');
  };

  const liveCriteriaAnalysis = useMemo(
    () => analyzePairwiseMatrix(criteria, criteriaMatrix, 'Criteria Matrix'),
    [criteria, criteriaMatrix]
  );

  const liveAltAnalyses = useMemo(() => {
    if (scope !== 'FULL_HIERARCHY') return [];
    return criteria.map((crit, idx) =>
      analyzePairwiseMatrix(alternatives, alternativeMatrices[idx], `Alternatives (${crit})`)
    );
  }, [scope, criteria, alternatives, alternativeMatrices]);

  const safeAltIdx = Math.min(Math.max(0, activeAltCriterion), Math.max(0, criteria.length - 1));

  const executeSolve = () => {
    setErrorMsg(null);
    setResults(null);
    const payload = {
      scope,
      goal,
      criteria,
      criteriaMatrix,
      alternatives: scope === 'FULL_HIERARCHY' ? alternatives : [],
      alternativeMatrices: scope === 'FULL_HIERARCHY' ? alternativeMatrices : [],
    };
    const res = solveAhp(payload);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('AHP', {
      title: `AHP (${scope === 'FULL_HIERARCHY' ? 'FULL' : 'CRITERIA'}) — ${res.goal}`,
      method: scope,
      recommendation: res.primaryRecommendation,
      model: payload,
    });
  };

  return (
    <OR2SolverPageShell
      title="AHP & PAIRWISE COMPARISON SOLVER"
      hasResults={Boolean(results)}
      onClearResults={() => setResults(null)}
      onRandom={handleRandom}
      onReset={handleReset}
      onSolve={executeSolve}
      errorMsg={errorMsg}
      limitModal={limitModal}
      onCloseLimitModal={() => setLimitModal({ isOpen: false })}
      toolbarLeft={
        <>
          <label style={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.07em' }}>
            SCOPE:
            <select
              value={scope}
              onChange={(e) => handleScopeChange(e.target.value)}
              className="pill-select"
              style={{ marginLeft: '6px' }}
            >
              <option value="CRITERIA_ONLY">CRITERIA WEIGHTS ONLY</option>
              <option value="FULL_HIERARCHY">FULL HIERARCHY (GOAL → CRIT → ALTS)</option>
            </select>
          </label>

          <label style={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.07em' }}>
            LOAD EXAMPLE:
            <select
              value={selectedPreset}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="pill-select"
              style={{ marginLeft: '6px' }}
            >
              <option value="">Custom</option>
              {AHP_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>CRITERIA ({criteria.length}):</span>
            <button type="button" className="counter-btn" onClick={() => adjustCriteria(-1)}>-</button>
            <button type="button" className="counter-btn" onClick={() => adjustCriteria(1)}>+</button>
          </div>

          {scope === 'FULL_HIERARCHY' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>ALTS ({alternatives.length}):</span>
              <button type="button" className="counter-btn" onClick={() => adjustAlternatives(-1)}>-</button>
              <button type="button" className="counter-btn" onClick={() => adjustAlternatives(1)}>+</button>
            </div>
          )}
        </>
      }
      resultsView={<AhpResults results={results} onReset={() => setResults(null)} />}
    >
      <datalist id="ahp-saaty-scale">
        {SAATY_SCALE_VALUES.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.07em' }}>
          DECISION GOAL:
          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            className="pill-input"
            placeholder="e.g. Select Optimal Raw Material Supplier"
            style={{ width: '100%', maxWidth: '520px' }}
          />
        </label>

        {/* Saaty Scale Reference Strip */}
        <div
          className="solver-info-box"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px 14px',
            fontSize: '0.74rem',
            letterSpacing: '0.04em',
            padding: '8px 12px',
          }}
        >
          <strong style={{ color: 'var(--text-main)' }}>SAATY 1–9 SCALE:</strong>
          {SAATY_SCALE_LEGEND.map((item) => (
            <span key={item.val} style={{ color: 'var(--text-dim)' }}>
              <strong>{item.val}</strong>={item.label}
            </span>
          ))}
        </div>

        {/* Criteria Pairwise Matrix */}
        <div className="solver-card-subtle" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ fontSize: '0.88rem', fontWeight: 800, letterSpacing: '0.1em' }}>
            1. CRITERIA PAIRWISE COMPARISON MATRIX
          </div>
          <PairwiseEditor
            labels={criteria}
            matrix={criteriaMatrix}
            labelPrefix="CRIT"
            liveAnalysis={liveCriteriaAnalysis}
            onRenameLabel={(idx, nextVal) =>
              setCriteria((prev) => prev.map((c, i) => (i === idx ? nextVal : c)))
            }
            onChangeCell={(i, j, nextVal) =>
              setCriteriaMatrix((prev) =>
                prev.map((row, rIdx) =>
                  rIdx === i ? row.map((cell, cIdx) => (cIdx === j ? nextVal : cell)) : row
                )
              )
            }
          />
        </div>

        {/* Alternatives Pairwise Matrices (Full Hierarchy Mode) */}
        {scope === 'FULL_HIERARCHY' && (
          <div className="solver-card-subtle" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 800, letterSpacing: '0.1em' }}>
              2. ALTERNATIVE PAIRWISE MATRICES (PER CRITERION)
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {criteria.map((crit, idx) => {
                const aa = liveAltAnalyses[idx];
                const isActive = idx === safeAltIdx;
                const badge = aa?.error ? '✕' : aa?.isConsistent ? '✔' : '⚠';
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveAltCriterion(idx)}
                    className={`pill-button ${isActive ? 'is-active' : ''}`}
                    style={{
                      fontSize: '0.76rem',
                      padding: '5px 12px',
                      borderColor: !aa || aa.error || !aa.isConsistent ? 'var(--error-border)' : undefined,
                    }}
                  >
                    {crit || `C${idx + 1}`} {badge}
                  </button>
                );
              })}
            </div>

            <PairwiseEditor
              labels={alternatives}
              matrix={alternativeMatrices[safeAltIdx] || makeDefaultUpperMatrix(alternatives.length)}
              labelPrefix="ALT"
              liveAnalysis={liveAltAnalyses[safeAltIdx]}
              onRenameLabel={(idx, nextVal) =>
                setAlternatives((prev) => prev.map((a, i) => (i === idx ? nextVal : a)))
              }
              onChangeCell={(i, j, nextVal) =>
                setAlternativeMatrices((prev) =>
                  prev.map((mat, mIdx) =>
                    mIdx === safeAltIdx
                      ? mat.map((row, rIdx) =>
                          rIdx === i ? row.map((cell, cIdx) => (cIdx === j ? nextVal : cell)) : row
                        )
                      : mat
                  )
                )
              }
            />
          </div>
        )}
      </div>
    </OR2SolverPageShell>
  );
};

export default AhpSolverPage;
