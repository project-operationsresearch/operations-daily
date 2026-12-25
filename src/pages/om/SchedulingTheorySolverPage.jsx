import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import OR2SolverPageShell from '../../components/solver/or2/OR2SolverPageShell';
import SchedulingTheoryResults from '../../components/solver/om/SchedulingTheoryResults';
import { TrashIcon } from '../../components/common/RetroIcons';
import {
  solveSingleMachine,
  solveFlowShopJohnson,
  solveParallelMachinesLPT,
} from '../../services/om/schedulingTheoryEngine';
import { generateRandomSchedulingTheoryProblem } from '../../services/omProblemGenerators';
import { saveSolveRecord } from '../../services/api';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';

const DEFAULT_SM = generateRandomSchedulingTheoryProblem('SINGLE_MACHINE');
const DEFAULT_FS = generateRandomSchedulingTheoryProblem('FLOW_SHOP');
const DEFAULT_PM = generateRandomSchedulingTheoryProblem('PARALLEL_MACHINES');

const SchedulingTheorySolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  const [method, setMethod] = useState('SINGLE_MACHINE');
  const [rule, setRule] = useState('SPT');
  const [singleJobs, setSingleJobs] = useState(DEFAULT_SM.singleJobs);

  const [numMachines, setNumMachines] = useState(2);
  const [flowJobs, setFlowJobs] = useState(DEFAULT_FS.flowJobs);

  const [parallelMachines, setParallelMachines] = useState(2);
  const [parallelJobs, setParallelJobs] = useState(DEFAULT_PM.parallelJobs);

  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [limitModal, setLimitModal] = useState({ isOpen: false });

  const buildModel = (mOverride = method) => ({
    method: mOverride,
    rule,
    singleJobs,
    numMachines,
    flowJobs,
    parallelMachines,
    parallelJobs,
  });

  const executeSolve = (payload, archiveDateKey = verifiedArchiveDateKeyRef.current) => {
    setErrorMsg(null);
    setResults(null);

    const lockout = checkMatchesCurrentDailyProblem('ST', payload, { verifiedArchiveDateKey: archiveDateKey });
    if (lockout.isMatch) {
      setErrorMsg(lockout.message);
      return;
    }

    let res;
    if (payload.method === 'FLOW_SHOP') {
      res = solveFlowShopJohnson({ jobs: payload.flowJobs, numMachines: payload.numMachines });
    } else if (payload.method === 'PARALLEL_MACHINES') {
      res = solveParallelMachinesLPT({ jobs: payload.parallelJobs, numMachines: payload.parallelMachines });
    } else {
      res = solveSingleMachine({ jobs: payload.singleJobs, rule: payload.rule });
    }

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('ST', {
      title: `SCHEDULING THEORY (${res.method})`,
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
      if (m.rule) setRule(m.rule);
      if (Array.isArray(m.singleJobs)) setSingleJobs(m.singleJobs);
      if (m.numMachines) setNumMachines(Number(m.numMachines));
      if (Array.isArray(m.flowJobs)) setFlowJobs(m.flowJobs);
      if (m.parallelMachines) setParallelMachines(Number(m.parallelMachines));
      if (Array.isArray(m.parallelJobs)) setParallelJobs(m.parallelJobs);

      if (shouldAutoRun && validArchive) {
        executeSolve(m, validArchive);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRandom = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    const p = generateRandomSchedulingTheoryProblem(method);
    if (method === 'FLOW_SHOP') {
      setFlowJobs(p.flowJobs);
    } else if (method === 'PARALLEL_MACHINES') {
      setParallelJobs(p.parallelJobs);
    } else {
      setSingleJobs(p.singleJobs);
    }
  };

  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    if (method === 'FLOW_SHOP') {
      setFlowJobs([{ job: 'J1', m1: '', m2: '', m3: '' }, { job: 'J2', m1: '', m2: '', m3: '' }]);
    } else if (method === 'PARALLEL_MACHINES') {
      setParallelJobs([{ job: 'J1', processingTime: '' }, { job: 'J2', processingTime: '' }]);
    } else {
      setSingleJobs([{ job: 'J1', processingTime: '', dueDate: '', weight: '1' }, { job: 'J2', processingTime: '', dueDate: '', weight: '1' }]);
    }
  };

  const addJob = () => {
    const list = method === 'FLOW_SHOP' ? flowJobs : method === 'PARALLEL_MACHINES' ? parallelJobs : singleJobs;
    if (list.length >= 12) {
      setLimitModal({ isOpen: true, title: 'JOB CAPACITY REACHED', actionType: 'JOBS', limitType: 'MAX', currentValue: list.length, boundaryValue: 12, message: 'Maximum 12 jobs supported.', explanation: 'Keeps Gantt/sequence tables responsive across devices.' });
      return;
    }
    const nextName = `J${list.length + 1}`;
    if (method === 'FLOW_SHOP') setFlowJobs((p) => [...p, { job: nextName, m1: '', m2: '', m3: '' }]);
    else if (method === 'PARALLEL_MACHINES') setParallelJobs((p) => [...p, { job: nextName, processingTime: '' }]);
    else setSingleJobs((p) => [...p, { job: nextName, processingTime: '', dueDate: '', weight: '1' }]);
  };

  return (
    <OR2SolverPageShell
      title="SCHEDULING THEORY SOLVER"
      backTo="/solver"
      backLabel="RETURN TO SOLVER SELECTION"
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
          <select value={method} onChange={(e) => { setMethod(e.target.value); setErrorMsg(null); }} className="pill-select">
            <option value="SINGLE_MACHINE">SINGLE-MACHINE SEQUENCING</option>
            <option value="FLOW_SHOP">FLOW SHOP (JOHNSON&apos;S RULE)</option>
            <option value="PARALLEL_MACHINES">PARALLEL MACHINES (LPT)</option>
          </select>
          {method === 'SINGLE_MACHINE' && (
            <select value={rule} onChange={(e) => setRule(e.target.value)} className="pill-select">
              <option value="SPT">SPT (MIN MEAN FLOW)</option>
              <option value="EDD">EDD (MIN Lₘₐₓ)</option>
              <option value="WSPT">WSPT (WEIGHTED FLOW)</option>
              <option value="MOORE_HODGSON">MOORE–HODGSON (MIN TARDY)</option>
              <option value="LPT">LPT (LONGEST PROCESSING TIME)</option>
              <option value="LDD">LDD (LATEST DUE DATE)</option>
              <option value="FIFO">FIFO / FCFS (ARRIVAL ORDER)</option>
              <option value="LIFO">LIFO (REVERSE ARRIVAL ORDER)</option>
              <option value="CR">CR (CRITICAL RATIO)</option>
            </select>
          )}
          {method === 'FLOW_SHOP' && (
            <select value={numMachines} onChange={(e) => setNumMachines(Number(e.target.value))} className="pill-select">
              <option value={2}>2 MACHINES (F₂ || Cₘₐₓ)</option>
              <option value={3}>3 MACHINES (F₃ || Cₘₐₓ)</option>
            </select>
          )}
          {method === 'PARALLEL_MACHINES' && (
            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              MACHINES (m):
              <input type="number" min="2" max="8" value={parallelMachines} onChange={(e) => setParallelMachines(Number(e.target.value))} className="pill-input" style={{ width: '68px', marginLeft: '6px', textAlign: 'center' }} />
            </label>
          )}
          <button type="button" className="pill-button" style={{ fontSize: '0.78rem', padding: '5px 12px' }} onClick={addJob}>
            + ADD JOB
          </button>
        </>
      }
      resultsView={<SchedulingTheoryResults results={results} onReset={() => setResults(null)} />}
    >
      {method === 'SINGLE_MACHINE' && (
        <div className="solver-table-wrapper">
          <table className="solver-table-full">
            <thead><tr><th>JOB ID</th><th>PROCESSING TIME (pⱼ)</th><th>DUE DATE (dⱼ)</th><th>WEIGHT (wⱼ)</th><th>DEL</th></tr></thead>
            <tbody>
              {singleJobs.map((j, idx) => (
                <tr key={idx}>
                  <td><input type="text" value={j.job} onChange={(e) => setSingleJobs((p) => p.map((x, i) => i === idx ? { ...x, job: e.target.value } : x))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                  <td><input type="number" step="any" value={j.processingTime} onChange={(e) => setSingleJobs((p) => p.map((x, i) => i === idx ? { ...x, processingTime: e.target.value } : x))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>
                  <td><input type="number" step="any" value={j.dueDate} onChange={(e) => setSingleJobs((p) => p.map((x, i) => i === idx ? { ...x, dueDate: e.target.value } : x))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>
                  <td><input type="number" step="any" value={j.weight} onChange={(e) => setSingleJobs((p) => p.map((x, i) => i === idx ? { ...x, weight: e.target.value } : x))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                  <td><button type="button" className="row-del-btn" onClick={() => singleJobs.length > 2 && setSingleJobs((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {method === 'FLOW_SHOP' && (
        <div className="solver-table-wrapper">
          <table className="solver-table-full">
            <thead><tr><th>JOB ID</th><th>MACHINE 1 (p₁)</th><th>MACHINE 2 (p₂)</th>{numMachines === 3 && <th>MACHINE 3 (p₃)</th>}<th>DEL</th></tr></thead>
            <tbody>
              {flowJobs.map((j, idx) => (
                <tr key={idx}>
                  <td><input type="text" value={j.job} onChange={(e) => setFlowJobs((p) => p.map((x, i) => i === idx ? { ...x, job: e.target.value } : x))} className="pill-input" style={{ width: '80px', textAlign: 'center' }} /></td>
                  <td><input type="number" step="any" value={j.m1} onChange={(e) => setFlowJobs((p) => p.map((x, i) => i === idx ? { ...x, m1: e.target.value } : x))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>
                  <td><input type="number" step="any" value={j.m2} onChange={(e) => setFlowJobs((p) => p.map((x, i) => i === idx ? { ...x, m2: e.target.value } : x))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>
                  {numMachines === 3 && <td><input type="number" step="any" value={j.m3} onChange={(e) => setFlowJobs((p) => p.map((x, i) => i === idx ? { ...x, m3: e.target.value } : x))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>}
                  <td><button type="button" className="row-del-btn" onClick={() => flowJobs.length > 2 && setFlowJobs((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {method === 'PARALLEL_MACHINES' && (
        <div className="solver-table-wrapper">
          <table className="solver-table-full">
            <thead><tr><th>JOB ID</th><th>PROCESSING TIME (pⱼ)</th><th>DEL</th></tr></thead>
            <tbody>
              {parallelJobs.map((j, idx) => (
                <tr key={idx}>
                  <td><input type="text" value={j.job} onChange={(e) => setParallelJobs((p) => p.map((x, i) => i === idx ? { ...x, job: e.target.value } : x))} className="pill-input" style={{ width: '90px', textAlign: 'center' }} /></td>
                  <td><input type="number" step="any" value={j.processingTime} onChange={(e) => setParallelJobs((p) => p.map((x, i) => i === idx ? { ...x, processingTime: e.target.value } : x))} className="pill-input" style={{ width: '100px', textAlign: 'center' }} /></td>
                  <td><button type="button" className="row-del-btn" onClick={() => parallelJobs.length > 2 && setParallelJobs((p) => p.filter((_, i) => i !== idx))}><TrashIcon size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </OR2SolverPageShell>
  );
};

export default SchedulingTheorySolverPage;
