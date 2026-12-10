import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import FacilityLayoutResults from '../../components/solver/om/FacilityLayoutResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import { solvePairwiseExchange, solveLineBalancingRPW } from '../../services/om/facilityLayoutEngine';
import { generateRandomFacilityLayoutProblem } from '../../services/omProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_PE = generateRandomFacilityLayoutProblem('PAIRWISE_EXCHANGE');
const DEFAULT_LB = generateRandomFacilityLayoutProblem('LINE_BALANCING_RPW');

const FacilityLayoutSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [method, setMethod] = useState('PAIRWISE_EXCHANGE');
  const [rows, setRows] = useState(DEFAULT_PE.rows);
  const [cols, setCols] = useState(DEFAULT_PE.cols);
  const [departments, setDepartments] = useState(DEFAULT_PE.departments);
  const [flowMatrix, setFlowMatrix] = useState(DEFAULT_PE.flowMatrix);

  const [cycleTime, setCycleTime] = useState(DEFAULT_LB.cycleTime);
  const [tasks, setTasks] = useState(DEFAULT_LB.tasks);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const buildModel = (mOverride = method) => ({
    method: mOverride,
    rows,
    cols,
    departments,
    flowMatrix,
    cycleTime,
    tasks,
  });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('LY', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    const res =
      payload.method === 'LINE_BALANCING_RPW'
        ? solveLineBalancingRPW({ tasks: payload.tasks, cycleTime: payload.cycleTime })
        : solvePairwiseExchange({
            departments: payload.departments,
            flowMatrix: payload.flowMatrix,
            rows: payload.rows,
            cols: payload.cols,
          });

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('LY', {
      title: `FACILITY LAYOUT (${res.method})`,
      method: res.method,
      model: payload,
    });
  };

  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchive = isPastDailyDate(location.state.archiveDateKey) ? location.state.archiveDateKey : null;
      verifiedArchiveDateKeyRef.current = validArchive;

      if (m.method) setMethod(m.method);
      if (m.rows) setRows(String(m.rows));
      if (m.cols) setCols(String(m.cols));
      if (Array.isArray(m.departments)) setDepartments(m.departments);
      if (Array.isArray(m.flowMatrix)) setFlowMatrix(m.flowMatrix.map((r) => r.map(String)));
      if (m.cycleTime !== undefined) setCycleTime(String(m.cycleTime));
      if (Array.isArray(m.tasks)) setTasks(m.tasks);

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomFacilityLayoutProblem(method);
    if (method === 'LINE_BALANCING_RPW') {
      setCycleTime(p.cycleTime);
      setTasks(p.tasks);
    } else {
      setRows(p.rows);
      setCols(p.cols);
      setDepartments(p.departments);
      setFlowMatrix(p.flowMatrix);
    }
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    if (method === 'LINE_BALANCING_RPW') {
      setCycleTime('10');
      setTasks([{ task: 'A', predecessor: '', duration: '' }, { task: 'B', predecessor: 'A', duration: '' }]);
    } else {
      setRows('2');
      setCols('2');
      setDepartments(['D1', 'D2', 'D3']);
      setFlowMatrix([['0', '', ''], ['', '0', ''], ['', '', '0']]);
    }
  };

  const adjustDepts = (delta) => {
    const next = departments.length + delta;
    if (next < 3 || next > 8) return;
    if (delta > 0) {
      setDepartments((p) => [...p, `D${next}`]);
      setFlowMatrix((p) => [...p.map((r) => [...r, '0']), new Array(next).fill('0')]);
      if (Number(rows) * Number(cols) < next) {
        setCols(String(Math.ceil(next / Math.max(1, Number(rows)))));
      }
    } else {
      setDepartments((p) => p.slice(0, next));
      setFlowMatrix((p) => p.slice(0, next).map((r) => r.slice(0, next)));
    }
  };

  return (
    <OR2SolverPageShell
      title="FACILITY LAYOUT & LINE BALANCING"
      backTo="/solver/om"
      backLabel="RETURN TO OPERATIONS MANAGEMENT SOLVERS"
      hasResults={Boolean(results)}
      onClearResults={() => setResults(null)}
      onRandom={handleRandom}
      onReset={handleReset}
      onSolve={() => executeSolve(buildModel())}
      errorMsg={errorMsg}
      toolbarLeft={
        <>
          <select value={method} onChange={(e) => { setMethod(e.target.value); setErrorMsg(null); }} className="pill-select">
            <option value="PAIRWISE_EXCHANGE">PAIRWISE EXCHANGE (CRAFT)</option>
            <option value="LINE_BALANCING_RPW">LINE BALANCING (RPW)</option>
          </select>
          {method === 'PAIRWISE_EXCHANGE' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>DEPTS ({departments.length}):</span>
                <button type="button" className="counter-btn" onClick={() => adjustDepts(-1)}>-</button>
                <button type="button" className="counter-btn" onClick={() => adjustDepts(1)}>+</button>
              </div>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                GRID:
                <input type="number" min="1" max="4" value={rows} onChange={(e) => setRows(e.target.value)} className="pill-input" style={{ width: '56px', marginLeft: '6px', textAlign: 'center' }} />
                <span> × </span>
                <input type="number" min="1" max="4" value={cols} onChange={(e) => setCols(e.target.value)} className="pill-input" style={{ width: '56px', textAlign: 'center' }} />
              </label>
            </>
          ) : (
            <>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                CYCLE TIME (C):
                <input type="number" min="1" step="any" value={cycleTime} onChange={(e) => setCycleTime(e.target.value)} className="pill-input" style={{ width: '80px', marginLeft: '6px', textAlign: 'center' }} />
              </label>
              <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => tasks.length < 15 && setTasks((p) => [...p, { task: `T${p.length + 1}`, predecessor: '', duration: '' }])}>+ ADD TASK</button>
            </>
          )}
        </>
      }
      resultsView={<FacilityLayoutResults results={results} onReset={() => setResults(null)} />}
    >
      {method === 'PAIRWISE_EXCHANGE' ? (
        <div className="solver-table-wrapper">
          <table className="solver-table-full">
            <thead>
              <tr>
                <th>FROM \ TO FLOW</th>
                {departments.map((d, j) => (
                  <th key={j}><input type="text" value={d} onChange={(e) => setDepartments((p) => p.map((x, idx) => idx === j ? e.target.value : x))} className="pill-input" style={{ width: '76px', textAlign: 'center' }} /></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {flowMatrix.map((row, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 700 }}>{departments[i]}</td>
                  {row.map((val, j) => (
                    <td key={j}>
                      {i === j ? '—' : (
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={val}
                          onChange={(e) => setFlowMatrix((p) => p.map((rw, ri) => ri === i ? rw.map((c, ci) => ci === j ? e.target.value : c) : rw))}
                          className="pill-input"
                          style={{ width: '76px', textAlign: 'center' }}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="solver-table-wrapper">
          <table className="solver-table-full">
            <thead><tr><th>TASK ID</th><th>PREDECESSORS</th><th>DURATION (tᵢ)</th><th>DEL</th></tr></thead>
            <tbody>
              {tasks.map((t, idx) => (
                <tr key={idx}>
                  <td><input type="text" value={t.task} onChange={(e) => setTasks((p) => p.map((x, i) => i === idx ? { ...x, task: e.target.value.toUpperCase() } : x))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                  <td><input type="text" value={t.predecessor} onChange={(e) => setTasks((p) => p.map((x, i) => i === idx ? { ...x, predecessor: e.target.value.toUpperCase() } : x))} className="pill-input" style={{ width: '120px', textAlign: 'center' }} /></td>
                  <td><input type="number" step="any" value={t.duration} onChange={(e) => setTasks((p) => p.map((x, i) => i === idx ? { ...x, duration: e.target.value } : x))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>
                  <td><button type="button" className="row-del-btn" onClick={() => tasks.length > 2 && setTasks((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </OR2SolverPageShell>
  );
};

export default FacilityLayoutSolverPage;
