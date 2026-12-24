/**
 * Lean, Total Productive Maintenance & Quality Engineering Engine (OM)
 * 1. OEE, TEEP & Six Big Losses Breakdown
 * 2. Reliability & Inherent Availability (MTBF, MTTR, Series & Parallel Redundancy)
 * 3. Lean Flow Metrics (Takt Time, Kanban Sizing, VSM Process Cycle Efficiency, RTY)
 * 4. Quantitative Root Cause (FMEA RPN Ranking & Pareto 80/20 Vital Few)
 * 5. Process Capability (Cp, Cpk, Sigma Level, DPMO) & SPC Control Charts (X-bar & R, p-chart, c-chart)
 */

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

export const XBAR_R_CONSTANTS = {
  2: { A2: 1.88, D3: 0, D4: 3.267, d2: 1.128 },
  3: { A2: 1.023, D3: 0, D4: 2.574, d2: 1.693 },
  4: { A2: 0.729, D3: 0, D4: 2.282, d2: 2.059 },
  5: { A2: 0.577, D3: 0, D4: 2.114, d2: 2.326 },
  6: { A2: 0.483, D3: 0, D4: 2.004, d2: 2.534 },
  7: { A2: 0.419, D3: 0.076, D4: 1.924, d2: 2.704 },
  8: { A2: 0.373, D3: 0.136, D4: 1.864, d2: 2.847 },
  9: { A2: 0.337, D3: 0.184, D4: 1.816, d2: 2.97 },
  10: { A2: 0.308, D3: 0.223, D4: 1.777, d2: 3.078 },
};

// Standard normal complementary CDF P(Z > z) for z >= 0 via Abramowitz-Stegun erf approximation
function upperNormalTail(z) {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t);
  const erfcApprox = poly * Math.exp(-x * x);
  const tail = 0.5 * erfcApprox;
  return z >= 0 ? tail : 1 - tail;
}

/* ── 1. OEE, TEEP & Six Big Losses ── */
export function solveOEETEEP({
  calendarTime = 480,
  plannedDowntime = 30,
  unplannedBreakdowns = 25,
  setupChangeover = 20,
  idealCycleTime = 0.5,
  totalUnitsProduced = 700,
  defectReworkUnits = 20,
  startupRejectUnits = 8,
}) {
  const cal = Number(calendarTime);
  const plannedStop = Number(plannedDowntime);
  const breakdowns = Number(unplannedBreakdowns);
  const setup = Number(setupChangeover);
  const ict = Number(idealCycleTime);
  const totalUnits = Number(totalUnitsProduced);
  const defects = Number(defectReworkUnits);
  const startupRejects = Number(startupRejectUnits);

  if ([cal, plannedStop, breakdowns, setup, ict, totalUnits, defects, startupRejects].some((v) => !Number.isFinite(v) || v < 0)) {
    return { error: 'All OEE / TEEP time and production inputs must be valid non-negative numbers.' };
  }
  if (cal <= 0 || ict <= 0) {
    return { error: 'Total Calendar Time and Ideal Cycle Time must both be greater than zero.' };
  }

  const plannedProductionTime = cal - plannedStop;
  if (plannedProductionTime <= 0) {
    return { error: 'Planned Production Time (Calendar Time − Planned Downtime) must be positive.' };
  }

  const downtimeLoss = breakdowns + setup;
  const operatingTime = plannedProductionTime - downtimeLoss;
  if (operatingTime <= 0) {
    return { error: 'Operating Time must be positive (Breakdowns + Setup cannot meet or exceed Planned Production Time).' };
  }

  const badUnits = defects + startupRejects;
  if (badUnits > totalUnits) {
    return { error: 'Total defective & startup reject units cannot exceed total units produced.' };
  }

  const goodUnits = totalUnits - badUnits;
  const idealRunTime = ict * totalUnits;
  if (idealRunTime > operatingTime + 1e-6) {
    return { error: `Ideal cycle output time (${round(idealRunTime, 2)} min) exceeds Operating Time (${round(operatingTime, 2)} min), implying Performance > 100%. Check Ideal Cycle Time or Total Units.` };
  }

  const speedLossTime = Math.max(0, operatingTime - idealRunTime);
  const valuableOperatingTime = goodUnits * ict;

  const availability = operatingTime / plannedProductionTime;
  const performance = Math.min(1, idealRunTime / operatingTime);
  const quality = totalUnits > 0 ? goodUnits / totalUnits : 1;
  const oee = availability * performance * quality;
  const loadingRatio = plannedProductionTime / cal;
  const teep = loadingRatio * oee;

  const sixBigLosses = [
    {
      category: 'AVAILABILITY LOSS',
      lossName: '1. Unplanned Equipment Breakdowns',
      minutesLost: round(breakdowns, 2),
      pctOfPlanned: round((breakdowns / plannedProductionTime) * 100, 2),
    },
    {
      category: 'AVAILABILITY LOSS',
      lossName: '2. Setup & Changeover Adjustments',
      minutesLost: round(setup, 2),
      pctOfPlanned: round((setup / plannedProductionTime) * 100, 2),
    },
    {
      category: 'PERFORMANCE LOSS',
      lossName: '3 & 4. Idling, Minor Stops & Reduced Speed',
      minutesLost: round(speedLossTime, 2),
      pctOfPlanned: round((speedLossTime / plannedProductionTime) * 100, 2),
    },
    {
      category: 'QUALITY LOSS',
      lossName: '5. Process Defects & Rework',
      minutesLost: round(defects * ict, 2),
      pctOfPlanned: round(((defects * ict) / plannedProductionTime) * 100, 2),
    },
    {
      category: 'QUALITY LOSS',
      lossName: '6. Startup & Reduced Yield Rejects',
      minutesLost: round(startupRejects * ict, 2),
      pctOfPlanned: round(((startupRejects * ict) / plannedProductionTime) * 100, 2),
    },
  ];

  const oeePct = round(oee * 100, 2);
  const benchmarkTier = oeePct >= 85 ? 'WORLD-CLASS (≥ 85%)' : oeePct >= 65 ? 'COMPETITIVE (65%–84.9%)' : 'OPPORTUNITY FOR IMPROVEMENT (< 65%)';

  return {
    mode: 'OEE_TEEP',
    method: 'OEE_TEEP',
    plannedProductionTime: round(plannedProductionTime, 2),
    operatingTime: round(operatingTime, 2),
    goodUnits: round(goodUnits, 2),
    valuableOperatingTime: round(valuableOperatingTime, 2),
    availabilityPct: round(availability * 100, 2),
    performancePct: round(performance * 100, 2),
    qualityPct: round(quality * 100, 2),
    oeePct,
    loadingRatioPct: round(loadingRatio * 100, 2),
    teepPct: round(teep * 100, 2),
    benchmarkTier,
    sixBigLosses,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: EQUIPMENT SCHEDULE & PRODUCTION LOGS',
        description: `Calendar Time = ${cal} min · Planned Production = ${round(plannedProductionTime, 2)} min · Operating Time = ${round(operatingTime, 2)} min`,
        inputs: {
          calendarTime: cal,
          plannedDowntime: plannedStop,
          plannedProductionTime: round(plannedProductionTime, 2),
          operatingTime: round(operatingTime, 2),
          idealCycleTime: ict,
          totalUnits,
          goodUnits,
          badUnits,
        },
      },
      {
        type: 'OEE_BREAKDOWN',
        title: 'STEP 2: OEE & TEEP FACTOR DERIVATION',
        description: `OEE = ${round(availability * 100, 2)}% × ${round(performance * 100, 2)}% × ${round(quality * 100, 2)}% = ${oeePct}%`,
        availabilityPct: round(availability * 100, 2),
        performancePct: round(performance * 100, 2),
        qualityPct: round(quality * 100, 2),
        oeePct,
        loadingRatioPct: round(loadingRatio * 100, 2),
        teepPct: round(teep * 100, 2),
        plannedProductionTime: round(plannedProductionTime, 2),
        operatingTime: round(operatingTime, 2),
        valuableOperatingTime: round(valuableOperatingTime, 2),
      },
      {
        type: 'SIX_BIG_LOSSES',
        title: 'STEP 3: SIX BIG LOSSES DIAGNOSTIC BREAKDOWN',
        description: 'Time-equivalent loss allocation across Availability, Performance, and Quality.',
        sixBigLosses,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 4: EQUIPMENT EFFECTIVENESS SUMMARY',
        description: `OEE = ${oeePct}% · TEEP = ${round(teep * 100, 2)}% (${benchmarkTier})`,
        oeePct,
        teepPct: round(teep * 100, 2),
        availabilityPct: round(availability * 100, 2),
        performancePct: round(performance * 100, 2),
        qualityPct: round(quality * 100, 2),
        benchmarkTier,
        sixBigLosses,
      },
    ],
  };
}

/* ── 2. Reliability & System Redundancy ── */
export function solveReliability({
  operatingTime = 1200,
  downtime = 48,
  numFailures = 6,
  components = [],
}) {
  const op = Number(operatingTime);
  const down = Number(downtime);
  const fails = Number(numFailures);

  if (!Number.isFinite(op) || op <= 0 || !Number.isFinite(down) || down < 0 || !Number.isFinite(fails) || fails <= 0) {
    return { error: 'Operating Time (> 0), Downtime (≥ 0), and Number of Failures (> 0) must be valid numbers.' };
  }

  if (!Array.isArray(components) || components.length === 0) {
    return { error: 'Please include at least 1 component reliability entry (0 < R ≤ 1).' };
  }

  const parsedComps = [];
  for (let i = 0; i < components.length; i++) {
    const c = components[i] || {};
    const name = String(c.name || `C${i + 1}`).trim();
    const rel = Number(c.reliability);
    if (!Number.isFinite(rel) || rel <= 0 || rel > 1) {
      return { error: `Component ${name} reliability must satisfy 0 < R ≤ 1 (e.g., 0.95).` };
    }
    parsedComps.push({ name, reliability: round(rel, 4), unreliability: round(1 - rel, 4) });
  }

  const mtbf = op / fails;
  const mttr = down / fails;
  const failureRate = 1 / mtbf;
  const inherentAvailability = mtbf / (mtbf + mttr);

  const seriesReliability = parsedComps.reduce((prod, c) => prod * c.reliability, 1);
  const parallelUnreliability = parsedComps.reduce((prod, c) => prod * (1 - c.reliability), 1);
  const parallelReliability = 1 - parallelUnreliability;

  return {
    mode: 'RELIABILITY',
    method: 'RELIABILITY',
    mtbf: round(mtbf, 4),
    mttr: round(mttr, 4),
    failureRate: round(failureRate, 6),
    inherentAvailabilityPct: round(inherentAvailability * 100, 3),
    seriesReliability: round(seriesReliability, 5),
    seriesReliabilityPct: round(seriesReliability * 100, 3),
    parallelReliability: round(parallelReliability, 5),
    parallelReliabilityPct: round(parallelReliability * 100, 3),
    components: parsedComps,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: FAILURE LOGS & COMPONENT RELIABILITIES',
        description: `Operating Time = ${op} · Downtime = ${down} · Failures = ${fails} · ${parsedComps.length} component(s)`,
        operatingTime: op,
        downtime: down,
        numFailures: fails,
        components: parsedComps,
      },
      {
        type: 'RELIABILITY_STEPS',
        title: 'STEP 2: MTBF, MTTR & SYSTEM REDUNDANCY COMPUTATION',
        description: `MTBF = ${round(mtbf, 2)} · MTTR = ${round(mttr, 2)} · Inherent Availability = ${round(inherentAvailability * 100, 2)}%`,
        mtbf: round(mtbf, 4),
        mttr: round(mttr, 4),
        failureRate: round(failureRate, 6),
        inherentAvailabilityPct: round(inherentAvailability * 100, 3),
        seriesReliability: round(seriesReliability, 5),
        seriesReliabilityPct: round(seriesReliability * 100, 3),
        parallelReliability: round(parallelReliability, 5),
        parallelReliabilityPct: round(parallelReliability * 100, 3),
        components: parsedComps,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 3: RELIABILITY & AVAILABILITY SUMMARY',
        description: `Series R = ${round(seriesReliability * 100, 2)}% · Parallel R = ${round(parallelReliability * 100, 2)}% · Availability = ${round(inherentAvailability * 100, 2)}%`,
        mtbf: round(mtbf, 4),
        mttr: round(mttr, 4),
        failureRate: round(failureRate, 6),
        inherentAvailabilityPct: round(inherentAvailability * 100, 3),
        seriesReliability: round(seriesReliability, 5),
        seriesReliabilityPct: round(seriesReliability * 100, 3),
        parallelReliability: round(parallelReliability, 5),
        parallelReliabilityPct: round(parallelReliability * 100, 3),
      },
    ],
  };
}

/* ── 3. Lean Flow Metrics (Takt, Kanban, VSM PCE, RTY) ── */
export function solveLeanFlow({
  availableTimePerShift = 450,
  customerDemandPerShift = 180,
  dailyDemand = 240,
  leadTimeDays = 2.5,
  safetyFactorPct = 15,
  containerCapacity = 40,
  processSteps = [],
}) {
  const availShift = Number(availableTimePerShift);
  const custShift = Number(customerDemandPerShift);
  const dailyD = Number(dailyDemand);
  const leadDays = Number(leadTimeDays);
  const safetyPct = Number(safetyFactorPct);
  const contCap = Number(containerCapacity);

  if (
    !Number.isFinite(availShift) ||
    availShift <= 0 ||
    !Number.isFinite(custShift) ||
    custShift <= 0 ||
    !Number.isFinite(dailyD) ||
    dailyD <= 0 ||
    !Number.isFinite(leadDays) ||
    leadDays <= 0 ||
    !Number.isFinite(safetyPct) ||
    safetyPct < 0 ||
    !Number.isFinite(contCap) ||
    contCap <= 0
  ) {
    return { error: 'All Takt Time and Kanban parameters must be positive (Safety Factor ≥ 0%).' };
  }

  if (!Array.isArray(processSteps) || processSteps.length === 0) {
    return { error: 'Please include at least 1 value-stream process step.' };
  }

  let vaSum = 0;
  let nvaSum = 0;
  let rty = 1;
  const parsedSteps = [];

  for (let i = 0; i < processSteps.length; i++) {
    const s = processSteps[i] || {};
    const step = String(s.step || `Step ${i + 1}`).trim();
    const va = Number(s.vaTime ?? 0);
    const nva = Number(s.nvaTime ?? 0);
    const fpyPct = Number(s.fpyPct ?? 100);
    if (!Number.isFinite(va) || va < 0 || !Number.isFinite(nva) || nva < 0 || !Number.isFinite(fpyPct) || fpyPct <= 0 || fpyPct > 100) {
      return { error: `Process step "${step}" must have VA ≥ 0, NVA ≥ 0, and First-Pass Yield 0 < FPY ≤ 100%.` };
    }
    vaSum += va;
    nvaSum += nva;
    rty *= fpyPct / 100;
    parsedSteps.push({
      step,
      vaTime: round(va, 2),
      nvaTime: round(nva, 2),
      stepLeadTime: round(va + nva, 2),
      fpyPct: round(fpyPct, 2),
    });
  }

  const totalLeadTime = vaSum + nvaSum;
  const pcePct = totalLeadTime > 0 ? (vaSum / totalLeadTime) * 100 : 0;

  const taktTimeMin = availShift / custShift;
  const taktTimeSec = taktTimeMin * 60;

  const safetyDecimal = safetyPct / 100;
  const kanbanExact = (dailyD * leadDays * (1 + safetyDecimal)) / contCap;
  const kanbanContainers = Math.ceil(kanbanExact);
  const maxWipUnits = kanbanContainers * contCap;

  return {
    mode: 'LEAN_FLOW',
    method: 'LEAN_FLOW',
    taktTimeMin: round(taktTimeMin, 3),
    taktTimeSec: round(taktTimeSec, 1),
    kanbanExact: round(kanbanExact, 3),
    kanbanContainers,
    maxWipUnits: round(maxWipUnits, 2),
    valueAddedTime: round(vaSum, 2),
    nonValueAddedTime: round(nvaSum, 2),
    totalLeadTime: round(totalLeadTime, 2),
    pcePct: round(pcePct, 2),
    rtyPct: round(rty * 100, 2),
    processSteps: parsedSteps,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: SHIFT DEMAND, KANBAN & VALUE STREAM INPUTS',
        description: `Takt inputs (${availShift} min / ${custShift} units) · Kanban (${dailyD}/day, ${leadDays}d, +${safetyPct}%, cap ${contCap})`,
        taktInputs: { availableTimePerShift: availShift, customerDemandPerShift: custShift },
        kanbanInputs: { dailyDemand: dailyD, leadTimeDays: leadDays, safetyFactorPct: safetyPct, containerCapacity: contCap },
        processSteps: parsedSteps,
      },
      {
        type: 'LEAN_DERIVATION',
        title: 'STEP 2: TAKT TIME, KANBAN SIZING, VSM EFFICIENCY & RTY',
        description: `Takt = ${round(taktTimeMin, 2)} min (${round(taktTimeSec, 1)} sec) · Containers N = ${kanbanContainers} · PCE = ${round(pcePct, 2)}%`,
        taktTimeMin: round(taktTimeMin, 3),
        taktTimeSec: round(taktTimeSec, 1),
        kanbanExact: round(kanbanExact, 3),
        kanbanContainers,
        maxWipUnits: round(maxWipUnits, 2),
        valueAddedTime: round(vaSum, 2),
        nonValueAddedTime: round(nvaSum, 2),
        totalLeadTime: round(totalLeadTime, 2),
        pcePct: round(pcePct, 2),
        rtyPct: round(rty * 100, 2),
        processSteps: parsedSteps,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 3: LEAN FLOW PERFORMANCE SUMMARY',
        description: `N = ${kanbanContainers} Kanban containers · PCE = ${round(pcePct, 2)}% · RTY = ${round(rty * 100, 2)}%`,
        taktTimeMin: round(taktTimeMin, 3),
        taktTimeSec: round(taktTimeSec, 1),
        kanbanExact: round(kanbanExact, 3),
        kanbanContainers,
        maxWipUnits: round(maxWipUnits, 2),
        valueAddedTime: round(vaSum, 2),
        nonValueAddedTime: round(nvaSum, 2),
        totalLeadTime: round(totalLeadTime, 2),
        pcePct: round(pcePct, 2),
        rtyPct: round(rty * 100, 2),
      },
    ],
  };
}

/* ── 4. FMEA Risk Prioritization & Pareto (80/20) ── */
export function solveFMEAPareto({
  subMode = 'FMEA',
  fmeaItems = [],
  paretoItems = [],
}) {
  const sm = String(subMode || 'FMEA').toUpperCase();

  if (sm === 'PARETO') {
    if (!Array.isArray(paretoItems) || paretoItems.length < 2) {
      return { error: 'Pareto analysis requires at least 2 defect/failure categories.' };
    }
    const cleaned = [];
    for (let i = 0; i < paretoItems.length; i++) {
      const it = paretoItems[i] || {};
      const cause = String(it.cause || `Cause ${i + 1}`).trim();
      const count = Number(it.frequency);
      if (!Number.isFinite(count) || count < 0) {
        return { error: `Frequency for "${cause}" must be a non-negative number.` };
      }
      cleaned.push({ cause, frequency: count });
    }
    const totalFreq = cleaned.reduce((acc, c) => acc + c.frequency, 0);
    if (totalFreq <= 0) {
      return { error: 'Total defect/event frequency must be greater than zero.' };
    }
    const sorted = [...cleaned].sort((a, b) => b.frequency - a.frequency);
    let cum = 0;
    let reached80 = false;
    const rows = sorted.map((item, idx) => {
      const pct = (item.frequency / totalFreq) * 100;
      const prevCum = cum;
      cum += pct;
      const isVitalFew = idx === 0 || (!reached80 && prevCum < 80 - 1e-9);
      if (cum >= 80 - 1e-9) reached80 = true;
      return {
        rank: idx + 1,
        cause: item.cause,
        frequency: round(item.frequency, 2),
        pctShare: round(pct, 2),
        cumulativePct: round(Math.min(100, cum), 2),
        classification: isVitalFew ? 'VITAL FEW (80%)' : 'USEFUL MANY (20%)',
        isVitalFew,
      };
    });

    const vitalFew = rows.filter((r) => r.isVitalFew);

    return {
      mode: 'FMEA_PARETO',
      method: 'FMEA_PARETO',
      subMode: 'PARETO',
      totalFrequency: round(totalFreq, 2),
      vitalFewCount: vitalFew.length,
      topCause: rows[0],
      rows,
      steps: [
        {
          type: 'GIVEN',
          title: 'STEP 1: OBSERVED DEFECT & CAUSE FREQUENCIES',
          description: `${rows.length} categories · Total Observations = ${round(totalFreq, 2)}`,
          subMode: 'PARETO',
          rawItems: cleaned,
        },
        {
          type: 'PARETO_TABLE',
          title: 'STEP 2: DESCENDING PARETO (80/20) RANKING TABLE',
          description: `Identified ${vitalFew.length} Vital Few cause(s) accounting for top cumulative impact.`,
          rows,
          totalFrequency: round(totalFreq, 2),
        },
        {
          type: 'FINAL_ANSWER',
          title: 'STEP 3: VITAL FEW ROOT-CAUSE PRIORITIZATION',
          description: `Primary Cause: ${rows[0].cause} (${rows[0].pctShare}% share) · ${vitalFew.length} Vital Few item(s)`,
          subMode: 'PARETO',
          topCause: rows[0],
          vitalFew,
          totalFrequency: round(totalFreq, 2),
          rows,
        },
      ],
    };
  }

  // FMEA mode
  if (!Array.isArray(fmeaItems) || fmeaItems.length === 0) {
    return { error: 'FMEA requires at least 1 failure mode entry.' };
  }
  const evaluated = [];
  for (let i = 0; i < fmeaItems.length; i++) {
    const it = fmeaItems[i] || {};
    const failureMode = String(it.failureMode || `Failure Mode ${i + 1}`).trim();
    const s = Number(it.severity);
    const o = Number(it.occurrence);
    const d = Number(it.detection);
    if (
      !Number.isFinite(s) ||
      s < 1 ||
      s > 10 ||
      !Number.isFinite(o) ||
      o < 1 ||
      o > 10 ||
      !Number.isFinite(d) ||
      d < 1 ||
      d > 10
    ) {
      return { error: `FMEA "${failureMode}" requires Severity (S), Occurrence (O), and Detection (D) scores between 1 and 10.` };
    }
    const rpn = round(s * o * d, 2);
    const riskTier = rpn >= 200 ? 'CRITICAL' : rpn >= 100 ? 'HIGH' : rpn >= 50 ? 'MODERATE' : 'LOW';
    evaluated.push({
      failureMode,
      severity: s,
      occurrence: o,
      detection: d,
      rpn,
      riskTier,
    });
  }

  const ranked = [...evaluated]
    .sort((a, b) => b.rpn - a.rpn)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));
  const totalRPN = round(ranked.reduce((acc, r) => acc + r.rpn, 0), 2);
  const highestItem = ranked[0];

  return {
    mode: 'FMEA_PARETO',
    method: 'FMEA_PARETO',
    subMode: 'FMEA',
    rows: ranked,
    highestRPN: highestItem.rpn,
    highestFailureMode: highestItem.failureMode,
    totalRPN,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: FAILURE MODES & S / O / D RATINGS (1–10 SCALE)',
        description: `${ranked.length} failure modes · RPN = Severity × Occurrence × Detection`,
        subMode: 'FMEA',
        rawItems: evaluated,
      },
      {
        type: 'FMEA_TABLE',
        title: 'STEP 2: RISK PRIORITY NUMBER (RPN) CALCULATION & RANKING',
        description: `Ranked descending · Total RPN = ${totalRPN}`,
        rows: ranked,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 3: CORRECTIVE ACTION PRIORITY SUMMARY',
        description: `Highest Priority: ${highestItem.failureMode} (RPN = ${highestItem.rpn}, ${highestItem.riskTier})`,
        subMode: 'FMEA',
        highestItem,
        highestRPN: highestItem.rpn,
        totalRPN,
        rows: ranked,
      },
    ],
  };
}

/* ── 5. Process Capability & SPC Control Charts ── */
export function solveCapabilitySPC({
  subMode = 'CAPABILITY',
  usl = 52,
  lsl = 48,
  processMean = 50.2,
  processStdDev = 0.45,
  overallStdDev = '',
  chartType = 'XBAR_R',
  subgroupSize = 5,
  subgroups = [],
}) {
  const sm = String(subMode || 'CAPABILITY').toUpperCase();

  if (sm === 'SPC') {
    const ct = String(chartType || 'XBAR_R').toUpperCase();
    const n = parseInt(subgroupSize, 10);

    if (ct === 'XBAR_R') {
      if (!XBAR_R_CONSTANTS[n]) {
        return { error: 'X-bar & R charts support subgroup sizes n from 2 to 10.' };
      }
      if (!Array.isArray(subgroups) || subgroups.length < 2) {
        return { error: 'Please enter at least 2 subgroups for X-bar & R control charting.' };
      }

      const parsed = [];
      for (let i = 0; i < subgroups.length; i++) {
        const sg = subgroups[i] || {};
        const label = String(sg.label || `S${i + 1}`).trim();
        let xbar = Number(sg.mean);
        let range = Number(sg.range);

        if (Array.isArray(sg.samples) && sg.samples.length > 0) {
          const nums = sg.samples.map((v) => Number(v));
          if (nums.some((v) => !Number.isFinite(v))) {
            return { error: `Subgroup ${label} contains invalid numeric measurements.` };
          }
          xbar = nums.reduce((a, b) => a + b, 0) / nums.length;
          range = Math.max(...nums) - Math.min(...nums);
        }

        if (!Number.isFinite(xbar) || !Number.isFinite(range) || range < 0) {
          return { error: `Subgroup ${label} requires a valid numeric mean X̄ and range R ≥ 0.` };
        }
        parsed.push({ label, mean: xbar, range });
      }

      const { A2, D3, D4, d2 } = XBAR_R_CONSTANTS[n];
      const grandMean = parsed.reduce((acc, r) => acc + r.mean, 0) / parsed.length;
      const rBar = parsed.reduce((acc, r) => acc + r.range, 0) / parsed.length;

      const xBarUCL = grandMean + A2 * rBar;
      const xBarLCL = grandMean - A2 * rBar;
      const rUCL = D4 * rBar;
      const rLCL = D3 * rBar;
      const estimatedSigma = rBar / d2;

      const flagged = parsed.map((row) => {
        const xOut = row.mean > xBarUCL + 1e-9 || row.mean < xBarLCL - 1e-9;
        const rOut = row.range > rUCL + 1e-9 || row.range < rLCL - 1e-9;
        return {
          label: row.label,
          mean: round(row.mean, 4),
          range: round(row.range, 4),
          xBarStatus: xOut ? 'OUT OF CONTROL' : 'IN CONTROL',
          rStatus: rOut ? 'OUT OF CONTROL' : 'IN CONTROL',
          inControl: !xOut && !rOut,
        };
      });

      const oocList = flagged.filter((f) => !f.inControl).map((f) => f.label);

      return {
        mode: 'CAPABILITY_SPC',
        method: 'CAPABILITY_SPC',
        subMode: 'SPC',
        chartType: 'XBAR_R',
        subgroupSize: n,
        constants: { A2, D3, D4, d2 },
        grandMean: round(grandMean, 4),
        rBar: round(rBar, 4),
        xBarUCL: round(xBarUCL, 4),
        xBarLCL: round(xBarLCL, 4),
        rUCL: round(rUCL, 4),
        rLCL: round(rLCL, 4),
        estimatedSigma: round(estimatedSigma, 4),
        rows: flagged,
        outOfControlCount: oocList.length,
        outOfControlSubgroups: oocList,
        processInControl: oocList.length === 0,
        steps: [
          {
            type: 'GIVEN',
            title: 'STEP 1: SUBGROUP MEANS (X̄) & RANGES (R)',
            description: `X̄ & R Chart · ${parsed.length} subgroups · n = ${n} (A₂=${A2}, D₃=${D3}, D₄=${D4})`,
            subMode: 'SPC',
            chartType: 'XBAR_R',
            rows: flagged,
          },
          {
            type: 'SPC_CHART_TABLE',
            title: 'STEP 2: CONTROL LIMITS & OUT-OF-CONTROL EVALUATION',
            description: `X̄ Limits [${round(xBarLCL, 4)}, ${round(xBarUCL, 4)}] · R Limits [${round(rLCL, 4)}, ${round(rUCL, 4)}]`,
            chartType: 'XBAR_R',
            limits: {
              grandMean: round(grandMean, 4),
              xBarUCL: round(xBarUCL, 4),
              xBarLCL: round(xBarLCL, 4),
              rBar: round(rBar, 4),
              rUCL: round(rUCL, 4),
              rLCL: round(rLCL, 4),
            },
            rows: flagged,
          },
          {
            type: 'FINAL_ANSWER',
            title: 'STEP 3: STATISTICAL PROCESS CONTROL STATUS',
            description:
              oocList.length === 0
                ? 'All subgroups lie within 3σ control limits (PROCESS IN STATISTICAL CONTROL).'
                : `${oocList.length} subgroup(s) out of control: ${oocList.join(', ')}`,
            subMode: 'SPC',
            chartType: 'XBAR_R',
            xBarUCL: round(xBarUCL, 4),
            xBarLCL: round(xBarLCL, 4),
            rUCL: round(rUCL, 4),
            rLCL: round(rLCL, 4),
            grandMean: round(grandMean, 4),
            rBar: round(rBar, 4),
            estimatedSigma: round(estimatedSigma, 4),
            outOfControlCount: oocList.length,
            outOfControlSubgroups: oocList,
            processInControl: oocList.length === 0,
          },
        ],
      };
    }

    if (ct === 'P_CHART') {
      if (!Number.isFinite(n) || n < 1) {
        return { error: 'p-Chart requires a positive constant sample size n.' };
      }
      if (!Array.isArray(subgroups) || subgroups.length < 2) {
        return { error: 'p-Chart requires at least 2 inspected samples.' };
      }
      const parsed = [];
      for (let i = 0; i < subgroups.length; i++) {
        const sg = subgroups[i] || {};
        const label = String(sg.label || `S${i + 1}`).trim();
        const defCount = Number(sg.defectives ?? sg.count ?? 0);
        if (!Number.isFinite(defCount) || defCount < 0 || defCount > n) {
          return { error: `Sample ${label} defectives must be between 0 and sample size n (${n}).` };
        }
        parsed.push({ label, defectives: defCount, p: defCount / n });
      }
      const totalDefectives = parsed.reduce((a, r) => a + r.defectives, 0);
      const pBar = totalDefectives / (parsed.length * n);
      const se = Math.sqrt((pBar * (1 - pBar)) / n);
      const ucl = Math.min(1, pBar + 3 * se);
      const lcl = Math.max(0, pBar - 3 * se);

      const flagged = parsed.map((row) => {
        const out = row.p > ucl + 1e-9 || row.p < lcl - 1e-9;
        return {
          label: row.label,
          defectives: row.defectives,
          proportion: round(row.p, 4),
          inControl: !out,
          status: out ? 'OUT OF CONTROL' : 'IN CONTROL',
        };
      });
      const oocList = flagged.filter((f) => !f.inControl).map((f) => f.label);

      return {
        mode: 'CAPABILITY_SPC',
        method: 'CAPABILITY_SPC',
        subMode: 'SPC',
        chartType: 'P_CHART',
        subgroupSize: n,
        centerLine: round(pBar, 4),
        ucl: round(ucl, 4),
        lcl: round(lcl, 4),
        rows: flagged,
        outOfControlCount: oocList.length,
        outOfControlSubgroups: oocList,
        processInControl: oocList.length === 0,
        steps: [
          {
            type: 'GIVEN',
            title: 'STEP 1: ATTRIBUTE SAMPLE DEFECTIVES (p-CHART)',
            description: `${parsed.length} samples · Sample size n = ${n}`,
            subMode: 'SPC',
            chartType: 'P_CHART',
            rows: flagged,
          },
          {
            type: 'SPC_CHART_TABLE',
            title: 'STEP 2: PROPORTION CONTROL LIMITS (CL / UCL / LCL)',
            description: `p̄ = ${round(pBar, 4)} · LCL = ${round(lcl, 4)} · UCL = ${round(ucl, 4)}`,
            chartType: 'P_CHART',
            limits: { centerLine: round(pBar, 4), ucl: round(ucl, 4), lcl: round(lcl, 4) },
            rows: flagged,
          },
          {
            type: 'FINAL_ANSWER',
            title: 'STEP 3: p-CHART STATISTICAL CONTROL VERDICT',
            description:
              oocList.length === 0
                ? 'All sample proportions lie within control limits (IN CONTROL).'
                : `${oocList.length} sample(s) out of control: ${oocList.join(', ')}`,
            subMode: 'SPC',
            chartType: 'P_CHART',
            centerLine: round(pBar, 4),
            ucl: round(ucl, 4),
            lcl: round(lcl, 4),
            outOfControlCount: oocList.length,
            outOfControlSubgroups: oocList,
            processInControl: oocList.length === 0,
          },
        ],
      };
    }

    if (ct === 'C_CHART') {
      if (!Array.isArray(subgroups) || subgroups.length < 2) {
        return { error: 'c-Chart requires at least 2 inspected inspection units.' };
      }
      const parsed = [];
      for (let i = 0; i < subgroups.length; i++) {
        const sg = subgroups[i] || {};
        const label = String(sg.label || `U${i + 1}`).trim();
        const cnt = Number(sg.defectives ?? sg.count ?? 0);
        if (!Number.isFinite(cnt) || cnt < 0) {
          return { error: `Unit ${label} defect count must be a non-negative number.` };
        }
        parsed.push({ label, count: cnt });
      }
      const cBar = parsed.reduce((a, r) => a + r.count, 0) / parsed.length;
      const se = Math.sqrt(cBar);
      const ucl = cBar + 3 * se;
      const lcl = Math.max(0, cBar - 3 * se);
      const flagged = parsed.map((row) => {
        const out = row.count > ucl + 1e-9 || row.count < lcl - 1e-9;
        return {
          label: row.label,
          count: row.count,
          inControl: !out,
          status: out ? 'OUT OF CONTROL' : 'IN CONTROL',
        };
      });
      const oocList = flagged.filter((f) => !f.inControl).map((f) => f.label);

      return {
        mode: 'CAPABILITY_SPC',
        method: 'CAPABILITY_SPC',
        subMode: 'SPC',
        chartType: 'C_CHART',
        centerLine: round(cBar, 4),
        ucl: round(ucl, 4),
        lcl: round(lcl, 4),
        rows: flagged,
        outOfControlCount: oocList.length,
        outOfControlSubgroups: oocList,
        processInControl: oocList.length === 0,
        steps: [
          {
            type: 'GIVEN',
            title: 'STEP 1: NONCONFORMITY COUNTS PER UNIT (c-CHART)',
            description: `${parsed.length} inspection units`,
            subMode: 'SPC',
            chartType: 'C_CHART',
            rows: flagged,
          },
          {
            type: 'SPC_CHART_TABLE',
            title: 'STEP 2: DEFECT COUNT CONTROL LIMITS (CL / UCL / LCL)',
            description: `c̄ = ${round(cBar, 4)} · LCL = ${round(lcl, 4)} · UCL = ${round(ucl, 4)}`,
            chartType: 'C_CHART',
            limits: { centerLine: round(cBar, 4), ucl: round(ucl, 4), lcl: round(lcl, 4) },
            rows: flagged,
          },
          {
            type: 'FINAL_ANSWER',
            title: 'STEP 3: c-CHART STATISTICAL CONTROL VERDICT',
            description:
              oocList.length === 0
                ? 'All inspection units lie within control limits (IN CONTROL).'
                : `${oocList.length} unit(s) out of control: ${oocList.join(', ')}`,
            subMode: 'SPC',
            chartType: 'C_CHART',
            centerLine: round(cBar, 4),
            ucl: round(ucl, 4),
            lcl: round(lcl, 4),
            outOfControlCount: oocList.length,
            outOfControlSubgroups: oocList,
            processInControl: oocList.length === 0,
          },
        ],
      };
    }

    if (ct === 'I_MR') {
      if (!Array.isArray(subgroups) || subgroups.length < 3) {
        return { error: 'I–MR chart requires at least 3 individual observations.' };
      }
      const parsed = [];
      for (let i = 0; i < subgroups.length; i++) {
        const sg = subgroups[i] || {};
        const label = String(sg.label || `X${i + 1}`).trim();
        const val = Number(sg.value ?? sg.mean ?? sg.count);
        if (!Number.isFinite(val)) {
          return { error: `Observation ${label} must be a valid number.` };
        }
        const mr = i === 0 ? null : Math.abs(val - parsed[i - 1].value);
        parsed.push({ label, value: val, mr });
      }
      const xBar = parsed.reduce((a, r) => a + r.value, 0) / parsed.length;
      const mrs = parsed.slice(1).map((r) => r.mr);
      const mrBar = mrs.reduce((a, b) => a + b, 0) / mrs.length;
      // Constants for moving range span n=2: E2 = 3 / d2 = 2.660, D3 = 0, D4 = 3.267, d2 = 1.128
      const d2 = 1.128;
      const e2 = 2.66;
      const d4 = 3.267;
      const iUCL = xBar + e2 * mrBar;
      const iLCL = xBar - e2 * mrBar;
      const mrUCL = d4 * mrBar;
      const mrLCL = 0;
      const estimatedSigma = mrBar / d2;

      const flagged = parsed.map((row) => {
        const iOut = row.value > iUCL + 1e-9 || row.value < iLCL - 1e-9;
        const mrOut = row.mr !== null && (row.mr > mrUCL + 1e-9 || row.mr < mrLCL - 1e-9);
        return {
          label: row.label,
          value: round(row.value, 4),
          mr: row.mr !== null ? round(row.mr, 4) : null,
          iStatus: iOut ? 'OUT OF CONTROL' : 'IN CONTROL',
          mrStatus: row.mr === null ? '—' : mrOut ? 'OUT OF CONTROL' : 'IN CONTROL',
          inControl: !iOut && !mrOut,
        };
      });
      const oocList = flagged.filter((f) => !f.inControl).map((f) => f.label);

      return {
        mode: 'CAPABILITY_SPC',
        method: 'CAPABILITY_SPC',
        subMode: 'SPC',
        chartType: 'I_MR',
        centerLine: round(xBar, 4),
        iUCL: round(iUCL, 4),
        iLCL: round(iLCL, 4),
        mrBar: round(mrBar, 4),
        mrUCL: round(mrUCL, 4),
        mrLCL: 0,
        ucl: round(iUCL, 4),
        lcl: round(iLCL, 4),
        estimatedSigma: round(estimatedSigma, 4),
        rows: flagged,
        outOfControlCount: oocList.length,
        outOfControlSubgroups: oocList,
        processInControl: oocList.length === 0,
        steps: [
          {
            type: 'GIVEN',
            title: 'STEP 1: INDIVIDUALS (I) & MOVING RANGES (MR)',
            description: `I–MR Chart · ${parsed.length} observations · d₂ = 1.128, E₂ = 2.660, D₄ = 3.267`,
            subMode: 'SPC',
            chartType: 'I_MR',
            rows: flagged,
          },
          {
            type: 'SPC_CHART_TABLE',
            title: 'STEP 2: I–MR CONTROL LIMITS & EVALUATION',
            description: `I Limits [${round(iLCL, 4)}, ${round(iUCL, 4)}] · MR Limits [0, ${round(mrUCL, 4)}]`,
            chartType: 'I_MR',
            limits: {
              centerLine: round(xBar, 4),
              iUCL: round(iUCL, 4),
              iLCL: round(iLCL, 4),
              mrBar: round(mrBar, 4),
              mrUCL: round(mrUCL, 4),
              mrLCL: 0,
            },
            rows: flagged,
          },
          {
            type: 'FINAL_ANSWER',
            title: 'STEP 3: I–MR STATISTICAL CONTROL VERDICT',
            description:
              oocList.length === 0
                ? 'All individuals and moving ranges lie within 3σ control limits (IN CONTROL).'
                : `${oocList.length} observation(s) out of control: ${oocList.join(', ')}`,
            subMode: 'SPC',
            chartType: 'I_MR',
            centerLine: round(xBar, 4),
            ucl: round(iUCL, 4),
            lcl: round(iLCL, 4),
            mrBar: round(mrBar, 4),
            mrUCL: round(mrUCL, 4),
            mrLCL: 0,
            estimatedSigma: round(estimatedSigma, 4),
            outOfControlCount: oocList.length,
            outOfControlSubgroups: oocList,
            processInControl: oocList.length === 0,
          },
        ],
      };
    }

    if (ct === 'U_CHART') {
      if (!Array.isArray(subgroups) || subgroups.length < 2) {
        return { error: 'u-Chart requires at least 2 inspection lots.' };
      }
      const parsed = [];
      let totalDefects = 0;
      let totalUnits = 0;
      for (let i = 0; i < subgroups.length; i++) {
        const sg = subgroups[i] || {};
        const label = String(sg.label || `L${i + 1}`).trim();
        const cnt = Number(sg.defectives ?? sg.count ?? 0);
        const lotN = Number(sg.n ?? sg.sampleSize ?? (Number.isFinite(n) && n > 0 ? n : 1));
        if (!Number.isFinite(cnt) || cnt < 0) {
          return { error: `Lot ${label} defect count must be non-negative.` };
        }
        if (!Number.isFinite(lotN) || lotN <= 0) {
          return { error: `Lot ${label} sample size n must be greater than zero.` };
        }
        totalDefects += cnt;
        totalUnits += lotN;
        parsed.push({ label, count: cnt, n: lotN, u: cnt / lotN });
      }
      const uBar = totalDefects / totalUnits;
      const flagged = parsed.map((row) => {
        const se = Math.sqrt(uBar / row.n);
        const ucl = uBar + 3 * se;
        const lcl = Math.max(0, uBar - 3 * se);
        const out = row.u > ucl + 1e-9 || row.u < lcl - 1e-9;
        return {
          label: row.label,
          count: row.count,
          n: row.n,
          u: round(row.u, 4),
          ucl: round(ucl, 4),
          lcl: round(lcl, 4),
          inControl: !out,
          status: out ? 'OUT OF CONTROL' : 'IN CONTROL',
        };
      });
      const oocList = flagged.filter((f) => !f.inControl).map((f) => f.label);
      const avgN = totalUnits / parsed.length;
      const avgSe = Math.sqrt(uBar / avgN);
      const avgUcl = uBar + 3 * avgSe;
      const avgLcl = Math.max(0, uBar - 3 * avgSe);

      return {
        mode: 'CAPABILITY_SPC',
        method: 'CAPABILITY_SPC',
        subMode: 'SPC',
        chartType: 'U_CHART',
        centerLine: round(uBar, 4),
        ucl: round(avgUcl, 4),
        lcl: round(avgLcl, 4),
        totalDefects,
        totalUnits,
        rows: flagged,
        outOfControlCount: oocList.length,
        outOfControlSubgroups: oocList,
        processInControl: oocList.length === 0,
        steps: [
          {
            type: 'GIVEN',
            title: 'STEP 1: DEFECTS PER UNIT WITH VARIABLE LOT SIZE (u-CHART)',
            description: `${parsed.length} lots · Total Defects = ${totalDefects} · Total Units = ${totalUnits} · ū = ${round(uBar, 4)}`,
            subMode: 'SPC',
            chartType: 'U_CHART',
            rows: flagged,
          },
          {
            type: 'SPC_CHART_TABLE',
            title: 'STEP 2: VARIABLE-n CONTROL LIMITS (UCLᵢ / LCLᵢ)',
            description: `ū = ${round(uBar, 4)} · UCLᵢ = ū + 3√(ū/nᵢ) · LCLᵢ = max(0, ū − 3√(ū/nᵢ))`,
            chartType: 'U_CHART',
            limits: { centerLine: round(uBar, 4), ucl: round(avgUcl, 4), lcl: round(avgLcl, 4) },
            rows: flagged,
          },
          {
            type: 'FINAL_ANSWER',
            title: 'STEP 3: u-CHART STATISTICAL CONTROL VERDICT',
            description:
              oocList.length === 0
                ? 'All inspection lots lie within variable-n 3σ control limits (IN CONTROL).'
                : `${oocList.length} lot(s) out of control: ${oocList.join(', ')}`,
            subMode: 'SPC',
            chartType: 'U_CHART',
            centerLine: round(uBar, 4),
            ucl: round(avgUcl, 4),
            lcl: round(avgLcl, 4),
            outOfControlCount: oocList.length,
            outOfControlSubgroups: oocList,
            processInControl: oocList.length === 0,
          },
        ],
      };
    }

    return { error: `Unsupported control chart type "${chartType}".` };
  }

  // CAPABILITY mode
  const U = Number(usl);
  const L = Number(lsl);
  const mu = Number(processMean);
  const sigma = Number(processStdDev);

  if (![U, L, mu, sigma].every((v) => Number.isFinite(v))) {
    return { error: 'USL, LSL, Process Mean, and Process Standard Deviation must all be valid numbers.' };
  }
  if (U <= L) {
    return { error: 'Upper Specification Limit (USL) must be strictly greater than Lower Specification Limit (LSL).' };
  }
  if (sigma <= 0) {
    return { error: 'Process Standard Deviation (σ) must be greater than zero.' };
  }

  const cp = (U - L) / (6 * sigma);
  const cpu = (U - mu) / (3 * sigma);
  const cpl = (mu - L) / (3 * sigma);
  const cpk = Math.min(cpu, cpl);

  const zUpper = (U - mu) / sigma;
  const zLower = (mu - L) / sigma;
  const zMin = Math.min(zUpper, zLower);

  const pAboveUsl = upperNormalTail(zUpper);
  const pBelowLsl = upperNormalTail(zLower);
  const totalDefectRate = Math.min(1, pAboveUsl + pBelowLsl);
  const dpmo = totalDefectRate * 1_000_000;
  const yieldPct = (1 - totalDefectRate) * 100;
  const sigmaLevel = 3 * cpk;
  const verdict = cpk >= 1.33 ? 'CAPABLE (Cpk ≥ 1.33)' : cpk >= 1.0 ? 'MARGINALLY CAPABLE (1.00 ≤ Cpk < 1.33)' : 'INCAPABLE (Cpk < 1.00)';

  const rawOverall = overallStdDev !== '' && overallStdDev !== null && overallStdDev !== undefined ? Number(overallStdDev) : null;
  const hasOverall = rawOverall !== null && Number.isFinite(rawOverall) && rawOverall > 0;
  const pp = hasOverall ? (U - L) / (6 * rawOverall) : null;
  const ppu = hasOverall ? (U - mu) / (3 * rawOverall) : null;
  const ppl = hasOverall ? (mu - L) / (3 * rawOverall) : null;
  const ppk = hasOverall ? Math.min(ppu, ppl) : null;

  return {
    mode: 'CAPABILITY_SPC',
    method: 'CAPABILITY_SPC',
    subMode: 'CAPABILITY',
    usl: round(U, 4),
    lsl: round(L, 4),
    processMean: round(mu, 4),
    processStdDev: round(sigma, 4),
    overallStdDev: hasOverall ? round(rawOverall, 4) : null,
    cp: round(cp, 4),
    cpu: round(cpu, 4),
    cpl: round(cpl, 4),
    cpk: round(cpk, 4),
    pp: pp !== null ? round(pp, 4) : null,
    ppu: ppu !== null ? round(ppu, 4) : null,
    ppl: ppl !== null ? round(ppl, 4) : null,
    ppk: ppk !== null ? round(ppk, 4) : null,
    zUpper: round(zUpper, 4),
    zLower: round(zLower, 4),
    zMin: round(zMin, 4),
    sigmaLevel: round(sigmaLevel, 3),
    yieldPct: round(yieldPct, 4),
    dpmo: round(dpmo, 2),
    verdict,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: SPECIFICATION LIMITS & PROCESS DISTRIBUTION',
        description: `LSL = ${L} · USL = ${U} · μ = ${mu} · σ_within = ${sigma}${hasOverall ? ` · σ_overall = ${rawOverall}` : ''}`,
        subMode: 'CAPABILITY',
        usl: round(U, 4),
        lsl: round(L, 4),
        processMean: round(mu, 4),
        processStdDev: round(sigma, 4),
        overallStdDev: hasOverall ? round(rawOverall, 4) : null,
      },
      {
        type: 'CAPABILITY_STEPS',
        title: `STEP 2: CAPABILITY (${hasOverall ? 'C_p/C_pk & P_p/P_pk' : 'C_p/C_pk'}) & TAIL DEFECTS`,
        description: `C_p = ${round(cp, 4)} · C_pk = ${round(cpk, 4)}${hasOverall ? ` · P_p = ${round(pp, 4)} · P_pk = ${round(ppk, 4)}` : ''}`,
        cp: round(cp, 4),
        cpu: round(cpu, 4),
        cpl: round(cpl, 4),
        cpk: round(cpk, 4),
        pp: pp !== null ? round(pp, 4) : null,
        ppu: ppu !== null ? round(ppu, 4) : null,
        ppl: ppl !== null ? round(ppl, 4) : null,
        ppk: ppk !== null ? round(ppk, 4) : null,
        zUpper: round(zUpper, 4),
        zLower: round(zLower, 4),
        sigmaLevel: round(sigmaLevel, 3),
        yieldPct: round(yieldPct, 4),
        dpmo: round(dpmo, 2),
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 3: PROCESS CAPABILITY & SIX SIGMA SUMMARY',
        description: `C_pk = ${round(cpk, 4)}${hasOverall ? ` · P_pk = ${round(ppk, 4)}` : ''} · DPMO = ${round(dpmo, 2)} (${verdict})`,
        subMode: 'CAPABILITY',
        cp: round(cp, 4),
        cpu: round(cpu, 4),
        cpl: round(cpl, 4),
        cpk: round(cpk, 4),
        pp: pp !== null ? round(pp, 4) : null,
        ppk: ppk !== null ? round(ppk, 4) : null,
        sigmaLevel: round(sigmaLevel, 3),
        yieldPct: round(yieldPct, 4),
        dpmo: round(dpmo, 2),
        verdict,
      },
    ],
  };
}

/* ── 6. TPM Preventive Maintenance (PM Cost & Weibull) & SMED Changeover ── */
export function solveTpmPmSmed(payload = {}) {
  const subMode = String(payload.subMode || 'PM_WEIBULL').toUpperCase();

  if (subMode === 'SMED') {
    const plannedShiftMin = Number(payload.plannedShiftMin ?? 480);
    const changeoversPerShift = Number(payload.changeoversPerShift ?? 4);
    const rawTasks = Array.isArray(payload.smedTasks) ? payload.smedTasks : [];

    if (!Number.isFinite(plannedShiftMin) || plannedShiftMin <= 0) {
      return { error: 'Planned Shift Time must be greater than zero.' };
    }
    if (!Number.isFinite(changeoversPerShift) || changeoversPerShift <= 0) {
      return { error: 'Changeovers per Shift must be greater than zero.' };
    }
    if (rawTasks.length < 1) {
      return { error: 'SMED analysis requires at least 1 changeover task.' };
    }

    let beforeInternalMin = 0;
    let beforeExternalMin = 0;
    let afterInternalMin = 0;
    let afterExternalMin = 0;

    const tasks = [];
    for (let i = 0; i < rawTasks.length; i++) {
      const t = rawTasks[i] || {};
      const name = String(t.name || `Task ${i + 1}`).trim();
      const bMin = Number(t.beforeMinutes);
      const aMin = Number(t.afterMinutes);
      const bType = t.beforeType === 'EXTERNAL' ? 'EXTERNAL' : 'INTERNAL';
      const aType = t.afterType === 'EXTERNAL' ? 'EXTERNAL' : 'INTERNAL';
      if (!Number.isFinite(bMin) || bMin < 0 || !Number.isFinite(aMin) || aMin < 0) {
        return { error: `Task "${name}" minutes must be valid non-negative numbers.` };
      }
      if (bType === 'INTERNAL') beforeInternalMin += bMin;
      else beforeExternalMin += bMin;

      if (aType === 'INTERNAL') afterInternalMin += aMin;
      else afterExternalMin += aMin;

      const bInt = bType === 'INTERNAL' ? bMin : 0;
      const aInt = aType === 'INTERNAL' ? aMin : 0;
      tasks.push({
        name,
        beforeMinutes: round(bMin, 2),
        beforeType: bType,
        afterMinutes: round(aMin, 2),
        afterType: aType,
        internalSaved: round(bInt - aInt, 2),
        convertedToExternal: bType === 'INTERNAL' && aType === 'EXTERNAL',
      });
    }

    const internalReductionMin = beforeInternalMin - afterInternalMin;
    const internalReductionPct = beforeInternalMin > 0 ? (internalReductionMin / beforeInternalMin) * 100 : 0;
    const totalBeforeMin = beforeInternalMin + beforeExternalMin;
    const totalAfterMin = afterInternalMin + afterExternalMin;
    const totalSavedMin = totalBeforeMin - totalAfterMin;
    const shiftMinutesRecovered = internalReductionMin * changeoversPerShift;
    const availabilityGainPct = (shiftMinutesRecovered / plannedShiftMin) * 100;

    return {
      mode: 'TPM_PM_SMED',
      method: 'TPM_PM_SMED',
      subMode: 'SMED',
      plannedShiftMin: round(plannedShiftMin, 2),
      changeoversPerShift: round(changeoversPerShift, 2),
      beforeInternalMin: round(beforeInternalMin, 2),
      beforeExternalMin: round(beforeExternalMin, 2),
      afterInternalMin: round(afterInternalMin, 2),
      afterExternalMin: round(afterExternalMin, 2),
      internalReductionMin: round(internalReductionMin, 2),
      internalReductionPct: round(internalReductionPct, 2),
      totalBeforeMin: round(totalBeforeMin, 2),
      totalAfterMin: round(totalAfterMin, 2),
      totalSavedMin: round(totalSavedMin, 2),
      shiftMinutesRecovered: round(shiftMinutesRecovered, 2),
      availabilityGainPct: round(availabilityGainPct, 2),
      tasks,
      steps: [
        {
          type: 'GIVEN',
          title: 'STEP 1: SMED TASK CLASSIFICATION (INTERNAL VS. EXTERNAL)',
          description: `${tasks.length} setup tasks · ${changeoversPerShift} changeovers / ${plannedShiftMin} min shift`,
          subMode: 'SMED',
          tasks,
        },
        {
          type: 'SMED_BREAKDOWN',
          title: 'STEP 2: INTERNAL / EXTERNAL CONVERSION & STREAMLINING',
          description: `Internal setup: ${round(beforeInternalMin, 2)} min → ${round(afterInternalMin, 2)} min (${round(internalReductionPct, 2)}% reduction)`,
          beforeInternalMin: round(beforeInternalMin, 2),
          beforeExternalMin: round(beforeExternalMin, 2),
          afterInternalMin: round(afterInternalMin, 2),
          afterExternalMin: round(afterExternalMin, 2),
          internalReductionMin: round(internalReductionMin, 2),
          internalReductionPct: round(internalReductionPct, 2),
          totalSavedMin: round(totalSavedMin, 2),
          shiftMinutesRecovered: round(shiftMinutesRecovered, 2),
          availabilityGainPct: round(availabilityGainPct, 2),
        },
        {
          type: 'FINAL_ANSWER',
          title: 'STEP 3: SMED TIME SAVED & PROJECTED AVAILABILITY GAIN',
          description: `Saved ${round(internalReductionMin, 2)} min/changeover (${round(internalReductionPct, 2)}%) · Projected Availability/OEE gain: +${round(availabilityGainPct, 2)}%`,
          subMode: 'SMED',
          internalReductionMin: round(internalReductionMin, 2),
          internalReductionPct: round(internalReductionPct, 2),
          totalSavedMin: round(totalSavedMin, 2),
          shiftMinutesRecovered: round(shiftMinutesRecovered, 2),
          availabilityGainPct: round(availabilityGainPct, 2),
        },
      ],
    };
  }

  // PM_WEIBULL mode
  const pmCost = Number(payload.pmCost);
  const bdCost = Number(payload.bdCost);
  const scheduledPm = Number(payload.scheduledPm ?? 10);
  const completedPm = Number(payload.completedPm ?? 9);
  const rawIntervals = Array.isArray(payload.pmIntervals) ? payload.pmIntervals : [];

  if (!Number.isFinite(pmCost) || pmCost < 0 || !Number.isFinite(bdCost) || bdCost < 0) {
    return { error: 'Planned PM Cost and Unplanned Breakdown Cost must be non-negative numbers.' };
  }
  if (!Number.isFinite(scheduledPm) || scheduledPm <= 0 || !Number.isFinite(completedPm) || completedPm < 0) {
    return { error: 'Scheduled PM count must be > 0 and Completed PM count must be ≥ 0.' };
  }
  if (rawIntervals.length < 1) {
    return { error: 'Provide at least 1 candidate PM interval.' };
  }

  const intervals = [];
  for (let i = 0; i < rawIntervals.length; i++) {
    const it = rawIntervals[i] || {};
    const interval = Number(it.interval);
    const failureProb = Number(it.failureProb);
    if (!Number.isFinite(interval) || interval <= 0) {
      return { error: `Candidate PM interval row ${i + 1} must be > 0.` };
    }
    if (!Number.isFinite(failureProb) || failureProb < 0 || failureProb > 1) {
      return { error: `Failure probability at interval ${interval} must be between 0 and 1.` };
    }
    const expectedCycleCost = pmCost + failureProb * bdCost;
    const costPerPeriod = expectedCycleCost / interval;
    intervals.push({
      interval: round(interval, 2),
      failureProb: round(failureProb, 4),
      expectedCycleCost: round(expectedCycleCost, 2),
      costPerPeriod: round(costPerPeriod, 2),
    });
  }

  const optimalInterval = [...intervals].sort((a, b) => a.costPerPeriod - b.costPerPeriod)[0];
  const pmCompliancePct = Math.min(100, (completedPm / scheduledPm) * 100);

  // Optional Weibull reliability check
  const hasBeta = payload.weibullBeta !== '' && payload.weibullBeta !== null && payload.weibullBeta !== undefined && String(payload.weibullBeta).trim() !== '';
  const hasEta = payload.weibullEta !== '' && payload.weibullEta !== null && payload.weibullEta !== undefined && String(payload.weibullEta).trim() !== '';
  const hasT = payload.weibullTime !== '' && payload.weibullTime !== null && payload.weibullTime !== undefined && String(payload.weibullTime).trim() !== '';
  const anyWeibull = hasBeta || hasEta || hasT;

  let weibull = null;
  if (anyWeibull) {
    if (!hasBeta || !hasEta || !hasT) {
      return { error: 'Weibull Reliability requires all three parameters: Shape (β > 0), Scale (η > 0), and Mission Time (t ≥ 0).' };
    }
    const rawBeta = Number(payload.weibullBeta);
    const rawEta = Number(payload.weibullEta);
    const rawT = Number(payload.weibullTime);
    if (!Number.isFinite(rawBeta) || rawBeta <= 0) {
      return { error: 'Weibull Shape parameter (β) must be > 0.' };
    }
    if (!Number.isFinite(rawEta) || rawEta <= 0) {
      return { error: 'Weibull Scale parameter (η) must be > 0.' };
    }
    if (!Number.isFinite(rawT) || rawT < 0) {
      return { error: 'Weibull Mission Time (t) must be ≥ 0.' };
    }
    const ratio = rawT / rawEta;
    const r = Math.exp(-(ratio ** rawBeta));
    const f = 1 - r;
    const hazard = rawT === 0 && rawBeta < 1 ? Infinity : (rawBeta / rawEta) * (ratio ** (rawBeta - 1));
    const phase =
      rawBeta < 0.95
        ? 'INFANT MORTALITY (β < 1 — Decreasing Failure Rate)'
        : rawBeta <= 1.05
          ? 'RANDOM / USEFUL LIFE (β ≈ 1 — Constant Failure Rate)'
          : 'WEAR-OUT PHASE (β > 1 — Increasing Failure Rate)';
    weibull = {
      beta: round(rawBeta, 3),
      eta: round(rawEta, 2),
      time: round(rawT, 2),
      reliability: round(r, 5),
      reliabilityPct: round(r * 100, 2),
      unreliabilityPct: round(f * 100, 2),
      hazardRate: Number.isFinite(hazard) ? round(hazard, 6) : '∞',
      phase,
    };
  }

  return {
    mode: 'TPM_PM_SMED',
    method: 'TPM_PM_SMED',
    subMode: 'PM_WEIBULL',
    pmCost: round(pmCost, 2),
    bdCost: round(bdCost, 2),
    scheduledPm,
    completedPm,
    pmCompliancePct: round(pmCompliancePct, 2),
    intervals,
    optimalInterval,
    weibull,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: PM COST PARAMETERS & CANDIDATE INTERVALS',
        description: `Planned PM Cost = ${round(pmCost, 2)} · Unplanned Breakdown Cost = ${round(bdCost, 2)} · PM Compliance = ${round(pmCompliancePct, 2)}%`,
        subMode: 'PM_WEIBULL',
        intervals,
        weibull,
      },
      {
        type: 'PM_COST_TABLE',
        title: 'STEP 2: INTERVAL COST OPTIMIZATION & WEIBULL RELIABILITY',
        description: `Expected Cost/Period = (C_pm + P_fail · C_bd) / T · Optimal T* = ${optimalInterval.interval} (${optimalInterval.costPerPeriod}/period)`,
        intervals,
        optimalInterval,
        pmCompliancePct: round(pmCompliancePct, 2),
        weibull,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 3: TPM PREVENTIVE MAINTENANCE RECOMMENDATION',
        description: `Optimal PM Interval: ${optimalInterval.interval} (${optimalInterval.costPerPeriod}/period) · PM Compliance: ${round(pmCompliancePct, 2)}%`,
        subMode: 'PM_WEIBULL',
        optimalInterval,
        pmCompliancePct: round(pmCompliancePct, 2),
        weibull,
      },
    ],
  };
}
