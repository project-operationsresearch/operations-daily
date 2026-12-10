/**
 * omProblemGenerators.js
 * Curated & randomized solvable problem generators for Operations Management (OM):
 * - Scheduling Theory (ST)
 * - Facility Location (FL)
 * - Facility Layout & Line Balancing (LY)
 * - Forecasting & Aggregate Planning (FC)
 * - Cost–Benefit Analysis (CB)
 * - Lean, Total Productive Maintenance & Quality (LQ)
 */

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

export function generateRandomSchedulingTheoryProblem(method = 'SINGLE_MACHINE') {
  const m = String(method || 'SINGLE_MACHINE').toUpperCase();
  if (m === 'FLOW_SHOP') {
    return {
      method: 'FLOW_SHOP',
      numMachines: 2,
      flowJobs: [
        { job: 'J1', m1: String(randInt(3, 8)), m2: String(randInt(2, 7)), m3: String(randInt(3, 8)) },
        { job: 'J2', m1: String(randInt(4, 9)), m2: String(randInt(2, 6)), m3: String(randInt(4, 9)) },
        { job: 'J3', m1: String(randInt(2, 7)), m2: String(randInt(3, 8)), m3: String(randInt(3, 7)) },
        { job: 'J4', m1: String(randInt(5, 10)), m2: String(randInt(2, 6)), m3: String(randInt(5, 9)) },
      ],
    };
  }
  if (m === 'PARALLEL_MACHINES') {
    return {
      method: 'PARALLEL_MACHINES',
      parallelMachines: 2,
      parallelJobs: [
        { job: 'J1', processingTime: String(randInt(6, 12)) },
        { job: 'J2', processingTime: String(randInt(4, 9)) },
        { job: 'J3', processingTime: String(randInt(3, 8)) },
        { job: 'J4', processingTime: String(randInt(2, 7)) },
        { job: 'J5', processingTime: String(randInt(2, 6)) },
      ],
    };
  }
  return {
    method: 'SINGLE_MACHINE',
    rule: 'SPT',
    singleJobs: [
      { job: 'J1', processingTime: String(randInt(4, 9)), dueDate: String(randInt(8, 16)), weight: String(randInt(1, 4)) },
      { job: 'J2', processingTime: String(randInt(2, 6)), dueDate: String(randInt(6, 14)), weight: String(randInt(2, 5)) },
      { job: 'J3', processingTime: String(randInt(5, 10)), dueDate: String(randInt(12, 22)), weight: String(randInt(1, 3)) },
      { job: 'J4', processingTime: String(randInt(3, 7)), dueDate: String(randInt(9, 18)), weight: String(randInt(2, 4)) },
    ],
  };
}

export function generateRandomFacilityLocationProblem(method = 'CENTER_OF_GRAVITY') {
  const m = String(method || 'CENTER_OF_GRAVITY').toUpperCase();
  if (m === 'BREAK_EVEN') {
    return {
      method: 'BREAK_EVEN',
      targetVolume: '2500',
      beSites: [
        { site: 'SITE A', fixedCost: '30000', variableCost: '75' },
        { site: 'SITE B', fixedCost: '60000', variableCost: '45' },
        { site: 'SITE C', fixedCost: '110000', variableCost: '25' },
      ],
    };
  }
  if (m === 'FACTOR_RATING') {
    return {
      method: 'FACTOR_RATING',
      factors: [
        { factor: 'LABOR COST', weight: '0.35' },
        { factor: 'PROXIMITY TO MARKET', weight: '0.30' },
        { factor: 'INFRASTRUCTURE', weight: '0.20' },
        { factor: 'TAX INCENTIVES', weight: '0.15' },
      ],
      frSites: [
        { site: 'NORTH ZONE', ratings: [String(randInt(70, 92)), String(randInt(65, 88)), String(randInt(75, 95)), String(randInt(60, 85))] },
        { site: 'SOUTH PARK', ratings: [String(randInt(75, 95)), String(randInt(70, 90)), String(randInt(65, 88)), String(randInt(72, 92))] },
        { site: 'EAST HUB', ratings: [String(randInt(65, 88)), String(randInt(78, 96)), String(randInt(70, 90)), String(randInt(68, 86))] },
      ],
    };
  }
  return {
    method: m,
    points: [
      { name: 'SUPPLIER A', x: String(randInt(10, 40)), y: String(randInt(20, 70)), weight: String(randInt(150, 400)) },
      { name: 'HUB B', x: String(randInt(40, 80)), y: String(randInt(50, 95)), weight: String(randInt(200, 500)) },
      { name: 'MARKET C', x: String(randInt(60, 100)), y: String(randInt(15, 55)), weight: String(randInt(250, 450)) },
      { name: 'PORT D', x: String(randInt(20, 60)), y: String(randInt(10, 40)), weight: String(randInt(100, 350)) },
    ],
  };
}

export function generateRandomFacilityLayoutProblem(method = 'PAIRWISE_EXCHANGE') {
  const m = String(method || 'PAIRWISE_EXCHANGE').toUpperCase();
  if (m === 'LINE_BALANCING_RPW') {
    return {
      method: 'LINE_BALANCING_RPW',
      cycleTime: '10',
      tasks: [
        { task: 'A', predecessor: '', duration: '4' },
        { task: 'B', predecessor: 'A', duration: '3' },
        { task: 'C', predecessor: 'A', duration: '5' },
        { task: 'D', predecessor: 'B', duration: '4' },
        { task: 'E', predecessor: 'C', duration: '2' },
        { task: 'F', predecessor: 'D, E', duration: '6' },
      ],
    };
  }
  return {
    method: 'PAIRWISE_EXCHANGE',
    rows: '2',
    cols: '2',
    departments: ['D1', 'D2', 'D3', 'D4'],
    flowMatrix: [
      ['0', '10', '5', String(randInt(25, 45))],
      ['10', '0', String(randInt(20, 40)), '5'],
      ['5', '20', '0', '15'],
      ['30', '5', '15', '0'],
    ],
  };
}

export function generateRandomForecastingProblem(mode = 'FORECASTING') {
  const m = String(mode || 'FORECASTING').toUpperCase();
  if (m === 'AGGREGATE_PLANNING') {
    const base = randInt(900, 1200);
    return {
      mode: 'AGGREGATE_PLANNING',
      aggPeriods: [
        { period: 'Q1', demand: String(base) },
        { period: 'Q2', demand: String(base + randInt(250, 450)) },
        { period: 'Q3', demand: String(base + randInt(400, 700)) },
        { period: 'Q4', demand: String(base + randInt(50, 250)) },
      ],
      initialWorkers: '10',
      unitsPerWorker: '100',
      initialInventory: '50',
      regularCostPerUnit: '20',
      overtimeCostPerUnit: '30',
      subcontractCostPerUnit: '38',
      overtimeCapacityPerPeriod: '300',
      subcontractCapacityPerPeriod: '400',
      hiringCostPerWorker: '500',
      firingCostPerWorker: '700',
      holdingCostPerUnit: '4',
      backorderCostPerUnit: '12',
      mixedBaseWorkers: '',
    };
  }

  return {
    mode: 'FORECASTING',
    forecastMethod: 'SES',
    tsPeriods: [
      { period: 'P1', demand: String(randInt(110, 130)) },
      { period: 'P2', demand: String(randInt(125, 145)) },
      { period: 'P3', demand: String(randInt(135, 160)) },
      { period: 'P4', demand: String(randInt(145, 175)) },
      { period: 'P5', demand: String(randInt(160, 190)) },
      { period: 'P6', demand: String(randInt(170, 210)) },
      { period: 'P7', demand: String(randInt(185, 225)) },
      { period: 'P8', demand: String(randInt(195, 240)) },
    ],
    windowSize: '3',
    weights: ['0.5', '0.3', '0.2'],
    alpha: '0.35',
    beta: '0.25',
    initialForecast: '',
    initialLevel: '',
    initialTrend: '',
    forecastHorizon: '2',
    useSeasonality: false,
    seasonLength: '4',
    trackingThreshold: '4',
  };
}

export function generateRandomCostBenefitProblem(mode = 'SINGLE_PROJECT') {
  const m = String(mode || 'SINGLE_PROJECT').toUpperCase();
  if (m === 'INCREMENTAL_BCR') {
    const cap = randInt(80, 110) * 1000;
    return {
      mode: 'INCREMENTAL_BCR',
      discountRatePct: '8',
      horizon: '10',
      alternatives: [
        {
          name: 'PLAN A',
          initialCost: String(cap),
          annualBenefit: String(Math.round(cap * 0.24)),
          annualDisbenefit: '2000',
          annualOMCost: '5000',
          salvageValue: String(Math.round(cap * 0.1)),
        },
        {
          name: 'PLAN B',
          initialCost: String(Math.round(cap * 1.45)),
          annualBenefit: String(Math.round(cap * 0.34)),
          annualDisbenefit: '2500',
          annualOMCost: '6500',
          salvageValue: String(Math.round(cap * 0.12)),
        },
        {
          name: 'PLAN C',
          initialCost: String(Math.round(cap * 2.1)),
          annualBenefit: String(Math.round(cap * 0.43)),
          annualDisbenefit: '3000',
          annualOMCost: '9000',
          salvageValue: String(Math.round(cap * 0.15)),
        },
      ],
    };
  }

  const inv = randInt(90, 140) * 1000;
  return {
    mode: 'SINGLE_PROJECT',
    discountRatePct: '8',
    horizon: '6',
    initialInvestment: String(inv),
    salvageValue: String(Math.round(inv * 0.12)),
    cashFlowMode: 'UNIFORM',
    annualBenefit: String(Math.round(inv * 0.36)),
    annualDisbenefit: '2000',
    annualOMCost: '6500',
    cashFlows: [
      { benefit: '36000', disbenefit: '1800', omCost: '6000' },
      { benefit: '39000', disbenefit: '2000', omCost: '6200' },
      { benefit: '42000', disbenefit: '2000', omCost: '6500' },
      { benefit: '45000', disbenefit: '2200', omCost: '6800' },
      { benefit: '46000', disbenefit: '2200', omCost: '7000' },
      { benefit: '48000', disbenefit: '2400', omCost: '7200' },
    ],
  };
}

export function generateRandomLeanQualityProblem(mode = 'OEE_TEEP') {
  const m = String(mode || 'OEE_TEEP').toUpperCase();
  if (m === 'RELIABILITY') {
    return {
      mode: 'RELIABILITY',
      operatingTime: String(randInt(1000, 1600)),
      downtime: String(randInt(30, 75)),
      numFailures: String(randInt(4, 9)),
      components: [
        { name: 'SENSOR', reliability: '0.96' },
        { name: 'CONTROLLER', reliability: '0.98' },
        { name: 'ACTUATOR', reliability: '0.94' },
      ],
    };
  }
  if (m === 'LEAN_FLOW') {
    return {
      mode: 'LEAN_FLOW',
      availableTimePerShift: '450',
      customerDemandPerShift: String(randInt(150, 200)),
      dailyDemand: '240',
      leadTimeDays: '2.5',
      safetyFactorPct: '15',
      containerCapacity: '40',
      processSteps: [
        { step: 'CUTTING', vaTime: '12', nvaTime: '120', fpyPct: '98' },
        { step: 'MACHINING', vaTime: '18', nvaTime: '180', fpyPct: '96' },
        { step: 'ASSEMBLY', vaTime: '20', nvaTime: '90', fpyPct: '99' },
      ],
    };
  }
  if (m === 'FMEA_PARETO') {
    return {
      mode: 'FMEA_PARETO',
      fmeaSubMode: 'FMEA',
      fmeaItems: [
        { failureMode: 'BEARING SEIZURE', severity: '8', occurrence: String(randInt(4, 6)), detection: '5' },
        { failureMode: 'SEAL LEAKAGE', severity: '6', occurrence: String(randInt(5, 8)), detection: '4' },
        { failureMode: 'SENSOR DRIFT', severity: '7', occurrence: '3', detection: String(randInt(6, 8)) },
        { failureMode: 'HOUSING CRACK', severity: '9', occurrence: '2', detection: '3' },
      ],
      paretoItems: [
        { cause: 'ALIGNMENT ERROR', frequency: String(randInt(45, 70)) },
        { cause: 'SURFACE SCRATCH', frequency: String(randInt(25, 42)) },
        { cause: 'DIMENSION OVER', frequency: String(randInt(12, 22)) },
        { cause: 'MISSING FASTENER', frequency: String(randInt(6, 12)) },
        { cause: 'LABEL SMUDGE', frequency: String(randInt(3, 8)) },
      ],
    };
  }
  if (m === 'CAPABILITY_SPC') {
    return {
      mode: 'CAPABILITY_SPC',
      capSubMode: 'CAPABILITY',
      usl: '52.0',
      lsl: '48.0',
      processMean: String((50 + randInt(-3, 3) * 0.1).toFixed(1)),
      processStdDev: String((0.4 + randInt(0, 2) * 0.05).toFixed(2)),
      chartType: 'XBAR_R',
      subgroupSize: '5',
      subgroups: [
        { label: 'S1', mean: '50.1', range: '1.1', defectives: '2' },
        { label: 'S2', mean: '49.8', range: '0.9', defectives: '1' },
        { label: 'S3', mean: '50.3', range: '1.3', defectives: '3' },
        { label: 'S4', mean: '51.4', range: '1.8', defectives: '5' },
        { label: 'S5', mean: '50.0', range: '1.0', defectives: '2' },
      ],
    };
  }
  return {
    mode: 'OEE_TEEP',
    calendarTime: '480',
    plannedDowntime: '30',
    unplannedBreakdowns: String(randInt(20, 35)),
    setupChangeover: String(randInt(15, 25)),
    idealCycleTime: '0.5',
    totalUnitsProduced: String(randInt(660, 720)),
    defectReworkUnits: String(randInt(15, 25)),
    startupRejectUnits: String(randInt(5, 10)),
  };
}
