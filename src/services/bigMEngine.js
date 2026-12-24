/**
 * Big-M Simplex Engine for Linear Programming
 * Generates educational step-by-step tableaus with explicit M-penalty handling,
 * artificial/surplus variables, pivot steps, row operations, and explanations (emathhelp.net style).
 */

import { Fraction, toFraction, BigMValue, formatEroEquation } from './fractionUtils.js';

export function solveBigM({ isMax = false, objective = [], constraints = [] }) {
  const steps = [];
  const numVars = objective.length;
  const numConstraints = constraints.length;

  if (numVars === 0 || numConstraints === 0) {
    return { error: 'Please provide valid objective and constraints.' };
  }

  // Parse coefficients
  const c = objective.map((val) => toFraction(val));
  const A = constraints.map((row) =>
    Array.from({ length: numVars }, (_, j) => toFraction(row.coefficients?.[j] ?? 0))
  );
  const b = constraints.map((row) => toFraction(row.rhs ?? 0));
  const rels = constraints.map((row) => row.relation || '<=');

  // Normalize negative RHS (multiply row by -1 and invert relation)
  for (let i = 0; i < numConstraints; i++) {
    if (b[i].isNegative()) {
      b[i] = b[i].neg();
      for (let j = 0; j < numVars; j++) {
        A[i][j] = A[i][j].neg();
      }
      if (rels[i] === '<=') rels[i] = '>=';
      else if (rels[i] === '>=') rels[i] = '<=';
    }
  }

  // Determine needed slack, surplus, and artificial variables:
  // Both slack and surplus use 'S' indexing sequentially (S1, S2, ...)
  const decisionCols = [];
  for (let j = 0; j < numVars; j++) {
    decisionCols.push({ name: `X${j + 1}`, type: 'decision' });
  }

  const slackCols = [];
  const artificialCols = [];
  const constraintVars = [];
  let sCount = 0;
  let artificialCount = 0;

  for (let i = 0; i < numConstraints; i++) {
    const rel = rels[i];
    if (rel === '<=') {
      sCount++;
      const sName = `S${sCount}`;
      slackCols.push({ name: sName, type: 'slack' });
      constraintVars.push({ basic: sName, slack: sName, surplus: null, artificial: null });
    } else if (rel === '>=') {
      sCount++;
      artificialCount++;
      const sName = `S${sCount}`;
      const aName = `A${artificialCount}`;
      slackCols.push({ name: sName, type: 'surplus' });
      artificialCols.push({ name: aName, type: 'artificial' });
      constraintVars.push({ basic: aName, slack: null, surplus: sName, artificial: aName });
    } else {
      // '='
      artificialCount++;
      const aName = `A${artificialCount}`;
      artificialCols.push({ name: aName, type: 'artificial' });
      constraintVars.push({ basic: aName, slack: null, surplus: null, artificial: aName });
    }
  }

  // Canonical column order: X_n -> S_n -> A_n -> RHS
  const cols = [
    ...decisionCols,
    ...slackCols,
    ...artificialCols,
    { name: 'RHS', type: 'rhs' },
  ];
  const totalCols = cols.length;
  const colHeaders = cols.map((c) => c.name);

  // Build Tableau with Symbolic BigMValue (c + k*M):
  let tableau = [];
  const basicVars = [];

  for (let i = 0; i < numConstraints; i++) {
    const row = new Array(totalCols).fill(null).map(() => new BigMValue(0, 0));
    for (let j = 0; j < numVars; j++) {
      row[j] = new BigMValue(A[i][j], 0);
    }
    const cv = constraintVars[i];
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
    row[totalCols - 1] = new BigMValue(b[i], 0);
    tableau.push(row);
    basicVars.push(cv.basic);
  }

  // Construct Objective Row with symbolic Big M penalty:
  // Maximize: Max Z = sum(c_j X_j) - M * sum(A_i)  =>  Z - sum(c_j X_j) + M * sum(A_i) = 0
  // Minimize: Min Z = sum(c_j X_j) + M * sum(A_i)  =>  Max W = -Z = -sum(c_j X_j) - M * sum(A_i)
  //                                               =>  W + sum(c_j X_j) + M * sum(A_i) = 0
  const zRow = new Array(totalCols).fill(null).map(() => new BigMValue(0, 0));
  for (let j = 0; j < numVars; j++) {
    zRow[j] = new BigMValue(isMax ? c[j].neg() : c[j], 0);
  }

  // Set initial penalty +1M on all artificial variable columns
  for (let j = 0; j < totalCols - 1; j++) {
    if (colHeaders[j].startsWith('A')) {
      zRow[j] = new BigMValue(0, 1);
    }
  }

  // Substitute out artificial variables from objective row so initial basis is in canonical form:
  // For each constraint row i where basic variable is A_k:
  // R_obj = R_obj - M * R_i.
  // In BigMValue, subtracting M * R_i means subtracting constraint row's value from the M-coefficient (k):
  for (let i = 0; i < numConstraints; i++) {
    if (constraintVars[i].artificial) {
      for (let j = 0; j < totalCols; j++) {
        const constraintVal = tableau[i][j].c;
        zRow[j] = zRow[j].sub(new BigMValue(0, constraintVal));
      }
    }
  }
  tableau.push(zRow);

  const formatTableauValues = (tab) =>
    tab.map((r) => r.map((cell) => cell.toDisplayString()));

  // ── Step 1: Write Canonical Given ──
  const canonicalConstraints = constraints.map((row, i) => ({
    coefficients: Array.from({ length: numVars }, (_, j) => A[i][j].toDisplayString()),
    relation: rels[i] || '<=',
    rhs: b[i].toDisplayString(),
  }));

  steps.push({
    stepIndex: 1,
    stepNumber: 1,
    type: 'CANONICAL_GIVEN',
    title: 'Write Canonical Given',
    description: `SOLVE THE ${isMax ? 'MAXIMIZATION' : 'MINIMIZATION'} PROBLEM USING BIG M METHOD`,
    isMax,
    objective: objective.map((v) => toFraction(v).toDisplayString()),
    constraints: canonicalConstraints,
    numVars,
    hasSimplexTable: false,
  });

  // ── Step 2: Add Slack or Surplus or Artificial Variables ──
  const augmentedEquations = [];
  for (let i = 0; i < numConstraints; i++) {
    const terms = [];
    for (let j = 0; j < numVars; j++) {
      const coeff = A[i][j];
      terms.push({ varName: `X${j + 1}`, coeff: coeff.toDisplayString() });
    }
    const cv = constraintVars[i];
    if (cv.slack) terms.push({ varName: cv.slack, coeff: '1' });
    if (cv.surplus) terms.push({ varName: cv.surplus, coeff: '-1' });
    if (cv.artificial) terms.push({ varName: cv.artificial, coeff: '1' });

    augmentedEquations.push({
      terms,
      rhs: b[i].toDisplayString(),
    });
  }

  const objVarName = isMax ? 'Z' : 'W';
  const objEqualityTerms = [];
  for (let j = 0; j < numVars; j++) {
    const coeff = isMax ? c[j].neg() : c[j];
    objEqualityTerms.push({ varName: `X${j + 1}`, coeff: coeff.toDisplayString() });
  }
  const artificialCoeff = 'M';
  for (let i = 0; i < numConstraints; i++) {
    if (constraintVars[i].artificial) {
      objEqualityTerms.push({ varName: constraintVars[i].artificial, coeff: artificialCoeff });
    }
  }

  steps.push({
    stepIndex: 2,
    stepNumber: 2,
    type: 'AUGMENTED_SYSTEM',
    title: 'Add Slack or Surplus or Artificial Variables to Given',
    description: 'APPLY THE AUXILIARY VARIABLES',
    isMax,
    objectiveName: objVarName,
    objTerms: objEqualityTerms,
    augmentedEquations,
    allVarNames: cols.filter((col) => col.type !== 'rhs').map((col) => col.name),
    hasSimplexTable: false,
  });

  // ── Step 3: Form Iteration 0 Simplex Table ──
  steps.push({
    stepIndex: 3,
    stepNumber: 3,
    type: 'INITIAL_TABLEAU',
    title: 'Form Iteration 0 Simplex Table',
    description: 'FORM THE INITIAL ITERATION TABLE',
    iterationIndex: 0,
    objectiveName: objVarName,
    tableau: formatTableauValues(tableau),
    basicVars: [...basicVars, objVarName],
    colHeaders,
    pivot: null,
    ratios: null,
    rowOperations: null,
    statusText: 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS NOT OPTIMAL',
    hasSimplexTable: true,
  });

  const MAX_ITERATIONS = 40;
  let iteration = 0;
  let consecutiveDegeneratePivots = 0;

  while (iteration < MAX_ITERATIONS) {
    const currentZRow = tableau[numConstraints];
    const useBlandsRule = consecutiveDegeneratePivots >= 2;

    // Entering variable: most negative normally, or smallest column index under Bland's rule
    let pivotCol = -1;
    let mostNegative = new BigMValue(0, 0);

    for (let j = 0; j < totalCols - 1; j++) {
      if (currentZRow[j].isNegative()) {
        if (useBlandsRule) {
          pivotCol = j;
          break;
        }
        if (pivotCol === -1 || currentZRow[j].sub(mostNegative).isNegative()) {
          mostNegative = currentZRow[j];
          pivotCol = j;
        }
      }
    }

    if (pivotCol === -1) {
      // Optimality reached
      break;
    }

    const enteringVarName = colHeaders[pivotCol];

    // Minimum Ratio Test (PMR) with Bland's anti-cycling tie-break when active
    let pivotRow = -1;
    let minRatio = null;
    let minLeavingColIdx = Infinity;
    const ratioDetails = [];

    for (let i = 0; i < numConstraints; i++) {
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

        const leavingColIdx = colHeaders.indexOf(basicVars[i]);
        const safeLeavingIdx = leavingColIdx === -1 ? Infinity : leavingColIdx;

        if (pivotRow === -1 || ratio.sub(minRatio).isNegative()) {
          minRatio = ratio;
          pivotRow = i;
          minLeavingColIdx = safeLeavingIdx;
        } else if (useBlandsRule && ratio.equals(minRatio) && safeLeavingIdx < minLeavingColIdx) {
          pivotRow = i;
          minLeavingColIdx = safeLeavingIdx;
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
      const unboundedStep = {
        stepIndex: steps.length + 1,
        stepNumber: steps.length + 1,
        type: 'UNBOUNDED',
        title: `Iteration ${iteration}: Unbounded Condition`,
        description: `Entering variable is ${enteringVarName}, but all column entries are ≤ 0.`,
        tableau: formatTableauValues(tableau),
        basicVars: [...basicVars, objVarName],
        colHeaders,
        objectiveName: objVarName,
        pivot: null,
        ratios: ratioDetails,
        rowOperations: null,
        statusText: 'SOLUTION IS UNBOUNDED. NO FINITE OPTIMAL SOLUTION',
        feasibility: 'Unbounded',
        isOptimal: false,
        hasSimplexTable: true,
      };
      steps.push(unboundedStep);
      return { status: 'Unbounded', message: 'The problem is unbounded.', feasibility: 'Unbounded', steps };
    }

    const leavingVarName = basicVars[pivotRow];
    const pivotVal = tableau[pivotRow][pivotCol];

    // ── Step 4: Display Positive Minimum Ratio & Highlight Pivot Row (PMR) and Column ──
    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'PIVOT_SELECTION',
      title: `Display Positive Minimum Ratio and Highlight Pivot Row (PMR) and Column`,
      description: 'SELECT THE PIVOT POINT',
      iterationIndex: iteration,
      tableau: formatTableauValues(tableau), // UNCHANGED current table!
      basicVars: [...basicVars, objVarName],
      colHeaders,
      objectiveName: objVarName,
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

    // Compute simultaneous Row Operations for all rows in the tableau:
    // Format: aR=R for pivot row (normalization), aR+R=R for all other rows (elimination)
    const rowOps = [];
    const pivotRowLabel = `R${pivotRow + 1}`;

    for (let i = 0; i <= numConstraints; i++) {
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

    // ── Step 5: Formulate and Perform Elementary Row Operations ──
    // NOTE: The table has NOT changed yet in this step!
    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'ERO_EQUATIONS',
      title: `Formulate and Perform Elementary Row Operations`,
      description: 'FORMULATE AND PERFORM THE ELEMENTARY ROW OPERATIONS',
      iterationIndex: iteration,
      tableau: formatTableauValues(tableau), // STILL UNCHANGED TABLE!
      basicVars: [...basicVars, objVarName],
      colHeaders,
      objectiveName: objVarName,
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

    // Apply Gauss-Jordan
    const newTableau = tableau.map((r) => r.map((cell) => new BigMValue(cell.c, cell.k)));
    const pVal = pivotVal.c;

    for (let j = 0; j < totalCols; j++) {
      newTableau[pivotRow][j] = newTableau[pivotRow][j].div(pVal);
    }

    for (let i = 0; i <= numConstraints; i++) {
      if (i !== pivotRow) {
        const factor = tableau[i][pivotCol];
        if (!factor.isZero()) {
          for (let j = 0; j < totalCols; j++) {
            newTableau[i][j] = newTableau[i][j].sub(factor.mul(newTableau[pivotRow][j]));
          }
        }
      }
    }

    if (minRatio && minRatio.isZero()) {
      consecutiveDegeneratePivots++;
    } else {
      consecutiveDegeneratePivots = 0;
    }

    basicVars[pivotRow] = enteringVarName;
    tableau = newTableau;
    iteration++;

    const hasNegative = tableau[numConstraints].slice(0, totalCols - 1).some((c) => c.isNegative());
    const isNowOptimal = !hasNegative;

    // ── Step 6: Perform Elementary Row Operations and Form Next Iteration Table ──
    // NOW the table reflects the applied ERO!
    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'NEXT_ITERATION_TABLEAU',
      title: `Perform Elementary Row Operations and Form Iteration ${iteration} Table`,
      description: 'FORM THE NEW ITERATION TABLE',
      iterationIndex: iteration,
      tableau: formatTableauValues(tableau), // NEW TABLE AFTER ERO!
      basicVars: [...basicVars, objVarName],
      colHeaders,
      objectiveName: objVarName,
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

  // Check if iteration limit was reached without reaching optimality
  const hasNegativeRemaining = tableau[numConstraints].slice(0, totalCols - 1).some((c) => c.isNegative());
  if (hasNegativeRemaining) {
    return {
      status: 'Iteration Limit Exceeded',
      error: 'Maximum simplex iterations (40) reached. The model may be cycling, degenerate, or ill-conditioned.',
      message: 'Maximum simplex iterations (40) reached without reaching an optimal basis.',
      feasibility: 'Iteration Limit Exceeded',
      steps,
    };
  }

  // Check if any artificial variable remains in the basis with a positive value
  for (let i = 0; i < numConstraints; i++) {
    if (basicVars[i].startsWith('A') && tableau[i][totalCols - 1].isPositive()) {
      const lastStep = steps[steps.length - 1];
      if (lastStep) {
        lastStep.statusText = 'SOLUTION IS INFEASIBLE. SIMPLEX TABLEAU IS NOT OPTIMAL';
        lastStep.isOptimal = false;
      }
      return {
        status: 'Infeasible',
        message: `Artificial variable ${basicVars[i]} remains positive in the final basis with value ${tableau[i][totalCols - 1].toDisplayString()}. No feasible solution exists that satisfies all original constraints.`,
        feasibility: 'Infeasible',
        steps,
      };
    }
  }

  const variables = {};
  for (let j = 0; j < numVars; j++) {
    const varName = `X${j + 1}`;
    const rowIdx = basicVars.findIndex((v) => v === varName);
    variables[varName] = rowIdx !== -1 ? tableau[rowIdx][totalCols - 1].toDisplayString() : '0';
  }

  // Exact optimal Z calculation from decision variables: Z* = sum(c_j * X_j*)
  let computedZ = new Fraction(0, 1);
  for (let j = 0; j < numVars; j++) {
    const xVal = toFraction(variables[`X${j + 1}`]);
    computedZ = computedZ.add(c[j].mul(xVal));
  }

  const slacks = {};
  for (let j = numVars; j < totalCols - 1; j++) {
    const name = colHeaders[j];
    const rowIdx = basicVars.findIndex((v) => v === name);
    slacks[name] = rowIdx !== -1 ? tableau[rowIdx][totalCols - 1].toDisplayString() : '0';
  }

  // Exclude artificial variables from final optimal values vector
  const nonRhsCols = colHeaders.filter((h) => h !== 'RHS' && !h.startsWith('A'));
  const optimalVector = {
    names: ['Z', ...nonRhsCols],
    values: [
      computedZ.toDisplayString(),
      ...nonRhsCols.map((h) => {
        if (variables[h] !== undefined) return variables[h];
        if (slacks[h] !== undefined) return slacks[h];
        return '0';
      }),
    ],
  };

  // ── Final Step: Extract Optimal and Feasible Values from Simplex Table ──
  steps.push({
    stepIndex: steps.length + 1,
    stepNumber: steps.length + 1,
    type: 'OPTIMAL_EXTRACTION',
    title: 'Extract Optimal and Feasible Values from Simplex Table',
    description: 'EXTRACT OPTIMAL AND FEASIBLE VALUES FROM SIMPLEX TABLE',
    iterationIndex: iteration,
    tableau: null,
    basicVars: [...basicVars, objVarName],
    colHeaders,
    objectiveName: objVarName,
    pivot: null,
    ratios: null,
    rowOperations: null,
    statusText: 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS OPTIMAL',
    hasSimplexTable: false,
    isOptimal: true,
    optimalVector,
    variables,
    slacks,
    optimalZ: computedZ.toDisplayString(),
  });

  return {
    method: 'Big M',
    optimalZ: computedZ.toDisplayString(),
    optimalZNumeric: Number(computedZ.toNumber().toFixed(4)),
    variables,
    slacks,
    optimalVector,
    status: 'Optimal Solution Found via Big-M',
    feasibility: 'Feasible',
    steps,
  };
}
