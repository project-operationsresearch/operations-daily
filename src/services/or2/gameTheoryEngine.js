/**
 * Game Theory Engine (OR II) — Two-Person Zero-Sum Games
 * Exact rational arithmetic via Fraction + Big-M LP fallback for general m x n games.
 * Pipeline:
 * 1. Saddle Point Check (Maximin == Minimax -> Pure Strategy)
 * 2. Iterated Strict/Weak Dominance Reduction
 * 3. Analytical 2x2 Mixed Strategy
 * 4. Graphical Envelope Method for 2xn or mx2 Reduced Games
 * 5. General m x n Mixed Strategy via LP Transformation + solveBigM
 */

import { Fraction, toFraction, parseStrictFraction } from '../fractionUtils.js';
import { solveBigM } from '../bigMEngine.js';

export function solveGameTheory({ rowLabels = [], colLabels = [], payoffMatrix = [] }) {
  const m = payoffMatrix.length;
  const n = payoffMatrix[0]?.length || 0;
  if (m < 2 || n < 2) {
    return { error: 'Payoff matrix must have at least 2 strategies for each player.' };
  }

  const rLabels = Array.from({ length: m }, (_, i) =>
    String(rowLabels[i] || `A${i + 1}`).trim().toUpperCase()
  );
  const cLabels = Array.from({ length: n }, (_, j) =>
    String(colLabels[j] || `B${j + 1}`).trim().toUpperCase()
  );

  const M = [];
  for (let i = 0; i < m; i++) {
    const row = [];
    for (let j = 0; j < n; j++) {
      const raw = payoffMatrix[i]?.[j];
      if (raw === null || raw === undefined || String(raw).trim() === '') {
        return { error: `Payoff entry at (${rLabels[i]}, ${cLabels[j]}) cannot be blank.` };
      }
      try {
        row.push(parseStrictFraction(raw));
      } catch {
        return { error: `Invalid payoff entry at (${rLabels[i]}, ${cLabels[j]}). Enter a valid number or fraction.` };
      }
    }
    M.push(row);
  }

  const matStr = (mat) => mat.map((r) => r.map((v) => v.toDisplayString()));

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Two-Person Zero-Sum Payoff Matrix',
      description: `ROW PLAYER (${m} STRATEGIES) VS COLUMN PLAYER (${n} STRATEGIES)`,
      rowLabels: rLabels,
      colLabels: cLabels,
      matrix: matStr(M),
    },
  ];

  // Step 2: Saddle Point Check
  const rowMins = M.map((row) =>
    row.reduce((mn, v) => (v.sub(mn).isNegative() ? v : mn), row[0])
  );
  const colMaxs = Array.from({ length: n }, (_, j) =>
    M.reduce((mx, row) => (row[j].sub(mx).isPositive() ? row[j] : mx), M[0][j])
  );
  const maximin = rowMins.reduce((mx, v) => (v.sub(mx).isPositive() ? v : mx), rowMins[0]);
  const minimax = colMaxs.reduce((mn, v) => (v.sub(mn).isNegative() ? v : mn), colMaxs[0]);

  const saddlePoints = [];
  if (maximin.equals(minimax)) {
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (M[i][j].equals(maximin) && rowMins[i].equals(maximin) && colMaxs[j].equals(minimax)) {
          saddlePoints.push({ row: rLabels[i], col: cLabels[j], rowIdx: i, colIdx: j });
        }
      }
    }
  }

  steps.push({
    stepIndex: 2,
    type: 'SADDLE_POINT_CHECK',
    title: 'Pure Strategy & Saddle Point Evaluation',
    description: `MAXIMIN = ${maximin.toDisplayString()} · MINIMAX = ${minimax.toDisplayString()}`,
    rowLabels: rLabels,
    colLabels: cLabels,
    rowMins: rowMins.map((v) => v.toDisplayString()),
    colMaxs: colMaxs.map((v) => v.toDisplayString()),
    maximin: maximin.toDisplayString(),
    minimax: minimax.toDisplayString(),
    hasSaddlePoint: saddlePoints.length > 0,
    saddlePoints,
  });

  if (saddlePoints.length > 0) {
    const pVec = rLabels.map((_, i) => (i === saddlePoints[0].rowIdx ? '1' : '0'));
    const qVec = cLabels.map((_, j) => (j === saddlePoints[0].colIdx ? '1' : '0'));
    const summary = {
      strategyType: 'PURE STRATEGY (SADDLE POINT)',
      gameValue: maximin.toDisplayString(),
      gameValueNumeric: Number(maximin.toNumber().toFixed(6)),
      rowLabels: rLabels,
      colLabels: cLabels,
      rowProbabilities: pVec,
      colProbabilities: qVec,
      saddlePoints,
    };
    steps.push({
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Optimal Pure Strategy Saddle Point',
      description: `SADDLE POINT FOUND AT (${saddlePoints.map((s) => `${s.row}, ${s.col}`).join(' | ')})`,
      ...summary,
    });
    return { ...summary, steps };
  }

  // Step 3: Iterated Dominance Reduction
  let activeRows = rLabels.map((_, i) => i);
  let activeCols = cLabels.map((_, j) => j);
  const dominanceLog = [];

  let changed = true;
  while (changed) {
    changed = false;
    // Row dominance (row i2 >= row i1 for all active cols => i1 is dominated)
    if (activeRows.length > 1) {
      for (let a = 0; a < activeRows.length && !changed; a++) {
        for (let b = 0; b < activeRows.length && !changed; b++) {
          if (a === b) continue;
          const rA = activeRows[a];
          const rB = activeRows[b];
          const allGe = activeCols.every((c) => !M[rB][c].sub(M[rA][c]).isNegative());
          if (allGe) {
            dominanceLog.push({
              eliminated: rLabels[rA],
              player: 'ROW (A)',
              by: rLabels[rB],
              reason: `Row ${rLabels[rB]} ≥ Row ${rLabels[rA]} across all remaining columns`,
            });
            activeRows = activeRows.filter((idx) => idx !== rA);
            changed = true;
          }
        }
      }
    }

    // Column dominance (col j2 <= col j1 for all active rows => j1 is dominated by j2)
    if (!changed && activeCols.length > 1) {
      for (let a = 0; a < activeCols.length && !changed; a++) {
        for (let b = 0; b < activeCols.length && !changed; b++) {
          if (a === b) continue;
          const cA = activeCols[a];
          const cB = activeCols[b];
          const allLe = activeRows.every((r) => !M[r][cB].sub(M[r][cA]).isPositive());
          if (allLe) {
            dominanceLog.push({
              eliminated: cLabels[cA],
              player: 'COLUMN (B)',
              by: cLabels[cB],
              reason: `Column ${cLabels[cB]} ≤ Column ${cLabels[cA]} across all remaining rows`,
            });
            activeCols = activeCols.filter((idx) => idx !== cA);
            changed = true;
          }
        }
      }
    }
  }

  const subM = activeRows.map((r) => activeCols.map((c) => M[r][c]));
  const subRLabels = activeRows.map((r) => rLabels[r]);
  const subCLabels = activeCols.map((c) => cLabels[c]);

  steps.push({
    stepIndex: 3,
    type: 'DOMINANCE_REDUCTION',
    title: 'Iterated Dominance Reduction',
    description: dominanceLog.length
      ? `REDUCED FROM ${m}×${n} TO ${subRLabels.length}×${subCLabels.length}`
      : `NO DOMINATED STRATEGIES FOUND (${m}×${n} REMAINS IRREDUCIBLE)`,
    dominanceLog,
    reducedRowLabels: subRLabels,
    reducedColLabels: subCLabels,
    reducedMatrix: matStr(subM),
  });

  // Helper: analytical 2x2 solver
  const solve2x2Frac = (mat) => {
    const [[a, b], [c, d]] = mat;
    const denom = a.add(d).sub(b).sub(c);
    if (denom.isZero()) return null;
    const p1 = d.sub(c).div(denom);
    const p2 = a.sub(b).div(denom);
    const q1 = d.sub(b).div(denom);
    const q2 = a.sub(c).div(denom);
    if (p1.isNegative() || p2.isNegative() || q1.isNegative() || q2.isNegative()) return null;
    const v = a.mul(d).sub(b.mul(c)).div(denom);
    return { p: [p1, p2], q: [q1, q2], v };
  };

  let pFull = Array.from({ length: m }, () => new Fraction(0, 1));
  let qFull = Array.from({ length: n }, () => new Fraction(0, 1));
  let gameV = new Fraction(0, 1);
  let methodDetail = '';

  const rm = subM.length;
  const rn = subM[0].length;

  if (rm === 1 && rn === 1) {
    pFull[activeRows[0]] = new Fraction(1, 1);
    qFull[activeCols[0]] = new Fraction(1, 1);
    gameV = subM[0][0];
    methodDetail = 'PURE STRATEGY AFTER DOMINANCE';
  } else if (rm === 2 && rn === 2) {
    const res2 = solve2x2Frac(subM);
    if (res2) {
      pFull[activeRows[0]] = res2.p[0];
      pFull[activeRows[1]] = res2.p[1];
      qFull[activeCols[0]] = res2.q[0];
      qFull[activeCols[1]] = res2.q[1];
      gameV = res2.v;
      methodDetail = '2×2 ANALYTICAL MIXED STRATEGY';

      steps.push({
        stepIndex: 4,
        type: 'MIXED_2X2',
        title: '2×2 Analytical Mixed-Strategy Equations',
        description: `p₁ = (a₂₂ - a₂₁) / D = ${res2.p[0].toDisplayString()}, q₁ = (a₂₂ - a₁₂) / D = ${res2.q[0].toDisplayString()}`,
        subRowLabels: subRLabels,
        subColLabels: subCLabels,
        subMatrix: matStr(subM),
        p: res2.p.map((x) => x.toDisplayString()),
        q: res2.q.map((x) => x.toDisplayString()),
        v: res2.v.toDisplayString(),
      });
    }
  }

  // 2 x n Graphical Envelope
  if (!methodDetail && rm === 2 && rn > 2) {
    let bestV = null;
    let bestRes = null;
    let bestCols = null;
    const candidates = [];

    for (let j1 = 0; j1 < rn; j1++) {
      for (let j2 = j1 + 1; j2 < rn; j2++) {
        const sub2 = [
          [subM[0][j1], subM[0][j2]],
          [subM[1][j1], subM[1][j2]],
        ];
        const res2 = solve2x2Frac(sub2);
        if (!res2) continue;
        // Verify lower envelope: for every col k, p1*a[0][k] + p2*a[1][k] >= v
        const valid = Array.from({ length: rn }, (_, k) =>
          res2.p[0].mul(subM[0][k]).add(res2.p[1].mul(subM[1][k]))
        ).every((expected) => !expected.sub(res2.v).isNegative());

        candidates.push({
          pair: `${subCLabels[j1]} & ${subCLabels[j2]}`,
          p1: res2.p[0].toDisplayString(),
          v: res2.v.toDisplayString(),
          validOnLowerEnvelope: valid,
        });

        if (valid && (bestV === null || res2.v.sub(bestV).isPositive())) {
          bestV = res2.v;
          bestRes = res2;
          bestCols = [j1, j2];
        }
      }
    }

    if (bestRes && bestCols) {
      pFull[activeRows[0]] = bestRes.p[0];
      pFull[activeRows[1]] = bestRes.p[1];
      qFull[activeCols[bestCols[0]]] = bestRes.q[0];
      qFull[activeCols[bestCols[1]]] = bestRes.q[1];
      gameV = bestRes.v;
      methodDetail = '2×n GRAPHICAL LOWER ENVELOPE';

      steps.push({
        stepIndex: 4,
        type: 'GRAPHICAL_ENVELOPE',
        title: '2×n Graphical Envelope Intersection Analysis',
        description: `OPTIMAL LOWER-ENVELOPE PEAK AT ACTIVE PAIR (${subCLabels[bestCols[0]]}, ${subCLabels[bestCols[1]]})`,
        candidates,
        activePair: [subCLabels[bestCols[0]], subCLabels[bestCols[1]]],
        v: bestRes.v.toDisplayString(),
      });
    }
  }

  // m x 2 Graphical Envelope
  if (!methodDetail && rn === 2 && rm > 2) {
    let bestV = null;
    let bestRes = null;
    let bestRows = null;
    const candidates = [];

    for (let i1 = 0; i1 < rm; i1++) {
      for (let i2 = i1 + 1; i2 < rm; i2++) {
        const sub2 = [
          [subM[i1][0], subM[i1][1]],
          [subM[i2][0], subM[i2][1]],
        ];
        const res2 = solve2x2Frac(sub2);
        if (!res2) continue;
        // Upper envelope for column player: q1*a[k][0] + q2*a[k][1] <= v
        const valid = Array.from({ length: rm }, (_, k) =>
          res2.q[0].mul(subM[k][0]).add(res2.q[1].mul(subM[k][1]))
        ).every((expected) => !expected.sub(res2.v).isPositive());

        candidates.push({
          pair: `${subRLabels[i1]} & ${subRLabels[i2]}`,
          q1: res2.q[0].toDisplayString(),
          v: res2.v.toDisplayString(),
          validOnUpperEnvelope: valid,
        });

        if (valid && (bestV === null || res2.v.sub(bestV).isNegative())) {
          bestV = res2.v;
          bestRes = res2;
          bestRows = [i1, i2];
        }
      }
    }

    if (bestRes && bestRows) {
      pFull[activeRows[bestRows[0]]] = bestRes.p[0];
      pFull[activeRows[bestRows[1]]] = bestRes.p[1];
      qFull[activeCols[0]] = bestRes.q[0];
      qFull[activeCols[1]] = bestRes.q[1];
      gameV = bestRes.v;
      methodDetail = 'm×2 GRAPHICAL UPPER ENVELOPE';

      steps.push({
        stepIndex: 4,
        type: 'GRAPHICAL_ENVELOPE',
        title: 'm×2 Graphical Upper-Envelope Intersection Analysis',
        description: `OPTIMAL UPPER-ENVELOPE VALLEY AT ACTIVE PAIR (${subRLabels[bestRows[0]]}, ${subRLabels[bestRows[1]]})`,
        candidates,
        activePair: [subRLabels[bestRows[0]], subRLabels[bestRows[1]]],
        v: bestRes.v.toDisplayString(),
      });
    }
  }

  // General m x n via Linear Programming (Big-M)
  if (!methodDetail) {
    // Shift matrix so every entry >= 1: shift K = max(0, 1 - minEntry)
    let minEntry = subM[0][0];
    for (const row of subM) {
      for (const val of row) {
        if (val.sub(minEntry).isNegative()) minEntry = val;
      }
    }
    const shift = minEntry.isPositive() ? new Fraction(0, 1) : new Fraction(1, 1).sub(minEntry);
    const shifted = subM.map((row) => row.map((v) => v.add(shift)));

    // Column player LP: Max Z = sum_{j=1..rn} y_j subject to sum_j shifted[i][j] y_j <= 1, y_j >= 0
    const colLP = solveBigM({
      isMax: true,
      objective: new Array(rn).fill(1),
      constraints: shifted.map((row) => ({
        coefficients: row.map((v) => v.toString()),
        relation: '<=',
        rhs: '1',
      })),
    });

    // Row player LP (dual): Min W = sum_{i=1..rm} x_i subject to sum_i shifted[i][j] x_i >= 1, x_i >= 0
    const rowLP = solveBigM({
      isMax: false,
      objective: new Array(rm).fill(1),
      constraints: Array.from({ length: rn }, (_, j) => ({
        coefficients: shifted.map((row) => row[j].toString()),
        relation: '>=',
        rhs: '1',
      })),
    });

    if (colLP.error || rowLP.error || !colLP.optimalZ || !rowLP.optimalZ) {
      return { error: colLP.error || rowLP.error || 'Failed to solve LP formulation for mixed game strategies.' };
    }

    const invVShifted = toFraction(colLP.optimalZ); // 1 / v'
    const vShifted = new Fraction(1, 1).div(invVShifted);
    gameV = vShifted.sub(shift);

    for (let i = 0; i < rm; i++) {
      const xi = toFraction(rowLP.variables[`X${i + 1}`] ?? 0);
      pFull[activeRows[i]] = xi.mul(vShifted);
    }
    for (let j = 0; j < rn; j++) {
      const yj = toFraction(colLP.variables[`X${j + 1}`] ?? 0);
      qFull[activeCols[j]] = yj.mul(vShifted);
    }

    methodDetail = `${rm}×${rn} LINEAR PROGRAMMING SIMPLEX REDUCTION`;

    steps.push({
      stepIndex: 4,
      type: 'LP_GAME_TRANSFORMATION',
      title: 'Linear Programming Formulation of Zero-Sum Game',
      description: `SHIFTED MATRIX BY K = ${shift.toDisplayString()} · SOLVED PRIMAL-DUAL LPs`,
      shift: shift.toDisplayString(),
      vShifted: vShifted.toDisplayString(),
      gameValue: gameV.toDisplayString(),
    });
  }

  const summary = {
    strategyType: methodDetail,
    gameValue: gameV.toDisplayString(),
    gameValueNumeric: Number(gameV.toNumber().toFixed(6)),
    rowLabels: rLabels,
    colLabels: cLabels,
    rowProbabilities: pFull.map((v) => v.toDisplayString()),
    colProbabilities: qFull.map((v) => v.toDisplayString()),
  };

  steps.push({
    stepIndex: steps.length + 1,
    type: 'FINAL_ANSWER',
    title: 'Optimal Mixed Strategies & Game Value',
    description: `GAME VALUE v* = ${summary.gameValue} (${methodDetail})`,
    ...summary,
  });

  return { ...summary, steps };
}
