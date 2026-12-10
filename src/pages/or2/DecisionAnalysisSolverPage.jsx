import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import DecisionAnalysisResults from '../../components/solver/or2/DecisionAnalysisResults';
import { solveDecisionAnalysis } from '../../services/or2/decisionAnalysisEngine';
import { generateRandomDecisionProblem } from '../../services/or2ProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_DA = generateRandomDecisionProblem('ALL');

const DecisionAnalysisSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [environment, setEnvironment] = useState('ALL'); // 'CERTAINTY' | 'RISK' | 'UNCERTAINTY' | 'ALL'
  const [certainStateIndex, setCertainStateIndex] = useState(0);
  const [isCost, setIsCost] = useState(false);
  const [alpha, setAlpha] = useState('0.6');
  const [alternatives, setAlternatives] = useState(DEFAULT_DA.alternatives);
  const [states, setStates] = useState(DEFAULT_DA.states);
  const [probabilities, setProbabilities] = useState(DEFAULT_DA.probabilities);
  const [payoffMatrix, setPayoffMatrix] = useState(DEFAULT_DA.payoffMatrix);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [limitModal, setLimitModal] = useState({ isOpen: false });

  const buildModel = (envOverride = environment) => ({
    environment: envOverride,
    certainStateIndex,
    isCost,
    alpha,
    alternatives,
    states,
    probabilities,
    payoffMatrix,
  });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('DT', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    const res = solveDecisionAnalysis(payload);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('DT', {
      title: `DECISION THEORY — ${res.environment} (${payload.isCost ? 'COST' : 'PROFIT'})`,
      method: res.environment,
      recommendation: res.primaryRecommendation,
      model: payload,
    });
  };

  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchive = isPastDailyDate(location.state.archiveDateKey) ? location.state.archiveDateKey : null;
      verifiedArchiveDateKeyRef.current = validArchive;

      if (m.environment) setEnvironment(String(m.environment).toUpperCase());
      if (m.certainStateIndex !== undefined) setCertainStateIndex(Number(m.certainStateIndex) || 0);
      if (m.isCost !== undefined) setIsCost(Boolean(m.isCost));
      if (m.alpha !== undefined) setAlpha(String(m.alpha));
      if (Array.isArray(m.alternatives)) setAlternatives(m.alternatives);
      if (Array.isArray(m.states)) setStates(m.states);
      if (Array.isArray(m.probabilities)) setProbabilities(m.probabilities.map(String));
      if (Array.isArray(m.payoffMatrix)) setPayoffMatrix(m.payoffMatrix.map((r) => r.map(String)));

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleEnvironmentChange = (nextEnv) => {
    setEnvironment(nextEnv);
    setErrorMsg(null);
    // Ensure at least 2 states when leaving CERTAINTY mode
    if (nextEnv !== 'CERTAINTY' && states.length < 2) {
      setStates((p) => [...p, 'S2']);
      setProbabilities((p) => [...p, '']);
      setPayoffMatrix((p) => p.map((r) => [...r, '0']));
    }
  };

  const adjustAlts = (delta) => {
    const next = alternatives.length + delta;
    if (next < 2 || next > 6) {
      setLimitModal({
        isOpen: true,
        title: 'ALTERNATIVES LIMIT',
        actionType: 'ALTERNATIVES',
        limitType: delta > 0 ? 'MAX' : 'MIN',
        currentValue: alternatives.length,
        boundaryValue: delta > 0 ? 6 : 2,
        message: 'Decision Theory supports 2 to 6 alternatives.',
        explanation: 'Maintains readable payoff and regret tables.',
      });
      return;
    }
    if (delta > 0) {
      setAlternatives((p) => [...p, `ALT ${next}`]);
      setPayoffMatrix((p) => [...p, new Array(states.length).fill('0')]);
    } else {
      setAlternatives((p) => p.slice(0, next));
      setPayoffMatrix((p) => p.slice(0, next));
    }
  };

  const minStates = environment === 'CERTAINTY' ? 1 : 2;
  const adjustStates = (delta) => {
    const next = states.length + delta;
    if (next < minStates || next > 6) {
      setLimitModal({
        isOpen: true,
        title: 'STATES OF NATURE LIMIT',
        actionType: 'STATES',
        limitType: delta > 0 ? 'MAX' : 'MIN',
        currentValue: states.length,
        boundaryValue: delta > 0 ? 6 : minStates,
        message: `Decision Theory (${environment}) supports ${minStates} to 6 states of nature.`,
        explanation: 'Maintains readable payoff and regret tables.',
      });
      return;
    }
    if (delta > 0) {
      setStates((p) => [...p, `S${next}`]);
      setProbabilities((p) => [...p, '']);
      setPayoffMatrix((p) => p.map((r) => [...r, '0']));
    } else {
      setStates((p) => p.slice(0, next));
      setProbabilities((p) => p.slice(0, next));
      setPayoffMatrix((p) => p.map((r) => r.slice(0, next)));
      if (certainStateIndex >= next) {
        setCertainStateIndex(Math.max(0, next - 1));
      }
    }
  };

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomDecisionProblem(environment);
    setCertainStateIndex(p.certainStateIndex ?? 0);
    setIsCost(p.isCost);
    setAlpha(p.alpha);
    setAlternatives(p.alternatives);
    setStates(p.states);
    setProbabilities(p.probabilities);
    setPayoffMatrix(p.payoffMatrix);
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setCertainStateIndex(0);
    setAlternatives(['ALT 1', 'ALT 2']);
    if (environment === 'CERTAINTY') {
      setStates(['S1']);
      setProbabilities(['']);
      setPayoffMatrix([[''], ['']]);
    } else {
      setStates(['S1', 'S2']);
      setProbabilities(['', '']);
      setPayoffMatrix([['', ''], ['', '']]);
    }
  };

  const showCertainStatePicker = environment === 'CERTAINTY' || environment === 'ALL';
  const showAlpha = environment === 'UNCERTAINTY' || environment === 'ALL';
  const showProbabilities = environment === 'RISK' || environment === 'ALL';
  const safeCertainIdx = Math.min(Math.max(0, certainStateIndex), Math.max(0, states.length - 1));

  return (
    <OR2SolverPageShell
      title="DECISION THEORY SOLVER"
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
          <label style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.08em' }}>
            ENVIRONMENT:
            <select
              value={environment}
              onChange={(e) => handleEnvironmentChange(e.target.value)}
              className="pill-select"
              style={{ marginLeft: '6px' }}
            >
              <option value="ALL">ALL ENVIRONMENTS</option>
              <option value="CERTAINTY">UNDER CERTAINTY</option>
              <option value="RISK">UNDER RISK</option>
              <option value="UNCERTAINTY">UNDER UNCERTAINTY</option>
            </select>
          </label>
          <select value={isCost ? 'COST' : 'PROFIT'} onChange={(e) => setIsCost(e.target.value === 'COST')} className="pill-select">
            <option value="PROFIT">PROFIT PAYOFFS (MAX)</option>
            <option value="COST">COST PAYOFFS (MIN)</option>
          </select>
          {showCertainStatePicker && (
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              KNOWN STATE:
              <select
                value={safeCertainIdx}
                onChange={(e) => setCertainStateIndex(Number(e.target.value))}
                className="pill-select"
                style={{ marginLeft: '6px' }}
              >
                {states.map((st, idx) => (
                  <option key={idx} value={idx}>{st || `S${idx + 1}`}</option>
                ))}
              </select>
            </label>
          )}
          {showAlpha && (
            <label style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              HURWICZ α:
              <input type="number" step="0.05" min="0" max="1" value={alpha} onChange={(e) => setAlpha(e.target.value)} className="pill-input" style={{ width: '74px', marginLeft: '6px', textAlign: 'center' }} />
            </label>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>ALTS ({alternatives.length}):</span>
            <button type="button" className="counter-btn" onClick={() => adjustAlts(-1)}>-</button>
            <button type="button" className="counter-btn" onClick={() => adjustAlts(1)}>+</button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>STATES ({states.length}):</span>
            <button type="button" className="counter-btn" onClick={() => adjustStates(-1)}>-</button>
            <button type="button" className="counter-btn" onClick={() => adjustStates(1)}>+</button>
          </div>
        </>
      }
      resultsView={<DecisionAnalysisResults results={results} onReset={() => setResults(null)} />}
    >
      <div className="solver-table-wrapper">
        <table className="solver-table-full">
          <thead>
            <tr>
              <th>ALTERNATIVE \ STATE</th>
              {states.map((st, j) => {
                const isKnownCol = environment === 'CERTAINTY' && j === safeCertainIdx;
                return (
                  <th key={j} style={isKnownCol ? { backgroundColor: 'var(--surface-highlight)' } : undefined}>
                    <input
                      type="text"
                      value={st}
                      onChange={(e) => setStates((p) => p.map((x, idx) => idx === j ? e.target.value : x))}
                      className="pill-input"
                      style={{ width: '105px', textAlign: 'center' }}
                    />
                  </th>
                );
              })}
            </tr>
            {showProbabilities && (
              <tr>
                <th style={{ fontSize: '0.75rem' }}>
                  {environment === 'RISK' ? 'PROBABILITY pⱼ (REQUIRED, SUM = 1)' : 'PROBABILITY pⱼ (OPTIONAL)'}
                </th>
                {states.map((_, j) => (
                  <th key={j}>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      max="1"
                      placeholder={environment === 'RISK' ? 'e.g. 0.5' : 'blank=none'}
                      value={probabilities[j] ?? ''}
                      onChange={(e) => setProbabilities((p) => p.map((x, idx) => idx === j ? e.target.value : x))}
                      className="pill-input"
                      style={{ width: '105px', textAlign: 'center', fontSize: '0.8rem' }}
                    />
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {payoffMatrix.map((row, i) => (
              <tr key={i}>
                <td>
                  <input type="text" value={alternatives[i] || ''} onChange={(e) => setAlternatives((p) => p.map((x, idx) => idx === i ? e.target.value : x))} className="pill-input" style={{ width: '130px' }} />
                </td>
                {row.map((val, j) => (
                  <td key={j}>
                    <input
                      type="number"
                      step="any"
                      value={val}
                      onChange={(e) => setPayoffMatrix((p) => p.map((rw, ri) => ri === i ? rw.map((c, ci) => ci === j ? e.target.value : c) : rw))}
                      className="pill-input"
                      style={{ width: '95px', textAlign: 'center' }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </OR2SolverPageShell>
  );
};

export default DecisionAnalysisSolverPage;
