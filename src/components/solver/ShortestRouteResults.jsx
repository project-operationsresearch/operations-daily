import React, { useState, useEffect } from 'react';
import StepNavigator from './StepNavigator';
import OptimalSummaryCard from './OptimalSummaryCard';
import { FractionValue } from './SimplexTableau';
import { exportModelToJSON, exportShortestRouteToCSV } from '../../services/exportService';
import { useNumberFormat } from '../../context/NumberFormatContext';
import { formatEmbeddedFractions } from '../../services/numberFormatService';

/**
 * ShortestRouteResults
 * Generalized single-step presentation engine for Shortest Route models (Dijkstra's Algorithm):
 * Given -> Individual Solution Steps -> Final Answer.
 */
const ShortestRouteResults = ({ results, edges = [] }) => {
  const { formatConfig } = useNumberFormat();
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    setActiveStep(0);
  }, [results]);

  if (!results) return null;

  const isReachable =
    results.isReachable !== undefined
      ? Boolean(results.isReachable)
      : Boolean(results.path?.length) && Number.isFinite(results.totalDistance);

  const intermediateCount = results.steps ? results.steps.length : 0;
  // Step 1: Canonical Given Network Topology & Edge Weights
  // Steps 2 .. K+1: Individual Edge Relaxation Steps
  // Step K+2: Final Solution Step (Optimal Route Segments & Final Distance Vector)
  // Step K+3: Final Answer (Executive Summary & Compact Path Strip Only)
  const totalSteps = 1 + intermediateCount + 2;
  const safeStep = Math.min(Math.max(0, activeStep), totalSteps - 1);

  const rawMethod = "DIJKSTRA'S ALGORITHM";
  const headingTitle = `${rawMethod} Shortest Route Analysis Results`;

  // Itemized route segments using authoritative minimum parallel edge weights
  const routeSegments = [];
  if (isReachable && Array.isArray(results.path)) {
    let cumulative = 0;
    for (let i = 0; i < results.path.length - 1; i++) {
      const u = results.path[i];
      const v = results.path[i + 1];
      const key = `${u}->${v}`;
      let w = results.edgeWeights?.[key];
      if (w === undefined) {
        const matching = (edges || [])
          .filter((e) => e.from?.trim().toUpperCase() === u && e.to?.trim().toUpperCase() === v)
          .map((e) => Number(e.weight))
          .filter(Number.isFinite);
        w = matching.length > 0 ? Math.min(...matching) : 0;
      }
      cumulative += w;
      routeSegments.push({
        varName: `X_${u}_${v}`,
        from: u,
        to: v,
        weight: w,
        cumulative,
      });
    }
  }

  const currentRelaxationStep =
    safeStep > 0 && safeStep <= intermediateCount
      ? results.steps[safeStep - 1]
      : null;

  // Vector formulation for OptimalSummaryCard
  const vectorNames = isReachable
    ? ['Z', ...routeSegments.map((seg) => seg.varName)]
    : ['D*'];
  const vectorValues = isReachable
    ? [results.totalDistance, ...routeSegments.map(() => 1)]
    : ['∞'];
  const variablesMap = {};
  if (isReachable) {
    routeSegments.forEach((seg) => {
      variablesMap[seg.varName] = 1;
    });
  }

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

      {/* ── STEP 1: INITIAL NETWORK FORMULATION ── */}
      {safeStep === 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '10px 12px' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      CANONICAL GIVEN
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>EDGE #</div>
                  </th>
                  <th style={{ padding: '10px 8px' }}>FROM NODE</th>
                  <th style={{ padding: '10px 8px' }}>TO NODE</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>WEIGHT / DISTANCE</th>
                </tr>
              </thead>
              <tbody>
                {edges.map((e, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                    <td style={{ padding: '8px 12px', fontWeight: 700, color: 'var(--text-main)' }}>#{idx + 1}</td>
                    <td style={{ padding: '8px', fontWeight: 700, color: 'var(--text-main)' }}>{e.from}</td>
                    <td style={{ padding: '8px', fontWeight: 700, color: 'var(--text-main)' }}>{e.to}</td>
                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700 }}><FractionValue value={e.weight} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="solver-info-box">
            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>SOURCE NODE (s): </span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{results.source}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>TARGET NODE (t): </span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{results.target}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>TOTAL NODES: </span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{results.allNodes?.length || 0}</span>
              </div>
            </div>
            <div style={{ color: 'var(--text-dim)', fontSize: '0.88rem' }}>
              Dijkstra initialization: tentative distance d({results.source}) = 0; d(v) = ∞ for all other nodes v ≠ {results.source}.
            </div>
          </div>

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              CANONICAL GIVEN: INITIAL NETWORK STATE &amp; NODE INITIALIZATION
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. SOURCE LABELED, TENTATIVE DISTANCES INITIALIZED
            </div>
          </div>
        </div>
      )}

      {/* ── STEPS 2 .. K+1: INDIVIDUAL EDGE RELAXATION STEP ── */}
      {safeStep > 0 && safeStep <= intermediateCount && currentRelaxationStep && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '10px 12px' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      ITERATION {safeStep}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>NODE IDENTIFIER</div>
                  </th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>DISTANCE FROM {results.source} (d)</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>RELAXATION STATUS</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(currentRelaxationStep.distances || {}).map(([node, dist]) => {
                  const isUpdated = node === currentRelaxationStep.relaxedNode;
                  return (
                    <tr
                      key={node}
                      style={{
                        borderBottom: '1px solid var(--border-subtle)',
                        background: isUpdated ? 'var(--surface-highlight)' : 'transparent',
                        color: 'var(--text-dim)',
                      }}
                    >
                      <td style={{ padding: '8px 12px', fontWeight: 700, color: isUpdated ? 'var(--text-main)' : 'var(--text-dim)' }}>
                        {node}
                      </td>
                      <td style={{ padding: '8px', textAlign: 'right', fontWeight: isUpdated ? 800 : 500, color: isUpdated ? 'var(--text-main)' : 'var(--text-dim)' }}>
                        {!Number.isFinite(dist) ? '∞' : <FractionValue value={dist} />}
                      </td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>
                        {isUpdated ? (
                          <span style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.82rem' }}>
                            JUST RELAXED
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>UNCHANGED</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="solver-info-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '0.88rem', fontWeight: 800, letterSpacing: '0.1em', color: 'var(--text-main)' }}>
                {currentRelaxationStep.relaxedNode
                  ? `ITERATION ${safeStep}: EDGE RELAXATION [${currentRelaxationStep.currentNode} ➔ ${currentRelaxationStep.relaxedNode}]`
                  : `ITERATION ${safeStep}: SOURCE NODE INITIALIZATION [${currentRelaxationStep.currentNode}]`}
              </span>
              {currentRelaxationStep.relaxedNode && (
                <span style={{ fontSize: '0.84rem', color: 'var(--text-main)', fontWeight: 700 }}>
                  TENTATIVE DISTANCE d({currentRelaxationStep.relaxedNode}) = <FractionValue value={currentRelaxationStep.newDistance} />
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-dim)' }}>
              {formatEmbeddedFractions(currentRelaxationStep.desc, formatConfig)}
            </div>
            {currentRelaxationStep.relaxedNode && (
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Relaxation Formula: d({currentRelaxationStep.relaxedNode}) = min[d({currentRelaxationStep.relaxedNode}), d({currentRelaxationStep.currentNode}) + w({currentRelaxationStep.currentNode}, {currentRelaxationStep.relaxedNode})]
              </div>
            )}
          </div>

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              {currentRelaxationStep.relaxedNode
                ? `ITERATION ${safeStep}: EDGE RELAXATION [${currentRelaxationStep.currentNode} ➔ ${currentRelaxationStep.relaxedNode}]`
                : `ITERATION ${safeStep}: DIJKSTRA SOURCE INITIALIZATION`}
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. TENTATIVE DISTANCES UPDATED
            </div>
          </div>
        </div>
      )}

      {/* ── STEP K+2: FINAL SOLUTION STEP — OPTIMAL ROUTE SEGMENTS & FINAL DISTANCES ── */}
      {safeStep === intermediateCount + 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
          {!isReachable && (
            <div className="status-banner-error">
              ⚠ TARGET UNREACHABLE — NO DIRECTED PATH EXISTS FROM {results.source} TO {results.target} (d({results.target}) = ∞).
            </div>
          )}

          {isReachable && routeSegments.length > 0 && (
            <div className="solver-table-wrapper">
              <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={thHeaderRowStyle}>
                    <th style={{ padding: '10px 12px' }}>
                      <div style={{ fontWeight: 800, fontSize: '0.86rem' }}>OPTIMAL ROUTE</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>SEGMENT #</div>
                    </th>
                    <th style={{ padding: '10px 8px' }}>FROM NODE</th>
                    <th style={{ padding: '10px 8px' }}>TO NODE</th>
                    <th style={{ padding: '10px 8px', textAlign: 'right' }}>EDGE WEIGHT (wᵤᵥ)</th>
                    <th style={{ padding: '10px 8px', textAlign: 'right' }}>CUMULATIVE DISTANCE</th>
                  </tr>
                </thead>
                <tbody>
                  {routeSegments.map((seg, sIdx) => (
                    <tr key={sIdx} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                      <td style={{ padding: '8px 12px', fontWeight: 700, color: 'var(--text-main)' }}>#{sIdx + 1}</td>
                      <td style={{ padding: '8px', fontWeight: 700, color: 'var(--text-main)' }}>{seg.from}</td>
                      <td style={{ padding: '8px', fontWeight: 700, color: 'var(--text-main)' }}>{seg.to}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}><FractionValue value={seg.weight} /></td>
                      <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)' }}>
                        <FractionValue value={seg.cumulative} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ background: 'var(--table-th-bg)', borderTop: '2px solid var(--table-border)', fontWeight: 800, color: 'var(--text-main)' }}>
                    <td colSpan={3} style={{ padding: '10px 12px' }}>TOTAL SHORTEST DISTANCE (Z*)</td>
                    <td style={{ padding: '10px 8px', textAlign: 'right' }}>{routeSegments.length} EDGES</td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', fontSize: '0.94rem' }}>
                      <FractionValue value={results.totalDistance} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '10px 12px' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.86rem' }}>FINAL DISTANCES</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>NODE ID</div>
                  </th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>SHORTEST DISTANCE FROM {results.source} (d)</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>OPTIMAL PATH STATUS</th>
                </tr>
              </thead>
              <tbody>
                {(results.allNodes || []).map((node) => {
                  const dist = results.distances[node];
                  const isInf = !Number.isFinite(dist);
                  const onPath = isReachable && results.path.includes(node);
                  return (
                    <tr
                      key={node}
                      style={{
                        borderBottom: '1px solid var(--border-subtle)',
                        background: onPath ? 'var(--surface-highlight)' : 'transparent',
                        color: 'var(--text-dim)',
                      }}
                    >
                      <td style={{ padding: '8px 12px', fontWeight: 700, color: onPath ? 'var(--text-main)' : 'var(--text-dim)' }}>
                        {node}
                      </td>
                      <td style={{ padding: '8px', textAlign: 'right', fontWeight: onPath ? 800 : 500, color: isInf ? 'var(--error-text)' : onPath ? 'var(--text-main)' : 'var(--text-dim)' }}>
                        {isInf ? '∞' : <FractionValue value={dist} />}
                      </td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>
                        {onPath ? (
                          <span style={{ color: 'var(--text-main)', fontWeight: 800 }}>ON OPTIMAL PATH</span>
                        ) : isInf ? (
                          <span style={{ color: 'var(--error-text)', fontWeight: 700 }}>UNREACHABLE</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>OFF PATH</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: isReachable ? 'var(--text-main)' : 'var(--error-text)', textTransform: 'uppercase' }}>
              FINAL TABLE: {isReachable ? 'OPTIMAL ROUTE SEGMENTS & COMPLETE DISTANCE VECTOR d(v)' : 'FINAL NETWORK DISTANCE VECTOR d(v)'}
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: isReachable ? 'var(--text-main)' : 'var(--error-text)', textTransform: 'uppercase' }}>
              {isReachable
                ? 'DIJKSTRA PERMANENT LABELS CONVERGED. ALL SHORTEST DISTANCES FINALIZED'
                : 'TARGET UNREACHABLE. NO FEASIBLE PATH FROM SOURCE TO TARGET'}
            </div>
          </div>
        </div>
      )}

      {/* ── FINAL ANSWER: EXECUTIVE SUMMARY ONLY ── */}
      {safeStep === totalSteps - 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
          {!isReachable && (
            <div className="status-banner-error">
              ⚠ TARGET UNREACHABLE — NO DIRECTED PATH EXISTS FROM {results.source} TO {results.target} (d({results.target}) = ∞).
            </div>
          )}

          {/* Compact Sequential Path Chain Strip */}
          <div
            style={{
              padding: '14px 16px',
              border: `1px solid ${isReachable ? 'var(--table-border)' : 'var(--error-border)'}`,
              background: isReachable ? 'var(--surface-subtle)' : 'var(--error-bg)',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            {isReachable ? (
              results.path.map((node, i) => (
                <React.Fragment key={i}>
                  <div
                    style={{
                      padding: '6px 14px',
                      border: '1px solid var(--table-border)',
                      background: 'var(--table-th-bg)',
                      fontWeight: 900,
                      fontSize: '0.92rem',
                      color: 'var(--text-main)',
                      borderRadius: '3px',
                    }}
                  >
                    {node}
                  </div>
                  {i < results.path.length - 1 && (
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-main)' }}>➔</span>
                  )}
                </React.Fragment>
              ))
            ) : (
              <div style={{ color: 'var(--error-text)', fontWeight: 700, fontSize: '0.88rem' }}>
                Target node {results.target} is not reachable from source node {results.source}.
              </div>
            )}
          </div>

          <OptimalSummaryCard
            optimalZ={isReachable ? results.totalDistance : '∞'}
            vectorNames={vectorNames}
            vectorValues={vectorValues}
            variables={variablesMap}
            statusVariant={isReachable ? 'optimal' : 'error'}
            vectorLabel={isReachable ? 'OPTIMAL VALUES' : 'REACHABILITY STATUS'}
            csvLabel="EXPORT ROUTE (CSV) ⤓"
            onExportJSON={() =>
              exportModelToJSON(
                {
                  solver: 'Shortest Route (Dijkstra)',
                  source: results.source,
                  target: results.target,
                  isReachable,
                  totalDistance: isReachable ? results.totalDistance : null,
                  path: results.path,
                  routeSegments,
                  distances: results.distances,
                },
                'shortest_route_solution'
              )
            }
            onExportCSV={() => exportShortestRouteToCSV(results)}
            extraMetrics={
              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>PATH REACHABILITY: </span>
                  <span style={{ fontWeight: 800, color: isReachable ? 'var(--text-main)' : 'var(--error-text)' }}>
                    {isReachable ? 'OPTIMAL SHORTEST ROUTE VERIFIED' : 'TARGET DISCONNECTED'}
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>PATH HORIZON: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    {isReachable ? `${results.path.length} NODES (${results.path.length - 1} EDGES)` : '0 EDGES'}
                  </span>
                </div>
              </div>
            }
          />

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: isReachable ? 'var(--text-main)' : 'var(--error-text)', textTransform: 'uppercase' }}>
              FINAL ANSWER: {isReachable ? 'OPTIMAL SHORTEST ROUTE SUMMARY' : 'DISCONNECTED NETWORK TOPOLOGY'}
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: isReachable ? 'var(--text-main)' : 'var(--error-text)', textTransform: 'uppercase' }}>
              {isReachable
                ? 'SHORTEST ROUTE DISCOVERED. NETWORK PATH IS OPTIMAL'
                : 'TARGET UNREACHABLE. NO FEASIBLE PATH FROM SOURCE TO TARGET'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShortestRouteResults;
