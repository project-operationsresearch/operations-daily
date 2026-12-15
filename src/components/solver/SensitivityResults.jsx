import React, { useState, useEffect } from 'react';
import SimplexTableau, { FractionValue } from './SimplexTableau';
import StepNavigator from './StepNavigator';
import OptimalSummaryCard from './OptimalSummaryCard';
import { displayVariable, toSubscriptDigits } from '../../services/mathFormatting';
import { exportModelToJSON, exportSensitivityToCSV } from '../../services/exportService';
import { useNumberFormat } from '../../context/NumberFormatContext';
import { formatNumericValue, formatEmbeddedFractions } from '../../services/numberFormatService';

/**
 * Renders a fraction or interval with stacked fractions
 */
const RangeValue = ({ lower, upper }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
    <span>[</span>
    <FractionValue value={lower} />
    <span>,&nbsp;</span>
    <FractionValue value={upper} />
    <span>]</span>
  </span>
);

const TABLE_STYLE = {
  width: '100%',
  borderCollapse: 'collapse',
  textAlign: 'center',
  fontSize: '0.90rem',
  color: 'var(--text-main)',
};

const TH_STYLE = {
  padding: '10px 12px',
  borderRight: '1px solid var(--border-subtle)',
  borderBottom: '1.5px solid var(--table-border)',
  background: 'var(--table-th-bg)',
  color: 'var(--text-main)',
  fontWeight: 800,
  letterSpacing: '0.06em',
};

const TD_STYLE = {
  padding: '10px 12px',
  borderRight: '1px solid var(--border-subtle)',
  borderBottom: '1px solid var(--border-subtle)',
  color: 'var(--text-main)',
};

/**
 * SensitivityResults Component
 * Follows the generalized 4-stage workflow (11 steps):
 * - Given: Step 1 (Canonical Given)
 * - Individual Solution Steps: Steps 2–9 (Optimal Tableau, Reduced Costs, Allowable Δc, Range of Optimality, Shadow Prices, Allowable Δb, Range of Feasibility, Consolidated Sensitivity Tables)
 * - Final Answer: Step 10 (Summary Only via OptimalSummaryCard + JSON/CSV Export)
 * - Reinput: Step 11 (Interactive Parameter Shifts Δcⱼ / Δbᵢ, 100% Rule Simulator & Re-Solve)
 */
const SensitivityResults = ({ results, onApplyReinput = null }) => {
  const { formatConfig } = useNumberFormat();
  const [activeStep, setActiveStep] = useState(0);

  const numVars = results?.varRows?.length || 2;
  const numCons = results?.conRows?.length || 2;

  const [deltaC, setDeltaC] = useState(() => new Array(numVars).fill(''));
  const [deltaB, setDeltaB] = useState(() => new Array(numCons).fill(''));

  useEffect(() => {
    setActiveStep(0);
    if (results?.varRows) {
      setDeltaC(new Array(results.varRows.length).fill(''));
    }
    if (results?.conRows) {
      setDeltaB(new Array(results.conRows.length).fill(''));
    }
  }, [results]);

  if (!results || results.error) {
    return (
      <div className="status-banner-error" role="alert" style={{ marginTop: '1rem' }}>
        <strong>ANALYSIS ERROR:</strong>{' '}
        {results?.error || 'Unable to compute sensitivity analysis for the specified model.'}
      </div>
    );
  }

  const {
    optimalZ,
    optimalVector,
    varRows = [],
    conRows = [],
    steps = [],
    evaluate100PercentRule,
    anchorNote,
  } = results;

  const ruleResults = evaluate100PercentRule
    ? evaluate100PercentRule(deltaC, deltaB)
    : {
        dvRatioPct: '0.00%',
        rhsRatioPct: '0.00%',
        dvValid: true,
        rhsValid: true,
        isOptimalAndFeasible: true,
        statusLine1: 'PROPOSED PARAMETERS ARE CURRENTLY OPTIMAL.',
        statusLine2: 'RESOLVE NOT REQUIRED. FEASIBILITY NOT VIOLATED.',
      };

  const handleDeltaCChange = (index, value) => {
    const updated = [...deltaC];
    updated[index] = value;
    setDeltaC(updated);
  };

  const handleDeltaBChange = (index, value) => {
    const updated = [...deltaB];
    updated[index] = value;
    setDeltaB(updated);
  };

  const safeStep = steps.length > 0 ? Math.min(Math.max(0, activeStep), steps.length - 1) : 0;
  const currentStep = steps[safeStep];

  const handleExportJSON = () => {
    exportModelToJSON(
      {
        solver: 'Sensitivity Analysis',
        method: results.method || 'BIG M',
        isMax: results.isMax,
        optimalZ,
        optimalVector,
        varRows,
        conRows,
        parameterShifts: { deltaC, deltaB, evaluation: ruleResults },
      },
      'sensitivity_analysis'
    );
  };

  const handleExportCSV = () => {
    exportSensitivityToCSV(results, 'sensitivity_analysis');
  };

  // Helper for Optimal Values Vector Equation
  const renderOptimalVector = () => {
    const names = optimalVector?.names || ['Z', 'X1', 'X2', 'S1', 'S2'];
    const values = optimalVector?.values || [optimalZ, '0', '0', '0', '0'];
    return (
      <div
        className="tabular-nums"
        style={{
          fontSize: '0.98rem',
          fontWeight: 800,
          letterSpacing: '0.08em',
          color: 'var(--text-main)',
          fontFamily: 'var(--font-retro, monospace)',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '2px',
          margin: '4px 0 8px 0',
        }}
      >
        <span>OPTIMAL VALUES: (</span>
        {names.map((name, idx) => (
          <React.Fragment key={idx}>
            <span>{displayVariable(name)}</span>
            {idx < names.length - 1 ? <span>,</span> : null}
          </React.Fragment>
        ))}
        <span>)=(&nbsp;</span>
        {values.map((val, idx) => (
          <React.Fragment key={idx}>
            <FractionValue value={val} />
            {idx < values.length - 1 ? <span>,&nbsp;</span> : null}
          </React.Fragment>
        ))}
        <span>)</span>
      </div>
    );
  };

  // ── Step 1 Renderer: Canonical Given ──
  const renderStep1 = (st) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', color: 'var(--text-main)', fontFamily: 'var(--font-retro, monospace)' }}>
      <div style={{ fontSize: '1rem', fontWeight: 800, letterSpacing: '0.12em' }}>
        {st.isMax ? 'MAX' : 'MIN'} Z ={' '}
        {st.objective.map((coeff, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && Number(coeff) >= 0 ? ' + ' : ''}
            {idx > 0 && Number(coeff) < 0 ? ' - ' : ''}
            {idx === 0 && Number(coeff) < 0 ? '-' : ''}
            {Math.abs(Number(coeff)) === 1 ? '' : <FractionValue value={Math.abs(Number(coeff))} />}
            X<sub>{idx + 1}</sub>
          </React.Fragment>
        ))}
      </div>

      <div style={{ fontSize: '0.88rem', fontWeight: 700, letterSpacing: '0.1em' }}>
        SUBJECT TO:
      </div>

      <div style={{ display: 'flex', alignItems: 'stretch', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', width: '18px', flexShrink: 0 }}>
          <svg viewBox="0 0 20 100" preserveAspectRatio="none" style={{ width: '100%', height: '100%', minHeight: '80px' }}>
            <path d="M 18,2 C 10,2 8,24 8,44 C 8,48 4,50 1,50 C 4,50 8,52 8,56 C 8,76 10,98 18,98" fill="none" stroke="var(--table-border)" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.92rem' }}>
          {st.constraints.map((c, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '22px', fontWeight: 700 }}>{i + 1}.</span>
              {c.coefficients.map((coeff, j) => (
                <span key={j}>
                  {j > 0 && Number(coeff) >= 0 ? '+ ' : ''}
                  {j > 0 && Number(coeff) < 0 ? '- ' : ''}
                  {j === 0 && Number(coeff) < 0 ? '-' : ''}
                  {Math.abs(Number(coeff)) === 1 ? '' : <FractionValue value={Math.abs(Number(coeff))} />}
                  X<sub>{j + 1}</sub>{' '}
                </span>
              ))}
              <span>{c.relation === '<=' ? '≤' : c.relation === '>=' ? '≥' : '='}</span>
              <FractionValue value={c.rhs} />
            </div>
          ))}
          <div style={{ fontSize: '0.88rem', color: 'var(--text-main)', letterSpacing: '0.05em', marginTop: '4px' }}>
            {Array.from({ length: st.numVars }, (_, idx) => `X${toSubscriptDigits(idx + 1)}`).join(', ')} ≥ 0{' '}
            <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>(STRUCTURAL: NON-NEGATIVITY)</span>
          </div>
        </div>
      </div>

      {st.augmentedEquations && (
        <div style={{ marginTop: '12px', borderTop: '1px dashed var(--border-subtle)', paddingTop: '10px' }}>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, letterSpacing: '0.1em', marginBottom: '6px' }}>
            AUGMENTED CANONICAL EQUATIONS:
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.90rem' }}>
            {st.augmentedEquations.map((eq, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '24px', fontWeight: 700 }}>R{i + 1}:</span>
                {eq.terms.map((t, j) => (
                  <span key={j}>
                    {j > 0 && !String(t.coeff).startsWith('-') ? '+ ' : ''}
                    {String(t.coeff).startsWith('-') ? '- ' : ''}
                    {Math.abs(Number(t.coeff)) === 1 ? '' : <FractionValue value={Math.abs(Number(t.coeff))} />}
                    {displayVariable(t.varName)}{' '}
                  </span>
                ))}
                <span>=</span>
                <FractionValue value={eq.rhs} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // ── Step 2 Renderer: Feasible and Optimal Solution ──
  const renderStep2 = (st) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontFamily: 'var(--font-retro, monospace)', color: 'var(--text-main)' }}>
      {anchorNote && (
        <div className="status-banner-info">
          ℹ {anchorNote}
        </div>
      )}

      {renderOptimalVector()}

      <div className="solver-card-subtle" style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '0.90rem' }}>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>BASIC VARIABLES (BV):</span>{' '}
          <strong style={{ color: 'var(--text-main)' }}>{st.basicVarNames.map(displayVariable).join(', ')}</strong>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>NON-BASIC VARIABLES (NBV):</span>{' '}
          <strong style={{ color: 'var(--text-main)' }}>{st.nonBasicVarNames.map(displayVariable).join(', ')}</strong>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>OPTIMAL Z*:</span>{' '}
          <strong style={{ color: 'var(--text-main)' }}><FractionValue value={st.optimalZ} /></strong>
        </div>
      </div>

      {st.tableau && (
        <SimplexTableau
          iterationIndex={st.iterationIndex ?? 2}
          basicVars={[...st.basicVarNames, 'Z']}
          colHeaders={st.colHeaders}
          tableau={st.tableau}
          objectiveName="Z"
          title="OPTIMAL CANONICAL SIMPLEX TABLEAU"
        />
      )}
    </div>
  );

  // ── Step 3 Renderer: Reduced Costs ──
  const renderStep3 = (st) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontFamily: 'var(--font-retro, monospace)', color: 'var(--text-main)' }}>
      {st.reducedCostCalculations && st.reducedCostCalculations.length > 0 && (
        <div className="solver-card-subtle" style={{ fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontWeight: 800, color: 'var(--text-main)' }}>ITEMIZED REDUCED COST EVALUATIONS:</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '6px' }}>
            {st.reducedCostCalculations.map((calc, idx) => (
              <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{displayVariable(calc.varName)}:</span>
                {results?.isMax ? (
                  <>
                    <span>z<sub>{displayVariable(calc.varName)}</sub> - c<sub>{displayVariable(calc.varName)}</sub> = </span>
                    <FractionValue value={calc.zj} />
                    <span> - </span>
                    <FractionValue value={calc.cj} />
                  </>
                ) : (
                  <>
                    <span>c<sub>{displayVariable(calc.varName)}</sub> - z<sub>{displayVariable(calc.varName)}</sub> = </span>
                    <FractionValue value={calc.cj} />
                    <span> - </span>
                    <FractionValue value={calc.zj} />
                  </>
                )}
                <span> = </span>
                <strong style={{ color: 'var(--text-dim)' }}><FractionValue value={calc.reducedCost} /></strong>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="solver-table-wrapper">
        <table className="solver-table-full tabular-nums" style={TABLE_STYLE}>
          <thead>
            <tr>
              <th style={TH_STYLE}>VARIABLE</th>
              <th style={TH_STYLE}>STATUS</th>
              <th style={TH_STYLE}>COEFFICIENT (c<sub>j</sub>)</th>
              <th style={TH_STYLE}>REDUCED COST ({results?.isMax ? <>z<sub>j</sub> - c<sub>j</sub></> : <>c<sub>j</sub> - z<sub>j</sub></>})</th>
              <th style={{ ...TH_STYLE, borderRight: 'none' }}>ECONOMIC INTERPRETATION</th>
            </tr>
          </thead>
          <tbody>
            {varRows.map((r) => (
              <tr key={r.variable}>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}>{displayVariable(r.variable)}</td>
                <td style={TD_STYLE}>{r.stat}</td>
                <td style={TD_STYLE}><FractionValue value={r.dv} /></td>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}><FractionValue value={r.rc} /></td>
                <td style={{ ...TD_STYLE, borderRight: 'none', textAlign: 'left', color: 'var(--text-dim)' }}>
                  {r.isBasic
                    ? 'In optimal basis. Zero penalty to objective.'
                    : `Non-basic. Entering basis penalizes objective by ${formatNumericValue(r.rc, formatConfig)} per unit.`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // ── Step 4 Renderer: Allowable Variable Increase/Decrease ──
  const renderStep4 = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontFamily: 'var(--font-retro, monospace)', color: 'var(--text-main)' }}>
      <div className="solver-table-wrapper">
        <table className="solver-table-full tabular-nums" style={TABLE_STYLE}>
          <thead>
            <tr>
              <th style={TH_STYLE}>VAR</th>
              <th style={TH_STYLE}>STAT</th>
              <th style={TH_STYLE}>BASE c<sub>j</sub></th>
              <th style={TH_STYLE}>ALLOWABLE DECREASE (A↓)</th>
              <th style={TH_STYLE}>ALLOWABLE INCREASE (A↑)</th>
              <th style={{ ...TH_STYLE, borderRight: 'none' }}>RATIO TEST DERIVATION</th>
            </tr>
          </thead>
          <tbody>
            {varRows.map((r) => (
              <tr key={r.variable}>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}>{displayVariable(r.variable)}</td>
                <td style={TD_STYLE}>{r.stat}</td>
                <td style={TD_STYLE}><FractionValue value={r.dv} /></td>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}><FractionValue value={r.aDec} /></td>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}><FractionValue value={r.aInc} /></td>
                <td style={{ ...TD_STYLE, borderRight: 'none', textAlign: 'left', color: 'var(--text-dim)' }}>
                  {r.ratioDetails && r.ratioDetails.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {r.ratioDetails.map((dt, dIdx) => (
                        <div key={dIdx}>
                          Col {displayVariable(dt.column)}: {formatEmbeddedFractions(dt.condition, formatConfig)} ➔ Ratio = <FractionValue value={dt.ratioStr} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span>Direct non-basic reduced cost evaluation: Δc⁺ = {formatNumericValue(r.aInc, formatConfig)}, Δc⁻ = {formatNumericValue(r.aDec, formatConfig)}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // ── Step 5 Renderer: Range of Optimality ──
  const renderStep5 = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontFamily: 'var(--font-retro, monospace)', color: 'var(--text-main)' }}>
      <div className="solver-table-wrapper">
        <table className="solver-table-full tabular-nums" style={TABLE_STYLE}>
          <thead>
            <tr>
              <th style={TH_STYLE}>VARIABLE</th>
              <th style={TH_STYLE}>CURRENT c<sub>j</sub></th>
              <th style={TH_STYLE}>A↓</th>
              <th style={TH_STYLE}>A↑</th>
              <th style={TH_STYLE}>BOUNDS COMPUTATION</th>
              <th style={TH_STYLE}>OPTIMALITY INTERVAL [MIN, MAX]</th>
              <th style={{ ...TH_STYLE, borderRight: 'none' }}>INEQUALITY NOTATION</th>
            </tr>
          </thead>
          <tbody>
            {varRows.map((r) => (
              <tr key={r.variable}>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}>{displayVariable(r.variable)}</td>
                <td style={{ ...TD_STYLE, fontWeight: 700 }}><FractionValue value={r.dv} /></td>
                <td style={TD_STYLE}><FractionValue value={r.aDec} /></td>
                <td style={TD_STYLE}><FractionValue value={r.aInc} /></td>
                <td style={{ ...TD_STYLE, textAlign: 'left', color: 'var(--text-dim)' }}>
                  <div>Min: {formatEmbeddedFractions(r.lowerBoundCalc || `${r.dv} - ${r.aDec}`, formatConfig)}</div>
                  <div>Max: {formatEmbeddedFractions(r.upperBoundCalc || `${r.dv} + ${r.aInc}`, formatConfig)}</div>
                </td>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}>
                  <RangeValue lower={r.lowerBound} upper={r.upperBound} />
                </td>
                <td style={{ ...TD_STYLE, borderRight: 'none', fontWeight: 700 }}>
                  <FractionValue value={r.lowerBound} /> ≤ c<sub>{r.variable.slice(1)}</sub> ≤ <FractionValue value={r.upperBound} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // ── Step 6 Renderer: Shadow Price ──
  const renderStep6 = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontFamily: 'var(--font-retro, monospace)', color: 'var(--text-main)' }}>
      <div className="solver-table-wrapper">
        <table className="solver-table-full tabular-nums" style={TABLE_STYLE}>
          <thead>
            <tr>
              <th style={TH_STYLE}>CONSTRAINT</th>
              <th style={TH_STYLE}>AUXILIARY VAR</th>
              <th style={TH_STYLE}>SHADOW PRICE (y<sub>i</sub>*)</th>
              <th style={TH_STYLE}>CURRENT RHS (b<sub>i</sub>)</th>
              <th style={TH_STYLE}>COMPLEMENTARY SLACKNESS</th>
              <th style={{ ...TH_STYLE, borderRight: 'none' }}>MARGINAL ECONOMIC INTERPRETATION</th>
            </tr>
          </thead>
          <tbody>
            {conRows.map((r) => (
              <tr key={r.con}>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}>{displayVariable(r.con)} ({r.relation})</td>
                <td style={TD_STYLE}>{displayVariable(r.slackVariable)}</td>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}><FractionValue value={r.sp} /></td>
                <td style={TD_STYLE}><FractionValue value={r.rhs} /></td>
                <td style={{ ...TD_STYLE, color: 'var(--text-dim)' }}>
                  {r.sp === '0' ? 'Non-binding: y* = 0, S* ≥ 0' : 'Binding: y* ≠ 0, S* = 0'}
                </td>
                <td style={{ ...TD_STYLE, borderRight: 'none', textAlign: 'left', color: 'var(--text-dim)' }}>
                  {r.sp === '0'
                    ? 'Constraint is non-binding (slack available). Increasing RHS yields zero gain.'
                    : `Binding constraint. Each 1-unit increase in RHS shifts optimal Z* by ${formatNumericValue(r.sp, formatConfig)}.`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // ── Step 7 Renderer: Allowable Constraint Increase/Decrease ──
  const renderStep7 = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontFamily: 'var(--font-retro, monospace)', color: 'var(--text-main)' }}>
      <div className="solver-table-wrapper">
        <table className="solver-table-full tabular-nums" style={TABLE_STYLE}>
          <thead>
            <tr>
              <th style={TH_STYLE}>CONSTRAINT</th>
              <th style={TH_STYLE}>AUXILIARY</th>
              <th style={TH_STYLE}>CURRENT RHS</th>
              <th style={TH_STYLE}>ALLOWABLE DECREASE (A↓)</th>
              <th style={TH_STYLE}>ALLOWABLE INCREASE (A↑)</th>
              <th style={{ ...TH_STYLE, borderRight: 'none' }}>FEASIBILITY RATIO TESTS</th>
            </tr>
          </thead>
          <tbody>
            {conRows.map((r) => (
              <tr key={r.con}>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}>{displayVariable(r.con)}</td>
                <td style={TD_STYLE}>{displayVariable(r.slackVariable)}</td>
                <td style={TD_STYLE}><FractionValue value={r.rhs} /></td>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}><FractionValue value={r.aDec} /></td>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}><FractionValue value={r.aInc} /></td>
                <td style={{ ...TD_STYLE, borderRight: 'none', textAlign: 'left', color: 'var(--text-dim)' }}>
                  {r.ratioDetails && r.ratioDetails.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {r.ratioDetails.map((dt, dIdx) => (
                        <div key={dIdx}>
                          Row {dt.row} ({displayVariable(dt.basicVar)}): {formatEmbeddedFractions(dt.condition, formatConfig)} ➔ Ratio = <FractionValue value={dt.ratioStr} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span>No bounding restrictions from basis rows</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // ── Step 8 Renderer: Range of Feasibility ──
  const renderStep8 = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontFamily: 'var(--font-retro, monospace)', color: 'var(--text-main)' }}>
      <div className="solver-table-wrapper">
        <table className="solver-table-full tabular-nums" style={TABLE_STYLE}>
          <thead>
            <tr>
              <th style={TH_STYLE}>CONSTRAINT</th>
              <th style={TH_STYLE}>SHADOW PRICE (y<sub>i</sub>*)</th>
              <th style={TH_STYLE}>CURRENT RHS (b<sub>i</sub>)</th>
              <th style={TH_STYLE}>A↓</th>
              <th style={TH_STYLE}>A↑</th>
              <th style={TH_STYLE}>BOUNDS COMPUTATION</th>
              <th style={TH_STYLE}>FEASIBILITY INTERVAL [MIN, MAX]</th>
              <th style={{ ...TH_STYLE, borderRight: 'none' }}>INEQUALITY NOTATION</th>
            </tr>
          </thead>
          <tbody>
            {conRows.map((r) => (
              <tr key={r.con}>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}>{displayVariable(r.con)}</td>
                <td style={{ ...TD_STYLE, fontWeight: 700 }}><FractionValue value={r.sp} /></td>
                <td style={{ ...TD_STYLE, fontWeight: 700 }}><FractionValue value={r.rhs} /></td>
                <td style={TD_STYLE}><FractionValue value={r.aDec} /></td>
                <td style={TD_STYLE}><FractionValue value={r.aInc} /></td>
                <td style={{ ...TD_STYLE, textAlign: 'left', color: 'var(--text-dim)' }}>
                  <div>Min: {formatEmbeddedFractions(r.lowerBoundCalc || `${r.rhs} - ${r.aDec}`, formatConfig)}</div>
                  <div>Max: {formatEmbeddedFractions(r.upperBoundCalc || `${r.rhs} + ${r.aInc}`, formatConfig)}</div>
                </td>
                <td style={{ ...TD_STYLE, fontWeight: 800 }}>
                  <RangeValue lower={r.lowerBound} upper={r.upperBound} />
                </td>
                <td style={{ ...TD_STYLE, borderRight: 'none', fontWeight: 700 }}>
                  <FractionValue value={r.lowerBound} /> ≤ b<sub>{r.con.slice(1)}</sub> ≤ <FractionValue value={r.upperBound} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // ── Step 9 Renderer: Consolidated Sensitivity Tables (Final Solution Step) ──
  const renderStep9ConsolidatedTables = () => {
    const rawTableau = results.finalTableau || [];
    const colHeaders = results.colHeaders || [];
    const basicVars = results.basicVarNames || [];
    const iterIdx = results.finalIteration || 2;
    const filteredHeaders = colHeaders.filter((h) => h !== 'RHS' && !h.startsWith('A'));

    return (
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          fontFamily: 'var(--font-retro, monospace)',
          color: 'var(--text-main)',
        }}
      >
        {/* Table 1: Optimal Simplex Tableau */}
        <div className="solver-table-wrapper">
          <table className="solver-table-full tabular-nums" style={{ ...TABLE_STYLE, fontSize: '0.88rem' }}>
            <thead>
              <tr>
                <th style={TH_STYLE}>I{iterIdx}</th>
                <th style={TH_STYLE}>BV</th>
                <th style={TH_STYLE}>Z</th>
                {filteredHeaders.map((h) => (
                  <th key={h} style={TH_STYLE}>{displayVariable(h)}</th>
                ))}
                <th style={TH_STYLE}>RHS</th>
                <th style={{ ...TH_STYLE, borderRight: 'none' }}>PMR</th>
              </tr>
            </thead>
            <tbody>
              {basicVars.map((bVar, rIdx) => {
                const row = rawTableau[rIdx] || [];
                const rhsVal = row[row.length - 1];
                return (
                  <tr key={rIdx}>
                    <td style={{ ...TD_STYLE, fontWeight: 700 }}>R{rIdx + 1}</td>
                    <td style={{ ...TD_STYLE, fontWeight: 800 }}>{displayVariable(bVar)}</td>
                    <td style={TD_STYLE}>0</td>
                    {filteredHeaders.map((h) => {
                      const cIdx = colHeaders.indexOf(h);
                      const cellVal = cIdx !== -1 ? row[cIdx] : '0';
                      return (
                        <td key={h} style={TD_STYLE}><FractionValue value={cellVal} /></td>
                      );
                    })}
                    <td style={{ ...TD_STYLE, fontWeight: 700 }}><FractionValue value={rhsVal} /></td>
                    <td style={{ ...TD_STYLE, borderRight: 'none', color: 'var(--text-muted)' }}>—</td>
                  </tr>
                );
              })}

              {rawTableau[basicVars.length] && (
                <tr style={{ background: 'var(--surface-subtle)' }}>
                  <td style={{ ...TD_STYLE, fontWeight: 700 }}>R{basicVars.length + 1}</td>
                  <td style={{ ...TD_STYLE, fontWeight: 800 }}>Z</td>
                  <td style={{ ...TD_STYLE, fontWeight: 700 }}>1</td>
                  {filteredHeaders.map((h) => {
                    const cIdx = colHeaders.indexOf(h);
                    const cellVal = cIdx !== -1 ? rawTableau[basicVars.length][cIdx] : '0';
                    return (
                      <td key={h} style={TD_STYLE}><FractionValue value={cellVal} /></td>
                    );
                  })}
                  <td style={{ ...TD_STYLE, fontWeight: 800 }}>
                    <FractionValue value={rawTableau[basicVars.length][rawTableau[basicVars.length].length - 1]} />
                  </td>
                  <td style={{ ...TD_STYLE, borderRight: 'none', color: 'var(--text-muted)' }}>—</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table 2: VAR Sensitivity Table */}
        <div className="solver-table-wrapper">
          <table className="solver-table-full tabular-nums" style={{ ...TABLE_STYLE, fontSize: '0.88rem' }}>
            <thead>
              <tr>
                <th style={TH_STYLE}>VAR</th>
                <th style={TH_STYLE}>STAT</th>
                <th style={TH_STYLE}>DV (c<sub>j</sub>)</th>
                <th style={TH_STYLE}>RC</th>
                <th style={TH_STYLE}>A↓</th>
                <th style={TH_STYLE}>A↑</th>
                <th style={{ ...TH_STYLE, borderRight: 'none' }}>OPTIMALITY RANGE</th>
              </tr>
            </thead>
            <tbody>
              {varRows.map((r) => (
                <tr key={r.variable}>
                  <td style={{ ...TD_STYLE, fontWeight: 800 }}>{displayVariable(r.variable)}</td>
                  <td style={TD_STYLE}>{r.stat}</td>
                  <td style={TD_STYLE}><FractionValue value={r.dv} /></td>
                  <td style={TD_STYLE}><FractionValue value={r.rc} /></td>
                  <td style={TD_STYLE}><FractionValue value={r.aDec} /></td>
                  <td style={TD_STYLE}><FractionValue value={r.aInc} /></td>
                  <td style={{ ...TD_STYLE, borderRight: 'none', fontWeight: 800, whiteSpace: 'nowrap' }}>
                    <RangeValue lower={r.lowerBound} upper={r.upperBound} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Table 3: CON Sensitivity Table */}
        <div className="solver-table-wrapper">
          <table className="solver-table-full tabular-nums" style={{ ...TABLE_STYLE, fontSize: '0.88rem' }}>
            <thead>
              <tr>
                <th style={TH_STYLE}>CON</th>
                <th style={TH_STYLE}>SHADOW PRICE</th>
                <th style={TH_STYLE}>RHS</th>
                <th style={TH_STYLE}>A↓</th>
                <th style={TH_STYLE}>A↑</th>
                <th style={{ ...TH_STYLE, borderRight: 'none' }}>FEASIBILITY RANGE</th>
              </tr>
            </thead>
            <tbody>
              {conRows.map((r) => (
                <tr key={r.con}>
                  <td style={{ ...TD_STYLE, fontWeight: 800 }}>{displayVariable(r.con)}</td>
                  <td style={{ ...TD_STYLE, fontWeight: 700 }}><FractionValue value={r.sp} /></td>
                  <td style={TD_STYLE}><FractionValue value={r.rhs} /></td>
                  <td style={TD_STYLE}><FractionValue value={r.aDec} /></td>
                  <td style={TD_STYLE}><FractionValue value={r.aInc} /></td>
                  <td style={{ ...TD_STYLE, borderRight: 'none', fontWeight: 800, whiteSpace: 'nowrap' }}>
                    <RangeValue lower={r.lowerBound} upper={r.upperBound} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // ── Step 10 Renderer: Final Answer (Summary Only — Matches LP & IP) ──
  const renderStep10FinalAnswer = () => {
    const vectorNames = optimalVector?.names || [
      'Z',
      ...Object.keys(results.variables || {}),
      ...Object.keys(results.slacks || {}),
    ];
    const vectorValues = optimalVector?.values || [
      optimalZ,
      ...Object.values(results.variables || {}),
      ...Object.values(results.slacks || {}),
    ];

    return (
      <OptimalSummaryCard
        optimalZ={optimalZ}
        vectorNames={vectorNames}
        vectorValues={vectorValues}
        variables={results.variables}
        slacks={results.slacks}
        onExportJSON={handleExportJSON}
        onExportCSV={handleExportCSV}
        csvLabel="EXPORT SENSITIVITY (CSV) ⤓"
        extraMetrics={
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)', fontWeight: 800, letterSpacing: '0.06em' }}>
                OPTIMALITY RANGES:
              </span>
              {varRows.map((r) => (
                <span key={r.variable} style={{ color: 'var(--text-main)', fontWeight: 700 }}>
                  c<sub>{r.variable.slice(1)}</sub> ∈ <RangeValue lower={r.lowerBound} upper={r.upperBound} />
                </span>
              ))}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)', fontWeight: 800, letterSpacing: '0.06em' }}>
                FEASIBILITY RANGES &amp; SHADOW PRICES:
              </span>
              {conRows.map((r) => (
                <span key={r.con} style={{ color: 'var(--text-main)', fontWeight: 700 }}>
                  b<sub>{r.con.slice(1)}</sub> ∈ <RangeValue lower={r.lowerBound} upper={r.upperBound} /> (y* = <FractionValue value={r.sp} />)
                </span>
              ))}
            </div>
          </div>
        }
      >
        {steps.length > 1 && (
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'flex-end',
              marginTop: '4px',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveStep(steps.length - 1)}
              className="pill-button"
              style={{ fontSize: '0.82rem', padding: '7px 16px', fontWeight: 800 }}
            >
              TEST PARAMETER REINPUT ▶
            </button>
          </div>
        )}
      </OptimalSummaryCard>
    );
  };

  // ── Step 10 Renderer: Dedicated Reinput Stage (Parameter Shifts Δcⱼ / Δbᵢ & 100% Rule) ──
  const renderStep10Reinput = () => {
    const hasAnyShift =
      deltaC.some((v) => v !== '' && Number(v) !== 0 && Number.isFinite(Number(v))) ||
      deltaB.some((v) => v !== '' && Number(v) !== 0 && Number.isFinite(Number(v)));

    const handleClearShifts = () => {
      setDeltaC(new Array(varRows.length).fill(''));
      setDeltaB(new Array(conRows.length).fill(''));
    };

    const handleApplyAndResolve = () => {
      if (!onApplyReinput) return;
      onApplyReinput(
        deltaC.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0)),
        deltaB.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0))
      );
    };

    return (
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          fontFamily: 'var(--font-retro, monospace)',
          color: 'var(--text-main)',
        }}
      >
        <div className="solver-info-box">
          <div style={{ fontWeight: 800, color: 'var(--text-main)', letterSpacing: '0.08em' }}>
            POST-OPTIMALITY REINPUT (THE 100% RULE SIMULATOR)
          </div>
          <div style={{ color: 'var(--text-dim)', lineHeight: 1.5 }}>
            Enter simultaneous changes to objective coefficients (Δc<sub>j</sub>) or constraint RHS bounds (Δb<sub>i</sub>).
            If the sum of fractional shifts stays at or below 100%, the current optimal basis remains preserved without resolving.
          </div>
        </div>

        {/* Two balanced cards for DV shifts (Δc_j) and RHS shifts (Δb_i) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
            gap: '16px',
            width: '100%',
          }}
        >
          {/* Proposed DV Shifts Card */}
          <div
            className="solver-card-elevated"
            style={{
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div
              style={{
                fontSize: '0.90rem',
                fontWeight: 800,
                letterSpacing: '0.1em',
                borderBottom: '1.5px solid var(--table-border)',
                paddingBottom: '8px',
                color: 'var(--text-main)',
              }}
            >
              OBJECTIVE COEFFICIENT SHIFTS (Δc<sub>j</sub>)
            </div>

            {varRows.map((r, idx) => (
              <div
                key={r.variable}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  paddingBottom: '6px',
                  borderBottom: '1px dashed var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontSize: '0.90rem', fontWeight: 800 }}>
                    {displayVariable(r.variable)}{' '}
                    <span style={{ color: 'var(--text-dim)', fontWeight: 600 }}>
                      (Base c = <FractionValue value={r.dv} />)
                    </span>
                  </span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Allowable: −<FractionValue value={r.aDec} /> / +<FractionValue value={r.aInc} />
                  </span>
                </div>
                <input
                  type="number"
                  step="any"
                  placeholder="0"
                  aria-label={`Proposed shift for ${r.variable}`}
                  value={deltaC[idx] ?? ''}
                  onChange={(e) => handleDeltaCChange(idx, e.target.value)}
                  className="pill-input"
                  style={{ width: '96px', textAlign: 'center', padding: '5px 8px', fontSize: '0.88rem' }}
                />
              </div>
            ))}

            <div
              className="tabular-nums"
              style={{
                fontSize: '0.92rem',
                fontWeight: 800,
                marginTop: '4px',
                color: ruleResults.dvValid ? 'var(--text-main)' : 'var(--warning-text)',
              }}
            >
              100% RULE RATIO (DV): {ruleResults.dvRatioPct}
            </div>
          </div>

          {/* Proposed RHS Shifts Card */}
          <div
            className="solver-card-elevated"
            style={{
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div
              style={{
                fontSize: '0.90rem',
                fontWeight: 800,
                letterSpacing: '0.1em',
                borderBottom: '1.5px solid var(--table-border)',
                paddingBottom: '8px',
                color: 'var(--text-main)',
              }}
            >
              CONSTRAINT RHS SHIFTS (Δb<sub>i</sub>)
            </div>

            {conRows.map((r, idx) => (
              <div
                key={r.con}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  paddingBottom: '6px',
                  borderBottom: '1px dashed var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontSize: '0.90rem', fontWeight: 800 }}>
                    {displayVariable(r.con)}{' '}
                    <span style={{ color: 'var(--text-dim)', fontWeight: 600 }}>
                      (Base b = <FractionValue value={r.rhs} />)
                    </span>
                  </span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Allowable: −<FractionValue value={r.aDec} /> / +<FractionValue value={r.aInc} />
                  </span>
                </div>
                <input
                  type="number"
                  step="any"
                  placeholder="0"
                  aria-label={`Proposed shift for ${r.con}`}
                  value={deltaB[idx] ?? ''}
                  onChange={(e) => handleDeltaBChange(idx, e.target.value)}
                  className="pill-input"
                  style={{ width: '96px', textAlign: 'center', padding: '5px 8px', fontSize: '0.88rem' }}
                />
              </div>
            ))}

            <div
              className="tabular-nums"
              style={{
                fontSize: '0.92rem',
                fontWeight: 800,
                marginTop: '4px',
                color: ruleResults.rhsValid ? 'var(--text-main)' : 'var(--warning-text)',
              }}
            >
              100% RULE RATIO (RHS): {ruleResults.rhsRatioPct}
            </div>
          </div>
        </div>

        {/* 100% Rule Verdict Banner */}
        <div
          className={ruleResults.isOptimalAndFeasible ? 'status-banner-success' : 'status-banner-warning'}
          style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontWeight: 800, letterSpacing: '0.06em' }}
        >
          <div>{ruleResults.statusLine1}</div>
          <div>{ruleResults.statusLine2}</div>
        </div>

        {/* Reinput Controls: Clear Shifts & Apply Shifts to Re-Solve */}
        <div
          className="solver-card-subtle"
          style={{
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.06em' }}>
            {hasAnyShift
              ? 'REINPUT PERTURBATIONS ACTIVE — APPLY SHIFTS TO RE-SOLVE FULL MODEL.'
              : 'NO SHIFTS ENTERED YET — ADJUST Δcⱼ OR Δbᵢ ABOVE.'}
          </span>
          <div style={{ display: 'inline-flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleClearShifts}
              disabled={!hasAnyShift}
              className="pill-button"
              style={{
                fontSize: '0.80rem',
                padding: '7px 14px',
                opacity: hasAnyShift ? 1 : 0.4,
                cursor: hasAnyShift ? 'pointer' : 'not-allowed',
              }}
            >
              CLEAR SHIFTS
            </button>
            {onApplyReinput && (
              <button
                type="button"
                onClick={handleApplyAndResolve}
                disabled={!hasAnyShift}
                className="pill-button"
                style={{
                  fontSize: '0.80rem',
                  padding: '7px 16px',
                  fontWeight: 800,
                  opacity: hasAnyShift ? 1 : 0.4,
                  cursor: hasAnyShift ? 'pointer' : 'not-allowed',
                }}
              >
                APPLY SHIFTS &amp; RE-SOLVE ↻
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Dispatch renderer based on active step
  const renderStepContent = (stepObj) => {
    switch (stepObj.type) {
      case 'CANONICAL_GIVEN':
        return renderStep1(stepObj);
      case 'FEASIBLE_OPTIMAL_SOLUTION':
        return renderStep2(stepObj);
      case 'REDUCED_COSTS':
        return renderStep3(stepObj);
      case 'ALLOWABLE_VARIABLE_SHIFTS':
        return renderStep4();
      case 'RANGE_OF_OPTIMALITY':
        return renderStep5();
      case 'SHADOW_PRICES':
        return renderStep6();
      case 'ALLOWABLE_CONSTRAINT_SHIFTS':
        return renderStep7();
      case 'RANGE_OF_FEASIBILITY':
        return renderStep8();
      case 'CONSOLIDATED_SENSITIVITY_TABLES':
        return renderStep9ConsolidatedTables();
      case 'REINPUT_PARAMETER_SHIFTS':
        return renderStep10Reinput();
      case 'FINAL_ANSWER':
      default:
        return renderStep10FinalAnswer();
    }
  };

  const rawMethod = results?.method || 'BIG M';
  const formattedMethod = rawMethod
    .split(/[\s-]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(rawMethod.includes('-') ? '-' : ' ');
  const typeLabel = results?.isMax ? 'Maximization' : 'Minimization';
  const headingTitle = `${formattedMethod} ${typeLabel} Sensitivity Analysis Results`;

  return (
    <div
      style={{
        marginTop: '0.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        width: '100%',
        fontFamily: 'var(--font-retro, monospace)',
      }}
    >
      {/* ── Combined Heading ── */}
      <div
        style={{
          fontSize: '1.15rem',
          fontWeight: 700,
          letterSpacing: '0.12em',
          color: 'var(--text-main)',
          fontFamily: 'var(--font-retro, monospace)',
        }}
      >
        {headingTitle}
      </div>

      {results?.ipSensitivityWarning && (
        <div className="status-banner-warning" role="note" style={{ fontSize: '0.84rem' }}>
          ⚠ {results.ipSensitivityWarning}
        </div>
      )}

      {/* ── Shared StepNavigator (Includes Reinput Stage for SA Only) ── */}
      <StepNavigator
        activeStep={safeStep}
        totalSteps={steps.length}
        onStepChange={setActiveStep}
        includeReinput
      />

      {/* ── Main Step Display ── */}
      <div style={{ width: '100%', marginTop: '4px' }}>
        {currentStep && renderStepContent(currentStep)}
      </div>

      {/* ── Step Description & Solution Status ── */}
      <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {currentStep?.description && (
          <div
            style={{
              fontSize: '0.95rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              color: 'var(--text-main)',
              fontFamily: 'var(--font-retro, monospace)',
              textTransform: 'uppercase',
            }}
          >
            {currentStep.description}
          </div>
        )}

        {(currentStep?.hasSimplexTable || currentStep?.tableau || safeStep === steps.length - 1 || currentStep?.statusText) && (
          <div
            style={{
              fontSize: '0.95rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              color: 'var(--text-main)',
              fontFamily: 'var(--font-retro, monospace)',
              textTransform: 'uppercase',
            }}
          >
            {currentStep?.statusText || 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS OPTIMAL'}
          </div>
        )}
      </div>
    </div>
  );
};

export default SensitivityResults;
