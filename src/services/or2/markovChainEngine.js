/**
 * Markov Chains Engine (OR II)
 * Exact rational arithmetic via Fraction for:
 * 1. N_STEP (P^n transition matrix and state vector pi^(n) = pi^(0) P^n)
 * 2. STEADY_STATE (Solving (P^T - I) pi = 0, sum pi_i = 1 + mean recurrence times)
 * 3. ABSORBING (Canonical (I,0; R,Q), Fundamental Matrix N = (I-Q)^-1, t = N*1, B = N*R)
 */

import { Fraction, toFraction, parseStrictFraction } from '../fractionUtils.js';

function parseStochasticMatrix(matrix, states) {
  const n = matrix.length;
  if (n < 2) return { error: 'Markov chain requires at least 2 states.' };

  const labels = Array.from({ length: n }, (_, i) =>
    String(states?.[i] || `S${i + 1}`).trim().toUpperCase()
  );

  const P = [];
  for (let i = 0; i < n; i++) {
    if (!Array.isArray(matrix[i]) || matrix[i].length !== n) {
      return { error: `Transition matrix must be square (${n}×${n}).` };
    }
    const row = [];
    let rowSum = new Fraction(0, 1);
    for (let j = 0; j < n; j++) {
      const raw = matrix[i][j];
      if (raw === null || raw === undefined || String(raw).trim() === '') {
        return { error: `Transition probability P[${labels[i]} → ${labels[j]}] cannot be blank.` };
      }
      let f;
      try {
        f = parseStrictFraction(raw);
      } catch {
        return { error: `Invalid transition probability P[${labels[i]} → ${labels[j]}]. Enter a valid number or fraction.` };
      }
      if (f.isNegative()) {
        return { error: `Transition probability P[${labels[i]} → ${labels[j]}] cannot be negative.` };
      }
      row.push(f);
      rowSum = rowSum.add(f);
    }
    if (Math.abs(rowSum.toNumber() - 1) > 1e-4) {
      return {
        error: `Row "${labels[i]}" probabilities sum to ${rowSum.toDisplayString()} (${rowSum.toNumber().toFixed(4)}). Every stochastic row must sum to 1.`,
      };
    }
    P.push(row);
  }
  return { P, labels, n };
}

function mulMatricesFrac(A, B) {
  const n = A.length;
  const m = B[0].length;
  const kLen = B.length;
  const C = Array.from({ length: n }, () => new Array(m).fill(null));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      let acc = new Fraction(0, 1);
      for (let k = 0; k < kLen; k++) {
        acc = acc.add(A[i][k].mul(B[k][j]));
      }
      C[i][j] = acc;
    }
  }
  return C;
}

function solveLinearSystemFrac(A, b) {
  const m = A.length;
  const n = A[0].length;
  const aug = A.map((row, i) => [...row.map((v) => toFraction(v)), toFraction(b[i])]);

  let pivotRow = 0;
  for (let col = 0; col < n && pivotRow < m; col++) {
    let best = pivotRow;
    while (best < m && aug[best][col].isZero()) best++;
    if (best === m) continue;
    [aug[pivotRow], aug[best]] = [aug[best], aug[pivotRow]];

    const piv = aug[pivotRow][col];
    for (let j = col; j <= n; j++) aug[pivotRow][j] = aug[pivotRow][j].div(piv);

    for (let r = 0; r < m; r++) {
      if (r === pivotRow || aug[r][col].isZero()) continue;
      const factor = aug[r][col];
      for (let j = col; j <= n; j++) {
        aug[r][j] = aug[r][j].sub(factor.mul(aug[pivotRow][j]));
      }
    }
    pivotRow++;
  }

  // Check consistency
  for (let r = pivotRow; r < m; r++) {
    if (!aug[r][n].isZero()) return { singular: true };
  }
  if (pivotRow < n) return { singular: true };

  return {
    solution: aug.slice(0, n).map((row) => row[n]),
    rref: aug.slice(0, n),
  };
}

function invertMatrixFrac(M) {
  const n = M.length;
  const aug = M.map((row, i) => [
    ...row.map((v) => toFraction(v)),
    ...Array.from({ length: n }, (_, j) => new Fraction(i === j ? 1 : 0, 1)),
  ]);

  for (let col = 0; col < n; col++) {
    let best = col;
    while (best < n && aug[best][col].isZero()) best++;
    if (best === n) return null;
    [aug[col], aug[best]] = [aug[best], aug[col]];

    const piv = aug[col][col];
    for (let j = 0; j < 2 * n; j++) aug[col][j] = aug[col][j].div(piv);

    for (let r = 0; r < n; r++) {
      if (r === col || aug[r][col].isZero()) continue;
      const factor = aug[r][col];
      for (let j = 0; j < 2 * n; j++) {
        aug[r][j] = aug[r][j].sub(factor.mul(aug[col][j]));
      }
    }
  }
  return aug.map((row) => row.slice(n));
}

const matToStrings = (M) => M.map((row) => row.map((v) => v.toDisplayString()));

export function solveMarkovNStep({ states = [], matrix = [], steps: numSteps = 2, initialDistribution = null }) {
  const parsed = parseStochasticMatrix(matrix, states);
  if (parsed.error) return { error: parsed.error };
  const { P, labels, n } = parsed;

  const kSteps = Math.floor(Number(numSteps));
  if (!Number.isInteger(kSteps) || kSteps < 1 || kSteps > 12) {
    return { error: 'Number of transition steps (n) must be an integer between 1 and 12.' };
  }

  let pi0 = null;
  if (Array.isArray(initialDistribution) && initialDistribution.length === n) {
    pi0 = initialDistribution.map((v) => toFraction(v ?? 0));
    const sum0 = pi0.reduce((acc, f) => acc.add(f), new Fraction(0, 1));
    if (pi0.some((f) => f.isNegative()) || Math.abs(sum0.toNumber() - 1) > 1e-4) {
      return { error: `Initial state distribution π⁽⁰⁾ must be non-negative and sum to 1 (currently ${sum0.toDisplayString()}).` };
    }
  }

  const outSteps = [];
  outSteps.push({
    stepIndex: 1,
    type: 'GIVEN',
    title: 'One-Step Transition Matrix (P)',
    description: `MARKOV CHAIN N-STEP TRANSITION ANALYSIS (n = ${kSteps})`,
    method: 'N_STEP',
    labels,
    matrix: matToStrings(P),
    initialDistribution: pi0 ? pi0.map((v) => v.toDisplayString()) : null,
  });

  let current = P;
  for (let power = 2; power <= kSteps; power++) {
    current = mulMatricesFrac(current, P);
    outSteps.push({
      stepIndex: outSteps.length + 1,
      type: 'POWER_MATRIX',
      title: `${power}-Step Transition Matrix (P^${power})`,
      description: `COMPUTE P^${power} = P^${power - 1} · P`,
      power,
      labels,
      matrix: matToStrings(current),
    });
  }

  let distN = null;
  if (pi0) {
    distN = Array.from({ length: n }, (_, j) => {
      let acc = new Fraction(0, 1);
      for (let i = 0; i < n; i++) acc = acc.add(pi0[i].mul(current[i][j]));
      return acc;
    });
  }

  const finalSummary = {
    method: 'N_STEP',
    nSteps: kSteps,
    labels,
    finalMatrix: matToStrings(current),
    finalDistribution: distN ? distN.map((v) => v.toDisplayString()) : null,
    initialDistribution: pi0 ? pi0.map((v) => v.toDisplayString()) : null,
  };

  outSteps.push({
    stepIndex: outSteps.length + 1,
    type: 'FINAL_ANSWER',
    title: `Final ${kSteps}-Step Transition Results`,
    description: `P^${kSteps} AND STATE PROBABILITY VECTOR`,
    ...finalSummary,
  });

  return {
    ...finalSummary,
    steps: outSteps,
  };
}

export function solveMarkovSteadyState({ states = [], matrix = [] }) {
  const parsed = parseStochasticMatrix(matrix, states);
  if (parsed.error) return { error: parsed.error };
  const { P, labels, n } = parsed;

  const outSteps = [];
  outSteps.push({
    stepIndex: 1,
    type: 'GIVEN',
    title: 'Transition Matrix & Balance Equations',
    description: 'STEADY-STATE EQUILIBRIUM: πP = π  AND  ∑ πᵢ = 1',
    method: 'STEADY_STATE',
    labels,
    matrix: matToStrings(P),
  });

  // Build (P^T - I) replacing last equation with sum(pi) = 1
  const A = [];
  const b = [];
  for (let j = 0; j < n - 1; j++) {
    const row = [];
    for (let i = 0; i < n; i++) {
      const val = i === j ? P[i][j].sub(new Fraction(1, 1)) : P[i][j];
      row.push(val);
    }
    A.push(row);
    b.push(new Fraction(0, 1));
  }
  A.push(Array.from({ length: n }, () => new Fraction(1, 1)));
  b.push(new Fraction(1, 1));

  const solved = solveLinearSystemFrac(A, b);
  if (solved.singular) {
    return {
      error: 'Chain does not have a unique steady-state distribution (reducible chain or multiple absorbing classes). Try Absorbing Markov Chain mode if absorbing states exist.',
    };
  }

  const pi = solved.solution;
  const meanRecurrence = pi.map((p) => (p.isZero() ? '∞' : new Fraction(1, 1).div(p).toDisplayString()));

  outSteps.push({
    stepIndex: 2,
    type: 'EQUILIBRIUM_SYSTEM',
    title: 'Linear Balance System & Gaussian Elimination',
    description: 'SOLVE (Pᵀ - I)π = 0 WITH NORMALIZATION ∑ πᵢ = 1',
    labels,
    equationsMatrix: matToStrings(A),
    rhs: b.map((v) => v.toDisplayString()),
    rref: matToStrings(solved.rref),
  });

  const finalSummary = {
    method: 'STEADY_STATE',
    labels,
    steadyState: pi.map((v) => v.toDisplayString()),
    meanRecurrence,
  };

  outSteps.push({
    stepIndex: 3,
    type: 'FINAL_ANSWER',
    title: 'Steady-State Distribution & Mean Recurrence',
    description: 'LONG-RUN LIMITING PROBABILITIES π* AND RECURRENCE TIMES mᵢ = 1/πᵢ',
    ...finalSummary,
  });

  return {
    ...finalSummary,
    steps: outSteps,
  };
}

export function solveAbsorbingMarkov({ states = [], matrix = [] }) {
  const parsed = parseStochasticMatrix(matrix, states);
  if (parsed.error) return { error: parsed.error };
  const { P, labels, n } = parsed;

  const absorbingIndices = [];
  const transientIndices = [];
  for (let i = 0; i < n; i++) {
    if (P[i][i].equals(new Fraction(1, 1))) {
      absorbingIndices.push(i);
    } else {
      transientIndices.push(i);
    }
  }

  if (absorbingIndices.length === 0) {
    return { error: 'No absorbing state found (requires at least one state with Pᵢᵢ = 1).' };
  }
  if (transientIndices.length === 0) {
    return { error: 'All states are absorbing; at least one transient state is required.' };
  }

  const absLabels = absorbingIndices.map((i) => labels[i]);
  const transLabels = transientIndices.map((i) => labels[i]);

  const Q = transientIndices.map((r) => transientIndices.map((c) => P[r][c]));
  const R = transientIndices.map((r) => absorbingIndices.map((c) => P[r][c]));

  const tLen = transientIndices.length;
  const IminusQ = Array.from({ length: tLen }, (_, i) =>
    Array.from({ length: tLen }, (_, j) =>
      (i === j ? new Fraction(1, 1) : new Fraction(0, 1)).sub(Q[i][j])
    )
  );

  const N = invertMatrixFrac(IminusQ);
  if (!N) {
    return { error: 'Matrix (I - Q) is singular — transient states cannot reach any absorbing state (closed non-absorbing class).' };
  }

  const expectedSteps = N.map((row) => row.reduce((acc, v) => acc.add(v), new Fraction(0, 1)));
  const B = mulMatricesFrac(N, R);

  const outSteps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Canonical Form Partition (I, 0; R, Q)',
      description: `IDENTIFIED ${absorbingIndices.length} ABSORBING STATE(S) AND ${tLen} TRANSIENT STATE(S)`,
      method: 'ABSORBING',
      labels,
      absLabels,
      transLabels,
      matrix: matToStrings(P),
      Q: matToStrings(Q),
      R: matToStrings(R),
    },
    {
      stepIndex: 2,
      type: 'FUNDAMENTAL_MATRIX',
      title: 'Fundamental Matrix N = (I - Q)⁻¹',
      description: 'EXPECTED VISITS TO TRANSIENT STATES BEFORE ABSORPTION',
      transLabels,
      IminusQ: matToStrings(IminusQ),
      N: matToStrings(N),
      expectedSteps: expectedSteps.map((v) => v.toDisplayString()),
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Absorption Probabilities B = N·R & Expected Steps',
      description: 'FINAL ABSORBING MARKOV CHAIN METRICS',
      method: 'ABSORBING',
      absLabels,
      transLabels,
      N: matToStrings(N),
      expectedSteps: expectedSteps.map((v) => v.toDisplayString()),
      B: matToStrings(B),
    },
  ];

  return {
    method: 'ABSORBING',
    labels,
    absLabels,
    transLabels,
    N: matToStrings(N),
    expectedSteps: expectedSteps.map((v) => v.toDisplayString()),
    B: matToStrings(B),
    steps: outSteps,
  };
}
