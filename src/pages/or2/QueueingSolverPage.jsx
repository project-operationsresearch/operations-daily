import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import QueueingResults from '../../components/solver/or2/QueueingResults';
import { solveQueueing } from '../../services/or2/queueingEngine';
import { generateRandomQueueingProblem } from '../../services/or2ProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const normalizeSelectModel = (m) => {
  const up = String(m || 'M/M/1').trim().toUpperCase();
  if (up === 'M/M/C') return 'M/M/S';
  if (up === 'M/M/C/K') return 'M/M/S/K';
  if (up === 'M/E_K/1') return 'M/EK/1';
  if (up === 'G/G/S' || up === 'G/G/1') return 'G/G/C';
  return up;
};

const QueueingSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [model, setModel] = useState('M/M/1');
  const [arrivalRate, setArrivalRate] = useState('4');
  const [serviceRate, setServiceRate] = useState('6');
  const [servers, setServers] = useState('2');
  const [capacity, setCapacity] = useState('5');
  const [serviceStdDev, setServiceStdDev] = useState('0.1');
  const [erlangK, setErlangK] = useState('2');
  const [cvArrival, setCvArrival] = useState('0.8');
  const [cvService, setCvService] = useState('0.6');
  const [serviceCost, setServiceCost] = useState('0');
  const [waitingCost, setWaitingCost] = useState('0');

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('QT', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    const res = solveQueueing(payload);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('QT', {
      title: `QUEUEING THEORY (${res.model})`,
      method: res.model,
      Ls: res.Ls,
      Ws: res.Ws,
      model: payload,
    });
  };

  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchive = isPastDailyDate(location.state.archiveDateKey) ? location.state.archiveDateKey : null;
      verifiedArchiveDateKeyRef.current = validArchive;

      const nextModel = normalizeSelectModel(m.model || 'M/M/1');
      setModel(nextModel);
      if (m.arrivalRate !== undefined) setArrivalRate(String(m.arrivalRate));
      if (m.serviceRate !== undefined) setServiceRate(String(m.serviceRate));
      if (m.servers !== undefined) setServers(String(m.servers));
      if (m.capacity !== undefined && m.capacity !== null) setCapacity(String(m.capacity));
      if (m.serviceStdDev !== undefined && m.serviceStdDev !== null) setServiceStdDev(String(m.serviceStdDev));
      if (m.erlangK !== undefined && m.erlangK !== null) setErlangK(String(m.erlangK));
      if (m.cvArrival !== undefined && m.cvArrival !== null) setCvArrival(String(m.cvArrival));
      if (m.cvService !== undefined && m.cvService !== null) setCvService(String(m.cvService));
      if (m.serviceCost !== undefined) setServiceCost(String(m.serviceCost));
      if (m.waitingCost !== undefined) setWaitingCost(String(m.waitingCost));

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomQueueingProblem(model);
    setArrivalRate(p.arrivalRate);
    setServiceRate(p.serviceRate);
    setServers(p.servers);
    setCapacity(p.capacity);
    if (p.serviceStdDev !== undefined) setServiceStdDev(p.serviceStdDev);
    if (p.erlangK !== undefined) setErlangK(p.erlangK);
    if (p.cvArrival !== undefined) setCvArrival(p.cvArrival);
    if (p.cvService !== undefined) setCvService(p.cvService);
    setServiceCost(p.serviceCost);
    setWaitingCost(p.waitingCost);
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setArrivalRate('');
    setServiceRate('');
    setServers('2');
    setCapacity('5');
    setServiceStdDev('0.1');
    setErlangK('2');
    setCvArrival('0.8');
    setCvService('0.6');
    setServiceCost('0');
    setWaitingCost('0');
  };

  const showServers = model === 'M/M/S' || model === 'M/M/S/K' || model === 'G/G/C';
  const showCapacity = model === 'M/M/1/K' || model === 'M/M/S/K';
  const showStdDev = model === 'M/G/1';
  const showErlangK = model === 'M/EK/1';
  const showCVs = model === 'G/G/C';

  return (
    <OR2SolverPageShell
      title="QUEUEING THEORY SOLVER"
      hasResults={Boolean(results)}
      onClearResults={() => setResults(null)}
      onRandom={handleRandom}
      onReset={handleReset}
      onSolve={() =>
        executeSolve({
          model,
          arrivalRate,
          serviceRate,
          servers: showServers ? servers : 1,
          capacity: showCapacity ? capacity : null,
          ...(showStdDev ? { serviceStdDev } : {}),
          ...(showErlangK ? { erlangK } : {}),
          ...(showCVs ? { cvArrival, cvService } : {}),
          serviceCost,
          waitingCost,
        })
      }
      errorMsg={errorMsg}
      toolbarLeft={
        <label style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.1em' }}>
          QUEUE MODEL:
          <select value={model} onChange={(e) => { setModel(e.target.value); setErrorMsg(null); }} className="pill-select" style={{ marginLeft: '8px' }}>
            <option value="M/M/1">M/M/1 (SINGLE SERVER)</option>
            <option value="M/M/S">M/M/s (MULTI-SERVER)</option>
            <option value="M/M/1/K">M/M/1/K (FINITE CAPACITY)</option>
            <option value="M/M/S/K">M/M/s/K (MULTI + FINITE)</option>
            <option value="M/D/1">M/D/1 (DETERMINISTIC SERVICE)</option>
            <option value="M/G/1">M/G/1 (GENERAL SERVICE · P–K)</option>
            <option value="M/EK/1">M/Eₖ/1 (ERLANG-k SERVICE)</option>
            <option value="G/G/C">G/G/c (GENERAL · KINGMAN APPROX)</option>
          </select>
        </label>
      }
      resultsView={<QueueingResults results={results} onReset={() => setResults(null)} />}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '14px' }}>
        <div className="solver-info-box">
          <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>ARRIVAL RATE (λ)</label>
          <input type="number" step="any" value={arrivalRate} onChange={(e) => setArrivalRate(e.target.value)} className="pill-input" placeholder="e.g. 4" />
        </div>
        <div className="solver-info-box">
          <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>SERVICE RATE PER SERVER (μ)</label>
          <input type="number" step="any" value={serviceRate} onChange={(e) => setServiceRate(e.target.value)} className="pill-input" placeholder="e.g. 6" />
        </div>
        {showServers && (
          <div className="solver-info-box">
            <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>NUMBER OF SERVERS ({showCVs ? 'c' : 's'})</label>
            <input type="number" min="1" max="20" value={servers} onChange={(e) => setServers(e.target.value)} className="pill-input" />
          </div>
        )}
        {showCapacity && (
          <div className="solver-info-box">
            <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>SYSTEM CAPACITY (K)</label>
            <input type="number" min="1" max="50" value={capacity} onChange={(e) => setCapacity(e.target.value)} className="pill-input" />
          </div>
        )}
        {showStdDev && (
          <div className="solver-info-box">
            <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>SERVICE STD. DEV. (σ ≥ 0)</label>
            <input type="number" min="0" step="any" value={serviceStdDev} onChange={(e) => setServiceStdDev(e.target.value)} className="pill-input" placeholder="e.g. 0.1" />
          </div>
        )}
        {showErlangK && (
          <div className="solver-info-box">
            <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>ERLANG SHAPE PARAMETER (k ≥ 1)</label>
            <input type="number" min="1" max="100" step="1" value={erlangK} onChange={(e) => setErlangK(e.target.value)} className="pill-input" placeholder="e.g. 2" />
          </div>
        )}
        {showCVs && (
          <>
            <div className="solver-info-box">
              <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>ARRIVAL COEFF. OF VARIATION (C<sub>a</sub> ≥ 0)</label>
              <input type="number" min="0" step="any" value={cvArrival} onChange={(e) => setCvArrival(e.target.value)} className="pill-input" placeholder="e.g. 0.8" />
            </div>
            <div className="solver-info-box">
              <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>SERVICE COEFF. OF VARIATION (C<sub>s</sub> ≥ 0)</label>
              <input type="number" min="0" step="any" value={cvService} onChange={(e) => setCvService(e.target.value)} className="pill-input" placeholder="e.g. 0.6" />
            </div>
          </>
        )}
        <div className="solver-info-box">
          <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>SERVICE COST / SERVER (C<sub>s</sub>, OPTIONAL)</label>
          <input type="number" min="0" step="any" value={serviceCost} onChange={(e) => setServiceCost(e.target.value)} className="pill-input" />
        </div>
        <div className="solver-info-box">
          <label style={{ fontWeight: 700, fontSize: '0.8rem' }}>WAITING COST / UNIT (C<sub>w</sub>, OPTIONAL)</label>
          <input type="number" min="0" step="any" value={waitingCost} onChange={(e) => setWaitingCost(e.target.value)} className="pill-input" />
        </div>
      </div>
    </OR2SolverPageShell>
  );
};

export default QueueingSolverPage;
