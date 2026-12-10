/**
 * dailyChallengesService.js
 * Manages seeded daily challenges, strict date boundaries (August 2026 -> Today),
 * and order-invariant solver lockout enforcement for all 4 tracks:
 * 1. DAILY LP (Continuous Linear Programming)
 * 2. DAILY IP (Integer Programming)
 * 3. DAILY SA (Strictly LP Models with verified primal models & optimal simplex tableaus)
 * 4. DAILY SP (Rotates daily across the 5 Special LP Models:
 *              Transportation, Assignment, Shortest Route, Network Flow, Project Scheduling)
 */

import {
  solveTransportation,
  solveAssignment,
  solveShortestPath,
  solveNetworkFlow,
  solveScheduling,
} from './specialSolversEngine';

import {
  OR2_CHALLENGE_KEYS,
  getOR2ChallengeModelForDate,
  matchesOR2ModelForDateAndTrack,
  checkMatchesOR2CurrentDailyProblem,
} from './or2DailyChallengesService';
import {
  OM_CHALLENGE_KEYS,
  getOMChallengeModelForDate,
  matchesOMModelForDateAndTrack,
  checkMatchesOMCurrentDailyProblem,
} from './omDailyChallengesService';

export const CHALLENGE_KEYS = {
  LP: 'op_challenge_lp_solved',
  IP: 'op_challenge_ip_solved',
  SA: 'op_challenge_sa_solved',
  SP: 'op_challenge_sp_solved',
  ...OR2_CHALLENGE_KEYS,
  ...OM_CHALLENGE_KEYS,
};

export const APP_LAUNCH_YEAR = 2026;
export const APP_LAUNCH_MONTH = 7; // August (0-indexed)
const APP_LAUNCH_DATE_KEY = '2026-08-01';

// Formats YYYY-MM-DD for any local Date
export function getDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidDateKeyFormat(dateKey) {
  return typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey);
}

/**
 * Parses a YYYY-MM-DD key safely into a local Date at midnight.
 */
function parseDateKey(dateKey) {
  if (!isValidDateKeyFormat(dateKey)) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

/**
 * Formats YYYY-MM-DD into a readable uppercase date label (e.g., "DECEMBER 8, 2026").
 */
export function formatDateKeyLabel(dateKey) {
  const dt = parseDateKey(dateKey) || new Date();
  return dt
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    .toUpperCase();
}

/**
 * Checks if a given dateKey is today's active daily challenge date.
 */
export function isCurrentDailyDate(dateKey) {
  if (!isValidDateKeyFormat(dateKey)) return false;
  return dateKey === getDayKey();
}

/**
 * Checks if a given dateKey is strictly in the future (> today).
 */
export function isFutureDailyDate(dateKey) {
  if (!isValidDateKeyFormat(dateKey)) return false;
  return dateKey > getDayKey();
}

/**
 * Checks if a given dateKey is strictly before August 1, 2026.
 */
export function isBeforeAppLaunch(dateKey) {
  if (!isValidDateKeyFormat(dateKey)) return true;
  return dateKey < APP_LAUNCH_DATE_KEY;
}

/**
 * Checks if a given dateKey is a valid archived past date (>= 2026-08-01 and < today).
 */
export function isPastDailyDate(dateKey) {
  if (!isValidDateKeyFormat(dateKey)) return false;
  return dateKey >= APP_LAUNCH_DATE_KEY && dateKey < getDayKey();
}

/**
 * Checks if a given dateKey is selectable/accessible (>= 2026-08-01 and <= today).
 */
export function isAccessibleChallengeDate(dateKey) {
  if (!isValidDateKeyFormat(dateKey)) return false;
  return dateKey >= APP_LAUNCH_DATE_KEY && dateKey <= getDayKey();
}

/**
 * Clamps any candidate dateKey into the valid accessible range [2026-08-01, today].
 * Falls back to today if invalid or out of bounds.
 */
export function clampChallengeDateKey(dateKey) {
  const today = getDayKey();
  if (!isValidDateKeyFormat(dateKey) || !parseDateKey(dateKey)) {
    return today;
  }
  if (dateKey < APP_LAUNCH_DATE_KEY || dateKey > today) {
    return today;
  }
  return dateKey;
}

// Pseudo-random deterministic hash from date string
function getDateHash(dateStr) {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash << 5) - hash + dateStr.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/* =========================================================================
   1. DAILY LP MODEL
   ========================================================================= */
const LP_POOL = [
  {
    type: 'LP',
    title: 'DAILY LINEAR PROGRAMMING',
    objective: 'MAXIMIZE Z = 5X₁ + 4X₂',
    rawObjective: [5, 4],
    isMax: true,
    numVars: 2,
    constraints: [
      { text: '5X₁ + 26X₂ ≤ 5', coefficients: [5, 26], relation: '<=', rhs: 5 },
      { text: '8X₁ + 7X₂ ≤ 4', coefficients: [8, 7], relation: '<=', rhs: 4 },
    ],
    nonNegativity: 'X₁, X₂ ≥ 0',
  },
  {
    type: 'LP',
    title: 'DAILY LINEAR PROGRAMMING',
    objective: 'MAXIMIZE Z = 3X₁ + 5X₂',
    rawObjective: [3, 5],
    isMax: true,
    numVars: 2,
    constraints: [
      { text: 'X₁ ≤ 4', coefficients: [1, 0], relation: '<=', rhs: 4 },
      { text: '2X₂ ≤ 12', coefficients: [0, 2], relation: '<=', rhs: 12 },
      { text: '3X₁ + 2X₂ ≤ 18', coefficients: [3, 2], relation: '<=', rhs: 18 },
    ],
    nonNegativity: 'X₁, X₂ ≥ 0',
  },
  {
    type: 'LP',
    title: 'DAILY LINEAR PROGRAMMING',
    objective: 'MAXIMIZE Z = 40X₁ + 30X₂',
    rawObjective: [40, 30],
    isMax: true,
    numVars: 2,
    constraints: [
      { text: 'X₁ + X₂ ≤ 12', coefficients: [1, 1], relation: '<=', rhs: 12 },
      { text: '2X₁ + X₂ ≤ 16', coefficients: [2, 1], relation: '<=', rhs: 16 },
    ],
    nonNegativity: 'X₁, X₂ ≥ 0',
  },
  {
    type: 'LP',
    title: 'DAILY LINEAR PROGRAMMING',
    objective: 'MINIMIZE Z = 2X₁ + 3X₂',
    rawObjective: [2, 3],
    isMax: false,
    numVars: 2,
    constraints: [
      { text: 'X₁ + X₂ ≥ 5', coefficients: [1, 1], relation: '>=', rhs: 5 },
      { text: 'X₁ + 2X₂ ≥ 6', coefficients: [1, 2], relation: '>=', rhs: 6 },
    ],
    nonNegativity: 'X₁, X₂ ≥ 0',
  },
  {
    type: 'LP',
    title: 'DAILY LINEAR PROGRAMMING',
    objective: 'MAXIMIZE Z = 6X₁ + 5X₂',
    rawObjective: [6, 5],
    isMax: true,
    numVars: 2,
    constraints: [
      { text: 'X₁ + X₂ ≤ 5', coefficients: [1, 1], relation: '<=', rhs: 5 },
      { text: '3X₁ + 2X₂ ≤ 12', coefficients: [3, 2], relation: '<=', rhs: 12 },
    ],
    nonNegativity: 'X₁, X₂ ≥ 0',
  },
];

export function getDailyLPModel(dateStr = getDayKey()) {
  const hash = getDateHash(dateStr);
  return LP_POOL[hash % LP_POOL.length];
}

/* =========================================================================
   2. DAILY IP MODEL
   ========================================================================= */
const IP_POOL = [
  {
    type: 'IP',
    title: 'DAILY INTEGER PROGRAMMING',
    objective: 'MINIMIZE Z = 6X₁ + 7X₂ + 8X₃',
    rawObjective: [6, 7, 8],
    isMax: false,
    numVars: 3,
    constraints: [
      { text: '4X₁ + 3X₂ ≥ 15', coefficients: [4, 3, 0], relation: '>=', rhs: 15 },
      { text: '9X₂ + 2X₃ ≥ 24', coefficients: [0, 9, 2], relation: '>=', rhs: 24 },
      { text: '7X₁ + 3X₃ ≥ 10', coefficients: [7, 0, 3], relation: '>=', rhs: 10 },
    ],
    nonNegativity: 'X₁, X₂, X₃ ≥ 0',
    integerConstraint: 'X₁, X₂, X₃ ∈ ℤ',
  },
  {
    type: 'IP',
    title: 'DAILY INTEGER PROGRAMMING',
    objective: 'MAXIMIZE Z = 8X₁ + 5X₂',
    rawObjective: [8, 5],
    isMax: true,
    numVars: 2,
    constraints: [
      { text: 'X₁ + X₂ ≤ 6', coefficients: [1, 1], relation: '<=', rhs: 6 },
      { text: '9X₁ + 5X₂ ≤ 45', coefficients: [9, 5], relation: '<=', rhs: 45 },
    ],
    nonNegativity: 'X₁, X₂ ≥ 0',
    integerConstraint: 'X₁, X₂ ∈ ℤ',
  },
  {
    type: 'IP',
    title: 'DAILY INTEGER PROGRAMMING',
    objective: 'MAXIMIZE Z = 7X₁ + 9X₂',
    rawObjective: [7, 9],
    isMax: true,
    numVars: 2,
    constraints: [
      { text: '2X₁ + X₂ ≤ 8', coefficients: [2, 1], relation: '<=', rhs: 8 },
      { text: '2X₁ + 3X₂ ≤ 12', coefficients: [2, 3], relation: '<=', rhs: 12 },
    ],
    nonNegativity: 'X₁, X₂ ≥ 0',
    integerConstraint: 'X₁, X₂ ∈ ℤ',
  },
  {
    type: 'IP',
    title: 'DAILY INTEGER PROGRAMMING',
    objective: 'MAXIMIZE Z = 11X₁ + 4X₂',
    rawObjective: [11, 4],
    isMax: true,
    numVars: 2,
    constraints: [
      { text: '-X₁ + 2X₂ ≤ 4', coefficients: [-1, 2], relation: '<=', rhs: 4 },
      { text: '5X₁ + 2X₂ ≤ 16', coefficients: [5, 2], relation: '<=', rhs: 16 },
      { text: '2X₁ - X₂ ≤ 4', coefficients: [2, -1], relation: '<=', rhs: 4 },
    ],
    nonNegativity: 'X₁, X₂ ≥ 0',
    integerConstraint: 'X₁, X₂ ∈ ℤ',
  },
];

export function getDailyIPModel(dateStr = getDayKey()) {
  const hash = getDateHash(dateStr);
  return IP_POOL[hash % IP_POOL.length];
}

/* =========================================================================
   3. DAILY SA MODEL (Strictly LP Models with verified exact primal formulations)
   ========================================================================= */
const SA_BASE_POOL = [
  {
    // Primal: MAX Z = 3X1 + 4X2 | X1 + 2X2 <= 8, X1 + X2 <= 6
    // B^-1 = [[-1, 2], [1, -1]], X1* = 4, X2* = 2, Z* = 20, y1* = 1, y2* = 2
    primalModel: {
      title: 'SENSITIVITY ANALYSIS',
      isMax: true,
      numVars: 2,
      rawObjective: [3, 4],
      constraints: [
        { coefficients: [1, 2], relation: '<=', rhs: 8 },
        { coefficients: [1, 1], relation: '<=', rhs: 6 },
      ],
    },
    tableau: {
      headers: ['BV', 'Z', 'X₁', 'X₂', 'S₁', 'S₂', 'RHS'],
      rows: [
        { bv: 'X₁', z: 0, x1: 1, x2: 0, s1: -1, s2: 2, rhs: 4 },
        { bv: 'X₂', z: 0, x1: 0, x2: 1, s1: 1, s2: -1, rhs: 2 },
        { bv: 'Z', z: 1, x1: 0, x2: 0, s1: 1, s2: 2, rhs: 20 },
      ],
      optimalZ: 20,
      x1Star: 4,
      x2Star: 2,
      shadowPriceC1: 1,
      shadowPriceC2: 2,
    },
  },
  {
    // Primal: MAX Z = 5X1 + 4X2 | 6X1 + 4X2 <= 24, X1 + 2X2 <= 6
    // B^-1 = [[1/4, -1/2], [-1/8, 3/4]], X1* = 3, X2* = 3/2, Z* = 21, y1* = 3/4, y2* = 1/2
    primalModel: {
      title: 'SENSITIVITY ANALYSIS',
      isMax: true,
      numVars: 2,
      rawObjective: [5, 4],
      constraints: [
        { coefficients: [6, 4], relation: '<=', rhs: 24 },
        { coefficients: [1, 2], relation: '<=', rhs: 6 },
      ],
    },
    tableau: {
      headers: ['BV', 'Z', 'X₁', 'X₂', 'S₁', 'S₂', 'RHS'],
      rows: [
        { bv: 'X₁', z: 0, x1: 1, x2: 0, s1: '1/4', s2: '-1/2', rhs: 3 },
        { bv: 'X₂', z: 0, x1: 0, x2: 1, s1: '-1/8', s2: '3/4', rhs: '3/2' },
        { bv: 'Z', z: 1, x1: 0, x2: 0, s1: '3/4', s2: '1/2', rhs: 21 },
      ],
      optimalZ: 21,
      x1Star: 3,
      x2Star: '3/2',
      shadowPriceC1: '3/4',
      shadowPriceC2: '1/2',
    },
  },
  {
    // Primal: MAX Z = 4X1 + 6X2 | X1 + X2 <= 5, X1 + 2X2 <= 8
    // B^-1 = [[2, -1], [-1, 1]], X1* = 2, X2* = 3, Z* = 26, y1* = 2, y2* = 2
    primalModel: {
      title: 'SENSITIVITY ANALYSIS',
      isMax: true,
      numVars: 2,
      rawObjective: [4, 6],
      constraints: [
        { coefficients: [1, 1], relation: '<=', rhs: 5 },
        { coefficients: [1, 2], relation: '<=', rhs: 8 },
      ],
    },
    tableau: {
      headers: ['BV', 'Z', 'X₁', 'X₂', 'S₁', 'S₂', 'RHS'],
      rows: [
        { bv: 'X₁', z: 0, x1: 1, x2: 0, s1: 2, s2: -1, rhs: 2 },
        { bv: 'X₂', z: 0, x1: 0, x2: 1, s1: -1, s2: 1, rhs: 3 },
        { bv: 'Z', z: 1, x1: 0, x2: 0, s1: 2, s2: 2, rhs: 26 },
      ],
      optimalZ: 26,
      x1Star: 2,
      x2Star: 3,
      shadowPriceC1: 2,
      shadowPriceC2: 2,
    },
  },
];

export function getDailySAModel(dateStr = getDayKey()) {
  const hash = getDateHash(dateStr);
  const base = SA_BASE_POOL[hash % SA_BASE_POOL.length];
  const { tableau, primalModel } = base;

  const questionPool = [
    {
      metric: 'SHADOW PRICE OF CONSTRAINT 1 (y₁*)',
      inputLabel: 'SP:',
      prompt: 'DETERMINE THE SHADOW PRICE OF CONSTRAINT 1',
      correctValue: tableau.shadowPriceC1,
      explanation: `In the final simplex tableau, the shadow price y₁* corresponds to the coefficient of Slack Variable S₁ in the objective Z row, which is ${tableau.shadowPriceC1}.`,
    },
    {
      metric: 'SHADOW PRICE OF CONSTRAINT 2 (y₂*)',
      inputLabel: 'SP:',
      prompt: 'DETERMINE THE SHADOW PRICE OF CONSTRAINT 2',
      correctValue: tableau.shadowPriceC2,
      explanation: `In the final simplex tableau, the shadow price y₂* corresponds to the coefficient of Slack Variable S₂ in the objective Z row, which is ${tableau.shadowPriceC2}.`,
    },
    {
      metric: 'OPTIMAL OBJECTIVE VALUE (Z*)',
      inputLabel: 'Z*:',
      prompt: 'DETERMINE THE OPTIMAL VALUE OF Z',
      correctValue: tableau.optimalZ,
      explanation: `From Row 3 (the Z row), the RHS value is ${tableau.optimalZ}. Hence Z* = ${tableau.optimalZ}.`,
    },
    {
      metric: 'VALUE OF BASIC VARIABLE X₁',
      inputLabel: 'X₁:',
      prompt: 'DETERMINE THE OPTIMAL ALLOCATION FOR X₁',
      correctValue: tableau.x1Star,
      explanation: `From Row 1 where BV is X₁, the RHS entry is ${tableau.x1Star}. Hence X₁* = ${tableau.x1Star}.`,
    },
    {
      metric: 'VALUE OF BASIC VARIABLE X₂',
      inputLabel: 'X₂:',
      prompt: 'DETERMINE THE OPTIMAL ALLOCATION FOR X₂',
      correctValue: tableau.x2Star,
      explanation: `From Row 2 where BV is X₂, the RHS entry is ${tableau.x2Star}. Hence X₂* = ${tableau.x2Star}.`,
    },
  ];

  const selected = questionPool[Math.floor(hash / SA_BASE_POOL.length) % questionPool.length];

  return {
    type: 'SA',
    title: 'DAILY SENSITIVITY ANALYSIS',
    primalModel,
    tableau,
    prompt: selected.prompt,
    inputLabel: selected.inputLabel,
    correctValue: selected.correctValue,
    explanation: selected.explanation,
    metric: selected.metric,
  };
}

/* =========================================================================
   4. DAILY SP MODEL (Rotates across the 5 Special LP Models)
   ========================================================================= */
export function getDailySPModel(dateStr = getDayKey()) {
  const hash = getDateHash(dateStr);
  const dayIndex = hash % 5;

  if (dayIndex === 0) {
    // Transportation Problem — solved to true optimality via Stepping Stone
    const costMatrix = [
      [9, 5, 6, 6],
      [4, 3, 9, 5],
      [5, 7, 8, 8],
    ];
    const supply = [40, 40, 100];
    const demand = [30, 60, 50, 40];

    const solved = solveTransportation({
      costMatrix,
      supply,
      demand,
      method: 'STEPPING STONE',
      isMax: false,
    });

    return {
      type: 'SP',
      subType: 'TRANSPORTATION',
      title: 'DAILY SPECIAL MODELS (TRANSPORTATION)',
      prompt: 'DETERMINE THE OPTIMAL MINIMUM TRANSPORTATION COST',
      inputLabel: 'Z:',
      tableType: 'TRANSPORTATION',
      method: 'STEPPING STONE',
      sources: ['Y₁', 'Y₂', 'Y₃'],
      dests: ['X₁', 'X₂', 'X₃', 'X₄'],
      costMatrix,
      supply,
      demand,
      correctValue: solved.totalCost,
      explanation: `Applying Vogel's Approximation and Stepping Stone optimality iterations yields optimal minimum cost Z* = ${solved.totalCost}.`,
    };
  } else if (dayIndex === 1) {
    // Assignment Problem
    const costMatrix = [
      [12, 10, 15],
      [16, 14, 11],
      [8, 9, 12],
    ];
    const solved = solveAssignment({ costMatrix, isMax: false });
    return {
      type: 'SP',
      subType: 'ASSIGNMENT',
      title: 'DAILY SPECIAL MODELS (ASSIGNMENT)',
      prompt: 'DETERMINE THE MINIMAL ASSIGNMENT COST',
      inputLabel: 'Z:',
      tableType: 'ASSIGNMENT',
      workers: ['Y₁', 'Y₂', 'Y₃'],
      tasks: ['X₁', 'X₂', 'X₃'],
      costMatrix,
      correctValue: solved.totalCost,
      explanation: `Applying the Hungarian Method with row & column reductions gives minimum matching cost Z* = ${solved.totalCost}.`,
    };
  } else if (dayIndex === 2) {
    // Shortest Path Problem
    const edges = [
      { from: 'A', to: 'B', weight: 4 },
      { from: 'A', to: 'C', weight: 2 },
      { from: 'C', to: 'B', weight: 1 },
      { from: 'B', to: 'D', weight: 5 },
      { from: 'C', to: 'D', weight: 8 },
    ];
    const solved = solveShortestPath({ edges, startNode: 'A', targetNode: 'D' });
    return {
      type: 'SP',
      subType: 'SHORTEST_PATH',
      title: 'DAILY SPECIAL MODELS (SHORTEST ROUTE)',
      prompt: 'DETERMINE THE SHORTEST DISTANCE FROM A TO D',
      inputLabel: 'DIST:',
      tableType: 'EDGES',
      startNode: 'A',
      targetNode: 'D',
      edges,
      correctValue: solved.totalDistance,
      explanation: `Dijkstra's algorithm discovers path ${solved.path.join(' → ')} with total shortest distance = ${solved.totalDistance}.`,
    };
  } else if (dayIndex === 3) {
    // Network Flow Problem
    const edges = [
      { from: 'S', to: 'A', capacity: 10 },
      { from: 'S', to: 'C', capacity: 10 },
      { from: 'A', to: 'B', capacity: 4 },
      { from: 'A', to: 'C', capacity: 2 },
      { from: 'A', to: 'D', capacity: 8 },
      { from: 'C', to: 'D', capacity: 9 },
      { from: 'B', to: 'T', capacity: 10 },
      { from: 'D', to: 'T', capacity: 10 },
    ];
    const solved = solveNetworkFlow({ edges, sourceNode: 'S', sinkNode: 'T' });
    return {
      type: 'SP',
      subType: 'NETWORK_FLOW',
      title: 'DAILY SPECIAL MODELS (NETWORK FLOW)',
      prompt: 'DETERMINE THE MAXIMUM FLOW CAPACITY FROM S TO T',
      inputLabel: 'FLOW:',
      tableType: 'CAPACITIES',
      sourceNode: 'S',
      sinkNode: 'T',
      edges,
      correctValue: solved.maxFlow,
      explanation: `Edmonds-Karp augmenting paths saturate bottleneck edges to establish max flow F* = ${solved.maxFlow}.`,
    };
  } else {
    // Project Scheduling PERT/CPM
    const tasks = [
      { task: 'A', predecessor: '-', optTime: 2, likelyTime: 4, pessTime: 6 },
      { task: 'B', predecessor: 'A', optTime: 3, likelyTime: 5, pessTime: 7 },
      { task: 'C', predecessor: 'A', optTime: 4, likelyTime: 6, pessTime: 8 },
      { task: 'D', predecessor: 'B, C', optTime: 2, likelyTime: 3, pessTime: 4 },
    ];
    const solved = solveScheduling({ tasks });
    return {
      type: 'SP',
      subType: 'SCHEDULING',
      title: 'DAILY SPECIAL MODELS (PROJECT SCHEDULING)',
      prompt: 'DETERMINE THE EXPECTED PROJECT DURATION',
      inputLabel: 'DUR:',
      tableType: 'TASKS',
      tasks,
      correctValue: solved.projectDuration,
      explanation: `Forward & backward pass through critical path ${solved.criticalPath.join(' → ')} gives expected duration T* = ${solved.projectDuration}.`,
    };
  }
}

export function getChallengeModelForDate(track = 'LP', dateStr = getDayKey()) {
  const norm = String(track).toUpperCase();
  if (norm.startsWith('OR2_')) {
    return getOR2ChallengeModelForDate(norm, dateStr);
  }
  if (norm.startsWith('OM_')) {
    return getOMChallengeModelForDate(norm, dateStr);
  }
  switch (norm) {
    case 'LP':
      return getDailyLPModel(dateStr);
    case 'IP':
      return getDailyIPModel(dateStr);
    case 'SA':
      return getDailySAModel(dateStr);
    case 'SP':
      return getDailySPModel(dateStr);
    default:
      return getDailyLPModel(dateStr);
  }
}

/* =========================================================================
   5. ORDER-INVARIANT & CROSS-SOLVER DAILY LOCKOUT ENGINE
   ========================================================================= */

const eqNum = (a, b) => {
  const na = Number(a);
  const nb = Number(b);
  return Number.isFinite(na) && Number.isFinite(nb) && Math.abs(na - nb) < 1e-5;
};

const normNumKey = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 'NaN';
  return (Math.abs(n) < 1e-9 ? 0 : n).toFixed(5);
};

const normRel = (rel) => {
  const r = String(rel || '<=').trim();
  if (r === '≤') return '<=';
  if (r === '≥') return '>=';
  return r;
};

function canonicalConstraintSignature(c) {
  const coeffs = Array.isArray(c?.coefficients) ? c.coefficients.map(normNumKey).join(',') : '';
  return `${coeffs}|${normRel(c?.relation)}|${normNumKey(c?.rhs)}`;
}

function matchesLinearProgram(candidate, target) {
  if (!candidate || !target) return false;
  const targetObj = target.rawObjective || target.objective;
  const candObj = candidate.objective || candidate.rawObjective;
  if (!Array.isArray(candObj) || !Array.isArray(targetObj)) return false;
  if (candObj.length !== targetObj.length) return false;

  const isMaxMatch =
    candidate.isMax === undefined ||
    target.isMax === undefined ||
    Boolean(candidate.isMax) === Boolean(target.isMax);
  if (!isMaxMatch) return false;

  const objMatch = candObj.every((v, i) => eqNum(v, targetObj[i]));
  if (!objMatch) return false;

  const candCons = candidate.constraints;
  const targetCons = target.constraints;
  if (!Array.isArray(candCons) || !Array.isArray(targetCons)) return false;
  if (candCons.length !== targetCons.length) return false;

  const sortedCand = candCons.map(canonicalConstraintSignature).sort();
  const sortedTarget = targetCons.map(canonicalConstraintSignature).sort();
  return sortedCand.every((sig, idx) => sig === sortedTarget[idx]);
}

function matchesTransportation(candidate, target) {
  if (!candidate || !target || target.tableType !== 'TRANSPORTATION') return false;
  const { costMatrix, supply, demand } = candidate;
  if (!Array.isArray(costMatrix) || !Array.isArray(supply) || !Array.isArray(demand)) return false;
  if (
    supply.length !== target.supply.length ||
    demand.length !== target.demand.length ||
    costMatrix.length !== target.costMatrix.length
  ) {
    return false;
  }
  const suppMatch = supply.every((v, i) => eqNum(v, target.supply[i]));
  const demMatch = demand.every((v, i) => eqNum(v, target.demand[i]));
  const matMatch = costMatrix.every(
    (row, r) =>
      Array.isArray(row) &&
      row.length === target.costMatrix[r].length &&
      row.every((val, c) => eqNum(val, target.costMatrix[r][c]))
  );
  return suppMatch && demMatch && matMatch;
}

function matchesAssignment(candidate, target) {
  if (!candidate || !target || target.tableType !== 'ASSIGNMENT') return false;
  const { costMatrix } = candidate;
  if (!Array.isArray(costMatrix) || costMatrix.length !== target.costMatrix.length) return false;
  return costMatrix.every(
    (row, r) =>
      Array.isArray(row) &&
      row.length === target.costMatrix[r].length &&
      row.every((val, c) => eqNum(val, target.costMatrix[r][c]))
  );
}

function canonicalPredList(predStr) {
  const s = String(predStr ?? '').trim().toUpperCase();
  if (!s || s === '-' || s === 'NONE' || s === '—') return '';
  return s
    .split(/[\s,]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .sort()
    .join(',');
}

function matchesShortestRoute(candidate, target) {
  if (!candidate || !target || target.tableType !== 'EDGES') return false;
  if (!Array.isArray(candidate.edges) || candidate.edges.length !== target.edges.length) return false;
  if (
    candidate.startNode &&
    target.startNode &&
    String(candidate.startNode).trim().toUpperCase() !== String(target.startNode).trim().toUpperCase()
  ) {
    return false;
  }
  if (
    candidate.targetNode &&
    target.targetNode &&
    String(candidate.targetNode).trim().toUpperCase() !== String(target.targetNode).trim().toUpperCase()
  ) {
    return false;
  }
  const sig = (e) =>
    `${String(e.from).trim().toUpperCase()}->${String(e.to).trim().toUpperCase()}|${normNumKey(e.weight)}`;
  const candSorted = candidate.edges.map(sig).sort();
  const targetSorted = target.edges.map(sig).sort();
  return candSorted.every((s, idx) => s === targetSorted[idx]);
}

function matchesNetworkFlow(candidate, target) {
  if (!candidate || !target || target.tableType !== 'CAPACITIES') return false;
  if (!Array.isArray(candidate.edges) || candidate.edges.length !== target.edges.length) return false;
  if (
    candidate.sourceNode &&
    target.sourceNode &&
    String(candidate.sourceNode).trim().toUpperCase() !== String(target.sourceNode).trim().toUpperCase()
  ) {
    return false;
  }
  if (
    candidate.sinkNode &&
    target.sinkNode &&
    String(candidate.sinkNode).trim().toUpperCase() !== String(target.sinkNode).trim().toUpperCase()
  ) {
    return false;
  }
  const sig = (e) =>
    `${String(e.from).trim().toUpperCase()}->${String(e.to).trim().toUpperCase()}|${normNumKey(e.capacity)}`;
  const candSorted = candidate.edges.map(sig).sort();
  const targetSorted = target.edges.map(sig).sort();
  return candSorted.every((s, idx) => s === targetSorted[idx]);
}

function matchesProjectScheduling(candidate, target) {
  if (!candidate || !target || target.tableType !== 'TASKS') return false;
  if (!Array.isArray(candidate.tasks) || candidate.tasks.length !== target.tasks.length) return false;
  const sig = (t) =>
    `${String(t.task).trim().toUpperCase()}|${canonicalPredList(t.predecessor)}|${normNumKey(t.optTime)}|${normNumKey(t.likelyTime)}|${normNumKey(t.pessTime)}`;
  const candSorted = candidate.tasks.map(sig).sort();
  const targetSorted = target.tasks.map(sig).sort();
  return candSorted.every((s, idx) => s === targetSorted[idx]);
}

const OR2_SOLVER_TRACKS = new Set(['DP', 'QT', 'MC', 'IC', 'DA', 'DT', 'GT', 'GP', 'NLP']);
const OM_SOLVER_TRACKS = new Set(['ST', 'FL', 'LY', 'FC', 'CB', 'LQ']);

function matchesModelForDateAndTrack(normTrack, candidateModel, dateKey) {
  if (OR2_SOLVER_TRACKS.has(normTrack)) {
    return matchesOR2ModelForDateAndTrack(normTrack, candidateModel, dateKey);
  }
  if (OM_SOLVER_TRACKS.has(normTrack)) {
    return matchesOMModelForDateAndTrack(normTrack, candidateModel, dateKey);
  }
  if (normTrack === 'LP') {
    return matchesLinearProgram(candidateModel, getDailyLPModel(dateKey));
  }
  if (normTrack === 'IP') {
    return matchesLinearProgram(candidateModel, getDailyIPModel(dateKey));
  }
  if (normTrack === 'SA' || normTrack === 'SENSITIVITY') {
    const saModel = getDailySAModel(dateKey);
    return matchesLinearProgram(candidateModel, saModel?.primalModel);
  }
  const spModel = getDailySPModel(dateKey);
  if (normTrack === 'TP') return matchesTransportation(candidateModel, spModel);
  if (normTrack === 'AS') return matchesAssignment(candidateModel, spModel);
  if (normTrack === 'SR') return matchesShortestRoute(candidateModel, spModel);
  if (normTrack === 'NF') return matchesNetworkFlow(candidateModel, spModel);
  if (normTrack === 'PS') return matchesProjectScheduling(candidateModel, spModel);
  return false;
}

/**
 * Checks if a candidate model formulation matches today's active Daily Challenge.
 * - Order-invariant across constraints, edges, and project activities.
 * - Cross-solver protected across LP, IP, and SA solvers.
 * - Verified past archive replays (options.verifiedArchiveDateKey < today & >= 2026-08-01)
 *   are permitted even if deterministic pools overlap today's problem, provided the submitted
 *   model still exactly matches that past archived challenge.
 */
export function checkMatchesCurrentDailyProblem(track, candidateModel, options = {}) {
  if (!candidateModel) return { isMatch: false };
  const todayKey = getDayKey();
  const normTrack = String(track || '').toUpperCase();

  // Verified past archive bypass (only if dateKey is strictly in [2026-08-01, yesterday]
  // AND the candidate still matches that archived problem)
  const archiveDateKey = options?.verifiedArchiveDateKey;
  if (archiveDateKey && isPastDailyDate(archiveDateKey)) {
    if (matchesModelForDateAndTrack(normTrack, candidateModel, archiveDateKey)) {
      return { isMatch: false, allowedAsArchive: true };
    }
  }

  // Cross-solver protection for LP, IP, and SA solvers
  if (normTrack === 'LP' || normTrack === 'IP' || normTrack === 'SA' || normTrack === 'SENSITIVITY') {
    const todayLP = getDailyLPModel(todayKey);
    if (matchesLinearProgram(candidateModel, todayLP)) {
      return {
        isMatch: true,
        track: 'DAILY LP',
        message:
          "CHALLENGE INTEGRITY LOCKOUT: This problem formulation matches today's active Daily LP Challenge. Current daily challenge problems are locked and cannot be processed in the general solvers. Please solve it directly in the Daily Challenge section.",
      };
    }

    const todayIP = getDailyIPModel(todayKey);
    if (matchesLinearProgram(candidateModel, todayIP)) {
      return {
        isMatch: true,
        track: 'DAILY IP',
        message:
          "CHALLENGE INTEGRITY LOCKOUT: This problem formulation matches today's active Daily IP Challenge. Current daily challenge problems are locked and cannot be processed in the general solvers. Please solve it directly in the Daily Challenge section.",
      };
    }

    const todaySA = getDailySAModel(todayKey);
    if (matchesLinearProgram(candidateModel, todaySA?.primalModel)) {
      return {
        isMatch: true,
        track: 'DAILY SA',
        message:
          "CHALLENGE INTEGRITY LOCKOUT: This problem formulation matches today's active Daily SA Challenge base model. Current daily challenge problems are locked from general solvers. Please solve it directly in the Daily Challenge section.",
      };
    }
  }

  // Special LP Models (TP, AS, SR, NF, PS)
  const todaySP = getDailySPModel(todayKey);
  if (todaySP) {
    if (normTrack === 'TP' && matchesTransportation(candidateModel, todaySP)) {
      return {
        isMatch: true,
        track: 'DAILY SP (TRANSPORTATION)',
        message:
          "CHALLENGE INTEGRITY LOCKOUT: This transportation matrix matches today's active Daily SP Challenge. Current daily problems cannot be solved via the general solver. Please solve it directly in the Daily Challenge section.",
      };
    }
    if (normTrack === 'AS' && matchesAssignment(candidateModel, todaySP)) {
      return {
        isMatch: true,
        track: 'DAILY SP (ASSIGNMENT)',
        message:
          "CHALLENGE INTEGRITY LOCKOUT: This assignment matrix matches today's active Daily SP Challenge. Current daily problems cannot be solved via the general solver. Please solve it directly in the Daily Challenge section.",
      };
    }
    if (normTrack === 'SR' && matchesShortestRoute(candidateModel, todaySP)) {
      return {
        isMatch: true,
        track: 'DAILY SP (SHORTEST ROUTE)',
        message:
          "CHALLENGE INTEGRITY LOCKOUT: This graph edge table matches today's active Daily SP Challenge. Current daily problems cannot be solved via the general solver. Please solve it directly in the Daily Challenge section.",
      };
    }
    if (normTrack === 'NF' && matchesNetworkFlow(candidateModel, todaySP)) {
      return {
        isMatch: true,
        track: 'DAILY SP (NETWORK FLOW)',
        message:
          "CHALLENGE INTEGRITY LOCKOUT: This network flow model matches today's active Daily SP Challenge. Current daily problems cannot be solved via the general solver. Please solve it directly in the Daily Challenge section.",
      };
    }
    if (normTrack === 'PS' && matchesProjectScheduling(candidateModel, todaySP)) {
      return {
        isMatch: true,
        track: 'DAILY SP (PERT/CPM)',
        message:
          "CHALLENGE INTEGRITY LOCKOUT: This project activity schedule matches today's active Daily SP Challenge. Current daily problems cannot be solved via the general solver. Please solve it directly in the Daily Challenge section.",
      };
    }
  }

  // OR II Solvers (DP, QT, MC, IC, DA, DT, GT, GP, NLP)
  if (OR2_SOLVER_TRACKS.has(normTrack)) {
    const or2Lock = checkMatchesOR2CurrentDailyProblem(normTrack, candidateModel, todayKey);
    if (or2Lock) return or2Lock;
  }

  // Operations Management Solvers (ST, FL, LY, FC, CB, LQ)
  if (OM_SOLVER_TRACKS.has(normTrack)) {
    const omLock = checkMatchesOMCurrentDailyProblem(normTrack, candidateModel, todayKey);
    if (omLock) return omLock;
  }

  return { isMatch: false };
}
