import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import DynamicProgrammingResults from '../../components/solver/or2/DynamicProgrammingResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import {
  solveStagecoachDP,
  solveKnapsackDP,
  solveResourceAllocationDP,
} from '../../services/or2/dynamicProgrammingEngine';
import { generateRandomDPProblem } from '../../services/or2ProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_STAGECOACH = generateRandomDPProblem('STAGECOACH');
const DEFAULT_KNAPSACK = generateRandomDPProblem('KNAPSACK_01');
const DEFAULT_RESOURCE = generateRandomDPProblem('RESOURCE_ALLOCATION');

const DynamicProgrammingSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [method, setMethod] = useState('KNAPSACK_01');
  const [direction, setDirection] = useState('BACKWARD');
  const [isMax, setIsMax] = useState(false);

  // Stagecoach state
  const [stagesText, setStagesText] = useState('A | B, C | D, E | F');
  const [edges, setEdges] = useState(DEFAULT_STAGECOACH.edges);

  // Knapsack state
  const [capacity, setCapacity] = useState(DEFAULT_KNAPSACK.capacity);
  const [items, setItems] = useState(DEFAULT_KNAPSACK.items);

  // Resource Allocation state
  const [totalUnits, setTotalUnits] = useState(DEFAULT_RESOURCE.totalUnits);
  const [stageNames, setStageNames] = useState(DEFAULT_RESOURCE.stageNames);
  const [payoffMatrix, setPayoffMatrix] = useState(DEFAULT_RESOURCE.payoffMatrix);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [limitModal, setLimitModal] = useState({ isOpen: false });

  const buildModel = (mOverride = method, extra = {}) => ({
    method: mOverride,
    direction: extra.direction ?? direction,
    isMax: extra.isMax ?? isMax,
    stages: (extra.stagesText ?? stagesText).split('|').map((s) => s.split(',').map((x) => x.trim()).filter(Boolean)),
    edges: extra.edges ?? edges,
    capacity: extra.capacity ?? capacity,
    allowMultiple: mOverride === 'KNAPSACK_UNBOUNDED',
    items: extra.items ?? items,
    totalUnits: extra.totalUnits ?? totalUnits,
    stageNames: extra.stageNames ?? stageNames,
    payoffMatrix: extra.payoffMatrix ?? payoffMatrix,
  });

  const executeSolve = (modelPayload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('DP', modelPayload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    const dir = String(modelPayload.direction || 'BACKWARD').toUpperCase() === 'FORWARD' ? 'FORWARD' : 'BACKWARD';
    let res;
    if (modelPayload.method === 'STAGECOACH') {
      res = solveStagecoachDP({ stages: modelPayload.stages, edges: modelPayload.edges, isMax: modelPayload.isMax, direction: dir });
    } else if (modelPayload.method === 'RESOURCE_ALLOCATION') {
      res = solveResourceAllocationDP({
        totalUnits: modelPayload.totalUnits,
        stageNames: modelPayload.stageNames,
        payoffMatrix: modelPayload.payoffMatrix,
        direction: dir,
      });
    } else {
      res = solveKnapsackDP({
        capacity: modelPayload.capacity,
        items: modelPayload.items,
        allowMultiple: modelPayload.method === 'KNAPSACK_UNBOUNDED',
        direction: dir,
      });
    }

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('DP', {
      title: `DYNAMIC PROGRAMMING (${modelPayload.method} · ${dir})`,
      method: modelPayload.method,
      direction: dir,
      optimalValue: res.optimalValue,
      model: { ...modelPayload, direction: dir },
    });
  };

  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchive = isPastDailyDate(location.state.archiveDateKey) ? location.state.archiveDateKey : null;
      verifiedArchiveDateKeyRef.current = validArchive;

      const nextMethod = m.method || 'KNAPSACK_01';
      setMethod(nextMethod);
      if (m.direction !== undefined) {
        setDirection(String(m.direction).toUpperCase() === 'FORWARD' ? 'FORWARD' : 'BACKWARD');
      }
      if (m.isMax !== undefined) setIsMax(Boolean(m.isMax));
      if (Array.isArray(m.stages)) setStagesText(m.stages.map((st) => st.join(', ')).join(' | '));
      if (Array.isArray(m.edges)) setEdges(m.edges.map((e) => ({ from: String(e.from ?? ''), to: String(e.to ?? ''), cost: String(e.cost ?? '') })));
      if (m.capacity !== undefined) setCapacity(String(m.capacity));
      if (Array.isArray(m.items)) setItems(m.items.map((it) => ({ name: String(it.name ?? ''), weight: String(it.weight ?? ''), value: String(it.value ?? '') })));
      if (m.totalUnits !== undefined) setTotalUnits(String(m.totalUnits));
      if (Array.isArray(m.stageNames)) setStageNames(m.stageNames);
      if (Array.isArray(m.payoffMatrix)) setPayoffMatrix(m.payoffMatrix.map((r) => r.map(String)));

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomDPProblem(method, direction);
    if (method === 'STAGECOACH') {
      setIsMax(Boolean(p.isMax));
      setStagesText(p.stages.map((s) => s.join(', ')).join(' | '));
      setEdges(p.edges);
    } else if (method === 'RESOURCE_ALLOCATION') {
      setTotalUnits(p.totalUnits);
      setStageNames(p.stageNames);
      setPayoffMatrix(p.payoffMatrix);
    } else {
      setCapacity(p.capacity);
      setItems(p.items);
    }
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    if (method === 'STAGECOACH') {
      setStagesText('A | B, C | D, E | F');
      setEdges([{ from: 'A', to: 'B', cost: '' }, { from: 'B', to: 'D', cost: '' }]);
    } else if (method === 'RESOURCE_ALLOCATION') {
      setTotalUnits('4');
      setStageNames(['Project A', 'Project B', 'Project C']);
      setPayoffMatrix([['0', '', '', '', ''], ['0', '', '', '', ''], ['0', '', '', '', '']]);
    } else {
      setCapacity('8');
      setItems([{ name: 'Item 1', weight: '', value: '' }, { name: 'Item 2', weight: '', value: '' }]);
    }
  };

  const adjustResourceUnits = (delta) => {
    const cur = Number(totalUnits) || 4;
    const next = cur + delta;
    if (next < 1 || next > 10) {
      setLimitModal({
        isOpen: true,
        title: 'RESOURCE UNIT BOUNDARY',
        actionType: 'RESOURCE UNITS',
        limitType: delta > 0 ? 'MAX' : 'MIN',
        currentValue: cur,
        boundaryValue: delta > 0 ? 10 : 1,
        message: `Total resource units must remain between 1 and 10.`,
        explanation: 'Resource allocation tables display columns 0 through R cleanly within this range.',
      });
      return;
    }
    setTotalUnits(String(next));
    setPayoffMatrix((prev) =>
      prev.map((row) => {
        const copy = [...row];
        while (copy.length < next + 1) copy.push('0');
        return copy.slice(0, next + 1);
      })
    );
  };

  return (
    <OR2SolverPageShell
      title="DYNAMIC PROGRAMMING SOLVER"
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
          <label style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.1em' }}>
            MODEL:
            <select
              value={method}
              onChange={(e) => { setMethod(e.target.value); setErrorMsg(null); }}
              className="pill-select"
              style={{ marginLeft: '8px' }}
            >
              <option value="KNAPSACK_01">0/1 KNAPSACK</option>
              <option value="KNAPSACK_UNBOUNDED">UNBOUNDED KNAPSACK</option>
              <option value="STAGECOACH">STAGECOACH NETWORK</option>
              <option value="RESOURCE_ALLOCATION">RESOURCE ALLOCATION</option>
            </select>
          </label>
          <label style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.1em' }}>
            RECURSION:
            <select
              value={direction}
              onChange={(e) => { setDirection(e.target.value); setErrorMsg(null); }}
              className="pill-select"
              style={{ marginLeft: '8px' }}
            >
              <option value="BACKWARD">BACKWARD (N → 1)</option>
              <option value="FORWARD">FORWARD (1 → N)</option>
            </select>
          </label>
          {method === 'STAGECOACH' && (
            <select
              value={isMax ? 'MAX' : 'MIN'}
              onChange={(e) => setIsMax(e.target.value === 'MAX')}
              className="pill-select"
            >
              <option value="MIN">MINIMIZE COST</option>
              <option value="MAX">MAXIMIZE VALUE</option>
            </select>
          )}
        </>
      }
      resultsView={<DynamicProgrammingResults results={results} onReset={() => setResults(null)} />}
    >
      {(method === 'KNAPSACK_01' || method === 'KNAPSACK_UNBOUNDED') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>CAPACITY (W):</span>
            <input
              type="number"
              min="1"
              max="50"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="pill-input"
              style={{ width: '90px', textAlign: 'center' }}
            />
            <button
              type="button"
              className="pill-button"
              style={{ fontSize: '0.78rem', padding: '5px 12px' }}
              onClick={() => {
                if (items.length >= 10) {
                  setLimitModal({ isOpen: true, title: 'ITEM LIMIT', actionType: 'ITEMS', limitType: 'MAX', currentValue: items.length, boundaryValue: 10, message: 'Maximum 10 items supported.', explanation: 'Keeps Bellman tables readable.' });
                  return;
                }
                setItems((prev) => [...prev, { name: `Item ${prev.length + 1}`, weight: '', value: '' }]);
              }}
            >
              + ADD ITEM
            </button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>ITEM NAME</th><th>WEIGHT (wᵢ)</th><th>VALUE (vᵢ)</th><th>DEL</th></tr></thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={it.name} onChange={(e) => setItems((p) => p.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))} className="pill-input" style={{ width: '100%' }} /></td>
                    <td><input type="number" min="1" value={it.weight} onChange={(e) => setItems((p) => p.map((x, i) => i === idx ? { ...x, weight: e.target.value } : x))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="0" step="any" value={it.value} onChange={(e) => setItems((p) => p.map((x, i) => i === idx ? { ...x, value: e.target.value } : x))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>
                    <td>
                      <button type="button" className="row-del-btn" onClick={() => items.length > 1 && setItems((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {method === 'STAGECOACH' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>STAGES (SEPARATE STAGES WITH | AND NODES WITH ,):</span>
            <input type="text" value={stagesText} onChange={(e) => setStagesText(e.target.value)} className="pill-input" style={{ width: '100%' }} placeholder="A | B, C | D, E | F" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>STAGE TRANSITION EDGES:</span>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => setEdges((p) => [...p, { from: '', to: '', cost: '' }])}>+ ADD EDGE</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>FROM</th><th>TO</th><th>COST / VALUE</th><th>DEL</th></tr></thead>
              <tbody>
                {edges.map((ed, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={ed.from} onChange={(e) => setEdges((p) => p.map((x, i) => i === idx ? { ...x, from: e.target.value } : x))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                    <td><input type="text" value={ed.to} onChange={(e) => setEdges((p) => p.map((x, i) => i === idx ? { ...x, to: e.target.value } : x))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                    <td><input type="number" step="any" value={ed.cost} onChange={(e) => setEdges((p) => p.map((x, i) => i === idx ? { ...x, cost: e.target.value } : x))} className="pill-input" style={{ width: '100px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => edges.length > 1 && setEdges((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {method === 'RESOURCE_ALLOCATION' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>RESOURCE UNITS (R = {totalUnits}):</span>
            <button type="button" className="counter-btn" onClick={() => adjustResourceUnits(-1)}>-</button>
            <button type="button" className="counter-btn" onClick={() => adjustResourceUnits(1)}>+</button>
            <button
              type="button"
              className="pill-button"
              style={{ fontSize: '0.78rem', padding: '5px 12px' }}
              onClick={() => {
                if (stageNames.length >= 6) return;
                const u = Number(totalUnits) || 4;
                setStageNames((p) => [...p, `Project ${p.length + 1}`]);
                setPayoffMatrix((p) => [...p, Array.from({ length: u + 1 }, (_, i) => (i === 0 ? '0' : ''))]);
              }}
            >
              + ADD STAGE
            </button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead>
                <tr>
                  <th>STAGE</th>
                  {Array.from({ length: (Number(totalUnits) || 4) + 1 }, (_, u) => <th key={u}>{u} UNITS</th>)}
                </tr>
              </thead>
              <tbody>
                {payoffMatrix.map((row, r) => (
                  <tr key={r}>
                    <td><input type="text" value={stageNames[r] || ''} onChange={(e) => setStageNames((p) => p.map((s, i) => i === r ? e.target.value : s))} className="pill-input" style={{ width: '120px' }} /></td>
                    {row.map((val, u) => (
                      <td key={u}>
                        <input
                          type="number"
                          step="any"
                          value={val}
                          onChange={(e) => setPayoffMatrix((p) => p.map((rw, ri) => ri === r ? rw.map((c, ci) => ci === u ? e.target.value : c) : rw))}
                          className="pill-input"
                          style={{ width: '68px', textAlign: 'center' }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </OR2SolverPageShell>
  );
};

export default DynamicProgrammingSolverPage;
