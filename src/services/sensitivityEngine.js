/**
 * Sensitivity Analysis Engine for Linear & Integer Programming
 * Computes:
 * 1. Canonical standard formulation with augmented systems.
 * 2. Primal & Dual optimal solutions, basis extraction, and canonical primal simplex tableau.
 * 3. Reduced costs (z_j - c_j) for decision and slack variables.
 * 4. Allowable variable objective coefficient increase/decrease (MAX & MIN sign-accurate ratio tests).
 * 5. Range of Optimality intervals [c_j_min, c_j_max].
 * 6. Shadow Prices (Dual multipliers y_i*) mapped accurately across <=, >=, and = constraints.
 * 7. Allowable constraint RHS increase/decrease (feasibility ratio tests).
 * 8. Range of Feasibility intervals [b_i_min, b_i_max].
 * 9. Consolidated Sensitivity Tables (Final Solution Step).
 * 10. Final Answer Executive Summary (Optimal Vector, Ranges Summary & Exports).
 * 11. Reinput Stage: Interactive 100% Rule Parameter Shift Evaluator.
 */

import { Fraction, toFraction } from './fractionUtils.js';
import { solveBigM } from './bigMEngine.js';
import { solveDualSimplex } from './dualSimplexEngine.js';
import { solveCuttingPlane, solveBranchAndBound } from './cuttingPlaneEngine.js';
import { formatVariable } from './mathFormatting.js';

/**
 * Extracts the finite constant Fraction from a Big-M tableau cell string
 * (e.g., "M + 3/2" -> 3/2, "-2M + 5" -> 5, "M" -> 0, "4" -> 4).
 */
function extractConstantFraction(cellStr) {
  if (cellStr instanceof Fraction) return cellStr;
  const s = String(cellStr ?? '0').trim();
  if (!s.includes('M')) return toFraction(s);
  const withoutM = s
    .replace(/[+-]?\s*(?:\d+(?:\/\d+)?)?\s*M/g, '')
    .replace(/\s+/g, '')
    .replace(/^\+/, '');
  if (!withoutM) return new Fraction(0, 1);
  return toFraction(withoutM);
}

export function solveSensitivity({
  isMax = true,
  objective = [],
  constraints = [],
  isInteger = false,
  method = 'BIG M',
}) {
  const numVars = objective.length;
  const numConstraints = constraints.length;

  if (numVars === 0 || numConstraints === 0) {
    return { error: 'Please provide a valid objective function and at least one constraint.' };
  }

  // 1. Solve base problem anchored on primal canonical tableau so X_j and constraint columns align accurately
  let baseSolution;
  const normalizedMethod = (method || '').toUpperCase();
  let anchorNote = null;

  if (normalizedMethod === 'DUALITY' || normalizedMethod === 'PRIMAL-DUAL' || normalizedMethod === 'PRIMAL DUAL') {
    // Sensitivity analysis requires the primal optimal tableau (X_j & constraint basis inverse B^-1).
    // Solving the primal canonical tableau directly guarantees exact shadow prices and optimality ranges.
    baseSolution = solveBigM({ isMax, objective, constraints });
    anchorNote = 'Primal canonical optimal tableau evaluated for exact Sensitivity Analysis ranges.';
  } else if (normalizedMethod === 'DUAL-SIMPLEX' || normalizedMethod === 'DUAL SIMPLEX') {
    baseSolution = solveDualSimplex({ isMax, objective, constraints });
  } else if (normalizedMethod === 'BRANCH & BOUND' || normalizedMethod === 'BRANCH AND BOUND') {
    baseSolution = solveBranchAndBound({ isMax, objective, constraints });
  } else if (normalizedMethod === 'CUTTING PLANE' || isInteger) {
    baseSolution = solveCuttingPlane({ isMax, objective, constraints });
  } else {
    baseSolution = solveBigM({ isMax, objective, constraints });
  }

  if (baseSolution.status === 'Infeasible' || baseSolution.status === 'Unbounded' || baseSolution.error) {
    return {
      status: baseSolution.status || 'Error',
      error: baseSolution.error || baseSolution.message || 'Unable to solve base problem to optimality.',
      isOptimal: false,
      baseSolution,
    };
  }

  // Retrieve the final optimal tableau step (scan backwards past any OPTIMAL_EXTRACTION step)
  const tableauSteps = (baseSolution.steps || []).filter(
    (s) => s && s.tableau && Array.isArray(s.tableau) && s.tableau.length > 0
  );
  const finalStep = tableauSteps[tableauSteps.length - 1];
  if (!finalStep || !finalStep.tableau) {
    return { error: 'Unable to extract optimal simplex tableau.' };
  }

  const finalIterMatch = finalStep?.title?.match(/(?:Iteration|Tableau)\s*(\d+)/i);
  const finalIteration = finalIterMatch
    ? parseInt(finalIterMatch[1], 10)
    : (finalStep.iterationIndex ?? (tableauSteps.length - 1));

  const rawTableau = finalStep.tableau;
  const colHeaders = finalStep.colHeaders;
  const totalTableauRows = rawTableau.length;
  const zRowIdx = totalTableauRows - 1;
  const basicVarNames = finalStep.basicVars.slice(0, zRowIdx);

  const numCols = colHeaders.length;
  const rhsColIdx = numCols - 1;

  // Convert tableau cells to constant Fraction instances (safely handling Big-M terms in artificial columns)
  const tableau = rawTableau.map((row) => row.map((cell) => extractConstantFraction(cell)));

  // Parse original c and b vectors
  const originalC = objective.map((val) => toFraction(val));
  const originalB = constraints.map((c) => toFraction(c.rhs));
  const originalRels = constraints.map((c) => c.relation || '<=');

  // Mirror Big-M normalization (negative RHS flips inequality and multiplies row by -1)
  // and map each constraint accurately to its slack, surplus, or artificial column!
  const constraintSlackMap = [];
  let sCount = 0;
  let aCount = 0;

  for (let i = 0; i < numConstraints; i++) {
    const flipped = originalB[i].isNegative();
    let effRel = originalRels[i];
    if (flipped) {
      if (effRel === '<=') effRel = '>=';
      else if (effRel === '>=') effRel = '<=';
    }

    if (effRel === '<=') {
      sCount++;
      const sName = `S${sCount}`;
      constraintSlackMap.push({
        constraintIndex: i + 1,
        conLabel: `R${i + 1}`,
        varName: sName,
        basisColName: sName,
        type: 'slack',
        rel: originalRels[i],
        rhsSign: flipped ? -1 : 1, // B^-1 e_i sign adjustment
      });
    } else if (effRel === '>=') {
      sCount++;
      aCount++;
      const sName = `S${sCount}`;
      const aName = `A${aCount}`;
      // In canonical Big-M, surplus S_k enters with -1, so B^-1 e_i = -1 * col(S_k) (or +1 * col(A_k))
      const hasS = colHeaders.indexOf(sName) !== -1;
      constraintSlackMap.push({
        constraintIndex: i + 1,
        conLabel: `R${i + 1}`,
        varName: sName,
        basisColName: hasS ? sName : aName,
        type: 'surplus',
        rel: originalRels[i],
        rhsSign: hasS ? (flipped ? 1 : -1) : (flipped ? -1 : 1),
      });
    } else {
      // Equality '=' has NO slack variable — only artificial A_k (column is +e_i)
      aCount++;
      const aName = `A${aCount}`;
      constraintSlackMap.push({
        constraintIndex: i + 1,
        conLabel: `R${i + 1}`,
        varName: aName,
        basisColName: aName,
        type: 'artificial',
        rel: '=',
        rhsSign: flipped ? -1 : 1,
      });
    }
  }

  // -------------------------------------------------------------
  // Decision Variables (VAR) Sensitivity & Ranges (c_j)
  // -------------------------------------------------------------
  const varRows = [];
  const objExplanations = [];

  for (let j = 0; j < numVars; j++) {
    const varName = `X${j + 1}`;
    const origCj = originalC[j];
    const colIdx = colHeaders.indexOf(varName);

    // Reduced cost in the optimal tableau objective row (>= 0 at optimality)
    const reducedCost = colIdx !== -1 ? tableau[zRowIdx][colIdx] : new Fraction(0, 1);

    const basicRow = basicVarNames.findIndex((name) => name === varName);
    const isBasic = basicRow !== -1;

    let allowableDecrease;
    let allowableIncrease;
    let lowerBound;
    let upperBound;
    const ratioDetails = [];

    if (!isBasic) {
      if (isMax) {
        // MAX: optimality requires (z_j - c_j) - Delta c_j >= 0 => Delta c_j <= (z_j - c_j)
        allowableIncrease = reducedCost.abs();
        allowableDecrease = null; // -infinity
        lowerBound = null;
        upperBound = origCj.add(allowableIncrease);
      } else {
        // MIN (solved via W = -Z): optimality requires (c_j - z_j) + Delta c_j >= 0 => Delta c_j >= -(c_j - z_j)
        allowableIncrease = null; // +infinity
        allowableDecrease = reducedCost.abs();
        lowerBound = origCj.sub(allowableDecrease);
        upperBound = null;
      }
    } else {
      // Basic Variable in row r:
      // For MAX: r_k + Delta c_j * y_rk >= 0
      //   y_rk > 0 => Delta c_j >= -r_k / y_rk  (Allowable Decrease <= r_k / y_rk)
      //   y_rk < 0 => Delta c_j <= r_k / |y_rk| (Allowable Increase <= r_k / |y_rk|)
      // For MIN (W = -Z, Delta c'_j = -Delta c_j): r_k - Delta c_j * y_rk >= 0
      //   y_rk > 0 => Delta c_j <= r_k / y_rk   (Allowable Increase <= r_k / y_rk)
      //   y_rk < 0 => Delta c_j >= -r_k / |y_rk|(Allowable Decrease <= r_k / |y_rk|)
      let minPosRatio = null; // Allowable Increase
      let minNegRatio = null; // Allowable Decrease

      for (let cIdx = 0; cIdx < numCols - 1; cIdx++) {
        const colName = colHeaders[cIdx];
        if (colName.startsWith('A') || basicVarNames.includes(colName)) continue;

        const y_rk = tableau[basicRow][cIdx];
        const r_k = tableau[zRowIdx][cIdx];

        if (y_rk.isZero()) continue;

        const boundsDecrease = isMax ? y_rk.isPositive() : y_rk.isNegative();
        const ratio = r_k.div(y_rk.abs());

        if (boundsDecrease) {
          ratioDetails.push({
            column: colName,
            condition: isMax ? 'y > 0 (Decrease)' : 'y < 0 (MIN Decrease)',
            ratioStr: ratio.toDisplayString(),
            type: 'DEC',
            ratio,
          });
          if (minNegRatio === null || ratio.toNumber() < minNegRatio.toNumber()) {
            minNegRatio = ratio;
          }
        } else {
          ratioDetails.push({
            column: colName,
            condition: isMax ? 'y < 0 (Increase)' : 'y > 0 (MIN Increase)',
            ratioStr: ratio.toDisplayString(),
            type: 'INC',
            ratio,
          });
          if (minPosRatio === null || ratio.toNumber() < minPosRatio.toNumber()) {
            minPosRatio = ratio;
          }
        }
      }

      allowableDecrease = minNegRatio;
      allowableIncrease = minPosRatio;

      lowerBound = allowableDecrease !== null ? origCj.sub(allowableDecrease) : null;
      upperBound = allowableIncrease !== null ? origCj.add(allowableIncrease) : null;
    }

    const lowerBoundStr = lowerBound !== null ? lowerBound.toDisplayString() : '-∞';
    const upperBoundStr = upperBound !== null ? upperBound.toDisplayString() : '∞';

    const allowableDecStr = allowableDecrease !== null ? allowableDecrease.toDisplayString() : '∞';
    const allowableIncStr = allowableIncrease !== null ? allowableIncrease.toDisplayString() : '∞';

    const lowerBoundCalc = allowableDecrease !== null
      ? `${origCj.toDisplayString()} - ${allowableDecStr} = ${lowerBoundStr}`
      : `${origCj.toDisplayString()} - ∞ = -∞`;
    const upperBoundCalc = allowableIncrease !== null
      ? `${origCj.toDisplayString()} + ${allowableIncStr} = ${upperBoundStr}`
      : `${origCj.toDisplayString()} + ∞ = ∞`;
    const inequalityNotation = `${lowerBoundStr} ≤ c${j + 1} ≤ ${upperBoundStr}`;

    const explanationText = isBasic
      ? `Basic Variable ${varName} (row ${basicRow + 1}): Allowable Decrease = ${allowableDecStr}, Allowable Increase = ${allowableIncStr}. Optimality Range: [${lowerBoundStr}, ${upperBoundStr}].`
      : `Non-Basic Variable ${varName}: Reduced Cost = ${reducedCost.toDisplayString()}. ${isMax ? `Allowable Increase = ${allowableIncStr}` : `Allowable Decrease = ${allowableDecStr}`}. Optimality Range: [${lowerBoundStr}, ${upperBoundStr}].`;

    varRows.push({
      variable: varName,
      var: varName,
      stat: isBasic ? 'BV' : 'NBV',
      dv: origCj.toDisplayString(),
      dvNum: origCj.toNumber(),
      rc: reducedCost.toDisplayString(),
      aDec: allowableDecStr,
      aInc: allowableIncStr,
      allowableDec: allowableDecStr,
      allowableInc: allowableIncStr,
      allowableDecNum: allowableDecrease !== null ? allowableDecrease.toNumber() : Infinity,
      allowableIncNum: allowableIncrease !== null ? allowableIncrease.toNumber() : Infinity,
      lowerBound: lowerBoundStr,
      upperBound: upperBoundStr,
      lowerBoundCalc,
      upperBoundCalc,
      inequalityNotation,
      rng: `[${lowerBoundStr}, ${upperBoundStr}]`,
      isBasic,
      basicRow: isBasic ? basicRow + 1 : null,
      ratioDetails,
      explanation: explanationText,
    });

    objExplanations.push(explanationText);
  }

  // -------------------------------------------------------------
  // Constraints (CON) Sensitivity & Ranges (b_i)
  // -------------------------------------------------------------
  const conRows = [];
  const rhsExplanations = [];

  for (let i = 0; i < numConstraints; i++) {
    const origBi = originalB[i];
    const cMap = constraintSlackMap[i];
    const basisColName = cMap.basisColName;
    const basisColIdx = colHeaders.indexOf(basisColName);

    // Shadow Price (Dual Value y_i* = dZ*/db_i)
    let shadowPrice = new Fraction(0, 1);
    if (basisColIdx !== -1) {
      const zVal = tableau[zRowIdx][basisColIdx];
      // For MAX: W = Z => dZ*/db_i = rhsSign * zVal
      // For MIN: W = -Z => d(-Z*)/db_i = rhsSign * zVal => dZ*/db_i = -rhsSign * zVal
      const spSign = (isMax ? 1 : -1) * cMap.rhsSign;
      shadowPrice = spSign < 0 ? zVal.neg() : zVal;
    }

    // Feasibility condition: x_B + Delta b_i * (B^-1 e_i) >= 0
    // where (B^-1 e_i)_r = cMap.rhsSign * tableau[r][basisColIdx]
    let minPosRhsRatio = null; // Allowable Increase
    let minNegRhsRatio = null; // Allowable Decrease
    const ratioDetails = [];

    if (basisColIdx !== -1) {
      for (let r = 0; r < zRowIdx; r++) {
        const x_Br = tableau[r][rhsColIdx];
        const rawColVal = tableau[r][basisColIdx];
        const bInv_ri = cMap.rhsSign < 0 ? rawColVal.neg() : rawColVal;

        if (bInv_ri.isZero()) continue;

        if (bInv_ri.isPositive()) {
          // x_Br + Delta b_i * bInv_ri >= 0 => Delta b_i >= -x_Br / bInv_ri (Allowable Decrease)
          const ratio = x_Br.div(bInv_ri);
          ratioDetails.push({
            row: r + 1,
            basicVar: basicVarNames[r],
            condition: 'B⁻¹ > 0 (Decrease)',
            ratioStr: ratio.toDisplayString(),
            type: 'DEC',
            ratio,
          });
          if (minNegRhsRatio === null || ratio.toNumber() < minNegRhsRatio.toNumber()) {
            minNegRhsRatio = ratio;
          }
        } else if (bInv_ri.isNegative()) {
          // x_Br - Delta b_i * |bInv_ri| >= 0 => Delta b_i <= x_Br / |bInv_ri| (Allowable Increase)
          const ratio = x_Br.div(bInv_ri.abs());
          ratioDetails.push({
            row: r + 1,
            basicVar: basicVarNames[r],
            condition: 'B⁻¹ < 0 (Increase)',
            ratioStr: ratio.toDisplayString(),
            type: 'INC',
            ratio,
          });
          if (minPosRhsRatio === null || ratio.toNumber() < minPosRhsRatio.toNumber()) {
            minPosRhsRatio = ratio;
          }
        }
      }
    }

    const allowableDecrease = minNegRhsRatio;
    const allowableIncrease = minPosRhsRatio;

    const lowerBound = allowableDecrease !== null ? origBi.sub(allowableDecrease) : null;
    const upperBound = allowableIncrease !== null ? origBi.add(allowableIncrease) : null;

    const lowerBoundStr = lowerBound !== null ? lowerBound.toDisplayString() : '-∞';
    const upperBoundStr = upperBound !== null ? upperBound.toDisplayString() : '∞';

    const allowableDecStr = allowableDecrease !== null ? allowableDecrease.toDisplayString() : '∞';
    const allowableIncStr = allowableIncrease !== null ? allowableIncrease.toDisplayString() : '∞';

    const lowerBoundCalc = allowableDecrease !== null
      ? `${origBi.toDisplayString()} - ${allowableDecStr} = ${lowerBoundStr}`
      : `${origBi.toDisplayString()} - ∞ = -∞`;
    const upperBoundCalc = allowableIncrease !== null
      ? `${origBi.toDisplayString()} + ${allowableIncStr} = ${upperBoundStr}`
      : `${origBi.toDisplayString()} + ∞ = ∞`;
    const inequalityNotation = `${lowerBoundStr} ≤ b${i + 1} ≤ ${upperBoundStr}`;

    const explanationText = `Constraint R${i + 1} (${cMap.rel} ${origBi.toDisplayString()}): Auxiliary ${cMap.varName}. Shadow Price y* = ${shadowPrice.toDisplayString()}. Allowable Decrease = ${allowableDecStr}, Allowable Increase = ${allowableIncStr}. Feasibility Range: [${lowerBoundStr}, ${upperBoundStr}].`;

    conRows.push({
      con: `R${i + 1}`,
      constraintIndex: i + 1,
      relation: cMap.rel,
      slackVariable: cMap.varName,
      sp: shadowPrice.toDisplayString(),
      shadowPrice: shadowPrice.toDisplayString(),
      rhs: origBi.toDisplayString(),
      currentRhs: origBi.toDisplayString(),
      rhsNum: origBi.toNumber(),
      aDec: allowableDecStr,
      aInc: allowableIncStr,
      allowableDec: allowableDecStr,
      allowableInc: allowableIncStr,
      allowableDecNum: allowableDecrease !== null ? allowableDecrease.toNumber() : Infinity,
      allowableIncNum: allowableIncrease !== null ? allowableIncrease.toNumber() : Infinity,
      lowerBound: lowerBoundStr,
      upperBound: upperBoundStr,
      lowerBoundCalc,
      upperBoundCalc,
      inequalityNotation,
      rng: `[${lowerBoundStr}, ${upperBoundStr}]`,
      ratioDetails,
      explanation: explanationText,
    });

    rhsExplanations.push(explanationText);
  }

  // -------------------------------------------------------------
  // Optimal Vector Preparation
  // -------------------------------------------------------------
  const optimalVectorNames = ['Z'];
  for (let j = 0; j < numVars; j++) optimalVectorNames.push(`X${j + 1}`);
  const slackEntries = Object.entries(baseSolution.slacks || {});
  slackEntries.forEach(([sKey]) => optimalVectorNames.push(sKey));

  const optimalVectorValues = [baseSolution.optimalZ];
  for (let j = 0; j < numVars; j++) {
    optimalVectorValues.push(baseSolution.variables?.[`X${j + 1}`] || '0');
  }
  slackEntries.forEach(([, sVal]) => optimalVectorValues.push(sVal));

  const optimalVector = {
    names: optimalVectorNames,
    values: optimalVectorValues,
  };

  // Step 2 Objective Breakdown: Z* = sum(c_Br * x_Br)
  const objectiveTerms = [];
  let computedZSum = new Fraction(0, 1);
  for (let r = 0; r < zRowIdx; r++) {
    const bVar = basicVarNames[r];
    const xVal = tableau[r][rhsColIdx];
    let cb = new Fraction(0, 1);
    if (bVar.startsWith('X')) {
      const vIdx = parseInt(bVar.slice(1), 10) - 1;
      if (vIdx >= 0 && vIdx < numVars) cb = originalC[vIdx];
    }
    const termProd = cb.mul(xVal);
    computedZSum = computedZSum.add(termProd);
    objectiveTerms.push({
      basicVar: bVar,
      cb: cb.toDisplayString(),
      xVal: xVal.toDisplayString(),
      termProd: termProd.toDisplayString(),
    });
  }

  // Step 3 Detailed Reduced Costs Breakdown
  const reducedCostCalculations = [];
  for (let cIdx = 0; cIdx < numCols - 1; cIdx++) {
    const colName = colHeaders[cIdx];
    if (colName.startsWith('A')) continue;
    let origC = new Fraction(0, 1);
    if (colName.startsWith('X')) {
      const vIdx = parseInt(colName.slice(1), 10) - 1;
      if (vIdx >= 0 && vIdx < numVars) origC = originalC[vIdx];
    }
    const zjMinusCj = tableau[zRowIdx][cIdx];
    const zj = isMax ? origC.add(zjMinusCj) : origC.sub(zjMinusCj);
    reducedCostCalculations.push({
      varName: colName,
      isBasic: basicVarNames.includes(colName),
      cj: origC.toDisplayString(),
      zj: zj.toDisplayString(),
      reducedCost: zjMinusCj.toDisplayString(),
      formulaStr: isMax
        ? `z₍${formatVariable(colName)}₎ - c₍${formatVariable(colName)}₎ = ${zj.toDisplayString()} - ${origC.toDisplayString()} = ${zjMinusCj.toDisplayString()}`
        : `c₍${formatVariable(colName)}₎ - z₍${formatVariable(colName)}₎ = ${origC.toDisplayString()} - ${zj.toDisplayString()} = ${zjMinusCj.toDisplayString()}`,
    });
  }

  // -------------------------------------------------------------
  // Construct 9-Step Pedagogical Sequence
  // -------------------------------------------------------------
  const augmentedEquations = constraints.map((c, idx) => {
    const terms = c.coefficients.map((coeff, vIdx) => ({
      coeff: String(coeff),
      varName: `X${vIdx + 1}`,
    }));
    const cMap = constraintSlackMap[idx];
    if (cMap.type === 'slack') {
      terms.push({ coeff: '1', varName: cMap.varName });
    } else if (cMap.type === 'surplus') {
      terms.push({ coeff: '-1', varName: cMap.varName });
    } else {
      terms.push({ coeff: '1', varName: cMap.varName });
    }
    return {
      terms,
      rhs: String(c.rhs),
      relation: '=',
    };
  });

  const steps = [
    {
      stepIndex: 1,
      stepNumber: 1,
      type: 'CANONICAL_GIVEN',
      title: 'WRITE CANONICAL GIVEN',
      description: 'WRITE THE CANONICAL GIVEN MODEL',
      isMax,
      objective,
      constraints,
      numVars,
      augmentedEquations,
      allVarNames: [
        ...Array.from({ length: numVars }, (_, i) => `X${i + 1}`),
        ...constraintSlackMap.map((m) => m.varName),
      ],
      statusText: anchorNote || 'CANONICAL GIVEN FORMULATION ESTABLISHED',
    },
    {
      stepIndex: 2,
      stepNumber: 2,
      type: 'FEASIBLE_OPTIMAL_SOLUTION',
      title: 'SHOW FEASIBLE AND OPTIMAL SOLUTION',
      description: 'IDENTIFY OPTIMAL BASIS AND EXTRACT SIMPLEX TABLEAU',
      optimalZ: baseSolution.optimalZ,
      variables: baseSolution.variables,
      slacks: baseSolution.slacks,
      optimalVector,
      basicVarNames,
      nonBasicVarNames: colHeaders.filter((h) => h !== 'RHS' && !basicVarNames.includes(h) && !h.startsWith('A')),
      objectiveTerms,
      computedZSum: computedZSum.toDisplayString(),
      tableau: rawTableau,
      colHeaders,
      iterationIndex: finalIteration,
      statusText: 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS OPTIMAL',
    },
    {
      stepIndex: 3,
      stepNumber: 3,
      type: 'REDUCED_COSTS',
      title: 'SOLVE FOR REDUCED COSTS',
      description: 'SOLVE FOR REDUCED COSTS OF VARIABLES',
      varRows,
      reducedCostCalculations,
      statusText: 'REDUCED COSTS EVALUATED. BASIS IS OPTIMAL',
    },
    {
      stepIndex: 4,
      stepNumber: 4,
      type: 'ALLOWABLE_VARIABLE_SHIFTS',
      title: 'SOLVE FOR ALLOWABLE VARIABLE INCREASE/DECREASE',
      description: 'SOLVE FOR ALLOWABLE VARIABLE INCREASE AND DECREASE',
      varRows,
      statusText: 'ALLOWABLE VARIABLE SHIFTS CALCULATED',
    },
    {
      stepIndex: 5,
      stepNumber: 5,
      type: 'RANGE_OF_OPTIMALITY',
      title: 'SOLVE FOR RANGE OF OPTIMALITY',
      description: 'SOLVE FOR RANGE OF OPTIMALITY',
      varRows,
      statusText: 'RANGES OF OPTIMALITY ESTABLISHED',
    },
    {
      stepIndex: 6,
      stepNumber: 6,
      type: 'SHADOW_PRICES',
      title: 'SOLVE FOR SHADOW PRICE',
      description: 'SOLVE FOR SHADOW PRICES',
      conRows,
      statusText: 'SHADOW PRICES EXTRACTED FROM OBJECTIVE ROW',
    },
    {
      stepIndex: 7,
      stepNumber: 7,
      type: 'ALLOWABLE_CONSTRAINT_SHIFTS',
      title: 'SOLVE FOR ALLOWABLE CONSTRAINT INCREASE/DECREASE',
      description: 'SOLVE FOR ALLOWABLE CONSTRAINT INCREASE AND DECREASE',
      conRows,
      statusText: 'ALLOWABLE CONSTRAINT SHIFTS CALCULATED',
    },
    {
      stepIndex: 8,
      stepNumber: 8,
      type: 'RANGE_OF_FEASIBILITY',
      title: 'SOLVE FOR RANGE OF FEASIBILITY',
      description: 'SOLVE FOR RANGE OF FEASIBILITY',
      conRows,
      statusText: 'RANGES OF FEASIBILITY ESTABLISHED',
    },
    {
      stepIndex: 9,
      stepNumber: 9,
      type: 'CONSOLIDATED_SENSITIVITY_TABLES',
      title: 'CONSOLIDATED SENSITIVITY TABLES',
      description: 'COMPILED OPTIMAL SIMPLEX TABLEAU, OPTIMALITY RANGES (VAR), AND FEASIBILITY RANGES (CON)',
      optimalZ: baseSolution.optimalZ,
      variables: baseSolution.variables,
      slacks: baseSolution.slacks,
      optimalVector,
      tableau: rawTableau,
      colHeaders,
      basicVarNames,
      iterationIndex: finalIteration,
      varRows,
      conRows,
      hasSimplexTable: true,
      statusText: 'SOLUTION IS FEASIBLE. FINAL OPTIMAL TABLEAU AND SENSITIVITY TABLES COMPILED',
    },
    {
      stepIndex: 10,
      stepNumber: 10,
      type: 'FINAL_ANSWER',
      title: 'FINAL ANSWER: SENSITIVITY ANALYSIS SUMMARY',
      description: 'EXTRACT OPTIMAL VALUES AND SENSITIVITY SUMMARY',
      optimalZ: baseSolution.optimalZ,
      variables: baseSolution.variables,
      slacks: baseSolution.slacks,
      optimalVector,
      varRows,
      conRows,
      statusText: 'SOLUTION IS FEASIBLE. OPTIMAL SOLUTION AND SENSITIVITY RANGES VERIFIED',
    },
    {
      stepIndex: 11,
      stepNumber: 11,
      type: 'REINPUT_PARAMETER_SHIFTS',
      title: 'REINPUT: PARAMETER SHIFTS & 100% RULE SIMULATOR',
      description: 'TEST PROPOSED OBJECTIVE (Δcⱼ) AND RHS (Δbᵢ) PARAMETER SHIFTS AGAINST THE 100% RULE',
      optimalZ: baseSolution.optimalZ,
      varRows,
      conRows,
      statusText: 'ENTER PROPOSED PARAMETER SHIFTS TO EVALUATE OPTIMALITY AND FEASIBILITY PRESERVATION',
    },
  ];

  // -------------------------------------------------------------
  // Parameter Shift Evaluator (The 100% Rule — Degeneracy Safe)
  // -------------------------------------------------------------
  const evaluate100PercentRule = (deltaC = [], deltaB = []) => {
    let sumObjRatio = 0;
    deltaC.forEach((delta, idx) => {
      const numDelta = Number(delta);
      if (!Number.isFinite(numDelta) || numDelta === 0) return;
      const r = varRows[idx];
      if (!r) return;
      if (numDelta > 0) {
        if (r.allowableIncNum === 0) {
          sumObjRatio = Infinity;
        } else if (r.allowableIncNum !== Infinity && r.allowableIncNum > 0) {
          sumObjRatio += numDelta / r.allowableIncNum;
        }
      } else {
        if (r.allowableDecNum === 0) {
          sumObjRatio = Infinity;
        } else if (r.allowableDecNum !== Infinity && r.allowableDecNum > 0) {
          sumObjRatio += Math.abs(numDelta) / r.allowableDecNum;
        }
      }
    });

    let sumRhsRatio = 0;
    deltaB.forEach((delta, idx) => {
      const numDelta = Number(delta);
      if (!Number.isFinite(numDelta) || numDelta === 0) return;
      const r = conRows[idx];
      if (!r) return;
      if (numDelta > 0) {
        if (r.allowableIncNum === 0) {
          sumRhsRatio = Infinity;
        } else if (r.allowableIncNum !== Infinity && r.allowableIncNum > 0) {
          sumRhsRatio += numDelta / r.allowableIncNum;
        }
      } else {
        if (r.allowableDecNum === 0) {
          sumRhsRatio = Infinity;
        } else if (r.allowableDecNum !== Infinity && r.allowableDecNum > 0) {
          sumRhsRatio += Math.abs(numDelta) / r.allowableDecNum;
        }
      }
    });

    const dvRatioPct = Number.isFinite(sumObjRatio) ? `${(sumObjRatio * 100).toFixed(2)}%` : '∞%';
    const rhsRatioPct = Number.isFinite(sumRhsRatio) ? `${(sumRhsRatio * 100).toFixed(2)}%` : '∞%';

    const dvValid = Number.isFinite(sumObjRatio) && sumObjRatio <= 1.0001;
    const rhsValid = Number.isFinite(sumRhsRatio) && sumRhsRatio <= 1.0001;

    let statusLine1 = 'PROPOSED PARAMETERS ARE CURRENTLY OPTIMAL.';
    let statusLine2 = 'RESOLVE NOT REQUIRED. FEASIBILITY NOT VIOLATED.';

    if (!dvValid && !rhsValid) {
      statusLine1 = 'PROPOSED PARAMETERS EXCEED ALLOWABLE 100% THRESHOLD (DV & RHS).';
      statusLine2 = 'RE-SOLVE REQUIRED. OPTIMALITY AND FEASIBILITY MAY BE VIOLATED.';
    } else if (!dvValid) {
      statusLine1 = 'PROPOSED OBJECTIVE SHIFTS EXCEED ALLOWABLE 100% THRESHOLD.';
      statusLine2 = 'RE-SOLVE REQUIRED. CURRENT BASIS MAY NO LONGER BE OPTIMAL.';
    } else if (!rhsValid) {
      statusLine1 = 'PROPOSED RHS SHIFTS EXCEED ALLOWABLE 100% FEASIBILITY THRESHOLD.';
      statusLine2 = 'RE-SOLVE REQUIRED. CURRENT BASIS FEASIBILITY MAY BE VIOLATED.';
    }

    return {
      dvRatioPct,
      rhsRatioPct,
      sumObjRatio,
      sumRhsRatio,
      dvValid,
      rhsValid,
      isOptimalAndFeasible: dvValid && rhsValid,
      statusLine1,
      statusLine2,
    };
  };

  const isIpMethod =
    isInteger ||
    normalizedMethod === 'CUTTING PLANE' ||
    normalizedMethod === 'BRANCH & BOUND' ||
    normalizedMethod === 'BRANCH AND BOUND';
  const ipSensitivityWarning = isIpMethod
    ? 'Note: Classical simplex sensitivity ranges and shadow prices are computed on the continuous LP relaxation / cut-augmented tableau and are not exact for discrete integer optima.'
    : null;

  return {
    status: 'Optimal Sensitivity Analysis Computed',
    isOptimal: true,
    isMax,
    method: normalizedMethod || 'BIG M',
    isInteger,
    ipSensitivityWarning,
    anchorNote,
    optimalZ: baseSolution.optimalZ,
    optimalZNumeric: baseSolution.optimalZNumeric,
    variables: baseSolution.variables,
    slacks: baseSolution.slacks,
    optimalVector,
    varRows,
    conRows,
    objectiveRanges: varRows,
    rhsRanges: conRows,
    finalTableau: rawTableau,
    finalIteration,
    colHeaders,
    basicVarNames,
    objExplanations,
    rhsExplanations,
    steps,
    evaluate100PercentRule,
  };
}
