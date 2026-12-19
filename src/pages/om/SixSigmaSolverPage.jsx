import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import SixSigmaResults from '../../components/solver/om/SixSigmaResults';
import {
  SIX_SIGMA_PRESETS,
  buildFactorialDesignMatrix,
  generateRandomSixSigmaProblem,
  solveDoeFactorial,
  solveGageRR,
  solveHypothesisAnova,
} from '../../services/om/sixSigmaEngine';
import { saveSolveRecord } from '../../services/api';

function resizeGageMatrix(prev, ops, parts, trials) {
  return Array.from({ length: ops }, (_, o) =>
    Array.from({ length: parts }, (_, p) =>
      Array.from({ length: trials }, (_, t) => {
        const val = prev?.[o]?.[p]?.[t];
        return val !== undefined && val !== null ? String(val) : '10.00';
      })
    )
  );
}

function resizeDoeResponses(prev, runs, reps) {
  return Array.from({ length: runs }, (_, i) =>
    Array.from({ length: reps }, (_, r) => {
      const val = prev?.[i]?.[r];
      return val !== undefined && val !== null ? String(val) : '70';
    })
  );
}

const SixSigmaSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [mode, setMode] = useState('HYPOTHESIS_ANOVA');

  // 1. Hypothesis / ANOVA state
  const [hypSubMode, setHypSubMode] = useState('ONE_WAY_ANOVA');
  const [alpha, setAlpha] = useState(0.05);
  const [tail, setTail] = useState('TWO_TAILED');
  const [mu0, setMu0] = useState(SIX_SIGMA_PRESETS.ONE_SAMPLE_T.mu0);
  const [sample1Label, setSample1Label] = useState('Line A');
  const [sample2Label, setSample2Label] = useState('Line B');
  const [sample1, setSample1] = useState(SIX_SIGMA_PRESETS.ONE_SAMPLE_T.sample1);
  const [sample2, setSample2] = useState(SIX_SIGMA_PRESETS.TWO_SAMPLE_T.sample2);
  const [groups, setGroups] = useState(() => SIX_SIGMA_PRESETS.ONE_WAY_ANOVA.groups.map((g) => ({ ...g })));

  // 2. Gage R&R state
  const [numOperators, setNumOperators] = useState(SIX_SIGMA_PRESETS.GAGE_RR.numOperators);
  const [numParts, setNumParts] = useState(SIX_SIGMA_PRESETS.GAGE_RR.numParts);
  const [numTrials, setNumTrials] = useState(SIX_SIGMA_PRESETS.GAGE_RR.numTrials);
  const [usl, setUsl] = useState(SIX_SIGMA_PRESETS.GAGE_RR.usl);
  const [lsl, setLsl] = useState(SIX_SIGMA_PRESETS.GAGE_RR.lsl);
  const [operatorNames, setOperatorNames] = useState([...SIX_SIGMA_PRESETS.GAGE_RR.operatorNames]);
  const [measurements, setMeasurements] = useState(() =>
    resizeGageMatrix(SIX_SIGMA_PRESETS.GAGE_RR.measurements, 3, 5, 2)
  );

  // 3. DOE Factorial state
  const [numFactors, setNumFactors] = useState(2);
  const [replicates, setReplicates] = useState(2);
  const [objective, setObjective] = useState('MAXIMIZE');
  const [factorNames, setFactorNames] = useState([...SIX_SIGMA_PRESETS.DOE_2_2.factorNames]);
  const [responses, setResponses] = useState(() =>
    resizeDoeResponses(SIX_SIGMA_PRESETS.DOE_2_2.responses, 4, 2)
  );

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const buildModel = (mOverride = mode) => ({
    mode: mOverride,
    hypSubMode,
    alpha,
    tail,
    mu0,
    sample1Label,
    sample2Label,
    sample1,
    sample2,
    groups,
    numOperators,
    numParts,
    numTrials,
    usl,
    lsl,
    operatorNames,
    measurements,
    numFactors,
    replicates,
    objective,
    factorNames,
    responses,
  });

  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      if (m.mode) setMode(m.mode);
      if (m.hypSubMode) setHypSubMode(m.hypSubMode);
      if (m.alpha !== undefined) setAlpha(Number(m.alpha));
      if (m.tail) setTail(m.tail);
      if (m.mu0 !== undefined) setMu0(String(m.mu0));
      if (m.sample1Label) setSample1Label(m.sample1Label);
      if (m.sample2Label) setSample2Label(m.sample2Label);
      if (m.sample1 !== undefined) setSample1(String(m.sample1));
      if (m.sample2 !== undefined) setSample2(String(m.sample2));
      if (Array.isArray(m.groups)) setGroups(m.groups.map((g) => ({ ...g })));
      if (m.numOperators) setNumOperators(Number(m.numOperators));
      if (m.numParts) setNumParts(Number(m.numParts));
      if (m.numTrials) setNumTrials(Number(m.numTrials));
      if (m.usl !== undefined) setUsl(String(m.usl));
      if (m.lsl !== undefined) setLsl(String(m.lsl));
      if (Array.isArray(m.operatorNames)) setOperatorNames([...m.operatorNames]);
      if (Array.isArray(m.measurements)) {
        setMeasurements(
          resizeGageMatrix(m.measurements, Number(m.numOperators || 3), Number(m.numParts || 5), Number(m.numTrials || 2))
        );
      }
      if (m.numFactors) setNumFactors(Number(m.numFactors) === 3 ? 3 : 2);
      if (m.replicates) setReplicates(Number(m.replicates));
      if (m.objective) setObjective(m.objective);
      if (Array.isArray(m.factorNames)) setFactorNames([...m.factorNames]);
      if (Array.isArray(m.responses)) {
        const nf = Number(m.numFactors) === 3 ? 3 : 2;
        setResponses(resizeDoeResponses(m.responses, nf === 3 ? 8 : 4, Number(m.replicates || 2)));
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const executeSolve = () => {
    setErrorMsg(null);
    setResults(null);
    const payload = buildModel();
    let res;
    if (mode === 'GAGE_RR') {
      res = solveGageRR({ numOperators, numParts, numTrials, usl, lsl, operatorNames, measurements });
    } else if (mode === 'DOE_FACTORIAL') {
      res = solveDoeFactorial({ numFactors, replicates, objective, factorNames, responses });
    } else {
      res = solveHypothesisAnova({
        subMode: hypSubMode,
        alpha,
        tail,
        mu0,
        sample1Label,
        sample2Label,
        sample1,
        sample2,
        groups,
      });
    }
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('SS', {
      title: `SIX SIGMA — ${mode === 'HYPOTHESIS_ANOVA' ? hypSubMode : mode}`,
      method: mode === 'HYPOTHESIS_ANOVA' ? hypSubMode : mode,
      recommendation: res.primaryRecommendation,
      model: payload,
    });
  };

  const handleLoadExample = () => {
    setErrorMsg(null);
    if (mode === 'GAGE_RR') {
      const p = SIX_SIGMA_PRESETS.GAGE_RR;
      setNumOperators(p.numOperators);
      setNumParts(p.numParts);
      setNumTrials(p.numTrials);
      setUsl(p.usl);
      setLsl(p.lsl);
      setOperatorNames([...p.operatorNames]);
      setMeasurements(resizeGageMatrix(p.measurements, p.numOperators, p.numParts, p.numTrials));
    } else if (mode === 'DOE_FACTORIAL') {
      const p = numFactors === 3 ? SIX_SIGMA_PRESETS.DOE_2_3 : SIX_SIGMA_PRESETS.DOE_2_2;
      setReplicates(p.replicates);
      setObjective(p.objective);
      setFactorNames([...p.factorNames]);
      setResponses(resizeDoeResponses(p.responses, p.numFactors === 3 ? 8 : 4, p.replicates));
    } else if (hypSubMode === 'ONE_SAMPLE_T') {
      const p = SIX_SIGMA_PRESETS.ONE_SAMPLE_T;
      setMu0(p.mu0);
      setSample1(p.sample1);
      setTail(p.tail);
      setAlpha(p.alpha);
    } else if (hypSubMode === 'TWO_SAMPLE_T') {
      const p = SIX_SIGMA_PRESETS.TWO_SAMPLE_T;
      setSample1Label(p.sample1Label);
      setSample2Label(p.sample2Label);
      setSample1(p.sample1);
      setSample2(p.sample2);
      setTail(p.tail);
      setAlpha(p.alpha);
    } else {
      const p = SIX_SIGMA_PRESETS.ONE_WAY_ANOVA;
      setGroups(p.groups.map((g) => ({ ...g })));
      setAlpha(p.alpha);
    }
  };

  const handleRandom = () => {
    setErrorMsg(null);
    const p = generateRandomSixSigmaProblem(mode, hypSubMode);
    if (mode === 'GAGE_RR') {
      setNumOperators(p.numOperators);
      setNumParts(p.numParts);
      setNumTrials(p.numTrials);
      setMeasurements(resizeGageMatrix(p.measurements, p.numOperators, p.numParts, p.numTrials));
    } else if (mode === 'DOE_FACTORIAL') {
      setNumFactors(2);
      setReplicates(2);
      setFactorNames([...p.factorNames]);
      setResponses(resizeDoeResponses(p.responses, 4, 2));
    } else if (hypSubMode === 'ONE_SAMPLE_T') {
      setSample1(p.sample1);
    } else if (hypSubMode === 'TWO_SAMPLE_T') {
      setSample1(p.sample1);
      setSample2(p.sample2);
    } else {
      setGroups(p.groups.map((g) => ({ ...g })));
    }
  };

  const designRows = buildFactorialDesignMatrix(numFactors);

  return (
    <OR2SolverPageShell
      title="SIX SIGMA STATISTICS & DOE SOLVER"
      hasResults={Boolean(results)}
      onClearResults={() => setResults(null)}
      onRandom={handleRandom}
      onReset={handleLoadExample}
      onSolve={executeSolve}
      errorMsg={errorMsg}
      toolbarLeft={
        <>
          <label style={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.07em' }}>
            MODE:
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setErrorMsg(null);
              }}
              className="pill-select"
              style={{ marginLeft: '6px' }}
            >
              <option value="HYPOTHESIS_ANOVA">HYPOTHESIS TESTING &amp; ANOVA</option>
              <option value="GAGE_RR">GAGE R&amp;R (MSA)</option>
              <option value="DOE_FACTORIAL">2-LEVEL FACTORIAL DOE</option>
            </select>
          </label>
          <button type="button" onClick={handleLoadExample} className="pill-button" style={{ fontSize: '0.76rem', padding: '5px 12px' }}>
            LOAD EXAMPLE
          </button>
        </>
      }
      resultsView={<SixSigmaResults results={results} onReset={() => setResults(null)} />}
    >
      {mode === 'HYPOTHESIS_ANOVA' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <select value={hypSubMode} onChange={(e) => setHypSubMode(e.target.value)} className="pill-select">
              <option value="ONE_SAMPLE_T">1-SAMPLE t-TEST</option>
              <option value="TWO_SAMPLE_T">2-SAMPLE WELCH t-TEST</option>
              <option value="ONE_WAY_ANOVA">ONE-WAY ANOVA (3–6 GROUPS)</option>
            </select>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              α:
              <select value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} className="pill-select" style={{ marginLeft: '6px' }}>
                <option value={0.10}>0.10</option>
                <option value={0.05}>0.05</option>
                <option value={0.01}>0.01</option>
              </select>
            </label>
            {hypSubMode !== 'ONE_WAY_ANOVA' && (
              <select value={tail} onChange={(e) => setTail(e.target.value)} className="pill-select">
                <option value="TWO_TAILED">TWO-TAILED (≠)</option>
                <option value="RIGHT_TAILED">RIGHT-TAILED (&gt;)</option>
                <option value="LEFT_TAILED">LEFT-TAILED (&lt;)</option>
              </select>
            )}
          </div>

          {hypSubMode === 'ONE_SAMPLE_T' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                HYPOTHESIZED MEAN (μ₀):
                <input type="number" step="any" value={mu0} onChange={(e) => setMu0(e.target.value)} className="pill-input" style={{ width: '120px', marginLeft: '8px' }} />
              </label>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                SAMPLE OBSERVATIONS (comma or space separated):
                <textarea rows={3} value={sample1} onChange={(e) => setSample1(e.target.value)} className="pill-input" style={{ width: '100%', padding: '8px' }} />
              </label>
            </div>
          )}

          {hypSubMode === 'TWO_SAMPLE_T' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <input type="text" value={sample1Label} onChange={(e) => setSample1Label(e.target.value)} className="pill-input" />
                <textarea rows={3} value={sample1} onChange={(e) => setSample1(e.target.value)} className="pill-input" style={{ width: '100%', padding: '8px' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <input type="text" value={sample2Label} onChange={(e) => setSample2Label(e.target.value)} className="pill-input" />
                <textarea rows={3} value={sample2} onChange={(e) => setSample2(e.target.value)} className="pill-input" style={{ width: '100%', padding: '8px' }} />
              </div>
            </div>
          )}

          {hypSubMode === 'ONE_WAY_ANOVA' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>GROUPS ({groups.length}/6):</span>
                {groups.length < 6 && (
                  <button
                    type="button"
                    className="counter-btn"
                    onClick={() => setGroups((p) => [...p, { label: `Group ${p.length + 1}`, values: '310, 315, 312, 314' }])}
                  >
                    +
                  </button>
                )}
                {groups.length > 3 && (
                  <button type="button" className="counter-btn" onClick={() => setGroups((p) => p.slice(0, -1))}>
                    -
                  </button>
                )}
              </div>
              {groups.map((g, idx) => (
                <div key={idx} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={g.label}
                    onChange={(e) => setGroups((p) => p.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)))}
                    className="pill-input"
                    style={{ width: '140px' }}
                  />
                  <input
                    type="text"
                    value={g.values}
                    onChange={(e) => setGroups((p) => p.map((it, i) => (i === idx ? { ...it, values: e.target.value } : it)))}
                    className="pill-input"
                    style={{ flex: '1 1 240px' }}
                    placeholder="Comma-separated numbers"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'GAGE_RR' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              OPS:
              <select
                value={numOperators}
                onChange={(e) => {
                  const ops = Number(e.target.value);
                  setNumOperators(ops);
                  setOperatorNames((p) => Array.from({ length: ops }, (_, i) => p[i] || `Op ${String.fromCharCode(65 + i)}`));
                  setMeasurements((p) => resizeGageMatrix(p, ops, numParts, numTrials));
                }}
                className="pill-select"
                style={{ marginLeft: '6px' }}
              >
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
            </label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              PARTS:
              <select
                value={numParts}
                onChange={(e) => {
                  const parts = Number(e.target.value);
                  setNumParts(parts);
                  setMeasurements((p) => resizeGageMatrix(p, numOperators, parts, numTrials));
                }}
                className="pill-select"
                style={{ marginLeft: '6px' }}
              >
                {[3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              TRIALS:
              <select
                value={numTrials}
                onChange={(e) => {
                  const tr = Number(e.target.value);
                  setNumTrials(tr);
                  setMeasurements((p) => resizeGageMatrix(p, numOperators, numParts, tr));
                }}
                className="pill-select"
                style={{ marginLeft: '6px' }}
              >
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
            </label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              LSL (opt):
              <input type="number" step="any" value={lsl} onChange={(e) => setLsl(e.target.value)} className="pill-input" style={{ width: '80px', marginLeft: '6px' }} />
            </label>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              USL (opt):
              <input type="number" step="any" value={usl} onChange={(e) => setUsl(e.target.value)} className="pill-input" style={{ width: '80px', marginLeft: '6px' }} />
            </label>
          </div>

          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead>
                <tr>
                  <th>PART</th>
                  {Array.from({ length: numOperators }).map((_, o) =>
                    Array.from({ length: numTrials }).map((__, t) => (
                      <th key={`${o}-${t}`} style={{ fontSize: '0.72rem' }}>
                        {operatorNames[o] || `Op ${o + 1}`} T{t + 1}
                      </th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: numParts }).map((_, p) => (
                  <tr key={p}>
                    <td style={{ fontWeight: 700 }}>P{p + 1}</td>
                    {Array.from({ length: numOperators }).map((__, o) =>
                      Array.from({ length: numTrials }).map((___, t) => (
                        <td key={`${o}-${p}-${t}`}>
                          <input
                            type="number"
                            step="any"
                            value={measurements[o]?.[p]?.[t] ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMeasurements((prev) =>
                                prev.map((opArr, oi) =>
                                  oi === o
                                    ? opArr.map((ptArr, pi) =>
                                        pi === p ? ptArr.map((tv, ti) => (ti === t ? val : tv)) : ptArr
                                      )
                                    : opArr
                                )
                              );
                            }}
                            className="pill-input"
                            style={{ width: '68px', textAlign: 'center', fontSize: '0.76rem', padding: '3px 4px' }}
                          />
                        </td>
                      ))
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'DOE_FACTORIAL' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
            <select
              value={numFactors}
              onChange={(e) => {
                const nf = Number(e.target.value);
                setNumFactors(nf);
                setFactorNames((prev) =>
                  nf === 3 ? [prev[0] || 'Temp', prev[1] || 'Speed', prev[2] || 'Cure Time'] : [prev[0] || 'Temp', prev[1] || 'Pressure']
                );
                setResponses((prev) => resizeDoeResponses(prev, nf === 3 ? 8 : 4, replicates));
              }}
              className="pill-select"
            >
              <option value={2}>2² DESIGN (4 RUNS)</option>
              <option value={3}>2³ DESIGN (8 RUNS)</option>
            </select>
            <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              REPLICATES:
              <select
                value={replicates}
                onChange={(e) => {
                  const reps = Number(e.target.value);
                  setReplicates(reps);
                  setResponses((prev) => resizeDoeResponses(prev, numFactors === 3 ? 8 : 4, reps));
                }}
                className="pill-select"
                style={{ marginLeft: '6px' }}
              >
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
            </label>
            <select value={objective} onChange={(e) => setObjective(e.target.value)} className="pill-select">
              <option value="MAXIMIZE">MAXIMIZE RESPONSE</option>
              <option value="MINIMIZE">MINIMIZE RESPONSE</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {Array.from({ length: numFactors }).map((_, idx) => (
              <label key={idx} style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                {String.fromCharCode(65 + idx)}:
                <input
                  type="text"
                  value={factorNames[idx] || ''}
                  onChange={(e) => setFactorNames((p) => p.map((n, i) => (i === idx ? e.target.value : n)))}
                  className="pill-input"
                  style={{ width: '130px', marginLeft: '6px' }}
                />
              </label>
            ))}
          </div>

          <div className="solver-table-wrapper">
            <table className="solver-table-full">
              <thead>
                <tr>
                  <th>RUN</th>
                  <th>CODE</th>
                  <th>{factorNames[0] || 'A'}</th>
                  <th>{factorNames[1] || 'B'}</th>
                  {numFactors === 3 && <th>{factorNames[2] || 'C'}</th>}
                  {Array.from({ length: replicates }).map((_, r) => (
                    <th key={r}>REP {r + 1}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {designRows.map((d, idx) => (
                  <tr key={d.run}>
                    <td>{d.run}</td>
                    <td style={{ fontWeight: 700 }}>{d.label}</td>
                    <td>{d.A > 0 ? '+1' : '-1'}</td>
                    <td>{d.B > 0 ? '+1' : '-1'}</td>
                    {numFactors === 3 && <td>{d.C > 0 ? '+1' : '-1'}</td>}
                    {Array.from({ length: replicates }).map((_, r) => (
                      <td key={r}>
                        <input
                          type="number"
                          step="any"
                          value={responses[idx]?.[r] ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setResponses((prev) =>
                              prev.map((row, ri) =>
                                ri === idx ? row.map((c, ci) => (ci === r ? val : c)) : row
                              )
                            );
                          }}
                          className="pill-input"
                          style={{ width: '78px', textAlign: 'center', fontSize: '0.8rem', padding: '3px 5px' }}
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

export default SixSigmaSolverPage;
