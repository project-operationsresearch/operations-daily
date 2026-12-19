/**
 * ahpEngine.js
 * Pure Analytic Hierarchy Process (AHP) & Pairwise Comparison calculation engine.
 * Supports:
 *  - Criteria Weights Only (2 to 8 criteria)
 *  - Full Hierarchy: Goal -> Criteria -> Alternatives (2 to 6 criteria, 2 to 6 alternatives)
 *  - Saaty 1-9 Fundamental Scale with exact fraction/decimal parsing & reciprocal enforcement
 *  - Normalization, arithmetic priority vector, geometric mean check, λ_max, CI, RI, and CR
 */

export const SAATY_RI_TABLE = {
  1: 0,
  2: 0,
  3: 0.58,
  4: 0.90,
  5: 1.12,
  6: 1.24,
  7: 1.32,
  8: 1.41,
  9: 1.45,
  10: 1.49,
};

export const SAATY_SCALE_VALUES = [
  '9', '8', '7', '6', '5', '4', '3', '2',
  '1',
  '1/2', '1/3', '1/4', '1/5', '1/6', '1/7', '1/8', '1/9',
];

export const SAATY_SCALE_LEGEND = [
  { val: '1', label: 'Equal importance' },
  { val: '3', label: 'Moderate importance' },
  { val: '5', label: 'Strong importance' },
  { val: '7', label: 'Very strong importance' },
  { val: '9', label: 'Extreme importance' },
  { val: '2, 4, 6, 8', label: 'Intermediate values' },
];

function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function formatCleanDecimal(num, maxDp = 4) {
  if (!Number.isFinite(num)) return '—';
  const fixed = num.toFixed(maxDp);
  const trimmed = fixed.replace(/\.?0+$/, '');
  return trimmed === '' || trimmed === '-0' ? '0' : trimmed;
}

/**
 * Parse a strictly positive finite AHP pairwise judgment (integer, decimal, or fraction a/b).
 */
export function parsePositiveAhpValue(raw) {
  if (raw === null || raw === undefined) {
    return { ok: false, error: 'Value is required (must be > 0, e.g. 3 or 1/3).' };
  }
  const str = String(raw).trim();
  if (!str) {
    return { ok: false, error: 'Value cannot be blank (must be > 0, e.g. 1 or 1/3).' };
  }

  // Check fraction format: allow optional leading '+', reject negatives and 0 denominator
  if (str.includes('/')) {
    const fracMatch = str.match(/^(\+?\d+)\s*\/\s*(\d+)$/);
    if (!fracMatch) {
      return { ok: false, error: `Invalid fraction "${str}". Use a positive ratio like 1/3 or 5/2.` };
    }
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
      return { ok: false, error: `Division by zero in "${str}".` };
    }
    if (num <= 0 || den <= 0) {
      return { ok: false, error: `AHP judgments must be strictly positive (got "${str}").` };
    }
    const value = num / den;
    if (!Number.isFinite(value) || value <= 0) {
      return { ok: false, error: `Value "${str}" is out of valid range.` };
    }
    const d = gcd(num, den);
    const rn = num / d;
    const rd = den / d;
    const display = rd === 1 ? String(rn) : `${rn}/${rd}`;
    return { ok: true, value, display };
  }

  // Reject negative signs or malformed strings
  if (!/^\+?(?:\d+(?:\.\d+)?|\.\d+)$/.test(str)) {
    return { ok: false, error: `Invalid judgment "${str}". Enter a positive number or fraction (e.g. 1–9 or 1/3).` };
  }

  const value = Number(str);
  if (!Number.isFinite(value) || value <= 0) {
    return { ok: false, error: `AHP judgments must be strictly greater than 0 (got "${str}").` };
  }

  return { ok: true, value, display: formatCleanDecimal(value, 4) };
}

/**
 * Format the reciprocal display string (1 / raw) for lower-triangle matrix cells.
 */
export function formatReciprocalDisplay(raw) {
  const parsed = parsePositiveAhpValue(raw);
  if (!parsed.ok) return '—';

  const str = String(raw).trim();
  if (str.includes('/')) {
    const m = str.match(/^\+?(\d+)\s*\/\s*(\d+)$/);
    if (m) {
      const num = Number(m[1]);
      const den = Number(m[2]);
      if (num > 0 && den > 0) {
        const d = gcd(den, num);
        const rn = den / d;
        const rd = num / d;
        return rd === 1 ? String(rn) : `${rn}/${rd}`;
      }
    }
  }

  const val = parsed.value;
  if (Math.abs(val - 1) < 1e-12) return '1';
  const nearestInt = Math.round(val);
  if (nearestInt > 1 && Math.abs(val - nearestInt) < 1e-10) {
    return `1/${nearestInt}`;
  }
  const inv = 1 / val;
  const invNearestInt = Math.round(inv);
  if (invNearestInt >= 1 && Math.abs(inv - invNearestInt) < 1e-10) {
    return String(invNearestInt);
  }
  return formatCleanDecimal(inv, 4);
}

/**
 * Build a full reciprocal matrix from an upper-triangle matrix (or full matrix).
 */
export function normalizeUpperMatrix(n, upperMatrix) {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      if (i === j) return '1';
      if (i < j) {
        const raw = upperMatrix?.[i]?.[j];
        return raw !== undefined && raw !== null ? String(raw) : '1';
      }
      return '';
    })
  );
}

/**
 * Analyze a single pairwise comparison matrix (n x n).
 */
export function analyzePairwiseMatrix(labels, upperMatrix, contextName = 'Criteria Matrix') {
  if (!Array.isArray(labels) || labels.length < 2) {
    return { error: `${contextName}: At least 2 items are required.` };
  }

  const n = labels.length;
  const cleanLabels = labels.map((l, idx) => String(l || '').trim() || `Item ${idx + 1}`);
  const matrix = Array.from({ length: n }, () => new Array(n).fill(1));
  const displayMatrix = Array.from({ length: n }, () => new Array(n).fill('1'));

  for (let i = 0; i < n; i++) {
    matrix[i][i] = 1;
    displayMatrix[i][i] = '1';
    for (let j = i + 1; j < n; j++) {
      const raw = upperMatrix?.[i]?.[j];
      const parsed = parsePositiveAhpValue(raw);
      if (!parsed.ok) {
        return {
          error: `${contextName} (${cleanLabels[i]} vs. ${cleanLabels[j]}): ${parsed.error}`,
        };
      }
      matrix[i][j] = parsed.value;
      matrix[j][i] = 1 / parsed.value;
      displayMatrix[i][j] = parsed.display;
      displayMatrix[j][i] = formatReciprocalDisplay(raw);
    }
  }

  // Step 1: Column sums
  const colSums = new Array(n).fill(0);
  for (let j = 0; j < n; j++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += matrix[i][j];
    colSums[j] = sum;
  }

  // Step 2: Normalized matrix N
  const normalizedMatrix = matrix.map((row) =>
    row.map((val, j) => (colSums[j] > 0 ? val / colSums[j] : 0))
  );

  // Step 3: Priority vector w (row averages) & Geometric mean check
  const weights = normalizedMatrix.map(
    (row) => row.reduce((acc, v) => acc + v, 0) / n
  );

  const geoRaw = matrix.map((row) => {
    let logSum = 0;
    for (let j = 0; j < n; j++) logSum += Math.log(row[j]);
    return Math.exp(logSum / n);
  });
  const geoTotal = geoRaw.reduce((acc, v) => acc + v, 0);
  const geoWeights = geoRaw.map((v) => (geoTotal > 0 ? v / geoTotal : 1 / n));

  // Step 4: Weighted sum vector Aw, consistency vector (Aw)_i / w_i, λ_max, CI, RI, CR
  const weightedSum = matrix.map((row) =>
    row.reduce((acc, aij, j) => acc + aij * weights[j], 0)
  );
  const consistencyVector = weightedSum.map((aw, i) =>
    weights[i] > 1e-12 ? aw / weights[i] : n
  );
  const lambdaMax =
    consistencyVector.reduce((acc, v) => acc + v, 0) / n;

  const ci = n <= 1 ? 0 : Math.max(0, (lambdaMax - n) / (n - 1));
  const ri = SAATY_RI_TABLE[n] ?? 1.49;
  const cr = n <= 2 || ri === 0 ? 0 : ci / ri;
  const isConsistent = n <= 2 || cr < 0.10;

  const ranked = cleanLabels
    .map((label, index) => ({
      index,
      label,
      weight: weights[index],
      geoWeight: geoWeights[index],
      pct: weights[index] * 100,
    }))
    .sort((a, b) => b.weight - a.weight)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  return {
    contextName,
    n,
    labels: cleanLabels,
    matrix,
    displayMatrix,
    colSums,
    normalizedMatrix,
    weights,
    geoWeights,
    weightedSum,
    consistencyVector,
    lambdaMax,
    ci,
    ri,
    cr,
    isConsistent,
    ranked,
  };
}

/**
 * Full AHP Solver returning structured steps for OR2ResultsShell.
 */
export function solveAhp(payload) {
  const scope = payload?.scope === 'FULL_HIERARCHY' ? 'FULL_HIERARCHY' : 'CRITERIA_ONLY';
  const goal = String(payload?.goal || '').trim() || 'AHP Multi-Criteria Decision';
  const criteria = Array.isArray(payload?.criteria) ? payload.criteria : [];
  const alternatives = Array.isArray(payload?.alternatives) ? payload.alternatives : [];

  if (criteria.length < 2) {
    return { error: 'AHP requires at least 2 criteria.' };
  }
  if (scope === 'CRITERIA_ONLY' && criteria.length > 8) {
    return { error: 'Criteria Weights Only mode supports 2 to 8 criteria.' };
  }
  if (scope === 'FULL_HIERARCHY' && criteria.length > 6) {
    return { error: 'Full Hierarchy mode supports 2 to 6 criteria.' };
  }

  const criteriaLabels = criteria.map((c, i) => String(c || '').trim() || `C${i + 1}`);
  const criteriaResult = analyzePairwiseMatrix(
    criteriaLabels,
    payload?.criteriaMatrix,
    'Criteria Pairwise Matrix'
  );
  if (criteriaResult.error) return criteriaResult;

  if (scope === 'CRITERIA_ONLY') {
    const topCriterion = criteriaResult.ranked[0];
    const steps = [
      {
        type: 'GIVEN',
        title: 'GIVEN — PAIRWISE COMPARISON MATRIX (A)',
        description: `Goal: ${goal} · ${criteriaLabels.length} criteria using Saaty 1–9 scale with automatic reciprocals a_ji = 1 / a_ij.`,
        scope,
        goal,
        criteriaAnalysis: criteriaResult,
        alternativeAnalyses: [],
      },
      {
        type: 'CRITERIA_NORMALIZATION',
        title: 'STEP 1 — COLUMN NORMALIZATION & PRIORITY VECTOR (w)',
        description: 'Divide each entry a_ij by its column sum to obtain normalized matrix N, then average each row to get w_i (checked against geometric mean).',
        analysis: criteriaResult,
      },
      {
        type: 'CRITERIA_CONSISTENCY',
        title: 'STEP 2 — CONSISTENCY CHECK (λ_max, CI, RI, CR)',
        description: 'Compute weighted sum Aw, consistency ratio vector (Aw)_i / w_i, principal eigenvalue λ_max, CI = (λ_max − n)/(n − 1), and CR = CI / RI.',
        analysis: criteriaResult,
      },
      {
        type: 'FINAL_WEIGHTS',
        title: 'FINAL ANSWER — RANKED CRITERIA PRIORITY WEIGHTS',
        description: `Top criterion: ${topCriterion.label} (${(topCriterion.weight * 100).toFixed(2)}%) · ${criteriaResult.isConsistent ? 'Judgments are consistent (CR < 0.10).' : 'Inconsistent judgments (CR ≥ 0.10) — revise comparisons.'}`,
        analysis: criteriaResult,
        optimalCriterion: topCriterion,
        allConsistent: criteriaResult.isConsistent,
      },
    ];

    return {
      scope,
      goal,
      criteriaLabels,
      criteriaAnalysis: criteriaResult,
      alternativeLabels: [],
      alternativeAnalyses: [],
      allConsistent: criteriaResult.isConsistent,
      optimalLabel: topCriterion.label,
      optimalScore: topCriterion.weight,
      primaryRecommendation: `${topCriterion.label} (${(topCriterion.weight * 100).toFixed(2)}%)`,
      steps,
    };
  }

  // FULL_HIERARCHY mode
  if (alternatives.length < 2 || alternatives.length > 6) {
    return { error: 'Full Hierarchy mode requires 2 to 6 alternatives.' };
  }

  const alternativeLabels = alternatives.map((a, i) => String(a || '').trim() || `Alt ${i + 1}`);
  const altMatrices = Array.isArray(payload?.alternativeMatrices) ? payload.alternativeMatrices : [];
  const alternativeAnalyses = [];

  for (let c = 0; c < criteriaLabels.length; c++) {
    const res = analyzePairwiseMatrix(
      alternativeLabels,
      altMatrices[c],
      `Alternatives under "${criteriaLabels[c]}"`
    );
    if (res.error) return res;
    alternativeAnalyses.push({
      criterionIndex: c,
      criterionLabel: criteriaLabels[c],
      criterionWeight: criteriaResult.weights[c],
      ...res,
    });
  }

  // Global synthesis: S_a = Σ_c w_c * p_{a,c}
  const synthesisRows = alternativeLabels.map((altLabel, aIdx) => {
    const localWeights = alternativeAnalyses.map((aa) => aa.weights[aIdx]);
    const contributions = localWeights.map((p, cIdx) => p * criteriaResult.weights[cIdx]);
    const globalScore = contributions.reduce((acc, v) => acc + v, 0);
    return {
      index: aIdx,
      label: altLabel,
      localWeights,
      contributions,
      globalScore,
      pct: globalScore * 100,
    };
  });

  const finalRanking = [...synthesisRows]
    .sort((a, b) => b.globalScore - a.globalScore)
    .map((row, idx) => ({ ...row, rank: idx + 1 }));

  const optimalAlternative = finalRanking[0];
  const inconsistentMatrices = [
    ...(criteriaResult.isConsistent ? [] : [`Criteria (${criteriaResult.cr.toFixed(4)})`]),
    ...alternativeAnalyses
      .filter((aa) => !aa.isConsistent)
      .map((aa) => `${aa.criterionLabel} (${aa.cr.toFixed(4)})`),
  ];
  const allConsistent = inconsistentMatrices.length === 0;

  const steps = [
    {
      type: 'GIVEN',
      title: 'GIVEN — HIERARCHY & PAIRWISE MATRICES',
      description: `Goal: ${goal} · ${criteriaLabels.length} criteria × ${alternativeLabels.length} alternatives (Full 3-Level AHP Hierarchy).`,
      scope,
      goal,
      criteriaAnalysis: criteriaResult,
      alternativeAnalyses,
    },
    {
      type: 'CRITERIA_NORMALIZATION',
      title: 'STEP 1 — CRITERIA NORMALIZATION & PRIORITY VECTOR (w)',
      description: 'Normalize criteria pairwise matrix A by column sums and average rows to obtain criteria weights w_i.',
      analysis: criteriaResult,
    },
    {
      type: 'CRITERIA_CONSISTENCY',
      title: 'STEP 2 — CRITERIA CONSISTENCY CHECK (λ_max, CI, RI, CR)',
      description: 'Verify transitivity of criteria comparisons using CR = CI / RI against Saaty threshold 0.10.',
      analysis: criteriaResult,
    },
    {
      type: 'ALT_MATRICES',
      title: 'STEP 3 — ALTERNATIVE LOCAL PRIORITIES & CONSISTENCY',
      description: 'Derive local alternative priority vectors p_ij and CR for each criterion matrix.',
      criteriaLabels,
      alternativeLabels,
      alternativeAnalyses,
    },
    {
      type: 'SYNTHESIS',
      title: 'FINAL ANSWER — HIERARCHY SYNTHESIS (S = P · w)',
      description: `Optimal choice: ${optimalAlternative.label} (${(optimalAlternative.globalScore * 100).toFixed(2)}%) · ${allConsistent ? 'All matrices consistent (CR < 0.10).' : `Review inconsistency in: ${inconsistentMatrices.join(', ')}.`}`,
      criteriaLabels,
      criteriaWeights: criteriaResult.weights,
      criteriaResult,
      alternativeAnalyses,
      synthesisRows,
      finalRanking,
      optimalAlternative,
      allConsistent,
      inconsistentMatrices,
    },
  ];

  return {
    scope,
    goal,
    criteriaLabels,
    criteriaAnalysis: criteriaResult,
    alternativeLabels,
    alternativeAnalyses,
    synthesisRows,
    finalRanking,
    optimalAlternative,
    allConsistent,
    inconsistentMatrices,
    optimalLabel: optimalAlternative.label,
    optimalScore: optimalAlternative.globalScore,
    primaryRecommendation: `${optimalAlternative.label} (${(optimalAlternative.globalScore * 100).toFixed(2)}%)`,
    steps,
  };
}

export const AHP_PRESETS = [
  {
    id: 'supplier_selection',
    label: 'Supplier Selection (Full Hierarchy)',
    scope: 'FULL_HIERARCHY',
    goal: 'Select Optimal Raw Material Supplier',
    criteria: ['Quality', 'Unit Cost', 'Lead Time', 'Reliability'],
    criteriaMatrix: [
      ['1', '3', '5', '3'],
      ['', '1', '3', '1'],
      ['', '', '1', '1/3'],
      ['', '', '', '1'],
    ],
    alternatives: ['Supplier A', 'Supplier B', 'Supplier C'],
    alternativeMatrices: [
      // Quality
      [
        ['1', '3', '5'],
        ['', '1', '3'],
        ['', '', '1'],
      ],
      // Unit Cost
      [
        ['1', '1/3', '1/5'],
        ['', '1', '1/2'],
        ['', '', '1'],
      ],
      // Lead Time
      [
        ['1', '2', '4'],
        ['', '1', '3'],
        ['', '', '1'],
      ],
      // Reliability
      [
        ['1', '1', '3'],
        ['', '1', '3'],
        ['', '', '1'],
      ],
    ],
  },
  {
    id: 'facility_site',
    label: 'Facility Site Selection (Full Hierarchy)',
    scope: 'FULL_HIERARCHY',
    goal: 'Select Regional Distribution Center Site',
    criteria: ['Logistics Cost', 'Labor Access', 'Expansion Space'],
    criteriaMatrix: [
      ['1', '3', '5'],
      ['', '1', '2'],
      ['', '', '1'],
    ],
    alternatives: ['North Hub', 'Central Park', 'Port Zone'],
    alternativeMatrices: [
      // Logistics Cost
      [
        ['1', '1/3', '2'],
        ['', '1', '5'],
        ['', '', '1'],
      ],
      // Labor Access
      [
        ['1', '2', '4'],
        ['', '1', '2'],
        ['', '', '1'],
      ],
      // Expansion Space
      [
        ['1', '3', '1/2'],
        ['', '1', '1/5'],
        ['', '', '1'],
      ],
    ],
  },
  {
    id: 'criteria_weights_om',
    label: 'Equipment Criteria Weights Only',
    scope: 'CRITERIA_ONLY',
    goal: 'Prioritize CNC Machine Evaluation Criteria',
    criteria: ['Precision', 'Throughput', 'Capital Cost', 'Energy Use', 'Maintenance'],
    criteriaMatrix: [
      ['1', '2', '3', '5', '4'],
      ['', '1', '2', '4', '3'],
      ['', '', '1', '3', '2'],
      ['', '', '', '1', '1/2'],
      ['', '', '', '', '1'],
    ],
    alternatives: ['Model X', 'Model Y', 'Model Z'],
    alternativeMatrices: [],
  },
];

function nearestSaatyString(ratio) {
  const candidates = [
    { val: 9, str: '9' },
    { val: 8, str: '8' },
    { val: 7, str: '7' },
    { val: 6, str: '6' },
    { val: 5, str: '5' },
    { val: 4, str: '4' },
    { val: 3, str: '3' },
    { val: 2, str: '2' },
    { val: 1, str: '1' },
    { val: 1 / 2, str: '1/2' },
    { val: 1 / 3, str: '1/3' },
    { val: 1 / 4, str: '1/4' },
    { val: 1 / 5, str: '1/5' },
    { val: 1 / 6, str: '1/6' },
    { val: 1 / 7, str: '1/7' },
    { val: 1 / 8, str: '1/8' },
    { val: 1 / 9, str: '1/9' },
  ];
  let best = candidates[8];
  let bestErr = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const err = Math.abs(Math.log(ratio / candidates[i].val));
    if (err < bestErr) {
      bestErr = err;
      best = candidates[i];
    }
  }
  return best.str;
}

function generateConsistentUpperMatrix(n) {
  const latent = Array.from({ length: n }, () => 0.4 + Math.random() * 2.6);
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      if (i === j) return '1';
      if (i > j) return '';
      const jitter = 0.88 + Math.random() * 0.24;
      return nearestSaatyString((latent[i] / latent[j]) * jitter);
    })
  );
}

/**
 * Generate a randomized, consistency-biased AHP problem.
 */
export function generateRandomAhpProblem(scope = 'FULL_HIERARCHY') {
  const isFull = scope === 'FULL_HIERARCHY';
  const numCrit = isFull ? 3 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 3);
  const critPool = ['Quality', 'Cost', 'Lead Time', 'Reliability', 'Flexibility', 'Sustainability', 'Safety'];
  const criteria = critPool.slice(0, numCrit);
  const criteriaMatrix = generateConsistentUpperMatrix(numCrit);

  const numAlt = isFull ? 3 + Math.floor(Math.random() * 2) : 3;
  const alternatives = Array.from({ length: numAlt }, (_, i) => `Option ${String.fromCharCode(65 + i)}`);
  const alternativeMatrices = isFull
    ? Array.from({ length: numCrit }, () => generateConsistentUpperMatrix(numAlt))
    : [];

  return {
    scope: isFull ? 'FULL_HIERARCHY' : 'CRITERIA_ONLY',
    goal: isFull ? 'Random Multi-Criteria Selection' : 'Random Criteria Priority Study',
    criteria,
    criteriaMatrix,
    alternatives,
    alternativeMatrices,
  };
}
