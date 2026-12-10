import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import FacilityLocationResults from '../../components/solver/om/FacilityLocationResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import {
  solveCenterOfGravity,
  solveRectilinearMedian,
  solveLocationalBreakEven,
  solveFactorRating,
} from '../../services/om/facilityLocationEngine';
import { generateRandomFacilityLocationProblem } from '../../services/omProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_COG = generateRandomFacilityLocationProblem('CENTER_OF_GRAVITY');
const DEFAULT_BE = generateRandomFacilityLocationProblem('BREAK_EVEN');
const DEFAULT_FR = generateRandomFacilityLocationProblem('FACTOR_RATING');

const FacilityLocationSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [method, setMethod] = useState('CENTER_OF_GRAVITY');
  const [points, setPoints] = useState(DEFAULT_COG.points);
  const [beSites, setBeSites] = useState(DEFAULT_BE.beSites);
  const [targetVolume, setTargetVolume] = useState(DEFAULT_BE.targetVolume);
  const [factors, setFactors] = useState(DEFAULT_FR.factors);
  const [frSites, setFrSites] = useState(DEFAULT_FR.frSites);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const buildModel = (mOverride = method) => ({
    method: mOverride,
    points,
    beSites,
    targetVolume,
    factors,
    frSites,
  });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('FL', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    let res;
    if (payload.method === 'RECTILINEAR_MEDIAN') res = solveRectilinearMedian({ points: payload.points });
    else if (payload.method === 'BREAK_EVEN') res = solveLocationalBreakEven({ sites: payload.beSites, targetVolume: payload.targetVolume });
    else if (payload.method === 'FACTOR_RATING') res = solveFactorRating({ factors: payload.factors, sites: payload.frSites });
    else res = solveCenterOfGravity({ points: payload.points });

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('FL', {
      title: `FACILITY LOCATION (${payload.method})`,
      method: payload.method,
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
      if (Array.isArray(m.points)) setPoints(m.points);
      if (Array.isArray(m.beSites)) setBeSites(m.beSites);
      if (m.targetVolume !== undefined) setTargetVolume(String(m.targetVolume));
      if (Array.isArray(m.factors)) setFactors(m.factors);
      if (Array.isArray(m.frSites)) setFrSites(m.frSites);

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomFacilityLocationProblem(method);
    if (p.points) setPoints(p.points);
    if (p.beSites) setBeSites(p.beSites);
    if (p.targetVolume !== undefined) setTargetVolume(p.targetVolume);
    if (p.factors) setFactors(p.factors);
    if (p.frSites) setFrSites(p.frSites);
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    if (method === 'BREAK_EVEN') setBeSites([{ site: 'SITE A', fixedCost: '', variableCost: '' }, { site: 'SITE B', fixedCost: '', variableCost: '' }]);
    else if (method === 'FACTOR_RATING') {
      setFactors([{ factor: 'F1', weight: '0.5' }, { factor: 'F2', weight: '0.5' }]);
      setFrSites([{ site: 'SITE A', ratings: ['', ''] }, { site: 'SITE B', ratings: ['', ''] }]);
    } else {
      setPoints([{ name: 'L1', x: '', y: '', weight: '' }, { name: 'L2', x: '', y: '', weight: '' }]);
    }
  };

  return (
    <OR2SolverPageShell
      title="FACILITY LOCATION SOLVER"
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
            <option value="CENTER_OF_GRAVITY">CENTER OF GRAVITY (CENTROID)</option>
            <option value="RECTILINEAR_MEDIAN">RECTILINEAR (L₁) WEIGHTED MEDIAN</option>
            <option value="BREAK_EVEN">LOCATIONAL BREAK-EVEN</option>
            <option value="FACTOR_RATING">FACTOR RATING</option>
          </select>
          {method === 'BREAK_EVEN' && (
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              TARGET VOLUME Q (OPT):
              <input type="number" min="0" step="any" value={targetVolume} onChange={(e) => setTargetVolume(e.target.value)} className="pill-input" style={{ width: '95px', marginLeft: '6px', textAlign: 'center' }} />
            </label>
          )}
        </>
      }
      resultsView={<FacilityLocationResults results={results} onReset={() => setResults(null)} />}
    >
      {(method === 'CENTER_OF_GRAVITY' || method === 'RECTILINEAR_MEDIAN') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => points.length < 10 && setPoints((p) => [...p, { name: `L${p.length + 1}`, x: '', y: '', weight: '' }])}>+ ADD LOCATION</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>LOCATION</th><th>X COORD</th><th>Y COORD</th><th>WEIGHT / VOLUME (wᵢ)</th><th>DEL</th></tr></thead>
              <tbody>
                {points.map((pt, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={pt.name} onChange={(e) => setPoints((p) => p.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))} className="pill-input" style={{ width: '120px' }} /></td>
                    <td><input type="number" step="any" value={pt.x} onChange={(e) => setPoints((p) => p.map((x, i) => i === idx ? { ...x, x: e.target.value } : x))} className="pill-input" style={{ width: '88px', textAlign: 'center' }} /></td>
                    <td><input type="number" step="any" value={pt.y} onChange={(e) => setPoints((p) => p.map((x, i) => i === idx ? { ...x, y: e.target.value } : x))} className="pill-input" style={{ width: '88px', textAlign: 'center' }} /></td>
                    <td><input type="number" step="any" value={pt.weight} onChange={(e) => setPoints((p) => p.map((x, i) => i === idx ? { ...x, weight: e.target.value } : x))} className="pill-input" style={{ width: '96px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => points.length > 2 && setPoints((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {method === 'BREAK_EVEN' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => beSites.length < 8 && setBeSites((p) => [...p, { site: `SITE ${p.length + 1}`, fixedCost: '', variableCost: '' }])}>+ ADD SITE</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead><tr><th>CANDIDATE SITE</th><th>FIXED COST (FC)</th><th>VARIABLE COST / UNIT (VC)</th><th>DEL</th></tr></thead>
              <tbody>
                {beSites.map((s, idx) => (
                  <tr key={idx}>
                    <td><input type="text" value={s.site} onChange={(e) => setBeSites((p) => p.map((x, i) => i === idx ? { ...x, site: e.target.value } : x))} className="pill-input" style={{ width: '130px' }} /></td>
                    <td><input type="number" step="any" value={s.fixedCost} onChange={(e) => setBeSites((p) => p.map((x, i) => i === idx ? { ...x, fixedCost: e.target.value } : x))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></td>
                    <td><input type="number" step="any" value={s.variableCost} onChange={(e) => setBeSites((p) => p.map((x, i) => i === idx ? { ...x, variableCost: e.target.value } : x))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></td>
                    <td><button type="button" className="row-del-btn" onClick={() => beSites.length > 2 && setBeSites((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {method === 'FACTOR_RATING' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => { if (factors.length >= 6) return; setFactors((p) => [...p, { factor: `FACTOR ${p.length + 1}`, weight: '0.1' }]); setFrSites((p) => p.map((s) => ({ ...s, ratings: [...s.ratings, '75'] }))); }}>+ ADD FACTOR</button>
            <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={() => { if (frSites.length >= 6) return; setFrSites((p) => [...p, { site: `SITE ${p.length + 1}`, ratings: new Array(factors.length).fill('75') }]); }}>+ ADD SITE</button>
          </div>
          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead>
                <tr>
                  <th>FACTOR</th><th>WEIGHT</th>
                  {frSites.map((s, si) => (
                    <th key={si}><input type="text" value={s.site} onChange={(e) => setFrSites((p) => p.map((x, i) => i === si ? { ...x, site: e.target.value } : x))} className="pill-input" style={{ width: '110px', textAlign: 'center' }} /></th>
                  ))}
                  <th>DEL</th>
                </tr>
              </thead>
              <tbody>
                {factors.map((f, fi) => (
                  <tr key={fi}>
                    <td><input type="text" value={f.factor} onChange={(e) => setFactors((p) => p.map((x, i) => i === fi ? { ...x, factor: e.target.value } : x))} className="pill-input" style={{ width: '140px' }} /></td>
                    <td><input type="number" step="any" value={f.weight} onChange={(e) => setFactors((p) => p.map((x, i) => i === fi ? { ...x, weight: e.target.value } : x))} className="pill-input" style={{ width: '74px', textAlign: 'center' }} /></td>
                    {frSites.map((s, si) => (
                      <td key={si}>
                        <input type="number" step="any" value={s.ratings[fi] ?? ''} onChange={(e) => setFrSites((p) => p.map((x, i) => i === si ? { ...x, ratings: x.ratings.map((r, rIdx) => rIdx === fi ? e.target.value : r) } : x))} className="pill-input" style={{ width: '82px', textAlign: 'center' }} />
                      </td>
                    ))}
                    <td><button type="button" className="row-del-btn" onClick={() => { if (factors.length <= 2) return; setFactors((p) => p.filter((_, i) => i !== fi)); setFrSites((p) => p.map((s) => ({ ...s, ratings: s.ratings.filter((_, i) => i !== fi) }))); }}><TrashIcon size={13} /></button></td>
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

export default FacilityLocationSolverPage;
