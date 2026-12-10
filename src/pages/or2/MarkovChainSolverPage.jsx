import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import MarkovChainResults from '../../components/solver/or2/MarkovChainResults';
import {
  solveMarkovNStep,
  solveMarkovSteadyState,
  solveAbsorbingMarkov,
} from '../../services/or2/markovChainEngine';
import { generateRandomMarkovProblem } from '../../services/or2ProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_PROB = generateRandomMarkovProblem('STEADY_STATE');

const MarkovChainSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [method, setMethod] = useState('STEADY_STATE');
  const [states, setStates] = useState(DEFAULT_PROB.states);
  const [matrix, setMatrix] = useState(DEFAULT_PROB.matrix);
  const [steps, setSteps] = useState('2');
  const [initialDistribution, setInitialDistribution] = useState(DEFAULT_PROB.initialDistribution);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [limitModal, setLimitModal] = useState({ isOpen: false });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('MC', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    let res;
    if (payload.method === 'N_STEP') {
      res = solveMarkovNStep(payload);
    } else if (payload.method === 'ABSORBING') {
      res = solveAbsorbingMarkov(payload);
    } else {
      res = solveMarkovSteadyState(payload);
    }

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('MC', {
      title: `MARKOV CHAIN (${payload.method})`,
      method: payload.method,
      states: payload.states,
      model: payload,
    });
  };

  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchive = isPastDailyDate(location.state.archiveDateKey) ? location.state.archiveDateKey : null;
      verifiedArchiveDateKeyRef.current = validArchive;

      const nextMethod = m.method || 'STEADY_STATE';
      setMethod(nextMethod);
      if (Array.isArray(m.states)) setStates(m.states);
      if (Array.isArray(m.matrix)) setMatrix(m.matrix.map((r) => r.map(String)));
      if (m.steps !== undefined) setSteps(String(m.steps));
      if (Array.isArray(m.initialDistribution)) setInitialDistribution(m.initialDistribution.map(String));

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const adjustStates = (delta) => {
    const next = states.length + delta;
    if (next < 2 || next > 6) {
      setLimitModal({
        isOpen: true,
        title: 'STATE COUNT LIMIT',
        actionType: 'MARKOV STATES',
        limitType: delta > 0 ? 'MAX' : 'MIN',
        currentValue: states.length,
        boundaryValue: delta > 0 ? 6 : 2,
        message: 'Markov Chain solver supports 2 to 6 states.',
        explanation: 'Ensures exact rational matrix inversion and clean mobile/desktop rendering.',
      });
      return;
    }
    if (delta > 0) {
      setStates((p) => [...p, `S${next}`]);
      setMatrix((p) => [...p.map((r) => [...r, '0']), Array.from({ length: next }, (_, j) => (j === next - 1 ? '1' : '0'))]);
      setInitialDistribution((p) => [...p, '0']);
    } else {
      setStates((p) => p.slice(0, next));
      setMatrix((p) => p.slice(0, next).map((r) => r.slice(0, next)));
      setInitialDistribution((p) => p.slice(0, next));
    }
  };

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomMarkovProblem(method);
    setStates(p.states);
    setMatrix(p.matrix);
    setSteps(p.steps);
    setInitialDistribution(p.initialDistribution);
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setStates(['S1', 'S2']);
    setMatrix([['', ''], ['', '']]);
    setSteps('2');
    setInitialDistribution(['1', '0']);
  };

  return (
    <OR2SolverPageShell
      title="MARKOV CHAINS SOLVER"
      hasResults={Boolean(results)}
      onClearResults={() => setResults(null)}
      onRandom={handleRandom}
      onReset={handleReset}
      onSolve={() =>
        executeSolve({
          method,
          states,
          matrix,
          steps,
          initialDistribution: method === 'N_STEP' ? initialDistribution : null,
        })
      }
      errorMsg={errorMsg}
      limitModal={limitModal}
      onCloseLimitModal={() => setLimitModal({ isOpen: false })}
      toolbarLeft={
        <>
          <label style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.1em' }}>
            ANALYSIS:
            <select value={method} onChange={(e) => { setMethod(e.target.value); setErrorMsg(null); }} className="pill-select" style={{ marginLeft: '8px' }}>
              <option value="STEADY_STATE">STEADY-STATE EQUILIBRIUM</option>
              <option value="N_STEP">n-STEP TRANSITION (Pⁿ)</option>
              <option value="ABSORBING">ABSORBING MARKOV CHAIN</option>
            </select>
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>STATES ({states.length}):</span>
            <button type="button" className="counter-btn" onClick={() => adjustStates(-1)}>-</button>
            <button type="button" className="counter-btn" onClick={() => adjustStates(1)}>+</button>
          </div>
          {method === 'N_STEP' && (
            <label style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              STEPS (n):
              <input type="number" min="1" max="12" value={steps} onChange={(e) => setSteps(e.target.value)} className="pill-input" style={{ width: '68px', marginLeft: '8px', textAlign: 'center' }} />
            </label>
          )}
        </>
      }
      resultsView={<MarkovChainResults results={results} onReset={() => setResults(null)} />}
    >
      <div className="solver-table-wrapper">
        <table className="solver-table-full">
          <thead>
            <tr>
              <th>FROM \ TO</th>
              {states.map((st, j) => (
                <th key={j}>
                  <input type="text" value={st} onChange={(e) => setStates((p) => p.map((x, idx) => idx === j ? e.target.value : x))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, i) => (
              <tr key={i}>
                <td style={{ fontWeight: 700 }}>{states[i]}</td>
                {row.map((val, j) => (
                  <td key={j}>
                    <input
                      type="text"
                      value={val}
                      placeholder="0 or 1/2"
                      onChange={(e) => setMatrix((p) => p.map((rw, ri) => ri === i ? rw.map((c, ci) => ci === j ? e.target.value : c) : rw))}
                      className="pill-input"
                      style={{ width: '82px', textAlign: 'center' }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {method === 'N_STEP' && (
        <div className="solver-info-box">
          <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>INITIAL STATE DISTRIBUTION π⁽⁰⁾ (OPTIONAL, SUMS TO 1):</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {states.map((st, i) => (
              <label key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>{st}:</span>
                <input
                  type="text"
                  value={initialDistribution[i] ?? ''}
                  onChange={(e) => setInitialDistribution((p) => p.map((x, idx) => idx === i ? e.target.value : x))}
                  className="pill-input"
                  style={{ width: '76px', textAlign: 'center' }}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </OR2SolverPageShell>
  );
};

export default MarkovChainSolverPage;
