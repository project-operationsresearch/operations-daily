/**
 * Goal Programming Engine (OR II)
 * Supports:
 * 1. WEIGHTED Goal Programming (Minimize weighted sum of unwanted deviations via Big-M)
 * 2. PREEMPTIVE (Lexicographic) Goal Programming (Sequential priority levels P1 >> P2 >> ... >> PK)
 * Automatically augments decision variables with deviational variables d_g^- and d_g^+.
 */

import { Fraction, toFraction } from '../fractionUtils.js';
import { solveBigM } from '../bigMEngine.js';

export function solveGoalProgramming({
  mode = 'PREEMPTIVE',
  numVars = 2,
  systemConstraints = [],
  goals = [],
}) {
  const normMode = String(mode || 'PREEMPTIVE').toUpperCase();
  const nVars = Math.floor(Number(numVars));
  if (!Number.isInteger(nVars) || nVars < 1 || nVars > 6) {
    return { error: 'Goal Programming requires between 1 and 6 decision variables.' };
  }
  if (!Array.isArray(goals) || goals.length === 0) {
    return { error: 'Please define at least 1 goal constraint.' };
  }

  const mGoals = goals.length;
  // Total LP vars: X1..XnVars, d1-, d1+, d2-, d2+, ..., dm-, dm+
  const totalLPVars = nVars + 2 * mGoals;
  const dMinusIdx = (gIdx) => nVars + 2 * gIdx;
  const dPlusIdx = (gIdx) => nVars + 2 * gIdx + 1;

  const parsedGoals = goals.map((g, idx) => ({
    index: idx + 1,
    label: String(g.label || `G${idx + 1}`).trim().toUpperCase(),
    coefficients: Array.from({ length: nVars }, (_, j) => toFraction(g.coefficients?.[j] ?? 0)),
    target: toFraction(g.target ?? 0),
    direction: String(g.direction || 'UNDER').toUpperCase(), // 'UNDER' (min d-), 'OVER' (min d+), 'BOTH' (min d- + d+)
    priority: Math.max(1, Math.floor(Number(g.priority) || 1)),
    weightMinus: toFraction(g.weightMinus ?? 1),
    weightPlus: toFraction(g.weightPlus ?? 1),
  }));

  for (const g of parsedGoals) {
    if (g.target.isNegative()) {
      return { error: `Goal "${g.label}" target RHS cannot be negative in standard Goal Programming form.` };
    }
    if (g.weightMinus.isNegative() || g.weightPlus.isNegative()) {
      return { error: `Goal "${g.label}" deviation weights must be non-negative.` };
    }
  }

  // Build base constraints (hard system constraints + goal equality equations)
  const baseConstraints = [];
  for (const sc of systemConstraints || []) {
    const coeffs = new Array(totalLPVars).fill('0');
    for (let j = 0; j < nVars; j++) {
      coeffs[j] = toFraction(sc.coefficients?.[j] ?? 0).toString();
    }
    baseConstraints.push({
      coefficients: coeffs,
      relation: sc.relation || '<=',
      rhs: toFraction(sc.rhs ?? 0).toString(),
    });
  }

  for (let i = 0; i < mGoals; i++) {
    const g = parsedGoals[i];
    const coeffs = new Array(totalLPVars).fill('0');
    for (let j = 0; j < nVars; j++) {
      coeffs[j] = g.coefficients[j].toString();
    }
    coeffs[dMinusIdx(i)] = '1';
    coeffs[dPlusIdx(i)] = '-1';
    baseConstraints.push({
      coefficients: coeffs,
      relation: '=',
      rhs: g.target.toString(),
    });
  }

  const varNames = [];
  for (let j = 0; j < nVars; j++) varNames.push(`X${j + 1}`);
  for (let i = 0; i < mGoals; i++) {
    varNames.push(`d${i + 1}⁻`);
    varNames.push(`d${i + 1}⁺`);
  }

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Goal Programming Formulation & Deviational Variables',
      description: `MODE: ${normMode} · ${nVars} DECISION VARIABLES · ${mGoals} GOALS`,
      mode: normMode,
      numVars: nVars,
      systemConstraints: (systemConstraints || []).map((sc) => ({
        coefficients: Array.from({ length: nVars }, (_, j) => toFraction(sc.coefficients?.[j] ?? 0).toDisplayString()),
        relation: sc.relation || '<=',
        rhs: toFraction(sc.rhs ?? 0).toDisplayString(),
      })),
      goals: parsedGoals.map((g) => ({
        ...g,
        coefficients: g.coefficients.map((c) => c.toDisplayString()),
        target: g.target.toDisplayString(),
        weightMinus: g.weightMinus.toDisplayString(),
        weightPlus: g.weightPlus.toDisplayString(),
      })),
    },
  ];

  const goalPenaltyWeights = (g) => {
    const wMinus = g.direction === 'UNDER' || g.direction === 'BOTH' ? g.weightMinus : new Fraction(0, 1);
    const wPlus = g.direction === 'OVER' || g.direction === 'BOTH' ? g.weightPlus : new Fraction(0, 1);
    return { wMinus, wPlus };
  };

  let finalSolution = null;
  const priorityLogs = [];

  if (normMode === 'WEIGHTED') {
    const obj = new Array(totalLPVars).fill('0');
    parsedGoals.forEach((g, i) => {
      const { wMinus, wPlus } = goalPenaltyWeights(g);
      obj[dMinusIdx(i)] = wMinus.toString();
      obj[dPlusIdx(i)] = wPlus.toString();
    });

    const sol = solveBigM({ isMax: false, objective: obj, constraints: baseConstraints });
    if (sol.error || !sol.variables) {
      return { error: sol.error || sol.message || 'Goal Programming model is infeasible under system constraints.' };
    }
    finalSolution = sol;
    priorityLogs.push({
      priority: 'WEIGHTED SUM',
      achievedZ: sol.optimalZ,
      goalsIncluded: parsedGoals.map((g) => g.label),
    });

    steps.push({
      stepIndex: 2,
      type: 'PRIORITY_RESOLUTION',
      title: 'Weighted Deviation Minimization (Big-M Simplex)',
      description: `MINIMIZE WEIGHTED DEVIATIONS Z* = ${sol.optimalZ}`,
      priority: 'WEIGHTED',
      achievedZ: sol.optimalZ,
      variables: Object.fromEntries(
        varNames.map((name, idx) => [name, sol.variables[`X${idx + 1}`] ?? '0'])
      ),
    });
  } else {
    // PREEMPTIVE: Sort distinct priority levels ascending (P1 -> P2 -> ...)
    const priorities = [...new Set(parsedGoals.map((g) => g.priority))].sort((a, b) => a - b);
    let workingConstraints = [...baseConstraints];

    for (const pLevel of priorities) {
      const obj = new Array(totalLPVars).fill('0');
      const levelGoals = [];
      parsedGoals.forEach((g, i) => {
        if (g.priority === pLevel) {
          const { wMinus, wPlus } = goalPenaltyWeights(g);
          obj[dMinusIdx(i)] = wMinus.toString();
          obj[dPlusIdx(i)] = wPlus.toString();
          levelGoals.push(g.label);
        }
      });

      const sol = solveBigM({ isMax: false, objective: obj, constraints: workingConstraints });
      if (sol.error || !sol.variables) {
        return {
          error: sol.error || sol.message || `Infeasible at Priority P${pLevel}. Hard system constraints cannot be satisfied.`,
        };
      }
      finalSolution = sol;

      priorityLogs.push({
        priority: `P${pLevel}`,
        achievedZ: sol.optimalZ,
        goalsIncluded: levelGoals,
      });

      steps.push({
        stepIndex: steps.length + 1,
        type: 'PRIORITY_RESOLUTION',
        title: `Priority Level P_${pLevel} Optimization`,
        description: `GOALS [${levelGoals.join(', ')}] · OPTIMAL PRIORITY DEVIATION Z_${pLevel}* = ${sol.optimalZ}`,
        priority: `P${pLevel}`,
        achievedZ: sol.optimalZ,
        goalsIncluded: levelGoals,
        variables: Object.fromEntries(
          varNames.map((name, idx) => [name, sol.variables[`X${idx + 1}`] ?? '0'])
        ),
      });

      // Lock achieved deviation sum <= optimalZ for lower priorities
      workingConstraints = [
        ...workingConstraints,
        {
          coefficients: obj,
          relation: '<=',
          rhs: toFraction(sol.optimalZ).toString(),
        },
      ];
    }
  }

  // Extract decision variables & goal achievement table
  const decisionVariables = {};
  for (let j = 0; j < nVars; j++) {
    decisionVariables[`X${j + 1}`] = finalSolution.variables[`X${j + 1}`] ?? '0';
  }

  const goalOutcomes = parsedGoals.map((g, i) => {
    const dm = toFraction(finalSolution.variables[`X${dMinusIdx(i) + 1}`] ?? 0);
    const dp = toFraction(finalSolution.variables[`X${dPlusIdx(i) + 1}`] ?? 0);
    let lhsVal = new Fraction(0, 1);
    for (let j = 0; j < nVars; j++) {
      lhsVal = lhsVal.add(g.coefficients[j].mul(toFraction(decisionVariables[`X${j + 1}`])));
    }

    let status = 'ACHIEVED EXACTLY';
    let metTarget = true;
    if (g.direction === 'UNDER' && !dm.isZero()) {
      status = `UNDERACHIEVED BY ${dm.toDisplayString()}`;
      metTarget = false;
    } else if (g.direction === 'OVER' && !dp.isZero()) {
      status = `OVERACHIEVED BY ${dp.toDisplayString()}`;
      metTarget = false;
    } else if (g.direction === 'BOTH' && (!dm.isZero() || !dp.isZero())) {
      status = !dm.isZero()
        ? `UNDERACHIEVED BY ${dm.toDisplayString()}`
        : `OVERACHIEVED BY ${dp.toDisplayString()}`;
      metTarget = false;
    } else if (!dp.isZero()) {
      status = `EXCEEDED TARGET BY +${dp.toDisplayString()}`;
    } else if (!dm.isZero()) {
      status = `BELOW TARGET BY -${dm.toDisplayString()}`;
    }

    return {
      label: g.label,
      priority: g.priority,
      direction: g.direction,
      target: g.target.toDisplayString(),
      achievedValue: lhsVal.toDisplayString(),
      dMinus: dm.toDisplayString(),
      dPlus: dp.toDisplayString(),
      metTarget,
      status,
    };
  });

  const summary = {
    mode: normMode,
    numVars: nVars,
    decisionVariables,
    goalOutcomes,
    priorityLogs,
    totalAchievedGoals: goalOutcomes.filter((o) => o.metTarget).length,
    totalGoals: mGoals,
    finalDeviationZ: finalSolution.optimalZ,
  };

  steps.push({
    stepIndex: steps.length + 1,
    type: 'FINAL_ANSWER',
    title: 'Final Goal Achievement & Decision Vector',
    description: `${summary.totalAchievedGoals} OF ${mGoals} GOALS SATISFIED`,
    ...summary,
  });

  return { ...summary, steps };
}
