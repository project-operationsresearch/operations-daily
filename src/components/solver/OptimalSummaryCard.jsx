import React from 'react';
import { FractionValue } from './SimplexTableau';
import { displayVariable } from '../../services/mathFormatting';

/* ─────────────────────────────────────────────────
   OptimalSummaryCard
   Visualizes the optimal solution vector, decision variables,
   slack/surplus variables, strong duality bounds, and unified
   JSON / CSV exports with full Light and Dark theme parity.
───────────────────────────────────────────────── */
const OptimalSummaryCard = ({
  optimalZ,
  vectorNames = [],
  vectorValues = [],
  variables = {},
  slacks = {},
  dualVariables = null,
  continuousZ = null,
  winningBranch = null,
  extraMetrics = null,
  onExportJSON = null,
  onExportCSV = null,
  csvLabel = 'EXPORT CSV ⤓',
  statusVariant = 'optimal', // 'optimal' | 'warning' | 'error'
  vectorLabel = 'OPTIMAL VALUES',
  children = null,
}) => {
  if (optimalZ === undefined || vectorNames.length === 0) return null;

  const isError = statusVariant === 'error';
  const isWarning = statusVariant === 'warning';

  const cardBg = isError
    ? 'var(--error-bg)'
    : isWarning
    ? 'var(--warning-bg)'
    : 'var(--surface-elevated)';

  const cardBorder = isError
    ? 'var(--error-border)'
    : isWarning
    ? 'var(--warning-border)'
    : 'var(--table-border)';

  const titleColor = isError
    ? 'var(--error-text)'
    : isWarning
    ? 'var(--warning-text)'
    : 'var(--text-main)';

  const bodyColor = isError
    ? 'var(--error-text)'
    : isWarning
    ? 'var(--warning-text)'
    : 'var(--text-dim)';

  const exportBtnStyle = {
    fontSize: '0.82rem',
    fontWeight: 700,
    letterSpacing: '0.08em',
    padding: '6px 12px',
    borderRadius: '4px',
    backgroundColor: 'var(--btn-bg)',
    color: 'var(--btn-text)',
    border: '1px solid var(--btn-border)',
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.15s ease',
  };

  return (
    <div
      className="tabular-nums"
      style={{
        padding: '16px 20px',
        background: cardBg,
        border: `2px solid ${cardBorder}`,
        borderRadius: '8px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        width: '100%',
        boxShadow: 'var(--glow-shadow)',
      }}
    >
      {/* Vector Notation: (Z, X₁, X₂, S₁, S₂) = (...) */}
      <div
        style={{
          fontSize: '1.02rem',
          fontWeight: 800,
          letterSpacing: '0.08em',
          color: titleColor,
          fontFamily: 'var(--font-retro)',
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '2px',
        }}
      >
        <span>{vectorLabel}: (</span>
        {vectorNames.map((name, idx) => (
          <React.Fragment key={idx}>
            <span>{displayVariable(name)}</span>
            {idx < vectorNames.length - 1 ? <span>,</span> : null}
          </React.Fragment>
        ))}
        <span>)=(&nbsp;</span>
        {vectorValues.map((val, idx) => (
          <React.Fragment key={idx}>
            <FractionValue value={val} />
            {idx < vectorValues.length - 1 ? <span>,&nbsp;</span> : null}
          </React.Fragment>
        ))}
        <span>)</span>
      </div>

      {/* Individual Extracted Metrics */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '20px',
          fontSize: '0.94rem',
          color: bodyColor,
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <div>
          Z = <FractionValue value={optimalZ} />
        </div>

        {dualVariables && (
          <div style={{ opacity: 0.95 }}>
            W = <FractionValue value={optimalZ} />{' '}
            <span style={{ fontSize: '0.84rem', opacity: 0.9 }}>
              (STRONG DUALITY: Z* = W*)
            </span>
          </div>
        )}

        {Object.entries(variables || {}).map(([vName, vVal]) => (
          <div key={vName}>
            {displayVariable(vName)} = <FractionValue value={vVal} />
          </div>
        ))}

        {dualVariables &&
          Object.entries(dualVariables).map(([yName, yVal]) => (
            <div key={yName} style={{ opacity: 0.92, color: 'var(--text-dim)' }}>
              {displayVariable(yName)} = <FractionValue value={yVal} />
            </div>
          ))}

        {Object.entries(slacks || {}).map(([sName, sVal]) => (
          <div key={sName} style={{ opacity: 0.92 }}>
            {displayVariable(sName)} = <FractionValue value={sVal} />
          </div>
        ))}

        {continuousZ && (
          <div
            style={{
              width: '100%',
              fontSize: '0.90rem',
              color: bodyColor,
              opacity: 0.95,
              marginTop: '4px',
            }}
          >
            Continuous LP Bound: Z<sub>LP</sub> ={' '}
            <FractionValue value={continuousZ} /> ➔ Optimal Integer: Z<sub>IP</sub> ={' '}
            <FractionValue value={optimalZ} />
            {winningBranch && (
              <span style={{ marginLeft: '10px', color: 'var(--text-main)' }}>
                (Derived from {winningBranch?.name || 'optimal branch'})
              </span>
            )}
          </div>
        )}

        {extraMetrics && (
          <div
            style={{
              width: '100%',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px',
              fontSize: '0.90rem',
              color: bodyColor,
              marginTop: '4px',
            }}
          >
            {extraMetrics}
          </div>
        )}

        {(onExportJSON || onExportCSV) && (
          <div
            style={{
              width: '100%',
              display: 'flex',
              gap: '10px',
              flexWrap: 'wrap',
              marginTop: '6px',
              paddingTop: '10px',
              borderTop: '1px solid var(--border-subtle)',
              alignItems: 'center',
            }}
          >
            <span
              style={{
                fontSize: '0.82rem',
                color: titleColor,
                fontWeight: 700,
                letterSpacing: '0.08em',
              }}
            >
              DATA EXPORT:
            </span>
            {onExportJSON && (
              <button type="button" onClick={onExportJSON} style={exportBtnStyle}>
                EXPORT JSON ⤓
              </button>
            )}
            {onExportCSV && (
              <button type="button" onClick={onExportCSV} style={exportBtnStyle}>
                {csvLabel}
              </button>
            )}
          </div>
        )}

        {children}
      </div>
    </div>
  );
};

export default OptimalSummaryCard;
