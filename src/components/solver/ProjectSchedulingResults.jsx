import React, { useState, useEffect } from 'react';
import StepNavigator from './StepNavigator';
import OptimalSummaryCard from './OptimalSummaryCard';
import { FractionValue } from './SimplexTableau';
import { exportModelToJSON, exportSchedulingToCSV, exportCrashingToCSV } from '../../services/exportService';
import { useNumberFormat } from '../../context/NumberFormatContext';
import { formatNumericValue, formatEmbeddedFractions } from '../../services/numberFormatService';
import MathText from '../common/MathText';

/**
 * ProjectSchedulingResults
 * Generalized single-step presentation engine for Project Scheduling (PERT / CPM) models:
 * Given -> Individual Solution Steps -> Final Answer.
 */
const ProjectSchedulingResults = ({ results, method = 'PERT/CPM' }) => {
  const { formatConfig } = useNumberFormat();
  const [activeStep, setActiveStep] = useState(0);
  const [activePhase, setActivePhase] = useState('ALL'); // 'ALL' | 'FORWARD' | 'BACKWARD' | 'SLACK'

  useEffect(() => {
    setActiveStep(0);
    setActivePhase('ALL');
  }, [results]);

  if (!results || !Array.isArray(results.tasks)) return null;

  if (results.method === 'CPM CRASHING') {
    const cSteps = results.steps || [];
    const safeC = Math.min(Math.max(0, activeStep), cSteps.length - 1);
    const curC = cSteps[safeC];
    const isFinalC = safeC === cSteps.length - 1;
    const exportBtn = {
      fontSize: '0.82rem',
      fontWeight: 700,
      padding: '6px 12px',
      borderRadius: '4px',
      backgroundColor: 'var(--btn-bg)',
      color: 'var(--btn-text)',
      border: '1px solid var(--btn-border)',
      cursor: 'pointer',
      fontFamily: 'inherit',
    };

    return (
      <div className="tabular-nums" style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', color: 'var(--text-main)' }}>
        <div style={{ fontSize: '1.1rem', fontWeight: 700, letterSpacing: '0.12em', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
          CPM PROJECT CRASHING (TIME–COST TRADE-OFF) RESULTS
        </div>
        <StepNavigator activeStep={safeC} totalSteps={cSteps.length} onStepChange={setActiveStep} />
        <div className="solver-card-subtle" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ fontWeight: 800 }}>{curC.title}</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>{curC.description}</div>

          {curC.type === 'GIVEN' && (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr><th>ACTIVITY</th><th>PREDECESSORS</th><th>NORMAL TIME</th><th>CRASH TIME</th><th>MAX CRASH</th><th>NORMAL COST</th><th>CRASH COST</th><th>COST SLOPE / UNIT</th></tr>
                </thead>
                <tbody>
                  {curC.tasks.map((t) => (
                    <tr key={t.task}>
                      <td style={{ fontWeight: 700 }}>{t.task}</td>
                      <td>{t.predecessors.length ? t.predecessors.join(', ') : '—'}</td>
                      <td><FractionValue value={t.normalTime} /></td>
                      <td><FractionValue value={t.crashTime} /></td>
                      <td><FractionValue value={t.maxCrash} /></td>
                      <td><FractionValue value={t.normalCost} /></td>
                      <td><FractionValue value={t.crashCost} /></td>
                      <td style={{ fontWeight: 700 }}>{Number.isFinite(t.crashSlope) ? <FractionValue value={t.crashSlope} /> : 'NOT CRASHABLE'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {curC.type === 'CRASH_ITERATION' && (
            <div className="solver-info-box">
              <div><strong>CRASHED ACTIVITY(S):</strong> {curC.crashedActivities.map((c) => `${c.task} (-${c.amount} @ slope ${c.slope})`).join(', ')}</div>
              <div><strong>NEW PROJECT DURATION:</strong> <FractionValue value={curC.duration} /></div>
              <div><strong>INCREMENTAL DIRECT COST:</strong> <FractionValue value={curC.incrementalDirectCost} /></div>
              <div><strong>CUMULATIVE DIRECT COST:</strong> <FractionValue value={curC.cumulativeDirectCost} /> · <strong>INDIRECT COST:</strong> <FractionValue value={curC.indirectCost} /> · <strong>TOTAL COST:</strong> <FractionValue value={curC.totalCost} /></div>
              <div><strong>ACTIVE CRITICAL PATH(S):</strong> {(curC.criticalPaths || []).join(' | ')}</div>
            </div>
          )}

          {isFinalC && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="solver-card-elevated" style={{ padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '10px' }}>
                <div><strong>NORMAL DURATION:</strong> <FractionValue value={curC.initialDuration} /></div>
                <div><strong>FINAL DURATION:</strong> <FractionValue value={curC.finalDuration} /></div>
                <div><strong>FINAL DIRECT COST:</strong> <FractionValue value={curC.finalDirectCost} /></div>
                <div><strong>OPTIMAL MIN TOTAL COST:</strong> <FractionValue value={curC.minTotalCostSchedule.totalCost} /> (at Duration <FractionValue value={curC.minTotalCostSchedule.duration} />)</div>
              </div>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>STEP</th><th>CRASHED</th><th>DURATION</th><th>DIRECT COST</th><th>INDIRECT COST</th><th>TOTAL COST</th><th>CRITICAL PATH(S)</th></tr>
                  </thead>
                  <tbody>
                    {curC.iterations.map((it) => (
                      <tr key={it.iteration} style={it.iteration === curC.minTotalCostSchedule.iteration ? { background: 'var(--surface-highlight)', fontWeight: 700 } : undefined}>
                        <td>{it.iteration}</td>
                        <td>{it.crashedActivities.length ? it.crashedActivities.map((c) => `${c.task}(-${c.amount})`).join(', ') : 'NORMAL'}</td>
                        <td><FractionValue value={it.duration} /></td>
                        <td><FractionValue value={it.cumulativeDirectCost} /></td>
                        <td><FractionValue value={it.indirectCost} /></td>
                        <td><FractionValue value={it.totalCost} /></td>
                        <td>{(it.criticalPaths || []).join(' | ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button type="button" style={exportBtn} onClick={() => exportModelToJSON(results, 'cpm_project_crashing')}>EXPORT JSON ⤓</button>
                <button type="button" style={exportBtn} onClick={() => exportCrashingToCSV(results)}>EXPORT CRASHING CSV ⤓</button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const isPert = String(method || '').toUpperCase().includes('PERT');
  const resolvedTasks = results.tasks;

  const intermediateCount = results.steps ? results.steps.length : 0;
  // Total Steps: 1 (Canonical Given) + K (CPM Pass Steps) + 1 (Final Table: Optimal Schedule & Gantt) + 1 (Final Answer: Summary Only)
  const totalSteps = 1 + intermediateCount + 2;
  const safeStep = Math.min(Math.max(0, activeStep), totalSteps - 1);

  const currentStepObj =
    safeStep > 0 && safeStep <= intermediateCount
      ? results.steps[safeStep - 1]
      : null;

  const criticalCount = resolvedTasks.filter((t) => t.isCritical).length;
  const totalCount = resolvedTasks.length;

  const thHeaderRowStyle = {
    background: 'var(--table-th-bg)',
    borderBottom: '1px solid var(--table-border)',
    color: 'var(--text-main)',
  };

  const getPerspectiveBtnStyle = (phaseKey) => {
    const isActive = activePhase === phaseKey;
    return {
      fontSize: '0.82rem',
      padding: '6px 14px',
      border: '1px solid var(--table-border)',
      background: isActive ? 'var(--text-main)' : 'var(--btn-bg)',
      color: isActive ? 'var(--bg-panel)' : 'var(--btn-text)',
      fontWeight: isActive ? 900 : 600,
      borderRadius: '4px',
      cursor: 'pointer',
      fontFamily: 'inherit',
      transition: 'all 0.15s ease',
    };
  };

  return (
    <div
      className="tabular-nums"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        width: '100%',
        color: 'var(--text-main)',
        fontFamily: 'var(--font-retro)',
      }}
    >
      {/* ── Combined Heading ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          borderBottom: '1px solid var(--border-subtle)',
          paddingBottom: '10px',
        }}
      >
        <div style={{ fontSize: '1.15rem', fontWeight: 700, letterSpacing: '0.12em' }}>
          {isPert
            ? 'PERT / CPM (THREE-POINT ESTIMATE & CRITICAL PATH) ANALYSIS RESULTS'
            : 'CRITICAL PATH METHOD (CPM) ANALYSIS RESULTS'}
        </div>
      </div>

      {/* ── Stepper Navigation Bar ── */}
      <StepNavigator
        activeStep={safeStep}
        totalSteps={totalSteps}
        onStepChange={setActiveStep}
      />

      {/* ── STEP 1: INITIAL CANONICAL PRECEDENCE NETWORK ── */}
      {safeStep === 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      CANONICAL GIVEN
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>ACTIVITY ID</div>
                  </th>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)' }}>
                    IMMEDIATE PREDECESSORS
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)' }}>
                    OPTIMISTIC (a)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)' }}>
                    MOST LIKELY (m)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)' }}>
                    PESSIMISTIC (b)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)' }}>
                    EXPECTED DURATION (tₑ)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right' }}>
                    VARIANCE (σ²)
                  </th>
                </tr>
              </thead>
              <tbody>
                {resolvedTasks.map((t, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)' }}>
                      #{idx + 1} &nbsp;{t.task}
                    </td>
                    <td style={{ padding: '10px 14px', borderRight: '1px solid var(--border-subtle)', color: 'var(--text-main)' }}>
                      {t.predecessors && t.predecessors.length > 0
                        ? t.predecessors.join(', ')
                        : '— (START / NONE)'}
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={t.optTime} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={t.likelyTime} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={t.pessTime} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={t.duration} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', color: 'var(--text-dim)' }}>
                      <FractionValue value={t.variance} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="solver-info-box">
            <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>PROJECT ACTIVITIES: </span>
                <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>{resolvedTasks.length} ACTIVITIES</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>SCHEDULING METHOD: </span>
                <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>{method}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>TOPOLOGICAL ORDER: </span>
                <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                  {(results.topoOrder || resolvedTasks.map((t) => t.task)).join(' ➔ ')}
                </span>
              </div>
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-dim)' }}>
              Expected PERT duration tₑ = (a + 4m + b) / 6 and activity variance σ² = ((b − a) / 6)².
              Earliest start of source activities without predecessors is initialized at ES = 0.
            </div>
          </div>

          <div style={{ paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              CANONICAL GIVEN: PROJECT ACTIVITIES, THREE-POINT ESTIMATES &amp; PRECEDENCE RELATIONS
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. ACYCLIC PRECEDENCE GRAPH &amp; DURATIONS VALIDATED
            </div>
          </div>
        </div>
      )}

      {/* ── STEPS 2 .. K+1: INDIVIDUAL CPM PASS ITERATIONS ── */}
      {safeStep > 0 && safeStep <= intermediateCount && currentStepObj && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)', width: '20%' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      ITERATION {safeStep}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>ACTIVITY FOCUS</div>
                  </th>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)', width: '22%' }}>
                    PHASE TYPE
                  </th>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)', width: '38%' }}>
                    EVALUATION METRIC
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', width: '20%' }}>
                    STEP PROGRESS
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--border-subtle)', background: 'var(--surface-highlight)', color: 'var(--text-dim)', fontWeight: 700, borderLeft: '3px solid var(--text-main)' }}>
                  <td style={{ padding: '12px 14px', color: 'var(--text-main)', fontSize: '0.96rem', borderRight: '1px solid var(--table-border)' }}>
                    {currentStepObj.task}
                  </td>
                  <td style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)' }}>
                    <span
                      style={{
                        padding: '4px 10px',
                        fontSize: '0.80rem',
                        textTransform: 'uppercase',
                        background: 'var(--text-main)',
                        color: 'var(--bg-panel)',
                        fontWeight: 900,
                        borderRadius: '3px',
                      }}
                    >
                      {currentStepObj.phaseLabel}
                    </span>
                  </td>
                  <td style={{ padding: '12px 14px', fontFamily: 'monospace', color: 'var(--text-main)', borderRight: '1px solid var(--table-border)' }}>
                    {formatEmbeddedFractions(currentStepObj.description, formatConfig)}
                  </td>
                  <td style={{ padding: '12px 14px', textAlign: 'right', fontFamily: 'monospace', color: 'var(--text-main)', fontWeight: 700 }}>
                    STEP {currentStepObj.stepNumber} OF {results.steps.length}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="solver-info-box">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-main)', fontWeight: 700, flexWrap: 'wrap', gap: '8px' }}>
              <span>
                ITERATION {safeStep}: {currentStepObj.phaseLabel} ➔ ACTIVITY [{currentStepObj.task}]
              </span>
              <span style={{ fontWeight: 800 }}>FORMULA: <MathText text={currentStepObj.formula} /></span>
            </div>
            <div style={{ color: 'var(--text-main)', background: 'var(--table-bg)', padding: '10px 14px', border: '1px solid var(--border-subtle)', fontFamily: 'monospace', fontSize: '0.88rem', borderRadius: '3px' }}>
              {formatEmbeddedFractions(currentStepObj.details, formatConfig)}
            </div>
            <div style={{ fontSize: '0.86rem', color: 'var(--text-dim)', borderTop: '1px solid var(--border-subtle)', paddingTop: '6px' }}>
              {currentStepObj.phase === 'FORWARD'
                ? 'Forward Pass Rule: Early Start is the maximum Early Finish of all immediate predecessors. Early Finish = Early Start + Expected Duration.'
                : currentStepObj.phase === 'BACKWARD'
                ? 'Backward Pass Rule: Late Finish is the minimum Late Start of all immediate successors. Late Start = Late Finish − Expected Duration.'
                : currentStepObj.phase === 'DURATION'
                ? 'Completion Horizon Rule: Minimal project duration T* equals the maximum Early Finish across all activities.'
                : 'Float Evaluation Rule: Total Float (Slack) = Late Start − Early Start = Late Finish − Early Finish. Zero slack indicates critical path membership.'}
            </div>
          </div>

          <div style={{ paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              ITERATION {safeStep}: {currentStepObj.phaseLabel} ➔ ACTIVITY [{currentStepObj.task}]
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              {currentStepObj.phase === 'FORWARD'
                ? 'SOLUTION IS FEASIBLE. EARLIEST OCCURRENCE TIMES COMPUTED'
                : currentStepObj.phase === 'BACKWARD'
                ? 'SOLUTION IS FEASIBLE. LATEST PERMISSIBLE DEADLINES ESTABLISHED'
                : 'SOLUTION IS FEASIBLE. TOTAL FLOAT AND SLACK CALCULATED'}
            </div>
          </div>
        </div>
      )}

      {/* ── STEP K+2: FINAL SOLUTION STEP — OPTIMAL SCHEDULE TABLE & GANTT HORIZON ── */}
      {safeStep === intermediateCount + 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
          {/* Schedule Perspective Filter Bar */}
          <div style={{ padding: '12px 16px', border: '1px solid var(--border-subtle)', background: 'var(--surface-subtle)', borderRadius: '4px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-main)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              SCHEDULE PERSPECTIVE:
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => setActivePhase('ALL')} style={getPerspectiveBtnStyle('ALL')}>
                COMPREHENSIVE SCHEDULE
              </button>
              <button type="button" onClick={() => setActivePhase('FORWARD')} style={getPerspectiveBtnStyle('FORWARD')}>
                FORWARD PASS (ES &amp; EF)
              </button>
              <button type="button" onClick={() => setActivePhase('BACKWARD')} style={getPerspectiveBtnStyle('BACKWARD')}>
                BACKWARD PASS (LS &amp; LF)
              </button>
              <button type="button" onClick={() => setActivePhase('SLACK')} style={getPerspectiveBtnStyle('SLACK')}>
                FLOAT &amp; CRITICAL CHAIN
              </button>
            </div>
          </div>

          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)', width: '12%' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      OPTIMAL SCHEDULE
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>ACTIVITY</div>
                  </th>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)', width: '15%' }}>
                    PREDECESSORS
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '10%' }}>
                    DURATION (tₑ)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '11%', background: activePhase === 'FORWARD' ? 'var(--surface-highlight)' : 'transparent' }}>
                    EARLY START (ES)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '11%', background: activePhase === 'FORWARD' ? 'var(--surface-highlight)' : 'transparent' }}>
                    EARLY FINISH (EF)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '11%', background: activePhase === 'BACKWARD' ? 'var(--surface-highlight)' : 'transparent' }}>
                    LATE START (LS)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '11%', background: activePhase === 'BACKWARD' ? 'var(--surface-highlight)' : 'transparent' }}>
                    LATE FINISH (LF)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '9%', background: activePhase === 'SLACK' ? 'var(--surface-highlight)' : 'transparent' }}>
                    FLOAT (TF)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', width: '10%' }}>
                    STATUS
                  </th>
                </tr>
              </thead>
              <tbody>
                {resolvedTasks.map((t, idx) => (
                  <tr
                    key={idx}
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      color: 'var(--text-dim)',
                      background: t.isCritical ? 'var(--surface-highlight)' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--table-border)' }}>
                      {t.task}
                    </td>
                    <td style={{ padding: '10px 14px', borderRight: '1px solid var(--border-subtle)' }}>
                      {t.predecessors && t.predecessors.length > 0
                        ? t.predecessors.join(', ')
                        : '— (START)'}
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', borderRight: '1px solid var(--border-subtle)', color: 'var(--text-main)', fontWeight: 600 }}>
                      <FractionValue value={t.duration} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: activePhase === 'FORWARD' || activePhase === 'ALL' ? 700 : 400, color: activePhase === 'FORWARD' || activePhase === 'ALL' ? 'var(--text-main)' : 'var(--text-muted)', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={t.es} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: activePhase === 'FORWARD' || activePhase === 'ALL' ? 700 : 400, color: activePhase === 'FORWARD' || activePhase === 'ALL' ? 'var(--text-main)' : 'var(--text-muted)', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={t.ef} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: activePhase === 'BACKWARD' || activePhase === 'ALL' ? 700 : 400, color: activePhase === 'BACKWARD' || activePhase === 'ALL' ? 'var(--text-main)' : 'var(--text-muted)', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={t.ls} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: activePhase === 'BACKWARD' || activePhase === 'ALL' ? 700 : 400, color: activePhase === 'BACKWARD' || activePhase === 'ALL' ? 'var(--text-main)' : 'var(--text-muted)', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={t.lf} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: activePhase === 'SLACK' || activePhase === 'ALL' ? 700 : 400, color: activePhase === 'SLACK' || activePhase === 'ALL' ? 'var(--text-main)' : 'var(--text-muted)', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={t.slack} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                      {t.isCritical ? (
                        <span style={{ color: 'var(--text-main)', fontWeight: 900, textTransform: 'uppercase' }}>
                          CRITICAL (TF = 0)
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>
                          SLACK: <FractionValue value={t.slack} />
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: 'var(--table-th-bg)', borderTop: '2px solid var(--table-border)', fontWeight: 800, color: 'var(--text-main)' }}>
                  <td colSpan={3} style={{ padding: '12px 14px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    PROJECT COMPLETION DURATION (T*)
                  </td>
                  <td colSpan={4} style={{ padding: '12px 14px', textAlign: 'right' }}>
                    CRITICAL PATH: {results.criticalPath.join(' ➔ ')}
                  </td>
                  <td colSpan={2} style={{ padding: '12px 14px', textAlign: 'right', fontSize: '1.02rem', fontWeight: 900 }}>
                    <FractionValue value={results.projectDuration} /> TIME UNITS
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Cognitive Ergonomic Timeline / Gantt Horizon Visualization */}
          {results.projectDuration > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.08em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <span>PROJECT SCHEDULE HORIZON &amp; FLOAT VISUALIZER</span>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
                  TIMELINE RANGE: 0 TO {formatNumericValue(results.projectDuration, formatConfig)} TIME UNITS
                </span>
              </div>

              <div style={{ padding: '16px 20px', border: '1px solid var(--table-border)', background: 'var(--table-bg)', borderRadius: '4px', display: 'flex', flexDirection: 'column', gap: '10px', overflowX: 'auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', fontSize: '0.84rem', color: 'var(--text-dim)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '6px' }}>
                  <div style={{ width: '130px', flexShrink: 0, fontWeight: 700, color: 'var(--text-main)' }}>ACTIVITY</div>
                  <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', padding: '0 6px' }}>
                    <span>0</span>
                    <span>{formatNumericValue(results.projectDuration * 0.25, formatConfig)}</span>
                    <span>{formatNumericValue(results.projectDuration * 0.5, formatConfig)}</span>
                    <span>{formatNumericValue(results.projectDuration * 0.75, formatConfig)}</span>
                    <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>{formatNumericValue(results.projectDuration, formatConfig)} (T*)</span>
                  </div>
                </div>

                {resolvedTasks.map((t, idx) => {
                  const dur = results.projectDuration || 1;
                  const esPct = Math.max(0, Math.min(100, (t.es / dur) * 100));
                  const durPct = Math.max(2, Math.min(100 - esPct, (t.duration / dur) * 100));
                  const slackPct = Math.max(0, Math.min(100 - esPct - durPct, (t.slack / dur) * 100));
                  const durFmt = formatNumericValue(t.duration, formatConfig);
                  const slackFmt = formatNumericValue(t.slack, formatConfig);

                  return (
                    <div
                      key={idx}
                      style={{ display: 'flex', alignItems: 'center', fontSize: '0.86rem', padding: '4px 0' }}
                    >
                      <div style={{ width: '130px', flexShrink: 0, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ color: t.isCritical ? 'var(--text-main)' : 'var(--text-dim)' }}>
                          {t.task}
                        </span>
                        {t.isCritical && (
                          <span className="solver-badge">CRIT</span>
                        )}
                      </div>

                      <div style={{ flex: 1, position: 'relative', height: '32px', background: 'var(--surface-subtle)', border: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', overflow: 'hidden', borderRadius: '3px' }}>
                        <div
                          style={{
                            position: 'absolute',
                            left: `${esPct}%`,
                            width: `${durPct}%`,
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.84rem',
                            fontWeight: 800,
                            background: t.isCritical ? 'var(--text-main)' : 'var(--surface-highlight)',
                            color: t.isCritical ? 'var(--bg-panel)' : 'var(--text-main)',
                            border: t.isCritical ? 'none' : '1px solid var(--table-border)',
                          }}
                          title={`${t.task}: ES=${formatNumericValue(t.es, formatConfig)}, EF=${formatNumericValue(t.ef, formatConfig)}, Duration=${durFmt}`}
                        >
                          {durFmt}
                        </div>

                        {t.slack > 0 && (
                          <div
                            style={{
                              position: 'absolute',
                              left: `${esPct + durPct}%`,
                              width: `${slackPct}%`,
                              height: '100%',
                              borderTop: '1px dashed var(--table-border)',
                              borderBottom: '1px dashed var(--table-border)',
                              borderRight: '1px dashed var(--table-border)',
                              background: 'var(--surface-elevated)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.80rem',
                              color: 'var(--text-dim)',
                              fontWeight: 700,
                            }}
                            title={`${t.task} Total Float (TF) = ${slackFmt}`}
                          >
                            +{slackFmt}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              FINAL TABLE: OPTIMAL ACTIVITY SCHEDULE &amp; FLOAT HORIZON
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. FORWARD/BACKWARD PASSES &amp; FLOAT TABLE FINALIZED
            </div>
          </div>
        </div>
      )}

      {/* ── FINAL ANSWER: EXECUTIVE SUMMARY ONLY ── */}
      {safeStep === totalSteps - 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
          {/* Compact Critical Path Topology Sequence Strip */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.08em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span>CRITICAL PATH TOPOLOGY SEQUENCE</span>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
                ZERO-FLOAT BOTTLENECK CHAIN (TF = 0)
              </span>
            </div>

            <div
              style={{
                padding: '16px 20px',
                border: '1px solid var(--table-border)',
                background: 'var(--surface-subtle)',
                borderRadius: '4px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
              }}
            >
              {results.criticalPath.map((taskName, i) => (
                <React.Fragment key={i}>
                  <div
                    style={{
                      padding: '8px 16px',
                      border: '1px solid var(--table-border)',
                      background: 'var(--table-th-bg)',
                      fontWeight: 900,
                      fontSize: '0.94rem',
                      color: 'var(--text-main)',
                      borderRadius: '3px',
                    }}
                  >
                    {taskName}
                  </div>
                  {i < results.criticalPath.length - 1 && (
                    <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>➔</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          <OptimalSummaryCard
            optimalZ={results.projectDuration}
            vectorNames={['Z', ...resolvedTasks.map((t) => `t_${t.task}`)]}
            vectorValues={[results.projectDuration, ...resolvedTasks.map((t) => t.ef)]}
            variables={resolvedTasks.reduce((acc, t) => {
              acc[`t_${t.task}`] = t.ef;
              return acc;
            }, {})}
            csvLabel="EXPORT SCHEDULE (CSV) ⤓"
            onExportJSON={() =>
              exportModelToJSON(
                {
                  solver: 'Project Scheduling (PERT / CPM)',
                  method,
                  projectDuration: results.projectDuration,
                  criticalPath: results.criticalPath,
                  criticalVariance: results.criticalVariance,
                  standardDeviation: results.standardDeviation,
                  tasks: resolvedTasks,
                },
                'project_schedule_pert_cpm'
              )
            }
            onExportCSV={() => exportSchedulingToCSV(results)}
            extraMetrics={
              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>CRITICAL PATH: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    {results.criticalPath.join(' ➔ ')}
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>CRITICAL ACTIVITIES: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    {criticalCount} OF {totalCount} TASKS (TF = 0)
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>CRITICAL VARIANCE (σ²): </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    <FractionValue value={results.criticalVariance} />
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>STD DEVIATION (σ): </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    <FractionValue value={results.standardDeviation} />
                  </span>
                </div>
              </div>
            }
          />

          <div style={{ paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              FINAL ANSWER: OPTIMAL PROJECT SCHEDULE SUMMARY
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. CRITICAL SCHEDULE HORIZON &amp; BUFFER CONSTRAINTS OPTIMAL
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectSchedulingResults;
