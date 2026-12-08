import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ActionLimitModal from '../components/common/ActionLimitModal';
import { TrashIcon } from '../components/common/RetroIcons';
import { solveScheduling } from '../services/specialSolversEngine';
import { saveSolveRecord } from '../services/api';
import { generateRandomProjectSchedulingProblem } from '../services/problemGenerators';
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

  const handleAddRow = () => {
    if (tasks.length >= 15) {
      setLimitModal({
        isOpen: true,
        title: 'PROJECT ACTIVITY CAPACITY REACHED',
        actionType: 'ACTIVITY EXPANSION',
        limitType: 'MAX',
        currentValue: tasks.length,
        boundaryValue: 15,
        message: 'Cannot add more project activities. Maximum capacity is 15 activities.',
        explanation: 'The PERT/CPM scheduling engine supports up to 15 activities to calculate early/late schedules and critical path networks without cyclic stagnation.',
      });
      return;
    }
    setTasks(prev => [
      ...prev,
      { task: '', predecessor: '', optTime: '', likelyTime: '', pessTime: '' },
    ]);
  };

  const handleTaskChange = (index, field, value) => {
    const updated = [...tasks];
    updated[index][field] = value;
    setTasks(updated);
  };

  const handleRemoveRow = (index) => {
    if (tasks.length <= 1) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM ACTIVITY THRESHOLD',
        actionType: 'ACTIVITY REDUCTION',
        limitType: 'MIN',
        currentValue: tasks.length,
        boundaryValue: 1,
        message: 'Cannot remove project activity. A minimum of 1 activity is required.',
        explanation: 'A project scheduling model requires at least one defined task to construct a project activity breakdown.',
      });
      return;
    }
    setTasks(prev => prev.filter((_, i) => i !== index));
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

      setMethod(nextMethod);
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
    const prob = generateRandomProjectSchedulingProblem();
    setMethod(prob.method);
    setTasks(prob.tasks);
  };

  /* ── Reset Form ── */
  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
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
                    onChange={(e) => setMethod(e.target.value)}
                    className="pill-select"
                    style={{ minWidth: '180px' }}
                  >
                    <option value="PERT/CPM">PERT/CPM</option>
                  </select>
                </div>

                {/* Activities Steppers */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={() => handleRemoveRow(tasks.length - 1)}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Remove Activity (-)"
                    disabled={tasks.length <= 1}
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
              </div>

          {/* Precedence Table matching scheduling solver */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '16px' }}>
            <div style={{ overflowX: 'auto', paddingBottom: '8px', width: '100%' }}>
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
