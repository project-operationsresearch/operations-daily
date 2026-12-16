/**
 * Cutting Plane Engine for Integer Programming (IP)
 * Gomory's Fractional Cutting Plane Method
 *
 * Implements the 13-step pedagogical Cutting Plane procedure with full
 * multi-row dual-simplex feasibility restoration and explicit cut-limit checks.
 */

import { Fraction, toFraction } from './fractionUtils.js';
import { solveBigM } from './bigMEngine.js';

export function solveCuttingPlane({ isMax = true, objective = [], constraints = [] }) {
  if (!objective || objective.length === 0) {
    return { error: 'Objective function cannot be empty.' };
  }
  if (!constraints || constraints.length === 0) {
    return { error: 'At least one constraint is required.' };
  }

  const numVars = objective.length;

  // ── Phase 1: Continuous LP Relaxation (Steps 1 to 7) ──
  const lpResult = solveBigM({ isMax, objective, constraints });

  if (lpResult.status === 'Unbounded' || lpResult.status === 'Infeasible' || lpResult.error) {
    return lpResult;
  }

  const steps = [];

  const rawLpSteps = (lpResult.steps || []).filter((s) => s.type !== 'OPTIMAL_EXTRACTION');

  rawLpSteps.forEach((st, idx) => {
    const clone = { ...st, stepIndex: idx + 1, stepNumber: idx + 1 };
    if (idx === 0) {
      clone.description = `SOLVE THE ${isMax ? 'MAXIMIZATION' : 'MINIMIZATION'} PROBLEM USING CUTTING PLANE METHOD`;
    }
    if (idx === rawLpSteps.length - 1) {
      clone.statusText = 'LINEAR FEASIBILITY AND OPTIMALITY ACHIEVED. CHECKING FOR FRACTIONAL RHS';
    }
    steps.push(clone);
  });

  const finalLpTableauStep = steps[steps.length - 1];
  let currentIteration = Number.isInteger(finalLpTableauStep?.iterationIndex)
    ? finalLpTableauStep.iterationIndex
    : 0;
  let currentTableau = finalLpTableauStep.tableau.map((r) => r.map((c) => toFraction(c)));
  let currentColHeaders = [...finalLpTableauStep.colHeaders];
  let currentBasicVars = [...finalLpTableauStep.basicVars];

  const formatTableauValues = (tab) =>
    tab.map((r) => r.map((cell) => cell.toDisplayString()));

  const rationalFloor = (frac) => Math.floor(frac.n / frac.d);

  const rationalFractionalPart = (frac) => {
    const fl = rationalFloor(frac);
    return frac.sub(new Fraction(fl, 1));
  };

  const getFractionalDecisionVars = (tab, bvs) => {
    const list = [];
    const rhsCol = tab[0].length - 1;
    for (let r = 0; r < bvs.length - 1; r++) {
      const bv = bvs[r];
      if (bv && bv.startsWith('X')) {
        const rhsVal = tab[r][rhsCol];
        const floorVal = rationalFloor(rhsVal);
        const fracVal = rationalFractionalPart(rhsVal);
        if (!fracVal.isZero()) {
          list.push({
            varName: bv,
            row: r,
            rhs: rhsVal,
            floor: floorVal,
            fractionalPart: fracVal,
            numericFrac: fracVal.toNumber(),
          });
        }
      }
    }
    return list;
  };

  const findMostNegativeRhsRow = (tab) => {
    const rhsCol = tab[0].length - 1;
    let pivotRow = -1;
    let mostNeg = new Fraction(0, 1);
    for (let r = 0; r < tab.length - 1; r++) {
      const val = tab[r][rhsCol];
      if (val.isNegative() && (pivotRow === -1 || val.sub(mostNeg).isNegative())) {
        mostNeg = val;
        pivotRow = r;
      }
    }
    return pivotRow;
  };

  let fracList = getFractionalDecisionVars(currentTableau, currentBasicVars);
  let cutNumber = 0;
  const MAX_CUTS = 12;
  const MAX_DUAL_PIVOTS_PER_CUT = 15;

  const getNextSlackIndex = (headers) => {
    let maxS = 0;
    for (const h of headers) {
      const match = h.match(/^S(\d+)$/);
      if (match) {
        maxS = Math.max(maxS, parseInt(match[1], 10));
      }
    }
    return maxS + 1;
  };

  // ── Phase 2: Gomory Cuts & Multi-Row Dual Simplex Restoration ──
  while (fracList.length > 0 && cutNumber < MAX_CUTS) {
    cutNumber++;

    let maxFrac = -1;
    let target = null;
    for (const item of fracList) {
      if (item.numericFrac > maxFrac) {
        maxFrac = item.numericFrac;
        target = item;
      }
    }

    const sourceRowIdx = target.row;
    const sourceRow = currentTableau[sourceRowIdx];
    const totalCols = currentColHeaders.length;
    const rhsColIdx = totalCols - 1;

    const nextSNum = getNextSlackIndex(currentColHeaders);
    const cutSlackName = `S${nextSNum}`;

    let insertColIdx = currentColHeaders.findIndex((h) => h.startsWith('A'));
    if (insertColIdx === -1) {
      insertColIdx = rhsColIdx;
    }

    const newColHeaders = [
      ...currentColHeaders.slice(0, insertColIdx),
      cutSlackName,
      ...currentColHeaders.slice(insertColIdx),
    ];

    const decomposition = [];
    const cutRowCoeffs = new Array(newColHeaders.length).fill(null).map(() => new Fraction(0, 1));
    const cutTerms = [];
    const sourceTerms = [];

    for (let j = 0; j < rhsColIdx; j++) {
      const colName = currentColHeaders[j];
      const a_j = sourceRow[j];
      const floor_j = rationalFloor(a_j);
      const f_j = rationalFractionalPart(a_j);

      decomposition.push({
        varName: colName,
        coeff: a_j.toDisplayString(),
        floor: floor_j,
        frac: f_j.toDisplayString(),
      });

      if (!a_j.isZero()) {
        const absVal = a_j.abs();
        const coeffStr = absVal.toString() === '1' ? '' : `${absVal.toDisplayString()} `;
        if (sourceTerms.length === 0) {
          sourceTerms.push(a_j.isNegative() ? `-${coeffStr}${colName}` : `${coeffStr}${colName}`);
        } else {
          sourceTerms.push(a_j.isNegative() ? `- ${coeffStr}${colName}` : `+ ${coeffStr}${colName}`);
        }
      }

      if (!f_j.isZero()) {
        const destColIdx = j < insertColIdx ? j : j + 1;
        cutRowCoeffs[destColIdx] = f_j.neg();
        const fStr = f_j.toString() === '1' ? '' : `${f_j.toDisplayString()} `;
        cutTerms.push(`${fStr}${colName}`);
      }
    }

    cutRowCoeffs[insertColIdx] = new Fraction(1, 1);

    const f_0 = target.fractionalPart;
    cutRowCoeffs[newColHeaders.length - 1] = f_0.neg();

    decomposition.push({
      varName: 'RHS',
      coeff: target.rhs.toDisplayString(),
      floor: target.floor,
      frac: f_0.toDisplayString(),
      isRhs: true,
    });

    const sourceEquationStr = `${sourceTerms.join(' ')} = ${target.rhs.toDisplayString()}`;
    const cutInequalityStr = `${cutTerms.join(' + ')} ≥ ${f_0.toDisplayString()}`;
    const augmentedCutStr = `-${cutTerms.length > 1 ? `(${cutTerms.join(' + ')})` : cutTerms.join(' + ')} + ${cutSlackName} = -${f_0.toDisplayString()}`;

    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'CREATE_GOMORY_CUT',
      title: `Cut #${cutNumber}: Create a Cut from the First Decision Row with the Largest Fractional RHS`,
      description: 'CREATE A CUT FROM THE FIRST DECISION ROW WITH THE LARGEST FRACTIONAL RHS',
      targetVar: target.varName,
      targetRowLabel: `R${target.row + 1}`,
      rhsValue: target.rhs.toDisplayString(),
      floorRhs: target.floor,
      fractionalRhs: f_0.toDisplayString(),
      cutSlackName,
      sourceEquationStr,
      cutInequalityStr,
      augmentedCutStr,
      decomposition,
      statusText: `GOMORY CUT #${cutNumber} DERIVED FROM ${target.varName}: ${augmentedCutStr} (LARGEST FRACTIONAL RHS: ${f_0.toDisplayString()})`,
      hasSimplexTable: false,
    });

    // Add cut into tableau
    let workingTableau = [];
    for (let i = 0; i < currentTableau.length; i++) {
      const oldRow = currentTableau[i];
      workingTableau.push([
        ...oldRow.slice(0, insertColIdx),
        new Fraction(0, 1),
        ...oldRow.slice(insertColIdx),
      ]);
    }

    const zRowIdx = workingTableau.length - 1;
    workingTableau.splice(zRowIdx, 0, cutRowCoeffs);

    let workingBasicVars = [
      ...currentBasicVars.slice(0, zRowIdx),
      cutSlackName,
      'Z',
    ];

    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'ADD_CUT_TABLEAU',
      title: `Cut #${cutNumber}: Add the Cut into the Simplex Table`,
      description: 'ADD THE CUT INTO THE SIMPLEX TABLE',
      iterationIndex: currentIteration,
      tableau: formatTableauValues(workingTableau),
      basicVars: [...workingBasicVars],
      colHeaders: [...newColHeaders],
      pivot: null,
      ratios: null,
      statusText: `GOMORY CUT ADDED AS BASIC ROW ${cutSlackName} WITH NEGATIVE RHS (-${f_0.toDisplayString()}). PRIMAL INFEASIBLE. DUAL SIMPLEX REQUIRED`,
      hasSimplexTable: true,
    });

    // Inner Dual Simplex restoration loop: resolve ALL negative RHS rows before next cut
    let dualPivots = 0;
    let negRowIdx = findMostNegativeRhsRow(workingTableau);

    while (negRowIdx !== -1 && dualPivots < MAX_DUAL_PIVOTS_PER_CUT) {
      dualPivots++;
      const pivotRow = negRowIdx;
      const leavingVarName = workingBasicVars[pivotRow];
      const nmrRatios = [];
      let pivotCol = -1;
      let maxNmrRatio = null;
      const newTotalCols = newColHeaders.length;
      const currentZRow = workingTableau[workingTableau.length - 1];

      for (let j = 0; j < newTotalCols - 1; j++) {
        const colName = newColHeaders[j];
        if (colName.startsWith('A')) continue;

        const a_cut_j = workingTableau[pivotRow][j];
        const z_j = currentZRow[j];

        if (a_cut_j.isNegative()) {
          const ratio = z_j.div(a_cut_j);
          nmrRatios.push({
            col: j,
            colName,
            numerator: z_j.toDisplayString(),
            denominator: a_cut_j.toDisplayString(),
            value: ratio.toDisplayString(),
            ratioFrac: ratio,
          });

          if (pivotCol === -1 || ratio.sub(maxNmrRatio).isPositive()) {
            maxNmrRatio = ratio;
            pivotCol = j;
          }
        }
      }

      if (pivotCol === -1) {
        steps.push({
          stepIndex: steps.length + 1,
          stepNumber: steps.length + 1,
          type: 'INFEASIBLE_INTEGER',
          title: 'Infeasible Integer Problem',
          description: 'NO NEGATIVE ENTRY IN INFEASIBLE ROW FOR DUAL SIMPLEX PIVOT',
          statusText: 'NO NEGATIVE ENTRY AVAILABLE IN INFEASIBLE ROW. PROBLEM HAS NO FEASIBLE INTEGER SOLUTION',
          hasSimplexTable: false,
        });

        return {
          status: 'Infeasible',
          message: 'No feasible integer solution exists.',
          feasibility: 'Infeasible',
          steps,
        };
      }

      nmrRatios.forEach((r) => {
        r.isMax = r.col === pivotCol;
      });

      const enteringVarName = newColHeaders[pivotCol];
      const pivotVal = workingTableau[pivotRow][pivotCol];

      steps.push({
        stepIndex: steps.length + 1,
        stepNumber: steps.length + 1,
        type: 'NMR_PIVOT_SELECTION',
        title: 'Display Negative Maximum Ratio and Highlight Pivot Row and Column (NMR)',
        description: 'DISPLAY NEGATIVE MAXIMUM RATIO AND HIGHLIGHT PIVOT ROW (NMR) AND COLUMN',
        iterationIndex: currentIteration,
        tableau: formatTableauValues(workingTableau),
        basicVars: [...workingBasicVars],
        colHeaders: [...newColHeaders],
        pivot: {
          row: pivotRow,
          col: pivotCol,
          value: pivotVal.toDisplayString(),
          enteringVar: enteringVarName,
          leavingVar: leavingVarName,
        },
        ratios: nmrRatios,
        isNMR: true,
        colRatioLabel: ['NMR', '—'],
        statusText: `PIVOT ROW: ${leavingVarName} (NEGATIVE RHS), PIVOT COLUMN: ${enteringVarName} (NMR = ${maxNmrRatio.toDisplayString()}), PIVOT ELEMENT: ${pivotVal.toDisplayString()}`,
        hasSimplexTable: true,
      });

      const rowOps = [];
      const pRowLabel = `R${pivotRow + 1}`;
      rowOps.push({
        rowIndex: pivotRow + 1,
        equation: `${pRowLabel} = -1 · ${pRowLabel} (negation for negative RHS)`,
      });

      const posPivotVal = pivotVal.abs();
      if (!posPivotVal.equals(new Fraction(1, 1))) {
        rowOps.push({
          rowIndex: pivotRow + 1,
          equation: `${pRowLabel} = ${new Fraction(1, 1).div(posPivotVal).toDisplayString()} · ${pRowLabel}`,
        });
      }

      const nextTableau = workingTableau.map((r) => r.map((c) => new Fraction(c.n, c.d)));
      for (let j = 0; j < newTotalCols; j++) {
        nextTableau[pivotRow][j] = nextTableau[pivotRow][j].div(pivotVal);
      }

      for (let i = 0; i < workingTableau.length; i++) {
        if (i !== pivotRow) {
          const factor = workingTableau[i][pivotCol];
          const rLabel = i === workingTableau.length - 1 ? 'RZ' : `R${i + 1}`;
          if (!factor.isZero()) {
            const negFactor = factor.neg();
            const signStr = negFactor.isPositive() ? '+ ' : '- ';
            const absFactorStr = negFactor.abs().toDisplayString();
            const factorDisplay = absFactorStr === '1' ? '' : `${absFactorStr} `;
            rowOps.push({
              rowIndex: i + 1,
              equation: `${rLabel} = ${rLabel} ${signStr}${factorDisplay}${pRowLabel}`,
            });

            for (let j = 0; j < newTotalCols; j++) {
              nextTableau[i][j] = nextTableau[i][j].sub(factor.mul(nextTableau[pivotRow][j]));
            }
          }
        }
      }

      const nextBasicVars = [...workingBasicVars];
      nextBasicVars[pivotRow] = enteringVarName;

      workingTableau = nextTableau;
      workingBasicVars = nextBasicVars;
      currentIteration++;
      negRowIdx = findMostNegativeRhsRow(workingTableau);

      const postFrac = negRowIdx === -1 ? getFractionalDecisionVars(workingTableau, workingBasicVars) : [];
      const isNowInteger = negRowIdx === -1 && postFrac.length === 0;

      steps.push({
        stepIndex: steps.length + 1,
        stepNumber: steps.length + 1,
        type: 'CUT_ITERATION_TABLEAU',
        title: 'Perform Elementary Row Operations and Form Next Iteration Table',
        description: 'PERFORM ELEMENTARY ROW OPERATIONS AND FORM NEXT ITERATION TABLE. PERFORM NEGATION ROW OPERATION FOR NEGATIVE RHS',
        iterationIndex: currentIteration,
        tableau: formatTableauValues(workingTableau),
        basicVars: [...workingBasicVars],
        colHeaders: [...newColHeaders],
        rowOperations: rowOps,
        pivot: null,
        ratios: null,
        statusText:
          negRowIdx !== -1
            ? 'SECONDARY NEGATIVE RHS DETECTED. CONTINUING DUAL SIMPLEX RESTORATION'
            : isNowInteger
              ? 'INTEGER FEASIBILITY AND OPTIMALITY ACHIEVED. ALL DECISION VARIABLES ARE INTEGER'
              : 'DUAL PIVOT COMPLETE. SOME DECISION VARIABLES REMAIN FRACTIONAL',
        hasSimplexTable: true,
      });
    }

    if (negRowIdx !== -1) {
      return {
        status: 'Dual Iteration Limit Reached',
        error: 'Dual simplex restoration exceeded iteration limit after adding Gomory cut. Try Branch & Bound for this model.',
        feasibility: 'Inconclusive',
        steps,
      };
    }

    currentTableau = workingTableau;
    currentColHeaders = newColHeaders;
    currentBasicVars = workingBasicVars;
    fracList = getFractionalDecisionVars(currentTableau, currentBasicVars);
  }

  // Strict cut-limit guard: NEVER claim integer optimality if fractional decision variables remain!
  if (fracList.length > 0) {
    const remainingVars = fracList.map((f) => `${f.varName} = ${f.rhs.toDisplayString()}`).join(', ');
    return {
      status: 'Cut Limit Reached (Non-Integer)',
      error: `Gomory Cutting Plane reached the maximum cut limit (${MAX_CUTS}) while fractional variables persist (${remainingVars}). Switch to Branch & Bound to solve this model to integer optimality.`,
      feasibility: 'Fractional (Cut Limit Reached)',
      steps,
    };
  }

  // ── Step 13: Extract optimal and feasible values from simplex table ──
  const rhsIdx = currentColHeaders.length - 1;
  const variables = {};
  for (let j = 0; j < numVars; j++) {
    const vName = `X${j + 1}`;
    const rowIdx = currentBasicVars.findIndex((v) => v === vName);
    variables[vName] = rowIdx !== -1 ? currentTableau[rowIdx][rhsIdx].toDisplayString() : '0';
  }

  const slacks = {};
  for (let j = numVars; j < rhsIdx; j++) {
    const sName = currentColHeaders[j];
    if (sName.startsWith('A')) continue;
    const rowIdx = currentBasicVars.findIndex((v) => v === sName);
    slacks[sName] = rowIdx !== -1 ? currentTableau[rowIdx][rhsIdx].toDisplayString() : '0';
  }

  let finalZ = new Fraction(0, 1);
  for (let j = 0; j < numVars; j++) {
    const coeff = toFraction(objective[j] || 0);
    const val = toFraction(variables[`X${j + 1}`] || 0);
    finalZ = finalZ.add(coeff.mul(val));
  }

  const optimalVector = {
    names: ['Z', ...Object.keys(variables), ...Object.keys(slacks)],
    values: [finalZ.toDisplayString(), ...Object.values(variables), ...Object.values(slacks)],
  };

  steps.push({
    stepIndex: steps.length + 1,
    stepNumber: steps.length + 1,
    type: 'OPTIMAL_EXTRACTION',
    title: 'Extract Optimal and Feasible Values from Simplex Table',
    description: 'EXTRACT OPTIMAL AND FEASIBLE VALUES FROM SIMPLEX TABLE',
    tableau: null,
    basicVars: null,
    colHeaders: null,
    pivot: null,
    ratios: null,
    rowOperations: null,
    statusText: 'SOLUTION IS INTEGER OPTIMAL. ALL DECISION VARIABLES SATISFY INTEGER CONSTRAINTS',
    hasSimplexTable: false,
    isOptimal: true,
    optimalVector,
    variables,
    slacks,
    optimalZ: finalZ.toDisplayString(),
    continuousZ: lpResult.optimalZ,
  });

  return {
    method: 'Cutting Plane',
    optimalZ: finalZ.toDisplayString(),
    optimalZNumeric: Number(finalZ.toNumber().toFixed(4)),
    continuousZ: lpResult.optimalZ,
    variables,
    slacks,
    optimalVector,
    status: 'Optimal Integer Solution Found via Cutting Plane',
    feasibility: 'Feasible & Integer Optimal',
    steps,
  };
}

export { solveBranchAndBound } from './branchAndBoundEngine.js';
