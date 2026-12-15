/**
 * Nonlinear & Parabolic Programming Engine (OR II)
 * Supports:
 * 1. PARABOLIC_1D: f(x) = a x^2 + b x + c over optional bounds [L, U]
 * 2. PARABOLIC_2D_KKT: f(x1, x2) = a x1^2 + b x2^2 + c x1 x2 + d x1 + e x2 + k
 *    with optional linear inequality constraints g_i(x1, x2) <= r_i and x1, x2 >= 0
 * 3. LAGRANGE: Quadratic / Parabolic f(x1, x2) subject to linear equality p x1 + q x2 = r
 * 4. GOLDEN_SECTION: 1D Golden-Section Search on c3 x^3 + c2 x^2 + c1 x + c0 over [a, b]
 */

import { Fraction, toFraction } from '../fractionUtils.js';

const round = (v, dp = 6) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

function formatQuad2DObj(A, B, C, D, E, K) {
  const terms = [
    [A, 'x₁²'],
    [B, 'x₂²'],
    [C, 'x₁x₂'],
    [D, 'x₁'],
    [E, 'x₂'],
    [K, ''],
  ];
  let out = '';
  for (const [val, sym] of terms) {
    if (val === 0 && sym !== '') continue;
    if (val === 0 && sym === '' && out !== '') continue;
    const absVal = Math.abs(val);
    const magStr = sym ? (absVal === 1 ? sym : `${absVal}${sym}`) : `${absVal}`;
    if (out === '') {
      out = val < 0 ? `-${magStr}` : magStr;
    } else {
      out += val < 0 ? ` - ${magStr}` : ` + ${magStr}`;
    }
  }
  return out || '0';
}

function solve2x2Linear(m11, m12, rhs1, m21, m22, rhs2) {
  const det = m11 * m22 - m12 * m21;
  if (Math.abs(det) < 1e-10) return null;
  const x1 = (rhs1 * m22 - m12 * rhs2) / det;
  const x2 = (m11 * rhs2 - rhs1 * m21) / det;
  return [x1, x2];
}

function solve3x3Linear(M, rhs) {
  const aug = M.map((r, i) => [...r, rhs[i]]);
  for (let col = 0; col < 3; col++) {
    let piv = col;
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[piv][col])) piv = r;
    }
    if (Math.abs(aug[piv][col]) < 1e-10) return null;
    [aug[col], aug[piv]] = [aug[piv], aug[col]];
    const d = aug[col][col];
    for (let j = col; j < 4; j++) aug[col][j] /= d;
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const f = aug[r][col];
      for (let j = col; j < 4; j++) aug[r][j] -= f * aug[col][j];
    }
  }
  return [aug[0][3], aug[1][3], aug[2][3]];
}

/**
 * 1. 1D Parabolic Optimization: f(x) = ax^2 + bx + c
 */
export function solveParabolic1D({
  a = -1,
  b = 6,
  c = 2,
  isMax = true,
  lowerBound = '',
  upperBound = '',
}) {
  const A = toFraction(a);
  const B = toFraction(b);
  const C = toFraction(c);

  if (A.isZero()) {
    return { error: 'Coefficient "a" of x² must be non-zero for a parabolic objective.' };
  }

  const hasL = String(lowerBound ?? '').trim() !== '';
  const hasU = String(upperBound ?? '').trim() !== '';
  const L = hasL ? toFraction(lowerBound) : null;
  const U = hasU ? toFraction(upperBound) : null;

  if (L && U && L.toNumber() > U.toNumber()) {
    return { error: 'Lower bound cannot exceed upper bound.' };
  }

  const evalF = (xFrac) => A.mul(xFrac).mul(xFrac).add(B.mul(xFrac)).add(C);

  // Vertex: f'(x) = 2ax + b = 0 -> x* = -b / (2a)
  const vertexX = B.neg().div(A.mul(new Fraction(2, 1)));
  const vertexF = evalF(vertexX);
  const secondDeriv = A.mul(new Fraction(2, 1));
  const concavity = secondDeriv.isPositive() ? 'CONVEX (f"(x) > 0 — GLOBAL MINIMUM AT VERTEX)' : 'CONCAVE (f"(x) < 0 — GLOBAL MAXIMUM AT VERTEX)';

  const vertexInBounds =
    (!L || vertexX.toNumber() >= L.toNumber() - 1e-9) &&
    (!U || vertexX.toNumber() <= U.toNumber() + 1e-9);

  if (!hasL || !hasU) {
    if ((isMax && secondDeriv.isPositive()) || (!isMax && secondDeriv.isNegative())) {
      const domainStr = !hasL && !hasU ? '(-∞, +∞)' : hasL ? `[${L.toDisplayString()}, +∞)` : `(-∞, ${U.toDisplayString()}]`;
      return {
        error: `Unbounded Optimum: f''(x) = ${secondDeriv.toDisplayString()} implies f(x) is ${secondDeriv.isPositive() ? 'convex (no finite maximum)' : 'concave (no finite minimum)'} on ${domainStr}. Specify closed interval bounds [L, U] to bound the domain.`,
      };
    }
  }

  const candidates = [];
  if (vertexInBounds) {
    candidates.push({ point: 'VERTEX (f\'(x)=0)', x: vertexX, fx: vertexF });
  }
  if (L) candidates.push({ point: 'LOWER BOUND (L)', x: L, fx: evalF(L) });
  if (U) candidates.push({ point: 'UPPER BOUND (U)', x: U, fx: evalF(U) });

  let best = candidates[0];
  for (const cand of candidates) {
    if (isMax ? cand.fx.toNumber() > best.fx.toNumber() : cand.fx.toNumber() < best.fx.toNumber()) {
      best = cand;
    }
  }

  const summary = {
    method: 'PARABOLIC_1D',
    isMax,
    optimalX: best.x.toDisplayString(),
    optimalXNumeric: round(best.x.toNumber(), 6),
    optimalZ: best.fx.toDisplayString(),
    optimalZNumeric: round(best.fx.toNumber(), 6),
    vertexX: vertexX.toDisplayString(),
    vertexF: vertexF.toDisplayString(),
    secondDeriv: secondDeriv.toDisplayString(),
    concavity,
    winningSource: best.point,
  };

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: '1D Parabolic Objective & Domain',
      description: `${isMax ? 'MAXIMIZE' : 'MINIMIZE'} f(x) = ${A.toDisplayString()}x² + (${B.toDisplayString()})x + (${C.toDisplayString()})`,
      method: 'PARABOLIC_1D',
      isMax,
      a: A.toDisplayString(),
      b: B.toDisplayString(),
      c: C.toDisplayString(),
      lowerBound: L ? L.toDisplayString() : '-∞',
      upperBound: U ? U.toDisplayString() : '+∞',
    },
    {
      stepIndex: 2,
      type: 'CALCULUS_STATIONARY',
      title: 'First & Second Derivative Calculus Test',
      description: `f'(x) = ${secondDeriv.toDisplayString()}x + (${B.toDisplayString()}) = 0  ⇒  x_vertex = ${vertexX.toDisplayString()}`,
      vertexX: vertexX.toDisplayString(),
      vertexF: vertexF.toDisplayString(),
      secondDeriv: secondDeriv.toDisplayString(),
      concavity,
      vertexInBounds,
      candidates: candidates.map((cd) => ({
        point: cd.point,
        x: cd.x.toDisplayString(),
        fx: cd.fx.toDisplayString(),
      })),
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Optimal Parabolic Solution',
      description: `OPTIMUM AT x* = ${summary.optimalX} WITH f(x*) = ${summary.optimalZ}`,
      ...summary,
    },
  ];

  return { ...summary, steps };
}

/**
 * 2. 2D Parabolic / Quadratic Programming with Linear Constraints (KKT Active-Set)
 * f(x1, x2) = a x1^2 + b x2^2 + c x1 x2 + d x1 + e x2 + k
 */
export function solveParabolic2DKKT({
  a = -1,
  b = -1,
  c = 0,
  d = 6,
  e = 8,
  k = 0,
  isMax = true,
  constraints = [],
  nonNegative = true,
}) {
  const A = Number(a);
  const B = Number(b);
  const C = Number(c);
  const D = Number(d);
  const E = Number(e);
  const K = Number(k) || 0;

  if (![A, B, C, D, E, K].every(Number.isFinite)) {
    return { error: 'All quadratic objective coefficients must be valid finite numbers.' };
  }

  const evalObj = (x1, x2) => A * x1 * x1 + B * x2 * x2 + C * x1 * x2 + D * x1 + E * x2 + K;
  const grad = (x1, x2) => [2 * A * x1 + C * x2 + D, 2 * B * x2 + C * x1 + E];

  // Hessian H = [[2A, C], [C, 2B]]
  const h11 = 2 * A;
  const h22 = 2 * B;
  const detH = h11 * h22 - C * C;
  let curvature = 'INDEFINITE (SADDLE)';
  if (detH > 1e-9 && h11 > 0) curvature = 'STRICTLY CONVEX (H POSITIVE DEFINITE)';
  else if (detH > 1e-9 && h11 < 0) curvature = 'STRICTLY CONCAVE (H NEGATIVE DEFINITE)';
  else if (Math.abs(detH) <= 1e-9 && h11 >= 0 && h22 >= 0) curvature = 'CONVEX SEMIDEFINITE';
  else if (Math.abs(detH) <= 1e-9 && h11 <= 0 && h22 <= 0) curvature = 'CONCAVE SEMIDEFINITE';

  // Normalize constraints into g(x1, x2) = p*x1 + q*x2 <= r
  const ineqList = [];
  (constraints || []).forEach((con, idx) => {
    const p = Number(con.p ?? con.coefficients?.[0] ?? 0);
    const q = Number(con.q ?? con.coefficients?.[1] ?? 0);
    const r = Number(con.rhs ?? 0);
    const rel = con.relation || '<=';
    if (!Number.isFinite(p) || !Number.isFinite(q) || !Number.isFinite(r)) return;
    if (rel === '<=') ineqList.push({ label: `C${idx + 1}`, p, q, r });
    else if (rel === '>=') ineqList.push({ label: `C${idx + 1}`, p: -p, q: -q, r: -r });
    else {
      ineqList.push({ label: `C${idx + 1}(≤)`, p, q, r });
      ineqList.push({ label: `C${idx + 1}(≥)`, p: -p, q: -q, r: -r });
    }
  });

  if (nonNegative) {
    ineqList.push({ label: 'x₁ ≥ 0', p: -1, q: 0, r: 0 });
    ineqList.push({ label: 'x₂ ≥ 0', p: 0, q: -1, r: 0 });
  }

  const isFeasible = (x1, x2) =>
    ineqList.every((cItem) => cItem.p * x1 + cItem.q * x2 <= cItem.r + 1e-7);

  const kktCandidates = [];

  const isConcave = h11 <= 1e-9 && h22 <= 1e-9 && detH >= -1e-9;
  const isConvex = h11 >= -1e-9 && h22 >= -1e-9 && detH >= -1e-9;
  const secondOrderInteriorOk = isMax ? isConcave : isConvex;

  // Active Set 0: Unconstrained stationary point
  const unc = solve2x2Linear(2 * A, C, -D, C, 2 * B, -E);
  if (unc) {
    const [ux1, ux2] = unc;
    const feas = isFeasible(ux1, ux2);
    kktCandidates.push({
      activeSet: 'NONE (INTERIOR)',
      x1: round(ux1),
      x2: round(ux2),
      fx: round(evalObj(ux1, ux2)),
      lambdas: [],
      primalFeasible: feas,
      kktValid: feas && secondOrderInteriorOk,
    });
  }

  // Active Set 1: Single active constraint i
  for (let i = 0; i < ineqList.length; i++) {
    const { label, p, q, r } = ineqList[i];
    // For Max: grad(f) = lambda * [p, q] -> 2Ax1 + Cx2 - p*lambda = -D; Cx1 + 2Bx2 - q*lambda = -E; px1 + qx2 = r
    // For Min: grad(f) = -lambda * [p, q] -> flip sign on lambda interpretation
    const sol = solve3x3Linear(
      [
        [2 * A, C, -p],
        [C, 2 * B, -q],
        [p, q, 0],
      ],
      [-D, -E, r]
    );
    if (!sol) continue;
    const [x1, x2, rawLam] = sol;
    const lambda = isMax ? rawLam : -rawLam;
    const feas = isFeasible(x1, x2);
    const dualOk = lambda >= -1e-7;
    kktCandidates.push({
      activeSet: label,
      x1: round(x1),
      x2: round(x2),
      fx: round(evalObj(x1, x2)),
      lambdas: [`λ(${label}) = ${round(lambda, 4)}`],
      primalFeasible: feas,
      kktValid: feas && dualOk,
    });
  }

  // Active Set 2: Pairwise intersections of active constraints
  for (let i = 0; i < ineqList.length; i++) {
    for (let j = i + 1; j < ineqList.length; j++) {
      const c1 = ineqList[i];
      const c2 = ineqList[j];
      const pt = solve2x2Linear(c1.p, c1.q, c1.r, c2.p, c2.q, c2.r);
      if (!pt) continue;
      const [x1, x2] = pt;
      if (!isFeasible(x1, x2)) continue;
      const [g1, g2] = grad(x1, x2);
      const lams = solve2x2Linear(c1.p, c2.p, g1, c1.q, c2.q, g2);
      let dualOk = false;
      let lamDesc = [];
      if (lams) {
        const l1 = isMax ? lams[0] : -lams[0];
        const l2 = isMax ? lams[1] : -lams[1];
        dualOk = l1 >= -1e-7 && l2 >= -1e-7;
        lamDesc = [`λ(${c1.label})=${round(l1, 3)}`, `λ(${c2.label})=${round(l2, 3)}`];
      }
      kktCandidates.push({
        activeSet: `${c1.label} ∩ ${c2.label}`,
        x1: round(x1),
        x2: round(x2),
        fx: round(evalObj(x1, x2)),
        lambdas: lamDesc,
        primalFeasible: true,
        kktValid: dualOk,
      });
    }
  }

  const feasiblePool = kktCandidates.filter((pt) => pt.primalFeasible);
  const seedPt = feasiblePool[0]
    ? [feasiblePool[0].x1, feasiblePool[0].x2]
    : ineqList.length === 0 || isFeasible(0, 0)
      ? [0, 0]
      : null;

  if (seedPt) {
    const [sx, sy] = seedPt;
    const rayDirs = [
      [1, 0], [0, 1], [1, 1], [-1, 0],
      [0, -1], [-1, -1], [1, -1], [-1, 1],
    ];
    for (const [dx, dy] of rayDirs) {
      const rayFeasible = ineqList.every((cItem) => cItem.p * dx + cItem.q * dy <= 1e-9);
      if (!rayFeasible) continue;
      const qDir = A * dx * dx + B * dy * dy + C * dx * dy;
      const linDir = (2 * A * sx + C * sy + D) * dx + (2 * B * sy + C * sx + E) * dy;
      const isUnboundedRay = isMax
        ? qDir > 1e-9 || (Math.abs(qDir) <= 1e-9 && linDir > 1e-9)
        : qDir < -1e-9 || (Math.abs(qDir) <= 1e-9 && linDir < -1e-9);
      if (isUnboundedRay) {
        return {
          error: 'Unbounded Optimum: The objective grows without bound along a feasible direction. Add bounding constraints.',
        };
      }
    }
  }

  if (feasiblePool.length === 0) {
    return { error: 'No primal-feasible KKT stationary or boundary vertex found. Check constraint consistency.' };
  }

  const kktPool = feasiblePool.filter((pt) => pt.kktValid);
  if (kktPool.length === 0) {
    return { error: 'No valid KKT optimum found on the given feasible region.' };
  }

  const best = kktPool.reduce((acc, cur) =>
    isMax ? (cur.fx > acc.fx ? cur : acc) : (cur.fx < acc.fx ? cur : acc)
  );

  const summary = {
    method: 'PARABOLIC_2D_KKT',
    isMax,
    optimalX1: best.x1,
    optimalX2: best.x2,
    optimalZ: best.fx,
    activeSet: best.activeSet,
    curvature,
    detH: round(detH, 4),
    kktCandidates,
  };

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: '2D Parabolic / Quadratic Program',
      description: `${isMax ? 'MAXIMIZE' : 'MINIMIZE'} f(x₁,x₂) = ${formatQuad2DObj(A, B, C, D, E, K)}`,
      method: 'PARABOLIC_2D_KKT',
      isMax,
      coeffs: { a: A, b: B, c: C, d: D, e: E, k: K },
      constraints: constraints || [],
      nonNegative,
    },
    {
      stepIndex: 2,
      type: 'HESSIAN_CLASSIFICATION',
      title: 'Hessian Matrix & Curvature Analysis',
      description: `det(H) = ${round(detH, 4)} · ${curvature}`,
      hessian: [
        [round(h11, 4), round(C, 4)],
        [round(C, 4), round(h22, 4)],
      ],
      detH: round(detH, 4),
      curvature,
    },
    {
      stepIndex: 3,
      type: 'KKT_ENUMERATION',
      title: 'Karush-Kuhn-Tucker (KKT) Active-Set Candidates',
      description: 'EVALUATE STATIONARY POINTS, PRIMAL FEASIBILITY, AND DUAL MULTIPLIERS (λ ≥ 0)',
      kktCandidates,
    },
    {
      stepIndex: 4,
      type: 'FINAL_ANSWER',
      title: 'Optimal Quadratic Programming Solution',
      description: `OPTIMUM (x₁*, x₂*) = (${best.x1}, ${best.x2}) · f* = ${best.fx}`,
      ...summary,
    },
  ];

  return { ...summary, steps };
}

/**
 * 3. Lagrange Multipliers for Equality-Constrained Parabolic / Quadratic f(x1, x2)
 * Subject to p x1 + q x2 = r
 */
export function solveLagrangeQuadratic({
  a = 1,
  b = 1,
  c = 0,
  d = 0,
  e = 0,
  k = 0,
  p = 1,
  q = 1,
  r = 10,
  isMax = false,
}) {
  const A = toFraction(a);
  const B = toFraction(b);
  const C = toFraction(c);
  const D = toFraction(d);
  const E = toFraction(e);
  const K = toFraction(k);
  const P = toFraction(p);
  const Q = toFraction(q);
  const R = toFraction(r);

  if (P.isZero() && Q.isZero()) {
    return { error: 'Constraint coefficients p and q cannot both be zero.' };
  }

  // 3x3 exact system:
  // 2A x1 + C x2 - P lambda = -D
  // C x1 + 2B x2 - Q lambda = -E
  // P x1 + Q x2 + 0 lambda = R
  const M = [
    [A.mul(2), C, P.neg()],
    [C, B.mul(2), Q.neg()],
    [P, Q, new Fraction(0, 1)],
  ];
  const rhs = [D.neg(), E.neg(), R];

  // Exact Fraction Gaussian elimination
  const aug = M.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < 3; col++) {
    let piv = col;
    while (piv < 3 && aug[piv][col].isZero()) piv++;
    if (piv === 3) {
      return { error: 'Lagrangian KKT system is singular (no unique stationary point).' };
    }
    [aug[col], aug[piv]] = [aug[piv], aug[col]];
    const dVal = aug[col][col];
    for (let j = col; j < 4; j++) aug[col][j] = aug[col][j].div(dVal);
    for (let row = 0; row < 3; row++) {
      if (row === col || aug[row][col].isZero()) continue;
      const fac = aug[row][col];
      for (let j = col; j < 4; j++) aug[row][j] = aug[row][j].sub(fac.mul(aug[col][j]));
    }
  }

  const x1 = aug[0][3];
  const x2 = aug[1][3];
  const lambda = aug[2][3];
  const fx = A.mul(x1).mul(x1).add(B.mul(x2).mul(x2)).add(C.mul(x1).mul(x2)).add(D.mul(x1)).add(E.mul(x2)).add(K);

  // Bordered Hessian determinant: |0, P, Q; P, 2A, C; Q, C, 2B|
  // = -P*(P*2B - C*Q) + Q*(P*C - 2A*Q) = 2*P*Q*C - 2*B*P^2 - 2*A*Q^2
  const borderedDet = new Fraction(2, 1)
    .mul(P)
    .mul(Q)
    .mul(C)
    .sub(new Fraction(2, 1).mul(B).mul(P).mul(P))
    .sub(new Fraction(2, 1).mul(A).mul(Q).mul(Q));

  const nature = borderedDet.isPositive()
    ? 'CONSTRAINED LOCAL MAXIMUM (|H̄| > 0)'
    : borderedDet.isNegative()
    ? 'CONSTRAINED LOCAL MINIMUM (|H̄| < 0)'
    : 'BORDERED HESSIAN INCONCLUSIVE (|H̄| = 0)';

  const summary = {
    method: 'LAGRANGE',
    isMax,
    optimalX1: x1.toDisplayString(),
    optimalX2: x2.toDisplayString(),
    lambda: lambda.toDisplayString(),
    optimalZ: fx.toDisplayString(),
    borderedDet: borderedDet.toDisplayString(),
    nature,
  };

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Lagrangian Function L(x₁, x₂, λ)',
      description: `L = f(x₁,x₂) - λ(${P.toDisplayString()}x₁ + ${Q.toDisplayString()}x₂ - ${R.toDisplayString()})`,
      method: 'LAGRANGE',
      isMax,
      coeffs: { a: A.toDisplayString(), b: B.toDisplayString(), c: C.toDisplayString(), d: D.toDisplayString(), e: E.toDisplayString(), k: K.toDisplayString() },
      constraint: { p: P.toDisplayString(), q: Q.toDisplayString(), r: R.toDisplayString() },
    },
    {
      stepIndex: 2,
      type: 'LAGRANGE_KKT',
      title: 'First-Order Stationary System & Bordered Hessian',
      description: `∇L = 0 SOLVED EXACTLY · |H̄| = ${borderedDet.toDisplayString()} (${nature})`,
      ...summary,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Final Constrained Optimum',
      description: `(x₁*, x₂*) = (${summary.optimalX1}, ${summary.optimalX2}), λ* = ${summary.lambda}, f* = ${summary.optimalZ}`,
      ...summary,
    },
  ];

  return { ...summary, steps };
}

/**
 * 4. 1D Golden-Section Search on c3 x^3 + c2 x^2 + c1 x + c0 over [a, b]
 */
export function solveGoldenSection({
  coeffs = [0, -1, 6, 0], // [c3, c2, c1, c0]
  lowerBound = 0,
  upperBound = 5,
  isMax = true,
  tolerance = 0.01,
  maxIterations = 25,
}) {
  const [c3, c2, c1, c0] = [0, 1, 2, 3].map((i) => Number(coeffs[i] ?? 0));
  let a = Number(lowerBound);
  let b = Number(upperBound);
  const tol = Math.max(1e-5, Number(tolerance) || 0.01);
  const maxIter = Math.min(40, Math.max(1, Math.floor(Number(maxIterations) || 25)));

  if (!Number.isFinite(a) || !Number.isFinite(b) || a >= b) {
    return { error: 'Lower bound (a) must be strictly less than upper bound (b).' };
  }

  const evalF = (x) => c3 * x * x * x + c2 * x * x + c1 * x + c0;
  const phi = (Math.sqrt(5) - 1) / 2; // 0.6180339887...

  let x1 = b - phi * (b - a);
  let x2 = a + phi * (b - a);
  let f1 = evalF(x1);
  let f2 = evalF(x2);

  const iterations = [];
  for (let iter = 1; iter <= maxIter; iter++) {
    const intervalLen = b - a;
    iterations.push({
      iter,
      a: round(a, 5),
      b: round(b, 5),
      x1: round(x1, 5),
      x2: round(x2, 5),
      f1: round(f1, 5),
      f2: round(f2, 5),
      width: round(intervalLen, 5),
    });

    if (intervalLen <= tol) break;

    const keepRight = isMax ? f2 > f1 : f2 < f1;
    if (keepRight) {
      a = x1;
      x1 = x2;
      f1 = f2;
      x2 = a + phi * (b - a);
      f2 = evalF(x2);
    } else {
      b = x2;
      x2 = x1;
      f2 = f1;
      x1 = b - phi * (b - a);
      f1 = evalF(x1);
    }
  }

  const xOpt = (a + b) / 2;
  const fOpt = evalF(xOpt);

  const summary = {
    method: 'GOLDEN_SECTION',
    isMax,
    optimalX: round(xOpt, 5),
    optimalZ: round(fOpt, 5),
    finalInterval: [round(a, 5), round(b, 5)],
    iterationCount: iterations.length,
    iterations,
  };

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Golden-Section Search Setup',
      description: `${isMax ? 'MAXIMIZE' : 'MINIMIZE'} f(x) = ${c3}x³ + ${c2}x² + ${c1}x + ${c0} ON [${lowerBound}, ${upperBound}] (ε = ${tol})`,
      method: 'GOLDEN_SECTION',
      isMax,
      coeffs: [c3, c2, c1, c0],
      lowerBound,
      upperBound,
      tolerance: tol,
    },
    {
      stepIndex: 2,
      type: 'GOLDEN_ITERATIONS',
      title: 'Interval Reduction Trace (φ = 0.61803)',
      description: `CONVERGED IN ${iterations.length} ITERATIONS TO INTERVAL WIDTH ≤ ${tol}`,
      iterations,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Final Numerical Optimum',
      description: `x* ≈ ${summary.optimalX} · f(x*) ≈ ${summary.optimalZ}`,
      ...summary,
    },
  ];

  return { ...summary, steps };
}
