/**
 * Queueing Theory Engine (OR II)
 * Supports:
 * - Markovian (Exact): M/M/1, M/M/s, M/M/1/K, M/M/s/K
 * - Deterministic & General Single-Server (Exact P–K): M/D/1, M/G/1, M/Ek/1
 * - General Multi-Server Approximation: G/G/c (Kingman / Allen–Cunneen)
 * Computes utilization rho, P0, Pk/P(wait), effective lambda, Ls, Lq, Ws, Wq,
 * optional Markovian state probabilities Pn, derivation formulas, and economic cost analysis.
 */

function factorial(n) {
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function roundNum(v, dp = 6) {
  return Number.isFinite(v) ? Number(v.toFixed(dp)) : v;
}

function normalizeQueueModel(model) {
  const up = String(model || 'M/M/1').trim().toUpperCase();
  if (up === 'M/M/S' || up === 'M/M/C') return { key: 'M/M/S', display: 'M/M/s', forceSingle: false };
  if (up === 'M/M/1/K') return { key: 'M/M/1/K', display: 'M/M/1/K', forceSingle: true };
  if (up === 'M/M/S/K' || up === 'M/M/C/K') return { key: 'M/M/S/K', display: 'M/M/s/K', forceSingle: false };
  if (up === 'M/D/1') return { key: 'M/D/1', display: 'M/D/1', forceSingle: true };
  if (up === 'M/G/1') return { key: 'M/G/1', display: 'M/G/1', forceSingle: true };
  if (up === 'M/EK/1' || up === 'M/E_K/1') return { key: 'M/EK/1', display: 'M/Ek/1', forceSingle: true };
  if (up === 'G/G/C' || up === 'G/G/S') return { key: 'G/G/C', display: 'G/G/c', forceSingle: false };
  if (up === 'G/G/1') return { key: 'G/G/C', display: 'G/G/c', forceSingle: true };
  return { key: 'M/M/1', display: 'M/M/1', forceSingle: true };
}

function computeMMcBase(lambda, mu, c) {
  const r = lambda / mu;
  const rho = lambda / (c * mu);
  let sum = 0;
  for (let n = 0; n < c; n++) {
    sum += Math.pow(r, n) / factorial(n);
  }
  const erlangTerm = (Math.pow(r, c) / factorial(c)) * (1 / (1 - rho));
  const P0 = 1 / (sum + erlangTerm);
  const pWait = erlangTerm * P0;
  const Lq = (P0 * Math.pow(r, c) * rho) / (factorial(c) * Math.pow(1 - rho, 2));
  const Ls = Lq + r;
  const Wq = Lq / lambda;
  const Ws = Wq + 1 / mu;
  return { r, rho, P0, pWait, Lq, Ls, Wq, Ws };
}

export function solveQueueing({
  model = 'M/M/1',
  arrivalRate,
  serviceRate,
  servers = 1,
  capacity = 5,
  serviceStdDev = 0,
  erlangK = 2,
  cvArrival = 1,
  cvService = 1,
  serviceCost = 0,
  waitingCost = 0,
}) {
  const { key: modelKey, display: displayModel, forceSingle } = normalizeQueueModel(model);
  const lambda = Number(arrivalRate);
  const mu = Number(serviceRate);
  const s = forceSingle ? 1 : Math.floor(Number(servers));
  const hasCapacity = modelKey === 'M/M/1/K' || modelKey === 'M/M/S/K';
  const K = hasCapacity ? Math.floor(Number(capacity)) : null;
  const cs = Number(serviceCost) || 0;
  const cw = Number(waitingCost) || 0;

  if (!Number.isFinite(lambda) || lambda <= 0) {
    return { error: 'Arrival rate (λ) must be a positive number (> 0).' };
  }
  if (!Number.isFinite(mu) || mu <= 0) {
    return { error: 'Service rate per server (μ) must be a positive number (> 0).' };
  }
  if (!Number.isInteger(s) || s < 1 || s > 20) {
    return { error: 'Number of servers (s / c) must be an integer between 1 and 20.' };
  }
  if (hasCapacity && (!Number.isInteger(K) || K < s || K > 50)) {
    return { error: `System capacity (K) must be an integer >= number of servers (${s}) and <= 50.` };
  }
  if (cs < 0 || cw < 0) {
    return { error: 'Service cost and waiting cost cannot be negative.' };
  }

  let sigmaVal = null;
  let varianceVal = null;
  let kVal = null;
  let caVal = null;
  let csCvVal = null;
  let ca2Val = null;
  let cs2Val = null;
  let variabilityFactor = null;
  let baseMMc = null;

  if (modelKey === 'M/G/1') {
    const rawSigma = String(serviceStdDev ?? '').trim();
    sigmaVal = rawSigma === '' ? NaN : Number(rawSigma);
    if (!Number.isFinite(sigmaVal) || sigmaVal < 0) {
      return { error: 'Service time standard deviation (σ) must be a non-negative number (≥ 0).' };
    }
  } else if (modelKey === 'M/EK/1') {
    const rawK = String(erlangK ?? '').trim();
    kVal = rawK === '' ? NaN : Number(rawK);
    if (!Number.isInteger(kVal) || kVal < 1 || kVal > 100) {
      return { error: 'Erlang shape parameter (k) must be an integer between 1 and 100.' };
    }
  } else if (modelKey === 'G/G/C') {
    const rawCa = String(cvArrival ?? '').trim();
    const rawCs = String(cvService ?? '').trim();
    caVal = rawCa === '' ? NaN : Number(rawCa);
    csCvVal = rawCs === '' ? NaN : Number(rawCs);
    if (!Number.isFinite(caVal) || caVal < 0 || !Number.isFinite(csCvVal) || csCvVal < 0) {
      return { error: 'Arrival CV (C_a) and Service CV (C_s) must be non-negative numbers (≥ 0).' };
    }
  }

  const r = lambda / mu;
  const rho = lambda / (s * mu);

  if (!hasCapacity && rho >= 1) {
    return {
      error: `Unstable Queue: Traffic intensity ρ = λ / (s·μ) = ${roundNum(rho, 4)} ≥ 1. For infinite-capacity ${displayModel} systems, ρ < 1 is required for steady-state convergence.`,
    };
  }

  let P0;
  let Lq;
  let Ls;
  let Wq;
  let Ws;
  let lambdaEff = lambda;
  let pWait;
  let pBlock = 0;
  let isApproximation = false;
  let formulaName;
  let derivationEquations;
  let stateProbsNote = null;
  const stateProbs = [];

  if (modelKey === 'M/M/1') {
    P0 = 1 - rho;
    Ls = rho / (1 - rho);
    Lq = (rho * rho) / (1 - rho);
    Ws = 1 / (mu - lambda);
    Wq = lambda / (mu * (mu - lambda));
    pWait = rho;
    ca2Val = 1;
    cs2Val = 1;
    formulaName = 'Exact Markovian Single-Server Queue (M/M/1)';
    derivationEquations = ['L_s = ρ / (1 - ρ)', 'L_q = ρ² / (1 - ρ)', 'W_s = 1 / (μ - λ), W_q = L_q / λ'];

    for (let n = 0; n <= 6; n++) {
      stateProbs.push({ n, pn: roundNum(P0 * Math.pow(rho, n), 6) });
    }
  } else if (modelKey === 'M/M/S') {
    const base = computeMMcBase(lambda, mu, s);
    P0 = base.P0;
    pWait = base.pWait;
    Lq = base.Lq;
    Ls = base.Ls;
    Wq = base.Wq;
    Ws = base.Ws;
    ca2Val = 1;
    cs2Val = 1;
    formulaName = 'Exact Erlang-C Multi-Server Queue (M/M/s)';
    derivationEquations = [
      'L_q = [P₀·(λ/μ)^s·ρ] / [s!·(1 - ρ)²]',
      'L_s = L_q + λ/μ, W_q = L_q / λ, W_s = W_q + 1/μ',
    ];

    const maxN = Math.max(6, s + 3);
    for (let n = 0; n <= maxN; n++) {
      const pn =
        n < s
          ? (Math.pow(r, n) / factorial(n)) * P0
          : (Math.pow(r, n) / (factorial(s) * Math.pow(s, n - s))) * P0;
      stateProbs.push({ n, pn: roundNum(pn, 6) });
    }
  } else if (modelKey === 'M/M/1/K') {
    if (Math.abs(rho - 1) < 1e-9) {
      P0 = 1 / (K + 1);
      for (let n = 0; n <= K; n++) {
        stateProbs.push({ n, pn: roundNum(P0, 6) });
      }
      pBlock = P0;
      Ls = K / 2;
    } else {
      P0 = (1 - rho) / (1 - Math.pow(rho, K + 1));
      for (let n = 0; n <= K; n++) {
        stateProbs.push({ n, pn: roundNum(P0 * Math.pow(rho, n), 6) });
      }
      pBlock = P0 * Math.pow(rho, K);
      Ls =
        (rho * (1 - (K + 1) * Math.pow(rho, K) + K * Math.pow(rho, K + 1))) /
        ((1 - rho) * (1 - Math.pow(rho, K + 1)));
    }
    lambdaEff = lambda * (1 - pBlock);
    Lq = Ls - (1 - P0);
    Ws = Ls / lambdaEff;
    Wq = Lq / lambdaEff;
    pWait = Math.max(0, 1 - P0 - pBlock);
    formulaName = 'Exact Finite-Capacity Birth–Death Queue (M/M/1/K)';
    derivationEquations = ['λ_eff = λ·(1 - P_K)', 'L_q = L_s - (1 - P₀)', 'W_s = L_s / λ_eff, W_q = L_q / λ_eff'];
  } else if (modelKey === 'M/M/S/K') {
    const coeffs = [];
    let denom = 0;
    for (let n = 0; n <= K; n++) {
      const cn =
        n < s
          ? Math.pow(r, n) / factorial(n)
          : Math.pow(r, n) / (factorial(s) * Math.pow(s, n - s));
      coeffs.push(cn);
      denom += cn;
    }
    P0 = 1 / denom;
    for (let n = 0; n <= K; n++) {
      stateProbs.push({ n, pn: roundNum(coeffs[n] * P0, 6) });
    }
    pBlock = coeffs[K] * P0;
    lambdaEff = lambda * (1 - pBlock);

    Ls = 0;
    Lq = 0;
    for (let n = 0; n <= K; n++) {
      const pn = coeffs[n] * P0;
      Ls += n * pn;
      if (n > s) Lq += (n - s) * pn;
    }
    Ws = Ls / lambdaEff;
    Wq = Lq / lambdaEff;
    pWait = 0;
    for (let n = s; n < K; n++) pWait += coeffs[n] * P0;
    formulaName = 'Exact Multi-Server Finite-Capacity Queue (M/M/s/K)';
    derivationEquations = ['P_K = c_K·P₀, λ_eff = λ·(1 - P_K)', 'W_s = L_s / λ_eff, W_q = L_q / λ_eff'];
  } else if (modelKey === 'M/D/1') {
    sigmaVal = 0;
    varianceVal = 0;
    ca2Val = 1;
    csCvVal = 0;
    cs2Val = 0;
    P0 = 1 - rho;
    pWait = rho;
    Lq = (rho * rho) / (2 * (1 - rho));
    Wq = Lq / lambda;
    Ws = Wq + 1 / mu;
    Ls = Lq + rho;
    formulaName = 'Deterministic Constant Service (Pollaczek–Khinchine with σ = 0)';
    derivationEquations = [
      'σ = 0, C_s² = (μ·σ)² = 0',
      'L_q = ρ² / [2·(1 - ρ)] = 0.5 × L_q^(M/M/1)',
      'W_q = L_q / λ, W_s = W_q + 1/μ, L_s = L_q + ρ',
    ];
    stateProbsNote =
      'Closed-form Markovian P(n) state probabilities are omitted for deterministic service times (M/D/1); all steady-state mean metrics (L_q, L_s, W_q, W_s, P₀) above are exact.';
  } else if (modelKey === 'M/G/1') {
    varianceVal = sigmaVal * sigmaVal;
    csCvVal = mu * sigmaVal;
    cs2Val = csCvVal * csCvVal;
    ca2Val = 1;
    P0 = 1 - rho;
    pWait = rho;
    Lq = (lambda * lambda * varianceVal + rho * rho) / (2 * (1 - rho));
    Wq = Lq / lambda;
    Ws = Wq + 1 / mu;
    Ls = Lq + rho;
    formulaName = 'Pollaczek–Khinchine (P–K) Formula';
    derivationEquations = [
      'C_s = μ·σ, C_s² = (μ·σ)²',
      'L_q = (λ²σ² + ρ²) / [2·(1 - ρ)]',
      'W_q = L_q / λ, W_s = W_q + 1/μ, L_s = L_q + ρ',
    ];
    stateProbsNote =
      'Exact state probabilities P(n) depend on the full service-time distribution in M/G/1 and are therefore omitted; steady-state mean metrics above are exact via Pollaczek–Khinchine.';
  } else if (modelKey === 'M/EK/1') {
    varianceVal = 1 / (kVal * mu * mu);
    sigmaVal = Math.sqrt(varianceVal);
    cs2Val = 1 / kVal;
    csCvVal = Math.sqrt(cs2Val);
    ca2Val = 1;
    P0 = 1 - rho;
    pWait = rho;
    Lq = ((kVal + 1) / (2 * kVal)) * ((rho * rho) / (1 - rho));
    Wq = Lq / lambda;
    Ws = Wq + 1 / mu;
    Ls = Lq + rho;
    formulaName = 'Erlang-k Service (Pollaczek–Khinchine Specialization)';
    derivationEquations = [
      'σ² = 1 / (k·μ²), C_s² = 1 / k',
      'L_q = [(k + 1) / (2k)] · [ρ² / (1 - ρ)]',
      'W_q = L_q / λ, W_s = W_q + 1/μ, L_s = L_q + ρ',
    ];
    stateProbsNote =
      'Closed-form single-state P(n) distribution is omitted because Erlang-k systems track internal service phases (M/Ek/1); steady-state mean metrics above are exact.';
  } else {
    // G/G/c (Kingman / Allen–Cunneen Approximation)
    isApproximation = true;
    ca2Val = caVal * caVal;
    cs2Val = csCvVal * csCvVal;
    variabilityFactor = (ca2Val + cs2Val) / 2;
    const base = computeMMcBase(lambda, mu, s);
    baseMMc = {
      P0: roundNum(base.P0, 6),
      pWait: roundNum(base.pWait, 6),
      Lq: roundNum(base.Lq, 6),
      Wq: roundNum(base.Wq, 6),
    };
    Wq = variabilityFactor * base.Wq;
    Lq = lambda * Wq;
    Ws = Wq + 1 / mu;
    Ls = lambda * Ws;
    P0 = s === 1 ? 1 - rho : null;
    pWait = null;
    formulaName = 'Kingman / Allen–Cunneen Two-Moment Approximation';
    derivationEquations = [
      'V = (C_a² + C_s²) / 2',
      'W_q ≈ [(C_a² + C_s²) / 2] · W_q^(M/M/c)',
      'L_q = λ·W_q, W_s = W_q + 1/μ, L_s = λ·W_s',
    ];
    stateProbsNote =
      'General G/G/c queues have no closed-form Markovian P(n) state distribution; steady-state means are estimated via the Kingman / Allen–Cunneen approximation anchored to M/M/c.';
  }

  const effectiveRho = lambdaEff / (s * mu);

  const steps = [];
  steps.push({
    stepIndex: 1,
    type: 'GIVEN',
    title: 'Queueing System Parameters',
    description: `MODEL: ${displayModel} · λ = ${lambda}, μ = ${mu}, ${modelKey === 'G/G/C' ? 'c' : 's'} = ${s}${hasCapacity ? `, K = ${K}` : ''}${sigmaVal !== null && modelKey === 'M/G/1' ? `, σ = ${sigmaVal}` : ''}${kVal !== null ? `, k = ${kVal}` : ''}${modelKey === 'G/G/C' ? `, C_a = ${caVal}, C_s = ${csCvVal}` : ''}`,
    model: displayModel,
    modelKey,
    isApproximation,
    formulaName,
    lambda,
    mu,
    servers: s,
    capacity: K,
    sigma: sigmaVal !== null ? roundNum(sigmaVal, 6) : null,
    variance: varianceVal !== null ? roundNum(varianceVal, 6) : null,
    erlangK: kVal,
    cvArrival: caVal !== null ? roundNum(caVal, 6) : null,
    cvService: csCvVal !== null ? roundNum(csCvVal, 6) : null,
    ca2: ca2Val !== null ? roundNum(ca2Val, 6) : null,
    cs2: cs2Val !== null ? roundNum(cs2Val, 6) : null,
    variabilityFactor: variabilityFactor !== null ? roundNum(variabilityFactor, 6) : null,
    serviceCost: cs,
    waitingCost: cw,
  });

  steps.push({
    stepIndex: 2,
    type: 'UTILIZATION_AND_P0',
    title: isApproximation
      ? 'Traffic Intensity & Base M/M/c Reference'
      : 'Traffic Intensity & Empty-System Probability (P₀)',
    description: isApproximation
      ? 'COMPUTE ρ = λ/(c·μ), VARIABILITY FACTOR (C_a² + C_s²)/2, AND BASE M/M/c REFERENCE'
      : 'COMPUTE OFFERED LOAD r = λ/μ, UTILIZATION ρ, AND P₀',
    model: displayModel,
    modelKey,
    isApproximation,
    r: roundNum(r, 6),
    rho: roundNum(rho, 6),
    effectiveRho: roundNum(effectiveRho, 6),
    P0: P0 !== null ? roundNum(P0, 6) : null,
    pBlock: roundNum(pBlock, 6),
    pWait: pWait !== null ? roundNum(pWait, 6) : null,
    lambdaEff: roundNum(lambdaEff, 6),
    sigma: sigmaVal !== null ? roundNum(sigmaVal, 6) : null,
    variance: varianceVal !== null ? roundNum(varianceVal, 6) : null,
    erlangK: kVal,
    ca2: ca2Val !== null ? roundNum(ca2Val, 6) : null,
    cs2: cs2Val !== null ? roundNum(cs2Val, 6) : null,
    variabilityFactor: variabilityFactor !== null ? roundNum(variabilityFactor, 6) : null,
    baseMMc,
  });

  steps.push({
    stepIndex: 3,
    type: 'LITTLE_LAW_METRICS',
    title: isApproximation
      ? 'Kingman / Allen–Cunneen Queue & Time Approximations'
      : "Expected Queue Lengths & Waiting Times (Little's Law)",
    description: `${formulaName.toUpperCase()}`,
    model: displayModel,
    modelKey,
    isApproximation,
    formulaName,
    derivationEquations,
    Ls: roundNum(Ls, 6),
    Lq: roundNum(Lq, 6),
    Ws: roundNum(Ws, 6),
    Wq: roundNum(Wq, 6),
    lambdaEff: roundNum(lambdaEff, 6),
    stateProbs,
    stateProbsNote,
  });

  const hasCost = cs > 0 || cw > 0;
  const serverCostTotal = roundNum(s * cs, 4);
  const waitingCostTotal = roundNum(Ls * cw, 4);
  const totalCost = roundNum(serverCostTotal + waitingCostTotal, 4);

  if (hasCost) {
    steps.push({
      stepIndex: 4,
      type: 'COST_ANALYSIS',
      title: 'Economic Queueing Cost Analysis',
      description: 'TOTAL EXPECTED COST TC = s·C_s + L_s·C_w',
      serverCostTotal,
      waitingCostTotal,
      totalCost,
      serviceCost: cs,
      waitingCost: cw,
      servers: s,
      Ls: roundNum(Ls, 6),
    });
  }

  const finalSummary = {
    model: displayModel,
    modelKey,
    isApproximation,
    formulaName,
    lambda,
    mu,
    servers: s,
    capacity: K,
    sigma: sigmaVal !== null ? roundNum(sigmaVal, 6) : null,
    variance: varianceVal !== null ? roundNum(varianceVal, 6) : null,
    erlangK: kVal,
    cvArrival: caVal !== null ? roundNum(caVal, 6) : null,
    cvService: csCvVal !== null ? roundNum(csCvVal, 6) : null,
    ca2: ca2Val !== null ? roundNum(ca2Val, 6) : null,
    cs2: cs2Val !== null ? roundNum(cs2Val, 6) : null,
    variabilityFactor: variabilityFactor !== null ? roundNum(variabilityFactor, 6) : null,
    baseMMc,
    rho: roundNum(rho, 6),
    effectiveRho: roundNum(effectiveRho, 6),
    lambdaEff: roundNum(lambdaEff, 6),
    P0: P0 !== null ? roundNum(P0, 6) : null,
    pBlock: roundNum(pBlock, 6),
    pWait: pWait !== null ? roundNum(pWait, 6) : null,
    Ls: roundNum(Ls, 6),
    Lq: roundNum(Lq, 6),
    Ws: roundNum(Ws, 6),
    Wq: roundNum(Wq, 6),
    stateProbs,
    stateProbsNote,
    hasCost,
    serverCostTotal,
    waitingCostTotal,
    totalCost,
  };

  steps.push({
    stepIndex: steps.length + 1,
    type: 'FINAL_ANSWER',
    title: isApproximation
      ? 'Final Approximated Queueing Characteristics'
      : 'Final Queueing Operating Characteristics',
    description: isApproximation
      ? 'KINGMAN / ALLEN–CUNNEEN STEADY-STATE APPROXIMATION'
      : 'SUMMARY OF STEADY-STATE PERFORMANCE METRICS',
    ...finalSummary,
  });

  return {
    ...finalSummary,
    steps,
  };
}
