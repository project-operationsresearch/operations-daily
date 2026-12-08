import React from 'react';
import { FractionValue } from './SimplexTableau';
import { toFraction, toBigM, BigMValue } from '../../services/fractionUtils';
import { formatVariable } from '../../services/mathFormatting';

/* ─────────────────────────────────────────────────
   RowOpEquation
   Renders elementary row operations in clean mathematical notation
───────────────────────────────────────────────── */
export const RowOpEquation = ({ op }) => {
  if (!op) return null;
  if (typeof op === 'string') {
    return <span>{op}</span>;
  }

  const pLabel = formatVariable(op.pivotRowLabel);
  const tLabel = formatVariable(op.targetRowLabel);

  if (op.type === 'NORMALIZE') {
    if (!op.a) {
      return <span>{op.text || `${tLabel} = ${tLabel}`}</span>;
    }
    const aNorm = toFraction(op.a);
    const isOne = aNorm.toString() === '1';
    const aAbsStr = aNorm.abs().toDisplayString();
    const isNeg = aNorm.isNegative();

    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
        {!isOne && (
          <>
            {isNeg && <span>-</span>}
            <FractionValue value={aAbsStr} />
          </>
        )}
        <span>
          {tLabel} = {tLabel}
        </span>
      </span>
    );
  }

  // Elimination: a Rp + Rt = Rt
  const aRaw = op.a;
  if (!aRaw) {
    return <span>{op.text || ''}</span>;
  }

  const isBigM =
    aRaw instanceof BigMValue ||
    (typeof aRaw === 'object' && ('k' in aRaw || 'c' in aRaw));
  const a = isBigM ? toBigM(aRaw) : toFraction(aRaw);

  // Handle BigMValue
  if (a instanceof BigMValue) {
    if (a.k.isZero()) {
      const fracVal = a.c;
      const isOne = fracVal.toString() === '1';
      const isNegOne = fracVal.toString() === '-1';
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
          {isNegOne && <span>-</span>}
          {!isOne && !isNegOne && (
            <>
              {fracVal.isNegative() && <span>-</span>}
              <FractionValue value={fracVal.abs().toDisplayString()} />
            </>
          )}
          <span>{pLabel}</span>
          <span>+</span>
          <span>{tLabel}</span>
          <span>=</span>
          <span>{tLabel}</span>
        </span>
      );
    } else if (a.c.isZero()) {
      const isOne = a.k.toString() === '1';
      const isNegOne = a.k.toString() === '-1';
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
          {isNegOne ? (
            <span>-M</span>
          ) : isOne ? (
            <span>M</span>
          ) : (
            <span>
              {a.k.isNegative() ? '-' : ''}
              <FractionValue value={a.k.abs().toDisplayString()} />M
            </span>
          )}
          <span>{pLabel}</span>
          <span>+</span>
          <span>{tLabel}</span>
          <span>=</span>
          <span>{tLabel}</span>
        </span>
      );
    } else {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
          <span>(</span>
          <FractionValue value={a.toDisplayString()} />
          <span>)</span>
          <span>{pLabel}</span>
          <span>+</span>
          <span>{tLabel}</span>
          <span>=</span>
          <span>{tLabel}</span>
        </span>
      );
    }
  }

  // Fraction case
  const isOne = a.toString() === '1';
  const isNegOne = a.toString() === '-1';
  const aAbs = a.abs();

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
      {isNegOne && <span>-</span>}
      {!isOne && !isNegOne && (
        <>
          {a.isNegative() && <span>-</span>}
          <FractionValue value={aAbs.toDisplayString()} />
        </>
      )}
      <span>{pLabel}</span>
      <span>+</span>
      <span>{tLabel}</span>
      <span>=</span>
      <span>{tLabel}</span>
    </span>
  );
};

export default RowOpEquation;
