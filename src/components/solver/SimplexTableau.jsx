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
  const ratioFooterLabel = colRatioLabel ? (Array.isArray(colRatioLabel) ? colRatioLabel[0] : colRatioLabel) : 'NMR';

  return (
    <div className="simplex-tableau-wrap">
      {(title || pivot) && (
        <div className="simplex-tableau-bar">
          {title && <span className="simplex-tableau-title">{title}</span>}
          {pivot && (
            <div className="simplex-pivot-legend">
              <span className="simplex-legend-chip">
                <span className="simplex-legend-swatch is-row" aria-hidden="true" />
                <span>PIVOT ROW ({formatVariable(pivot.leavingVar)})</span>
              </span>
              <span className="simplex-legend-chip">
                <span className="simplex-legend-swatch is-col" aria-hidden="true" />
                <span>PIVOT COL ({formatVariable(pivot.enteringVar)})</span>
              </span>
              <span className="simplex-legend-chip">
                <span className="simplex-legend-swatch is-cell" aria-hidden="true" />
                <span>PIVOT: <strong><FractionValue value={pivot.value} /></strong></span>
              </span>
            </div>
          )}
        </div>
      )}

      <table className={`simplex-tableau-table${isColRatioTest ? ' has-tfoot' : ''}`}>
        <thead>
          <tr>
            {/* Iteration Header (e.g. I0, I1, I2) */}
            <th style={{ minWidth: '55px' }}>
              {iterationLabel}
            </th>

            {/* Basic Variables Column Header */}
            <th style={{ minWidth: '60px' }}>
              BV
            </th>

            {/* Explicit Z Column Header */}
            <th className="col-z" style={{ minWidth: '50px' }}>
              {objectiveName}
            </th>

            {/* Constraint / Decision & Slack Variable Columns */}
            {varHeaders.map((colName, vIdx) => {
              const origCol = varColIndices[vIdx];
              const isPivotCol = pivot && pivot.col === origCol;

              return (
                <th
                  key={colName}
                  className={isPivotCol ? 'is-pivot-col' : undefined}
                  style={{ minWidth: '60px' }}
                >
                  {formatVariable(colName)}
                </th>
              );
            })}

            {/* RHS Column Header */}
            <th className="col-rhs" style={{ minWidth: '70px' }}>
              RHS
            </th>

            {/* Ratio Column Header (PMR) */}
            <th className="col-pmr" style={{ minWidth: '65px' }}>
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
              <tr key={rIdx} className={isZRow ? 'is-z-row' : undefined}>
                {/* 1. Row Number (R1, R2, R3...) */}
                <td className={['col-row-num', isPivotRow ? 'is-pivot-row' : ''].filter(Boolean).join(' ')}>
                  {rowNumberLabel}
                </td>

                {/* 2. BV (Basic Variable) */}
                <td className={['col-bv', isPivotRow ? 'is-pivot-row' : ''].filter(Boolean).join(' ')}>
                  {formatVariable(bvName)}
                </td>

                {/* 3. Z Coefficient */}
                <td className={['col-z', isPivotRow ? 'is-pivot-row' : ''].filter(Boolean).join(' ')}>
                  {zCoeff}
                </td>

                {/* 4. Constraint Variable Values */}
                {varHeaders.map((colName, vIdx) => {
                  const origCol = varColIndices[vIdx];
                  const cellVal = origCol !== -1 && row[origCol] !== undefined ? row[origCol] : 0;
                  const isPivotCell = pivot && pivot.row === rIdx && pivot.col === origCol;
                  const isPivotCol = pivot && pivot.col === origCol;
                  const isPivotColEnd = isPivotCol && isZRow && !isColRatioTest;

                  const cellClass = isPivotCell
                    ? 'is-pivot-cell'
                    : [
                        isPivotCol ? 'is-pivot-col' : '',
                        isPivotColEnd ? 'is-pivot-col-end' : '',
                        isPivotRow ? 'is-pivot-row' : '',
                      ]
                        .filter(Boolean)
                        .join(' ') || undefined;

                  return (
                    <td key={colName} className={cellClass}>
                      <FractionValue value={cellVal} />
                    </td>
                  );
                })}

                {/* 5. RHS Column */}
                <td className={['col-rhs', isPivotRow ? 'is-pivot-row' : ''].filter(Boolean).join(' ')}>
                  <FractionValue value={row[rhsColIdx]} />
                </td>

                {/* 6. Ratio Column (PMR) */}
                <td className={['col-pmr', isPivotRow ? 'is-pivot-row' : ''].filter(Boolean).join(' ')}>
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
            <tr>
              <td className="col-row-num" style={{ fontWeight: 800, fontSize: '0.82rem' }}>
                {ratioFooterLabel}
              </td>
              <td className="col-bv">—</td>
              <td className="col-z">—</td>
              {varHeaders.map((colName, vIdx) => {
                const origCol = varColIndices[vIdx];
                const ratioItem = ratios.find((r) => r?.col === origCol);
                const isPivot = pivot && pivot.col === origCol;

                return (
                  <td
                    key={colName}
                    className={isPivot ? 'is-pivot-col is-pivot-col-end' : undefined}
                  >
                    {ratioItem ? (
                      <FractionValue value={ratioItem.value} />
                    ) : (
                      '—'
                    )}
                  </td>
                );
              })}
              <td className="col-rhs">—</td>
              <td className="col-pmr">—</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export default SimplexTableau;
