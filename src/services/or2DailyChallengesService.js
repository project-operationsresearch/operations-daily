/**
 * or2DailyChallengesService.js
 * Deterministic date-seeded OR II Daily Challenges (4 Tracks) & order-invariant solver lockout:
 * 1. OR2_DP — Dynamic Programming & Goal Programming
 * 2. OR2_ST — Queueing Theory & Markov Chains
 * 3. OR2_DG — Inventory Control, Decision Theory & Game Theory
 * 4. OR2_NL — Nonlinear / Parabolic Programming & Lagrange Multipliers
 */

import { solveKnapsackDP, solveStagecoachDP } from './or2/dynamicProgrammingEngine.js';
import { solveQueueing } from './or2/queueingEngine.js';
import { solveMarkovSteadyState, solveMarkovNStep } from './or2/markovChainEngine.js';
import { solveEOQ } from './or2/inventoryEngine.js';
import { solveDecisionAnalysis } from './or2/decisionAnalysisEngine.js';
import { solveGameTheory } from './or2/gameTheoryEngine.js';
import { solveGoalProgramming } from './or2/goalProgrammingEngine.js';
import { solveParabolic1D, solveParabolic2DKKT, solveLagrangeQuadratic } from './or2/nonlinearProgrammingEngine.js';

export const OR2_CHALLENGE_KEYS = {
  OR2_DP: 'op_challenge_or2_dp_solved',
  OR2_ST: 'op_challenge_or2_st_solved',
  OR2_DG: 'op_challenge_or2_dg_solved',
  OR2_NL: 'op_challenge_or2_nl_solved',
};

function getDateHash(dateStr) {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash << 5) - hash + dateStr.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/* ── Track 1: OR2_DP (Dynamic Programming & Goal Programming) ── */
export function getDailyOR2DPModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 3;

  if (variant === 0) {
    const solverModel = {
      method: 'KNAPSACK_01',
      capacity: '7',
      allowMultiple: false,
      items: [
        { name: 'Item A', weight: '2', value: '6' },
        { name: 'Item B', weight: '3', value: '10' },
        { name: 'Item C', weight: '4', value: '14' },
        { name: 'Item D', weight: '5', value: '15' },
      ],
    };
    const res = solveKnapsackDP(solverModel);
    return {
      type: 'OR2_DP',
      solverCode: 'DP',
      solverRoute: '/solver/or-2/dynamic-programming',
      subType: 'KNAPSACK_01',
      title: 'DAILY OPERATIONS RESEARCH II — DYNAMIC PROGRAMMING (0/1 KNAPSACK)',
      prompt: `DETERMINE THE OPTIMAL TOTAL KNAPSACK VALUE (CAPACITY W = ${solverModel.capacity})`,
      inputLabel: 'V*:',
      solverModel,
      correctValue: res.optimalValue,
      explanation: `Backward/tabulated 0/1 Knapsack recursion yields optimal value V* = ${res.optimalValue}.`,
    };
  }

  if (variant === 1) {
    const solverModel = {
      method: 'STAGECOACH',
      isMax: false,
      stages: [['A'], ['B', 'C'], ['D', 'E'], ['F']],
      edges: [
        { from: 'A', to: 'B', cost: '4' },
        { from: 'A', to: 'C', cost: '2' },
        { from: 'B', to: 'D', cost: '3' },
        { from: 'B', to: 'E', cost: '6' },
        { from: 'C', to: 'D', cost: '5' },
        { from: 'C', to: 'E', cost: '3' },
        { from: 'D', to: 'F', cost: '4' },
        { from: 'E', to: 'F', cost: '2' },
      ],
    };
    const res = solveStagecoachDP(solverModel);
    return {
      type: 'OR2_DP',
      solverCode: 'DP',
      solverRoute: '/solver/or-2/dynamic-programming',
      subType: 'STAGECOACH',
      title: 'DAILY OPERATIONS RESEARCH II — DYNAMIC PROGRAMMING (STAGECOACH)',
      prompt: 'DETERMINE THE MINIMUM TOTAL COST FROM STAGE 1 (A) TO STAGE 4 (F)',
      inputLabel: 'f₁*(A):',
      solverModel,
      correctValue: res.optimalValue,
      explanation: `Bellman backward recursion finds shortest stage path ${res.primaryPath.join(' → ')} with cost f₁*(A) = ${res.optimalValue}.`,
    };
  }

  const solverModel = {
    mode: 'WEIGHTED',
    numVars: 2,
    systemConstraints: [{ coefficients: ['1', '1'], relation: '<=', rhs: '10' }],
    goals: [
      { label: 'G1', coefficients: ['4', '3'], target: '40', direction: 'UNDER', priority: 1, weightMinus: '1', weightPlus: '0' },
      { label: 'G2', coefficients: ['1', '2'], target: '12', direction: 'OVER', priority: 2, weightMinus: '0', weightPlus: '2' },
    ],
  };
  const res = solveGoalProgramming(solverModel);
  return {
    type: 'OR2_DP',
    solverCode: 'GP',
    solverRoute: '/solver/or-2/goal-programming',
    subType: 'GOAL_PROGRAMMING',
    title: 'DAILY OPERATIONS RESEARCH II — WEIGHTED GOAL PROGRAMMING',
    prompt: 'DETERMINE THE MINIMUM WEIGHTED DEVIATION OBJECTIVE VALUE (Z*)',
    inputLabel: 'Z*:',
    solverModel,
    correctValue: res.finalDeviationZ,
    explanation: `Simplex Big-M goal optimization yields weighted deviation sum Z* = ${res.finalDeviationZ}.`,
  };
}

/* ── Track 2: OR2_ST (Queueing Theory & Markov Chains) ── */
export function getDailyOR2STModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 3;

  if (variant === 0) {
    const solverModel = {
      model: 'M/M/1',
      arrivalRate: '4',
      serviceRate: '6',
      servers: '1',
      capacity: null,
      serviceCost: '0',
      waitingCost: '0',
    };
    const res = solveQueueing(solverModel);
    return {
      type: 'OR2_ST',
      solverCode: 'QT',
      solverRoute: '/solver/or-2/queueing',
      subType: 'QUEUEING_MM1',
      title: 'DAILY OPERATIONS RESEARCH II — QUEUEING THEORY (M/M/1)',
      prompt: 'DETERMINE THE EXPECTED NUMBER OF CUSTOMERS IN THE SYSTEM (L_s)',
      inputLabel: 'L_s:',
      solverModel,
      correctValue: res.Ls,
      explanation: `With ρ = λ/μ = 4/6 = 2/3, Little's formula gives L_s = ρ/(1 - ρ) = ${res.Ls}.`,
    };
  }

  if (variant === 1) {
    const solverModel = {
      method: 'STEADY_STATE',
      states: ['S1', 'S2'],
      matrix: [
        ['3/4', '1/4'],
        ['1/2', '1/2'],
      ],
      steps: '2',
      initialDistribution: ['1', '0'],
    };
    const res = solveMarkovSteadyState(solverModel);
    return {
      type: 'OR2_ST',
      solverCode: 'MC',
      solverRoute: '/solver/or-2/markov-chains',
      subType: 'MARKOV_STEADY',
      title: 'DAILY OPERATIONS RESEARCH II — MARKOV CHAINS (STEADY-STATE)',
      prompt: 'DETERMINE THE LONG-RUN STEADY-STATE PROBABILITY OF STATE S₁ (π₁*)',
      inputLabel: 'π₁*:',
      solverModel,
      correctValue: res.steadyState[0],
      explanation: `Solving πP = π and π₁ + π₂ = 1 yields π₁* = ${res.steadyState[0]} and π₂* = ${res.steadyState[1]}.`,
    };
  }

  const solverModel = {
    method: 'N_STEP',
    states: ['S1', 'S2'],
    matrix: [
      ['0.7', '0.3'],
      ['0.4', '0.6'],
    ],
    steps: '2',
    initialDistribution: ['1', '0'],
  };
  const res = solveMarkovNStep(solverModel);
  return {
    type: 'OR2_ST',
    solverCode: 'MC',
    solverRoute: '/solver/or-2/markov-chains',
    subType: 'MARKOV_NSTEP',
    title: 'DAILY OPERATIONS RESEARCH II — MARKOV CHAINS (2-STEP P²)',
    prompt: 'DETERMINE THE 2-STEP TRANSITION PROBABILITY P²(S₁ → S₁)',
    inputLabel: 'P²₁₁:',
    solverModel,
    correctValue: res.finalMatrix[0][0],
    explanation: `Squaring transition matrix P yields P²(S₁ → S₁) = ${res.finalMatrix[0][0]}.`,
  };
}

/* ── Track 3: OR2_DG (Inventory Control, Decision Theory & Game Theory) ── */
export function getDailyOR2DGModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 3;

  if (variant === 0) {
    const solverModel = {
      method: 'EOQ',
      demand: '1800',
      setupCost: '64',
      holdingCost: '8',
      unitCost: '0',
      workingDays: '250',
      leadTime: '0',
    };
    const res = solveEOQ(solverModel);
    return {
      type: 'OR2_DG',
      solverCode: 'IC',
      solverRoute: '/solver/or-2/inventory',
      subType: 'INVENTORY_EOQ',
      title: 'DAILY OPERATIONS RESEARCH II — INVENTORY CONTROL (EOQ)',
      prompt: 'DETERMINE THE OPTIMAL ECONOMIC ORDER QUANTITY (Q*)',
      inputLabel: 'Q*:',
      solverModel,
      correctValue: res.qStar,
      explanation: `EOQ = √(2·D·K / h) = √(2·1800·64 / 8) = ${res.qStar}.`,
    };
  }

  if (variant === 1) {
    const solverModel = {
      isCost: false,
      alpha: '0.5',
      alternatives: ['A1', 'A2', 'A3'],
      states: ['S1', 'S2', 'S3'],
      probabilities: ['0.3', '0.5', '0.2'],
      payoffMatrix: [
        ['40', '80', '100'],
        ['20', '100', '140'],
        ['-10', '70', '200'],
      ],
    };
    const res = solveDecisionAnalysis(solverModel);
    return {
      type: 'OR2_DG',
      solverCode: 'DT',
      solverRoute: '/solver/or-2/decision-theory',
      subType: 'DECISION_EMV',
      title: 'DAILY OPERATIONS RESEARCH II — DECISION THEORY (EVPI)',
      prompt: 'DETERMINE THE EXPECTED VALUE OF PERFECT INFORMATION (EVPI)',
      inputLabel: 'EVPI:',
      solverModel,
      correctValue: res.riskSummary.evpi,
      explanation: `EVwPI = ${res.riskSummary.evwpi} and best EMV* = ${res.riskSummary.bestEmv.value}, so EVPI = ${res.riskSummary.evpi}.`,
    };
  }

  const solverModel = {
    rowLabels: ['A1', 'A2'],
    colLabels: ['B1', 'B2'],
    payoffMatrix: [
      ['6', '1'],
      ['2', '5'],
    ],
  };
  const res = solveGameTheory(solverModel);
  return {
    type: 'OR2_DG',
    solverCode: 'GT',
    solverRoute: '/solver/or-2/game-theory',
    subType: 'GAME_2X2',
    title: 'DAILY OPERATIONS RESEARCH II — GAME THEORY (ZERO-SUM VALUE)',
    prompt: 'DETERMINE THE OPTIMAL MIXED-STRATEGY GAME VALUE (v*)',
    inputLabel: 'v*:',
    solverModel,
    correctValue: res.gameValue,
    explanation: `Analytical 2×2 mixed-strategy equations give exact game value v* = ${res.gameValue}.`,
  };
}

/* ── Track 4: OR2_NL (Nonlinear & Parabolic Programming) ── */
export function getDailyOR2NLModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 3;
  // Secondary deterministic mixers derived from date hash
  const h1 = (hash >>> 3) ^ (hash * 2654435761 >>> 0);
  const h2 = (hash >>> 7) ^ (hash * 1597334677 >>> 0);
  const pick = (seed, min, max) => min + (Math.abs(seed) % (max - min + 1));

  if (variant === 0) {
    const aVal = -pick(h1, 1, 3);
    const bVal = pick(h2, 6, 16);
    const cVal = pick(hash + 11, 1, 9);
    const ub = pick(h1 + 5, 5, 8);
    const solverModel = {
      method: 'PARABOLIC_1D',
      isMax: true,
      a: String(aVal),
      b: String(bVal),
      c: String(cVal),
      lowerBound: '0',
      upperBound: String(ub),
    };
    const res = solveParabolic1D(solverModel);
    return {
      type: 'OR2_NL',
      solverCode: 'NLP',
      solverRoute: '/solver/or-2/nonlinear-programming',
      subType: 'PARABOLIC_1D',
      title: 'DAILY OPERATIONS RESEARCH II — 1D PARABOLIC OPTIMIZATION',
      prompt: `DETERMINE THE MAXIMUM OBJECTIVE VALUE f(x*) ON [0, ${ub}]`,
      inputLabel: 'f*:',
      solverModel,
      correctValue: res.optimalZ,
      explanation: `f'(x) = ${2 * aVal}x + ${bVal} = 0 gives x* = ${res.optimalX} and f(x*) = ${res.optimalZ}.`,
    };
  }

  if (variant === 1) {
    const aVal = -pick(h1, 1, 2);
    const bVal = -pick(h2, 1, 2);
    const dVal = pick(h1 + 17, 5, 12);
    const eVal = pick(h2 + 23, 6, 14);
    const kVal = pick(hash + 7, 0, 4);
    const pVal = pick(h1 + 3, 1, 2);
    const qVal = pick(h2 + 9, 1, 2);
    const rhsVal = pick(hash + 19, 4, 8);
    const solverModel = {
      method: 'PARABOLIC_2D_KKT',
      isMax: true,
      a: String(aVal),
      b: String(bVal),
      c: '0',
      d: String(dVal),
      e: String(eVal),
      k: String(kVal),
      nonNegative: true,
      constraints: [{ coefficients: [String(pVal), String(qVal)], relation: '<=', rhs: String(rhsVal) }],
    };
    const res = solveParabolic2DKKT(solverModel);
    return {
      type: 'OR2_NL',
      solverCode: 'NLP',
      solverRoute: '/solver/or-2/nonlinear-programming',
      subType: 'PARABOLIC_2D_KKT',
      title: 'DAILY OPERATIONS RESEARCH II — 2D PARABOLIC KKT PROGRAMMING',
      prompt: 'DETERMINE THE CONSTRAINED OPTIMAL OBJECTIVE VALUE f(x₁*, x₂*)',
      inputLabel: 'f*:',
      solverModel,
      correctValue: res.optimalZ,
      explanation: `KKT active-set evaluation finds (${res.optimalX1}, ${res.optimalX2}) with optimal value f* = ${res.optimalZ}.`,
    };
  }

  const aVal = pick(h1, 1, 2);
  const bVal = pick(h2, 1, 2);
  const pVal = pick(h1 + 13, 1, 2);
  const qVal = pick(h2 + 29, 1, 2);
  const rVal = pick(hash + 31, 6, 12);
  const solverModel = {
    method: 'LAGRANGE',
    isMax: false,
    a: String(aVal),
    b: String(bVal),
    c: '0',
    d: '0',
    e: '0',
    k: '0',
    p: String(pVal),
    q: String(qVal),
    r: String(rVal),
  };
  const res = solveLagrangeQuadratic(solverModel);
  const x1Term = aVal === 1 ? 'x₁²' : `${aVal}x₁²`;
  const x2Term = bVal === 1 ? 'x₂²' : `${bVal}x₂²`;
  const pTerm = pVal === 1 ? 'x₁' : `${pVal}x₁`;
  const qTerm = qVal === 1 ? 'x₂' : `${qVal}x₂`;
  return {
    type: 'OR2_NL',
    solverCode: 'NLP',
    solverRoute: '/solver/or-2/nonlinear-programming',
    subType: 'LAGRANGE',
    title: 'DAILY OPERATIONS RESEARCH II — LAGRANGE MULTIPLIERS',
    prompt: `MINIMIZE f(x₁,x₂) = ${x1Term} + ${x2Term} SUBJECT TO ${pTerm} + ${qTerm} = ${rVal} · FIND f*`,
    inputLabel: 'f*:',
    solverModel,
    correctValue: res.optimalZ,
    explanation: `Solving ∇L = 0 gives (${res.optimalX1}, ${res.optimalX2}) and minimum f* = ${res.optimalZ}.`,
  };
}

export function getOR2ChallengeModelForDate(track, dateStr) {
  switch (String(track).toUpperCase()) {
    case 'OR2_DP':
      return getDailyOR2DPModel(dateStr);
    case 'OR2_ST':
      return getDailyOR2STModel(dateStr);
    case 'OR2_DG':
      return getDailyOR2DGModel(dateStr);
    case 'OR2_NL':
      return getDailyOR2NLModel(dateStr);
    default:
      return null;
  }
}

/* ── Lockout Structural Matcher for OR II Solvers ── */
const eqNum = (a, b) => {
  const na = Number(a);
  const nb = Number(b);
  return Number.isFinite(na) && Number.isFinite(nb) && Math.abs(na - nb) < 1e-4;
};

const normMatrix = (mat) =>
  Array.isArray(mat) ? mat.map((r) => (Array.isArray(r) ? r.map((v) => String(v ?? '').trim()) : [])).join('|') : '';

function matchesOR2Challenge(normTrack, candidate, model) {
  if (!candidate || !model || candidate.solverCode !== undefined) {
    // ignore
  }
  const m = model.solverModel;
  if (!m) return false;

  if (normTrack === 'DP' && model.solverCode === 'DP') {
    if (candidate.method !== m.method) return false;
    if (m.method === 'KNAPSACK_01') {
      return (
        eqNum(candidate.capacity, m.capacity) &&
        Array.isArray(candidate.items) &&
        candidate.items.length === m.items.length &&
        candidate.items.every((it, i) => eqNum(it.weight, m.items[i].weight) && eqNum(it.value, m.items[i].value))
      );
    }
    if (m.method === 'STAGECOACH') {
      return (
        Array.isArray(candidate.edges) &&
        candidate.edges.length === m.edges.length &&
        candidate.edges.every((e, i) => String(e.from).toUpperCase() === m.edges[i].from && String(e.to).toUpperCase() === m.edges[i].to && eqNum(e.cost, m.edges[i].cost))
      );
    }
  }

  if (normTrack === 'GP' && model.solverCode === 'GP') {
    return (
      candidate.mode === m.mode &&
      Array.isArray(candidate.goals) &&
      candidate.goals.length === m.goals.length &&
      candidate.goals.every((g, i) => eqNum(g.target, m.goals[i].target) && g.direction === m.goals[i].direction)
    );
  }

  if (normTrack === 'QT' && model.solverCode === 'QT') {
    return (
      String(candidate.model).toUpperCase() === String(m.model).toUpperCase() &&
      eqNum(candidate.arrivalRate, m.arrivalRate) &&
      eqNum(candidate.serviceRate, m.serviceRate)
    );
  }

  if (normTrack === 'MC' && model.solverCode === 'MC') {
    return candidate.method === m.method && normMatrix(candidate.matrix) === normMatrix(m.matrix);
  }

  if (normTrack === 'IC' && model.solverCode === 'IC') {
    return (
      candidate.method === m.method &&
      eqNum(candidate.demand, m.demand) &&
      eqNum(candidate.setupCost, m.setupCost) &&
      eqNum(candidate.holdingCost, m.holdingCost)
    );
  }

  if ((normTrack === 'DT' || normTrack === 'DA') && (model.solverCode === 'DT' || model.solverCode === 'DA')) {
    return normMatrix(candidate.payoffMatrix) === normMatrix(m.payoffMatrix);
  }

  if (normTrack === 'GT' && model.solverCode === 'GT') {
    return normMatrix(candidate.payoffMatrix) === normMatrix(m.payoffMatrix);
  }

  if (normTrack === 'NLP' && model.solverCode === 'NLP') {
    if (candidate.method !== m.method) return false;
    if (Boolean(candidate.isMax) !== Boolean(m.isMax)) return false;

    const eqConstraints = (cA, cB) => {
      const aArr = Array.isArray(cA) ? cA : [];
      const bArr = Array.isArray(cB) ? cB : [];
      if (aArr.length !== bArr.length) return false;
      return aArr.every((rowA, idx) => {
        const rowB = bArr[idx];
        const coeffsA = Array.isArray(rowA?.coefficients) ? rowA.coefficients : [];
        const coeffsB = Array.isArray(rowB?.coefficients) ? rowB.coefficients : [];
        if (coeffsA.length !== coeffsB.length) return false;
        return (
          String(rowA?.relation || '<=').trim() === String(rowB?.relation || '<=').trim() &&
          eqNum(rowA?.rhs, rowB?.rhs) &&
          coeffsA.every((v, j) => eqNum(v, coeffsB[j]))
        );
      });
    };

    if (m.method === 'PARABOLIC_1D') {
      return (
        eqNum(candidate.a, m.a) &&
        eqNum(candidate.b, m.b) &&
        eqNum(candidate.c, m.c) &&
        eqNum(candidate.lowerBound, m.lowerBound) &&
        eqNum(candidate.upperBound, m.upperBound)
      );
    }

    if (m.method === 'PARABOLIC_2D_KKT') {
      return (
        eqNum(candidate.a, m.a) &&
        eqNum(candidate.b, m.b) &&
        eqNum(candidate.c, m.c) &&
        eqNum(candidate.d, m.d) &&
        eqNum(candidate.e, m.e) &&
        eqNum(candidate.k, m.k) &&
        Boolean(candidate.nonNegative) === Boolean(m.nonNegative) &&
        eqConstraints(candidate.constraints, m.constraints)
      );
    }

    if (m.method === 'LAGRANGE') {
      return (
        eqNum(candidate.a, m.a) &&
        eqNum(candidate.b, m.b) &&
        eqNum(candidate.c, m.c) &&
        eqNum(candidate.d, m.d) &&
        eqNum(candidate.e, m.e) &&
        eqNum(candidate.k, m.k) &&
        eqNum(candidate.p, m.p) &&
        eqNum(candidate.q, m.q) &&
        eqNum(candidate.r, m.r)
      );
    }

    if (m.method === 'GOLDEN_SECTION') {
      const ca = Array.isArray(candidate.coeffs) ? candidate.coeffs : [];
      const cm = Array.isArray(m.coeffs) ? m.coeffs : [];
      return (
        ca.length === cm.length &&
        ca.every((v, i) => eqNum(v, cm[i])) &&
        eqNum(candidate.lowerBound, m.lowerBound) &&
        eqNum(candidate.upperBound, m.upperBound)
      );
    }

    return (
      eqNum(candidate.a, m.a) &&
      eqNum(candidate.b, m.b) &&
      eqNum(candidate.c, m.c) &&
      eqNum(candidate.d, m.d) &&
      eqNum(candidate.e, m.e) &&
      eqNum(candidate.k, m.k)
    );
  }

  return false;
}

export function matchesOR2ModelForDateAndTrack(normTrack, candidateModel, dateKey) {
  const tracks = ['OR2_DP', 'OR2_ST', 'OR2_DG', 'OR2_NL'];
  return tracks.some((t) => matchesOR2Challenge(normTrack, candidateModel, getOR2ChallengeModelForDate(t, dateKey)));
}

export function checkMatchesOR2CurrentDailyProblem(normTrack, candidateModel, todayKey) {
  const tracks = ['OR2_DP', 'OR2_ST', 'OR2_DG', 'OR2_NL'];
  for (const t of tracks) {
    const model = getOR2ChallengeModelForDate(t, todayKey);
    if (matchesOR2Challenge(normTrack, candidateModel, model)) {
      return {
        isMatch: true,
        track: model.title,
        message: `CHALLENGE INTEGRITY LOCKOUT: This problem matches today's active ${model.title}. Current daily challenge problems cannot be solved in the general OR II solvers. Please submit it in the Daily Challenge section.`,
      };
    }
  }
  return null;
}
