import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import GameTheoryResults from '../../components/solver/or2/GameTheoryResults';
import { solveGameTheory } from '../../services/or2/gameTheoryEngine';
import { generateRandomGameTheoryProblem } from '../../services/or2ProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_GT = generateRandomGameTheoryProblem('MIXED_2X2');

const GameTheorySolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [rowLabels, setRowLabels] = useState(DEFAULT_GT.rowLabels);
  const [colLabels, setColLabels] = useState(DEFAULT_GT.colLabels);
  const [payoffMatrix, setPayoffMatrix] = useState(DEFAULT_GT.payoffMatrix);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [limitModal, setLimitModal] = useState({ isOpen: false });

  const buildModel = () => ({ rowLabels, colLabels, payoffMatrix });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('GT', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    const res = solveGameTheory(payload);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('GT', {
      title: `GAME THEORY (${res.strategyType})`,
      method: res.strategyType,
      gameValue: res.gameValue,
      model: payload,
    });
  };

  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchive = isPastDailyDate(location.state.archiveDateKey) ? location.state.archiveDateKey : null;
      verifiedArchiveDateKeyRef.current = validArchive;

      if (Array.isArray(m.rowLabels)) setRowLabels(m.rowLabels);
      if (Array.isArray(m.colLabels)) setColLabels(m.colLabels);
      if (Array.isArray(m.payoffMatrix)) setPayoffMatrix(m.payoffMatrix.map((r) => r.map(String)));

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const adjustRows = (delta) => {
    const next = rowLabels.length + delta;
    if (next < 2 || next > 6) {
      setLimitModal({ isOpen: true, title: 'STRATEGY LIMIT', actionType: 'PLAYER A STRATEGIES', limitType: delta > 0 ? 'MAX' : 'MIN', currentValue: rowLabels.length, boundaryValue: delta > 0 ? 6 : 2, message: 'Supports 2 to 6 row strategies.', explanation: 'Maintains readable dominance and LP tables.' });
      return;
    }
    if (delta > 0) {
      setRowLabels((p) => [...p, `A${next}`]);
      setPayoffMatrix((p) => [...p, new Array(colLabels.length).fill('0')]);
    } else {
      setRowLabels((p) => p.slice(0, next));
      setPayoffMatrix((p) => p.slice(0, next));
    }
  };

  const adjustCols = (delta) => {
    const next = colLabels.length + delta;
    if (next < 2 || next > 6) {
      setLimitModal({ isOpen: true, title: 'STRATEGY LIMIT', actionType: 'PLAYER B STRATEGIES', limitType: delta > 0 ? 'MAX' : 'MIN', currentValue: colLabels.length, boundaryValue: delta > 0 ? 6 : 2, message: 'Supports 2 to 6 column strategies.', explanation: 'Maintains readable dominance and LP tables.' });
      return;
    }
    if (delta > 0) {
      setColLabels((p) => [...p, `B${next}`]);
      setPayoffMatrix((p) => p.map((r) => [...r, '0']));
    } else {
      setColLabels((p) => p.slice(0, next));
      setPayoffMatrix((p) => p.map((r) => r.slice(0, next)));
    }
  };

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const types = ['MIXED_2X2', 'SADDLE', 'GRAPH_2X3'];
    const p = generateRandomGameTheoryProblem(types[Math.floor(Math.random() * types.length)]);
    setRowLabels(p.rowLabels);
    setColLabels(p.colLabels);
    setPayoffMatrix(p.payoffMatrix);
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setRowLabels(['A1', 'A2']);
    setColLabels(['B1', 'B2']);
    setPayoffMatrix([['', ''], ['', '']]);
  };

  return (
    <OR2SolverPageShell
      title="GAME THEORY SOLVER (ZERO-SUM)"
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>PLAYER A ROWS ({rowLabels.length}):</span>
            <button type="button" className="counter-btn" onClick={() => adjustRows(-1)}>-</button>
            <button type="button" className="counter-btn" onClick={() => adjustRows(1)}>+</button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>PLAYER B COLS ({colLabels.length}):</span>
            <button type="button" className="counter-btn" onClick={() => adjustCols(-1)}>-</button>
            <button type="button" className="counter-btn" onClick={() => adjustCols(1)}>+</button>
          </div>
        </>
      }
      resultsView={<GameTheoryResults results={results} onReset={() => setResults(null)} />}
    >
      <div className="solver-table-wrapper">
        <table className="solver-table-full">
          <thead>
            <tr>
              <th>PLAYER A \ PLAYER B</th>
              {colLabels.map((c, j) => (
                <th key={j}>
                  <input type="text" value={c} onChange={(e) => setColLabels((p) => p.map((x, idx) => idx === j ? e.target.value : x))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {payoffMatrix.map((row, i) => (
              <tr key={i}>
                <td><input type="text" value={rowLabels[i] || ''} onChange={(e) => setRowLabels((p) => p.map((x, idx) => idx === i ? e.target.value : x))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                {row.map((val, j) => (
                  <td key={j}>
                    <input
                      type="text"
                      value={val}
                      placeholder="0"
                      onChange={(e) => setPayoffMatrix((p) => p.map((rw, ri) => ri === i ? rw.map((c, ci) => ci === j ? e.target.value : c) : rw))}
                      className="pill-input"
                      style={{ width: '80px', textAlign: 'center' }}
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

export default GameTheorySolverPage;
