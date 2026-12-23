/**
 * Branch and Bound Engine for Integer Programming (IP)
 *
 * Implements the 10-step pedagogical Branch & Bound procedure:
 * 1. Write canonical given
 * 2. Add slack or surplus or artificial variables to given
 * 3. Form Iteration 0 simplex table
 * 4. Display positive minimum ratio and highlight pivot row (PMR) and column
 * 5. Display elementary row operation equations to be performed
 * 6. Perform elementary row operations and form next iteration table
 * 7. Repeat steps 4-5 until linear feasibility and optimality is achieved
 * 8. Check for fractional RHS and branch out its floor and ceiling
 * 9. Check the integer feasibility of each branch formed
 * 10. Extract optimal and feasible values from the branches
 */

import { Fraction, toFraction, BigMValue, formatEroEquation } from './fractionUtils.js';
import { solveBigM } from './bigMEngine.js';
import { displayVariable } from './mathFormatting.js';

export function solveBranchAndBound({ isMax = true, objective = [], constraints = [] }) {
  if (!objective || objective.length === 0) {
    return { error: 'Objective function cannot be empty.' };
  }
  if (!constraints || constraints.length === 0) {
    return { error: 'At least one constraint is required.' };
  }

  const numVars = objective.length;
  const numConstraints = constraints.length;

  const c = objective.map((v) => toFraction(v));
  const A = constraints.map((row) => row.coefficients.map((v) => toFraction(v)));
  const b = constraints.map((row) => toFraction(row.rhs));
  const rels = constraints.map((row) => row.relation || '<=');

  // Normalize negative RHS (multiply row by -1 and flip inequality)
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

  // Setup auxiliary variables (Decision, Slack, Surplus, Artificial)
  const decisionCols = [];
  for (let j = 0; j < numVars; j++) {
    decisionCols.push({ name: `X${j + 1}`, type: 'decision', index: j });
  }

  const slackCols = [];
  const artificialCols = [];
  let sCount = 1;
  let artCount = 1;
  const constraintVars = [];

  for (let i = 0; i < numConstraints; i++) {
    const rel = rels[i];
    const info = { row: i };
    if (rel === '<=') {
      const name = `S${sCount++}`;
      slackCols.push({ name, type: 'slack', row: i });
      info.slack = name;
      info.basic = name;
    } else if (rel === '>=') {
      const sName = `S${sCount++}`;
      const aName = `A${artCount++}`;
      slackCols.push({ name: sName, type: 'surplus', row: i });
      artificialCols.push({ name: aName, type: 'artificial', row: i });
      info.surplus = sName;
      info.artificial = aName;
      info.basic = aName;
    } else {
      const aName = `A${artCount++}`;
      artificialCols.push({ name: aName, type: 'artificial', row: i });
      info.artificial = aName;
      info.basic = aName;
    }
    constraintVars.push(info);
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

  // Initial basic variables
  const basicVars = constraintVars.map((cv) => cv.basic);

  // Construct initial simplex tableau with BigMValue
  let tableau = [];
  for (let i = 0; i < numConstraints; i++) {
    const row = new Array(totalCols).fill(null).map(() => new BigMValue(0, 0));
    for (let j = 0; j < numVars; j++) {
      row[j] = new BigMValue(A[i][j], 0);
    }
    const cv = constraintVars[i];
    if (cv.slack) {
      const cIdx = cols.findIndex((col) => col.name === cv.slack);
      row[cIdx] = new BigMValue(1, 0);
    }
    if (cv.surplus) {
      const cIdx = cols.findIndex((col) => col.name === cv.surplus);
      row[cIdx] = new BigMValue(-1, 0);
    }
    if (cv.artificial) {
      const cIdx = cols.findIndex((col) => col.name === cv.artificial);
      row[cIdx] = new BigMValue(1, 0);
    }
    row[totalCols - 1] = new BigMValue(b[i], 0);
    tableau.push(row);
  }

  // Objective row
  const zRow = new Array(totalCols).fill(null).map(() => new BigMValue(0, 0));
  for (let j = 0; j < numVars; j++) {
    const coeff = isMax ? c[j].neg() : c[j];
    zRow[j] = new BigMValue(coeff, 0);
  }

  // Penalty on artificial variables: Maximize subtracts M*A_i; Minimize adds M*A_i
  for (let i = 0; i < numConstraints; i++) {
    if (constraintVars[i].artificial) {
      const aName = constraintVars[i].artificial;
      const cIdx = cols.findIndex((col) => col.name === aName);
      zRow[cIdx] = new BigMValue(0, 1);
    }
  }

  // Eliminate artificial variables from initial Z row: R_obj = R_obj - M * R_i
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

  const steps = [];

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
    description: `SOLVE THE ${isMax ? 'MAXIMIZATION' : 'MINIMIZATION'} PROBLEM USING BRANCH AND BOUND METHOD`,
    isMax,
    objective: objective.map((v) => toFraction(v).toDisplayString()),
    constraints: canonicalConstraints,
    numVars,
    hasSimplexTable: false,
  });

  // ── Step 2: Add Slack or Surplus or Artificial Variables to Given ──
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
    tableau: formatTableauValues(tableau),
    basicVars: [...basicVars, 'Z'],
    colHeaders,
    pivot: null,
    ratios: null,
    rowOperations: null,
    statusText: 'SOLUTION IS FEASIBLE. SIMPLEX TABLEAU IS NOT OPTIMAL',
    hasSimplexTable: true,
  });

  // ── Steps 4 - 7: Simplex Pivoting until Linear Feasibility & Optimality ──
  const MAX_ITERATIONS = 40;
  let iteration = 0;

  while (iteration < MAX_ITERATIONS) {
    const currentZRow = tableau[numConstraints];

    // Entering variable: most negative in objective row
    let pivotCol = -1;
    let mostNegative = new BigMValue(0, 0);

    for (let j = 0; j < totalCols - 1; j++) {
      if (currentZRow[j].isNegative()) {
        if (pivotCol === -1 || currentZRow[j].sub(mostNegative).isNegative()) {
          mostNegative = currentZRow[j];
          pivotCol = j;
        }
      }
    }

    if (pivotCol === -1) {
      // Linear continuous optimality reached!
      break;
    }

    const enteringVarName = colHeaders[pivotCol];

    // Minimum Ratio Test (PMR)
    let pivotRow = -1;
    let minRatio = null;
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
      const unboundedStep = {
        stepIndex: steps.length + 1,
        stepNumber: steps.length + 1,
        type: 'UNBOUNDED',
        title: `Iteration ${iteration}: Unbounded Condition`,
        description: `Entering variable is ${enteringVarName}, but all column entries are ≤ 0.`,
        tableau: formatTableauValues(tableau),
        basicVars: [...basicVars, 'Z'],
        colHeaders,
        pivot: null,
        ratios: ratioDetails,
        rowOperations: null,
        statusText: 'SOLUTION IS UNBOUNDED. NO FINITE OPTIMAL SOLUTION',
        feasibility: 'Unbounded',
        isOptimal: false,
        hasSimplexTable: true,
      };
      steps.push(unboundedStep);
      return { status: 'Unbounded', message: 'The continuous relaxation is unbounded.', feasibility: 'Unbounded', steps };
    }

    const leavingVarName = basicVars[pivotRow];
    const pivotVal = tableau[pivotRow][pivotCol];

    // ── Step 4: Display Positive Minimum Ratio and Highlight Pivot Row (PMR) and Column ──
    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'PIVOT_SELECTION',
      title: 'Display Positive Minimum Ratio and Highlight Pivot Row (PMR) and Column',
      description: 'SELECT THE PIVOT POINT',
      iterationIndex: iteration,
      tableau: formatTableauValues(tableau),
      basicVars: [...basicVars, 'Z'],
      colHeaders,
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

    // Compute simultaneous Row Operations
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

    // ── Step 5: Display Elementary Row Operation Equations to be Performed ──
    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'ERO_EQUATIONS',
      title: 'Display Elementary Row Operation Equations to be Performed',
      description: 'FORMULATE AND PERFORM THE ELEMENTARY ROW OPERATIONS',
      iterationIndex: iteration,
      tableau: formatTableauValues(tableau),
      basicVars: [...basicVars, 'Z'],
      colHeaders,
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

    basicVars[pivotRow] = enteringVarName;
    tableau = newTableau;
    iteration++;

    const hasNegative = tableau[numConstraints].slice(0, totalCols - 1).some((cell) => cell.isNegative());
    const isNowOptimal = !hasNegative;

    // ── Step 6: Perform Elementary Row Operations and Form Next Iteration Table ──
    steps.push({
      stepIndex: steps.length + 1,
      stepNumber: steps.length + 1,
      type: 'NEXT_ITERATION_TABLEAU',
      title: `Perform Elementary Row Operations and Form Iteration ${iteration} Table`,
      description: 'FORM THE NEW ITERATION TABLE',
      iterationIndex: iteration,
      tableau: formatTableauValues(tableau),
      basicVars: [...basicVars, 'Z'],
      colHeaders,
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

  // Check if root continuous relaxation hit iteration cap without converging
  const rootStillNotOptimal = tableau[numConstraints].slice(0, totalCols - 1).some((cell) => cell.isNegative());
  if (rootStillNotOptimal) {
    return {
      status: 'Iteration Limit Reached',
      error: `Root LP relaxation reached maximum iteration limit (${MAX_ITERATIONS}) without converging.`,
      feasibility: 'Inconclusive',
      steps,
    };
  }

  // Check infeasibility in root continuous relaxation
  for (let i = 0; i < numConstraints; i++) {
    if (basicVars[i].startsWith('A') && tableau[i][totalCols - 1].isPositive()) {
      return {
        status: 'Infeasible',
        message: `Artificial variable ${basicVars[i]} remains positive in the final basis with value ${tableau[i][totalCols - 1].toDisplayString()}. No feasible continuous or integer solution exists.`,
        feasibility: 'Infeasible',
        steps,
      };
    }
  }

  // Extract root continuous relaxation solution
  const rootVariables = {};
  for (let j = 0; j < numVars; j++) {
    const varName = `X${j + 1}`;
    const rowIdx = basicVars.findIndex((v) => v === varName);
    rootVariables[varName] = rowIdx !== -1 ? tableau[rowIdx][totalCols - 1].toDisplayString() : '0';
  }

  let rootZ = new Fraction(0, 1);
  for (let j = 0; j < numVars; j++) {
    const xVal = toFraction(rootVariables[`X${j + 1}`]);
    rootZ = rootZ.add(c[j].mul(xVal));
  }

  // ── Step 8: Check for Fractional RHS and Branch Out Its Floor and Ceiling ──
  const decisionVariableChecks = [];
  const fractionalVariables = [];

  for (let j = 0; j < numVars; j++) {
    const varName = `X${j + 1}`;
    const valFrac = toFraction(rootVariables[varName] || '0');
    const isInteger = valFrac.isInteger();
    const numericVal = valFrac.toNumber();
    const floorVal = Math.floor(numericVal);
    const ceilVal = Math.ceil(numericVal);

    const checkInfo = {
      varName,
      varIndex: j,
      value: valFrac.toDisplayString(),
      numericValue: numericVal,
      isInteger,
      floor: floorVal,
      ceiling: ceilVal,
      floorBranch: `${displayVariable(varName)} ≤ ${floorVal}`,
      ceilBranch: `${displayVariable(varName)} ≥ ${ceilVal}`,
    };

    decisionVariableChecks.push(checkInfo);

    if (!isInteger) {
      fractionalVariables.push(checkInfo);
    }
  }

  // Pick branching variable (the one whose fractional part is closest to 0.5)
  let branchingVar = null;
  let floorBranch = null;
  let ceilBranch = null;

  if (fractionalVariables.length > 0) {
    const sorted = [...fractionalVariables].sort((a, b) => {
      const fracPartA = Math.abs((a.numericValue % 1) - 0.5);
      const fracPartB = Math.abs((b.numericValue % 1) - 0.5);
      return fracPartA - fracPartB;
    });
    branchingVar = sorted[0];

    floorBranch = {
      varName: branchingVar.varName,
      varIndex: branchingVar.varIndex,
      relation: '<=',
      bound: branchingVar.floor,
      label: `${displayVariable(branchingVar.varName)} ≤ ${branchingVar.floor}`,
      type: 'Floor',
    };

    ceilBranch = {
      varName: branchingVar.varName,
      varIndex: branchingVar.varIndex,
      relation: '>=',
      bound: branchingVar.ceiling,
      label: `${displayVariable(branchingVar.varName)} ≥ ${branchingVar.ceiling}`,
      type: 'Ceiling',
    };
  }

  steps.push({
    stepIndex: steps.length + 1,
    stepNumber: steps.length + 1,
    type: 'BRANCH_FLOOR_CEILING',
    title: 'Check for Fractional RHS and Branch Out Its Floor and Ceiling',
    description: 'CHECK FOR FRACTIONAL RHS AND BRANCH OUT ITS FLOOR AND CEILING',
    statusText: fractionalVariables.length > 0
      ? `FRACTIONAL RHS DETECTED: BRANCHING ON ${displayVariable(branchingVar.varName)} (FLOOR: ≤ ${branchingVar.floor}, CEILING: ≥ ${branchingVar.ceiling})`
      : 'ALL DECISION VARIABLES ARE INTEGER. NO BRANCHING REQUIRED',
    decisionVariableChecks,
    fractionalVariables,
    branchingVar,
    floorBranch,
    ceilBranch,
    rootSolution: {
      optimalZ: rootZ.toDisplayString(),
      optimalZNumeric: rootZ.toNumber(),
      variables: rootVariables,
    },
    hasSimplexTable: false,
  });

  // ── Step 9: Check the Integer Feasibility of Each Branch Formed ──
  // Systematic Branch and Bound Tree Exploration:
  const allTreeNodes = [];
  const queue = [];
  let incumbent = null; // { z: Fraction, node: object, variables: object, slacks: object }

  // Node 0: Root LP Relaxation
  const rootNode = {
    id: 0,
    parentId: null,
    name: 'Node 0 (Root LP Relaxation)',
    branchType: 'Root',
    addedConstraintStr: 'Continuous LP Relaxation',
    cumulativeConstraints: [...constraints],
    status: 'Optimal',
    z: rootZ.toDisplayString(),
    zNumeric: rootZ.toNumber(),
    variables: rootVariables,
    isIntegerFeasible: fractionalVariables.length === 0,
    variableChecks: decisionVariableChecks,
    fathomedReason: fractionalVariables.length === 0
      ? 'Fathomed by Integrality (Candidate Incumbent)'
      : 'Fractional RHS (Branched)',
    depth: 0,
  };
  allTreeNodes.push(rootNode);

  if (fractionalVariables.length === 0) {
    incumbent = {
      z: rootZ,
      node: rootNode,
      variables: rootVariables,
      slacks: {},
    };
    rootNode.isIncumbent = true;
    rootNode.isBest = true;
  } else {
    queue.push({
      node: rootNode,
      branchVar: branchingVar,
    });
  }

  let nodeIdCounter = 1;
  const MAX_BRANCH_NODES = 32;
  const MAX_BRANCH_DEPTH = 6;
  let treeTruncated = false;

  while (queue.length > 0 && allTreeNodes.length < MAX_BRANCH_NODES) {
    const { node: parentNode, branchVar } = queue.shift();
    if (!branchVar) continue;

    // Form Floor Branch constraint
    const floorCoeffs = Array.from({ length: numVars }, (_, idx) => (idx === branchVar.varIndex ? 1 : 0));
    const floorConstraint = {
      coefficients: floorCoeffs,
      relation: '<=',
      rhs: branchVar.floor,
    };
    const floorConstraintStr = `${displayVariable(branchVar.varName)} ≤ ${branchVar.floor}`;

    // Form Ceiling Branch constraint
    const ceilCoeffs = Array.from({ length: numVars }, (_, idx) => (idx === branchVar.varIndex ? 1 : 0));
    const ceilConstraint = {
      coefficients: ceilCoeffs,
      relation: '>=',
      rhs: branchVar.ceiling,
    };
    const ceilConstraintStr = `${displayVariable(branchVar.varName)} ≥ ${branchVar.ceiling}`;

    const branchesToSolve = [
      {
        type: 'Floor',
        constraint: floorConstraint,
        str: floorConstraintStr,
        name: `Branch ${nodeIdCounter} (Floor: ${floorConstraintStr})`,
      },
      {
        type: 'Ceiling',
        constraint: ceilConstraint,
        str: ceilConstraintStr,
        name: `Branch ${nodeIdCounter + 1} (Ceiling: ${ceilConstraintStr})`,
      },
    ];

    for (const bInfo of branchesToSolve) {
      const childId = nodeIdCounter++;
      const cumulative = [...parentNode.cumulativeConstraints, bInfo.constraint];

      const childSolve = solveBigM({
        isMax,
        objective,
        constraints: cumulative,
      });

      if (!childSolve.status || !childSolve.status.includes('Optimal')) {
        // Infeasible branch
        const infeasibleNode = {
          id: childId,
          parentId: parentNode.id,
          name: bInfo.name,
          branchType: bInfo.type,
          addedConstraintStr: bInfo.str,
          cumulativeConstraints: cumulative,
          status: 'Infeasible',
          z: '—',
          zNumeric: null,
          variables: {},
          isIntegerFeasible: false,
          variableChecks: [],
          fathomedReason: 'Fathomed by Infeasibility',
          depth: parentNode.depth + 1,
        };
        allTreeNodes.push(infeasibleNode);
        continue;
      }

      // Check child solution variables for integrality
      const childVars = childSolve.variables || {};
      const childZFrac = toFraction(childSolve.optimalZ);
      const childFracVars = [];
      const childVarChecks = [];

      for (let j = 0; j < numVars; j++) {
        const vName = `X${j + 1}`;
        const valFrac = toFraction(childVars[vName] || '0');
        const isInt = valFrac.isInteger();
        const numVal = valFrac.toNumber();
        const checkItem = {
          varName: vName,
          varIndex: j,
          value: valFrac.toDisplayString(),
          numericValue: numVal,
          isInteger: isInt,
          floor: Math.floor(numVal),
          ceiling: Math.ceil(numVal),
        };
        childVarChecks.push(checkItem);
        if (!isInt) {
          childFracVars.push(checkItem);
        }
      }

      const childNode = {
        id: childId,
        parentId: parentNode.id,
        name: bInfo.name,
        branchType: bInfo.type,
        addedConstraintStr: bInfo.str,
        cumulativeConstraints: cumulative,
        status: 'Optimal',
        z: childZFrac.toDisplayString(),
        zNumeric: childZFrac.toNumber(),
        variables: childVars,
        isIntegerFeasible: childFracVars.length === 0,
        variableChecks: childVarChecks,
        fathomedReason: '',
        depth: parentNode.depth + 1,
      };

      allTreeNodes.push(childNode);

      if (childFracVars.length === 0) {
        // Integer feasible leaf!
        childNode.isIntegerFeasible = true;
        childNode.fathomedReason = 'Fathomed by Integrality (Candidate Incumbent)';

        if (!incumbent) {
          incumbent = {
            z: childZFrac,
            node: childNode,
            variables: childVars,
            slacks: childSolve.slacks || {},
          };
          childNode.isIncumbent = true;
        } else {
          const isBetter = isMax
            ? childZFrac.sub(incumbent.z).isPositive()
            : incumbent.z.sub(childZFrac).isPositive();
          if (isBetter) {
            incumbent = {
              z: childZFrac,
              node: childNode,
              variables: childVars,
              slacks: childSolve.slacks || {},
            };
            childNode.isIncumbent = true;
          }
        }
      } else {
        // Fractional branch. Check bounding against incumbent
        childNode.isIntegerFeasible = false;
        if (incumbent) {
          const cannotBeat = isMax
            ? childZFrac.sub(incumbent.z).isNegative() || childZFrac.equals(incumbent.z)
            : incumbent.z.sub(childZFrac).isNegative() || childZFrac.equals(incumbent.z);
          if (cannotBeat) {
            childNode.fathomedReason = `Fathomed by Bound (Z = ${childZFrac.toDisplayString()} ≤ Incumbent)`;
            continue;
          }
        }

        childNode.fathomedReason = 'Fractional RHS (Requires Sub-Branching)';

        // Select next branching variable for this node
        childFracVars.sort((a, b) => {
          const fracA = Math.abs((a.numericValue % 1) - 0.5);
          const fracB = Math.abs((b.numericValue % 1) - 0.5);
          return fracA - fracB;
        });

        // Enqueue if within search depth
        if (childNode.depth < MAX_BRANCH_DEPTH) {
          queue.push({
            node: childNode,
            branchVar: childFracVars[0],
          });
        } else {
          treeTruncated = true;
          childNode.fathomedReason = 'Depth Limit Reached (Search Truncated)';
        }
      }
    }
  }

  if (queue.length > 0) {
    treeTruncated = true;
  }

  // ── Step 9: Check the Integer Feasibility of Each Branch Formed ──
  const branchCheckHeaders = [
    ...Array.from({ length: numVars }, (_, j) => `X${j + 1}`),
    'Z',
    'FEASIBILITY',
    'OPTIMALITY',
  ];

  const branchCheckRows = [];

  // Row 1: Root Continuous LP Relaxation Point
  const rootPointVars = {};
  for (let j = 0; j < numVars; j++) {
    rootPointVars[`X${j + 1}`] = rootVariables[`X${j + 1}`] || '0';
  }
  const rootIsInt = fractionalVariables.length === 0;
  branchCheckRows.push({
    isRoot: true,
    values: rootPointVars,
    z: rootZ.toDisplayString(),
    feasibility: 'FEASIBLE',
    optimality: rootIsInt ? 'OPTIMAL' : 'SUBOPTIMAL',
    f: 'FEASIBLE',
    o: rootIsInt ? 'OPTIMAL' : 'SUBOPTIMAL',
    isFeasible: true,
    isOptimal: rootIsInt,
  });

  // Candidate values for each variable (floor & ceiling if fractional)
  const candLists = decisionVariableChecks.map((dc) =>
    dc.isInteger ? [dc.numericValue] : [dc.floor, dc.ceiling]
  );

  // Cartesian product: outer loop X_numVars down to X_2, inner loop X_1 (matching screenshot sequence)
  let intPoints = [[]];
  for (let j = numVars - 1; j >= 0; j--) {
    const nextPts = [];
    for (const val of candLists[j]) {
      for (const pt of intPoints) {
        nextPts.push([val, ...pt]);
      }
    }
    intPoints = nextPts;
  }

  let bestGridFeasible = null;

  if (fractionalVariables.length > 0) {
    const evaluatedPts = intPoints.map((pt) => {
      let ptZ = new Fraction(0, 1);
      for (let j = 0; j < numVars; j++) {
        ptZ = ptZ.add(c[j].mul(new Fraction(pt[j], 1)));
      }

      let isFeasible = true;
      for (let i = 0; i < numConstraints; i++) {
        let lhs = new Fraction(0, 1);
        for (let j = 0; j < numVars; j++) {
          lhs = lhs.add(A[i][j].mul(new Fraction(pt[j], 1)));
        }
        if (rels[i] === '<=' && lhs.sub(b[i]).isPositive()) {
          isFeasible = false;
          break;
        } else if (rels[i] === '>=' && b[i].sub(lhs).isPositive()) {
          isFeasible = false;
          break;
        } else if (rels[i] === '=' && !lhs.equals(b[i])) {
          isFeasible = false;
          break;
        }
      }
      for (let j = 0; j < numVars; j++) {
        if (pt[j] < 0) {
          isFeasible = false;
          break;
        }
      }

      const ptVars = {};
      for (let j = 0; j < numVars; j++) {
        ptVars[`X${j + 1}`] = String(pt[j]);
      }

      return {
        pointArray: pt,
        values: ptVars,
        zFrac: ptZ,
        z: ptZ.toDisplayString(),
        isFeasible,
      };
    });

    evaluatedPts.forEach((ep) => {
      if (ep.isFeasible) {
        if (!bestGridFeasible) {
          bestGridFeasible = ep;
        } else {
          const isBetter = isMax
            ? ep.zFrac.sub(bestGridFeasible.zFrac).isPositive()
            : bestGridFeasible.zFrac.sub(ep.zFrac).isPositive();
          if (isBetter) bestGridFeasible = ep;
        }
      }
    });

    // Update incumbent ONLY if grid solution is better than existing tree incumbent
    if (bestGridFeasible) {
      const gridZ = bestGridFeasible.zFrac;
      const isBetterThanIncumbent = !incumbent || (isMax
        ? gridZ.sub(incumbent.z).isPositive()
        : incumbent.z.sub(gridZ).isPositive());
      if (isBetterThanIncumbent) {
        incumbent = {
          z: bestGridFeasible.zFrac,
          variables: bestGridFeasible.values,
          node: {
            name: `Branch (${Object.entries(bestGridFeasible.values).map(([k, v]) => `${displayVariable(k)}=${v}`).join(', ')})`,
            z: bestGridFeasible.z,
            variables: bestGridFeasible.values,
          },
        };
      }
    }

    const effectiveBestZ = incumbent ? incumbent.z : (bestGridFeasible ? bestGridFeasible.zFrac : null);

    evaluatedPts.forEach((ep) => {
      const f = ep.isFeasible ? 'FEASIBLE' : 'INFEASIBLE';
      let o;
      if (!ep.isFeasible) {
        o = 'NON OPTIMAL';
      } else if (effectiveBestZ && ep.zFrac.equals(effectiveBestZ)) {
        o = 'OPTIMAL';
      } else {
        o = 'SUBOPTIMAL';
      }

      branchCheckRows.push({
        isRoot: false,
        values: ep.values,
        z: ep.z,
        feasibility: f,
        optimality: o,
        f,
        o,
        isFeasible: ep.isFeasible,
        isOptimal: o === 'OPTIMAL',
      });
    });

    // If incumbent was found by tree branch and not in root floor/ceil grid, add it to the check table
    if (incumbent && incumbent.variables) {
      const incVars = incumbent.variables;
      const alreadyPresent = branchCheckRows.some(
        (r) => !r.isRoot && Object.entries(incVars).every(([k, v]) => String(r.values[k]) === String(v))
      );
      if (!alreadyPresent) {
        branchCheckRows.push({
          isRoot: false,
          values: incVars,
          z: incumbent.z.toDisplayString(),
          feasibility: 'FEASIBLE',
          optimality: 'OPTIMAL',
          f: 'FEASIBLE',
          o: 'OPTIMAL',
          isFeasible: true,
          isOptimal: true,
        });
      }
    }
  }

  const branchCheckTable = {
    headers: branchCheckHeaders,
    varNames: Array.from({ length: numVars }, (_, j) => `X${j + 1}`),
    rows: branchCheckRows,
  };

  const bestPointStr = incumbent
    ? Object.entries(incumbent.variables).map(([k, v]) => `${displayVariable(k)} = ${v}`).join(', ')
    : rootIsInt
    ? Object.entries(rootPointVars).map(([k, v]) => `${displayVariable(k)} = ${v}`).join(', ')
    : '';
  const bestZValStr = incumbent
    ? incumbent.z.toDisplayString()
    : rootIsInt
    ? rootZ.toDisplayString()
    : '';

  const bestBranchSentence = bestPointStr
    ? `BRANCH (${bestPointStr}) WITH Z = ${bestZValStr} IS THE BEST INTEGER SOLUTION.`
    : '';

  steps.push({
    stepIndex: steps.length + 1,
    stepNumber: steps.length + 1,
    type: 'CHECK_BRANCH_FEASIBILITY',
    title: 'Check the Integer Feasibility of Each Branch Formed',
    description: bestBranchSentence
      ? `CHECK THE INTEGER FEASIBILITY OF EACH BRANCH FORMED. ${bestBranchSentence}`
      : 'CHECK THE INTEGER FEASIBILITY OF EACH BRANCH FORMED',
    statusText: incumbent
      ? `INTEGER FEASIBILITY CHECK COMPLETE: ${bestBranchSentence || `OPTIMAL INTEGER INCUMBENT FOUND (Z* = ${incumbent.z.toDisplayString()})`}`
      : 'NO INTEGER FEASIBLE SOLUTION FOUND ACROSS BRANCHES',
    branchCheckTable,
    branches: allTreeNodes.filter((n) => n.id > 0),
    allNodes: allTreeNodes,
    incumbentNode: incumbent ? incumbent.node : null,
    bestBranchSentence,
    hasSimplexTable: false,
  });

  // ── Step 10: Extract Optimal and Feasible Values from the Branches ──
  if (!incumbent) {
    return {
      status: 'Infeasible',
      message: 'No integer feasible solution exists across all explored branches.',
      feasibility: 'Infeasible',
      steps,
    };
  }

  const bestZ = incumbent.z;
  const bestVariables = {};
  for (let j = 0; j < numVars; j++) {
    const vName = `X${j + 1}`;
    bestVariables[vName] = incumbent.variables[vName] || '0';
  }

  // Compute slacks for original constraints with the integer optimal point
  const bestSlacks = {};
  for (let i = 0; i < numConstraints; i++) {
    let lhs = new Fraction(0, 1);
    for (let j = 0; j < numVars; j++) {
      const coeff = A[i][j];
      const val = toFraction(bestVariables[`X${j + 1}`]);
      lhs = lhs.add(coeff.mul(val));
    }
    const rhs = b[i];
    const sName = `S${i + 1}`;
    if (rels[i] === '<=') {
      bestSlacks[sName] = rhs.sub(lhs).toDisplayString();
    } else if (rels[i] === '>=') {
      bestSlacks[sName] = lhs.sub(rhs).toDisplayString();
    }
  }

  const optimalVector = {
    names: ['Z', ...Object.keys(bestVariables), ...Object.keys(bestSlacks)],
    values: [
      bestZ.toDisplayString(),
      ...Object.values(bestVariables),
      ...Object.values(bestSlacks),
    ],
  };

  steps.push({
    stepIndex: steps.length + 1,
    stepNumber: steps.length + 1,
    type: 'OPTIMAL_EXTRACTION',
    title: 'Extract Optimal and Feasible Values from the Branches',
    description: bestBranchSentence
      ? `EXTRACT OPTIMAL AND FEASIBLE VALUES FROM THE BRANCHES. ${bestBranchSentence}`
      : 'EXTRACT OPTIMAL AND FEASIBLE VALUES FROM THE BRANCHES',
    iterationIndex: iteration,
    tableau: null,
    basicVars: null,
    colHeaders: null,
    pivot: null,
    ratios: null,
    rowOperations: null,
    statusText: treeTruncated
      ? 'BEST INTEGER INCUMBENT EXTRACTED (WARNING: BRANCH TREE REACHED NODE/DEPTH CAP BEFORE EXHAUSTING ALL OPEN BRANCHES)'
      : 'SOLUTION IS FEASIBLE. ALL DECISION VARIABLES SATISFY INTEGER CONSTRAINTS',
    hasSimplexTable: false,
    isOptimal: true,
    truncated: treeTruncated,
    optimalVector,
    variables: bestVariables,
    slacks: bestSlacks,
    optimalZ: bestZ.toDisplayString(),
    continuousZ: rootZ.toDisplayString(),
    winningBranch: incumbent.node,
  });

  return {
    method: 'Branch and Bound',
    optimalZ: bestZ.toDisplayString(),
    optimalZNumeric: Number(bestZ.toNumber().toFixed(4)),
    variables: bestVariables,
    slacks: bestSlacks,
    optimalVector,
    continuousZ: rootZ.toDisplayString(),
    truncated: treeTruncated,
    warning: treeTruncated
      ? `Search tree reached the exploration budget (${MAX_BRANCH_NODES} nodes / depth ${MAX_BRANCH_DEPTH}); reported incumbent is best-found within budget.`
      : null,
    status: treeTruncated
      ? 'Best Integer Incumbent Found (Search Budget Reached)'
      : 'Optimal Integer Solution Found via Branch & Bound',
    feasibility: treeTruncated ? 'Feasible Integer Incumbent (Truncated)' : 'Feasible & Integer Optimal',
    winningBranch: incumbent.node,
    treeNodes: allTreeNodes,
    steps,
  };
}
