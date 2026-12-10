/**
 * problemGenerators.js
 * Provides mathematically sound, diverse random problem generators for all 8 solvers:
 * 1. LP (Linear Programming)
 * 2. IP (Integer Programming)
 * 3. SA (Sensitivity Analysis)
 * 4. TP (Transportation Problem)
 * 5. AS (Assignment Problem)
 * 6. SR (Shortest Route Problem)
 * 7. NF (Network Flow Problem)
 * 8. PS (Project Scheduling PERT/CPM)
 */

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/* =========================================================================
   1. LINEAR PROGRAMMING (LP)
   ========================================================================= */
export function generateRandomLPProblem() {
  const templates = [
    // 2-variable standard product mix / blending
    () => {
      const c1 = randInt(2, 9);
      const c2 = randInt(3, 10);
      const a11 = randInt(1, 4);
      const a12 = randInt(1, 5);
      const a21 = randInt(2, 6);
      const a22 = randInt(1, 4);
      const rhs1 = randInt(14, 30);
      const rhs2 = randInt(16, 36);
      return {
        numVars: 2,
        isMax: true,
        method: 'BIG M',
        objective: [String(c1), String(c2)],
        constraints: [
          { coefficients: [String(a11), String(a12)], relation: '<=', rhs: String(rhs1) },
          { coefficients: [String(a21), String(a22)], relation: '<=', rhs: String(rhs2) },
        ],
      };
    },
    // 2-variable 3-constraint resource allocation
    () => {
      const c1 = randInt(4, 12);
      const c2 = randInt(3, 11);
      const rhs1 = randInt(12, 24);
      const rhs2 = randInt(15, 30);
      const rhs3 = randInt(20, 40);
      return {
        numVars: 2,
        isMax: true,
        method: 'BIG M',
        objective: [String(c1), String(c2)],
        constraints: [
          { coefficients: [String(randInt(1, 3)), String(randInt(1, 4))], relation: '<=', rhs: String(rhs1) },
          { coefficients: [String(randInt(2, 5)), String(randInt(1, 3))], relation: '<=', rhs: String(rhs2) },
          { coefficients: [String(randInt(1, 4)), String(randInt(2, 5))], relation: '<=', rhs: String(rhs3) },
        ],
      };
    },
    // 3-variable manufacturing optimization
    () => {
      const c1 = randInt(3, 8);
      const c2 = randInt(4, 10);
      const c3 = randInt(2, 7);
      return {
        numVars: 3,
        isMax: true,
        method: 'BIG M',
        objective: [String(c1), String(c2), String(c3)],
        constraints: [
          { coefficients: [String(randInt(1, 3)), String(randInt(2, 4)), String(randInt(1, 3))], relation: '<=', rhs: String(randInt(25, 45)) },
          { coefficients: [String(randInt(2, 4)), String(randInt(1, 3)), String(randInt(2, 5))], relation: '<=', rhs: String(randInt(30, 50)) },
          { coefficients: [String(randInt(1, 2)), String(randInt(1, 3)), String(randInt(1, 4))], relation: '<=', rhs: String(randInt(20, 35)) },
        ],
      };
    },
    // 2-variable minimization (cost / diet)
    () => {
      const c1 = randInt(5, 12);
      const c2 = randInt(4, 10);
      return {
        numVars: 2,
        isMax: false,
        method: 'BIG M',
        objective: [String(c1), String(c2)],
        constraints: [
          { coefficients: [String(randInt(2, 4)), String(randInt(1, 3))], relation: '>=', rhs: String(randInt(12, 22)) },
          { coefficients: [String(randInt(1, 3)), String(randInt(2, 5))], relation: '>=', rhs: String(randInt(15, 26)) },
        ],
      };
    },
  ];

  return pickRandom(templates)();
}

/* =========================================================================
   2. INTEGER PROGRAMMING (IP)
   ========================================================================= */
export function generateRandomIPProblem() {
  const templates = [
    // 2-variable knapsack / capital budgeting
    () => {
      const c1 = randInt(3, 8);
      const c2 = randInt(4, 9);
      const a11 = randInt(2, 5);
      const a12 = randInt(3, 6);
      const a21 = randInt(1, 4);
      const a22 = randInt(2, 5);
      const rhs1 = randInt(12, 22);
      const rhs2 = randInt(10, 18);
      return {
        numVars: 2,
        isMax: true,
        method: pickRandom(['CUTTING PLANE', 'BRANCH & BOUND']),
        objective: [String(c1), String(c2)],
        constraints: [
          { coefficients: [String(a11), String(a12)], relation: '<=', rhs: String(rhs1) },
          { coefficients: [String(a21), String(a22)], relation: '<=', rhs: String(rhs2) },
        ],
      };
    },
    // 2-variable with 3 constraints
    () => {
      const c1 = randInt(5, 10);
      const c2 = randInt(6, 12);
      return {
        numVars: 2,
        isMax: true,
        method: 'BRANCH & BOUND',
        objective: [String(c1), String(c2)],
        constraints: [
          { coefficients: [String(randInt(1, 2)), String(randInt(2, 4))], relation: '<=', rhs: String(randInt(10, 16)) },
          { coefficients: [String(randInt(2, 4)), String(randInt(1, 3))], relation: '<=', rhs: String(randInt(12, 20)) },
          { coefficients: [String(randInt(1, 3)), String(randInt(1, 2))], relation: '<=', rhs: String(randInt(8, 14)) },
        ],
      };
    },
    // 3-variable integer scheduling
    () => {
      const c1 = randInt(4, 9);
      const c2 = randInt(5, 11);
      const c3 = randInt(3, 8);
      return {
        numVars: 3,
        isMax: true,
        method: 'CUTTING PLANE',
        objective: [String(c1), String(c2), String(c3)],
        constraints: [
          { coefficients: [String(randInt(2, 4)), String(randInt(1, 3)), String(randInt(2, 4))], relation: '<=', rhs: String(randInt(18, 30)) },
          { coefficients: [String(randInt(1, 3)), String(randInt(2, 5)), String(randInt(1, 3))], relation: '<=', rhs: String(randInt(16, 26)) },
        ],
      };
    },
  ];

  return pickRandom(templates)();
}

/* =========================================================================
   3. SENSITIVITY ANALYSIS (SA)
   ========================================================================= */
export function generateRandomSensitivityProblem() {
  const templates = [
    // Standard 2-variable 2-constraint LP with active constraints
    () => {
      const c1 = randInt(3, 10);
      const c2 = randInt(4, 12);
      const a11 = randInt(1, 3);
      const a12 = randInt(2, 4);
      const a21 = randInt(2, 5);
      const a22 = randInt(1, 3);
      const rhs1 = randInt(16, 28);
      const rhs2 = randInt(18, 32);
      return {
        modelType: 'LP',
        method: 'BIG M',
        numVars: 2,
        isMax: true,
        objective: [String(c1), String(c2)],
        constraints: [
          { id: 1, coefficients: [String(a11), String(a12)], relation: '<=', rhs: String(rhs1) },
          { id: 2, coefficients: [String(a21), String(a22)], relation: '<=', rhs: String(rhs2) },
        ],
      };
    },
    // 2-variable 3-constraint LP
    () => {
      const c1 = randInt(5, 15);
      const c2 = randInt(4, 12);
      return {
        modelType: 'LP',
        method: 'BIG M',
        numVars: 2,
        isMax: true,
        objective: [String(c1), String(c2)],
        constraints: [
          { id: 1, coefficients: ['1', String(randInt(2, 4))], relation: '<=', rhs: String(randInt(14, 22)) },
          { id: 2, coefficients: [String(randInt(2, 4)), '1'], relation: '<=', rhs: String(randInt(16, 24)) },
          { id: 3, coefficients: ['1', '1'], relation: '<=', rhs: String(randInt(10, 18)) },
        ],
      };
    },
    // 3-variable LP
    () => {
      const c1 = randInt(6, 14);
      const c2 = randInt(5, 12);
      const c3 = randInt(4, 10);
      return {
        modelType: 'LP',
        method: 'BIG M',
        numVars: 3,
        isMax: true,
        objective: [String(c1), String(c2), String(c3)],
        constraints: [
          { id: 1, coefficients: ['2', '1', '1'], relation: '<=', rhs: String(randInt(20, 36)) },
          { id: 2, coefficients: ['1', '2', '2'], relation: '<=', rhs: String(randInt(24, 40)) },
        ],
      };
    },
  ];

  return pickRandom(templates)();
}

/* =========================================================================
   4. TRANSPORTATION PROBLEM (TP)
   ========================================================================= */
export function generateRandomTransportationProblem() {
  const numSources = 3;
  const numDests = pickRandom([3, 4]);

  const subDigits = ['₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈'];
  const sources = Array.from({ length: numSources }, (_, i) => `Y${subDigits[i] || i + 1}`);
  const dests = Array.from({ length: numDests }, (_, i) => `X${subDigits[i] || i + 1}`);

  // Generate balanced supply and demand
  // Pick total supply around 60 - 120
  const total = randInt(60, 120);

  // Partition total among sources
  let s1 = Math.floor(total * (randInt(25, 35) / 100));
  let s2 = Math.floor(total * (randInt(25, 35) / 100));
  let s3 = total - s1 - s2;
  const supply = [String(s1), String(s2), String(s3)];

  // Partition total among dests
  let remaining = total;
  const demand = [];
  for (let j = 0; j < numDests - 1; j++) {
    const d = Math.floor(total / numDests) + randInt(-4, 6);
    demand.push(String(d));
    remaining -= d;
  }
  demand.push(String(remaining));

  // Random positive unit costs (2 to 18)
  const costMatrix = Array.from({ length: numSources }, () =>
    Array.from({ length: numDests }, () => String(randInt(2, 16)))
  );

  return {
    method: pickRandom(['NORTH-WEST CORNER', 'LEAST COST METHOD', "VOGEL'S APPROXIMATION (VAM)"]),
    isMax: false,
    sources,
    dests,
    costMatrix,
    supply,
    demand,
  };
}

/* =========================================================================
   5. ASSIGNMENT PROBLEM (AS)
   ========================================================================= */
export function generateRandomAssignmentProblem() {
  const size = pickRandom([3, 4]);
  const subDigits = ['₁', '₂', '₃', '₄', '₅', '₆'];

  const workers = Array.from({ length: size }, (_, i) => `Y${subDigits[i] || i + 1}`);
  const tasks = Array.from({ length: size }, (_, i) => `X${subDigits[i] || i + 1}`);

  const costMatrix = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => String(randInt(5, 45)))
  );

  return {
    method: 'HUNGARIAN METHOD',
    isMax: false,
    workers,
    tasks,
    costMatrix,
  };
}

/* =========================================================================
   6. SHORTEST ROUTE PROBLEM (SR)
   ========================================================================= */
export function generateRandomShortestRouteProblem() {
  const templates = [
    // 5-node graph: A -> E
    () => {
      const edges = [
        { from: 'A', to: 'B', weight: String(randInt(2, 6)) },
        { from: 'A', to: 'C', weight: String(randInt(3, 8)) },
        { from: 'B', to: 'C', weight: String(randInt(1, 4)) },
        { from: 'B', to: 'D', weight: String(randInt(4, 9)) },
        { from: 'C', to: 'D', weight: String(randInt(2, 6)) },
        { from: 'C', to: 'E', weight: String(randInt(6, 12)) },
        { from: 'D', to: 'E', weight: String(randInt(2, 5)) },
      ];
      return {
        method: "DIJKSTRA'S METHOD",
        startNode: 'A',
        targetNode: 'E',
        edges,
      };
    },
    // 6-node network: 1 -> 6
    () => {
      const edges = [
        { from: '1', to: '2', weight: String(randInt(3, 7)) },
        { from: '1', to: '3', weight: String(randInt(2, 6)) },
        { from: '2', to: '4', weight: String(randInt(4, 8)) },
        { from: '2', to: '5', weight: String(randInt(5, 10)) },
        { from: '3', to: '4', weight: String(randInt(2, 5)) },
        { from: '3', to: '5', weight: String(randInt(6, 11)) },
        { from: '4', to: '6', weight: String(randInt(3, 7)) },
        { from: '5', to: '6', weight: String(randInt(2, 6)) },
      ];
      return {
        method: "DIJKSTRA'S METHOD",
        startNode: '1',
        targetNode: '6',
        edges,
      };
    },
    // 5-node diamond graph: S -> T
    () => {
      const edges = [
        { from: 'S', to: 'A', weight: String(randInt(2, 5)) },
        { from: 'S', to: 'B', weight: String(randInt(4, 8)) },
        { from: 'A', to: 'B', weight: String(randInt(1, 3)) },
        { from: 'A', to: 'C', weight: String(randInt(5, 9)) },
        { from: 'B', to: 'C', weight: String(randInt(2, 6)) },
        { from: 'C', to: 'T', weight: String(randInt(3, 7)) },
        { from: 'B', to: 'T', weight: String(randInt(7, 12)) },
      ];
      return {
        method: "DIJKSTRA'S METHOD",
        startNode: 'S',
        targetNode: 'T',
        edges,
      };
    },
  ];

  return pickRandom(templates)();
}

/* =========================================================================
   7. NETWORK FLOW PROBLEM (NF)
   ========================================================================= */
export function generateRandomNetworkFlowProblem() {
  const templates = [
    // Standard 6-node flow network S -> T
    () => {
      const edges = [
        { from: 'S', to: 'A', capacity: String(randInt(10, 20)) },
        { from: 'S', to: 'B', capacity: String(randInt(8, 18)) },
        { from: 'A', to: 'B', capacity: String(randInt(3, 8)) },
        { from: 'A', to: 'C', capacity: String(randInt(8, 16)) },
        { from: 'B', to: 'D', capacity: String(randInt(7, 15)) },
        { from: 'C', to: 'D', capacity: String(randInt(4, 9)) },
        { from: 'C', to: 'T', capacity: String(randInt(10, 20)) },
        { from: 'D', to: 'T', capacity: String(randInt(8, 18)) },
      ];
      return {
        method: 'MAXIMUM FLOW/ MINIMUM CUT',
        sourceNode: 'S',
        sinkNode: 'T',
        edges,
      };
    },
    // 5-node pipeline network
    () => {
      const edges = [
        { from: 'SRC', to: '1', capacity: String(randInt(12, 24)) },
        { from: 'SRC', to: '2', capacity: String(randInt(10, 20)) },
        { from: '1', to: '2', capacity: String(randInt(4, 10)) },
        { from: '1', to: 'SNK', capacity: String(randInt(8, 16)) },
        { from: '2', to: 'SNK', capacity: String(randInt(12, 22)) },
      ];
      return {
        method: 'MAXIMUM FLOW/ MINIMUM CUT',
        sourceNode: 'SRC',
        sinkNode: 'SNK',
        edges,
      };
    },
  ];

  return pickRandom(templates)();
}

/* =========================================================================
   8. PROJECT SCHEDULING (PERT/CPM)
   ========================================================================= */
export function generateRandomProjectSchedulingProblem() {
  const templates = [
    // Classic 6-activity project DAG
    () => {
      const genTimes = (base) => {
        const opt = Math.max(1, base - randInt(1, 2));
        const likely = base;
        const pess = base + randInt(2, 4);
        return { optTime: String(opt), likelyTime: String(likely), pessTime: String(pess) };
      };

      return {
        method: 'PERT/CPM',
        tasks: [
          { task: 'A', predecessor: '', ...genTimes(randInt(3, 6)) },
          { task: 'B', predecessor: 'A', ...genTimes(randInt(4, 7)) },
          { task: 'C', predecessor: 'A', ...genTimes(randInt(2, 5)) },
          { task: 'D', predecessor: 'B', ...genTimes(randInt(5, 8)) },
          { task: 'E', predecessor: 'B, C', ...genTimes(randInt(3, 6)) },
          { task: 'F', predecessor: 'D, E', ...genTimes(randInt(4, 7)) },
        ],
      };
    },
    // 7-activity engineering project
    () => {
      const genTimes = (base) => {
        const opt = Math.max(1, base - randInt(1, 2));
        const likely = base;
        const pess = base + randInt(2, 5);
        return { optTime: String(opt), likelyTime: String(likely), pessTime: String(pess) };
      };

      return {
        method: 'PERT/CPM',
        tasks: [
          { task: '1', predecessor: '', ...genTimes(randInt(2, 5)) },
          { task: '2', predecessor: '1', ...genTimes(randInt(4, 7)) },
          { task: '3', predecessor: '1', ...genTimes(randInt(3, 6)) },
          { task: '4', predecessor: '2', ...genTimes(randInt(2, 4)) },
          { task: '5', predecessor: '3', ...genTimes(randInt(5, 8)) },
          { task: '6', predecessor: '4, 5', ...genTimes(randInt(3, 6)) },
          { task: '7', predecessor: '6', ...genTimes(randInt(2, 5)) },
        ],
      };
    },
  ];

  return pickRandom(templates)();
}

export function generateRandomProjectCrashingProblem() {
  return {
    method: 'CPM CRASHING',
    targetDuration: '9',
    indirectCostPerPeriod: '150',
    tasks: [
      { task: 'A', predecessor: '', normalTime: '4', crashTime: '2', normalCost: '400', crashCost: '600' },
      { task: 'B', predecessor: 'A', normalTime: '5', crashTime: '3', normalCost: '500', crashCost: '800' },
      { task: 'C', predecessor: 'A', normalTime: '3', crashTime: '2', normalCost: '300', crashCost: '420' },
      { task: 'D', predecessor: 'B', normalTime: '4', crashTime: '2', normalCost: '450', crashCost: '750' },
      { task: 'E', predecessor: 'C', normalTime: '5', crashTime: '3', normalCost: '400', crashCost: '640' },
      { task: 'F', predecessor: 'D, E', normalTime: '2', crashTime: '1', normalCost: '250', crashCost: '450' },
    ],
  };
}
