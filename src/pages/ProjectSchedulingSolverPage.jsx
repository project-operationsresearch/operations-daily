import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ActionLimitModal from '../components/common/ActionLimitModal';
import { TrashIcon } from '../components/common/RetroIcons';
import { solveScheduling, solveProjectCrashing } from '../services/specialSolversEngine';
import { saveSolveRecord } from '../services/api';
import { generateRandomProjectSchedulingProblem, generateRandomProjectCrashingProblem } from '../services/problemGenerators';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../services/dailyChallengesService';
import ProjectSchedulingResults from '../components/solver/ProjectSchedulingResults';

const ProjectSchedulingSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);
  const [method, setMethod] = useState('PERT/CPM');

  const [tasks, setTasks] = useState([
    { task: '', predecessor: '', optTime: '', likelyTime: '', pessTime: '' },
    { task: '', predecessor: '', optTime: '', likelyTime: '', pessTime: '' },
  ]);
  const [crashTasks, setCrashTasks] = useState([
    { task: 'A', predecessor: '', normalTime: '4', crashTime: '2', normalCost: '400', crashCost: '600' },
    { task: 'B', predecessor: 'A', normalTime: '5', crashTime: '3', normalCost: '500', crashCost: '800' },
  ]);
  const [targetDuration, setTargetDuration] = useState('');
  const [indirectCostPerPeriod, setIndirectCostPerPeriod] = useState('100');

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

  const isCrashing = method === 'CPM CRASHING';
  const activeList = isCrashing ? crashTasks : tasks;

  const handleAddRow = () => {
    if (activeList.length >= 15) {
      setLimitModal({
        isOpen: true,
        title: 'PROJECT ACTIVITY CAPACITY REACHED',
        actionType: 'ACTIVITY EXPANSION',
        limitType: 'MAX',
        currentValue: activeList.length,
        boundaryValue: 15,
        message: 'Cannot add more project activities. Maximum capacity is 15 activities.',
        explanation: 'The scheduling engine supports up to 15 activities to calculate early/late schedules and critical path networks without cyclic stagnation.',
      });
      return;
    }
    if (isCrashing) {
      setCrashTasks((prev) => [
        ...prev,
        { task: '', predecessor: '', normalTime: '', crashTime: '', normalCost: '', crashCost: '' },
      ]);
    } else {
      setTasks((prev) => [
        ...prev,
        { task: '', predecessor: '', optTime: '', likelyTime: '', pessTime: '' },
      ]);
    }
  };

  const handleTaskChange = (index, field, value) => {
    if (isCrashing) {
      setCrashTasks((prev) => prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)));
    } else {
      const updated = [...tasks];
      updated[index][field] = value;
      setTasks(updated);
    }
  };

  const handleRemoveRow = (index) => {
    if (activeList.length <= 1) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM ACTIVITY THRESHOLD',
        actionType: 'ACTIVITY REDUCTION',
        limitType: 'MIN',
        currentValue: activeList.length,
        boundaryValue: 1,
        message: 'Cannot remove project activity. A minimum of 1 activity is required.',
        explanation: 'A project scheduling model requires at least one defined task to construct a project activity breakdown.',
      });
      return;
    }
    if (isCrashing) {
      setCrashTasks((prev) => prev.filter((_, i) => i !== index));
    } else {
      setTasks((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const executeCrashingSolve = ({ crashTasksVal, targetDurVal, indirectVal }) => {
    setErrorMsg(null);
    setResults(null);
    const res = solveProjectCrashing({
      tasks: crashTasksVal,
      targetDuration: targetDurVal,
      indirectCostPerPeriod: indirectVal,
    });
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setResults(res);
    saveSolveRecord('PS', {
      title: 'PROJECT SCHEDULING (CPM CRASHING)',
      method: 'CPM CRASHING',
      initialDuration: res.initialDuration,
      finalDuration: res.finalDuration,
      model: {
        method: 'CPM CRASHING',
        targetDuration: targetDurVal,
        indirectCostPerPeriod: indirectVal,
        crashTasks: crashTasksVal.map((t) => ({ ...t })),
      },
    });
  };

  const executeSchedulingSolve = ({ methodVal, tasksVal, archiveDateKey }) => {
    setErrorMsg(null);
    setResults(null);

    const emptyTask = tasksVal.find((t) => !t.task || !t.task.trim());
    if (emptyTask) {
      setErrorMsg('Every project row must specify an activity name.');
      return;
    }

    const cleanNames = tasksVal.map((t) => t.task.trim().toUpperCase());
    const duplicates = cleanNames.filter((name, idx) => cleanNames.indexOf(name) !== idx);
    if (duplicates.length > 0) {
      setErrorMsg(`Duplicate activity name "${duplicates[0]}". Each activity must have a unique identifier.`);
      return;
    }

    for (let i = 0; i < tasksVal.length; i++) {
      const t = tasksVal[i];
      const taskLabel = t.task.trim().toUpperCase();
      if (
        String(t.optTime ?? '').trim() === '' ||
        String(t.likelyTime ?? '').trim() === '' ||
        String(t.pessTime ?? '').trim() === ''
      ) {
        setErrorMsg(`Activity "${taskLabel}" is missing one or more PERT time estimates (Optimistic, Most Likely, Pessimistic).`);
        return;
      }

      const a = Number(t.optTime);
      const m = Number(t.likelyTime);
      const b = Number(t.pessTime);

      if (!Number.isFinite(a) || !Number.isFinite(m) || !Number.isFinite(b)) {
        setErrorMsg(`Activity "${taskLabel}" has non-numeric or infinite duration values.`);
        return;
      }
      if (a < 0 || m < 0 || b < 0) {
        setErrorMsg(`Activity "${taskLabel}" has negative time estimates. Durations must be non-negative.`);
        return;
      }
      if (a > m || m > b) {
        setErrorMsg(`Activity "${taskLabel}" violates PERT ordering: Optimistic (a) ≤ Most Likely (m) ≤ Pessimistic (b) is required.`);
        return;
      }
    }

    const lockoutCheck = checkMatchesCurrentDailyProblem(
      'PS',
      { tasks: tasksVal },
      { verifiedArchiveDateKey: archiveDateKey }
    );
    if (lockoutCheck.isMatch) {
      setErrorMsg(lockoutCheck.message);
      return;
    }

    try {
      const res = solveScheduling({ tasks: tasksVal });
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }

      setResults(res);

      saveSolveRecord('PS', {
        title: 'PROJECT SCHEDULING (PERT/CPM)',
        method: methodVal,
        projectDuration: res.projectDuration,
        criticalPath: res.criticalPath,
        model: {
          method: methodVal,
          tasks: tasksVal.map((t) => ({ ...t })),
        },
      });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to compute PERT/CPM analysis.');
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

      const nextMethod = m.method || method;
      setMethod(nextMethod);

      if (nextMethod === 'CPM CRASHING' && Array.isArray(m.crashTasks)) {
        const nextCrash = m.crashTasks.map((t) => ({
          task: String(t.task ?? ''),
          predecessor: String(t.predecessor ?? ''),
          normalTime: String(t.normalTime ?? ''),
          crashTime: String(t.crashTime ?? ''),
          normalCost: String(t.normalCost ?? ''),
          crashCost: String(t.crashCost ?? ''),
        }));
        setCrashTasks(nextCrash);
        if (m.targetDuration !== undefined) setTargetDuration(String(m.targetDuration));
        if (m.indirectCostPerPeriod !== undefined) setIndirectCostPerPeriod(String(m.indirectCostPerPeriod));
        if (shouldAutoRun) {
          executeCrashingSolve({
            crashTasksVal: nextCrash,
            targetDurVal: m.targetDuration ?? '',
            indirectVal: m.indirectCostPerPeriod ?? '0',
          });
        }
        navigate(location.pathname, { replace: true, state: {} });
        return;
      }

      const nextTasks =
        m.tasks && Array.isArray(m.tasks)
          ? m.tasks.map((t) => ({
              task: String(t.task ?? ''),
              predecessor: String(t.predecessor ?? ''),
              optTime: String(t.optTime ?? ''),
              likelyTime: String(t.likelyTime ?? ''),
              pessTime: String(t.pessTime ?? ''),
            }))
          : tasks;

      setTasks(nextTasks);

      if (shouldAutoRun && validArchiveKey) {
        executeSchedulingSolve({
          methodVal: nextMethod,
          tasksVal: nextTasks,
          archiveDateKey: validArchiveKey,
        });
      }

      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRunAnalysis = () => {
    if (isCrashing) {
      executeCrashingSolve({
        crashTasksVal: crashTasks,
        targetDurVal: targetDuration,
        indirectVal: indirectCostPerPeriod,
      });
      return;
    }
    executeSchedulingSolve({
      methodVal: method,
      tasksVal: tasks,
      archiveDateKey: verifiedArchiveDateKeyRef.current,
    });
  };

  /* ── Random Problem Generator ── */
  const handleRandomProblem = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    if (isCrashing) {
      const prob = generateRandomProjectCrashingProblem();
      setCrashTasks(prob.tasks);
      setTargetDuration(prob.targetDuration);
      setIndirectCostPerPeriod(prob.indirectCostPerPeriod);
      return;
    }
    const prob = generateRandomProjectSchedulingProblem();
    setMethod(prob.method);
    setTasks(prob.tasks);
  };

  /* ── Reset Form ── */
  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    if (isCrashing) {
      setTargetDuration('');
      setIndirectCostPerPeriod('0');
      setCrashTasks([
        { task: '', predecessor: '', normalTime: '', crashTime: '', normalCost: '', crashCost: '' },
        { task: '', predecessor: '', normalTime: '', crashTime: '', normalCost: '', crashCost: '' },
      ]);
      return;
    }
    setMethod('PERT/CPM');
    setTasks([
      { task: '', predecessor: '', optTime: '', likelyTime: '', pessTime: '' },
      { task: '', predecessor: '', optTime: '', likelyTime: '', pessTime: '' },
    ]);
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar
        backTo={results ? () => setResults(null) : "/solver/special"}
        label={results ? "RETURN TO INPUT FORM" : "RETURN TO SPECIAL SOLVERS"}
      />

      {/* Main Retro Window matching Project Scheduling Solver.png */}
      <div className="retro-window">
        {/* Header */}
        <div className="retro-window-header">
          <div className="window-title">PROJECT SCHEDULING SOLVER</div>
        </div>

        {/* Body */}
        <div className="retro-window-body" style={{ gap: '20px' }}>
          {!results ? (
            <>
              {/* Standardized Top Controls: METHOD [] [-] ACTIVITIES [+] */}
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '20px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px' }}>
                {/* Method Dropdown */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-main)' }}>METHOD</span>
                  <select
                    value={method}
                    onChange={(e) => { setMethod(e.target.value); setErrorMsg(null); }}
                    className="pill-select"
                    style={{ minWidth: '180px' }}
                  >
                    <option value="PERT/CPM">PERT/CPM</option>
                    <option value="CPM CRASHING">CPM CRASHING (TIME-COST)</option>
                  </select>
                </div>

                {/* Activities Steppers */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={() => handleRemoveRow(activeList.length - 1)}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Remove Activity (-)"
                    disabled={activeList.length <= 1}
                  >
                    -
                  </button>
                  <span style={{ fontSize: '0.78rem', letterSpacing: '0.08em', color: 'var(--text-main)', fontWeight: 700 }}>
                    ACTIVITIES
                  </span>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={handleAddRow}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Add Activity (+)"
                  >
                    +
                  </button>
                </div>
                {isCrashing && (
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                      TARGET DURATION (OPT):
                      <input type="number" min="0" step="any" placeholder="Max Crash" value={targetDuration} onChange={(e) => setTargetDuration(e.target.value)} className="pill-input" style={{ width: '96px', marginLeft: '6px', textAlign: 'center' }} />
                    </label>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                      INDIRECT COST / PERIOD:
                      <input type="number" min="0" step="any" value={indirectCostPerPeriod} onChange={(e) => setIndirectCostPerPeriod(e.target.value)} className="pill-input" style={{ width: '90px', marginLeft: '6px', textAlign: 'center' }} />
                    </label>
                  </div>
                )}
              </div>

          {/* Precedence Table matching scheduling solver */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '16px' }}>
            <div style={{ overflowX: 'auto', paddingBottom: '8px', width: '100%' }}>
              {isCrashing ? (
                <table style={{ width: '100%', minWidth: '640px' }}>
                  <thead>
                    <tr>
                      <th style={{ width: '40px', fontSize: '0.8rem' }}>#</th>
                      <th style={{ fontSize: '0.8rem' }}>TASK</th>
                      <th style={{ fontSize: '0.8rem' }}>PREDECESSOR</th>
                      <th style={{ fontSize: '0.8rem' }}>NORMAL TIME</th>
                      <th style={{ fontSize: '0.8rem' }}>CRASH TIME</th>
                      <th style={{ fontSize: '0.8rem' }}>NORMAL COST</th>
                      <th style={{ fontSize: '0.8rem' }}>CRASH COST</th>
                      <th style={{ width: '50px', fontSize: '0.8rem' }}>DEL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {crashTasks.map((task, i) => (
                      <tr key={i}>
                        <td style={{ padding: '6px', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-dim)', fontWeight: 600 }}>{i + 1}</td>
                        <td style={{ padding: '6px' }}><input type="text" value={task.task} onChange={(e) => handleTaskChange(i, 'task', e.target.value.toUpperCase())} className="pill-input" style={{ width: '100%', textAlign: 'center', padding: '3px', fontWeight: 700 }} /></td>
                        <td style={{ padding: '6px' }}><input type="text" value={task.predecessor} onChange={(e) => handleTaskChange(i, 'predecessor', e.target.value.toUpperCase())} className="pill-input" style={{ width: '100%', textAlign: 'center', padding: '3px' }} /></td>
                        <td style={{ padding: '6px' }}><input type="number" step="any" value={task.normalTime} onChange={(e) => handleTaskChange(i, 'normalTime', e.target.value)} className="pill-input" style={{ width: '100%', textAlign: 'center', padding: '3px' }} /></td>
                        <td style={{ padding: '6px' }}><input type="number" step="any" value={task.crashTime} onChange={(e) => handleTaskChange(i, 'crashTime', e.target.value)} className="pill-input" style={{ width: '100%', textAlign: 'center', padding: '3px' }} /></td>
                        <td style={{ padding: '6px' }}><input type="number" step="any" value={task.normalCost} onChange={(e) => handleTaskChange(i, 'normalCost', e.target.value)} className="pill-input" style={{ width: '100%', textAlign: 'center', padding: '3px' }} /></td>
                        <td style={{ padding: '6px' }}><input type="number" step="any" value={task.crashCost} onChange={(e) => handleTaskChange(i, 'crashCost', e.target.value)} className="pill-input" style={{ width: '100%', textAlign: 'center', padding: '3px' }} /></td>
                        <td style={{ padding: '6px', textAlign: 'center' }}>
                          <button type="button" onClick={() => handleRemoveRow(i)} className="row-del-btn" disabled={crashTasks.length <= 1}><TrashIcon className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table style={{ width: '100%', minWidth: '640px' }}>
                <thead>
                  <tr>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase', width: '40px' }}>
                      #
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase' }}>
                      TASK
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase' }}>
                      PREDECESSOR
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase' }}>
                      OPTIMISTIC TIME
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase' }}>
                      MOST LIKELY TIME
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase' }}>
                      PESSIMISTIC TIME
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase', width: '50px' }}>
                      ACTION
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task, i) => (
                    <tr key={i}>
                      <td style={{ padding: '6px', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-dim)', fontWeight: 600 }}>
                        {i + 1}
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="text"
                          value={task.task}
                          onChange={(e) => handleTaskChange(i, 'task', e.target.value.toUpperCase())}
                          className="pill-input"
                          style={{ width: '100%', textAlign: 'center', padding: '3px', fontWeight: 700, textTransform: 'uppercase' }}
                        />
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="text"
                          value={task.predecessor}
                          onChange={(e) => handleTaskChange(i, 'predecessor', e.target.value.toUpperCase())}
                          className="pill-input"
                          style={{ width: '100%', textAlign: 'center', padding: '3px', textTransform: 'uppercase' }}
                        />
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="number"
                          value={task.optTime}
                          onChange={(e) => handleTaskChange(i, 'optTime', e.target.value)}
                          className="pill-input"
                          style={{ width: '100%', textAlign: 'center', padding: '3px' }}
                        />
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="number"
                          value={task.likelyTime}
                          onChange={(e) => handleTaskChange(i, 'likelyTime', e.target.value)}
                          className="pill-input"
                          style={{ width: '100%', textAlign: 'center', padding: '3px' }}
                        />
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="number"
                          value={task.pessTime}
                          onChange={(e) => handleTaskChange(i, 'pessTime', e.target.value)}
                          className="pill-input"
                          style={{ width: '100%', textAlign: 'center', padding: '3px' }}
                        />
                      </td>
                      <td style={{ padding: '6px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(i)}
                          className="row-del-btn"
                          style={{
                            opacity: tasks.length <= 1 ? 0.4 : 1,
                          }}
                          title={`Remove activity ${task.task || i + 1}`}
                          disabled={tasks.length <= 1}
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              )}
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
                title="Reset Project Scheduling Form"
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
                title="Randomize Project Scheduling Problem"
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
          ) : (
            <ProjectSchedulingResults results={results} tasks={tasks} method={method} />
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

export default ProjectSchedulingSolverPage;
