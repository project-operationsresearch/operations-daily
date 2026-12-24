import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import NonlinearProgrammingResults from '../../components/solver/or2/NonlinearProgrammingResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import {
  solveParabolic1D,
  solveParabolic2DKKT,
  solveLagrangeQuadratic,
  solveGoldenSection,
} from '../../services/or2/nonlinearProgrammingEngine';
import { generateRandomNLPProblem } from '../../services/or2ProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_NLP = (() => {
  const candidate = generateRandomNLPProblem('PARABOLIC_2D_KKT');
  const todayKey = new Date().toISOString().slice(0, 10);
  if (checkMatchesCurrentDailyProblem('NLP', candidate, todayKey)?.isMatch) {
    return { ...candidate, d: String(Number(candidate.d) + 3), e: String(Number(candidate.e) + 2) };
  }
  return candidate;
})();

const NonlinearProgrammingSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [method, setMethod] = useState('PARABOLIC_2D_KKT');
  const [isMax, setIsMax] = useState(true);

  // Quadratic / Parabolic parameters
  const [a, setA] = useState(DEFAULT_NLP.a);
  const [b, setB] = useState(DEFAULT_NLP.b);
  const [c, setC] = useState(DEFAULT_NLP.c);
  const [d, setD] = useState(DEFAULT_NLP.d);
  const [eCoeff, setECoeff] = useState(DEFAULT_NLP.e);
  const [k, setK] = useState(DEFAULT_NLP.k);
  const [nonNegative, setNonNegative] = useState(true);
  const [constraints, setConstraints] = useState(DEFAULT_NLP.constraints);

  // Bounds / Golden Section / Lagrange
  const [lowerBound, setLowerBound] = useState('0');
  const [upperBound, setUpperBound] = useState('5');
  const [tolerance, setTolerance] = useState('0.01');
  const [coeffs, setCoeffs] = useState(['0', '-1', '6', '2']); // c3, c2, c1, c0
  const [pEq, setPEq] = useState('1');
  const [qEq, setQEq] = useState('1');
  const [rEq, setREq] = useState('6');

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const buildModel = (mOverride = method) => ({
    method: mOverride,
    isMax,
    a,
    b,
    c,
    d,
    e: eCoeff,
    k,
    nonNegative,
    constraints,
    lowerBound,
    upperBound,
    tolerance,
    coeffs,
    p: pEq,
    q: qEq,
    r: rEq,
  });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('NLP', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    let res;
    if (payload.method === 'PARABOLIC_1D') {
      res = solveParabolic1D(payload);
    } else if (payload.method === 'LAGRANGE') {
      res = solveLagrangeQuadratic(payload);
    } else if (payload.method === 'GOLDEN_SECTION') {
      res = solveGoldenSection(payload);
    } else {
      res = solveParabolic2DKKT(payload);
    }

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('NLP', {
      title: `NONLINEAR PROGRAMMING (${payload.method})`,
      method: payload.method,
      optimalZ: res.optimalZ,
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
      if (m.isMax !== undefined) setIsMax(Boolean(m.isMax));
      if (m.a !== undefined) setA(String(m.a));
      if (m.b !== undefined) setB(String(m.b));
      if (m.c !== undefined) setC(String(m.c));
      if (m.d !== undefined) setD(String(m.d));
      if (m.e !== undefined) setECoeff(String(m.e));
      if (m.k !== undefined) setK(String(m.k));
      if (m.nonNegative !== undefined) setNonNegative(Boolean(m.nonNegative));
      if (Array.isArray(m.constraints)) setConstraints(m.constraints);
      if (m.lowerBound !== undefined) setLowerBound(String(m.lowerBound));
      if (m.upperBound !== undefined) setUpperBound(String(m.upperBound));
      if (m.tolerance !== undefined) setTolerance(String(m.tolerance));
      if (Array.isArray(m.coeffs)) setCoeffs(m.coeffs.map(String));
      if (m.p !== undefined) setPEq(String(m.p));
      if (m.q !== undefined) setQEq(String(m.q));
      if (m.r !== undefined) setREq(String(m.r));

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const pr = generateRandomNLPProblem(method);
    setIsMax(Boolean(pr.isMax));
    if (pr.a !== undefined) setA(pr.a);
    if (pr.b !== undefined) setB(pr.b);
    if (pr.c !== undefined) setC(pr.c);
    if (pr.d !== undefined) setD(pr.d);
    if (pr.e !== undefined) setECoeff(pr.e);
    if (pr.k !== undefined) setK(pr.k);
    if (pr.constraints) setConstraints(pr.constraints);
    if (pr.lowerBound !== undefined) setLowerBound(pr.lowerBound);
    if (pr.upperBound !== undefined) setUpperBound(pr.upperBound);
    if (pr.tolerance !== undefined) setTolerance(pr.tolerance);
    if (pr.coeffs) setCoeffs(pr.coeffs);
    if (pr.p !== undefined) setPEq(pr.p);
    if (pr.q !== undefined) setQEq(pr.q);
    if (pr.r !== undefined) setREq(pr.r);
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
  };

  return (
    <OR2SolverPageShell
      title="NONLINEAR & PARABOLIC PROGRAMMING"
      hasResults={Boolean(results)}
      onClearResults={() => setResults(null)}
      onRandom={handleRandom}
      onReset={handleReset}
      onSolve={() => executeSolve(buildModel())}
      errorMsg={errorMsg}
      toolbarLeft={
        <>
          <select value={method} onChange={(e) => { setMethod(e.target.value); setErrorMsg(null); }} className="pill-select">
            <option value="PARABOLIC_2D_KKT">2D PARABOLIC / QUADRATIC (KKT)</option>
            <option value="PARABOLIC_1D">1D PARABOLIC (f(x) = ax² + bx + c)</option>
            <option value="LAGRANGE">LAGRANGE MULTIPLIERS (px₁ + qx₂ = r)</option>
            <option value="GOLDEN_SECTION">1D GOLDEN-SECTION SEARCH</option>
          </select>
          <select value={isMax ? 'MAX' : 'MIN'} onChange={(e) => setIsMax(e.target.value === 'MAX')} className="pill-select">
            <option value="MAX">MAXIMIZE</option>
            <option value="MIN">MINIMIZE</option>
          </select>
        </>
      }
      resultsView={<NonlinearProgrammingResults results={results} onReset={() => setResults(null)} />}
    >
      {method === 'PARABOLIC_1D' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="solver-info-box">f(x) = a·x² + b·x + c</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '12px' }}>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>a (x²)</label><input type="text" value={a} onChange={(e) => setA(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>b (x)</label><input type="text" value={b} onChange={(e) => setB(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>c (CONST)</label><input type="text" value={c} onChange={(e) => setC(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>LOWER BOUND (OPT)</label><input type="text" value={lowerBound} onChange={(e) => setLowerBound(e.target.value)} className="pill-input" placeholder="-∞" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.78rem' }}>UPPER BOUND (OPT)</label><input type="text" value={upperBound} onChange={(e) => setUpperBound(e.target.value)} className="pill-input" placeholder="+∞" /></div>
          </div>
        </div>
      )}

      {(method === 'PARABOLIC_2D_KKT' || method === 'LAGRANGE') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="solver-info-box">f(x₁, x₂) = a·x₁² + b·x₂² + c·x₁x₂ + d·x₁ + e·x₂ + k</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 135px), 1fr))', gap: '10px' }}>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.76rem' }}>a (x₁²)</label><input type="text" value={a} onChange={(e) => setA(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.76rem' }}>b (x₂²)</label><input type="text" value={b} onChange={(e) => setB(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.76rem' }}>c (x₁x₂)</label><input type="text" value={c} onChange={(e) => setC(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.76rem' }}>d (x₁)</label><input type="text" value={d} onChange={(e) => setD(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.76rem' }}>e (x₂)</label><input type="text" value={eCoeff} onChange={(e) => setECoeff(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.76rem' }}>k (CONST)</label><input type="text" value={k} onChange={(e) => setK(e.target.value)} className="pill-input" /></div>
          </div>

          {method === 'LAGRANGE' ? (
            <div className="solver-info-box">
              <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>EQUALITY CONSTRAINT: p·x₁ + q·x₂ = r</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                <input type="text" value={pEq} onChange={(e) => setPEq(e.target.value)} className="pill-input" style={{ width: '74px', textAlign: 'center' }} /> <span>x₁ +</span>
                <input type="text" value={qEq} onChange={(e) => setQEq(e.target.value)} className="pill-input" style={{ width: '74px', textAlign: 'center' }} /> <span>x₂ =</span>
                <input type="text" value={rEq} onChange={(e) => setREq(e.target.value)} className="pill-input" style={{ width: '74px', textAlign: 'center' }} />
              </div>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: 700 }}>
                  <input type="checkbox" checked={nonNegative} onChange={(e) => setNonNegative(e.target.checked)} />
                  ENFORCE x₁, x₂ ≥ 0
                </label>
                <button
                  type="button"
                  className="pill-button"
                  style={{ fontSize: '0.78rem', padding: '5px 12px' }}
                  onClick={() => constraints.length < 5 && setConstraints((p) => [...p, { coefficients: ['1', '1'], relation: '<=', rhs: '4' }])}
                >
                  + ADD CONSTRAINT
                </button>
              </div>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>x₁ COEFF</th><th>x₂ COEFF</th><th>REL</th><th>RHS</th><th>DEL</th></tr></thead>
                  <tbody>
                    {constraints.map((con, idx) => (
                      <tr key={idx}>
                        <td><input type="text" value={con.coefficients[0]} onChange={(e) => setConstraints((p) => p.map((x, i) => i === idx ? { ...x, coefficients: [e.target.value, x.coefficients[1]] } : x))} className="pill-input" style={{ width: '75px', textAlign: 'center' }} /></td>
                        <td><input type="text" value={con.coefficients[1]} onChange={(e) => setConstraints((p) => p.map((x, i) => i === idx ? { ...x, coefficients: [x.coefficients[0], e.target.value] } : x))} className="pill-input" style={{ width: '75px', textAlign: 'center' }} /></td>
                        <td>
                          <select value={con.relation} onChange={(e) => setConstraints((p) => p.map((x, i) => i === idx ? { ...x, relation: e.target.value } : x))} className="pill-select">
                            <option value="<=">≤</option>
                            <option value=">=">≥</option>
                            <option value="=">=</option>
                          </select>
                        </td>
                        <td><input type="text" value={con.rhs} onChange={(e) => setConstraints((p) => p.map((x, i) => i === idx ? { ...x, rhs: e.target.value } : x))} className="pill-input" style={{ width: '75px', textAlign: 'center' }} /></td>
                        <td><button type="button" className="row-del-btn" onClick={() => setConstraints((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {method === 'GOLDEN_SECTION' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="solver-info-box">f(x) = c₃x³ + c₂x² + c₁x + c₀ on [a, b]</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '10px' }}>
            {['c₃ (x³)', 'c₂ (x²)', 'c₁ (x)', 'c₀ (const)'].map((lbl, idx) => (
              <div key={lbl} className="solver-info-box">
                <label style={{ fontWeight: 700, fontSize: '0.76rem' }}>{lbl}</label>
                <input type="number" step="any" value={coeffs[idx]} onChange={(e) => setCoeffs((p) => p.map((v, i) => i === idx ? e.target.value : v))} className="pill-input" />
              </div>
            ))}
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.76rem' }}>LOWER (a)</label><input type="number" step="any" value={lowerBound} onChange={(e) => setLowerBound(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.76rem' }}>UPPER (b)</label><input type="number" step="any" value={upperBound} onChange={(e) => setUpperBound(e.target.value)} className="pill-input" /></div>
            <div className="solver-info-box"><label style={{ fontWeight: 700, fontSize: '0.76rem' }}>TOLERANCE (ε)</label><input type="number" step="0.001" value={tolerance} onChange={(e) => setTolerance(e.target.value)} className="pill-input" /></div>
          </div>
        </div>
      )}
    </OR2SolverPageShell>
  );
};

export default NonlinearProgrammingSolverPage;
