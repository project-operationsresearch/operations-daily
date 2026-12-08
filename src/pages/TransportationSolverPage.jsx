import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ActionLimitModal from '../components/common/ActionLimitModal';
import { TrashIcon } from '../components/common/RetroIcons';
import { solveTransportation } from '../services/specialSolversEngine';
import { saveSolveRecord } from '../services/api';
import { generateRandomTransportationProblem } from '../services/problemGenerators';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../services/dailyChallengesService';
import TransportationResults from '../components/solver/TransportationResults';

const TransportationSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);
  const [method, setMethod] = useState('NORTH-WEST CORNER');
  const [isMax, setIsMax] = useState(false);

  // Sources (Y) and Destinations (X)
  const [sources, setSources] = useState(['Y₁', 'Y₂', 'Y₃']);
  const [dests, setDests] = useState(['X₁', 'X₂', 'X₃']);

  // Cost Matrix [sources.length][dests.length]
  const [costMatrix, setCostMatrix] = useState([
    ['', '', ''],
    ['', '', ''],
    ['', '', ''],
  ]);

  // Supply per source
  const [supply, setSupply] = useState(['', '', '']);

  // Demand per destination
  const [demand, setDemand] = useState(['', '', '']);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Boundary limitation modal state
  const [limitModal, setLimitModal] = useState({
    isOpen: false,
    title: '',
    actionType: '',
    limitType: 'MAX',
    currentValue: 0,
    boundaryValue: 0,
    message: '',
    explanation: '',
  });

  // Add Variable (Column Destination)
  const handleAddDestination = () => {
    if (dests.length >= 8) {
      setLimitModal({
        isOpen: true,
        title: 'DESTINATION CAPACITY REACHED',
        actionType: 'COLUMN EXPANSION',
        limitType: 'MAX',
        currentValue: dests.length,
        boundaryValue: 8,
        message: 'Cannot add more destination columns. Maximum transportation dimension is 8 destinations.',
        explanation: 'Transportation tableau supports up to 8 destination demand nodes (X₁–X₈) to maintain tableau balance.',
      });
      return;
    }
    const nextIdx = dests.length + 1;
    const sub = nextIdx <= 9 ? '₁₂₃₄₅₆₇₈₉'[nextIdx - 1] : nextIdx;
    setDests(prev => [...prev, `X${sub}`]);
    setDemand(prev => [...prev, '']);
    setCostMatrix(prev => prev.map(row => [...row, '']));
  };

  // Reduce Variable (Column Destination)
  const handleRemoveDestination = (indexToRemove) => {
    if (dests.length <= 2) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM DESTINATION THRESHOLD',
        actionType: 'COLUMN REDUCTION',
        limitType: 'MIN',
        currentValue: dests.length,
        boundaryValue: 2,
        message: 'Cannot remove destination column. A minimum of 2 destinations is required.',
        explanation: 'A transportation model requires at least two destination points to form a non-degenerate distribution network.',
      });
      return;
    }
    const targetIdx = typeof indexToRemove === 'number' ? indexToRemove : dests.length - 1;
    setDests(prev => prev.filter((_, idx) => idx !== targetIdx));
    setDemand(prev => prev.filter((_, idx) => idx !== targetIdx));
    setCostMatrix(prev => prev.map(row => row.filter((_, idx) => idx !== targetIdx)));
  };

  // Add Variable (Row Source)
  const handleAddSource = () => {
    if (sources.length >= 8) {
      setLimitModal({
        isOpen: true,
        title: 'SOURCE ROW CAPACITY REACHED',
        actionType: 'ROW EXPANSION',
        limitType: 'MAX',
        currentValue: sources.length,
        boundaryValue: 8,
        message: 'Cannot add more source rows. Maximum transportation dimension is 8 sources.',
        explanation: 'Transportation tableau supports up to 8 supply origins (Y₁–Y₈) for clear stepping-stone and MODI UV analysis.',
      });
      return;
    }
    const nextIdx = sources.length + 1;
    const sub = nextIdx <= 9 ? '₁₂₃₄₅₆₇₈₉'[nextIdx - 1] : nextIdx;
    setSources(prev => [...prev, `Y${sub}`]);
    setSupply(prev => [...prev, '']);
    setCostMatrix(prev => [...prev, new Array(dests.length).fill('')]);
  };

  // Reduce Variable (Row Source)
  const handleRemoveSource = (indexToRemove) => {
    if (sources.length <= 2) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM SOURCE ROW THRESHOLD',
        actionType: 'ROW REDUCTION',
        limitType: 'MIN',
        currentValue: sources.length,
        boundaryValue: 2,
        message: 'Cannot remove source row. A minimum of 2 source origins is required.',
        explanation: 'A transportation model requires at least two supply sources to construct a distribution problem.',
      });
      return;
    }
    const targetIdx = typeof indexToRemove === 'number' ? indexToRemove : sources.length - 1;
    setSources(prev => prev.filter((_, idx) => idx !== targetIdx));
    setSupply(prev => prev.filter((_, idx) => idx !== targetIdx));
    setCostMatrix(prev => prev.filter((_, idx) => idx !== targetIdx));
  };

  const handleCostChange = (r, c, val) => {
    const updated = costMatrix.map((row, ri) =>
      ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : [...row]
    );
    setCostMatrix(updated);
  };

  const handleSupplyChange = (r, val) => {
    const updated = [...supply];
    updated[r] = val;
    setSupply(updated);
  };

  const handleDemandChange = (c, val) => {
    const updated = [...demand];
    updated[c] = val;
    setDemand(updated);
  };

  const executeTransportationSolve = ({
    sourcesVal,
    destsVal,
    costMatrixVal,
    supplyVal,
    demandVal,
    methodVal,
    isMaxVal,
    archiveDateKey,
  }) => {
    setErrorMsg(null);
    setResults(null);
    try {
      const hasEmptyCost = costMatrixVal.some((row) =>
        row.some((v) => String(v ?? '').trim() === '' || !Number.isFinite(Number(v)))
      );
      const hasEmptySupply = supplyVal.some((v) => String(v ?? '').trim() === '' || !Number.isFinite(Number(v)));
      const hasEmptyDemand = demandVal.some((v) => String(v ?? '').trim() === '' || !Number.isFinite(Number(v)));

      if (hasEmptyCost || hasEmptySupply || hasEmptyDemand) {
        setErrorMsg('Please complete all unit costs, supply limits, and destination demands with valid finite numbers.');
        return;
      }

      const parsedCosts = costMatrixVal.map((row) => row.map(Number));
      const parsedSupply = supplyVal.map(Number);
      const parsedDemand = demandVal.map(Number);

      if (parsedCosts.some((row) => row.some((v) => v < 0))) {
        setErrorMsg('Unit shipping costs cannot be negative.');
        return;
      }

      if (parsedSupply.some((v) => v < 0) || parsedDemand.some((v) => v < 0)) {
        setErrorMsg('Supply and demand quantities must be non-negative.');
        return;
      }

      const totSupply = parsedSupply.reduce((a, b) => a + b, 0);
      const totDemand = parsedDemand.reduce((a, b) => a + b, 0);

      if (totSupply <= 0 || totDemand <= 0) {
        setErrorMsg('Total supply and total demand must both be greater than zero.');
        return;
      }

      const lockoutCheck = checkMatchesCurrentDailyProblem(
        'TP',
        {
          costMatrix: parsedCosts,
          supply: parsedSupply,
          demand: parsedDemand,
        },
        { verifiedArchiveDateKey: archiveDateKey }
      );
      if (lockoutCheck.isMatch) {
        setErrorMsg(lockoutCheck.message);
        return;
      }

      const res = solveTransportation({
        costMatrix: parsedCosts,
        supply: parsedSupply,
        demand: parsedDemand,
        method: methodVal,
        isMax: isMaxVal,
      });

      if (res.error) {
        setErrorMsg(res.error);
        return;
      }

      setResults(res);

      const modelSnapshot = {
        sources: sourcesVal,
        dests: destsVal,
        costMatrix: parsedCosts,
        supply: parsedSupply,
        demand: parsedDemand,
        method: methodVal,
        isMax: isMaxVal,
      };
      saveSolveRecord('TP', {
        title: 'TRANSPORTATION PROBLEM',
        method: methodVal,
        isMax: isMaxVal,
        totalCost: res.totalCost,
        allocations: res.allocations,
        model: modelSnapshot,
      });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to compute transportation analysis.');
    }
  };

  // Preload model from navigation state (History reload or Archive Direct Run)
  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchiveKey = isPastDailyDate(location.state.archiveDateKey)
        ? location.state.archiveDateKey
        : null;
      verifiedArchiveDateKeyRef.current = validArchiveKey;

      const nextSources = m.sources || sources;
      const nextDests = m.dests || dests;
      const nextCosts = m.costMatrix ? m.costMatrix.map((row) => row.map(String)) : costMatrix;
      const nextSupply = m.supply ? m.supply.map(String) : supply;
      const nextDemand = m.demand ? m.demand.map(String) : demand;
      const nextMethod = m.method || method;
      const nextIsMax = typeof m.isMax === 'boolean' ? m.isMax : false;

      setSources(nextSources);
      setDests(nextDests);
      setCostMatrix(nextCosts);
      setSupply(nextSupply);
      setDemand(nextDemand);
      setMethod(nextMethod);
      setIsMax(nextIsMax);

      if (shouldAutoRun && validArchiveKey) {
        executeTransportationSolve({
          sourcesVal: nextSources,
          destsVal: nextDests,
          costMatrixVal: nextCosts,
          supplyVal: nextSupply,
          demandVal: nextDemand,
          methodVal: nextMethod,
          isMaxVal: nextIsMax,
          archiveDateKey: validArchiveKey,
        });
      }

      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRunAnalysis = () => {
    executeTransportationSolve({
      sourcesVal: sources,
      destsVal: dests,
      costMatrixVal: costMatrix,
      supplyVal: supply,
      demandVal: demand,
      methodVal: method,
      isMaxVal: isMax,
      archiveDateKey: verifiedArchiveDateKeyRef.current,
    });
  };

  /* ── Random Problem Generator ── */
  const handleRandomProblem = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    const prob = generateRandomTransportationProblem();
    setSources(prob.sources);
    setDests(prob.dests);
    setCostMatrix(prob.costMatrix);
    setSupply(prob.supply);
    setDemand(prob.demand);
    setIsMax(prob.isMax);
  };

  /* ── Reset Form ── */
  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setMethod('NORTH-WEST CORNER');
    setIsMax(false);
    setSources(['Y₁', 'Y₂', 'Y₃']);
    setDests(['X₁', 'X₂', 'X₃']);
    setCostMatrix([
      ['', '', ''],
      ['', '', ''],
      ['', '', ''],
    ]);
    setSupply(['', '', '']);
    setDemand(['', '', '']);
  };

  return (
    <div className="w-full flex flex-col items-center">
      <Navbar
        backTo={results ? () => setResults(null) : "/solver/special"}
        label={results ? "RETURN TO INPUT FORM" : "RETURN TO SPECIAL SOLVERS"}
      />

      {/* Main Retro Window */}
      <div className="retro-window">
        {/* Header */}
        <div className="retro-window-header">
          <div className="window-title">TRANSPORTATION SOLVER</div>
        </div>

        {/* Body: Dedicated Results or Input Form */}
        <div className="retro-window-body" style={{ gap: '20px' }}>
          {results ? (
            <TransportationResults
              results={results}
              sources={sources}
              dests={dests}
              isMax={isMax}
            />
          ) : (
            <>
              {/* Standardized Top Controls: METHOD [] [-] ORIGINS [+] [-] DESTINATIONS [+] OBJECTIVE [] */}
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '20px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px' }}>
                {/* Method Dropdown */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-main)' }}>METHOD</span>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="pill-select"
                    style={{ minWidth: '180px' }}
                  >
                    <option value="NORTH-WEST CORNER">NORTH-WEST CORNER</option>
                    <option value="MINIMUM ENTRY">MINIMUM ENTRY</option>
                    <option value="VOGEL'S APPROXIMATION">VOGEL'S APPROXIMATION</option>
                    <option value="STEPPING STONE">STEPPING STONE</option>
                  </select>
                </div>

                {/* Origins +/- */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={() => handleRemoveSource()}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Remove Origin (-)"
                  >
                    -
                  </button>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.08em' }}>
                    ORIGINS
                  </span>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={handleAddSource}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Add Origin (+)"
                  >
                    +
                  </button>
                </div>

                {/* Destinations +/- */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={() => handleRemoveDestination()}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Remove Destination (-)"
                  >
                    -
                  </button>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.08em' }}>
                    DESTINATIONS
                  </span>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={handleAddDestination}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Add Destination (+)"
                  >
                    +
                  </button>
                </div>

                {/* Objective Selector */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.08em' }}>OBJECTIVE</span>
                  <select
                    value={isMax ? 'MAX' : 'MIN'}
                    onChange={(e) => setIsMax(e.target.value === 'MAX')}
                    className="pill-select"
                    style={{ minWidth: '130px' }}
                  >
                    <option value="MIN">MIN (COST)</option>
                    <option value="MAX">MAX (PROFIT)</option>
                  </select>
                </div>
              </div>

              {/* Matrix Grid */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '16px' }}>
                <div style={{ overflowX: 'auto', paddingBottom: '10px', width: '100%' }}>
                  <table style={{ width: '100%', minWidth: '520px' }}>
                    <thead>
                      <tr>
                        <th style={{ letterSpacing: '0.1em', fontSize: '0.85rem', textTransform: 'uppercase' }}>
                          FROM / TO
                        </th>
                        {dests.map((dest, ci) => (
                          <th key={ci} style={{ minWidth: '85px', textTransform: 'uppercase', textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                              <span>{dest}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveDestination(ci)}
                                className="row-del-btn"
                                style={{
                                  width: '22px',
                                  height: '22px',
                                  opacity: dests.length <= 2 ? 0.3 : 1,
                                }}
                                title={`Remove destination ${dest}`}
                                disabled={dests.length <= 2}
                              >
                                <TrashIcon className="w-3 h-3" />
                              </button>
                            </div>
                          </th>
                        ))}
                        <th style={{ minWidth: '80px', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
                          SUPPLY
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sources.map((src, ri) => (
                        <tr key={ri}>
                          <td style={{ fontWeight: 700, padding: '8px', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <span>{src}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveSource(ri)}
                                className="row-del-btn"
                                style={{
                                  width: '22px',
                                  height: '22px',
                                  opacity: sources.length <= 2 ? 0.3 : 1,
                                }}
                                title={`Remove origin ${src}`}
                                disabled={sources.length <= 2}
                              >
                                <TrashIcon className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          {dests.map((_, ci) => (
                            <td key={ci} style={{ padding: '6px', textAlign: 'center' }}>
                              <input
                                type="number"
                                value={costMatrix[ri]?.[ci] ?? ''}
                                onChange={(e) => handleCostChange(ri, ci, e.target.value)}
                                className="pill-input"
                                style={{ width: '64px', textAlign: 'center', padding: '4px' }}
                              />
                            </td>
                          ))}
                          <td style={{ padding: '6px', textAlign: 'center' }}>
                            <input
                              type="number"
                              value={supply[ri] ?? ''}
                              onChange={(e) => handleSupplyChange(ri, e.target.value)}
                              className="pill-input"
                              style={{ width: '68px', textAlign: 'center', fontWeight: 700, padding: '4px' }}
                            />
                          </td>
                        </tr>
                      ))}
                      {/* Demand Row */}
                      <tr>
                        <td style={{ fontWeight: 700, padding: '8px', letterSpacing: '0.1em' }}>
                          DEMAND
                        </td>
                        {dests.map((_, ci) => (
                          <td key={ci} style={{ padding: '6px', textAlign: 'center' }}>
                            <input
                              type="number"
                              value={demand[ci] ?? ''}
                              onChange={(e) => handleDemandChange(ci, e.target.value)}
                              className="pill-input"
                              style={{ width: '64px', textAlign: 'center', fontWeight: 700, padding: '4px' }}
                            />
                          </td>
                        ))}
                        <td style={{ padding: '8px', textAlign: 'center', opacity: 0.6 }}>
                          Σ
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

              </div>

              {/* ── Action Bar: RUN ANALYSIS (Left) & RESET / RANDOMIZE (Right) ── */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', width: '100%', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={handleRunAnalysis}
                  className="run-analysis-btn"
                >
                  RUN ANALYSIS
                </button>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="pill-button"
                    style={{
                      fontSize: '0.78rem',
                      padding: '8px 16px',
                      whiteSpace: 'nowrap',
                    }}
                    title="Reset Transportation Form"
                  >
                    RESET
                  </button>

                  <button
                    type="button"
                    onClick={handleRandomProblem}
                    className="pill-button"
                    style={{
                      fontSize: '0.78rem',
                      padding: '8px 18px',
                      whiteSpace: 'nowrap',
                    }}
                    title="Randomize Transportation Problem"
                  >
                    RANDOMIZE
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="status-banner-error" role="alert">
                  ⚠ {errorMsg}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Operational Boundary Pop-Up Modal */}
      <ActionLimitModal
        isOpen={limitModal.isOpen}
        onClose={() => setLimitModal((prev) => ({ ...prev, isOpen: false }))}
        title={limitModal.title}
        actionType={limitModal.actionType}
        limitType={limitModal.limitType}
        currentValue={limitModal.currentValue}
        boundaryValue={limitModal.boundaryValue}
        message={limitModal.message}
        explanation={limitModal.explanation}
      />
    </div>
  );
};

export default TransportationSolverPage;
