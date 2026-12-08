import React, { useState, useEffect } from 'react';
import StepNavigator from './StepNavigator';
import OptimalSummaryCard from './OptimalSummaryCard';
import { FractionValue } from './SimplexTableau';
import { exportModelToJSON, exportTransportationToCSV } from '../../services/exportService';
import { toSubscriptDigits } from '../../services/mathFormatting';
import { useNumberFormat } from '../../context/NumberFormatContext';
import { formatNumericValue, formatEmbeddedFractions } from '../../services/numberFormatService';

/**
 * TransportationResults
 * Generalized single-step presentation engine for Transportation models:
 * Given -> Individual Solution Steps -> Final Answer.
 */
const TransportationResults = ({ results, sources = [], dests = [], isMax = false }) => {
  const { formatConfig } = useNumberFormat();
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    setActiveStep(0);
  }, [results]);

  if (!results) return null;

  const numRows = results.balancedCost.length;
  const numCols = results.balancedCost[0].length;
  const totalSupp = results.balancedSupply.reduce((a, b) => a + b, 0);
  const totalDem = results.balancedDemand.reduce((a, b) => a + b, 0);
  const dummyType = String(results.dummyAdded?.type || '').toUpperCase();

  const getSourceLabel = (ri) =>
    ri < sources.length
      ? sources[ri]
      : dummyType === 'SOURCE'
      ? 'DUMMY ORIGIN'
      : `Y${toSubscriptDigits(ri + 1)}`;

  const getDestLabel = (ci) =>
    ci < dests.length
      ? dests[ci]
      : dummyType.startsWith('DEST')
      ? 'DUMMY DEST'
      : `X${toSubscriptDigits(ci + 1)}`;

  const resolvedSourceLabels = Array.from({ length: numRows }, (_, ri) => getSourceLabel(ri));
  const resolvedDestLabels = Array.from({ length: numCols }, (_, ci) => getDestLabel(ci));

  // Steps definition:
  // Step 1: Canonical Given & Rim Equilibrium Verification
  // Steps 2 .. K+1: Individual Allocation & Stepping Stone Steps
  // Step K+2: Final Solution Step (Optimal Allocation Tableau & Route Manifest)
  // Step K+3: Final Answer (Executive Summary Only)
  const intermediateCount = results.steps ? results.steps.length : 0;
  const totalSteps = 1 + intermediateCount + 2;
  const safeStep = Math.min(Math.max(0, activeStep), totalSteps - 1);

  const rawMethod = results.method || 'NORTH-WEST CORNER';
  const typeLabel = isMax ? 'Maximization' : 'Minimization';
  const unitMetricLabel = isMax ? 'UNIT PROFIT' : 'UNIT COST';
  const subtotalMetricLabel = isMax ? 'SUBTOTAL PROFIT' : 'SUBTOTAL COST';
  const headingTitle = `${rawMethod} ${typeLabel} Analysis Results`;

  // Occupied basic cells check
  const occupiedCells = results.allocations.reduce(
    (acc, row) => acc + row.filter((v) => v > 0).length,
    0
  );
  const requiredBfsCells = numRows + numCols - 1;
  const isDegenerate = occupiedCells < requiredBfsCells;

  // Build active manifest of non-zero routes from final allocations
  const routeManifest = [];
  results.allocations.forEach((row, ri) => {
    row.forEach((qty, ci) => {
      if (qty > 0) {
        const unitCost = results.balancedCost[ri][ci];
        routeManifest.push({
          varName: `X${ri + 1}${ci + 1}`,
          src: getSourceLabel(ri),
          dst: getDestLabel(ci),
          qty,
          cost: unitCost,
          subtotal: qty * unitCost,
        });
      }
    });
  });

  // Calculate allocation matrix for intermediate step (handles both BFS allocations & Stepping Stone loop shifts)
  let currentAllocations = Array.from({ length: numRows }, () =>
    new Array(numCols).fill(0)
  );
  let currentIntermediateStep = null;

  if (safeStep >= intermediateCount + 1) {
    currentAllocations = results.allocations;
  } else if (safeStep > 0 && safeStep <= intermediateCount) {
    const interIdx = safeStep - 1;
    currentIntermediateStep = results.steps[interIdx];
    for (let s = 0; s <= interIdx; s++) {
      const st = results.steps[s];
      if (!st) continue;
      if (st.isImprovement) {
        if (!st.isOptimalCheck && Array.isArray(st.loop)) {
          const theta = st.allocated || 0;
          st.loop.forEach(([lr, lc], k) => {
            if (k % 2 === 0) {
              currentAllocations[lr][lc] += theta;
            } else {
              currentAllocations[lr][lc] = Math.max(0, currentAllocations[lr][lc] - theta);
            }
          });
        }
      } else if (st.cell) {
        currentAllocations[st.cell[0]][st.cell[1]] = st.allocated;
      }
    }
  }

  // Vector formulation for OptimalSummaryCard
  const vectorNames = ['Z', ...routeManifest.map((r) => r.varName)];
  const vectorValues = [results.totalCost, ...routeManifest.map((r) => r.qty)];
  const variablesMap = {};
  routeManifest.forEach((r) => {
    variablesMap[r.varName] = r.qty;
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

      {/* ── STEP 1: INITIAL PROBLEM FORMULATION & RIM CONDITIONS ── */}
      {safeStep === 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'center', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '10px 12px', borderRight: '1px solid var(--table-border)', textAlign: 'left' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      CANONICAL GIVEN
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>ORIGIN \ DEST</div>
                  </th>
                  {results.balancedDemand.map((_, ci) => (
                    <th key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--table-border)' }}>
                      {getDestLabel(ci)}
                    </th>
                  ))}
                  <th style={{ padding: '10px 8px' }}>SUPPLY (aᵢ)</th>
                </tr>
              </thead>
              <tbody>
                {results.balancedSupply.map((sup, ri) => (
                  <tr key={ri} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '10px 8px', fontWeight: 700, borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)', color: 'var(--text-main)' }}>
                      {getSourceLabel(ri)}
                    </td>
                    {results.balancedDemand.map((_, ci) => (
                      <td key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--border-subtle)' }}>
                        <div style={{ fontSize: '0.84rem', color: 'var(--text-dim)', fontWeight: 600 }}>
                          c = <FractionValue value={results.balancedCost[ri][ci]} />
                        </div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>—</div>
                      </td>
                    ))}
                    <td style={{ padding: '10px 8px', fontWeight: 700, color: 'var(--text-dim)' }}><FractionValue value={sup} /></td>
                  </tr>
                ))}
                <tr style={{ background: 'var(--surface-subtle)', fontWeight: 700 }}>
                  <td style={{ padding: '10px 8px', borderRight: '1px solid var(--table-border)' }}>DEMAND (bⱼ)</td>
                  {results.balancedDemand.map((dem, ci) => (
                    <td key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                      <FractionValue value={dem} />
                    </td>
                  ))}
                  <td style={{ padding: '10px 8px', color: 'var(--text-main)' }}>∑ = <FractionValue value={totalSupp} /></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="solver-info-box">
            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>TOTAL SUPPLY (∑aᵢ): </span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{totalSupp} UNITS</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>TOTAL DEMAND (∑bⱼ): </span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{totalDem} UNITS</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>RIM FEASIBILITY: </span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                  {results.dummyAdded ? 'BALANCED VIA DUMMY SLACK (∑S = ∑D)' : 'BALANCED RIM (∑S = ∑D)'}
                </span>
              </div>
            </div>

            {results.dummyAdded ? (
              <div className="status-banner-info">
                ℹ Adjusted with {results.dummyAdded.name} of {results.dummyAdded.amount} units at c = 0 to satisfy transportation rim feasibility.
              </div>
            ) : (
              <div style={{ color: 'var(--text-dim)', fontSize: '0.88rem' }}>
                Rim equilibrium verified: Total origin supply equals total destination demand. Initial basic feasible solution can proceed.
              </div>
            )}
          </div>

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              CANONICAL GIVEN: INITIAL TRANSPORTATION MATRIX &amp; RIM BALANCES
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              {results.dummyAdded
                ? 'SOLUTION IS FEASIBLE. RIM BALANCED VIA DUMMY SLACK'
                : 'SOLUTION IS FEASIBLE. RIM CONDITIONS EQUILIBRIUM SATISFIED'}
            </div>
          </div>
        </div>
      )}

      {/* ── STEPS 2 .. K+1: INDIVIDUAL ALLOCATION / STEPPING STONE STEP ── */}
      {safeStep > 0 && safeStep <= intermediateCount && currentIntermediateStep && (() => {
        const loopMap = new Map();
        if (currentIntermediateStep.isImprovement && Array.isArray(currentIntermediateStep.loop)) {
          currentIntermediateStep.loop.forEach(([lr, lc], k) => {
            loopMap.set(`${lr},${lc}`, k % 2 === 0 ? '+' : '−');
          });
        }
        const cellR = currentIntermediateStep.cell?.[0] ?? 0;
        const cellC = currentIntermediateStep.cell?.[1] ?? 0;
        const isOptCheck = Boolean(currentIntermediateStep.isOptimalCheck);

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
            <div className="solver-table-wrapper">
              <table className="solver-table-full" style={{ textAlign: 'center', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={thHeaderRowStyle}>
                    <th style={{ padding: '10px 12px', borderRight: '1px solid var(--table-border)', textAlign: 'left' }}>
                      <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                        ITERATION {safeStep}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>ORIGIN \ DEST</div>
                    </th>
                    {results.balancedDemand.map((_, ci) => (
                      <th key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--table-border)' }}>
                        {getDestLabel(ci)}
                      </th>
                    ))}
                    <th style={{ padding: '10px 8px' }}>SUPPLY</th>
                  </tr>
                </thead>
                <tbody>
                  {results.balancedSupply.map((sup, ri) => {
                    const rowSum = currentAllocations[ri].reduce((a, b) => a + b, 0);
                    return (
                      <tr key={ri} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '10px 8px', fontWeight: 700, borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)', color: 'var(--text-main)' }}>
                          {getSourceLabel(ri)}
                        </td>
                        {results.balancedDemand.map((_, ci) => {
                          const alloc = currentAllocations[ri][ci];
                          const isCurrent = !isOptCheck && cellR === ri && cellC === ci;
                          const loopSign = loopMap.get(`${ri},${ci}`);
                          const unitCost = results.balancedCost[ri][ci];

                          return (
                            <td
                              key={ci}
                              style={{
                                padding: '10px 8px',
                                borderRight: '1px solid var(--border-subtle)',
                                position: 'relative',
                                height: '58px',
                                minWidth: '88px',
                                background: isCurrent
                                  ? 'var(--surface-highlight)'
                                  : loopSign
                                  ? 'var(--surface-elevated)'
                                  : alloc > 0
                                  ? 'var(--surface-subtle)'
                                  : 'transparent',
                                outline: isCurrent ? '2px solid var(--text-main)' : 'none',
                              }}
                            >
                              <div style={{ position: 'absolute', top: '3px', right: '6px', fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>
                                c=<FractionValue value={unitCost} />
                              </div>
                              {loopSign && (
                                <div style={{ position: 'absolute', top: '3px', left: '6px', fontSize: '0.78rem', fontWeight: 900, color: loopSign === '+' ? 'var(--text-main)' : 'var(--warning-text)' }}>
                                  {loopSign}θ
                                </div>
                              )}
                              <div style={{ marginTop: '10px' }}>
                                {alloc > 0 ? (
                                  <span style={{ fontWeight: 800, fontSize: '0.94rem', color: 'var(--text-main)' }}>
                                    <FractionValue value={alloc} />
                                  </span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>—</span>
                                )}
                              </div>
                            </td>
                          );
                        })}
                        <td style={{ padding: '8px', background: 'var(--surface-subtle)' }}>
                          <span style={{ fontWeight: 700, color: 'var(--text-main)' }}><FractionValue value={rowSum} /></span>
                          <span style={{ fontSize: '0.80rem', color: 'var(--text-muted)' }}> / <FractionValue value={sup} /></span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="solver-info-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)' }}>
                  {isOptCheck
                    ? 'STEPPING STONE OPTIMALITY VERIFICATION'
                    : currentIntermediateStep.isImprovement
                    ? `STEPPING STONE REALLOCATION: ENTERING CELL (Y${toSubscriptDigits(cellR + 1)}, X${toSubscriptDigits(cellC + 1)})`
                    : `ALLOCATION ARITHMETIC: CELL (Y${toSubscriptDigits(cellR + 1)}, X${toSubscriptDigits(cellC + 1)})`}
                </span>
                {!isOptCheck && (
                  <span style={{ fontSize: '0.84rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                    {currentIntermediateStep.isImprovement
                      ? `OPPORTUNITY INDEX: ${formatNumericValue(currentIntermediateStep.improvementIndex, formatConfig)} | SHIFTED θ = ${formatNumericValue(currentIntermediateStep.allocated, formatConfig)}`
                      : `${isMax ? 'PROFIT' : 'COST'} INCREMENT: +${formatNumericValue(currentIntermediateStep.allocated * currentIntermediateStep.unitCost, formatConfig)}`}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-dim)' }}>
                {formatEmbeddedFractions(currentIntermediateStep.desc, formatConfig)}
              </div>
              {!currentIntermediateStep.isImprovement && (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  ALLOCATION: {formatNumericValue(currentIntermediateStep.allocated, formatConfig)} units × {unitMetricLabel.toLowerCase()} {formatNumericValue(currentIntermediateStep.unitCost, formatConfig)} = {formatNumericValue(currentIntermediateStep.allocated * currentIntermediateStep.unitCost, formatConfig)}
                </div>
              )}
            </div>

            <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
                ITERATION {safeStep}: {rawMethod} {currentIntermediateStep.isImprovement ? 'OPTIMALITY STEP' : 'BASIC CELL OCCUPANCY'}
              </div>
              <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
                {isOptCheck
                  ? 'SOLUTION IS OPTIMAL. ALL CLOSED-LOOP OPPORTUNITY INDICES ARE NON-NEGATIVE'
                  : 'SOLUTION IS FEASIBLE. CELL ALLOCATION EXECUTED'}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── STEP K+2: FINAL SOLUTION STEP — OPTIMAL TABLEAU & ROUTE MANIFEST ── */}
      {safeStep === intermediateCount + 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '4px' }}>
          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'center', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '10px 12px', borderRight: '1px solid var(--table-border)', textAlign: 'left' }}>
                    <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.1em' }}>
                      OPTIMAL TABLEAU
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>ORIGIN \ DEST</div>
                  </th>
                  {results.balancedDemand.map((_, ci) => (
                    <th key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--table-border)' }}>
                      {getDestLabel(ci)}
                    </th>
                  ))}
                  <th style={{ padding: '10px 8px' }}>SUPPLY (aᵢ)</th>
                </tr>
              </thead>
              <tbody>
                {results.balancedSupply.map((sup, ri) => {
                  const rowTotal = results.allocations[ri].reduce((a, b) => a + b, 0);
                  return (
                    <tr key={ri} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '10px 8px', fontWeight: 700, borderRight: '1px solid var(--table-border)', background: 'var(--surface-subtle)', color: 'var(--text-main)' }}>
                        {getSourceLabel(ri)}
                      </td>
                      {results.balancedDemand.map((_, ci) => {
                        const alloc = results.allocations[ri][ci];
                        const unitCost = results.balancedCost[ri][ci];
                        return (
                          <td
                            key={ci}
                            style={{
                              padding: '10px 8px',
                              borderRight: '1px solid var(--border-subtle)',
                              position: 'relative',
                              height: '58px',
                              minWidth: '88px',
                              background: alloc > 0 ? 'var(--surface-highlight)' : 'transparent',
                            }}
                          >
                            <div style={{ position: 'absolute', top: '3px', right: '6px', fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>
                              c=<FractionValue value={unitCost} />
                            </div>
                            <div style={{ marginTop: '10px' }}>
                              {alloc > 0 ? (
                                <>
                                  <span style={{ fontWeight: 900, fontSize: '0.96rem', color: 'var(--text-main)' }}>
                                    <FractionValue value={alloc} />
                                  </span>
                                  <span style={{ fontSize: '0.80rem', display: 'block', color: 'var(--text-dim)', fontWeight: 600 }}>
                                    (<FractionValue value={alloc * unitCost} />)
                                  </span>
                                </>
                              ) : (
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>—</span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                      <td style={{ padding: '8px', background: 'var(--surface-subtle)', fontWeight: 700, color: 'var(--text-main)' }}>
                        <FractionValue value={rowTotal} />
                      </td>
                    </tr>
                  );
                })}
                <tr style={{ background: 'var(--surface-subtle)', fontWeight: 700 }}>
                  <td style={{ padding: '10px 8px', borderRight: '1px solid var(--table-border)' }}>DEMAND (bⱼ)</td>
                  {results.balancedDemand.map((_, ci) => {
                    const colTotal = results.allocations.reduce((acc, row) => acc + row[ci], 0);
                    return (
                      <td key={ci} style={{ padding: '10px 8px', borderRight: '1px solid var(--border-subtle)', color: 'var(--text-main)' }}>
                        <FractionValue value={colTotal} />
                      </td>
                    );
                  })}
                  <td style={{ padding: '10px 8px', color: 'var(--text-main)' }}>∑ = <FractionValue value={totalSupp} /></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="solver-table-wrapper">
            <table className="solver-table-full" style={{ textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={thHeaderRowStyle}>
                  <th style={{ padding: '10px 12px' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.86rem' }}>ROUTE MANIFEST</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>PAIR #</div>
                  </th>
                  <th style={{ padding: '10px 8px' }}>ORIGIN (i)</th>
                  <th style={{ padding: '10px 8px' }}>DESTINATION (j)</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>UNITS SHIPPED (xᵢⱼ)</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>{unitMetricLabel} (cᵢⱼ)</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>{subtotalMetricLabel}</th>
                </tr>
              </thead>
              <tbody>
                {routeManifest.map((route, rIdx) => (
                  <tr key={rIdx} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)' }}>
                    <td style={{ padding: '8px 12px', fontWeight: 700, color: 'var(--text-main)' }}>#{rIdx + 1}</td>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{route.src}</td>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{route.dst}</td>
                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)' }}><FractionValue value={route.qty} /></td>
                    <td style={{ padding: '8px', textAlign: 'right' }}><FractionValue value={route.cost} /></td>
                    <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, color: 'var(--text-main)' }}>
                      <FractionValue value={route.subtotal} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: 'var(--table-th-bg)', borderTop: '2px solid var(--table-border)', fontWeight: 800, color: 'var(--text-main)' }}>
                  <td colSpan={3} style={{ padding: '10px 12px' }}>
                    TOTAL TRANSPORTATION {isMax ? 'PROFIT' : 'FREIGHT'} (Z*)
                  </td>
                  <td style={{ padding: '10px 8px', textAlign: 'right' }}>
                    <FractionValue value={routeManifest.reduce((acc, r) => acc + r.qty, 0)} /> UNITS
                  </td>
                  <td style={{ padding: '10px 8px', textAlign: 'right' }}>—</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', fontSize: '0.94rem' }}>
                    <FractionValue value={results.totalCost} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              FINAL TABLEAU: OPTIMAL TRANSPORTATION SCHEDULE &amp; ROUTE MANIFEST
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. ALL RIM BALANCES SATISFIED ({occupiedCells} / {requiredBfsCells} BASIC CELLS)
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
            csvLabel="EXPORT TABLEAU (CSV) ⤓"
            onExportJSON={() =>
              exportModelToJSON(
                {
                  solver: 'Transportation Problem',
                  method: rawMethod,
                  isMax,
                  totalCost: results.totalCost,
                  supply: results.balancedSupply,
                  demand: results.balancedDemand,
                  balancedCost: results.balancedCost,
                  allocations: results.allocations,
                  occupiedCells,
                  requiredBfsCells,
                  isDegenerate,
                  routeManifest,
                },
                'transportation_solution'
              )
            }
            onExportCSV={() =>
              exportTransportationToCSV(results, resolvedSourceLabels, resolvedDestLabels)
            }
            extraMetrics={
              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>BFS CLASSIFICATION: </span>
                  <span style={{ fontWeight: 800, color: isDegenerate ? 'var(--warning-text)' : 'var(--text-main)' }}>
                    {isDegenerate ? 'DEGENERATE BFS' : 'NON-DEGENERATE BFS'}
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>BASIC OCCUPIED CELLS: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    {occupiedCells} / {requiredBfsCells} (m + n − 1)
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>TOTAL SHIPPED VOLUME: </span>
                  <span style={{ fontWeight: 800, color: 'var(--text-main)' }}>
                    {totalSupp} UNITS
                  </span>
                </div>
              </div>
            }
          />

          <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              FINAL ANSWER: OPTIMAL TRANSPORTATION SUMMARY
            </div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--text-main)', textTransform: 'uppercase' }}>
              SOLUTION IS FEASIBLE. TRANSPORTATION SCHEDULE COMPLETE ({occupiedCells} / {requiredBfsCells} BASIC CELLS)
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransportationResults;
