import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import ForecastingResults from '../../components/solver/om/ForecastingResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import { solveTimeSeriesForecast, solveAggregatePlanning } from '../../services/om/forecastingEngine';
import { generateRandomForecastingProblem } from '../../services/omProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_TS = generateRandomForecastingProblem('FORECASTING');
const DEFAULT_AGG = generateRandomForecastingProblem('AGGREGATE_PLANNING');

const ForecastingSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [mode, setMode] = useState('FORECASTING');

  // Time-Series Forecasting states
  const [forecastMethod, setForecastMethod] = useState('SES');
  const [tsPeriods, setTsPeriods] = useState(DEFAULT_TS.tsPeriods);
  const [windowSize, setWindowSize] = useState(DEFAULT_TS.windowSize);
  const [weights, setWeights] = useState(DEFAULT_TS.weights);
  const [alpha, setAlpha] = useState(DEFAULT_TS.alpha);
  const [beta, setBeta] = useState(DEFAULT_TS.beta);
  const [initialForecast, setInitialForecast] = useState('');
  const [initialLevel, setInitialLevel] = useState('');
  const [initialTrend, setInitialTrend] = useState('');
  const [forecastHorizon, setForecastHorizon] = useState('2');
  const [useSeasonality, setUseSeasonality] = useState(false);
  const [seasonLength, setSeasonLength] = useState('4');
  const [trackingThreshold, setTrackingThreshold] = useState('4');

  // Aggregate Production Planning states
  const [aggPeriods, setAggPeriods] = useState(DEFAULT_AGG.aggPeriods);
  const [initialWorkers, setInitialWorkers] = useState(DEFAULT_AGG.initialWorkers);
  const [unitsPerWorker, setUnitsPerWorker] = useState(DEFAULT_AGG.unitsPerWorker);
  const [initialInventory, setInitialInventory] = useState(DEFAULT_AGG.initialInventory);
  const [regularCostPerUnit, setRegularCostPerUnit] = useState(DEFAULT_AGG.regularCostPerUnit);
  const [overtimeCostPerUnit, setOvertimeCostPerUnit] = useState(DEFAULT_AGG.overtimeCostPerUnit);
  const [subcontractCostPerUnit, setSubcontractCostPerUnit] = useState(DEFAULT_AGG.subcontractCostPerUnit);
  const [overtimeCapacityPerPeriod, setOvertimeCapacityPerPeriod] = useState(DEFAULT_AGG.overtimeCapacityPerPeriod);
  const [subcontractCapacityPerPeriod, setSubcontractCapacityPerPeriod] = useState(DEFAULT_AGG.subcontractCapacityPerPeriod);
  const [hiringCostPerWorker, setHiringCostPerWorker] = useState(DEFAULT_AGG.hiringCostPerWorker);
  const [firingCostPerWorker, setFiringCostPerWorker] = useState(DEFAULT_AGG.firingCostPerWorker);
  const [holdingCostPerUnit, setHoldingCostPerUnit] = useState(DEFAULT_AGG.holdingCostPerUnit);
  const [backorderCostPerUnit, setBackorderCostPerUnit] = useState(DEFAULT_AGG.backorderCostPerUnit);
  const [mixedBaseWorkers, setMixedBaseWorkers] = useState('');

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const buildModel = (mOverride = mode) => ({
    mode: mOverride,
    forecastMethod,
    tsPeriods,
    windowSize,
    weights,
    alpha,
    beta,
    initialForecast,
    initialLevel,
    initialTrend,
    forecastHorizon,
    useSeasonality,
    seasonLength,
    trackingThreshold,
    aggPeriods,
    initialWorkers,
    unitsPerWorker,
    initialInventory,
    regularCostPerUnit,
    overtimeCostPerUnit,
    subcontractCostPerUnit,
    overtimeCapacityPerPeriod,
    subcontractCapacityPerPeriod,
    hiringCostPerWorker,
    firingCostPerWorker,
    holdingCostPerUnit,
    backorderCostPerUnit,
    mixedBaseWorkers,
  });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('FC', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    let res;
    if (payload.mode === 'AGGREGATE_PLANNING') {
      res = solveAggregatePlanning({
        periods: payload.aggPeriods,
        initialWorkers: payload.initialWorkers,
        unitsPerWorker: payload.unitsPerWorker,
        initialInventory: payload.initialInventory,
        regularCostPerUnit: payload.regularCostPerUnit,
        overtimeCostPerUnit: payload.overtimeCostPerUnit,
        subcontractCostPerUnit: payload.subcontractCostPerUnit,
        overtimeCapacityPerPeriod: payload.overtimeCapacityPerPeriod,
        subcontractCapacityPerPeriod: payload.subcontractCapacityPerPeriod,
        hiringCostPerWorker: payload.hiringCostPerWorker,
        firingCostPerWorker: payload.firingCostPerWorker,
        holdingCostPerUnit: payload.holdingCostPerUnit,
        backorderCostPerUnit: payload.backorderCostPerUnit,
        mixedBaseWorkers: payload.mixedBaseWorkers,
      });
    } else {
      res = solveTimeSeriesForecast({
        method: payload.forecastMethod,
        periods: payload.tsPeriods,
        windowSize: payload.windowSize,
        weights: payload.weights,
        alpha: payload.alpha,
        beta: payload.beta,
        initialForecast: payload.initialForecast,
        initialLevel: payload.initialLevel,
        initialTrend: payload.initialTrend,
        forecastHorizon: payload.forecastHorizon,
        useSeasonality: payload.useSeasonality,
        seasonLength: payload.seasonLength,
        trackingThreshold: payload.trackingThreshold,
      });
    }

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('FC', {
      title: `FORECASTING & PLANNING (${res.mode === 'AGGREGATE_PLANNING' ? 'AGGREGATE PLANNING' : res.methodLabel})`,
      method: res.mode === 'AGGREGATE_PLANNING' ? 'AGGREGATE_PLANNING' : res.method,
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
      if (m.forecastMethod) setForecastMethod(m.forecastMethod);
      if (Array.isArray(m.tsPeriods)) setTsPeriods(m.tsPeriods);
      if (m.windowSize !== undefined) setWindowSize(String(m.windowSize));
      if (Array.isArray(m.weights)) setWeights(m.weights);
      if (m.alpha !== undefined) setAlpha(String(m.alpha));
      if (m.beta !== undefined) setBeta(String(m.beta));
      if (m.initialForecast !== undefined) setInitialForecast(String(m.initialForecast));
      if (m.initialLevel !== undefined) setInitialLevel(String(m.initialLevel));
      if (m.initialTrend !== undefined) setInitialTrend(String(m.initialTrend));
      if (m.forecastHorizon !== undefined) setForecastHorizon(String(m.forecastHorizon));
      if (m.useSeasonality !== undefined) setUseSeasonality(Boolean(m.useSeasonality));
      if (m.seasonLength !== undefined) setSeasonLength(String(m.seasonLength));
      if (m.trackingThreshold !== undefined) setTrackingThreshold(String(m.trackingThreshold));
      if (Array.isArray(m.aggPeriods)) setAggPeriods(m.aggPeriods);
      if (m.initialWorkers !== undefined) setInitialWorkers(String(m.initialWorkers));
      if (m.unitsPerWorker !== undefined) setUnitsPerWorker(String(m.unitsPerWorker));
      if (m.initialInventory !== undefined) setInitialInventory(String(m.initialInventory));
      if (m.regularCostPerUnit !== undefined) setRegularCostPerUnit(String(m.regularCostPerUnit));
      if (m.overtimeCostPerUnit !== undefined) setOvertimeCostPerUnit(String(m.overtimeCostPerUnit));
      if (m.subcontractCostPerUnit !== undefined) setSubcontractCostPerUnit(String(m.subcontractCostPerUnit));
      if (m.overtimeCapacityPerPeriod !== undefined) setOvertimeCapacityPerPeriod(String(m.overtimeCapacityPerPeriod));
      if (m.subcontractCapacityPerPeriod !== undefined) setSubcontractCapacityPerPeriod(String(m.subcontractCapacityPerPeriod));
      if (m.hiringCostPerWorker !== undefined) setHiringCostPerWorker(String(m.hiringCostPerWorker));
      if (m.firingCostPerWorker !== undefined) setFiringCostPerWorker(String(m.firingCostPerWorker));
      if (m.holdingCostPerUnit !== undefined) setHoldingCostPerUnit(String(m.holdingCostPerUnit));
      if (m.backorderCostPerUnit !== undefined) setBackorderCostPerUnit(String(m.backorderCostPerUnit));
      if (m.mixedBaseWorkers !== undefined) setMixedBaseWorkers(String(m.mixedBaseWorkers));

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomForecastingProblem(mode);
    if (p.mode === 'AGGREGATE_PLANNING') {
      setAggPeriods(p.aggPeriods);
      setInitialWorkers(p.initialWorkers);
      setUnitsPerWorker(p.unitsPerWorker);
      setInitialInventory(p.initialInventory);
    } else {
      setTsPeriods(p.tsPeriods);
      setWindowSize(p.windowSize);
      setWeights(p.weights);
      setAlpha(p.alpha);
      setBeta(p.beta);
      setForecastHorizon(p.forecastHorizon);
    }
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    if (mode === 'AGGREGATE_PLANNING') {
      setAggPeriods([
        { period: 'Q1', demand: '' },
        { period: 'Q2', demand: '' },
        { period: 'Q3', demand: '' },
        { period: 'Q4', demand: '' },
      ]);
      setInitialWorkers('10');
      setUnitsPerWorker('100');
      setInitialInventory('0');
      setMixedBaseWorkers('');
    } else {
      setTsPeriods([
        { period: 'P1', demand: '' },
        { period: 'P2', demand: '' },
        { period: 'P3', demand: '' },
        { period: 'P4', demand: '' },
      ]);
      setInitialForecast('');
      setInitialLevel('');
      setInitialTrend('');
    }
  };

  return (
    <OR2SolverPageShell
      title="FORECASTING & AGGREGATE PLANNING SOLVER"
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
          <select value={mode} onChange={(e) => { setMode(e.target.value); setErrorMsg(null); }} className="pill-select">
            <option value="FORECASTING">TIME-SERIES FORECASTING</option>
            <option value="AGGREGATE_PLANNING">AGGREGATE PRODUCTION PLANNING</option>
          </select>
          {mode === 'FORECASTING' && (
            <select value={forecastMethod} onChange={(e) => { setForecastMethod(e.target.value); setErrorMsg(null); }} className="pill-select">
              <option value="SMA">SIMPLE MOVING AVERAGE</option>
              <option value="WMA">WEIGHTED MOVING AVERAGE</option>
              <option value="SES">SINGLE EXPONENTIAL SMOOTHING</option>
              <option value="HOLT">HOLT'S DOUBLE EXPONENTIAL SMOOTHING</option>
              <option value="LINEAR_REGRESSION">LINEAR REGRESSION TREND</option>
            </select>
          )}
        </>
      }
      resultsView={<ForecastingResults results={results} onReset={() => setResults(null)} />}
    >
      {mode === 'FORECASTING' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
            {forecastMethod === 'SMA' && (
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                WINDOW SIZE (k):
                <input type="number" min="2" max="12" value={windowSize} onChange={(e) => setWindowSize(e.target.value)} className="pill-input" style={{ width: '70px', marginLeft: '6px', textAlign: 'center' }} />
              </label>
            )}
            {forecastMethod === 'WMA' && (
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>WEIGHTS (MOST RECENT FIRST):</span>
                {weights.map((w, idx) => (
                  <input
                    key={idx}
                    type="number"
                    step="any"
                    min="0"
                    value={w}
                    onChange={(e) => setWeights((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))}
                    className="pill-input"
                    style={{ width: '68px', textAlign: 'center' }}
                  />
                ))}
                <button type="button" className="pill-button" style={{ fontSize: '0.75rem', padding: '4px 10px' }} onClick={() => weights.length < 6 && setWeights((p) => [...p, '0.1'])}>+</button>
                <button type="button" className="pill-button" style={{ fontSize: '0.75rem', padding: '4px 10px' }} onClick={() => weights.length > 2 && setWeights((p) => p.slice(0, -1))}>−</button>
              </div>
            )}
            {(forecastMethod === 'SES' || forecastMethod === 'HOLT') && (
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                ALPHA (α):
                <input type="number" step="0.05" min="0.01" max="1" value={alpha} onChange={(e) => setAlpha(e.target.value)} className="pill-input" style={{ width: '78px', marginLeft: '6px', textAlign: 'center' }} />
              </label>
            )}
            {forecastMethod === 'SES' && (
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                INITIAL F₁ (OPT):
                <input type="number" step="any" placeholder="A₁" value={initialForecast} onChange={(e) => setInitialForecast(e.target.value)} className="pill-input" style={{ width: '82px', marginLeft: '6px', textAlign: 'center' }} />
              </label>
            )}
            {forecastMethod === 'HOLT' && (
              <>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                  BETA (β):
                  <input type="number" step="0.05" min="0.01" max="1" value={beta} onChange={(e) => setBeta(e.target.value)} className="pill-input" style={{ width: '78px', marginLeft: '6px', textAlign: 'center' }} />
                </label>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                  INIT L₁ (OPT):
                  <input type="number" step="any" placeholder="A₁" value={initialLevel} onChange={(e) => setInitialLevel(e.target.value)} className="pill-input" style={{ width: '78px', marginLeft: '6px', textAlign: 'center' }} />
                </label>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                  INIT T₁ (OPT):
                  <input type="number" step="any" placeholder="A₂−A₁" value={initialTrend} onChange={(e) => setInitialTrend(e.target.value)} className="pill-input" style={{ width: '82px', marginLeft: '6px', textAlign: 'center' }} />
                </label>
              </>
            )}
            {forecastMethod === 'LINEAR_REGRESSION' && (
              <>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={useSeasonality} onChange={(e) => setUseSeasonality(e.target.checked)} />
                  MULTIPLICATIVE SEASONALITY
                </label>
                {useSeasonality && (
                  <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                    SEASON LENGTH:
                    <input type="number" min="2" max="12" value={seasonLength} onChange={(e) => setSeasonLength(e.target.value)} className="pill-input" style={{ width: '68px', marginLeft: '6px', textAlign: 'center' }} />
                  </label>
                )}
              </>
            )}
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              HORIZON (STEPS):
              <input type="number" min="1" max="12" value={forecastHorizon} onChange={(e) => setForecastHorizon(e.target.value)} className="pill-input" style={{ width: '68px', marginLeft: '6px', textAlign: 'center' }} />
            </label>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              TRACKING LIMIT ±:
              <input type="number" min="1" step="0.5" value={trackingThreshold} onChange={(e) => setTrackingThreshold(e.target.value)} className="pill-input" style={{ width: '72px', marginLeft: '6px', textAlign: 'center' }} />
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => tsPeriods.length < 24 && setTsPeriods((p) => [...p, { period: `P${p.length + 1}`, demand: '' }])}>
              + ADD PERIOD
            </button>
          </div>

          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead>
                <tr>
                  <th>PERIOD LABEL</th>
                  <th>HISTORICAL DEMAND (Aₜ)</th>
                  <th>DEL</th>
                </tr>
              </thead>
              <tbody>
                {tsPeriods.map((row, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={row.period} onChange={(e) => setTsPeriods((p) => p.map((x, i) => (i === idx ? { ...x, period: e.target.value } : x)))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></td>
                    <td><input type="number" step="any" value={row.demand} onChange={(e) => setTsPeriods((p) => p.map((x, i) => (i === idx ? { ...x, demand: e.target.value } : x)))} className="pill-input" style={{ width: '130px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => tsPeriods.length > 3 && setTsPeriods((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>INITIAL WORKERS<input type="number" min="0" value={initialWorkers} onChange={(e) => setInitialWorkers(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>UNITS / WORKER<input type="number" min="1" step="any" value={unitsPerWorker} onChange={(e) => setUnitsPerWorker(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>INITIAL INVENTORY<input type="number" min="0" step="any" value={initialInventory} onChange={(e) => setInitialInventory(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>REGULAR COST / UNIT<input type="number" min="0" step="any" value={regularCostPerUnit} onChange={(e) => setRegularCostPerUnit(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>OVERTIME COST / UNIT<input type="number" min="0" step="any" value={overtimeCostPerUnit} onChange={(e) => setOvertimeCostPerUnit(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>SUBCONTRACT COST / UNIT<input type="number" min="0" step="any" value={subcontractCostPerUnit} onChange={(e) => setSubcontractCostPerUnit(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>MAX OVERTIME / PERIOD<input type="number" min="0" step="any" value={overtimeCapacityPerPeriod} onChange={(e) => setOvertimeCapacityPerPeriod(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>MAX SUBCONTRACT / PERIOD<input type="number" min="0" step="any" value={subcontractCapacityPerPeriod} onChange={(e) => setSubcontractCapacityPerPeriod(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>HIRING COST / WORKER<input type="number" min="0" step="any" value={hiringCostPerWorker} onChange={(e) => setHiringCostPerWorker(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>FIRING COST / WORKER<input type="number" min="0" step="any" value={firingCostPerWorker} onChange={(e) => setFiringCostPerWorker(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>HOLDING COST / UNIT<input type="number" min="0" step="any" value={holdingCostPerUnit} onChange={(e) => setHoldingCostPerUnit(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>BACKORDER COST / UNIT<input type="number" min="0" step="any" value={backorderCostPerUnit} onChange={(e) => setBackorderCostPerUnit(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>MIXED BASE WORKERS (OPT)<input type="number" min="0" placeholder="Auto Min" value={mixedBaseWorkers} onChange={(e) => setMixedBaseWorkers(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} /></label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => aggPeriods.length < 12 && setAggPeriods((p) => [...p, { period: `Q${p.length + 1}`, demand: '' }])}>
              + ADD PERIOD
            </button>
          </div>

          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead>
                <tr>
                  <th>PLANNING PERIOD</th>
                  <th>DEMAND REQUIREMENT</th>
                  <th>DEL</th>
                </tr>
              </thead>
              <tbody>
                {aggPeriods.map((row, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={row.period} onChange={(e) => setAggPeriods((p) => p.map((x, i) => (i === idx ? { ...x, period: e.target.value } : x)))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="0" step="any" value={row.demand} onChange={(e) => setAggPeriods((p) => p.map((x, i) => (i === idx ? { ...x, demand: e.target.value } : x)))} className="pill-input" style={{ width: '130px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => aggPeriods.length > 2 && setAggPeriods((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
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

export default ForecastingSolverPage;
