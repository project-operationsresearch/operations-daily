import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import CostBenefitResults from '../../components/solver/om/CostBenefitResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import { solveSingleProjectCBA, solveIncrementalBCR } from '../../services/om/costBenefitEngine';
import { generateRandomCostBenefitProblem } from '../../services/omProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_SP = generateRandomCostBenefitProblem('SINGLE_PROJECT');
const DEFAULT_INC = generateRandomCostBenefitProblem('INCREMENTAL_BCR');

const CostBenefitSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [mode, setMode] = useState('SINGLE_PROJECT');
  const [discountRatePct, setDiscountRatePct] = useState(DEFAULT_SP.discountRatePct);
  const [horizon, setHorizon] = useState(DEFAULT_SP.horizon);

  // Single-Project fields
  const [initialInvestment, setInitialInvestment] = useState(DEFAULT_SP.initialInvestment);
  const [salvageValue, setSalvageValue] = useState(DEFAULT_SP.salvageValue);
  const [cashFlowMode, setCashFlowMode] = useState('UNIFORM');
  const [annualBenefit, setAnnualBenefit] = useState(DEFAULT_SP.annualBenefit);
  const [annualDisbenefit, setAnnualDisbenefit] = useState(DEFAULT_SP.annualDisbenefit);
  const [annualOMCost, setAnnualOMCost] = useState(DEFAULT_SP.annualOMCost);
  const [cashFlows, setCashFlows] = useState(DEFAULT_SP.cashFlows);

  // Incremental BCR fields
  const [alternatives, setAlternatives] = useState(DEFAULT_INC.alternatives);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const syncCustomCashFlows = (newHorizon) => {
    const n = Math.max(1, Math.min(30, parseInt(newHorizon, 10) || 1));
    setCashFlows((prev) => {
      if (prev.length === n) return prev;
      if (prev.length > n) return prev.slice(0, n);
      const extra = Array.from({ length: n - prev.length }, () => ({
        benefit: annualBenefit || '0',
        disbenefit: annualDisbenefit || '0',
        omCost: annualOMCost || '0',
      }));
      return [...prev, ...extra];
    });
  };

  const buildModel = (mOverride = mode) => ({
    mode: mOverride,
    discountRatePct,
    horizon,
    initialInvestment,
    salvageValue,
    cashFlowMode,
    annualBenefit,
    annualDisbenefit,
    annualOMCost,
    cashFlows,
    alternatives,
  });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('CB', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    let res;
    if (payload.mode === 'INCREMENTAL_BCR') {
      res = solveIncrementalBCR({
        discountRatePct: payload.discountRatePct,
        horizon: payload.horizon,
        alternatives: payload.alternatives,
      });
    } else {
      res = solveSingleProjectCBA({
        discountRatePct: payload.discountRatePct,
        horizon: payload.horizon,
        initialInvestment: payload.initialInvestment,
        salvageValue: payload.salvageValue,
        cashFlowMode: payload.cashFlowMode,
        annualBenefit: payload.annualBenefit,
        annualDisbenefit: payload.annualDisbenefit,
        annualOMCost: payload.annualOMCost,
        cashFlows: payload.cashFlows,
      });
    }

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('CB', {
      title: `COST–BENEFIT ANALYSIS (${res.mode === 'INCREMENTAL_BCR' ? 'INCREMENTAL COMPARISON' : 'SINGLE-PROJECT EVALUATION'})`,
      method: res.mode,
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
      if (m.discountRatePct !== undefined) setDiscountRatePct(String(m.discountRatePct));
      if (m.horizon !== undefined) setHorizon(String(m.horizon));
      if (m.initialInvestment !== undefined) setInitialInvestment(String(m.initialInvestment));
      if (m.salvageValue !== undefined) setSalvageValue(String(m.salvageValue));
      if (m.cashFlowMode) setCashFlowMode(m.cashFlowMode);
      if (m.annualBenefit !== undefined) setAnnualBenefit(String(m.annualBenefit));
      if (m.annualDisbenefit !== undefined) setAnnualDisbenefit(String(m.annualDisbenefit));
      if (m.annualOMCost !== undefined) setAnnualOMCost(String(m.annualOMCost));
      if (Array.isArray(m.cashFlows)) setCashFlows(m.cashFlows);
      if (Array.isArray(m.alternatives)) setAlternatives(m.alternatives);

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomCostBenefitProblem(mode);
    setDiscountRatePct(p.discountRatePct);
    setHorizon(p.horizon);
    if (p.mode === 'INCREMENTAL_BCR') {
      setAlternatives(p.alternatives);
    } else {
      setInitialInvestment(p.initialInvestment);
      setSalvageValue(p.salvageValue);
      setCashFlowMode('UNIFORM');
      setAnnualBenefit(p.annualBenefit);
      setAnnualDisbenefit(p.annualDisbenefit);
      setAnnualOMCost(p.annualOMCost);
      setCashFlows(p.cashFlows);
    }
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    if (mode === 'INCREMENTAL_BCR') {
      setAlternatives([
        { name: 'PLAN A', initialCost: '', annualBenefit: '', annualDisbenefit: '0', annualOMCost: '', salvageValue: '0' },
        { name: 'PLAN B', initialCost: '', annualBenefit: '', annualDisbenefit: '0', annualOMCost: '', salvageValue: '0' },
      ]);
    } else {
      setInitialInvestment('');
      setSalvageValue('0');
      setAnnualBenefit('');
      setAnnualDisbenefit('0');
      setAnnualOMCost('');
    }
  };

  return (
    <OR2SolverPageShell
      title="COST–BENEFIT ANALYSIS SOLVER"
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
            <option value="SINGLE_PROJECT">SINGLE-PROJECT EVALUATION</option>
            <option value="INCREMENTAL_BCR">MULTI-ALTERNATIVE INCREMENTAL COMPARISON</option>
          </select>
          <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
            DISCOUNT RATE (%):
            <input type="number" min="0" step="0.5" value={discountRatePct} onChange={(e) => setDiscountRatePct(e.target.value)} className="pill-input" style={{ width: '74px', marginLeft: '6px', textAlign: 'center' }} />
          </label>
          <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
            HORIZON (YEARS):
            <input
              type="number"
              min="1"
              max="30"
              value={horizon}
              onChange={(e) => {
                setHorizon(e.target.value);
                if (cashFlowMode === 'CUSTOM') syncCustomCashFlows(e.target.value);
              }}
              className="pill-input"
              style={{ width: '68px', marginLeft: '6px', textAlign: 'center' }}
            />
          </label>
        </>
      }
      resultsView={<CostBenefitResults results={results} onReset={() => setResults(null)} />}
    >
      {mode === 'SINGLE_PROJECT' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              INITIAL INVESTMENT (I₀):
              <input type="number" min="0" step="any" value={initialInvestment} onChange={(e) => setInitialInvestment(e.target.value)} className="pill-input" style={{ width: '115px', marginLeft: '6px', textAlign: 'center' }} />
            </label>
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              SALVAGE VALUE (YEAR N):
              <input type="number" min="0" step="any" value={salvageValue} onChange={(e) => setSalvageValue(e.target.value)} className="pill-input" style={{ width: '105px', marginLeft: '6px', textAlign: 'center' }} />
            </label>
            <select
              value={cashFlowMode}
              onChange={(e) => {
                const next = e.target.value;
                setCashFlowMode(next);
                if (next === 'CUSTOM') syncCustomCashFlows(horizon);
              }}
              className="pill-select"
            >
              <option value="UNIFORM">UNIFORM ANNUAL CASH FLOWS</option>
              <option value="CUSTOM">CUSTOM YEAR-BY-YEAR SCHEDULE</option>
            </select>
          </div>

          {cashFlowMode === 'UNIFORM' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                ANNUAL BENEFIT (B)
                <input type="number" min="0" step="any" value={annualBenefit} onChange={(e) => setAnnualBenefit(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} />
              </label>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                ANNUAL DISBENEFIT (D)
                <input type="number" min="0" step="any" value={annualDisbenefit} onChange={(e) => setAnnualDisbenefit(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} />
              </label>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                ANNUAL OPERATING & MAINTENANCE COST
                <input type="number" min="0" step="any" value={annualOMCost} onChange={(e) => setAnnualOMCost(e.target.value)} className="pill-input" style={{ width: '100%', marginTop: '4px' }} />
              </label>
            </div>
          ) : (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>YEAR</th>
                    <th>BENEFIT (Bₜ)</th>
                    <th>DISBENEFIT (Dₜ)</th>
                    <th>OPERATING & MAINTENANCE COST</th>
                  </tr>
                </thead>
                <tbody>
                  {cashFlows.map((cf, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 700 }}>Year {idx + 1}</td>
                      <td><input type="number" min="0" step="any" value={cf.benefit} onChange={(e) => setCashFlows((p) => p.map((x, i) => (i === idx ? { ...x, benefit: e.target.value } : x)))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></td>
                      <td><input type="number" min="0" step="any" value={cf.disbenefit} onChange={(e) => setCashFlows((p) => p.map((x, i) => (i === idx ? { ...x, disbenefit: e.target.value } : x)))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></td>
                      <td><input type="number" min="0" step="any" value={cf.omCost} onChange={(e) => setCashFlows((p) => p.map((x, i) => (i === idx ? { ...x, omCost: e.target.value } : x)))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="pill-button"
              style={{ fontSize: '0.78rem', padding: '5px 12px' }}
              onClick={() =>
                alternatives.length < 7 &&
                setAlternatives((p) => [
                  ...p,
                  { name: `PLAN ${String.fromCharCode(65 + p.length)}`, initialCost: '', annualBenefit: '', annualDisbenefit: '0', annualOMCost: '', salvageValue: '0' },
                ])
              }
            >
              + ADD ALTERNATIVE
            </button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead>
                <tr>
                  <th>ALTERNATIVE</th>
                  <th>INITIAL COST (I₀)</th>
                  <th>ANNUAL BENEFIT</th>
                  <th>ANNUAL DISBENEFIT</th>
                  <th>ANNUAL O&M COST</th>
                  <th>SALVAGE VALUE</th>
                  <th>DEL</th>
                </tr>
              </thead>
              <tbody>
                {alternatives.map((alt, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={alt.name} onChange={(e) => setAlternatives((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} className="pill-input" style={{ width: '105px' }} /></td>
                    <td><input type="number" min="0" step="any" value={alt.initialCost} onChange={(e) => setAlternatives((p) => p.map((x, i) => (i === idx ? { ...x, initialCost: e.target.value } : x)))} className="pill-input" style={{ width: '105px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="0" step="any" value={alt.annualBenefit} onChange={(e) => setAlternatives((p) => p.map((x, i) => (i === idx ? { ...x, annualBenefit: e.target.value } : x)))} className="pill-input" style={{ width: '105px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="0" step="any" value={alt.annualDisbenefit} onChange={(e) => setAlternatives((p) => p.map((x, i) => (i === idx ? { ...x, annualDisbenefit: e.target.value } : x)))} className="pill-input" style={{ width: '95px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="0" step="any" value={alt.annualOMCost} onChange={(e) => setAlternatives((p) => p.map((x, i) => (i === idx ? { ...x, annualOMCost: e.target.value } : x)))} className="pill-input" style={{ width: '95px', textAlign: 'center' }} /></td>
                    <td><input type="number" min="0" step="any" value={alt.salvageValue} onChange={(e) => setAlternatives((p) => p.map((x, i) => (i === idx ? { ...x, salvageValue: e.target.value } : x)))} className="pill-input" style={{ width: '95px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => alternatives.length > 2 && setAlternatives((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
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

export default CostBenefitSolverPage;
