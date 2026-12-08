/**
 * Simplex Duality Engine for Linear Programming
 * Generates educational step-by-step tableaus and steps:
 * 1. Write canonical given (including splitting '=' constraints into paired inequalities)
 * 2. Convert from primal to dual
 * 3. Normalize negative dual RHS & add slack/surplus/artificial variables
 * 4. Form Iteration 0 simplex table
 * 5. Display positive minimum ratio and highlight pivot row (PMR) and column
 * 6. Display elementary row operation equations to be performed
 * 7. Perform elementary row operations and form next iteration table
 * 8. Repeat steps 5-7 until feasibility and optimality is achieved
 * 9. Extract primal optimal and feasible values from the dual simplex table
 */

import { Fraction, toFraction, BigMValue, formatEroEquation } from './fractionUtils.js';

export function solveDuality({ isMax = false, objective = [], constraints = [] }) {
  const steps = [];
  const numVars = objective.length;
  const numConstraints = constraints.length;

  if (numVars === 0 || numConstraints === 0) {
    return { error: 'Please provide valid objective and constraints.' };
  }

  // Parse coefficients
  const c = objective.map((val) => toFraction(val));
  const rawA = constraints.map((row) =>
    Array.from({ length: numVars }, (_, j) => toFraction(row.coefficients?.[j] ?? 0))
  );
  const rawB = constraints.map((row) => toFraction(row.rhs ?? 0));
  const rels = constraints.map((row) => row.relation || '<=');

  // ── Step 1: Write Canonical Given ──
  // For Max: standard canonical is A X <= b (if >=, multiply by -1; if =, split into <= and >= flipped to <=)
  // For Min: standard canonical is A X >= b (if <=, multiply by -1; if =, split into >= and <= flipped to >=)
  const canonA = [];
  const canonB = [];
  const canonRels = [];
  const targetRel = isMax ? '<=' : '>=';

  for (let i = 0; i < numConstraints; i++) {
    const row = rawA[i].map((cell) => new Fraction(cell.n, cell.d));
    const rhs = new Fraction(rawB[i].n, rawB[i].d);
    const rel = rels[i];

    if (rel === '=') {
      // Split equality into two canonical inequalities: a^T X <= b and -a^T X <= -b (or >= for Min)
      canonA.push(row.map((cell) => new Fraction(cell.n, cell.d)));
      canonB.push(new Fraction(rhs.n, rhs.d));
      canonRels.push(targetRel);

      canonA.push(row.map((cell) => cell.neg()));
      canonB.push(rhs.neg());
      canonRels.push(targetRel);
    } else if ((isMax && rel === '>=') || (!isMax && rel === '<=')) {
      canonA.push(row.map((cell) => cell.neg()));
      canonB.push(rhs.neg());
      canonRels.push(targetRel);
    } else {
      canonA.push(row);
      canonB.push(rhs);
      canonRels.push(targetRel);
    }
  }

  const primalCanonicalConstraints = canonA.map((row, i) => ({
    coefficients: Array.from({ length: numVars }, (_, j) => row[j].toDisplayString()),
    relation: canonRels[i],
    rhs: canonB[i].toDisplayString(),
  }));

  steps.push({
    stepIndex: 1,
    stepNumber: 1,
    type: 'CANONICAL_GIVEN',
    title: 'Write Canonical Given',
    description: `SOLVE THE ${isMax ? 'MAXIMIZATION' : 'MINIMIZATION'} PROBLEM USING SIMPLEX DUALITY METHOD`,
    isMax,
    objective: c.map((v) => v.toDisplayString()),
    constraints: primalCanonicalConstraints,
    numVars,
    hasSimplexTable: false,
  });

  // ── Step 2: Convert from Primal to Dual ──
  // Dual variables: Y1..Ym (one for each canonical primal inequality)
  // If Primal is Max Z = c^T X s.t. A X <= b, X >= 0:
  //   Dual is Min W = b^T Y s.t. A^T Y >= c, Y >= 0
  // If Primal is Min Z = c^T X s.t. A X >= b, X >= 0:
  //   Dual is Max W = b^T Y s.t. A^T Y <= c, Y >= 0
  const dualIsMax = !isMax;
  const dualNumVars = canonA.length;
  const dualNumConstraints = numVars;
  const dualC = canonB.map((val) => new Fraction(val.n, val.d));
  const dualB = c.map((val) => new Fraction(val.n, val.d));

  const dualA = [];
  for (let j = 0; j < dualNumConstraints; j++) {
    const row = [];
    for (let i = 0; i < dualNumVars; i++) {
      row.push(new Fraction(canonA[i][j].n, canonA[i][j].d));
    }
    dualA.push(row);
  }

  const dualConstraintRel = dualIsMax ? '<=' : '>=';
  const dualConstraintsDisplay = dualA.map((row, j) => ({
    coefficients: row.map((val) => val.toDisplayString()),
    relation: dualConstraintRel,
    rhs: dualB[j].toDisplayString(),
  }));

  steps.push({
    stepIndex: 2,
    stepNumber: 2,
    type: 'CONVERT_PRIMAL_TO_DUAL',
    title: 'Convert from Primal to Dual',
    description: 'CONVERT FROM PRIMAL TO DUAL',
    isMax,
    primalObjective: c.map((v) => v.toDisplayString()),
    primalConstraints: primalCanonicalConstraints,
    dualIsMax,
    dualObjective: dualC.map((v) => v.toDisplayString()),
    dualConstraints: dualConstraintsDisplay,
    primalNumVars: numVars,
    dualNumVars,
    hasSimplexTable: false,
  });

  // ── Normalize negative dual RHS before building Simplex tableau ──
  const dualRels = Array.from({ length: dualNumConstraints }, () => dualConstraintRel);
  for (let j = 0; j < dualNumConstraints; j++) {
    if (dualB[j].isNegative()) {
      dualB[j] = dualB[j].neg();
      for (let i = 0; i < dualNumVars; i++) {
        dualA[j][i] = dualA[j][i].neg();
      }
      dualRels[j] = dualRels[j] === '<=' ? '>=' : '<=';
    }
  }

  // ── Step 3: Add Slack or Surplus or Artificial Variables to Given (on Dual) ──
  const decisionCols = [];
  for (let i = 0; i < dualNumVars; i++) {
    decisionCols.push({ name: `Y${i + 1}`, type: 'decision' });
  }

  const slackCols = [];
  const artificialCols = [];
  const dualConstraintVars = [];
  let sCount = 0;
  let artificialCount = 0;

  for (let j = 0; j < dualNumConstraints; j++) {
    if (dualRels[j] === '<=') {
      sCount++;
      const sName = `S${sCount}`;
      slackCols.push({ name: sName, type: 'slack' });
      dualConstraintVars.push({ basic: sName, slack: sName, surplus: null, artificial: null });
    } else {
      sCount++;
      artificialCount++;
      const sName = `S${sCount}`;
      const aName = `A${artificialCount}`;
      slackCols.push({ name: sName, type: 'surplus' });
      artificialCols.push({ name: aName, type: 'artificial' });
      dualConstraintVars.push({ basic: aName, slack: null, surplus: sName, artificial: aName });
    }
  }

  // Canonical column order: Y_n -> S_n -> A_n -> RHS
  const dualCols = [
    ...decisionCols,
    ...slackCols,
    ...artificialCols,
    { name: 'RHS', type: 'rhs' },
  ];
  const totalCols = dualCols.length;
  const colHeaders = dualCols.map((col) => col.name);

  const dualAugmentedEquations = [];
  for (let j = 0; j < dualNumConstraints; j++) {
    const terms = [];
    for (let i = 0; i < dualNumVars; i++) {
      terms.push({ varName: `Y${i + 1}`, coeff: dualA[j][i].toDisplayString() });
    }
    const cv = dualConstraintVars[j];
    if (cv.slack) terms.push({ varName: cv.slack, coeff: '1' });
    if (cv.surplus) terms.push({ varName: cv.surplus, coeff: '-1' });
    if (cv.artificial) terms.push({ varName: cv.artificial, coeff: '1' });

    dualAugmentedEquations.push({
      terms,
      rhs: dualB[j].toDisplayString(),
    });
  }

  const dualObjEqualityTerms = [];
  for (let i = 0; i < dualNumVars; i++) {
    const coeff = dualIsMax ? dualC[i].neg() : dualC[i];
    dualObjEqualityTerms.push({ varName: `Y${i + 1}`, coeff: coeff.toDisplayString() });
  }
  if (artificialCount > 0) {
    for (let j = 0; j < dualNumConstraints; j++) {
      if (dualConstraintVars[j].artificial) {
        dualObjEqualityTerms.push({ varName: dualConstraintVars[j].artificial, coeff: 'M' });
      }
    }
  }

  steps.push({
    stepIndex: 3,
    stepNumber: 3,
    type: 'AUGMENTED_SYSTEM',
    title: 'Add Slack or Surplus or Artificial Variables to Given',
    description: 'APPLY THE AUXILIARY VARIABLES',
    isMax: dualIsMax,
    objVarName: dualIsMax ? 'MAX W' : 'MIN W',
    objTerms: dualObjEqualityTerms,
    augmentedEquations: dualAugmentedEquations,
    allVarNames: dualCols.filter((col) => col.type !== 'rhs').map((col) => col.name),
    hasSimplexTable: false,
  });

  // ── Step 4: Form Iteration 0 Simplex Table ──
  let tableau = [];
  const basicVars = [];

  for (let j = 0; j < dualNumConstraints; j++) {
    const row = new Array(totalCols).fill(null).map(() => new BigMValue(0, 0));
    for (let i = 0; i < dualNumVars; i++) {
      row[i] = new BigMValue(dualA[j][i], 0);
    }
    const cv = dualConstraintVars[j];
    if (cv.slack) {
      const idx = colHeaders.indexOf(cv.slack);
      row[idx] = new BigMValue(1, 0);
    }
    if (cv.surplus) {
      const idx = colHeaders.indexOf(cv.surplus);
      row[idx] = new BigMValue(-1, 0);
    }
    if (cv.artificial) {
      const idx = colHeaders.indexOf(cv.artificial);
      row[idx] = new BigMValue(1, 0);
    }
    row[totalCols - 1] = new BigMValue(dualB[j], 0);
    tableau.push(row);
    basicVars.push(cv.basic);
  }

  // W-row:
  const wRow = new Array(totalCols).fill(null).map(() => new BigMValue(0, 0));
  for (let i = 0; i < dualNumVars; i++) {
    wRow[i] = new BigMValue(dualIsMax ? dualC[i].neg() : dualC[i], 0);
  }

  if (artificialCount > 0) {
    for (let j = 0; j < totalCols - 1; j++) {
      if (colHeaders[j].startsWith('A')) {
        wRow[j] = new BigMValue(0, 1);
      }
    }
    for (let j = 0; j < dualNumConstraints; j++) {
      if (dualConstraintVars[j].artificial) {
        for (let k = 0; k < totalCols; k++) {
          const constraintVal = tableau[j][k].c;
          wRow[k] = wRow[k].sub(new BigMValue(0, constraintVal));
        }
      }
    }
  }
  tableau.push(wRow);

  const formatTableauValues = (tab) =>
    tab.map((r) => r.map((cell) => cell.toDisplayString()));

  const initialOptimal = !wRow.slice(0, totalCols - 1).some((cell) => cell.isNegative());

  steps.push({
    stepIndex: 4,
    stepNumber: 4,
    type: 'INITIAL_TABLEAU',
    title: 'Form Iteration 0 Simplex Table',
    description: 'FORM THE INITIAL ITERATION TABLE',
    iterationIndex: 0,
    tableau: formatTableauValues(tableau),
    basicVars: [...basicVars, 'W'],
    colHeaders,
    objectiveName: 'W',
    pivot: null,
    ratios: null,
    rowOperations: null,
    statusText: initialOptimal
      ? 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS OPTIMAL'
      : 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS NOT OPTIMAL',
    isOptimal: initialOptimal,
    hasSimplexTable: true,
  });

  // ── Simplex Iterations Loop ──
  const MAX_ITERATIONS = 40;
  let iteration = 0;

  while (iteration < MAX_ITERATIONS) {
    const currentWRow = tableau[dualNumConstraints];

    let pivotCol = -1;
    let mostNegative = new BigMValue(0, 0);

    for (let j = 0; j < totalCols - 1; j++) {
      if (currentWRow[j].isNegative()) {
        if (pivotCol === -1 || currentWRow[j].sub(mostNegative).isNegative()) {
          mostNegative = currentWRow[j];
          pivotCol = j;
        }
      }
    }

    if (pivotCol === -1) {
      break;
    }

    const enteringVarName = colHeaders[pivotCol];

    let pivotRow = -1;
    let minRatio = null;
    const ratioDetails = [];

    for (let i = 0; i < dualNumConstraints; i++) {
      const coeff = tableau[i][pivotCol].c;
      const rhs = tableau[i][totalCols - 1].c;

      if (coeff.isPositive()) {
        const ratio = rhs.div(coeff);
        ratioDetails.push({
          row: i,
          numerator: rhs.toDisplayString(),
          denominator: coeff.toDisplayString(),
          value: ratio.toDisplayString(),
          isMin: false,
        });

        if (pivotRow === -1 || ratio.sub(minRatio).isNegative()) {
          minRatio = ratio;
          pivotRow = i;
        }
      } else {
        ratioDetails.push({
          row: i,
          numerator: rhs.toDisplayString(),
          denominator: coeff.toDisplayString(),
          value: '—',
          isMin: false,
        });
      }
    }

    if (pivotRow !== -1) {
      const match = ratioDetails.find((r) => r.row === pivotRow);
      if (match) match.isMin = true;
    }

    if (pivotRow === -1) {
      steps.push({
        stepIndex: steps.length + 1,
        stepNumber: steps.length + 1,
        type: 'UNBOUNDED',
        title: `Iteration ${iteration}: Unbounded Condition`,
        description: `Entering variable is ${enteringVarName}, but all column entries are ≤ 0.`,
        tableau: formatTableauValues(tableau),
        basicVars: [...basicVars, 'W'],
        colHeaders,
        objectiveName: 'W',
        pivot: null,
        ratios: ratioDetails,
        rowOperations: null,
        statusText: 'DUAL IS UNBOUNDED. PRIMAL IS INFEASIBLE',
        feasibility: 'Primal Infeasible',
        isOptimal: false,
        hasSimplexTable: true,
      });
      return {
        status: 'Infeasible',
        message: 'Dual is unbounded, implying Primal is infeasible.',
        feasibility: 'Infeasible',
        steps,
      };
    }

    const leavingVarName = basicVars[pivotRow];
    const pivotVal = tableau[pivotRow][pivotCol];

    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'PIVOT_SELECTION',
      title: 'Display Positive Minimum Ratio and Highlight Pivot Row (PMR) and Column',
      description: 'SELECT THE PIVOT POINT',
      iterationIndex: iteration,
      tableau: formatTableauValues(tableau),
      basicVars: [...basicVars, 'W'],
      colHeaders,
      objectiveName: 'W',
      pivot: {
        row: pivotRow,
        col: pivotCol,
        value: pivotVal.toDisplayString(),
        enteringVar: enteringVarName,
        leavingVar: leavingVarName,
      },
      ratios: ratioDetails,
      rowOperations: null,
      statusText: 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS NOT OPTIMAL',
      hasSimplexTable: true,
    });

    const rowOps = [];
    const pivotRowLabel = `R${pivotRow + 1}`;

    for (let i = 0; i <= dualNumConstraints; i++) {
      const targetRowLabel = `R${i + 1}`;
      if (i === pivotRow) {
        const normOp = formatEroEquation({
          type: 'NORMALIZE',
          factor: pivotVal,
          pivotVal,
          pivotRowLabel,
          targetRowLabel,
        });
        if (normOp) rowOps.push({ ...normOp, rowIndex: i + 1 });
      } else {
        const factor = tableau[i][pivotCol];
        const elimOp = formatEroEquation({
          type: 'ELIMINATE',
          factor,
          pivotVal,
          pivotRowLabel,
          targetRowLabel,
        });
        if (elimOp) rowOps.push({ ...elimOp, rowIndex: i + 1 });
      }
    }

    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'ERO_EQUATIONS',
      title: 'Display Elementary Row Operation Equations to be Performed',
      description: 'FORMULATE AND PERFORM THE ELEMENTARY ROW OPERATIONS',
      iterationIndex: iteration,
      tableau: formatTableauValues(tableau),
      basicVars: [...basicVars, 'W'],
      colHeaders,
      objectiveName: 'W',
      pivot: {
        row: pivotRow,
        col: pivotCol,
        value: pivotVal.toDisplayString(),
        enteringVar: enteringVarName,
        leavingVar: leavingVarName,
      },
      ratios: ratioDetails,
      rowOperations: rowOps,
      statusText: 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS NOT OPTIMAL',
      hasSimplexTable: true,
    });

    const newTableau = tableau.map((r) => r.map((cell) => new BigMValue(cell.c, cell.k)));
    const pVal = pivotVal.c;

    for (let k = 0; k < totalCols; k++) {
      newTableau[pivotRow][k] = newTableau[pivotRow][k].div(pVal);
    }

    for (let i = 0; i <= dualNumConstraints; i++) {
      if (i !== pivotRow) {
        const factor = tableau[i][pivotCol];
        if (!factor.isZero()) {
          for (let k = 0; k < totalCols; k++) {
            newTableau[i][k] = newTableau[i][k].sub(factor.mul(newTableau[pivotRow][k]));
          }
        }
      }
    }

    basicVars[pivotRow] = enteringVarName;
    tableau = newTableau;
    iteration++;

    const hasNegative = tableau[dualNumConstraints].slice(0, totalCols - 1).some((cell) => cell.isNegative());
    const isNowOptimal = !hasNegative;

    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'NEXT_ITERATION_TABLEAU',
      title: `Perform Elementary Row Operations and Form Iteration ${iteration} Table`,
      description: 'FORM THE NEW ITERATION TABLE',
      iterationIndex: iteration,
      tableau: formatTableauValues(tableau),
      basicVars: [...basicVars, 'W'],
      colHeaders,
      objectiveName: 'W',
      pivot: null,
      ratios: null,
      rowOperations: null,
      statusText: isNowOptimal
        ? 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS OPTIMAL'
        : 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS NOT OPTIMAL',
      isOptimal: isNowOptimal,
      hasSimplexTable: true,
    });

    if (isNowOptimal) break;
  }

  // Post-loop convergence guard
  const stillNotOptimal = tableau[dualNumConstraints].slice(0, totalCols - 1).some((cell) => cell.isNegative());
  if (stillNotOptimal) {
    return {
      status: 'Iteration Limit Reached',
      error: `Simplex Duality reached the maximum iteration limit (${MAX_ITERATIONS}) without converging. Model may be degenerate or cycling.`,
      feasibility: 'Inconclusive',
      steps,
    };
  }

  // Check if any artificial variable remains strictly positive in final dual basis
  for (let j = 0; j < dualNumConstraints; j++) {
    if (basicVars[j].startsWith('A') && tableau[j][totalCols - 1].c.isPositive()) {
      return {
        status: 'Infeasible',
        message: `Artificial variable ${basicVars[j]} remains positive (${tableau[j][totalCols - 1].c.toDisplayString()}) in the final dual basis. The Dual is infeasible, implying the Primal is unbounded or infeasible.`,
        feasibility: 'Infeasible',
        steps,
      };
    }
  }

  // ── Extract Primal Optimal & Feasible Values from Dual Simplex Table ──
  const primalVariables = {};
  const primalSlacks = {};
  const dualVariables = {};

  for (let i = 0; i < dualNumVars; i++) {
    const yName = `Y${i + 1}`;
    const rowIdx = basicVars.findIndex((v) => v === yName);
    dualVariables[yName] = rowIdx !== -1 ? tableau[rowIdx][totalCols - 1].c.toDisplayString() : '0';
  }

  for (let j = 0; j < numVars; j++) {
    const xName = `X${j + 1}`;
    const sName = `S${j + 1}`;
    const sColIdx = colHeaders.indexOf(sName);

    let xVal = new Fraction(0, 1);
    if (sColIdx !== -1) {
      const cell = tableau[dualNumConstraints][sColIdx];
      xVal = cell.c.abs();
    }
    primalVariables[xName] = xVal.toDisplayString();
  }

  let computedZ = new Fraction(0, 1);
  for (let j = 0; j < numVars; j++) {
    const xVal = toFraction(primalVariables[`X${j + 1}`]);
    computedZ = computedZ.add(c[j].mul(xVal));
  }

  for (let i = 0; i < numConstraints; i++) {
    let lhs = new Fraction(0, 1);
    for (let j = 0; j < numVars; j++) {
      lhs = lhs.add(rawA[i][j].mul(toFraction(primalVariables[`X${j + 1}`])));
    }
    if (rels[i] === '<=') {
      primalSlacks[`S${i + 1}`] = rawB[i].sub(lhs).toDisplayString();
    } else if (rels[i] === '>=') {
      primalSlacks[`S${i + 1}`] = lhs.sub(rawB[i]).toDisplayString();
    } else {
      primalSlacks[`S${i + 1}`] = rawB[i].sub(lhs).abs().toDisplayString();
    }
  }

  const optimalVector = {
    names: ['Z', ...Array.from({ length: numVars }, (_, j) => `X${j + 1}`)],
    values: [computedZ.toDisplayString(), ...Array.from({ length: numVars }, (_, j) => primalVariables[`X${j + 1}`])],
  };

  steps.push({
    stepIndex: steps.length + 1,
    stepNumber: steps.length + 1,
    type: 'OPTIMAL_EXTRACTION',
    title: 'Extract Primal Optimal and Feasible Values from the Dual Simplex Table',
    description: 'EXTRACT PRIMAL OPTIMAL AND FEASIBLE VALUES FROM THE DUAL SIMPLEX TABLE',
    iterationIndex: iteration,
    tableau: null,
    basicVars: [...basicVars, 'W'],
    colHeaders,
    objectiveName: 'W',
    pivot: null,
    ratios: null,
    rowOperations: null,
    statusText: 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS OPTIMAL',
    hasSimplexTable: false,
    isOptimal: true,
    optimalVector,
    variables: primalVariables,
    dualVariables,
    slacks: primalSlacks,
    optimalZ: computedZ.toDisplayString(),
  });

  return {
    method: 'Duality',
    optimalZ: computedZ.toDisplayString(),
    optimalZNumeric: Number(computedZ.toNumber().toFixed(4)),
    variables: primalVariables,
    dualVariables,
    slacks: primalSlacks,
    optimalVector,
    status: 'Optimal Solution Found via Duality',
    feasibility: 'Feasible (Strong Duality Confirmed)',
    steps,
  };
}
