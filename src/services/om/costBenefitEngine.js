/**
 * Cost–Benefit Analysis Engine (OM)
 * 1. Single-Project Evaluation:
 *    - Present Worth of Benefits, Disbenefits, O&M Costs, and Salvage
 *    - Net Present Value (NPV), Annual Worth (AW), Conventional & Modified BCR
 *    - Internal Rate of Return (IRR), Profitability Index (PI), Simple & Discounted Payback
 *    - ±2% Discount-Rate Sensitivity Snapshot
 * 2. Multi-Alternative Incremental BCR (ΔB / ΔC):
 *    - Do-Nothing screening (BCR ≥ 1), ascending PW(Costs) sort, pairwise ΔB/ΔC elimination
 */

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

function buildSensitivityRates(baseRatePct) {
  const low = Math.max(0, round(baseRatePct - 2, 2));
  const mid = round(baseRatePct, 2);
  const high = round(baseRatePct + 2, 2);
  const set = new Set([low, mid, high]);
  return Array.from(set).sort((a, b) => a - b);
}

function crfFactor(r, n) {
  if (r <= 1e-12) return 1 / n;
  const pow = Math.pow(1 + r, n);
  return (r * pow) / (pow - 1);
}

function computeIRR(cashStream) {
  const hasPos = cashStream.some((c) => c > 0);
  const hasNeg = cashStream.some((c) => c < 0);
  if (!hasPos || !hasNeg) return null;

  const npvAt = (rate) => {
    let sum = 0;
    for (let t = 0; t < cashStream.length; t++) {
      sum += cashStream[t] / Math.pow(1 + rate, t);
    }
    return sum;
  };

  // Search brackets on (-0.95, 5.0]
  const grid = [-0.95, -0.75, -0.5, -0.3, -0.15, -0.05, 0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5, 0.8, 1.2, 2.0, 3.5, 5.0];
  let lo = null;
  let hi = null;
  for (let i = 0; i < grid.length - 1; i++) {
    const f1 = npvAt(grid[i]);
    const f2 = npvAt(grid[i + 1]);
    if (Math.abs(f1) < 1e-7) return round(grid[i] * 100, 3);
    if (f1 * f2 <= 0) {
      lo = grid[i];
      hi = grid[i + 1];
      break;
    }
  }
  if (lo === null || hi === null) return null;

  let fLo = npvAt(lo);
  for (let iter = 0; iter < 80; iter++) {
    const mid = 0.5 * (lo + hi);
    const fMid = npvAt(mid);
    if (Math.abs(fMid) < 1e-7 || hi - lo < 1e-8) {
      return round(mid * 100, 3);
    }
    if (fLo * fMid <= 0) {
      hi = mid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return round(0.5 * (lo + hi) * 100, 3);
}

function evaluateScheduleAtRate({ rPct, horizon, initialInvestment, salvageValue, scheduleRows }) {
  const r = rPct / 100;
  let pvBenefits = 0;
  let pvDisbenefits = 0;
  let pvOM = 0;
  let simpleCum = -initialInvestment;
  let discCum = -initialInvestment;
  let simplePayback = initialInvestment <= 0 ? 0 : null;
  let discountedPayback = initialInvestment <= 0 ? 0 : null;

  const yearRows = scheduleRows.map((row) => {
    const t = row.year;
    const df = Math.pow(1 + r, -t);
    const salHere = t === horizon ? salvageValue : 0;
    const pvB = row.benefit * df;
    const pvD = row.disbenefit * df;
    const pvO = row.omCost * df;
    const pvS = salHere * df;

    pvBenefits += pvB;
    pvDisbenefits += pvD;
    pvOM += pvO;

    const netNominal = row.benefit - row.disbenefit - row.omCost + salHere;
    const netPV = pvB - pvD - pvO + pvS;

    const prevSimple = simpleCum;
    simpleCum += netNominal;
    if (simplePayback === null && simpleCum >= 0 && netNominal > 1e-9) {
      simplePayback = t - 1 + -prevSimple / netNominal;
    }

    const prevDisc = discCum;
    discCum += netPV;
    if (discountedPayback === null && discCum >= 0 && netPV > 1e-9) {
      discountedPayback = t - 1 + -prevDisc / netPV;
    }

    return {
      year: t,
      benefit: round(row.benefit, 2),
      disbenefit: round(row.disbenefit, 2),
      omCost: round(row.omCost, 2),
      salvage: round(salHere, 2),
      discountFactor: round(df, 5),
      netCashFlow: round(netNominal, 2),
      pvNetCashFlow: round(netPV, 2),
      cumulativeDiscCF: round(discCum, 2),
    };
  });

  const pvSalvage = salvageValue * Math.pow(1 + r, -horizon);
  const netBenefitsPW = pvBenefits - pvDisbenefits;
  const netCostsPW = initialInvestment + pvOM - pvSalvage;
  const npv = netBenefitsPW - netCostsPW;
  const crf = crfFactor(r, horizon);
  const annualWorth = npv * crf;
  const conventionalBCR = netCostsPW > 1e-9 ? netBenefitsPW / netCostsPW : null;
  const modNumerator = netBenefitsPW - pvOM;
  const modDenominator = initialInvestment - pvSalvage;
  const modifiedBCR = modDenominator > 1e-9 ? modNumerator / modDenominator : null;
  const profitabilityIndex = initialInvestment > 1e-9 ? 1 + npv / initialInvestment : null;
  const decision = npv >= -1e-6 && (conventionalBCR === null || conventionalBCR >= 1 - 1e-6) ? 'ACCEPT' : 'REJECT';

  return {
    ratePct: round(rPct, 2),
    yearRows,
    pvBenefits: round(pvBenefits, 2),
    pvDisbenefits: round(pvDisbenefits, 2),
    netBenefitsPW: round(netBenefitsPW, 2),
    pvOM: round(pvOM, 2),
    pvSalvage: round(pvSalvage, 2),
    netCostsPW: round(netCostsPW, 2),
    npv: round(npv, 2),
    annualWorth: round(annualWorth, 2),
    conventionalBCR: conventionalBCR === null ? null : round(conventionalBCR, 4),
    modifiedBCR: modifiedBCR === null ? null : round(modifiedBCR, 4),
    profitabilityIndex: profitabilityIndex === null ? null : round(profitabilityIndex, 4),
    simplePaybackYears: simplePayback === null ? null : round(simplePayback, 2),
    discountedPaybackYears: discountedPayback === null ? null : round(discountedPayback, 2),
    decision,
  };
}

export function solveSingleProjectCBA({
  discountRatePct = 8,
  horizon = 5,
  initialInvestment = 100000,
  salvageValue = 10000,
  cashFlowMode = 'UNIFORM',
  annualBenefit = 35000,
  annualDisbenefit = 2000,
  annualOMCost = 6000,
  cashFlows = [],
}) {
  const rPct = Number(discountRatePct);
  const N = parseInt(horizon, 10);
  const I0 = Number(initialInvestment);
  const S = Number(salvageValue);

  if (!Number.isFinite(rPct) || rPct < 0 || rPct > 200) {
    return { error: 'Discount rate must be between 0% and 200%.' };
  }
  if (!Number.isFinite(N) || N < 1 || N > 50) {
    return { error: 'Project horizon must be an integer between 1 and 50 years.' };
  }
  if (!Number.isFinite(I0) || I0 < 0 || !Number.isFinite(S) || S < 0) {
    return { error: 'Initial investment and salvage value must be non-negative numbers.' };
  }

  let scheduleRows = [];
  if (String(cashFlowMode || 'UNIFORM').toUpperCase() === 'CUSTOM') {
    if (!Array.isArray(cashFlows) || cashFlows.length === 0) {
      return { error: 'Please provide custom yearly cash flow rows.' };
    }
    const count = Math.min(N, cashFlows.length);
    for (let t = 0; t < count; t++) {
      const c = cashFlows[t] || {};
      const b = Number(c.benefit ?? 0);
      const d = Number(c.disbenefit ?? 0);
      const om = Number(c.omCost ?? 0);
      if (!Number.isFinite(b) || !Number.isFinite(d) || !Number.isFinite(om) || b < 0 || d < 0 || om < 0) {
        return { error: `Year ${t + 1} benefit, disbenefit, and operating/maintenance cost must be non-negative numbers.` };
      }
      scheduleRows.push({ year: t + 1, benefit: b, disbenefit: d, omCost: om });
    }
  } else {
    const annB = Number(annualBenefit);
    const annD = Number(annualDisbenefit);
    const annOM = Number(annualOMCost);
    if (
      !Number.isFinite(annB) ||
      !Number.isFinite(annD) ||
      !Number.isFinite(annOM) ||
      annB < 0 ||
      annD < 0 ||
      annOM < 0
    ) {
      return { error: 'Annual benefits, disbenefits, and operating/maintenance costs must be non-negative.' };
    }
    for (let t = 1; t <= N; t++) {
      scheduleRows.push({ year: t, benefit: annB, disbenefit: annD, omCost: annOM });
    }
  }

  const effectiveHorizon = scheduleRows.length;
  const baseEval = evaluateScheduleAtRate({
    rPct,
    horizon: effectiveHorizon,
    initialInvestment: I0,
    salvageValue: S,
    scheduleRows,
  });

  const cashStream = [-I0, ...baseEval.yearRows.map((row) => row.netCashFlow)];
  const irrPct = computeIRR(cashStream);

  const sensitivityRates = buildSensitivityRates(rPct);
  const sensitivity = sensitivityRates.map((rate) => {
    const ev = evaluateScheduleAtRate({
      rPct: rate,
      horizon: effectiveHorizon,
      initialInvestment: I0,
      salvageValue: S,
      scheduleRows,
    });
    return {
      ratePct: ev.ratePct,
      isBase: Math.abs(ev.ratePct - round(rPct, 2)) < 1e-6,
      npv: ev.npv,
      annualWorth: ev.annualWorth,
      conventionalBCR: ev.conventionalBCR,
      profitabilityIndex: ev.profitabilityIndex,
      decision: ev.decision,
    };
  });

  return {
    mode: 'SINGLE_PROJECT',
    method: 'SINGLE_PROJECT',
    discountRatePct: round(rPct, 2),
    horizon: effectiveHorizon,
    initialInvestment: round(I0, 2),
    salvageValue: round(S, 2),
    ...baseEval,
    irrPct,
    sensitivity,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: PROJECT CASH FLOW & DISCOUNTING PARAMETERS',
        description: `Discount rate r = ${round(rPct, 2)}% · Horizon N = ${effectiveHorizon} years · Initial Investment I₀ = ${round(I0, 2)}`,
        discountRatePct: round(rPct, 2),
        horizon: effectiveHorizon,
        initialInvestment: round(I0, 2),
        salvageValue: round(S, 2),
        yearRows: baseEval.yearRows,
      },
      {
        type: 'CASH_FLOW_SCHEDULE',
        title: 'STEP 2: DISCOUNTED CASH FLOW & PRESENT WORTH SCHEDULE',
        description: `PV(Net Benefits) = ${baseEval.netBenefitsPW} · PV(Net Costs) = ${baseEval.netCostsPW}`,
        yearRows: baseEval.yearRows,
        summary: baseEval,
      },
      {
        type: 'SENSITIVITY_SNAPSHOT',
        title: 'STEP 3: DISCOUNT-RATE SENSITIVITY SNAPSHOT',
        description: `Evaluating NPV & Conventional BCR across ${sensitivity.map((s) => `${s.ratePct}%`).join(', ')}`,
        sensitivity,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 4: ECONOMIC FEASIBILITY & ACCEPT / REJECT VERDICT',
        description: `Decision: ${baseEval.decision} · NPV = ${baseEval.npv} · Conventional BCR = ${baseEval.conventionalBCR ?? 'N/A'}`,
        ...baseEval,
        irrPct,
        sensitivity,
      },
    ],
  };
}

function evaluateIncrementalAtRate({ rPct, N, parsedAlts }) {
  const r = rPct / 100;
  const pwaFactor = r <= 1e-12 ? N : (1 - Math.pow(1 + r, -N)) / r;
  const pwfSalvage = Math.pow(1 + r, -N);

  const evaluated = parsedAlts.map((alt) => {
    const netBenefitsPW = (alt.annualBenefit - alt.annualDisbenefit) * pwaFactor;
    const costsPW = alt.initialCost + alt.annualOMCost * pwaFactor - alt.salvageValue * pwfSalvage;
    const npv = netBenefitsPW - costsPW;
    const bcr = costsPW > 1e-9 ? netBenefitsPW / costsPW : netBenefitsPW >= 0 ? Infinity : -Infinity;
    const passesDoNothing = bcr >= 1 - 1e-6;
    return {
      name: alt.name,
      initialCost: round(alt.initialCost, 2),
      annualBenefit: round(alt.annualBenefit, 2),
      annualDisbenefit: round(alt.annualDisbenefit, 2),
      annualOMCost: round(alt.annualOMCost, 2),
      salvageValue: round(alt.salvageValue, 2),
      pwNetBenefits: round(netBenefitsPW, 2),
      pwCosts: round(costsPW, 2),
      npv: round(npv, 2),
      bcr: Number.isFinite(bcr) ? round(bcr, 4) : null,
      passesDoNothing,
    };
  });

  const sorted = [...evaluated].sort((a, b) => a.pwCosts - b.pwCosts);
  const comparisons = [];
  let defender = null;

  for (const cand of sorted) {
    if (!cand.passesDoNothing) {
      comparisons.push({
        defender: 'DO NOTHING',
        challenger: cand.name,
        deltaB: cand.pwNetBenefits,
        deltaC: cand.pwCosts,
        incrementalBCR: cand.bcr,
        acceptedChallenger: false,
        rationale: `${cand.name} fails Do-Nothing threshold (standalone BCR = ${cand.bcr ?? 'N/A'} < 1.0). Eliminated.`,
      });
      continue;
    }

    if (!defender) {
      defender = cand;
      comparisons.push({
        defender: 'DO NOTHING',
        challenger: cand.name,
        deltaB: cand.pwNetBenefits,
        deltaC: cand.pwCosts,
        incrementalBCR: cand.bcr,
        acceptedChallenger: true,
        rationale: `${cand.name} clears Do-Nothing threshold (BCR = ${cand.bcr !== null && cand.bcr !== undefined ? cand.bcr : '∞'} ≥ 1.0) and becomes initial Defender.`,
      });
      continue;
    }

    const deltaB = round(cand.pwNetBenefits - defender.pwNetBenefits, 2);
    const deltaC = round(cand.pwCosts - defender.pwCosts, 2);

    const prevDefName = defender.name;
    let incBCR;
    let accept;
    let rationale;
    if (Math.abs(deltaC) <= 1e-6) {
      accept = deltaB >= 0;
      incBCR = null;
      rationale = accept
        ? `Equal Cost (ΔB = ${deltaB} ≥ 0, ΔC = 0) → Replace ${prevDefName} with ${cand.name}.`
        : `Equal Cost — Dominated (ΔB = ${deltaB} < 0, ΔC = 0) → Retain ${prevDefName}, reject ${cand.name}.`;
    } else {
      incBCR = round(deltaB / deltaC, 4);
      accept = deltaC > 0 ? incBCR >= 1 - 1e-6 : deltaB >= 0;
      rationale = accept
        ? `ΔB / ΔC = ${deltaB} / ${deltaC} = ${incBCR} ≥ 1.0 → Replace ${prevDefName} with ${cand.name}.`
        : `ΔB / ΔC = ${deltaB} / ${deltaC} = ${incBCR} < 1.0 → Retain ${prevDefName}, reject ${cand.name}.`;
    }

    if (accept) defender = cand;

    comparisons.push({
      defender: prevDefName,
      challenger: cand.name,
      deltaB,
      deltaC,
      incrementalBCR: incBCR,
      acceptedChallenger: accept,
      rationale,
    });
  }

  return {
    ratePct: round(rPct, 2),
    evaluated: sorted,
    comparisons,
    optimalAlternative: defender ? defender.name : 'DO NOTHING',
    optimalSummary: defender,
  };
}

export function solveIncrementalBCR({ discountRatePct = 8, horizon = 5, alternatives = [] }) {
  const rPct = Number(discountRatePct);
  const N = parseInt(horizon, 10);

  if (!Number.isFinite(rPct) || rPct < 0 || rPct > 200) {
    return { error: 'Discount rate must be between 0% and 200%.' };
  }
  if (!Number.isFinite(N) || N < 1 || N > 50) {
    return { error: 'Project horizon must be an integer between 1 and 50 years.' };
  }
  if (!Array.isArray(alternatives) || alternatives.length < 2) {
    return { error: 'Incremental Benefit–Cost analysis requires at least 2 mutually exclusive alternatives.' };
  }

  const parsedAlts = [];
  for (let i = 0; i < alternatives.length; i++) {
    const a = alternatives[i] || {};
    const name = String(a.name || `ALT ${i + 1}`).trim();
    const initialCost = Number(a.initialCost ?? 0);
    const annualBenefit = Number(a.annualBenefit ?? 0);
    const annualDisbenefit = Number(a.annualDisbenefit ?? 0);
    const annualOMCost = Number(a.annualOMCost ?? 0);
    const salvageValue = Number(a.salvageValue ?? 0);

    if ([initialCost, annualBenefit, annualDisbenefit, annualOMCost, salvageValue].some((v) => !Number.isFinite(v) || v < 0)) {
      return { error: `All cost, benefit, and salvage fields for ${name} must be non-negative numbers.` };
    }
    parsedAlts.push({ name, initialCost, annualBenefit, annualDisbenefit, annualOMCost, salvageValue });
  }

  const baseResult = evaluateIncrementalAtRate({ rPct, N, parsedAlts });
  const sensitivityRates = buildSensitivityRates(rPct);
  const sensitivity = sensitivityRates.map((rate) => {
    const ev = evaluateIncrementalAtRate({ rPct: rate, N, parsedAlts });
    return {
      ratePct: ev.ratePct,
      isBase: Math.abs(ev.ratePct - round(rPct, 2)) < 1e-6,
      optimalAlternative: ev.optimalAlternative,
      npv: ev.optimalSummary?.npv ?? 0,
      bcr: ev.optimalSummary?.bcr ?? null,
    };
  });

  return {
    mode: 'INCREMENTAL_BCR',
    method: 'INCREMENTAL_BCR',
    discountRatePct: round(rPct, 2),
    horizon: N,
    alternatives: baseResult.evaluated,
    comparisons: baseResult.comparisons,
    optimalAlternative: baseResult.optimalAlternative,
    optimalSummary: baseResult.optimalSummary,
    sensitivity,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: MUTUALLY EXCLUSIVE ALTERNATIVES & DISCOUNT PARAMETERS',
        description: `${parsedAlts.length} alternatives · Discount rate r = ${round(rPct, 2)}% · Horizon N = ${N} years`,
        discountRatePct: round(rPct, 2),
        horizon: N,
        alternatives: parsedAlts,
      },
      {
        type: 'STANDALONE_SCREENING',
        title: 'STEP 2: ASCENDING COST ORDER & DO-NOTHING SCREENING',
        description: 'Sort by Present Worth of Costs and verify individual BCR ≥ 1.0 against Do-Nothing baseline.',
        evaluated: baseResult.evaluated,
      },
      {
        type: 'INCREMENTAL_COMPARISONS',
        title: 'STEP 3: PAIRWISE INCREMENTAL ΔB / ΔC ELIMINATION',
        description: 'Each higher-cost Challenger must achieve incremental ΔB / ΔC ≥ 1.0 to replace the current Defender.',
        comparisons: baseResult.comparisons,
      },
      {
        type: 'SENSITIVITY_SNAPSHOT',
        title: 'STEP 4: DISCOUNT-RATE SENSITIVITY SNAPSHOT',
        description: `Optimal selection stability across ${sensitivity.map((s) => `${s.ratePct}%`).join(', ')}`,
        sensitivity,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 5: OPTIMAL ALTERNATIVE SELECTION',
        description: `Selected Alternative: ${baseResult.optimalAlternative}`,
        optimalAlternative: baseResult.optimalAlternative,
        optimalSummary: baseResult.optimalSummary,
        evaluated: baseResult.evaluated,
        comparisons: baseResult.comparisons,
        sensitivity,
      },
    ],
  };
}
