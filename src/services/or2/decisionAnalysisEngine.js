/**
 * Decision Theory Engine (OR II)
 * Supports Profit (Maximize) and Cost (Minimize) payoff tables across:
 * - CERTAINTY: Known state of nature (best payoff & ranked comparison + per-state optima)
 * - RISK: Known probabilities (EMV, EOL, variance/stdDev, Most Likely Future, EVwPI, EVPI)
 * - UNCERTAINTY: Unknown probabilities (Maximax/Minimin, Maximin/Minimax, Minimax Regret, Hurwicz alpha, Laplace)
 * - ALL: Unified evaluation across Certainty, Uncertainty, and (when probabilities provided) Risk
 */

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

const VALID_ENVIRONMENTS = new Set(['CERTAINTY', 'RISK', 'UNCERTAINTY', 'ALL']);

export function solveDecisionAnalysis({
  alternatives = [],
  states = [],
  payoffMatrix = [],
  probabilities = [],
  alpha = 0.5,
  isCost = false,
  environment = 'ALL',
  certainStateIndex = 0,
}) {
  const rawEnv = String(environment || 'ALL').toUpperCase();
  const env = VALID_ENVIRONMENTS.has(rawEnv) ? rawEnv : 'ALL';

  const m = payoffMatrix.length;
  const n = payoffMatrix[0]?.length || 0;
  const minStates = env === 'CERTAINTY' ? 1 : 2;
  if (m < 2 || n < minStates) {
    return {
      error:
        env === 'CERTAINTY'
          ? 'Decision table under Certainty requires at least 2 alternatives and 1 state of nature.'
          : 'Decision table requires at least 2 alternatives and 2 states of nature.',
    };
  }

  const altLabels = Array.from({ length: m }, (_, i) =>
    String(alternatives[i] || `A${i + 1}`).trim().toUpperCase()
  );
  const stateLabels = Array.from({ length: n }, (_, j) =>
    String(states[j] || `S${j + 1}`).trim().toUpperCase()
  );

  const includeCertainty = env === 'CERTAINTY' || env === 'ALL';
  const includeUncertainty = env === 'UNCERTAINTY' || env === 'ALL';
  const includeRiskMode = env === 'RISK' || env === 'ALL';

  const aVal = Number(alpha);
  if (includeUncertainty && (!Number.isFinite(aVal) || aVal < 0 || aVal > 1)) {
    return { error: 'Hurwicz optimism coefficient (α) must be between 0 and 1.' };
  }

  const matrix = [];
  for (let i = 0; i < m; i++) {
    const row = [];
    for (let j = 0; j < n; j++) {
      const raw = payoffMatrix[i]?.[j];
      if (raw === null || raw === undefined || String(raw).trim() === '') {
        return { error: `Payoff entry at (${altLabels[i]}, ${stateLabels[j]}) cannot be blank.` };
      }
      const val = Number(raw);
      if (!Number.isFinite(val)) {
        return { error: `Invalid payoff entry at (${altLabels[i]}, ${stateLabels[j]}).` };
      }
      row.push(val);
    }
    matrix.push(row);
  }

  // Probabilities handling by decision environment
  let hasProbabilities = false;
  let probs = null;
  if (includeRiskMode) {
    const anyEntered =
      Array.isArray(probabilities) &&
      probabilities.length === n &&
      probabilities.some((p) => String(p ?? '').trim() !== '');
    const allEntered =
      Array.isArray(probabilities) &&
      probabilities.length === n &&
      probabilities.every((p) => String(p ?? '').trim() !== '');

    if (env === 'RISK' && !allEntered) {
      return { error: 'Decision Making Under Risk requires a valid probability pⱼ for every state of nature.' };
    }

    if (anyEntered) {
      if (!allEntered) {
        return { error: 'Please fill in all state probabilities pⱼ or leave them all blank.' };
      }
      probs = probabilities.map((p) => Number(p));
      if (probs.some((p) => !Number.isFinite(p) || p < 0)) {
        return { error: 'State probabilities must be non-negative numbers.' };
      }
      const pSum = probs.reduce((acc, p) => acc + p, 0);
      if (Math.abs(pSum - 1) > 1e-4) {
        return { error: `State probabilities must sum to 1 (currently ${round(pSum, 4)}).` };
      }
      hasProbabilities = true;
    }
  }

  const pickOptimal = (items, key, minimize) => {
    const bestScore = minimize
      ? Math.min(...items.map((it) => it[key]))
      : Math.max(...items.map((it) => it[key]));
    const winners = items
      .filter((it) => Math.abs(it[key] - bestScore) <= 1e-7)
      .map((it) => it.alternative);
    return { value: round(bestScore), alternatives: winners };
  };

  // Column optima & Opportunity Loss / Regret Matrix (used across Certainty, Uncertainty, and Risk EOL/EVPI)
  const colOptima = Array.from({ length: n }, (_, j) => {
    const col = matrix.map((r) => r[j]);
    return isCost ? Math.min(...col) : Math.max(...col);
  });

  const regretMatrix = matrix.map((row) =>
    row.map((val, j) => round(isCost ? val - colOptima[j] : colOptima[j] - val))
  );

  const maxRegrets = regretMatrix.map((row, i) => ({
    alternative: altLabels[i],
    maxRegret: round(Math.max(...row)),
  }));

  // 1. Decision Making Under Certainty
  let certaintySummary = null;
  const safeCertainIdx = Math.min(Math.max(0, Math.floor(Number(certainStateIndex) || 0)), n - 1);
  if (includeCertainty) {
    const certainState = stateLabels[safeCertainIdx];
    const optimalCertainPayoff = colOptima[safeCertainIdx];
    const rankedRows = matrix
      .map((row, i) => {
        const payoff = round(row[safeCertainIdx]);
        const gapFromOptimal = round(isCost ? payoff - optimalCertainPayoff : optimalCertainPayoff - payoff);
        const isOptimal = Math.abs(gapFromOptimal) <= 1e-7;
        return {
          alternative: altLabels[i],
          payoff,
          gapFromOptimal,
          isOptimal,
        };
      })
      .sort((a, b) => (isCost ? a.payoff - b.payoff : b.payoff - a.payoff))
      .map((item, idx) => ({ ...item, rank: idx + 1 }));

    const bestCertainAlts = rankedRows.filter((r) => r.isOptimal).map((r) => r.alternative);

    const perStateOptima = stateLabels.map((st, j) => {
      const optVal = round(colOptima[j]);
      const bestAlts = matrix
        .map((row, i) => ({ alt: altLabels[i], val: row[j] }))
        .filter((entry) => Math.abs(entry.val - colOptima[j]) <= 1e-7)
        .map((entry) => entry.alt);
      return {
        state: st,
        bestPayoff: optVal,
        bestAlternatives: bestAlts,
      };
    });

    certaintySummary = {
      certainStateIndex: safeCertainIdx,
      certainState,
      optimalPayoff: round(optimalCertainPayoff),
      bestAlternatives: bestCertainAlts,
      rankedRows,
      perStateOptima,
    };
  }

  // 2. Decision Making Under Uncertainty
  let rowStats = null;
  let uncertaintyCriteria = null;
  let minimaxRegret = null;
  if (includeUncertainty) {
    rowStats = matrix.map((row, i) => {
      const best = isCost ? Math.min(...row) : Math.max(...row);
      const worst = isCost ? Math.max(...row) : Math.min(...row);
      const laplace = row.reduce((acc, v) => acc + v, 0) / n;
      const hurwicz = aVal * best + (1 - aVal) * worst;
      return {
        alternative: altLabels[i],
        best: round(best),
        worst: round(worst),
        laplace: round(laplace),
        hurwicz: round(hurwicz),
      };
    });

    const optimistic = pickOptimal(rowStats, 'best', isCost);
    const pessimistic = pickOptimal(rowStats, 'worst', isCost);
    const laplacePick = pickOptimal(rowStats, 'laplace', isCost);
    const hurwiczPick = pickOptimal(rowStats, 'hurwicz', isCost);
    minimaxRegret = pickOptimal(maxRegrets, 'maxRegret', true);

    uncertaintyCriteria = [
      {
        criterion: isCost ? 'MINIMIN (OPTIMISTIC)' : 'MAXIMAX (OPTIMISTIC)',
        bestAlternative: optimistic.alternatives.join(', '),
        value: optimistic.value,
      },
      {
        criterion: isCost ? 'MINIMAX (PESSIMISTIC)' : 'MAXIMIN (PESSIMISTIC)',
        bestAlternative: pessimistic.alternatives.join(', '),
        value: pessimistic.value,
      },
      {
        criterion: 'MINIMAX REGRET',
        bestAlternative: minimaxRegret.alternatives.join(', '),
        value: minimaxRegret.value,
      },
      {
        criterion: `HURWICZ (α = ${aVal})`,
        bestAlternative: hurwiczPick.alternatives.join(', '),
        value: hurwiczPick.value,
      },
      {
        criterion: 'LAPLACE (EQUAL LIKELIHOOD)',
        bestAlternative: laplacePick.alternatives.join(', '),
        value: laplacePick.value,
      },
    ];
  }

  // 3. Decision Making Under Risk (EMV, EOL, Variance/StdDev, Most Likely Future, EVwPI, EVPI)
  let riskSummary = null;
  if (hasProbabilities) {
    const emvRows = matrix.map((row, i) => {
      const emv = row.reduce((acc, v, j) => acc + v * probs[j], 0);
      const eol = regretMatrix[i].reduce((acc, r, j) => acc + r * probs[j], 0);
      const variance = row.reduce((acc, v, j) => acc + probs[j] * (v - emv) * (v - emv), 0);
      const stdDev = Math.sqrt(Math.max(0, variance));
      return {
        alternative: altLabels[i],
        emv: round(emv),
        eol: round(eol),
        variance: round(variance),
        stdDev: round(stdDev),
      };
    });
    const bestEmv = pickOptimal(emvRows, 'emv', isCost);
    const minEol = pickOptimal(emvRows, 'eol', true);
    const evwpi = round(colOptima.reduce((acc, optVal, j) => acc + optVal * probs[j], 0));
    const evpi = round(Math.abs(evwpi - bestEmv.value));

    // Most Likely Future (MLF): state(s) with highest probability
    const maxProb = Math.max(...probs);
    const mlfIndices = probs
      .map((p, idx) => (Math.abs(p - maxProb) <= 1e-7 ? idx : -1))
      .filter((idx) => idx !== -1);
    const mlfIdx = mlfIndices[0];
    const mlfColBest = colOptima[mlfIdx];
    const mlfWinners = matrix
      .map((row, i) => ({ alt: altLabels[i], val: row[mlfIdx] }))
      .filter((entry) => Math.abs(entry.val - mlfColBest) <= 1e-7)
      .map((entry) => entry.alt);

    riskSummary = {
      emvRows,
      bestEmv,
      minEol,
      evwpi,
      evpi,
      probabilities: probs,
      mostLikelyFuture: {
        state: mlfIndices.map((idx) => stateLabels[idx]).join(' / '),
        probability: round(maxProb),
        bestAlternatives: mlfWinners,
        value: round(mlfColBest),
      },
    };
  }

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Decision Payoff Matrix',
      description: `ENVIRONMENT: ${env} · ${isCost ? 'COST (MINIMIZE)' : 'PROFIT (MAXIMIZE)'} PAYOFF TABLE${includeUncertainty ? ` · HURWICZ α = ${aVal}` : ''}`,
      environment: env,
      isCost,
      alpha: aVal,
      altLabels,
      stateLabels,
      matrix,
      probabilities: probs,
      certainStateIndex: includeCertainty ? safeCertainIdx : null,
    },
  ];

  if (certaintySummary) {
    steps.push({
      stepIndex: steps.length + 1,
      type: 'CERTAINTY_ANALYSIS',
      title: 'Decision Making Under Certainty',
      description: `KNOWN STATE OF NATURE: ${certaintySummary.certainState} · SELECT OPTIMAL ${isCost ? 'MINIMUM COST' : 'MAXIMUM PAYOFF'}`,
      isCost,
      ...certaintySummary,
    });
  }

  if (includeUncertainty) {
    steps.push({
      stepIndex: steps.length + 1,
      type: 'UNCERTAINTY_CRITERIA',
      title: 'Decision Making Under Uncertainty',
      description: 'OPTIMISTIC, PESSIMISTIC, HURWICZ, AND LAPLACE EVALUATIONS',
      isCost,
      alpha: aVal,
      rowStats,
      uncertaintyCriteria,
    });
  }

  if (includeUncertainty || env === 'RISK') {
    steps.push({
      stepIndex: steps.length + 1,
      type: 'REGRET_TABLE',
      title: env === 'RISK' ? 'Opportunity Loss (Regret) Table' : 'Opportunity Loss (Regret) Table & Minimax Regret',
      description: 'Regret_ij = |Best_j − Payoff_ij|',
      altLabels,
      stateLabels,
      colOptima,
      regretMatrix,
      maxRegrets,
      minimaxRegret,
      showMaxRegret: includeUncertainty,
    });
  }

  if (riskSummary) {
    steps.push({
      stepIndex: steps.length + 1,
      type: 'RISK_ANALYSIS',
      title: 'Decision Making Under Risk (EMV, MLF & EVPI)',
      description: 'EXPECTED MONETARY VALUE, STANDARD DEVIATION, MOST LIKELY FUTURE, EVwPI & EVPI',
      isCost,
      ...riskSummary,
    });
  }

  let primaryRecommendation;
  let primaryMetricValue;
  if (env === 'CERTAINTY' && certaintySummary) {
    primaryRecommendation = certaintySummary.bestAlternatives.join(', ');
    primaryMetricValue = certaintySummary.optimalPayoff;
  } else if (riskSummary) {
    primaryRecommendation = riskSummary.bestEmv.alternatives.join(', ');
    primaryMetricValue = riskSummary.bestEmv.value;
  } else if (minimaxRegret) {
    primaryRecommendation = minimaxRegret.alternatives.join(', ');
    primaryMetricValue = minimaxRegret.value;
  } else {
    primaryRecommendation = altLabels[0];
    primaryMetricValue = 0;
  }

  const finalSummary = {
    environment: env,
    isCost,
    alpha: aVal,
    altLabels,
    stateLabels,
    certaintySummary,
    uncertaintyCriteria,
    minimaxRegret,
    hasProbabilities,
    riskSummary,
    primaryRecommendation,
    primaryMetricValue,
  };

  steps.push({
    stepIndex: steps.length + 1,
    type: 'FINAL_ANSWER',
    title: 'Final Decision Recommendations',
    description: `CONSOLIDATED OPTIMAL ALTERNATIVES (${env === 'ALL' ? 'CERTAINTY · RISK · UNCERTAINTY' : `UNDER ${env}`})`,
    ...finalSummary,
  });

  return {
    ...finalSummary,
    steps,
  };
}
