import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import GoalProgrammingResults from '../../components/solver/or2/GoalProgrammingResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import { solveGoalProgramming } from '../../services/or2/goalProgrammingEngine';
import { generateRandomGoalProgrammingProblem } from '../../services/or2ProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_GP = generateRandomGoalProgrammingProblem('PREEMPTIVE');

const GoalProgrammingSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [mode, setMode] = useState('PREEMPTIVE');
  const [numVars, setNumVars] = useState(DEFAULT_GP.numVars);
  const [systemConstraints, setSystemConstraints] = useState(DEFAULT_GP.systemConstraints);
  const [goals, setGoals] = useState(DEFAULT_GP.goals);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [limitModal, setLimitModal] = useState({ isOpen: false });

  const buildModel = () => ({ mode, numVars, systemConstraints, goals });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('GP', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    const res = solveGoalProgramming(payload);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('GP', {
      title: `GOAL PROGRAMMING (${payload.mode})`,
      method: payload.mode,
      goalsSatisfied: `${res.totalAchievedGoals}/${res.totalGoals}`,
      model: payload,
    });
  };

  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchive = isPastDailyDate(location.state.archiveDateKey) ? location.state.archiveDateKey : null;
      verifiedArchiveDateKeyRef.current = validArchive;

      if (m.mode) setMode(m.mode);
      if (m.numVars) setNumVars(Number(m.numVars));
      if (Array.isArray(m.systemConstraints)) setSystemConstraints(m.systemConstraints);
      if (Array.isArray(m.goals)) setGoals(m.goals);

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const adjustVars = (delta) => {
    const next = numVars + delta;
    if (next < 1 || next > 5) {
      setLimitModal({ isOpen: true, title: 'VARIABLE LIMIT', actionType: 'DECISION VARIABLES', limitType: delta > 0 ? 'MAX' : 'MIN', currentValue: numVars, boundaryValue: delta > 0 ? 5 : 1, message: 'Goal Programming supports 1 to 5 decision variables.', explanation: 'Each goal adds two deviational variables (d⁻ and d⁺) to the Big-M tableau.' });
      return;
    }
    setNumVars(next);
    const resize = (arr) => {
      const c = [...arr];
      while (c.length < next) c.push('0');
      return c.slice(0, next);
    };
    setSystemConstraints((p) => p.map((sc) => ({ ...sc, coefficients: resize(sc.coefficients) })));
    setGoals((p) => p.map((g) => ({ ...g, coefficients: resize(g.coefficients) })));
  };

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomGoalProgrammingProblem(mode);
    setNumVars(p.numVars);
    setSystemConstraints(p.systemConstraints);
    setGoals(p.goals);
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setNumVars(2);
    setSystemConstraints([]);
    setGoals([{ label: 'G1', coefficients: ['', ''], target: '', direction: 'UNDER', priority: 1, weightMinus: '1', weightPlus: '1' }]);
  };

  return (
    <OR2SolverPageShell
      title="GOAL PROGRAMMING SOLVER"
      hasResults={Boolean(results)}
      onClearResults={() => setResults(null)}
      onRandom={handleRandom}
      onReset={handleReset}
      onSolve={() => executeSolve(buildModel())}
      errorMsg={errorMsg}
      limitModal={limitModal}
      onCloseLimitModal={() => setLimitModal({ isOpen: false })}
      toolbarLeft={
        <>
          <select value={mode} onChange={(e) => setMode(e.target.value)} className="pill-select">
            <option value="PREEMPTIVE">PREEMPTIVE (P₁ ≫ P₂ ≫ P₃)</option>
            <option value="WEIGHTED">WEIGHTED DEVIATIONS</option>
          </select>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>VARS ({numVars}):</span>
            <button type="button" className="counter-btn" onClick={() => adjustVars(-1)}>-</button>
            <button type="button" className="counter-btn" onClick={() => adjustVars(1)}>+</button>
          </div>
        </>
      }
      resultsView={<GoalProgrammingResults results={results} onReset={() => setResults(null)} />}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>GOAL CONSTRAINTS:</span>
          <button
            type="button"
            className="pill-button"
            style={{ fontSize: '0.78rem', padding: '5px 12px' }}
            onClick={() =>
              goals.length < 6 &&
              setGoals((p) => [
                ...p,
                {
                  label: `G${p.length + 1}`,
                  coefficients: new Array(numVars).fill('0'),
                  target: '10',
                  direction: 'UNDER',
                  priority: p.length + 1,
                  weightMinus: '1',
                  weightPlus: '1',
                },
              ])
            }
          >
            + ADD GOAL
          </button>
        </div>

        <div className="solver-table-wrapper">
          <table className="solver-table-full">
            <thead>
              <tr>
                <th>GOAL</th>
                {Array.from({ length: numVars }, (_, j) => <th key={j}>X<sub>{j + 1}</sub></th>)}
                <th>TARGET</th>
                <th>PENALIZE</th>
                <th>{mode === 'PREEMPTIVE' ? 'PRIORITY' : 'w⁻ / w⁺'}</th>
                <th>DEL</th>
              </tr>
            </thead>
            <tbody>
              {goals.map((g, idx) => (
                <tr key={idx}>
                  <td><input type="text" value={g.label} onChange={(e) => setGoals((p) => p.map((x, i) => i === idx ? { ...x, label: e.target.value } : x))} className="pill-input" style={{ width: '95px' }} /></td>
                  {Array.from({ length: numVars }, (_, j) => (
                    <td key={j}>
                      <input type="text" value={g.coefficients[j] ?? ''} onChange={(e) => setGoals((p) => p.map((x, i) => i === idx ? { ...x, coefficients: x.coefficients.map((c, ci) => ci === j ? e.target.value : c) } : x))} className="pill-input" style={{ width: '64px', textAlign: 'center' }} />
                    </td>
                  ))}
                  <td><input type="text" value={g.target} onChange={(e) => setGoals((p) => p.map((x, i) => i === idx ? { ...x, target: e.target.value } : x))} className="pill-input" style={{ width: '74px', textAlign: 'center' }} /></td>
                  <td>
                    <select value={g.direction} onChange={(e) => setGoals((p) => p.map((x, i) => i === idx ? { ...x, direction: e.target.value } : x))} className="pill-select">
                      <option value="UNDER">MIN d⁻ (≥)</option>
                      <option value="OVER">MIN d⁺ (≤)</option>
                      <option value="BOTH">MIN d⁻+d⁺ (=)</option>
                    </select>
                  </td>
                  <td>
                    {mode === 'PREEMPTIVE' ? (
                      <input type="number" min="1" max="6" value={g.priority} onChange={(e) => setGoals((p) => p.map((x, i) => i === idx ? { ...x, priority: Number(e.target.value) } : x))} className="pill-input" style={{ width: '64px', textAlign: 'center' }} />
                    ) : (
                      <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                        <input type="text" value={g.weightMinus} onChange={(e) => setGoals((p) => p.map((x, i) => i === idx ? { ...x, weightMinus: e.target.value } : x))} className="pill-input" style={{ width: '50px', textAlign: 'center' }} title="w-" />
                        <input type="text" value={g.weightPlus} onChange={(e) => setGoals((p) => p.map((x, i) => i === idx ? { ...x, weightPlus: e.target.value } : x))} className="pill-input" style={{ width: '50px', textAlign: 'center' }} title="w+" />
                      </div>
                    )}
                  </td>
                  <td><button type="button" className="row-del-btn" onClick={() => goals.length > 1 && setGoals((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>HARD SYSTEM CONSTRAINTS (OPTIONAL):</span>
          <button
            type="button"
            className="pill-button"
            style={{ fontSize: '0.78rem', padding: '5px 12px' }}
            onClick={() =>
              systemConstraints.length < 5 &&
              setSystemConstraints((p) => [...p, { coefficients: new Array(numVars).fill('1'), relation: '<=', rhs: '10' }])
            }
          >
            + ADD SYSTEM CONSTRAINT
          </button>
        </div>

        {systemConstraints.length > 0 && (
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead>
                <tr>
                  {Array.from({ length: numVars }, (_, j) => <th key={j}>X<sub>{j + 1}</sub></th>)}
                  <th>REL</th>
                  <th>RHS</th>
                  <th>DEL</th>
                </tr>
              </thead>
              <tbody>
                {systemConstraints.map((sc, idx) => (
                  <tr key={idx}>
                    {Array.from({ length: numVars }, (_, j) => (
                      <td key={j}>
                        <input type="text" value={sc.coefficients[j] ?? ''} onChange={(e) => setSystemConstraints((p) => p.map((x, i) => i === idx ? { ...x, coefficients: x.coefficients.map((c, ci) => ci === j ? e.target.value : c) } : x))} className="pill-input" style={{ width: '68px', textAlign: 'center' }} />
                      </td>
                    ))}
                    <td>
                      <select value={sc.relation} onChange={(e) => setSystemConstraints((p) => p.map((x, i) => i === idx ? { ...x, relation: e.target.value } : x))} className="pill-select">
                        <option value="<=">≤</option>
                        <option value=">=">≥</option>
                        <option value="=">=</option>
                      </select>
                    </td>
                    <td><input type="text" value={sc.rhs} onChange={(e) => setSystemConstraints((p) => p.map((x, i) => i === idx ? { ...x, rhs: e.target.value } : x))} className="pill-input" style={{ width: '74px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => setSystemConstraints((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </OR2SolverPageShell>
  );
};

export default GoalProgrammingSolverPage;
