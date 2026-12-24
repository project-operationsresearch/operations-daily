/**
 * or2ProblemGenerators.js
 * Randomized & curated solvable textbook problem generators for all 8 OR II solvers.
 */

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

export function generateRandomDPProblem(method = 'STAGECOACH', direction = 'BACKWARD') {
  const m = String(method || 'STAGECOACH').toUpperCase();
  const dir = String(direction || 'BACKWARD').toUpperCase() === 'FORWARD' ? 'FORWARD' : 'BACKWARD';
  if (m === 'KNAPSACK_01' || m === 'KNAPSACK_UNBOUNDED') {
    const allowMultiple = m === 'KNAPSACK_UNBOUNDED';
    const capacity = randInt(7, 12);
    const items = [
      { name: 'Item A', weight: String(randInt(2, 3)), value: String(randInt(5, 12)) },
      { name: 'Item B', weight: String(randInt(3, 5)), value: String(randInt(10, 18)) },
      { name: 'Item C', weight: String(randInt(4, 6)), value: String(randInt(14, 24)) },
      { name: 'Item D', weight: String(randInt(2, 4)), value: String(randInt(6, 15)) },
    ];
    return { method: m, direction: dir, capacity: String(capacity), allowMultiple, items };
  }
  if (m === 'RESOURCE_ALLOCATION') {
    const totalUnits = 4;
    const stageNames = ['Project A', 'Project B', 'Project C'];
    const payoffMatrix = [
      ['0', String(randInt(3, 5)), String(randInt(6, 8)), String(randInt(8, 10)), String(randInt(9, 12))],
      ['0', String(randInt(2, 4)), String(randInt(5, 7)), String(randInt(7, 10)), String(randInt(9, 11))],
      ['0', String(randInt(2, 5)), String(randInt(4, 8)), String(randInt(7, 9)), String(randInt(8, 11))],
    ];
    return { method: 'RESOURCE_ALLOCATION', direction: dir, totalUnits: String(totalUnits), stageNames, payoffMatrix };
  }
  // Classic 4-stage Stagecoach graph
  return {
    method: 'STAGECOACH',
    direction: dir,
    isMax: false,
    stages: [['A'], ['B', 'C'], ['D', 'E'], ['F']],
    edges: [
      { from: 'A', to: 'B', cost: String(randInt(2, 6)) },
      { from: 'A', to: 'C', cost: String(randInt(3, 7)) },
      { from: 'B', to: 'D', cost: String(randInt(2, 6)) },
      { from: 'B', to: 'E', cost: String(randInt(4, 8)) },
      { from: 'C', to: 'D', cost: String(randInt(3, 7)) },
      { from: 'C', to: 'E', cost: String(randInt(2, 5)) },
      { from: 'D', to: 'F', cost: String(randInt(2, 6)) },
      { from: 'E', to: 'F', cost: String(randInt(3, 7)) },
    ],
  };
}

export function generateRandomQueueingProblem(model = 'M/M/1') {
  const m = String(model || 'M/M/1').trim().toUpperCase();
  if (m === 'M/M/S') {
    const s = pick([2, 3]);
    const mu = randInt(4, 8);
    const lambda = randInt(s + 1, s * mu - 2);
    return { model: 'M/M/S', arrivalRate: String(lambda), serviceRate: String(mu), servers: String(s), capacity: '6', serviceCost: '25', waitingCost: '15' };
  }
  if (m === 'M/M/1/K') {
    const mu = randInt(5, 9);
    const lambda = randInt(3, 10);
    return { model: 'M/M/1/K', arrivalRate: String(lambda), serviceRate: String(mu), servers: '1', capacity: String(randInt(4, 7)), serviceCost: '20', waitingCost: '12' };
  }
  if (m === 'M/M/S/K') {
    const s = 2;
    const mu = randInt(4, 7);
    const lambda = randInt(5, 11);
    return { model: 'M/M/S/K', arrivalRate: String(lambda), serviceRate: String(mu), servers: String(s), capacity: String(randInt(4, 7)), serviceCost: '25', waitingCost: '15' };
  }
  if (m === 'M/D/1') {
    const mu = randInt(6, 12);
    const lambda = randInt(2, mu - 2);
    return { model: 'M/D/1', arrivalRate: String(lambda), serviceRate: String(mu), servers: '1', capacity: '5', serviceCost: '20', waitingCost: '15' };
  }
  if (m === 'M/G/1') {
    const mu = randInt(6, 10);
    const lambda = randInt(2, mu - 2);
    const sigma = pick(['0.05', '0.1', '0.15']);
    return { model: 'M/G/1', arrivalRate: String(lambda), serviceRate: String(mu), servers: '1', capacity: '5', serviceStdDev: sigma, serviceCost: '20', waitingCost: '15' };
  }
  if (m === 'M/EK/1' || m === 'M/E_K/1') {
    const mu = randInt(6, 12);
    const lambda = randInt(2, mu - 2);
    const k = pick(['2', '3', '4']);
    return { model: 'M/EK/1', arrivalRate: String(lambda), serviceRate: String(mu), servers: '1', capacity: '5', erlangK: k, serviceCost: '20', waitingCost: '15' };
  }
  if (m === 'G/G/C' || m === 'G/G/S' || m === 'G/G/1') {
    const c = pick(['2', '3']);
    const mu = randInt(4, 8);
    const lambda = randInt(Number(c) + 1, Number(c) * mu - 2);
    return {
      model: 'G/G/C',
      arrivalRate: String(lambda),
      serviceRate: String(mu),
      servers: c,
      capacity: '5',
      cvArrival: pick(['0.6', '0.8', '1.1']),
      cvService: pick(['0.5', '0.7', '0.9']),
      serviceCost: '25',
      waitingCost: '15',
    };
  }
  const mu = randInt(6, 12);
  const lambda = randInt(2, mu - 2);
  return { model: 'M/M/1', arrivalRate: String(lambda), serviceRate: String(mu), servers: '1', capacity: '5', serviceCost: '20', waitingCost: '15' };
}

export function generateRandomMarkovProblem(method = 'STEADY_STATE') {
  const m = String(method || 'STEADY_STATE').toUpperCase();
  if (m === 'ABSORBING') {
    return {
      method: 'ABSORBING',
      states: ['S1', 'S2', 'S3', 'S4'],
      matrix: [
        ['1', '0', '0', '0'],
        ['0', '1', '0', '0'],
        ['1/4', '0', '1/2', '1/4'],
        ['0', '1/4', '1/4', '1/2'],
      ],
      steps: '2',
      initialDistribution: ['0', '0', '1', '0'],
    };
  }
  const presets = [
    {
      states: ['SUNNY', 'RAINY'],
      matrix: [['3/4', '1/4'], ['1/2', '1/2']],
      initialDistribution: ['1', '0'],
    },
    {
      states: ['S1', 'S2', 'S3'],
      matrix: [
        ['1/2', '1/4', '1/4'],
        ['1/3', '1/3', '1/3'],
        ['1/4', '1/2', '1/4'],
      ],
      initialDistribution: ['1', '0', '0'],
    },
  ];
  const chosen = pick(presets);
  return {
    method: m,
    states: chosen.states,
    matrix: chosen.matrix,
    steps: String(randInt(2, 4)),
    initialDistribution: chosen.initialDistribution,
  };
}

export function generateRandomInventoryProblem(method = 'EOQ') {
  const m = String(method || 'EOQ').toUpperCase();
  if (m === 'EPQ') {
    const demand = pick([1200, 1800, 2400, 3600]);
    return {
      method: 'EPQ',
      demand: String(demand),
      productionRate: String(demand * pick([2, 3])),
      setupCost: String(pick([60, 100, 150])),
      holdingCost: String(pick([2, 3, 4])),
      unitCost: String(pick([10, 15, 20])),
      workingDays: '250',
      leadTime: '5',
    };
  }
  if (m === 'QUANTITY_DISCOUNT') {
    return {
      method: 'QUANTITY_DISCOUNT',
      demand: String(pick([1000, 1500, 2000])),
      setupCost: String(pick([40, 50, 75])),
      holdingRatePercent: '20',
      tiers: [
        { minQty: '1', maxQty: '199', unitPrice: '20' },
        { minQty: '200', maxQty: '499', unitPrice: '18' },
        { minQty: '500', maxQty: '', unitPrice: '16' },
      ],
    };
  }
  if (m === 'ROP') {
    return {
      method: 'ROP',
      avgDailyDemand: String(randInt(20, 50)),
      demandStdDev: String(randInt(3, 8)),
      leadTimeDays: String(randInt(4, 7)),
      leadTimeStdDev: String(pick([0, 1, 1.5])),
      serviceLevelZ: pick(['1.28', '1.645', '1.96', '2.33']),
    };
  }
  return {
    method: 'EOQ',
    demand: String(pick([1000, 1200, 1600, 2400])),
    setupCost: String(pick([40, 50, 75, 100])),
    holdingCost: String(pick([2, 4, 5, 8])),
    unitCost: String(pick([12, 18, 25])),
    workingDays: '250',
    leadTime: String(randInt(3, 8)),
  };
}

export function generateRandomDecisionProblem(environment = 'ALL') {
  const env = String(environment || 'ALL').toUpperCase();
  const probabilities =
    env === 'CERTAINTY' || env === 'UNCERTAINTY'
      ? ['', '', '']
      : ['0.25', '0.5', '0.25'];

  return {
    environment: env,
    certainStateIndex: env === 'CERTAINTY' ? randInt(0, 2) : 0,
    isCost: false,
    alpha: '0.6',
    alternatives: ['SMALL PLANT', 'MEDIUM PLANT', 'LARGE PLANT'],
    states: ['LOW', 'MODERATE', 'HIGH'],
    probabilities,
    payoffMatrix: [
      [String(randInt(40, 70)), String(randInt(70, 95)), String(randInt(90, 110))],
      [String(randInt(20, 45)), String(randInt(90, 125)), String(randInt(130, 160))],
      [String(randInt(-40, 10)), String(randInt(75, 115)), String(randInt(175, 240))],
    ],
  };
}

export function generateRandomGameTheoryProblem(presetType = 'MIXED_2X2') {
  const p = String(presetType || 'MIXED_2X2').toUpperCase();
  if (p === 'SADDLE') {
    return {
      rowLabels: ['A1', 'A2', 'A3'],
      colLabels: ['B1', 'B2', 'B3'],
      payoffMatrix: [
        ['2', '4', '3'],
        ['5', '6', '4'],
        ['1', '3', '2'],
      ],
    };
  }
  if (p === 'GRAPH_2X3') {
    return {
      rowLabels: ['A1', 'A2'],
      colLabels: ['B1', 'B2', 'B3'],
      payoffMatrix: [
        ['1', '3', '11'],
        ['8', '5', '2'],
      ],
    };
  }
  return {
    rowLabels: ['A1', 'A2'],
    colLabels: ['B1', 'B2'],
    payoffMatrix: [
      [String(randInt(4, 8)), String(randInt(-3, 2))],
      [String(randInt(-2, 1)), String(randInt(5, 9))],
    ],
  };
}

export function generateRandomGoalProgrammingProblem(mode = 'PREEMPTIVE') {
  return {
    mode: String(mode || 'PREEMPTIVE').toUpperCase(),
    numVars: 2,
    systemConstraints: [
      { coefficients: ['2', '1'], relation: '<=', rhs: '20' },
    ],
    goals: [
      { label: 'G1 (PROFIT)', coefficients: ['6', '4'], target: '48', direction: 'UNDER', priority: 1, weightMinus: '1', weightPlus: '0' },
      { label: 'G2 (HOURS)', coefficients: ['1', '2'], target: '14', direction: 'OVER', priority: 2, weightMinus: '0', weightPlus: '1' },
      { label: 'G3 (QUOTA X₁)', coefficients: ['1', '0'], target: '5', direction: 'BOTH', priority: 3, weightMinus: '1', weightPlus: '1' },
    ],
  };
}

export function generateRandomNLPProblem(method = 'PARABOLIC_2D_KKT') {
  const m = String(method || 'PARABOLIC_2D_KKT').toUpperCase();
  if (m === 'PARABOLIC_1D') {
    return {
      method: 'PARABOLIC_1D',
      isMax: true,
      a: String(-randInt(1, 3)),
      b: String(randInt(6, 18)),
      c: String(randInt(1, 10)),
      lowerBound: '0',
      upperBound: String(randInt(5, 9)),
    };
  }
  if (m === 'LAGRANGE') {
    return {
      method: 'LAGRANGE',
      isMax: false,
      a: String(randInt(1, 3)),
      b: String(randInt(1, 3)),
      c: '0',
      d: String(-randInt(2, 6)),
      e: String(-randInt(2, 8)),
      k: String(randInt(6, 14)),
      p: String(randInt(1, 2)),
      q: String(randInt(1, 2)),
      r: String(randInt(5, 11)),
    };
  }
  if (m === 'GOLDEN_SECTION') {
    return {
      method: 'GOLDEN_SECTION',
      isMax: true,
      coeffs: ['0', String(-randInt(1, 2)), String(randInt(5, 12)), String(randInt(1, 6))],
      lowerBound: '0',
      upperBound: String(randInt(5, 8)),
      tolerance: '0.01',
    };
  }
  return {
    method: 'PARABOLIC_2D_KKT',
    isMax: true,
    a: String(-randInt(1, 3)),
    b: String(-randInt(1, 3)),
    c: '0',
    d: String(randInt(7, 15)),
    e: String(randInt(7, 16)),
    k: String(randInt(1, 6)),
    nonNegative: true,
    constraints: [
      { coefficients: [String(randInt(1, 2)), String(randInt(1, 2))], relation: '<=', rhs: String(randInt(6, 11)) },
    ],
  };
}
