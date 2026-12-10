/**
 * omDailyChallengesService.js
 * Deterministic date-seeded OM Daily Challenges (3 Tracks) & order-invariant solver lockout:
 * 1. OM_ST — Scheduling Theory (Single-Machine, Flow Shop Johnson's Rule, Parallel LPT)
 * 2. OM_FL — Facility Location (Center of Gravity, Rectilinear Median, Break-Even, Factor Rating)
 * 3. OM_LY — Facility Layout & Line Balancing (Pairwise Exchange, RPW Assembly Line Balancing)
 * 4. OM_FC — Forecasting & Aggregate Planning (Exponential Smoothing, Linear Regression, Chase Strategy)
 * 5. OM_CB — Cost–Benefit Analysis (NPV, Conventional BCR, Incremental ΔB / ΔC)
 * 6. OM_LQ — Lean, Total Productive Maintenance & Quality (OEE, Kanban Sizing, Process Capability Cpk)
 */

import {
  solveSingleMachine,
  solveFlowShopJohnson,
  solveParallelMachinesLPT,
} from './om/schedulingTheoryEngine.js';
import {
  solveCenterOfGravity,
  solveRectilinearMedian,
  solveLocationalBreakEven,
  solveFactorRating,
} from './om/facilityLocationEngine.js';
import {
  solvePairwiseExchange,
  solveLineBalancingRPW,
} from './om/facilityLayoutEngine.js';
import {
  solveTimeSeriesForecast,
  solveAggregatePlanning,
} from './om/forecastingEngine.js';
import {
  solveSingleProjectCBA,
  solveIncrementalBCR,
} from './om/costBenefitEngine.js';
import {
  solveOEETEEP,
  solveLeanFlow,
  solveCapabilitySPC,
} from './om/leanQualityEngine.js';

export const OM_CHALLENGE_KEYS = {
  OM_ST: 'op_challenge_om_st_solved',
  OM_FL: 'op_challenge_om_fl_solved',
  OM_LY: 'op_challenge_om_ly_solved',
  OM_FC: 'op_challenge_om_fc_solved',
  OM_CB: 'op_challenge_om_cb_solved',
  OM_LQ: 'op_challenge_om_lq_solved',
};

function getDateHash(dateStr) {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash << 5) - hash + dateStr.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/* ── Track 1: OM_ST (Scheduling Theory) ── */
export function getDailyOMSTModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 3;
  const shiftA = hash % 4;
  const shiftB = (hash >> 2) % 3;

  if (variant === 0) {
    const useMoore = (hash >> 4) % 2 === 1;
    const rule = useMoore ? 'MOORE_HODGSON' : 'SPT';
    const singleJobs = [
      { job: 'J1', processingTime: String(4 + shiftA), dueDate: String(9 + shiftB), weight: '2' },
      { job: 'J2', processingTime: String(2 + shiftB), dueDate: String(6 + shiftA), weight: '3' },
      { job: 'J3', processingTime: String(6 + (shiftA % 3)), dueDate: String(11 + shiftB), weight: '1' },
      { job: 'J4', processingTime: String(3 + shiftB), dueDate: String(14 + shiftA), weight: '2' },
    ];
    const res = solveSingleMachine({ jobs: singleJobs, rule });
    if (useMoore) {
      return {
        type: 'OM_ST',
        solverCode: 'ST',
        solverRoute: '/solver/om/scheduling-theory',
        subType: 'SINGLE_MACHINE_MOORE',
        title: "DAILY OPERATIONS MANAGEMENT — SCHEDULING (MOORE–HODGSON)",
        prompt: 'FIND THE MINIMUM NUMBER OF TARDY JOBS (n_T)',
        inputLabel: 'Tardy Jobs:',
        solverModel: { method: 'SINGLE_MACHINE', rule: 'MOORE_HODGSON', singleJobs },
        correctValue: res.numTardy,
        explanation: `Moore–Hodgson optimal sequence ${res.sequence.join(' → ')} yields ${res.numTardy} tardy job(s).`,
      };
    }
    return {
      type: 'OM_ST',
      solverCode: 'ST',
      solverRoute: '/solver/om/scheduling-theory',
      subType: 'SINGLE_MACHINE_SPT',
      title: 'DAILY OPERATIONS MANAGEMENT — SCHEDULING (SPT FLOW TIME)',
      prompt: 'COMPUTE THE MINIMUM MEAN FLOW TIME (F̄) USING SPT',
      inputLabel: 'F̄:',
      solverModel: { method: 'SINGLE_MACHINE', rule: 'SPT', singleJobs },
      correctValue: res.meanFlowTime,
      explanation: `SPT sequence ${res.sequence.join(' → ')} achieves mean flow time F̄ = ${res.meanFlowTime}.`,
    };
  }

  if (variant === 1) {
    const flowJobs = [
      { job: 'J1', m1: String(3 + shiftA), m2: String(5 + shiftB), m3: '4' },
      { job: 'J2', m1: String(6 + shiftB), m2: String(2 + (shiftA % 3)), m3: '5' },
      { job: 'J3', m1: String(4 + (shiftA % 2)), m2: String(6 + shiftB), m3: '3' },
      { job: 'J4', m1: String(7 - shiftB), m2: String(4 + shiftA), m3: '6' },
    ];
    const res = solveFlowShopJohnson({ jobs: flowJobs, numMachines: 2 });
    return {
      type: 'OM_ST',
      solverCode: 'ST',
      solverRoute: '/solver/om/scheduling-theory',
      subType: 'FLOW_SHOP_JOHNSON',
      title: "DAILY OPERATIONS MANAGEMENT — FLOW SHOP (JOHNSON'S RULE)",
      prompt: 'FIND THE OPTIMAL 2-MACHINE MAKESPAN (C_max)',
      inputLabel: 'C_max:',
      solverModel: { method: 'FLOW_SHOP', numMachines: 2, flowJobs },
      correctValue: res.makespan,
      explanation: `Johnson's sequence ${res.sequence.join(' → ')} minimizes makespan to C_max = ${res.makespan}.`,
    };
  }

  const parallelJobs = [
    { job: 'J1', processingTime: String(8 + shiftA) },
    { job: 'J2', processingTime: String(6 + shiftB) },
    { job: 'J3', processingTime: String(5 + shiftA) },
    { job: 'J4', processingTime: String(4 + shiftB) },
    { job: 'J5', processingTime: String(3 + (shiftA % 3)) },
  ];
  const res = solveParallelMachinesLPT({ jobs: parallelJobs, numMachines: 2 });
  return {
    type: 'OM_ST',
    solverCode: 'ST',
    solverRoute: '/solver/om/scheduling-theory',
    subType: 'PARALLEL_LPT',
    title: 'DAILY OPERATIONS MANAGEMENT — PARALLEL MACHINES (LPT)',
    prompt: 'COMPUTE THE 2-MACHINE LPT SCHEDULE MAKESPAN (C_max)',
    inputLabel: 'C_max:',
    solverModel: { method: 'PARALLEL_MACHINES', parallelMachines: 2, parallelJobs },
    correctValue: res.makespan,
    explanation: `Assigning largest jobs sequentially to least-loaded machines yields makespan C_max = ${res.makespan}.`,
  };
}

/* ── Track 2: OM_FL (Facility Location) ── */
export function getDailyOMFLModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 4;
  const shiftA = hash % 6;
  const shiftB = (hash >> 3) % 5;

  if (variant === 0) {
    const points = [
      { name: 'SUPPLIER A', x: String(10 + shiftA * 2), y: '20', weight: '200' },
      { name: 'HUB B', x: String(40 + shiftB * 4), y: '60', weight: '300' },
      { name: 'MARKET C', x: String(70 + shiftA), y: '30', weight: '500' },
    ];
    const res = solveCenterOfGravity({ points });
    return {
      type: 'OM_FL',
      solverCode: 'FL',
      solverRoute: '/solver/om/facility-location',
      subType: 'CENTER_OF_GRAVITY',
      title: 'DAILY OPERATIONS MANAGEMENT — FACILITY LOCATION (CENTROID x*)',
      prompt: 'COMPUTE THE OPTIMAL WEIGHTED CENTROID X-COORDINATE (x*)',
      inputLabel: 'x*:',
      solverModel: { method: 'CENTER_OF_GRAVITY', points },
      correctValue: res.optimalX,
      explanation: `Weighted centroid x* = ∑(wᵢxᵢ) / ∑wᵢ = ${res.optimalX}.`,
    };
  }

  if (variant === 1) {
    const points = [
      { name: 'PLANT 1', x: String(2 + shiftB), y: String(4 + shiftA), weight: '15' },
      { name: 'PLANT 2', x: String(8 + shiftA), y: String(10 + shiftB), weight: '25' },
      { name: 'PLANT 3', x: String(14 + shiftB), y: String(6 + shiftA), weight: '20' },
      { name: 'PLANT 4', x: String(10 + shiftB), y: String(2 + shiftA), weight: '10' },
    ];
    const res = solveRectilinearMedian({ points });
    return {
      type: 'OM_FL',
      solverCode: 'FL',
      solverRoute: '/solver/om/facility-location',
      subType: 'RECTILINEAR_MEDIAN',
      title: 'DAILY OPERATIONS MANAGEMENT — RECTILINEAR LOCATION (L₁ COST)',
      prompt: 'FIND THE MINIMUM TOTAL WEIGHTED RECTILINEAR DISTANCE (Z*)',
      inputLabel: 'Z*:',
      solverModel: { method: 'RECTILINEAR_MEDIAN', points },
      correctValue: res.totalWeightedDistance,
      explanation: `Weighted medians (${res.optimalX}, ${res.optimalY}) yield minimum rectilinear cost Z* = ${res.totalWeightedDistance}.`,
    };
  }

  if (variant === 2) {
    const targetVolume = String(2000 + shiftA * 250);
    const beSites = [
      { site: 'SITE A', fixedCost: '40000', variableCost: String(60 + shiftB * 2) },
      { site: 'SITE B', fixedCost: '85000', variableCost: String(38 + shiftB) },
      { site: 'SITE C', fixedCost: '130000', variableCost: '22' },
    ];
    const res = solveLocationalBreakEven({ sites: beSites, targetVolume });
    return {
      type: 'OM_FL',
      solverCode: 'FL',
      solverRoute: '/solver/om/facility-location',
      subType: 'BREAK_EVEN',
      title: 'DAILY OPERATIONS MANAGEMENT — LOCATIONAL BREAK-EVEN COST',
      prompt: `FIND THE MINIMUM TOTAL COST AT VOLUME Q = ${targetVolume}`,
      inputLabel: 'Min TC:',
      solverModel: { method: 'BREAK_EVEN', targetVolume, beSites },
      correctValue: res.targetEval.bestCost,
      explanation: `At Q = ${targetVolume}, ${res.targetEval.bestSite} minimizes total cost at ${res.targetEval.bestCost}.`,
    };
  }

  const factors = [
    { factor: 'LABOR COST', weight: '0.40' },
    { factor: 'LOGISTICS', weight: '0.35' },
    { factor: 'TAXES', weight: '0.25' },
  ];
  const frSites = [
    { site: 'NORTH ZONE', ratings: [String(78 + shiftA), String(82 - shiftB), '80'] },
    { site: 'SOUTH PARK', ratings: [String(74 + shiftB), String(86 + shiftA), '76'] },
  ];
  const res = solveFactorRating({ factors, sites: frSites });
  return {
    type: 'OM_FL',
    solverCode: 'FL',
    solverRoute: '/solver/om/facility-location',
    subType: 'FACTOR_RATING',
    title: 'DAILY OPERATIONS MANAGEMENT — WEIGHTED FACTOR RATING',
    prompt: 'COMPUTE THE HIGHEST WEIGHTED SITE SCORE (S*)',
    inputLabel: 'Best Score:',
    solverModel: { method: 'FACTOR_RATING', factors, frSites },
    correctValue: res.bestSite.totalScore,
    explanation: `${res.bestSite.site} leads with weighted score ${res.bestSite.totalScore}.`,
  };
}

/* ── Track 3: OM_LY (Facility Layout & Line Balancing) ── */
export function getDailyOMLYModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 2;
  const shiftA = hash % 5;
  const shiftB = (hash >> 2) % 4;

  if (variant === 0) {
    const hi1 = String(28 + shiftA * 2);
    const hi2 = String(22 + shiftB * 3);
    const flowMatrix = [
      ['0', '8', '4', hi1],
      ['8', '0', hi2, '6'],
      ['4', hi2, '0', '12'],
      [hi1, '6', '12', '0'],
    ];
    const departments = ['D1', 'D2', 'D3', 'D4'];
    const res = solvePairwiseExchange({ departments, flowMatrix, rows: 2, cols: 2 });
    return {
      type: 'OM_LY',
      solverCode: 'LY',
      solverRoute: '/solver/om/facility-layout',
      subType: 'PAIRWISE_EXCHANGE',
      title: 'DAILY OPERATIONS MANAGEMENT — FACILITY LAYOUT (PAIRWISE SWAP)',
      prompt: 'FIND THE FINAL MINIMIZED MATERIAL HANDLING COST (Z*) ON THE 2×2 GRID',
      inputLabel: 'Final Cost:',
      solverModel: { method: 'PAIRWISE_EXCHANGE', rows: '2', cols: '2', departments, flowMatrix },
      correctValue: res.finalCost,
      explanation: `Greedy steepest-descent pairwise swaps reduce layout cost from ${res.initialCost} to ${res.finalCost}.`,
    };
  }

  const cycleTime = String(10 + (shiftA % 3));
  const tasks = [
    { task: 'A', predecessor: '', duration: '4' },
    { task: 'B', predecessor: 'A', duration: String(3 + shiftB) },
    { task: 'C', predecessor: 'A', duration: '5' },
    { task: 'D', predecessor: 'B', duration: '4' },
    { task: 'E', predecessor: 'C', duration: String(2 + (shiftA % 2)) },
    { task: 'F', predecessor: 'D, E', duration: '5' },
  ];
  const res = solveLineBalancingRPW({ tasks, cycleTime });
  return {
    type: 'OM_LY',
    solverCode: 'LY',
    solverRoute: '/solver/om/facility-layout',
    subType: 'LINE_BALANCING_RPW',
    title: 'DAILY OPERATIONS MANAGEMENT — LINE BALANCING (RPW EFFICIENCY)',
    prompt: `COMPUTE LINE EFFICIENCY (%) USING RPW AT CYCLE TIME C = ${cycleTime}`,
    inputLabel: 'Efficiency %:',
    solverModel: { method: 'LINE_BALANCING_RPW', cycleTime, tasks },
    correctValue: res.lineEfficiencyPct,
    explanation: `RPW assigns tasks into ${res.actualStations} workstation(s) with line efficiency = ${res.lineEfficiencyPct}%.`,
  };
}

/* ── Track 4: OM_FC (Forecasting & Aggregate Planning) ── */
export function getDailyOMFCModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 3;
  const shiftA = hash % 6;
  const shiftB = (hash >> 2) % 5;

  if (variant === 0) {
    const alpha = shiftA % 2 === 0 ? '0.3' : '0.4';
    const tsPeriods = [
      { period: 'P1', demand: String(110 + shiftA * 2) },
      { period: 'P2', demand: String(122 + shiftB * 2) },
      { period: 'P3', demand: String(128 + shiftA) },
      { period: 'P4', demand: String(136 + shiftB * 3) },
      { period: 'P5', demand: String(142 + shiftA * 2) },
    ];
    const res = solveTimeSeriesForecast({
      method: 'SES',
      periods: tsPeriods,
      alpha,
      forecastHorizon: 1,
      trackingThreshold: 4,
    });
    return {
      type: 'OM_FC',
      solverCode: 'FC',
      solverRoute: '/solver/om/forecasting',
      subType: 'FORECAST_SES',
      title: 'DAILY OPERATIONS MANAGEMENT — EXPONENTIAL SMOOTHING',
      prompt: `COMPUTE PERIOD P6 FORECAST USING SINGLE EXPONENTIAL SMOOTHING (α = ${alpha}, INITIAL F₁ = A₁)`,
      inputLabel: 'F₆:',
      solverModel: {
        mode: 'FORECASTING',
        forecastMethod: 'SES',
        tsPeriods,
        alpha,
        initialForecast: '',
        forecastHorizon: '1',
        trackingThreshold: '4',
      },
      correctValue: res.nextForecast,
      explanation: `Applying Fₜ₊₁ = ${alpha}·Aₜ + ${Number((1 - Number(alpha)).toFixed(1))}·Fₜ yields F₆ = ${res.nextForecast}.`,
    };
  }

  if (variant === 1) {
    const tsPeriods = [
      { period: 'P1', demand: String(80 + shiftA * 2) },
      { period: 'P2', demand: String(92 + shiftB * 2) },
      { period: 'P3', demand: String(101 + shiftA) },
      { period: 'P4', demand: String(114 + shiftB * 2) },
      { period: 'P5', demand: String(123 + shiftA * 2) },
    ];
    const res = solveTimeSeriesForecast({
      method: 'LINEAR_REGRESSION',
      periods: tsPeriods,
      forecastHorizon: 1,
      useSeasonality: false,
      trackingThreshold: 4,
    });
    return {
      type: 'OM_FC',
      solverCode: 'FC',
      solverRoute: '/solver/om/forecasting',
      subType: 'FORECAST_REGRESSION',
      title: 'DAILY OPERATIONS MANAGEMENT — LINEAR REGRESSION FORECAST',
      prompt: 'COMPUTE THE LINEAR TREND FORECAST FOR PERIOD P6 (Ŷ₆)',
      inputLabel: 'Ŷ₆:',
      solverModel: {
        mode: 'FORECASTING',
        forecastMethod: 'LINEAR_REGRESSION',
        tsPeriods,
        useSeasonality: false,
        forecastHorizon: '1',
        trackingThreshold: '4',
      },
      correctValue: res.nextForecast,
      explanation: `OLS trend Ŷₜ = ${res.modelParams.intercept} + ${res.modelParams.slope}·t gives Ŷ₆ = ${res.nextForecast}.`,
    };
  }

  const aggPeriods = [
    { period: 'Q1', demand: String(800 + shiftA * 50) },
    { period: 'Q2', demand: String(1100 + shiftB * 50) },
    { period: 'Q3', demand: String(900 + shiftA * 50) },
  ];
  const baseAgg = {
    mode: 'AGGREGATE_PLANNING',
    aggPeriods,
    initialWorkers: '8',
    unitsPerWorker: '100',
    initialInventory: '0',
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
  const res = solveAggregatePlanning({ ...baseAgg, periods: aggPeriods });
  const chaseCost = res.strategies.find((s) => s.key === 'CHASE')?.totalCost ?? 0;
  return {
    type: 'OM_FC',
    solverCode: 'FC',
    solverRoute: '/solver/om/forecasting',
    subType: 'AGGREGATE_CHASE',
    title: 'DAILY OPERATIONS MANAGEMENT — AGGREGATE PLANNING (CHASE)',
    prompt: 'COMPUTE THE TOTAL COST OF THE CHASE STRATEGY OVER Q1–Q3',
    inputLabel: 'Total Cost:',
    solverModel: baseAgg,
    correctValue: chaseCost,
    explanation: `Adjusting workforce monthly to meet net demand yields Chase Strategy total cost = ${chaseCost}.`,
  };
}

/* ── Track 5: OM_CB (Cost–Benefit Analysis) ── */
export function getDailyOMCBModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 3;
  const shiftA = hash % 5;
  const shiftB = (hash >> 2) % 4;

  if (variant === 0) {
    const inv = String(90000 + shiftA * 5000);
    const annB = String(36000 + shiftB * 2000);
    const modelInput = {
      mode: 'SINGLE_PROJECT',
      discountRatePct: '8',
      horizon: '5',
      initialInvestment: inv,
      salvageValue: '10000',
      cashFlowMode: 'UNIFORM',
      annualBenefit: annB,
      annualDisbenefit: '2000',
      annualOMCost: '6000',
    };
    const res = solveSingleProjectCBA(modelInput);
    return {
      type: 'OM_CB',
      solverCode: 'CB',
      solverRoute: '/solver/om/cost-benefit',
      subType: 'CBA_SINGLE_NPV',
      title: 'DAILY OPERATIONS MANAGEMENT — COST–BENEFIT (NPV)',
      prompt: 'COMPUTE THE PROJECT NET PRESENT VALUE (NPV) AT 8% DISCOUNT RATE',
      inputLabel: 'NPV:',
      solverModel: modelInput,
      correctValue: res.npv,
      explanation: `PV(Net Benefits) − PV(Net Costs) yields NPV = ${res.npv} (${res.decision}).`,
    };
  }

  if (variant === 1) {
    const inv = String(100000 + shiftA * 5000);
    const annB = String(42000 + shiftB * 2500);
    const modelInput = {
      mode: 'SINGLE_PROJECT',
      discountRatePct: '10',
      horizon: '6',
      initialInvestment: inv,
      salvageValue: '12000',
      cashFlowMode: 'UNIFORM',
      annualBenefit: annB,
      annualDisbenefit: '2500',
      annualOMCost: '7000',
    };
    const res = solveSingleProjectCBA(modelInput);
    return {
      type: 'OM_CB',
      solverCode: 'CB',
      solverRoute: '/solver/om/cost-benefit',
      subType: 'CBA_SINGLE_BCR',
      title: 'DAILY OPERATIONS MANAGEMENT — CONVENTIONAL BENEFIT–COST RATIO',
      prompt: 'COMPUTE THE CONVENTIONAL BENEFIT–COST RATIO (BCR) AT 10% RATE',
      inputLabel: 'BCR:',
      solverModel: modelInput,
      correctValue: res.conventionalBCR,
      explanation: `Conventional BCR = PV(B − D) / [I₀ + PV(O&M) − PV(S)] = ${res.conventionalBCR}.`,
    };
  }

  const alternatives = [
    {
      name: 'PLAN A',
      initialCost: String(80000 + shiftA * 5000),
      annualBenefit: '25000',
      annualDisbenefit: '1500',
      annualOMCost: '4500',
      salvageValue: '8000',
    },
    {
      name: 'PLAN B',
      initialCost: String(125000 + shiftB * 5000),
      annualBenefit: String(38000 + shiftA * 1000),
      annualDisbenefit: '2000',
      annualOMCost: '6000',
      salvageValue: '12000',
    },
  ];
  const modelInput = {
    mode: 'INCREMENTAL_BCR',
    discountRatePct: '8',
    horizon: '8',
    alternatives,
  };
  const res = solveIncrementalBCR(modelInput);
  return {
    type: 'OM_CB',
    solverCode: 'CB',
    solverRoute: '/solver/om/cost-benefit',
    subType: 'CBA_INCREMENTAL_BCR',
    title: 'DAILY OPERATIONS MANAGEMENT — INCREMENTAL BENEFIT–COST RATIO',
    prompt: `COMPUTE THE INCREMENTAL ΔB / ΔC RATIO WHEN COMPARING ${alternatives[1].name} AGAINST ${alternatives[0].name}`,
    inputLabel: 'ΔB / ΔC:',
    solverModel: modelInput,
    correctValue: res.comparisons[1]?.incrementalBCR ?? res.optimalSummary?.bcr ?? 1,
    explanation: `${res.comparisons[1]?.rationale || `Recommended alternative: ${res.optimalAlternative}.`}`,
  };
}

/* ── Track 6: OM_LQ (Lean, Total Productive Maintenance & Quality) ── */
export function getDailyOMLQModel(dateStr) {
  const hash = getDateHash(dateStr);
  const variant = hash % 3;
  const shiftA = hash % 5;
  const shiftB = (hash >> 2) % 4;

  if (variant === 0) {
    const modelInput = {
      mode: 'OEE_TEEP',
      calendarTime: '480',
      plannedDowntime: '30',
      unplannedBreakdowns: String(20 + shiftA * 3),
      setupChangeover: String(15 + shiftB * 2),
      idealCycleTime: '0.5',
      totalUnitsProduced: String(680 + shiftB * 10),
      defectReworkUnits: String(14 + shiftA),
      startupRejectUnits: '6',
    };
    const res = solveOEETEEP(modelInput);
    return {
      type: 'OM_LQ',
      solverCode: 'LQ',
      solverRoute: '/solver/om/lean-quality',
      subType: 'LQ_OEE',
      title: 'DAILY OPERATIONS MANAGEMENT — OVERALL EQUIPMENT EFFECTIVENESS',
      prompt: 'COMPUTE OVERALL EQUIPMENT EFFECTIVENESS (OEE IN %)',
      inputLabel: 'OEE %:',
      solverModel: modelInput,
      correctValue: res.oeePct,
      explanation: `Availability (${res.availabilityPct}%) × Performance (${res.performancePct}%) × Quality (${res.qualityPct}%) = ${res.oeePct}%.`,
    };
  }

  if (variant === 1) {
    const dailyD = String(220 + shiftA * 20);
    const leadD = String(2 + (shiftB % 2) * 0.5);
    const modelInput = {
      mode: 'LEAN_FLOW',
      availableTimePerShift: '450',
      customerDemandPerShift: '180',
      dailyDemand: dailyD,
      leadTimeDays: leadD,
      safetyFactorPct: '15',
      containerCapacity: '40',
      processSteps: [
        { step: 'CUTTING', vaTime: '12', nvaTime: '120', fpyPct: '98' },
        { step: 'ASSEMBLY', vaTime: '18', nvaTime: '90', fpyPct: '97' },
      ],
    };
    const res = solveLeanFlow(modelInput);
    return {
      type: 'OM_LQ',
      solverCode: 'LQ',
      solverRoute: '/solver/om/lean-quality',
      subType: 'LQ_KANBAN',
      title: 'DAILY OPERATIONS MANAGEMENT — LEAN KANBAN SIZING',
      prompt: 'COMPUTE THE REQUIRED NUMBER OF KANBAN CONTAINERS (N = ⌈D·L·(1+S)/C⌉)',
      inputLabel: 'Containers N:',
      solverModel: modelInput,
      correctValue: res.kanbanContainers,
      explanation: `Exact Kanban count = ${res.kanbanExact}; rounding up yields N = ${res.kanbanContainers} container(s).`,
    };
  }

  const mean = (50 + (shiftA - 2) * 0.1).toFixed(1);
  const stdDev = (0.4 + shiftB * 0.05).toFixed(2);
  const modelInput = {
    mode: 'CAPABILITY_SPC',
    capSubMode: 'CAPABILITY',
    lsl: '48.0',
    usl: '52.0',
    processMean: mean,
    processStdDev: stdDev,
  };
  const res = solveCapabilitySPC({ subMode: 'CAPABILITY', ...modelInput });
  return {
    type: 'OM_LQ',
    solverCode: 'LQ',
    solverRoute: '/solver/om/lean-quality',
    subType: 'LQ_CAPABILITY',
    title: 'DAILY OPERATIONS MANAGEMENT — PROCESS CAPABILITY (C_pk)',
    prompt: 'COMPUTE THE PROCESS CAPABILITY INDEX (C_pk)',
    inputLabel: 'C_pk:',
    solverModel: modelInput,
    correctValue: res.cpk,
    explanation: `min[(USL−μ)/(3σ), (μ−LSL)/(3σ)] = min(${res.cpu}, ${res.cpl}) = ${res.cpk}.`,
  };
}

export function getOMChallengeModelForDate(track, dateStr) {
  switch (String(track).toUpperCase()) {
    case 'OM_ST':
      return getDailyOMSTModel(dateStr);
    case 'OM_FL':
      return getDailyOMFLModel(dateStr);
    case 'OM_LY':
      return getDailyOMLYModel(dateStr);
    case 'OM_FC':
      return getDailyOMFCModel(dateStr);
    case 'OM_CB':
      return getDailyOMCBModel(dateStr);
    case 'OM_LQ':
      return getDailyOMLQModel(dateStr);
    default:
      return null;
  }
}

/* ── Lockout Structural Matcher for OM Solvers ── */
const eqNum = (a, b) => {
  const na = Number(a);
  const nb = Number(b);
  return Number.isFinite(na) && Number.isFinite(nb) && Math.abs(na - nb) < 1e-4;
};

const normMatrix = (mat) =>
  Array.isArray(mat) ? mat.map((r) => (Array.isArray(r) ? r.map((v) => String(v ?? '').trim()) : [])).join('|') : '';

function matchesOMChallenge(normTrack, candidate, model) {
  if (!candidate || !model) return false;
  const m = model.solverModel;
  if (!m) return false;

  if (normTrack === 'ST' && model.solverCode === 'ST') {
    if (candidate.method !== m.method) return false;
    if (m.method === 'SINGLE_MACHINE') {
      return (
        Array.isArray(candidate.singleJobs) &&
        candidate.singleJobs.length === m.singleJobs.length &&
        candidate.singleJobs.every(
          (j, i) =>
            eqNum(j.processingTime, m.singleJobs[i].processingTime) &&
            eqNum(j.dueDate, m.singleJobs[i].dueDate)
        )
      );
    }
    if (m.method === 'FLOW_SHOP') {
      return (
        Number(candidate.numMachines) === Number(m.numMachines) &&
        Array.isArray(candidate.flowJobs) &&
        candidate.flowJobs.length === m.flowJobs.length &&
        candidate.flowJobs.every(
          (j, i) => eqNum(j.m1, m.flowJobs[i].m1) && eqNum(j.m2, m.flowJobs[i].m2)
        )
      );
    }
    if (m.method === 'PARALLEL_MACHINES') {
      return (
        Number(candidate.parallelMachines) === Number(m.parallelMachines) &&
        Array.isArray(candidate.parallelJobs) &&
        candidate.parallelJobs.length === m.parallelJobs.length &&
        candidate.parallelJobs.every((j, i) => eqNum(j.processingTime, m.parallelJobs[i].processingTime))
      );
    }
  }

  if (normTrack === 'FL' && model.solverCode === 'FL') {
    if (candidate.method !== m.method) return false;
    if (m.method === 'CENTER_OF_GRAVITY' || m.method === 'RECTILINEAR_MEDIAN') {
      return (
        Array.isArray(candidate.points) &&
        candidate.points.length === m.points.length &&
        candidate.points.every(
          (p, i) => eqNum(p.x, m.points[i].x) && eqNum(p.y, m.points[i].y) && eqNum(p.weight, m.points[i].weight)
        )
      );
    }
    if (m.method === 'BREAK_EVEN') {
      return (
        eqNum(candidate.targetVolume, m.targetVolume) &&
        Array.isArray(candidate.beSites) &&
        candidate.beSites.length === m.beSites.length &&
        candidate.beSites.every(
          (s, i) => eqNum(s.fixedCost, m.beSites[i].fixedCost) && eqNum(s.variableCost, m.beSites[i].variableCost)
        )
      );
    }
    if (m.method === 'FACTOR_RATING') {
      return (
        Array.isArray(candidate.factors) &&
        candidate.factors.length === m.factors.length &&
        candidate.factors.every((f, i) => eqNum(f.weight, m.factors[i].weight)) &&
        Array.isArray(candidate.frSites) &&
        candidate.frSites.length === m.frSites.length &&
        candidate.frSites.every((s, i) =>
          m.frSites[i].ratings.every((r, k) => eqNum(s.ratings?.[k], r))
        )
      );
    }
  }

  if (normTrack === 'LY' && model.solverCode === 'LY') {
    if (candidate.method !== m.method) return false;
    if (m.method === 'PAIRWISE_EXCHANGE') {
      return (
        Number(candidate.rows) === Number(m.rows) &&
        Number(candidate.cols) === Number(m.cols) &&
        normMatrix(candidate.flowMatrix) === normMatrix(m.flowMatrix)
      );
    }
    if (m.method === 'LINE_BALANCING_RPW') {
      return (
        eqNum(candidate.cycleTime, m.cycleTime) &&
        Array.isArray(candidate.tasks) &&
        candidate.tasks.length === m.tasks.length &&
        candidate.tasks.every((t, i) => eqNum(t.duration, m.tasks[i].duration))
      );
    }
  }

  if (normTrack === 'FC' && model.solverCode === 'FC') {
    if (candidate.mode !== m.mode) return false;
    if (m.mode === 'AGGREGATE_PLANNING') {
      return (
        eqNum(candidate.initialWorkers, m.initialWorkers) &&
        eqNum(candidate.unitsPerWorker, m.unitsPerWorker) &&
        Array.isArray(candidate.aggPeriods) &&
        candidate.aggPeriods.length === m.aggPeriods.length &&
        candidate.aggPeriods.every((p, i) => eqNum(p.demand, m.aggPeriods[i].demand))
      );
    }
    return (
      String(candidate.forecastMethod).toUpperCase() === String(m.forecastMethod).toUpperCase() &&
      Array.isArray(candidate.tsPeriods) &&
      candidate.tsPeriods.length === m.tsPeriods.length &&
      candidate.tsPeriods.every((p, i) => eqNum(p.demand, m.tsPeriods[i].demand))
    );
  }

  if (normTrack === 'CB' && model.solverCode === 'CB') {
    if (candidate.mode !== m.mode || !eqNum(candidate.discountRatePct, m.discountRatePct) || Number(candidate.horizon) !== Number(m.horizon)) {
      return false;
    }
    if (m.mode === 'INCREMENTAL_BCR') {
      return (
        Array.isArray(candidate.alternatives) &&
        candidate.alternatives.length === m.alternatives.length &&
        candidate.alternatives.every(
          (a, i) =>
            eqNum(a.initialCost, m.alternatives[i].initialCost) &&
            eqNum(a.annualBenefit, m.alternatives[i].annualBenefit)
        )
      );
    }
    return (
      eqNum(candidate.initialInvestment, m.initialInvestment) &&
      eqNum(candidate.annualBenefit, m.annualBenefit) &&
      eqNum(candidate.annualOMCost, m.annualOMCost)
    );
  }

  if (normTrack === 'LQ' && model.solverCode === 'LQ') {
    if (candidate.mode !== m.mode) return false;
    if (m.mode === 'OEE_TEEP') {
      return (
        eqNum(candidate.calendarTime, m.calendarTime) &&
        eqNum(candidate.unplannedBreakdowns, m.unplannedBreakdowns) &&
        eqNum(candidate.totalUnitsProduced, m.totalUnitsProduced)
      );
    }
    if (m.mode === 'LEAN_FLOW') {
      return (
        eqNum(candidate.dailyDemand, m.dailyDemand) &&
        eqNum(candidate.leadTimeDays, m.leadTimeDays) &&
        eqNum(candidate.containerCapacity, m.containerCapacity)
      );
    }
    if (m.mode === 'CAPABILITY_SPC') {
      return (
        String(candidate.capSubMode).toUpperCase() === 'CAPABILITY' &&
        eqNum(candidate.usl, m.usl) &&
        eqNum(candidate.lsl, m.lsl) &&
        eqNum(candidate.processMean, m.processMean) &&
        eqNum(candidate.processStdDev, m.processStdDev)
      );
    }
  }

  return false;
}

export function matchesOMModelForDateAndTrack(normTrack, candidateModel, dateKey) {
  const tracks = ['OM_ST', 'OM_FL', 'OM_LY', 'OM_FC', 'OM_CB', 'OM_LQ'];
  return tracks.some((t) => matchesOMChallenge(normTrack, candidateModel, getOMChallengeModelForDate(t, dateKey)));
}

export function checkMatchesOMCurrentDailyProblem(normTrack, candidateModel, todayKey) {
  const tracks = ['OM_ST', 'OM_FL', 'OM_LY', 'OM_FC', 'OM_CB', 'OM_LQ'];
  for (const t of tracks) {
    const model = getOMChallengeModelForDate(t, todayKey);
    if (matchesOMChallenge(normTrack, candidateModel, model)) {
      return {
        isMatch: true,
        track: model.title,
        message: `CHALLENGE INTEGRITY LOCKOUT: This problem matches today's active ${model.title}. Current daily challenge problems cannot be solved in the general OM solvers. Please submit it in the Daily Challenge section.`,
      };
    }
  }
  return null;
}
