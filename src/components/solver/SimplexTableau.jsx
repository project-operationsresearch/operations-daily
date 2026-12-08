import React from 'react';
import { formatVariable } from '../../services/mathFormatting';
import { useNumberFormat } from '../../context/NumberFormatContext';
import {
  NUMBER_DISPLAY_MODES,
  formatNumericValue,
} from '../../services/numberFormatService';

const StackedFraction = ({ sign = '', num, den, mSuffix = '' }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center' }}>
    <span
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        verticalAlign: 'middle',
        lineHeight: 0.9,
        textAlign: 'center',
        margin: '0 2px',
        fontSize: '0.9em',
      }}
    >
      <span style={{ borderBottom: '1px solid currentColor', padding: '0 2px 1px' }}>
        {sign}{num}
      </span>
      <span style={{ padding: '1px 2px 0' }}>{den}</span>
    </span>
    {mSuffix && <span>{mSuffix}</span>}
  </span>
);

/**
 * FractionValue component for rendering numbers cleanly in retro style.
 * Honors the global Number Display preference (exact stacked fractions vs. rounded decimals).
 */
export const FractionValue = ({ value }) => {
  const { formatConfig } = useNumberFormat();

  if (value === null || value === undefined || value === '') return '—';
  const rawText = String(value).trim();
  if (rawText === '-' || rawText === '—') return '—';

  const formattedText = formatNumericValue(value, formatConfig);

  if (formatConfig.mode === NUMBER_DISPLAY_MODES.DECIMAL) {
    return <span>{formattedText}</span>;
  }

  // Fraction mode: handle compound expressions with addition or subtraction (e.g. "4 - 7M", "-1/3 + 2/3M")
  if (formattedText.includes(' + ') || formattedText.includes(' - ')) {
    const parts = formattedText.split(/(\s+[+-]\s+)/);
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: '1px' }}>
        {parts.map((part, pIdx) => {
          const trimmed = part.trim();
          if (trimmed === '+' || trimmed === '-') {
            return <span key={pIdx}>&nbsp;{trimmed}&nbsp;</span>;
          }
          const fracMatch = trimmed.match(/^(-?)(\d+)\/(\d+)(M?)$/);
          if (fracMatch) {
            const [, sign, num, den, mSuffix] = fracMatch;
            return <StackedFraction key={pIdx} sign={sign} num={num} den={den} mSuffix={mSuffix} />;
          }
          return <span key={pIdx}>{trimmed}</span>;
        })}
      </span>
    );
  }

  // Single term with potential M (e.g. "-1/3M", "1/3M", or "-1/3")
  const match = formattedText.match(/^(-?)(\d+)\/(\d+)(M?)$/);
  if (!match) return <span>{formattedText}</span>;
  const [, sign, num, den, mSuffix] = match;
  return <StackedFraction sign={sign} num={num} den={den} mSuffix={mSuffix} />;
};

/**
 * Standardized SimplexTableau Component
 * Matches the specification in image.png:
 * +-----+----+---+----+----+----+----+-----+---+
 * |  In | BV | Z | X1 | X2 | S1 | S2 | RHS | R |
 * +-----+----+---+----+----+----+----+-----+---+
 * |  R1 | X1 | 0 |  1 |  0 | -1 |  2 |   4 | - |
 * |  R2 | X2 | 0 |  0 |  1 |  1 | -1 |   2 | - |
 * |  R3 | Z  | 1 |  0 |  0 |  1 |  2 |  20 | - |
 * +-----+----+---+----+----+----+----+-----+---+
 */
const SimplexTableau = ({
  iterationIndex = 0,
  basicVars = [],
  colHeaders = [],
  tableau = [],
  ratios = null,
  pivot = null,
  objectiveName = 'Z',
  title = null,
  colRatioLabel = null,
}) => {
  if (!tableau || tableau.length === 0) return null;

  const totalRows = tableau.length;
  const zRowIdx = totalRows - 1;

  // Separate variable columns and RHS column
  // colHeaders typically ends with 'RHS'
  const hasRhsHeader = colHeaders.length > 0 && colHeaders[colHeaders.length - 1].toUpperCase() === 'RHS';
  const rawVarHeaders = hasRhsHeader ? colHeaders.slice(0, -1) : colHeaders;

  // Check if Z is already present in headers
  const hasExplicitZ = rawVarHeaders.some((h) => h.toUpperCase() === 'Z' || h.toUpperCase() === 'W');
  const varHeaders = hasExplicitZ ? rawVarHeaders.filter((h) => h.toUpperCase() !== 'Z' && h.toUpperCase() !== 'W') : rawVarHeaders;

  // Map of column names to original tableau column index
  const varColIndices = varHeaders.map((vh) => {
    return colHeaders.findIndex((h) => h === vh);
  });
  const rhsColIdx = hasRhsHeader ? colHeaders.length - 1 : (tableau[0] ? tableau[0].length - 1 : 0);

  const iterationLabel = `I${iterationIndex}`;

  const isColRatioTest = Boolean(ratios?.some((r) => r?.col !== undefined));

  return (
    <div style={{ width: '100%', overflowX: 'auto', background: 'var(--bg-panel)', borderRadius: '8px', border: '2px solid var(--neon)' }}>
      {title && (
        <div
          style={{
            padding: '8px 12px',
            background: 'var(--header-bg)',
            borderBottom: '2px solid var(--neon)',
            fontSize: '0.90rem',
            fontWeight: 700,
            letterSpacing: '0.12em',
            color: 'var(--neon)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <span>{title}</span>
          {pivot && (
            <span style={{ fontSize: '0.85rem', color: 'var(--neon)', fontWeight: 600 }}>
              Entering: <strong>{formatVariable(pivot.enteringVar)}</strong> | Leaving: <strong>{formatVariable(pivot.leavingVar)}</strong> | Pivot: <strong><FractionValue value={pivot.value} /></strong>
            </span>
          )}
        </div>
      )}

      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          textAlign: 'center',
          fontFamily: 'var(--font-retro)',
          fontSize: '0.92rem',
          background: 'var(--table-bg)',
          color: 'var(--neon)',
        }}
      >
        <thead>
          <tr style={{ background: 'var(--table-th-bg)', borderBottom: '2px solid var(--border-panel, var(--neon))' }}>
            {/* Iteration Header (e.g. I0, I1, I2) */}
            <th
              style={{
                padding: '10px 14px',
                borderRight: '1.5px solid var(--border-panel, #4ade80)',
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: 'var(--text-main, #4ade80)',
                minWidth: '55px',
              }}
            >
              {iterationLabel}
            </th>

            {/* Basic Variables Column Header */}
            <th
              style={{
                padding: '10px 14px',
                borderRight: '1.5px solid var(--border-panel, #4ade80)',
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: 'var(--text-main, #4ade80)',
                minWidth: '60px',
              }}
            >
              BV
            </th>

            {/* Explicit Z Column Header */}
            <th
              style={{
                padding: '10px 14px',
                borderRight: '1.5px solid var(--border-panel, #4ade80)',
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: 'var(--text-main, #4ade80)',
                minWidth: '50px',
              }}
            >
              {objectiveName}
            </th>

            {/* Constraint / Decision & Slack Variable Columns */}
            {varHeaders.map((colName, vIdx) => {
              const origCol = varColIndices[vIdx];
              const isPivotCol = pivot && pivot.col === origCol;

              return (
                <th
                  key={colName}
                  style={{
                    padding: '10px 14px',
                    borderRight: isPivotCol ? '2px solid var(--border-panel, #4ade80)' : '1.5px solid var(--border-panel, #4ade80)',
                    borderLeft: isPivotCol ? '2px solid var(--border-panel, #4ade80)' : 'none',
                    borderTop: isPivotCol ? '2.5px solid var(--border-panel, #4ade80)' : 'none',
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    color: 'var(--text-main, #4ade80)',
                    background: isPivotCol ? 'var(--neon-faint, rgba(74, 222, 128, 0.22))' : 'transparent',
                    boxShadow: isPivotCol ? 'inset 0 0 14px rgba(74, 222, 128, 0.3)' : 'none',
                    minWidth: '60px',
                  }}
                >
                  {formatVariable(colName)}
                </th>
              );
            })}

            {/* RHS Column Header */}
            <th
              style={{
                padding: '10px 14px',
                borderRight: '1.5px solid var(--border-panel, #4ade80)',
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: 'var(--text-main, #4ade80)',
                minWidth: '70px',
              }}
            >
              RHS
            </th>

            {/* Ratio Column Header (PMR) */}
            <th
              style={{
                padding: '10px 14px',
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: 'var(--text-main, #4ade80)',
                minWidth: '65px',
              }}
            >
              PMR
            </th>
          </tr>
        </thead>

        <tbody>
          {tableau.map((row, rIdx) => {
            const isZRow = rIdx === zRowIdx;
            const rowNumberLabel = `R${rIdx + 1}`;
            const isPivotRow = pivot && pivot.row === rIdx;

            // Basic variable for this row
            const bvName = isZRow
              ? (basicVars[rIdx] || objectiveName)
              : (basicVars[rIdx] || `S${rIdx + 1}`);

            // Z column coefficient: 1 for objective row, 0 for constraints
            const zCoeff = isZRow ? 1 : 0;

            // Ratio for this row
            const ratioItem = ratios?.find((r) => r?.row === rIdx);

            return (
              <tr
                key={rIdx}
                style={{
                  borderTop: isPivotRow ? '2px solid var(--border-panel, #4ade80)' : 'none',
                  borderBottom: isPivotRow ? '2px solid var(--border-panel, #4ade80)' : rIdx === totalRows - 1 && !isColRatioTest ? 'none' : '1.5px solid var(--border-panel, #4ade80)',
                  background: isPivotRow
                    ? 'var(--neon-faint, rgba(74, 222, 128, 0.2))'
                    : isZRow
                    ? 'var(--neon-faint, rgba(74, 222, 128, 0.05))'
                    : 'transparent',
                }}
              >
                {/* 1. Row Number (R1, R2, R3...) */}
                <td
                  style={{
                    padding: '9px 12px',
                    borderRight: '1.5px solid var(--border-panel, #4ade80)',
                    fontWeight: isPivotRow ? 900 : 700,
                    letterSpacing: '0.08em',
                    color: 'var(--text-main, #4ade80)',
                    background: isPivotRow ? 'var(--neon-faint, rgba(74, 222, 128, 0.25))' : 'transparent',
                  }}
                >
                  {rowNumberLabel}
                </td>

                {/* 2. BV (Basic Variable) */}
                <td
                  style={{
                    padding: '9px 12px',
                    borderRight: '1.5px solid var(--border-panel, #4ade80)',
                    fontWeight: 800,
                    color: 'var(--text-main, #4ade80)',
                    background: isPivotRow ? 'var(--neon-faint, rgba(74, 222, 128, 0.25))' : 'transparent',
                  }}
                >
                  {formatVariable(bvName)}
                </td>

                {/* 3. Z Coefficient */}
                <td
                  style={{
                    padding: '9px 12px',
                    borderRight: '1.5px solid var(--border-panel, #4ade80)',
                    fontWeight: isZRow ? 800 : 500,
                    color: 'var(--text-main, #4ade80)',
                  }}
                >
                  {zCoeff}
                </td>

                {/* 4. Constraint Variable Values */}
                {varHeaders.map((colName, vIdx) => {
                  const origCol = varColIndices[vIdx];
                  const cellVal = origCol !== -1 && row[origCol] !== undefined ? row[origCol] : 0;
                  const isPivotCell = pivot && pivot.row === rIdx && pivot.col === origCol;
                  const isPivotCol = pivot && pivot.col === origCol;

                  return (
                    <td
                      key={colName}
                      style={{
                        padding: '9px 12px',
                        borderTop: isPivotCell ? '2px solid var(--border-panel, #4ade80)' : 'none',
                        borderBottom: isPivotCell ? '2px solid var(--border-panel, #4ade80)' : 'none',
                        borderLeft: isPivotCell ? '2px solid var(--border-panel, #4ade80)' : isPivotCol ? '2px solid var(--border-panel, #4ade80)' : 'none',
                        borderRight: isPivotCell ? '2px solid var(--border-panel, #4ade80)' : isPivotCol ? '2px solid var(--border-panel, #4ade80)' : '1.5px solid var(--border-panel, #4ade80)',
                        color: 'var(--text-main, #4ade80)',
                        background: isPivotCell
                          ? 'var(--neon-dim, rgba(74, 222, 128, 0.35))'
                          : isPivotCol
                          ? 'var(--neon-faint, rgba(74, 222, 128, 0.22))'
                          : isPivotRow
                          ? 'var(--neon-faint, rgba(74, 222, 128, 0.2))'
                          : 'transparent',
                        fontWeight: isPivotCell ? 900 : isPivotCol || isPivotRow ? 800 : isZRow ? 700 : 500,
                      }}
                    >
                      <FractionValue value={cellVal} />
                    </td>
                  );
                })}

                {/* 5. RHS Column */}
                <td
                  style={{
                    padding: '9px 12px',
                    borderRight: '1.5px solid var(--border-panel, #4ade80)',
                    fontWeight: 700,
                    color: 'var(--text-main, #4ade80)',
                    background: isPivotRow ? 'var(--neon-faint, rgba(74, 222, 128, 0.2))' : 'transparent',
                  }}
                >
                  <FractionValue value={row[rhsColIdx]} />
                </td>

                {/* 6. Ratio Column (PMR) */}
                <td
                  style={{
                    padding: '9px 12px',
                    color: 'var(--text-main, #4ade80)',
                    fontWeight: isPivotRow ? 800 : 500,
                    background: isPivotRow ? 'var(--neon-faint, rgba(74, 222, 128, 0.22))' : 'transparent',
                  }}
                >
                  {(() => {
                    if (isZRow) return '-';
                    if (!ratioItem) return '-';
                    if (ratioItem.value === '—' || ratioItem.value === '-' || ratioItem.value === undefined) {
                      return '-';
                    }
                    return <FractionValue value={ratioItem.value} />;
                  })()}
                </td>
              </tr>
            );
          })}
        </tbody>

        {isColRatioTest && (
          <tfoot>
            <tr style={{ background: 'var(--table-th-bg)', borderTop: '2px solid var(--border-panel, var(--neon))' }}>
              <td
                style={{
                  padding: '9px 12px',
                  borderRight: '1.5px solid var(--border-panel, #4ade80)',
                  color: 'var(--text-main, #4ade80)',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                }}
              >
                {colRatioLabel ? (Array.isArray(colRatioLabel) ? colRatioLabel[0] : colRatioLabel) : 'NMR'}
              </td>
              <td
                style={{
                  padding: '9px 12px',
                  borderRight: '1.5px solid var(--border-panel, #4ade80)',
                  color: 'var(--text-main, #4ade80)',
                }}
              >
                —
              </td>
              <td
                style={{
                  padding: '9px 12px',
                  borderRight: '1.5px solid var(--border-panel, #4ade80)',
                  color: 'var(--text-main, #4ade80)',
                }}
              >
                —
              </td>
              {varHeaders.map((colName, vIdx) => {
                const origCol = varColIndices[vIdx];
                const ratioItem = ratios.find((r) => r?.col === origCol);
                const isPivot = pivot && pivot.col === origCol;

                return (
                  <td
                    key={colName}
                    style={{
                      padding: '9px 12px',
                      borderRight: '1.5px solid var(--border-panel, #4ade80)',
                      color: 'var(--text-main, #4ade80)',
                      background: isPivot ? 'var(--neon-faint, rgba(74, 222, 128, 0.22))' : 'transparent',
                      fontWeight: isPivot ? 800 : 500,
                    }}
                  >
                    {ratioItem ? (
                      <FractionValue value={ratioItem.value} />
                    ) : (
                      '—'
                    )}
                  </td>
                );
              })}
              <td style={{ padding: '9px 12px', borderRight: '1.5px solid var(--border-panel, #4ade80)', color: 'var(--text-main, #4ade80)' }}>—</td>
              <td style={{ padding: '9px 12px', color: 'var(--text-main, #4ade80)' }}>—</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export default SimplexTableau;
