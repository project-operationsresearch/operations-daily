/**
 * lpGeometryEngine.js
 * Exact 2D Half-Plane Feasible Region clipping (Sutherland-Hodgman),
 * equality band/segment handling, unboundedness detection, iso-Z line clipping,
 * and 2D integer lattice enumeration for LP / IP / NLP visualizations.
 */

const EPS = 1e-8;

function cross2D(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/**
 * Clips a convex polygon against half-plane: a*x + b*y <= c
 */
export function clipPolygonHalfPlane(poly, a, b, c) {
  if (!poly || poly.length === 0) return [];
  const inside = (p) => a * p.x + b * p.y <= c + EPS;

  const intersect = (p1, p2) => {
    const v1 = a * p1.x + b * p1.y - c;
    const v2 = a * p2.x + b * p2.y - c;
    const denom = v1 - v2;
    if (Math.abs(denom) < 1e-12) return { x: p1.x, y: p1.y };
    const t = v1 / denom;
    return {
      x: p1.x + t * (p2.x - p1.x),
      y: p1.y + t * (p2.y - p1.y),
    };
  };

  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const currIn = inside(curr);
    const prevIn = inside(prev);

    if (currIn) {
      if (!prevIn) out.push(intersect(prev, curr));
      out.push(curr);
    } else if (prevIn) {
      out.push(intersect(prev, curr));
    }
  }

  // Deduplicate adjacent near-identical vertices
  const dedup = [];
  for (const pt of out) {
    if (
      dedup.length === 0 ||
      Math.hypot(pt.x - dedup[dedup.length - 1].x, pt.y - dedup[dedup.length - 1].y) > 1e-6
    ) {
      dedup.push(pt);
    }
  }
  if (
    dedup.length > 1 &&
    Math.hypot(dedup[0].x - dedup[dedup.length - 1].x, dedup[0].y - dedup[dedup.length - 1].y) <= 1e-6
  ) {
    dedup.pop();
  }
  return dedup;
}

/**
 * Clips line segment a*x + b*y = c inside box [0, maxX] x [0, maxY].
 */
export function clipLineToBox(a, b, c, maxX, maxY, minX = 0, minY = 0) {
  if (Math.abs(a) < EPS && Math.abs(b) < EPS) return null;
  const pts = [];

  if (Math.abs(b) > EPS) {
    const yAtMinX = (c - a * minX) / b;
    if (yAtMinX >= minY - EPS && yAtMinX <= maxY + EPS) pts.push({ x: minX, y: yAtMinX });
    const yAtMaxX = (c - a * maxX) / b;
    if (yAtMaxX >= minY - EPS && yAtMaxX <= maxY + EPS) pts.push({ x: maxX, y: yAtMaxX });
  }
  if (Math.abs(a) > EPS) {
    const xAtMinY = (c - b * minY) / a;
    if (xAtMinY >= minX - EPS && xAtMinY <= maxX + EPS) pts.push({ x: xAtMinY, y: minY });
    const xAtMaxY = (c - b * maxY) / a;
    if (xAtMaxY >= minX - EPS && xAtMaxY <= maxX + EPS) pts.push({ x: xAtMaxY, y: maxY });
  }

  const uniq = [];
  for (const p of pts) {
    if (!uniq.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-5)) {
      uniq.push(p);
    }
  }
  if (uniq.length < 2) return null;
  return [uniq[0], uniq[1]];
}

/**
 * Estimates a natural positive viewport box [0, maxX] x [0, maxY]
 * from all axis intercepts and pairwise constraint intersections.
 */
export function estimate2DBounds(constraints = [], extraPoints = []) {
  let maxX = 8;
  let maxY = 8;

  const parsed = constraints.map((con) => ({
    a1: Number(con.coefficients?.[0] ?? 0),
    a2: Number(con.coefficients?.[1] ?? 0),
    rhs: Number(con.rhs ?? 0),
  }));

  parsed.forEach(({ a1, a2, rhs }) => {
    if (Math.abs(a1) > EPS) {
      const ix = rhs / a1;
      if (ix > 0 && ix < 500) maxX = Math.max(maxX, ix * 1.25);
    }
    if (Math.abs(a2) > EPS) {
      const iy = rhs / a2;
      if (iy > 0 && iy < 500) maxY = Math.max(maxY, iy * 1.25);
    }
  });

  for (let i = 0; i < parsed.length; i++) {
    for (let j = i + 1; j < parsed.length; j++) {
      const p1 = parsed[i];
      const p2 = parsed[j];
      const det = p1.a1 * p2.a2 - p2.a1 * p1.a2;
      if (Math.abs(det) > EPS) {
        const x = (p1.rhs * p2.a2 - p2.rhs * p1.a2) / det;
        const y = (p1.a1 * p2.rhs - p2.a1 * p1.rhs) / det;
        if (x >= -EPS && y >= -EPS && x < 500 && y < 500) {
          maxX = Math.max(maxX, x * 1.25);
          maxY = Math.max(maxY, y * 1.25);
        }
      }
    }
  }

  extraPoints.forEach((pt) => {
    if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
      if (pt.x > 0 && pt.x < 500) maxX = Math.max(maxX, pt.x * 1.25);
      if (pt.y > 0 && pt.y < 500) maxY = Math.max(maxY, pt.y * 1.25);
    }
  });

  return {
    maxX: Math.ceil(Math.min(Math.max(maxX, 6), 600)),
    maxY: Math.ceil(Math.min(Math.max(maxY, 6), 600)),
  };
}

/**
 * Computes the 2D feasible region polygon (or equality segment) in [0, maxX] x [0, maxY],
 * plus true corner vertices and unboundedness detection.
 */
export function compute2DFeasibleRegion(constraints = [], customBounds = null, extraPoints = []) {
  const baseBounds = customBounds || estimate2DBounds(constraints, extraPoints);
  const clipMaxX = baseBounds.maxX * 4;
  const clipMaxY = baseBounds.maxY * 4;

  let poly = [
    { x: 0, y: 0 },
    { x: clipMaxX, y: 0 },
    { x: clipMaxX, y: clipMaxY },
    { x: 0, y: clipMaxY },
  ];

  const halfPlanes = [];
  const eqConstraints = [];

  constraints.forEach((con, idx) => {
    const a1 = Number(con.coefficients?.[0] ?? 0);
    const a2 = Number(con.coefficients?.[1] ?? 0);
    const rhs = Number(con.rhs ?? 0);
    const rel = con.relation || '<=';

    if (rel === '<=') {
      halfPlanes.push({ a1, a2, rhs });
    } else if (rel === '>=') {
      halfPlanes.push({ a1: -a1, a2: -a2, rhs: -rhs });
    } else if (rel === '=') {
      halfPlanes.push({ a1, a2, rhs });
      halfPlanes.push({ a1: -a1, a2: -a2, rhs: -rhs });
      eqConstraints.push({ a1, a2, rhs, idx });
    }
  });

  for (const hp of halfPlanes) {
    poly = clipPolygonHalfPlane(poly, hp.a1, hp.a2, hp.rhs);
    if (poly.length === 0) break;
  }

  // Check if unbounded: any vertex hits the artificial outer far-boundary
  const touchesOuter = poly.some(
    (p) => p.x > baseBounds.maxX * 3.2 || p.y > baseBounds.maxY * 3.2
  );

  // Clip again to display viewport [0, baseBounds.maxX] x [0, baseBounds.maxY]
  let displayPoly = clipPolygonHalfPlane(poly, 1, 0, baseBounds.maxX);
  displayPoly = clipPolygonHalfPlane(displayPoly, 0, 1, baseBounds.maxY);

  // True corner vertices (exclude artificial viewport boundary points unless part of true boundary)
  const trueVertices = poly.filter(
    (p) => p.x <= baseBounds.maxX * 3.2 && p.y <= baseBounds.maxY * 3.2
  );

  // Order displayPoly CCW
  if (displayPoly.length >= 3) {
    const cx = displayPoly.reduce((s, p) => s + p.x, 0) / displayPoly.length;
    const cy = displayPoly.reduce((s, p) => s + p.y, 0) / displayPoly.length;
    displayPoly.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    if (cross2D(displayPoly[0], displayPoly[1], displayPoly[2]) < 0) {
      displayPoly.reverse();
    }
  }

  // Build visible constraint lines
  const constraintLines = constraints.map((con, idx) => {
    const a1 = Number(con.coefficients?.[0] ?? 0);
    const a2 = Number(con.coefficients?.[1] ?? 0);
    const rhs = Number(con.rhs ?? 0);
    return {
      idx,
      a1,
      a2,
      rhs,
      relation: con.relation || '<=',
      segment: clipLineToBox(a1, a2, rhs, baseBounds.maxX, baseBounds.maxY, 0, 0),
    };
  });

  // If equality constraints collapsed the polygon to 0 area, compute exact feasible segment
  let feasibleSegment = null;
  if (eqConstraints.length > 0 && displayPoly.length <= 2) {
    const eq = eqConstraints[0];
    const seg = clipLineToBox(eq.a1, eq.a2, eq.rhs, baseBounds.maxX, baseBounds.maxY, 0, 0);
    if (seg) {
      // Sample / check endpoints against all constraints
      const validPts = [];
      const candidates = [seg[0], seg[1]];
      constraints.forEach((con) => {
        const a1 = Number(con.coefficients?.[0] ?? 0);
        const a2 = Number(con.coefficients?.[1] ?? 0);
        const rhs = Number(con.rhs ?? 0);
        const det = eq.a1 * a2 - a1 * eq.a2;
        if (Math.abs(det) > EPS) {
          const x = (eq.rhs * a2 - rhs * eq.a2) / det;
          const y = (eq.a1 * rhs - a1 * eq.rhs) / det;
          if (x >= -EPS && y >= -EPS && x <= baseBounds.maxX + EPS && y <= baseBounds.maxY + EPS) {
            candidates.push({ x: Math.max(0, x), y: Math.max(0, y) });
          }
        }
      });
      candidates.forEach((pt) => {
        const ok = constraints.every((con) => {
          const a1 = Number(con.coefficients?.[0] ?? 0);
          const a2 = Number(con.coefficients?.[1] ?? 0);
          const rhs = Number(con.rhs ?? 0);
          const lhs = a1 * pt.x + a2 * pt.y;
          const rel = con.relation || '<=';
          if (rel === '<=') return lhs <= rhs + 1e-5;
          if (rel === '>=') return lhs >= rhs - 1e-5;
          return Math.abs(lhs - rhs) <= 1e-5;
        });
        if (ok && !validPts.some((q) => Math.hypot(q.x - pt.x, q.y - pt.y) < 1e-5)) {
          validPts.push(pt);
        }
      });
      if (validPts.length >= 2) {
        validPts.sort((p, q) => p.x - q.x || p.y - q.y);
        feasibleSegment = [validPts[0], validPts[validPts.length - 1]];
      } else if (validPts.length === 1) {
        feasibleSegment = [validPts[0], validPts[0]];
      }
    }
  }

  let status = 'BOUNDED';
  if (poly.length === 0 && !feasibleSegment) {
    status = 'INFEASIBLE';
  } else if (touchesOuter) {
    status = 'UNBOUNDED';
  }

  return {
    status,
    polygon: displayPoly,
    feasibleSegment,
    vertices: trueVertices,
    constraintLines,
    bounds: baseBounds,
  };
}

/**
 * Enumerates feasible integer lattice points (x1, x2) in [0, maxX] x [0, maxY].
 */
export function enumerateIntegerLattice(constraints = [], bounds = { maxX: 12, maxY: 12 }, maxPoints = 450) {
  const limX = Math.min(Math.floor(bounds.maxX), 40);
  const limY = Math.min(Math.floor(bounds.maxY), 40);
  const pts = [];

  for (let x = 0; x <= limX; x++) {
    for (let y = 0; y <= limY; y++) {
      const ok = constraints.every((con) => {
        const a1 = Number(con.coefficients?.[0] ?? 0);
        const a2 = Number(con.coefficients?.[1] ?? 0);
        const rhs = Number(con.rhs ?? 0);
        const lhs = a1 * x + a2 * y;
        const rel = con.relation || '<=';
        if (rel === '<=') return lhs <= rhs + 1e-7;
        if (rel === '>=') return lhs >= rhs - 1e-7;
        return Math.abs(lhs - rhs) <= 1e-7;
      });
      if (ok) {
        pts.push({ x, y });
        if (pts.length >= maxPoints) return pts;
      }
    }
  }
  return pts;
}

/**
 * Clips c1*x1 + c2*x2 = zVal inside [0, maxX] x [0, maxY].
 */
export function computeIsoObjectiveSegment(c1, c2, zVal, bounds = { maxX: 12, maxY: 12 }) {
  return clipLineToBox(Number(c1), Number(c2), Number(zVal), bounds.maxX, bounds.maxY, 0, 0);
}
