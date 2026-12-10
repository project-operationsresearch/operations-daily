import React, { useState, useEffect } from 'react';
import SimplexTableau, { FractionValue } from './SimplexTableau';
import { toFraction } from '../../services/fractionUtils';
import RowOpEquation from './RowOpEquation';
import StepNavigator from './StepNavigator';
import OptimalSummaryCard from './OptimalSummaryCard';
import MathText from '../common/MathText';
import { exportModelToJSON, exportTableauToCSV } from '../../services/exportService';
import { displayVariable, toSubscriptDigits } from '../../services/mathFormatting';
import { useNumberFormat } from '../../context/NumberFormatContext';
import { formatEmbeddedFractions } from '../../services/numberFormatService';

const SolverResults = ({ results, isMax }) => {
  const { formatConfig } = useNumberFormat();
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    // Always start at the first step
    setActiveStep(0);
  }, [results, isMax]);

  if (!results) return null;

  const {
    optimalZ,
    variables,
    slacks,
    optimalVector,
    status,
    message,
    steps = [],
  } = results;

  const safeStep = steps.length > 0 ? Math.min(Math.max(0, activeStep), steps.length - 1) : 0;
  const currentStep = steps[safeStep] || null;

  // Build the Optimal Values vector names and values:
  // e.g. (Z, X₁, X₂, S₁, S₂) = (162/5, 31/10, 23/5, 0, 0)
  const vectorNames = optimalVector?.names || (
    optimalZ !== undefined
      ? ['Z', ...Object.keys(variables || {}), ...Object.keys(slacks || {})]
      : []
  );
  const vectorValues = optimalVector?.values || (
    optimalZ !== undefined
      ? [optimalZ, ...Object.values(variables || {}), ...Object.values(slacks || {})]
      : []
  );

  const isLastStep = steps.length > 0 && safeStep === steps.length - 1;
  const isOptimalStep = isLastStep && Boolean(currentStep?.isOptimal || currentStep?.type === 'OPTIMAL_EXTRACTION' || currentStep?.type === 'OPTIMAL_TABLEAU' || optimalZ !== undefined);

  // Format combined heading: e.g. "Big M Maximization Analysis Results"
  const rawMethod = results?.method || 'BIG M';
  const formattedMethod = rawMethod
    .split(/[\s-]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(rawMethod.includes('-') ? '-' : ' ');
  const typeLabel = isMax ? 'Maximization' : 'Minimization';
  const headingTitle = `${formattedMethod} ${typeLabel} Analysis Results`;

  const handleExportJSON = () => {
    exportModelToJSON(
      {
        method: rawMethod,
        isMax,
        optimalZ,
        optimalVector: { names: vectorNames, values: vectorValues },
        variables,
        slacks,
        status,
        steps,
      },
      `${rawMethod.toLowerCase().replace(/[\s&]+/g, '_')}_solution`
    );
  };

  const handleExportCSV = () => {
    exportTableauToCSV(
      steps,
      { names: vectorNames, values: vectorValues },
      `${rawMethod.toLowerCase().replace(/[\s&]+/g, '_')}_tableaus`
    );
  };

  return (
    <div
      style={{
        marginTop: '0.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        width: '100%',
      }}
    >
      {/* ── Combined Heading ── */}
      <div
        style={{
          fontSize: '1.15rem',
          fontWeight: 700,
          letterSpacing: '0.12em',
          color: 'var(--text-main)',
          fontFamily: 'var(--font-retro)',
        }}
      >
        {headingTitle}
      </div>

      {message && (
        <div className="status-banner-error" role="alert">
          ⚠ {message}
        </div>
      )}

      {(results.truncated || results.warning) && (
        <div className="status-banner-warning" role="status">
          ⚠ {results.warning || 'Branch-and-Bound search reached the node/depth safety cap before exhausting all open subproblems; solution shown is the best feasible incumbent discovered.'}
        </div>
      )}

      {/* ── Navigation Bar ── */}
      <StepNavigator
        activeStep={safeStep}
        totalSteps={steps.length}
        onStepChange={setActiveStep}
      />

      {/* ── Main Step Display ── */}
      {currentStep && (
        <div style={{ width: '100%', marginTop: '6px' }}>
          {/* Step 1: Canonical Given */}
          {currentStep.type === 'CANONICAL_GIVEN' && (
            <div
              style={{
                padding: '10px 4px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                fontFamily: 'var(--font-retro)',
                color: 'var(--text-main)',
              }}
            >
              <div style={{ fontSize: '1rem', fontWeight: 800, letterSpacing: '0.12em' }}>
                {currentStep.isMax ? 'MAX' : 'MIN'} Z ={' '}
                {currentStep.objective.map((coeff, idx) => (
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
                  {currentStep.constraints.map((c, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '22px', fontWeight: 700 }}>{i + 1}.</span>
                      {c.coefficients.map((coeff, j) => (
                        <span key={j}>
                          {j > 0 && Number(coeff) >= 0 ? '+ ' : ''}
                          {j > 0 && Number(coeff) < 0 ? '- ' : ''}
                          {j === 0 && Number(coeff) < 0 ? '-' : ''}
                          {Math.abs(Number(coeff)) === 1 ? '' : <FractionValue value={Math.abs(Number(coeff))} />}
                          X<sub>{j + 1}</sub>
                          {j < c.coefficients.length - 1 ? ' ' : ''}
                        </span>
                      ))}
                      <span>{c.relation === '<=' ? '≤' : c.relation === '>=' ? '≥' : '='}</span>
                      <FractionValue value={c.rhs} />
                    </div>
                  ))}
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-main)', letterSpacing: '0.05em', marginTop: '4px' }}>
                    {Array.from({ length: currentStep.numVars }, (_, idx) => `X${toSubscriptDigits(idx + 1)}`).join(', ')} ≥ 0{' '}
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>(STRUCTURAL: NON-NEGATIVITY)</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Convert from Primal to Dual */}
          {currentStep.type === 'CONVERT_PRIMAL_TO_DUAL' && (
            <div
              style={{
                padding: '10px 4px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                fontFamily: 'var(--font-retro)',
                color: 'var(--text-main)',
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '20px' }}>
                {/* Primal Box */}
                <div style={{ padding: '14px 16px', border: '1.5px solid var(--table-border)', borderRadius: '6px', background: 'var(--surface-subtle)' }}>
                  <div style={{ fontSize: '0.88rem', fontWeight: 800, letterSpacing: '0.12em', marginBottom: '8px', color: 'var(--text-dim)' }}>
                    PRIMAL PROBLEM (CANONICAL)
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, marginBottom: '6px' }}>
                    {currentStep.isMax ? 'MAX' : 'MIN'} Z ={' '}
                    {currentStep.primalObjective.map((coeff, idx) => (
                      <React.Fragment key={idx}>
                        {idx > 0 && Number(coeff) >= 0 ? ' + ' : ''}
                        {idx > 0 && Number(coeff) < 0 ? ' - ' : ''}
                        {idx === 0 && Number(coeff) < 0 ? '-' : ''}
                        {Math.abs(Number(coeff)) === 1 ? '' : <FractionValue value={Math.abs(Number(coeff))} />}
                        X<sub>{idx + 1}</sub>
                      </React.Fragment>
                    ))}
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '6px' }}>SUBJECT TO:</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.88rem' }}>
                    {currentStep.primalConstraints.map((c, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '20px' }}>{i + 1}.</span>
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
                    <div style={{ fontSize: '0.8rem', marginTop: '2px', opacity: 0.85 }}>
                      {Array.from({ length: currentStep.primalNumVars }, (_, idx) => `X${toSubscriptDigits(idx + 1)}`).join(', ')} ≥ 0
                    </div>
                  </div>
                </div>

                {/* Dual Box */}
                <div style={{ padding: '14px 16px', border: '2px solid var(--table-border)', borderRadius: '6px', background: 'var(--surface-elevated)', boxShadow: 'var(--glow-shadow)' }}>
                  <div style={{ fontSize: '0.88rem', fontWeight: 800, letterSpacing: '0.12em', marginBottom: '8px', color: 'var(--text-main)' }}>
                    DUAL PROBLEM (FORMULATED)
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, marginBottom: '6px' }}>
                    {currentStep.dualIsMax ? 'MAX' : 'MIN'} W ={' '}
                    {currentStep.dualObjective.map((coeff, idx) => {
                      const frac = toFraction(coeff);
                      const isNeg = frac.isNegative();
                      const absFrac = frac.abs();
                      const isOne = absFrac.toString() === '1';
                      return (
                        <React.Fragment key={idx}>
                          {idx > 0 && !isNeg ? ' + ' : ''}
                          {isNeg ? (idx > 0 ? ' - ' : '-') : ''}
                          {!isOne && <FractionValue value={absFrac.toDisplayString()} />}
                          Y<sub>{idx + 1}</sub>
                        </React.Fragment>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '6px' }}>SUBJECT TO:</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.88rem' }}>
                    {currentStep.dualConstraints.map((c, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '20px' }}>{i + 1}.</span>
                        {c.coefficients.map((coeff, j) => {
                          const frac = toFraction(coeff);
                          const isNeg = frac.isNegative();
                          const absFrac = frac.abs();
                          const isOne = absFrac.toString() === '1';
                          return (
                            <span key={j}>
                              {j > 0 && !isNeg ? '+ ' : ''}
                              {isNeg ? (j > 0 ? '- ' : '-') : ''}
                              {!isOne && <FractionValue value={absFrac.toDisplayString()} />}
                              Y<sub>{j + 1}</sub>{' '}
                            </span>
                          );
                        })}
                        <span>{c.relation === '<=' ? '≤' : c.relation === '>=' ? '≥' : '='}</span>
                        <FractionValue value={c.rhs} />
                      </div>
                    ))}
                    <div style={{ fontSize: '0.8rem', marginTop: '2px', opacity: 0.85 }}>
                      {Array.from({ length: currentStep.dualNumVars }, (_, idx) => `Y${toSubscriptDigits(idx + 1)}`).join(', ')} ≥ 0
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Augmented System */}
          {currentStep.type === 'AUGMENTED_SYSTEM' && (
            <div
              style={{
                padding: '10px 4px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                fontFamily: 'var(--font-retro)',
                color: 'var(--text-main)',
              }}
            >
              <div style={{ fontSize: '1rem', fontWeight: 800, letterSpacing: '0.12em' }}>
                {currentStep.objVarName || (currentStep.isMax ? 'MAX Z' : 'MIN Z')}{' '}
                {currentStep.objTerms.map((t, idx) => {
                  const isArtificial = t.coeff === 'M' || t.coeff === '-M' || String(t.coeff).endsWith('M');
                  if (isArtificial) {
                    let artStr;
                    if (t.coeff === 'M' || t.coeff === '+M') artStr = `+ M${displayVariable(t.varName)}`;
                    else if (t.coeff === '-M') artStr = `- M${displayVariable(t.varName)}`;
                    else if (String(t.coeff).startsWith('-')) artStr = `- ${String(t.coeff).slice(1)}${displayVariable(t.varName)}`;
                    else artStr = `+ ${t.coeff}${displayVariable(t.varName)}`;
                    return (
                      <React.Fragment key={idx}>
                        {artStr}{' '}
                      </React.Fragment>
                    );
                  }

                  const frac = toFraction(t.coeff);
                  const sign = frac.isNegative() ? '-' : '+';
                  const absFrac = frac.abs();
                  const isOne = absFrac.toString() === '1';

                  return (
                    <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', margin: '0 3px' }}>
                      <span>{sign}</span>
                      {!isOne && <FractionValue value={absFrac.toDisplayString()} />}
                      <span>{displayVariable(t.varName)}</span>
                    </span>
                  );
                })}
                = 0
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
                  {currentStep.augmentedEquations.map((eq, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '22px', fontWeight: 700 }}>{i + 1}.</span>
                      {eq.terms.map((t, j) => (
                        <span key={j}>
                          {j > 0 && Number(t.coeff) >= 0 ? '+ ' : ''}
                          {j > 0 && Number(t.coeff) < 0 ? '- ' : ''}
                          {j === 0 && Number(t.coeff) < 0 ? '-' : ''}
                          {Math.abs(Number(t.coeff)) === 1 ? '' : <FractionValue value={Math.abs(Number(t.coeff))} />}
                          {displayVariable(t.varName)}{' '}
                        </span>
                      ))}
                      <span>=</span>
                      <FractionValue value={eq.rhs} />
                    </div>
                  ))}
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-main)', letterSpacing: '0.05em', marginTop: '4px' }}>
                    {currentStep.allVarNames.map(displayVariable).join(', ')} ≥ 0{' '}
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>(STRUCTURAL: NON-NEGATIVITY)</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 8 (Cutting Plane): Create a Cut from the First Decision Row with Largest Fractional RHS */}
          {currentStep.type === 'CREATE_GOMORY_CUT' && (
            <div
              style={{
                width: '100%',
                padding: '12px 4px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                fontFamily: 'var(--font-retro), monospace',
                color: 'var(--text-main)',
              }}
            >
              {/* Source Row Banner */}
              <div
                style={{
                  padding: '12px 16px',
                  background: 'var(--surface-elevated)',
                  border: '2px solid var(--table-border)',
                  borderRadius: '6px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ fontSize: '0.88rem', fontWeight: 800, letterSpacing: '0.1em', color: 'var(--text-dim)' }}>
                  SOURCE DECISION ROW ({displayVariable(currentStep.targetVar)}):
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, letterSpacing: '0.08em' }}>
                  <MathText text={formatEmbeddedFractions(currentStep.sourceEquationStr, formatConfig)} />
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-dim)' }}>
                  Selected Variable: <strong>{displayVariable(currentStep.targetVar)}</strong> | RHS = <FractionValue value={currentStep.rhsValue} /> = {currentStep.floorRhs} + <FractionValue value={currentStep.fractionalRhs} /> (Fractional Part f₀ = <FractionValue value={currentStep.fractionalRhs} />)
                </div>
              </div>

              {/* Coefficient Decomposition Table */}
              {currentStep.decomposition && currentStep.decomposition.length > 0 && (
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <table
                    className="solver-table-full tabular-nums"
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      border: '2px solid var(--table-border)',
                      background: 'var(--table-bg)',
                      textAlign: 'center',
                      fontSize: '0.92rem',
                      fontWeight: 700,
                    }}
                  >
                    <thead>
                      <tr style={{ background: 'var(--table-th-bg)', borderBottom: '2px solid var(--neon)' }}>
                        <th style={{ padding: '12px 16px', border: '2px solid var(--neon)' }}>VARIABLE</th>
                        <th style={{ padding: '12px 16px', border: '2px solid var(--neon)' }}>COEFFICIENT (a<sub>ij</sub>)</th>
                        <th style={{ padding: '12px 16px', border: '2px solid var(--neon)' }}>INTEGER PART ⌊a<sub>ij</sub>⌋</th>
                        <th style={{ padding: '12px 16px', border: '2px solid var(--neon)' }}>FRACTIONAL PART (f<sub>j</sub>)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentStep.decomposition.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          style={{
                            background: row.isRhs ? 'var(--neon-faint)' : 'transparent',
                            fontWeight: row.isRhs ? 800 : 700,
                          }}
                        >
                          <td style={{ padding: '10px 14px', border: '2px solid var(--neon)' }}>
                            {row.isRhs ? 'RHS' : displayVariable(row.varName)}
                          </td>
                          <td style={{ padding: '10px 14px', border: '2px solid var(--neon)' }}>
                            <FractionValue value={row.coeff} />
                          </td>
                          <td style={{ padding: '10px 14px', border: '2px solid var(--neon)' }}>
                            {row.floor}
                          </td>
                          <td style={{ padding: '10px 14px', border: '2px solid var(--neon)', color: row.frac !== '0' ? 'var(--text-dim)' : 'var(--neon)' }}>
                            <FractionValue value={row.frac} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Cut Equation Result Box */}
              <div
                style={{
                  padding: '14px 18px',
                  background: 'var(--bg-panel)',
                  border: '2px solid var(--neon)',
                  borderRadius: '6px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ fontSize: '0.85rem', fontWeight: 800, letterSpacing: '0.1em', color: 'var(--text-dim)' }}>
                  DERIVED GOMORY FRACTIONAL CUT:
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--neon)', textShadow: '0 0 8px var(--neon-dim)' }}>
                  <MathText text={formatEmbeddedFractions(currentStep.cutInequalityStr, formatConfig)} />
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-dim)', marginTop: '2px' }}>
                  WITH CUT SLACK VARIABLE ({displayVariable(currentStep.cutSlackName || 'Sc₁')}):
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--neon)' }}>
                  <MathText text={formatEmbeddedFractions(currentStep.augmentedCutStr, formatConfig)} />
                </div>
              </div>
            </div>
          )}

          {/* Step 8 (Branch and Bound): Check for Fractional RHS and Branch Out Its Floor and Ceiling */}
          {currentStep.type === 'BRANCH_FLOOR_CEILING' && (
            <div
              style={{
                width: '100%',
                padding: '12px 0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div style={{ width: '100%', overflowX: 'auto' }}>
                <table
                  className="solver-table-full tabular-nums"
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    border: '2px solid var(--table-border)',
                    background: 'var(--table-bg)',
                    fontFamily: 'var(--font-retro), monospace',
                    color: 'var(--text-main)',
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textAlign: 'center',
                  }}
                >
                  <thead>
                    <tr style={{ background: 'var(--table-th-bg)' }}>
                      <th style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)', width: '16%' }}>
                        VAR
                      </th>
                      <th style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)', width: '18%' }}>
                        RHS
                      </th>
                      <th style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)', width: '16%' }}>
                        ⌊VAR⌋
                      </th>
                      <th style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)', width: '16%' }}>
                        ⌈VAR⌉
                      </th>
                      <th style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)', width: '34%' }}>
                        BRANCH PARTITION
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      (currentStep.fractionalVariables && currentStep.fractionalVariables.length > 0)
                        ? currentStep.fractionalVariables
                        : (currentStep.decisionVariableChecks || [])
                    ).map((item, idx) => (
                      <tr key={idx}>
                        <td style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)' }}>
                          {displayVariable(item.varName)}
                        </td>
                        <td style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)', fontSize: '0.96rem' }}>
                          <FractionValue value={item.value} />
                        </td>
                        <td style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)' }}>
                          {item.isInteger ? item.numericValue : item.floor}
                        </td>
                        <td style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)' }}>
                          {item.isInteger ? item.numericValue : item.ceiling}
                        </td>
                        <td style={{ padding: '12px 16px', border: '1.5px solid var(--table-border)', letterSpacing: '0.06em' }}>
                          {item.isInteger
                            ? 'INTEGER (NO BRANCH)'
                            : `${displayVariable(item.varName)} ≤ ${item.floor}  ∨  ${displayVariable(item.varName)} ≥ ${item.ceiling}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Step 9: Check the Integer Feasibility of Each Branch Formed */}
          {currentStep.type === 'CHECK_BRANCH_FEASIBILITY' && (
            <div
              style={{
                width: '100%',
                padding: '12px 0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div style={{ width: '100%', overflowX: 'auto' }}>
                <table
                  className="solver-table-full tabular-nums"
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    border: '2px solid var(--table-border)',
                    background: 'var(--table-bg)',
                    fontFamily: 'var(--font-retro), monospace',
                    color: 'var(--text-main)',
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textAlign: 'center',
                  }}
                >
                  <thead>
                    <tr style={{ background: 'var(--table-th-bg)' }}>
                      {currentStep.branchCheckTable?.headers?.map((header, hIdx) => {
                        const hUpper = String(header).toUpperCase();
                        const displayHeader =
                          hUpper === 'F'
                            ? 'FEASIBILITY'
                            : hUpper === 'O'
                            ? 'OPTIMALITY'
                            : displayVariable(header);
                        return (
                          <th
                            key={hIdx}
                            style={{
                              padding: '12px 16px',
                              border: '1.5px solid var(--table-border)',
                              textAlign: 'center',
                              verticalAlign: 'middle',
                            }}
                          >
                            {displayHeader}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {currentStep.branchCheckTable?.rows?.map((row, rIdx) => {
                      const isOpt = row.optimality === 'OPTIMAL' || row.o === 'OPTIMAL' || Boolean(row.isOptimal);
                      const isFeas =
                        (row.feasibility === 'FEASIBLE' || row.f === 'FEASIBLE' || Boolean(row.isFeasible)) &&
                        row.feasibility !== 'INFEASIBLE' &&
                        row.f !== 'INFEASIBLE';

                      return (
                        <tr
                          key={rIdx}
                          style={{
                            background: isOpt
                              ? 'var(--surface-highlight)'
                              : isFeas
                              ? 'var(--surface-subtle)'
                              : 'transparent',
                            transition: 'background 0.2s',
                          }}
                        >
                          {currentStep.branchCheckTable?.varNames?.map((vName, vIdx) => (
                            <td
                              key={vIdx}
                              style={{
                                padding: '12px 16px',
                                border: '1.5px solid var(--table-border)',
                                fontWeight: isOpt ? 800 : 700,
                                color: 'var(--text-main)',
                              }}
                            >
                              <FractionValue value={row.values[vName]} />
                            </td>
                          ))}
                          <td
                            style={{
                              padding: '12px 16px',
                              border: '1.5px solid var(--table-border)',
                              fontWeight: isOpt ? 800 : 700,
                              color: 'var(--text-main)',
                            }}
                          >
                            <FractionValue value={row.z} />
                          </td>
                          <td
                            style={{
                              padding: '12px 16px',
                              border: '1.5px solid var(--table-border)',
                              fontWeight: isOpt ? 800 : 700,
                              color: isFeas ? 'var(--text-main)' : 'var(--error-text)',
                            }}
                          >
                            {isFeas ? 'FEASIBLE' : 'INFEASIBLE'}
                          </td>
                          <td
                            style={{
                              padding: '12px 16px',
                              border: '1.5px solid var(--table-border)',
                              fontWeight: isOpt ? 800 : 700,
                              color: isOpt ? 'var(--text-main)' : 'var(--text-dim)',
                            }}
                          >
                            {isOpt ? 'OPTIMAL' : isFeas ? 'SUBOPTIMAL' : 'NON OPTIMAL'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tableau Steps (Intermediate Iterations or Terminal Infeasible/Unbounded Tableau) */}
          {currentStep.tableau && (!isLastStep || !isOptimalStep) && currentStep.type !== 'OPTIMAL_EXTRACTION' && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap', width: '100%' }}>
              <div style={{ flex: '1 1 540px', minWidth: 0, width: '100%', overflowX: 'auto' }}>
                <SimplexTableau
                  iterationIndex={currentStep.iterationIndex ?? safeStep}
                  basicVars={currentStep.basicVars || []}
                  colHeaders={currentStep.colHeaders || []}
                  tableau={currentStep.tableau}
                  ratios={currentStep.ratios}
                  pivot={currentStep.pivot}
                  objectiveName={currentStep.objectiveName || 'Z'}
                  colRatioLabel={currentStep.colRatioLabel || (currentStep.isNMR || currentStep.type === 'NMR_PIVOT_SELECTION' ? ['NMR', '—'] : ['DUAL', '—'])}
                />
              </div>

              {/* Side Elementary Row Operations Box (shown whenever ERO performed) */}
              {currentStep.rowOperations && currentStep.rowOperations.length > 0 && (
                <div
                  style={{
                    flex: '0 0 auto',
                    minWidth: '220px',
                    maxWidth: '340px',
                    padding: '14px 16px',
                    background: 'var(--bg-panel)',
                    border: '2px solid var(--neon)',
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--neon)', letterSpacing: '0.1em' }}>
                    ELEMENTARY ROW OPERATIONS:
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontFamily: 'monospace', fontSize: '0.88rem', color: 'var(--text-dim)' }}>
                    {currentStep.rowOperations.map((op, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: '6px 10px',
                          background: 'var(--header-bg)',
                          borderLeft: '3px solid var(--neon)',
                          borderRadius: '3px',
                          display: 'flex',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '4px',
                        }}
                      >
                        <RowOpEquation op={op} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Last Step: Summary of Optimal Values Only (no simplex table) */}
          {isOptimalStep && (
            <OptimalSummaryCard
              optimalZ={optimalZ}
              vectorNames={vectorNames}
              vectorValues={vectorValues}
              variables={variables}
              slacks={slacks}
              dualVariables={results.dualVariables}
              continuousZ={results?.continuousZ || currentStep?.continuousZ}
              winningBranch={results?.winningBranch || currentStep?.winningBranch}
              onExportJSON={handleExportJSON}
              onExportCSV={handleExportCSV}
              csvLabel="EXPORT TABLEAU (CSV) ⤓"
              statusVariant={results.truncated ? 'warning' : 'optimal'}
            />
          )}
        </div>
      )}

      {/* ── Step Description & Solution Status ── */}
      <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {currentStep?.description && (
          <div
            style={{
              fontSize: '0.95rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              color: 'var(--text-main)',
              fontFamily: 'var(--font-retro)',
              textTransform: 'uppercase',
            }}
          >
            <MathText text={currentStep.description} />
          </div>
        )}

        {(currentStep?.hasSimplexTable || currentStep?.tableau || isLastStep) && (
          <div
            style={{
              fontSize: '0.95rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              color: currentStep?.statusText?.includes('INFEASIBLE') || currentStep?.statusText?.includes('UNBOUNDED')
                ? 'var(--error-text)'
                : 'var(--text-main)',
              fontFamily: 'var(--font-retro)',
              textTransform: 'uppercase',
            }}
          >
            <MathText
              text={currentStep?.statusText || (status?.includes('Optimal')
                ? 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS OPTIMAL'
                : 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS NOT OPTIMAL')}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default SolverResults;
