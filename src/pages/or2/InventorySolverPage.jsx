import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import InventoryResults from '../../components/solver/or2/InventoryResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import {
  solveEOQ,
  solveEPQ,
  solveQuantityDiscount,
  solveReorderPoint,
} from '../../services/or2/inventoryEngine';
import { generateRandomInventoryProblem } from '../../services/or2ProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const InventorySolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [method, setMethod] = useState('EOQ');
  const [demand, setDemand] = useState('1200');
  const [productionRate, setProductionRate] = useState('3600');
  const [setupCost, setSetupCost] = useState('50');
  const [holdingCost, setHoldingCost] = useState('4');
  const [unitCost, setUnitCost] = useState('15');
  const [workingDays, setWorkingDays] = useState('250');
  const [leadTime, setLeadTime] = useState('5');
  const [holdingRatePercent, setHoldingRatePercent] = useState('20');
  const [tiers, setTiers] = useState([
    { minQty: '1', maxQty: '199', unitPrice: '20' },
    { minQty: '200', maxQty: '499', unitPrice: '18' },
    { minQty: '500', maxQty: '', unitPrice: '16' },
  ]);

  // ROP fields
  const [avgDailyDemand, setAvgDailyDemand] = useState('30');
  const [demandStdDev, setDemandStdDev] = useState('5');
  const [leadTimeDays, setLeadTimeDays] = useState('4');
  const [leadTimeStdDev, setLeadTimeStdDev] = useState('1');
  const [serviceLevelZ, setServiceLevelZ] = useState('1.645');

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const buildModel = (mOverride = method) => ({
    method: mOverride,
    demand,
    productionRate,
    setupCost,
    holdingCost,
    unitCost,
    workingDays,
    leadTime,
    holdingRatePercent,
    tiers,
    avgDailyDemand,
    demandStdDev,
    leadTimeDays,
    leadTimeStdDev,
    serviceLevelZ,
  });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('IC', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    let res;
    if (payload.method === 'EPQ') res = solveEPQ(payload);
    else if (payload.method === 'QUANTITY_DISCOUNT') res = solveQuantityDiscount(payload);
    else if (payload.method === 'ROP') res = solveReorderPoint(payload);
    else res = solveEOQ(payload);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('IC', {
      title: `INVENTORY CONTROL (${payload.method})`,
      method: payload.method,
      qStar: res.qStar ?? res.rop,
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
      if (m.demand !== undefined) setDemand(String(m.demand));
      if (m.productionRate !== undefined) setProductionRate(String(m.productionRate));
      if (m.setupCost !== undefined) setSetupCost(String(m.setupCost));
      if (m.holdingCost !== undefined) setHoldingCost(String(m.holdingCost));
      if (m.unitCost !== undefined) setUnitCost(String(m.unitCost));
      if (m.workingDays !== undefined) setWorkingDays(String(m.workingDays));
      if (m.leadTime !== undefined) setLeadTime(String(m.leadTime));
      if (m.holdingRatePercent !== undefined) setHoldingRatePercent(String(m.holdingRatePercent));
      if (Array.isArray(m.tiers)) setTiers(m.tiers);
      if (m.avgDailyDemand !== undefined) setAvgDailyDemand(String(m.avgDailyDemand));
      if (m.demandStdDev !== undefined) setDemandStdDev(String(m.demandStdDev));
      if (m.leadTimeDays !== undefined) setLeadTimeDays(String(m.leadTimeDays));
      if (m.leadTimeStdDev !== undefined) setLeadTimeStdDev(String(m.leadTimeStdDev));
      if (m.serviceLevelZ !== undefined) setServiceLevelZ(String(m.serviceLevelZ));

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomInventoryProblem(method);
    if (p.demand !== undefined) setDemand(p.demand);
    if (p.productionRate !== undefined) setProductionRate(p.productionRate);
    if (p.setupCost !== undefined) setSetupCost(p.setupCost);
    if (p.holdingCost !== undefined) setHoldingCost(p.holdingCost);
    if (p.unitCost !== undefined) setUnitCost(p.unitCost);
    if (p.workingDays !== undefined) setWorkingDays(p.workingDays);
    if (p.leadTime !== undefined) setLeadTime(p.leadTime);
    if (p.holdingRatePercent !== undefined) setHoldingRatePercent(p.holdingRatePercent);
    if (p.tiers) setTiers(p.tiers);
    if (p.avgDailyDemand !== undefined) setAvgDailyDemand(p.avgDailyDemand);
    if (p.demandStdDev !== undefined) setDemandStdDev(p.demandStdDev);
    if (p.leadTimeDays !== undefined) setLeadTimeDays(p.leadTimeDays);
    if (p.leadTimeStdDev !== undefined) setLeadTimeStdDev(p.leadTimeStdDev);
    if (p.serviceLevelZ !== undefined) setServiceLevelZ(p.serviceLevelZ);
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setDemand('');
    setSetupCost('');
    setHoldingCost('');
    setProductionRate('');
  };

  return (
    <OR2SolverPageShell
      title="INVENTORY CONTROL SOLVER"
      hasResults={Boolean(results)}
      onClearResults={() => setResults(null)}
      onRandom={handleRandom}
      onReset={handleReset}
      onSolve={() => executeSolve(buildModel())}
      errorMsg={errorMsg}
      toolbarLeft={
        <label style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.1em' }}>
          INVENTORY MODEL:
          <select value={method} onChange={(e) => { setMethod(e.target.value); setErrorMsg(null); }} className="pill-select" style={{ marginLeft: '8px' }}>
            <option value="EOQ">CLASSIC EOQ</option>
            <option value="EPQ">EPQ (PRODUCTION LOT)</option>
            <option value="QUANTITY_DISCOUNT">QUANTITY DISCOUNTS</option>
            <option value="ROP">STOCHASTIC ROP & SAFETY STOCK</option>
          </select>
        </label>
      }
      resultsView={<InventoryResults results={results} onReset={() => setResults(null)} />}
    >
      {(method === 'EOQ' || method === 'EPQ') && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: '12px' }}>
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>ANNUAL DEMAND (D)</label><input type="number" step="any" value={demand} onChange={(e) => setDemand(e.target.value)} className="pill-input" /></div>
          {method === 'EPQ' && <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>PRODUCTION RATE (P &gt; D)</label><input type="number" step="any" value={productionRate} onChange={(e) => setProductionRate(e.target.value)} className="pill-input" /></div>}
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>ORDER / SETUP COST (K)</label><input type="number" step="any" value={setupCost} onChange={(e) => setSetupCost(e.target.value)} className="pill-input" /></div>
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>HOLDING COST / UNIT / YR (h)</label><input type="number" step="any" value={holdingCost} onChange={(e) => setHoldingCost(e.target.value)} className="pill-input" /></div>
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>UNIT COST (c, OPTIONAL)</label><input type="number" step="any" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="pill-input" /></div>
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>WORKING DAYS / YEAR</label><input type="number" step="any" value={workingDays} onChange={(e) => setWorkingDays(e.target.value)} className="pill-input" /></div>
          {method === 'EOQ' && <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>LEAD TIME (DAYS)</label><input type="number" step="any" value={leadTime} onChange={(e) => setLeadTime(e.target.value)} className="pill-input" /></div>}
        </div>
      )}

      {method === 'QUANTITY_DISCOUNT' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px' }}>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>ANNUAL DEMAND (D)</label><input type="number" step="any" value={demand} onChange={(e) => setDemand(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>ORDER COST (K)</label><input type="number" step="any" value={setupCost} onChange={(e) => setSetupCost(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>HOLDING RATE (I %)</label><input type="number" step="any" value={holdingRatePercent} onChange={(e) => setHoldingRatePercent(e.target.value)} className="pill-input" /></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>PRICE BREAK TIERS:</span>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => setTiers((p) => [...p, { minQty: '', maxQty: '', unitPrice: '' }])}>+ ADD TIER</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>MIN QTY</th><th>MAX QTY (BLANK = ∞)</th><th>UNIT PRICE</th><th>DEL</th></tr></thead>
              <tbody>
                {tiers.map((t, idx) => (
                  <tr key={idx}>
                    <td><input type="number" value={t.minQty} onChange={(e) => setTiers((p) => p.map((x, i) => i === idx ? { ...x, minQty: e.target.value } : x))} className="pill-input" style={{ width: '95px', textAlign: 'center' }} /></td>
                    <td><input type="number" value={t.maxQty} placeholder="∞" onChange={(e) => setTiers((p) => p.map((x, i) => i === idx ? { ...x, maxQty: e.target.value } : x))} className="pill-input" style={{ width: '95px', textAlign: 'center' }} /></td>
                    <td><input type="number" step="any" value={t.unitPrice} onChange={(e) => setTiers((p) => p.map((x, i) => i === idx ? { ...x, unitPrice: e.target.value } : x))} className="pill-input" style={{ width: '95px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => tiers.length > 1 && setTiers((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {method === 'ROP' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: '12px' }}>
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>AVG DAILY DEMAND (d̄)</label><input type="number" step="any" value={avgDailyDemand} onChange={(e) => setAvgDailyDemand(e.target.value)} className="pill-input" /></div>
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>DAILY DEMAND STD DEV (σ<sub>d</sub>)</label><input type="number" step="any" value={demandStdDev} onChange={(e) => setDemandStdDev(e.target.value)} className="pill-input" /></div>
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>LEAD TIME DAYS (L̄)</label><input type="number" step="any" value={leadTimeDays} onChange={(e) => setLeadTimeDays(e.target.value)} className="pill-input" /></div>
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>LEAD TIME STD DEV (σ<sub>L</sub>)</label><input type="number" step="any" value={leadTimeStdDev} onChange={(e) => setLeadTimeStdDev(e.target.value)} className="pill-input" /></div>
          <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>SERVICE LEVEL z-SCORE</label><input type="number" step="any" value={serviceLevelZ} onChange={(e) => setServiceLevelZ(e.target.value)} className="pill-input" /></div>
        </div>
      )}
    </OR2SolverPageShell>
  );
};

export default InventorySolverPage;
