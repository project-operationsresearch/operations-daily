import React, { useState, useEffect } from 'react';
import StepNavigator from './StepNavigator';
import OptimalSummaryCard from './OptimalSummaryCard';
import { FractionValue } from './SimplexTableau';
import { exportModelToJSON, exportNetworkFlowToCSV } from '../../services/exportService';
import { useNumberFormat } from '../../context/NumberFormatContext';
import { formatNumericValue, formatEmbeddedFractions } from '../../services/numberFormatService';

/**
 * NetworkFlowResults
 * Generalized single-step presentation engine for Network Flow (Edmonds-Karp) models:
 * Given -> Individual Solution Steps -> Final Answer.
 */
const NetworkFlowResults = ({ results, edges = [] }) => {
  const { formatConfig } = useNumberFormat();
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    setActiveStep(0);
  }, [results]);

  if (!results) return null;

  const isDisconnected = Boolean(results.isDisconnected) || results.maxFlow === 0;
  const intermediateCount = results.augmentingPaths ? results.augmentingPaths.length : 0;
  // Total Steps: 1 (Canonical Given) + K (Augmenting Paths) + 1 (Final Table: Optimal Flows & Min-Cut) + 1 (Final Answer: Summary Only)
  const totalSteps = 1 + intermediateCount + 2;
  const safeStep = Math.min(Math.max(0, activeStep), totalSteps - 1);

  // Authoritative net arc flows computed by Edmonds-Karp engine
  const finalEdgeFlows = Array.isArray(results.edgeFlows) ? results.edgeFlows : [];

  // Nodes in T (unreachable from source in final residual network)
  const reachableSet = new Set(results.minCutReachable || []);
  const unreachableNodes = (results.nodes || []).filter((n) => !reachableSet.has(n));

  const currentStepObj =
    safeStep > 0 && safeStep <= intermediateCount
      ? results.augmentingPaths[safeStep - 1]
      : null;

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
          EDMONDS-KARP MAXIMUM FLOW ANALYSIS RESULTS
        </div>
      </div>

      {/* ── Stepper Navigation Bar ── */}
      <StepNavigator
        activeStep={safeStep}
        totalSteps={totalSteps}
        onStepChange={setActiveStep}
      />

      {/* ── STEP 1: INITIAL CAPACITATED NETWORK ARCS ── */}
      {safeStep === 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '12px 16px', borderRight: '1px solid var(--table-border)', width: '18%' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      CANONICAL GIVEN
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>ARC #</div>
                  </th>
                  <th style={{ padding: '12px 16px', borderRight: '1px solid var(--table-border)', width: '26%' }}>
                    FROM NODE (u)
                  </th>
                  <th style={{ padding: '12px 16px', borderRight: '1px solid var(--table-border)', width: '26%' }}>
                    TO NODE (v)
                  </th>
                  <th style={{ padding: '12px 16px', textAlign: 'right', width: '30%' }}>
                    CAPACITY UPPER BOUND (cᵤᵥ)
                  </th>
                </tr>
              </thead>
              <tbody>
                {edges.map((e, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                    <td style={{ padding: '10px 16px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)' }}>
                      #{idx + 1}
                    </td>
                    <td style={{ padding: '10px 16px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                      {e.from}
                    </td>
                    <td style={{ padding: '10px 16px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                      {e.to}
                    </td>
                    <td style={{ padding: '10px 16px', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)' }}>
                      <FractionValue value={e.capacity} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="solver-info-box">
            <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>SOURCE NODE (s): </span>
                <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>{results.source}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>SINK NODE (t): </span>
                <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>{results.sink}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>NETWORK ARCS: </span>
                <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>{edges.length} DIRECTED ARCS</span>
              </div>
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-dim)' }}>
              Initial flow baseline: fᵤᵥ = 0 on all arcs. Flow conservation requires ∑ fᵤᵥ = ∑ fᵥᵤ for all intermediate nodes.
              Edmonds-Karp uses breadth-first search (BFS) on the residual graph to discover shortest augmenting paths.
            </div>
          </div>

          <div style={{ paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              CANONICAL GIVEN: CAPACITATED NETWORK ARCS &amp; UPPER BOUNDS
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. FLOW CONSERVATION INITIALIZED (fᵤᵥ = 0)
            </div>
          </div>
        </div>
      )}

      {/* ── STEPS 2 .. K+1: EDMONDS-KARP AUGMENTING ITERATIONS ── */}
      {safeStep > 0 && safeStep <= intermediateCount && currentStepObj && (() => {
        const stepArcs = Array.isArray(currentStepObj.arcs)
          ? currentStepObj.arcs
          : currentStepObj.path.slice(0, -1).map((u, idx) => ({
              from: u,
              to: currentStepObj.path[idx + 1],
              isReverse: false,
            }));

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
            <div className="solver-table-wrapper">
              <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={thHeaderRowStyle}>
                    <th style={{ padding: '12px 16px', borderRight: '1px solid var(--table-border)', width: '18%' }}>
                      <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                        ITERATION {safeStep}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>AUGMENTING ARC</div>
                    </th>
                    <th style={{ padding: '12px 16px', borderRight: '1px solid var(--table-border)', width: '20%' }}>
                      FROM NODE (u)
                    </th>
                    <th style={{ padding: '12px 16px', borderRight: '1px solid var(--table-border)', width: '20%' }}>
                      TO NODE (v)
                    </th>
                    <th style={{ padding: '12px 16px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '20%' }}>
                      BOTTLENECK CAPACITY (Δ)
                    </th>
                    <th style={{ padding: '12px 16px', textAlign: 'right', width: '22%' }}>
                      AUGMENTATION TYPE
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stepArcs.map((arc, pIdx) => (
                    <tr key={pIdx} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                      <td style={{ padding: '10px 16px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)' }}>
                        ARC #{pIdx + 1}
                      </td>
                      <td style={{ padding: '10px 16px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                        {arc.from}
                      </td>
                      <td style={{ padding: '10px 16px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                        {arc.to}
                      </td>
                      <td style={{ padding: '10px 16px', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                        <FractionValue value={currentStepObj.bottleneck} />
                      </td>
                      <td style={{ padding: '10px 16px', textAlign: 'right', fontSize: '0.84rem', fontWeight: 700, color: arc.isReverse ? 'var(--warning-text)' : 'var(--text-main)' }}>
                        {arc.isReverse ? 'REVERSE RESIDUAL CANCELLATION' : 'FORWARD AUGMENTATION'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ background: 'var(--table-th-bg)', borderTop: '2px solid var(--table-border)', fontWeight: 800, color: 'var(--text-main)' }}>
                    <td colSpan={3} style={{ padding: '12px 16px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      PATH BOTTLENECK FLOW INCREMENT (Δ)
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '1rem', fontWeight: 900 }}>
                      +<FractionValue value={currentStepObj.bottleneck} />
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '0.86rem' }}>
                      CUMULATIVE: <FractionValue value={currentStepObj.cumulativeFlow} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Active Augmenting Path Chain Visual */}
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
              {currentStepObj.path.map((node, nIdx) => (
                <React.Fragment key={nIdx}>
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
                    {node}
                  </div>
                  {nIdx < currentStepObj.path.length - 1 && (
                    <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>➔</span>
                  )}
                </React.Fragment>
              ))}
            </div>

            <div className="solver-info-box">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', color: 'var(--text-main)', fontWeight: 700 }}>
                <span>ITERATION {safeStep} OF {results.augmentingPaths.length}:</span>
                <span>CUMULATIVE ROUTED FLOW = <FractionValue value={currentStepObj.cumulativeFlow} /></span>
              </div>
              <div style={{ color: 'var(--text-dim)' }}>{formatEmbeddedFractions(currentStepObj.desc, formatConfig)}</div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: '6px' }}>
                Bottleneck capacity calculation: Δ = min<sub>(u,v)</sub> [ c<sub>f</sub>(u,v) ] = {formatNumericValue(currentStepObj.bottleneck, formatConfig)}.
                Residual capacities on forward arcs are decremented by Δ and reverse arcs incremented by Δ.
              </div>
            </div>

            <div style={{ paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
                ITERATION {safeStep}: AUGMENTING PATH [{currentStepObj.path.join(' ➔ ')}]
              </div>
              <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
                SOLUTION IS FEASIBLE. RESIDUAL NETWORK CAPACITIES UPDATED
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── STEP K+2: FINAL SOLUTION STEP — OPTIMAL ARC FLOWS & MIN-CUT DUALITY ── */}
      {safeStep === intermediateCount + 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
          {isDisconnected && (
            <div className="status-banner-warning">
              ⚠ ZERO FLOW REACHED SINK: Source {results.source} and Sink {results.sink} have no positive-capacity path connecting them (F* = 0).
            </div>
          )}

          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)', width: '12%' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      OPTIMAL FLOW
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>ARC #</div>
                  </th>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)', width: '14%' }}>
                    FROM (u)
                  </th>
                  <th style={{ padding: '12px 14px', borderRight: '1px solid var(--table-border)', width: '14%' }}>
                    TO (v)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '15%' }}>
                    CAPACITY (cᵤᵥ)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '15%' }}>
                    NET FLOW (fᵤᵥ)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', borderRight: '1px solid var(--table-border)', width: '14%' }}>
                    RESIDUAL (c<sub>f</sub>)
                  </th>
                  <th style={{ padding: '12px 14px', textAlign: 'right', width: '16%' }}>
                    SATURATION STATUS
                  </th>
                </tr>
              </thead>
              <tbody>
                {finalEdgeFlows.map((arc, aIdx) => (
                  <tr
                    key={aIdx}
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      color: 'var(--text-dim)',
                      background: arc.isSaturated ? 'var(--surface-highlight)' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--table-border)' }}>
                      #{aIdx + 1}
                    </td>
                    <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                      {arc.from}
                    </td>
                    <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                      {arc.to}
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={arc.capacity} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={arc.flow} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', borderRight: '1px solid var(--border-subtle)' }}>
                      <FractionValue value={arc.residual} />
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                      {arc.isSaturated ? (
                        <span style={{ color: 'var(--text-main)', fontWeight: 900 }}>SATURATED (100%)</span>
                      ) : arc.flow > 0 ? (
                        <span style={{ color: 'var(--text-dim)', fontWeight: 600 }}>
                          PARTIAL ({arc.utilization}%)
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>ZERO (0%)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: 'var(--table-th-bg)', borderTop: '2px solid var(--table-border)', fontWeight: 800, color: 'var(--text-main)' }}>
                  <td colSpan={4} style={{ padding: '12px 14px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    TOTAL TERMINAL MAXIMAL FLOW (Z*)
                  </td>
                  <td style={{ padding: '12px 14px', textAlign: 'right', fontSize: '1.02rem', fontWeight: 900 }}>
                    <FractionValue value={results.maxFlow} />
                  </td>
                  <td colSpan={2} style={{ padding: '12px 14px', textAlign: 'right', fontSize: '0.86rem' }}>
                    EQUAL TO MIN-CUT CAPACITY (<FractionValue value={results.cutCapacity} />)
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '12px 16px', borderRight: '1px solid var(--table-border)', width: '20%' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      MIN-CUT DUALITY
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>CUT ARC #</div>
                  </th>
                  <th style={{ padding: '12px 16px', borderRight: '1px solid var(--table-border)', width: '25%' }}>
                    FROM NODE (S)
                  </th>
                  <th style={{ padding: '12px 16px', borderRight: '1px solid var(--table-border)', width: '25%' }}>
                    TO NODE (T)
                  </th>
                  <th style={{ padding: '12px 16px', textAlign: 'right', width: '30%' }}>
                    CAPACITY CONTRIBUTION
                  </th>
                </tr>
              </thead>
              <tbody>
                {(results.minCutEdges || []).length > 0 ? (
                  results.minCutEdges.map((e, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                      <td style={{ padding: '10px 16px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)' }}>
                        #{idx + 1}
                      </td>
                      <td style={{ padding: '10px 16px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                        {e.from}
                      </td>
                      <td style={{ padding: '10px 16px', fontWeight: 700, color: 'var(--text-main)', borderRight: '1px solid var(--border-subtle)' }}>
                        {e.to}
                      </td>
                      <td style={{ padding: '10px 16px', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)' }}>
                        <FractionValue value={e.capacity} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} style={{ padding: '12px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No positive-capacity arcs cross partition (S, T). Minimum cut capacity = 0.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr style={{ background: 'var(--table-th-bg)', borderTop: '2px solid var(--table-border)', fontWeight: 800, color: 'var(--text-main)' }}>
                  <td colSpan={3} style={{ padding: '12px 16px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    TOTAL MIN-CUT CAPACITY C(S,T)
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '1rem', fontWeight: 900 }}>
                    <FractionValue value={results.cutCapacity} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '12px', fontSize: '0.88rem' }}>
            <div className="solver-info-box">
              <div style={{ color: 'var(--text-main)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.82rem' }}>
                SOURCE-CONNECTED PARTITION (S)
              </div>
              <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.94rem' }}>
                [ {(results.minCutReachable || []).join(', ')} ]
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Nodes reachable from source in final residual network.
              </div>
            </div>

            <div className="solver-info-box">
              <div style={{ color: 'var(--text-main)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.82rem' }}>
                SINK-CONNECTED PARTITION (T)
              </div>
              <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.94rem' }}>
                [ {unreachableNodes.join(', ') || results.sink} ]
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Nodes disconnected from source due to arc capacity saturation.
              </div>
            </div>
          </div>

          <div style={{ paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              FINAL TABLE: OPTIMAL ARC FLOWS &amp; MIN-CUT DUALITY
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: isDisconnected ? 'var(--warning-text)' : 'var(--text-main)', textTransform: 'uppercase' }}>
              {isDisconnected
                ? 'ZERO AUGMENTING PATHS AVAILABLE BETWEEN SOURCE AND SINK'
                : 'SOLUTION IS FEASIBLE. RESIDUAL NETWORK SATURATION & MIN-CUT PARTITION VERIFIED'}
            </div>
          </div>
        </div>
      )}

      {/* ── FINAL ANSWER: EXECUTIVE SUMMARY ONLY ── */}
      {safeStep === totalSteps - 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
          {isDisconnected && (
            <div className="status-banner-warning">
              ⚠ ZERO FLOW REACHED SINK: Source {results.source} and Sink {results.sink} have no positive-capacity path connecting them (F* = 0).
            </div>
          )}

          <OptimalSummaryCard
            optimalZ={results.maxFlow}
            vectorNames={['Z', ...finalEdgeFlows.map((e) => `f_${e.from}_${e.to}`)]}
            vectorValues={[results.maxFlow, ...finalEdgeFlows.map((e) => e.flow)]}
            variables={finalEdgeFlows.reduce((acc, e) => {
              acc[`f_${e.from}_${e.to}`] = e.flow;
              return acc;
            }, {})}
            statusVariant={isDisconnected ? 'warning' : 'optimal'}
            csvLabel="EXPORT FLOWS (CSV) ⤓"
            onExportJSON={() =>
              exportModelToJSON(
                {
                  solver: 'Network Flow (Edmonds-Karp)',
                  source: results.source,
                  sink: results.sink,
                  maxFlow: results.maxFlow,
                  cutCapacity: results.cutCapacity,
                  isDisconnected,
                  edgeFlows: finalEdgeFlows,
                  minCutReachable: results.minCutReachable,
                  minCutEdges: results.minCutEdges,
                  augmentingPathsCount: results.augmentingPaths?.length || 0,
                },
                'network_flow_solution'
              )
            }
            onExportCSV={() => exportNetworkFlowToCSV(results)}
            extraMetrics={
              <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>MIN-CUT CAPACITY: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    C(S,T) = <FractionValue value={results.cutCapacity} />
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>DUALITY GAP: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    GAP = 0 (OPTIMAL)
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>AUGMENTING ITERATIONS: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    {results.augmentingPaths.length} PATHS
                  </span>
                </div>
              </div>
            }
          />

          <div style={{ paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              FINAL ANSWER: MAXIMUM FLOW SUMMARY
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: isDisconnected ? 'var(--warning-text)' : 'var(--text-main)', textTransform: 'uppercase' }}>
              {isDisconnected
                ? 'ZERO AUGMENTING PATHS AVAILABLE BETWEEN SOURCE AND SINK'
                : 'SOLUTION IS FEASIBLE. MAX-FLOW MIN-CUT EQUILIBRIUM ACHIEVED (GAP = 0)'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NetworkFlowResults;
