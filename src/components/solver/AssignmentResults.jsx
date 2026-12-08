import React, { useState, useEffect } from 'react';
import StepNavigator from './StepNavigator';
import OptimalSummaryCard from './OptimalSummaryCard';
import { FractionValue } from './SimplexTableau';
import { exportModelToJSON, exportAssignmentToCSV } from '../../services/exportService';
import { displayVariable, toSubscriptDigits } from '../../services/mathFormatting';

/**
 * AssignmentResults
 * Generalized single-step presentation engine for Assignment models (Hungarian / Kuhn-Munkres):
 * Given -> Individual Solution Steps -> Final Answer.
 */
const AssignmentResults = ({ results, workers = [], tasks = [], isMax = false }) => {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    setActiveStep(0);
  }, [results]);

  if (!results) return null;

  const dim = results.size || Math.max(workers.length, tasks.length, results.assignments?.length || 0);
  const rowLabels = Array.from(
    { length: dim },
    (_, i) => workers[i] || `DUMMY WORKER ${toSubscriptDigits(i + 1)}`
  );
  const colLabels = Array.from(
    { length: dim },
    (_, j) => tasks[j] || `DUMMY TASK ${toSubscriptDigits(j + 1)}`
  );

  // Steps definition:
  // Step 1: Canonical Given Matrix
  // Steps 2 .. K+1: Hungarian Intermediate Reductions
  // Step K+2: Final Solution Step (Optimal 1-to-1 Matching Matrix & Pairing Manifest)
  // Step K+3: Final Answer (Executive Summary Only)
  const intermediateCount = results.steps ? results.steps.length : 0;
  const totalSteps = 1 + intermediateCount + 2;
  const safeStep = Math.min(Math.max(0, activeStep), totalSteps - 1);

  const rawMethod = 'HUNGARIAN METHOD';
  const typeLabel = isMax ? 'Maximization' : 'Minimization';
  const headingTitle = `${rawMethod} ${typeLabel} Analysis Results`;

  let currentMatrixTitle;
  let currentMatrixDesc;
  let currentMatrix = null;

  if (safeStep === 0) {
    currentMatrixTitle = 'CANONICAL GIVEN: INITIAL EVALUATION MATRIX';
    currentMatrixDesc = `Balanced ${dim} × ${dim} agent-to-task matrix ready for Kuhn-Munkres opportunity reduction.`;
    if (results.steps && results.steps.length > 0) {
      currentMatrix = results.steps[0].matrix;
    }
  } else if (safeStep <= intermediateCount) {
    const stObj = results.steps[safeStep - 1];
    currentMatrixTitle = stObj.title;
    currentMatrixDesc = stObj.desc;
    currentMatrix = stObj.matrix;
  } else {
    currentMatrixTitle = 'FINAL MATRIX & OPTIMAL MATCHING HIGHLIGHT';
    currentMatrixDesc = 'Optimal 1-to-1 matching achieved with zero-cost opportunity paths.';
    currentMatrix =
      results.steps && results.steps.length > 0
        ? results.steps[results.steps.length - 1].matrix
        : null;
  }

  // Vector formulation for OptimalSummaryCard
  const activeAssignments = results.assignments || [];
  const vectorNames = [
    'Z',
    ...activeAssignments.map((a) => `X${a.rowIdx + 1}${a.colIdx + 1}`),
  ];
  const vectorValues = [
    results.totalCost,
    ...activeAssignments.map(() => 1),
  ];
  const variablesMap = {};
  activeAssignments.forEach((a) => {
    variablesMap[`X${a.rowIdx + 1}${a.colIdx + 1}`] = 1;
  });

  const thHeaderRowStyle = {
    background: 'var(--table-th-bg)',
    borderBottom: '1px solid var(--table-border)',
    color: 'var(--text-main)',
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
          {headingTitle}
        </div>
      </div>

      {/* ── Stepper Navigation Bar ── */}
      <StepNavigator
        activeStep={safeStep}
        totalSteps={totalSteps}
        onStepChange={setActiveStep}
      />

      {/* ── STEP 1: INITIAL PROBLEM FORMULATION ── */}
      {safeStep === 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
          {currentMatrix && (
            <div className="solver-table-wrapper">
              <table className="solver-table-full" style={{ textAlign: 'center', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={thHeaderRowStyle}>
                    <th style={{ padding: '10px 12px', borderRight: '1px solid var(--table-border)', textAlign: 'left' }}>
                      <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                        CANONICAL GIVEN
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>WORKER \ TASK</div>
                    </th>
                    {colLabels.map((tsk, ci) => (
                      <th key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--table-border)' }}>
                        {tsk}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rowLabels.map((wrk, ri) => (
                    <tr key={ri} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 700, borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)', color: 'var(--text-main)' }}>
                        {wrk}
                      </td>
                      {colLabels.map((_, ci) => (
                        <td key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                          {currentMatrix[ri]?.[ci] !== undefined ? <FractionValue value={currentMatrix[ri][ci]} /> : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="solver-info-box">
            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>TOPOLOGY: </span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                  {dim} AGENTS × {dim} TASKS ({results.dummyAdded ? 'PADDED SQUARE MATRIX' : 'SQUARE MATRIX'})
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>OBJECTIVE: </span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                  {isMax ? 'MAXIMIZE TOTAL PERFORMANCE' : 'MINIMIZE TOTAL ASSIGNMENT COST'}
                </span>
              </div>
            </div>
            {results.dummyAdded && (
              <div className="status-banner-info">
                ℹ Rectangular matrix balanced by adding {results.dummyAdded.count} zero-cost dummy {results.dummyAdded.type.toLowerCase()}(s) to form a {dim} × {dim} bipartite model.
              </div>
            )}
            <div style={{ color: 'var(--text-dim)', fontSize: '0.88rem' }}>
              Exact 1-to-1 matching constraint: each worker assigned to exactly one task, and each task performed by exactly one worker.
            </div>
          </div>

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              {currentMatrixTitle}
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. BIPARTITE EVALUATION MATRIX INITIALIZED
            </div>
          </div>
        </div>
      )}

      {/* ── STEPS 2 .. K+1: HUNGARIAN INTERMEDIATE REDUCTIONS ── */}
      {safeStep > 0 && safeStep <= intermediateCount && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
          {currentMatrix && (
            <div className="solver-table-wrapper">
              <table className="solver-table-full" style={{ textAlign: 'center', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={thHeaderRowStyle}>
                    <th style={{ padding: '10px 12px', borderRight: '1px solid var(--table-border)', textAlign: 'left' }}>
                      <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                        ITERATION {safeStep}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>AGENT \ TASK</div>
                    </th>
                    {colLabels.map((tsk, ci) => (
                      <th key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--table-border)' }}>
                        {tsk}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rowLabels.map((wrk, ri) => (
                    <tr key={ri} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 700, borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)', color: 'var(--text-main)' }}>
                        {wrk}
                      </td>
                      {colLabels.map((_, ci) => {
                        const val = currentMatrix[ri]?.[ci] ?? 0;
                        const isZero = Math.abs(val) < 1e-9;
                        return (
                          <td
                            key={ci}
                            style={{
                              padding: '10px 8px',
                              borderRight: '1px solid var(--border-subtle)',
                              background: isZero ? 'var(--surface-highlight)' : 'transparent',
                              color: isZero ? 'var(--text-main)' : 'var(--text-muted)',
                              fontWeight: isZero ? 800 : 500,
                            }}
                          >
                            <FractionValue value={val} />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="solver-info-box">
            <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '0.08em' }}>
              {currentMatrixTitle}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-dim)' }}>
              {currentMatrixDesc}
            </div>
          </div>

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              {currentMatrixTitle}
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. OPPORTUNITY REDUCTION STEP APPLIED
            </div>
          </div>
        </div>
      )}

      {/* ── STEP K+2: FINAL SOLUTION STEP — OPTIMAL MATCHING MATRIX & PAIRING MANIFEST ── */}
      {safeStep === intermediateCount + 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'center', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '10px 12px', borderRight: '1px solid var(--table-border)', textAlign: 'left' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      OPTIMAL MATCHING
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>WORKER \ TASK</div>
                  </th>
                  {colLabels.map((tsk, ci) => (
                    <th key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--table-border)' }}>
                      {tsk}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rowLabels.map((wrk, ri) => (
                  <tr key={ri} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '10px 8px', fontWeight: 700, borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)', color: 'var(--text-main)' }}>
                      {wrk}
                    </td>
                    {colLabels.map((_, ci) => {
                      const assignedObj = activeAssignments.find(
                        (a) => a.rowIdx === ri && a.colIdx === ci
                      );
                      const isAssigned = Boolean(assignedObj);
                      const varLabel = displayVariable(`X${ri + 1}${ci + 1}`);
                      return (
                        <td
                          key={ci}
                          style={{
                            padding: '10px 8px',
                            borderRight: '1px solid var(--border-subtle)',
                            background: isAssigned ? 'var(--surface-highlight)' : 'transparent',
                            outline: isAssigned ? '2px solid var(--text-main)' : 'none',
                          }}
                        >
                          {isAssigned ? (
                            <div>
                              <span style={{ fontWeight: 900, color: 'var(--text-main)', fontSize: '0.96rem' }}>
                                <FractionValue value={assignedObj.cost} />
                              </span>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                                ASSIGNED ({varLabel} = 1){assignedObj.isDummy ? ' • DUMMY' : ''}
                              </div>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '10px 12px' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.86rem' }}>PAIRING MANIFEST</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>PAIR #</div>
                  </th>
                  <th style={{ padding: '10px 8px' }}>AGENT / WORKER</th>
                  <th style={{ padding: '10px 8px' }}>ASSIGNED TASK</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>DECISION VARIABLE</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>
                    ASSIGNED {isMax ? 'SCORE' : 'COST'} (cᵢⱼ)
                  </th>
                </tr>
              </thead>
              <tbody>
                {activeAssignments.map((asgn, aIdx) => {
                  const wLabel = rowLabels[asgn.rowIdx] || asgn.worker;
                  const tLabel = colLabels[asgn.colIdx] || asgn.task;
                  const varLabel = displayVariable(`X${asgn.rowIdx + 1}${asgn.colIdx + 1}`);
                  return (
                    <tr key={aIdx} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                      <td style={{ padding: '8px 12px', fontWeight: 700, color: 'var(--text-main)' }}>#{aIdx + 1}</td>
                      <td style={{ padding: '8px', fontWeight: 700, color: 'var(--text-main)' }}>
                        {wLabel}
                        {asgn.isDummy && (
                          <span className="solver-badge" style={{ marginLeft: '8px' }}>
                            DUMMY
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '8px', fontWeight: 700, color: 'var(--text-main)' }}>{tLabel}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>{varLabel} = 1</td>
                      <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)' }}>
                        <FractionValue value={asgn.cost} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background: 'var(--table-th-bg)', borderTop: '2px solid var(--table-border)', fontWeight: 800, color: 'var(--text-main)' }}>
                  <td colSpan={3} style={{ padding: '10px 12px' }}>
                    TOTAL OPTIMAL {isMax ? 'PERFORMANCE VALUE' : 'ASSIGNMENT COST'} (Z*)
                  </td>
                  <td style={{ padding: '10px 8px', textAlign: 'right' }}>{activeAssignments.length} ASSIGNMENTS</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', fontSize: '0.94rem' }}>
                    <FractionValue value={results.totalCost} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              FINAL TABLE: OPTIMAL 1-TO-1 MATCHING MATRIX &amp; PAIRING MANIFEST
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. ZERO-COST INDEPENDENT ASSIGNMENTS VERIFIED
            </div>
          </div>
        </div>
      )}

      {/* ── FINAL ANSWER: EXECUTIVE SUMMARY ONLY ── */}
      {safeStep === totalSteps - 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
          <OptimalSummaryCard
            optimalZ={results.totalCost}
            vectorNames={vectorNames}
            vectorValues={vectorValues}
            variables={variablesMap}
            csvLabel="EXPORT ASSIGNMENTS (CSV) ⤓"
            onExportJSON={() =>
              exportModelToJSON(
                {
                  solver: 'Assignment Problem',
                  method: rawMethod,
                  isMax,
                  size: dim,
                  dummyAdded: results.dummyAdded,
                  totalCost: results.totalCost,
                  assignments: activeAssignments,
                  steps: results.steps,
                },
                'assignment_solution'
              )
            }
            onExportCSV={() => exportAssignmentToCSV(results, rowLabels, colLabels)}
            extraMetrics={
              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>MATCHING SATURATION: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    {activeAssignments.length} OF {dim} PAIRINGS SATISFIED
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>OPPORTUNITY COST: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    ZERO-COST INDEPENDENT ASSIGNMENTS
                  </span>
                </div>
              </div>
            }
          />

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              FINAL ANSWER: OPTIMAL ASSIGNMENT SUMMARY
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. HUNGARIAN 1-TO-1 MATCHING TABLEAU IS OPTIMAL
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssignmentResults;
