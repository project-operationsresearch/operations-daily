/**
 * lpGeometry3DEngine.js
 * Exact 3D convex half-space polytope clipping (X1, X2, X3 >= 0),
 * Z-plane cross-section slicing, 3D integer lattice enumeration,
 * and 3D NLP surface mesh generation.
 */

const EPS = 1e-7;

function sub3(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
function add3(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
function scale3(a, s) {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}
function dot3(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
function cross3(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}
function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function dedupPolygon3D(pts) {
  const out = [];
  for (const p of pts) {
    if (out.length === 0 || dist3(p, out[out.length - 1]) > 1e-5) {
      out.push(p);
    }
  }
  if (out.length > 1 && dist3(out[0], out[out.length - 1]) <= 1e-5) {
    out.pop();
  }
  return out;
}

/**
 * Sorts coplanar 3D points radially around their centroid using normal n.
 */
function orderCoplanarPoints(pts, normal) {
  if (pts.length <= 2) return pts;
  const c = pts.reduce((acc, p) => add3(acc, p), { x: 0, y: 0, z: 0 });
  const centroid = scale3(c, 1 / pts.length);

  const nLen = Math.hypot(normal.x, normal.y, normal.z) || 1;
  const n = scale3(normal, 1 / nLen);

  // Build orthonormal basis (u, v) on the plane
  const ref = Math.abs(n.x) < 0.8 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const uRaw = cross3(n, ref);
  const uLen = Math.hypot(uRaw.x, uRaw.y, uRaw.z) || 1;
  const u = scale3(uRaw, 1 / uLen);
  const v = cross3(n, u);

  return [...pts].sort((a, b) => {
    const da = sub3(a, centroid);
    const db = sub3(b, centroid);
    const angA = Math.atan2(dot3(da, v), dot3(da, u));
    const angB = Math.atan2(dot3(db, v), dot3(db, u));
    return angA - angB;
  });
}

function createInitialCubeFaces(maxX, maxY, maxZ) {
  const v000 = { x: 0, y: 0, z: 0 };
  const v100 = { x: maxX, y: 0, z: 0 };
  const v110 = { x: maxX, y: maxY, z: 0 };
  const v010 = { x: 0, y: maxY, z: 0 };
  const v001 = { x: 0, y: 0, z: maxZ };
  const v101 = { x: maxX, y: 0, z: maxZ };
  const v111 = { x: maxX, y: maxY, z: maxZ };
  const v011 = { x: 0, y: maxY, z: maxZ };

  return [
    { pts: [v000, v010, v110, v100], normal: { x: 0, y: 0, z: -1 }, tag: 'axis' }, // z=0
    { pts: [v001, v101, v111, v011], normal: { x: 0, y: 0, z: 1 }, tag: 'bound' },  // z=maxZ
    { pts: [v000, v100, v101, v001], normal: { x: 0, y: -1, z: 0 }, tag: 'axis' }, // y=0
    { pts: [v010, v011, v111, v110], normal: { x: 0, y: 1, z: 0 }, tag: 'bound' },  // y=maxY
    { pts: [v000, v001, v011, v010], normal: { x: -1, y: 0, z: 0 }, tag: 'axis' }, // x=0
    { pts: [v100, v110, v111, v101], normal: { x: 1, y: 0, z: 0 }, tag: 'bound' },  // x=maxX
  ];
}

/**
 * Clips a list of convex 3D faces against half-space: a*x + b*y + c*z <= rhs
 * and caps the cross-section with a new face if clipped.
 */
export function clipPolytopeHalfSpace(faces, a, b, c, rhs, tag = 'constraint') {
  const normal = { x: a, y: b, z: c };
  const nLen = Math.hypot(a, b, c);
  if (nLen < EPS) {
    return rhs >= -EPS ? faces : [];
  }

  const nextFaces = [];
  const capPoints = [];

  for (const face of faces) {
    const pts = face.pts;
    if (!pts || pts.length < 3) continue;

    const vals = pts.map((p) => a * p.x + b * p.y + c * p.z - rhs);
    const outPts = [];

    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const prev = pts[(i + pts.length - 1) % pts.length];
      const currVal = vals[i];
      const prevVal = vals[(i + pts.length - 1) % pts.length];

      const currIn = currVal <= EPS;
      const prevIn = prevVal <= EPS;

      if (Math.abs(currVal) <= EPS) {
        capPoints.push(curr);
      }

      if (currIn) {
        if (!prevIn) {
          const t = prevVal / (prevVal - currVal);
          const inter = {
            x: prev.x + t * (curr.x - prev.x),
            y: prev.y + t * (curr.y - prev.y),
            z: prev.z + t * (curr.z - prev.z),
          };
          outPts.push(inter);
          capPoints.push(inter);
        }
        outPts.push(curr);
      } else if (prevIn) {
        const t = prevVal / (prevVal - currVal);
        const inter = {
          x: prev.x + t * (curr.x - prev.x),
          y: prev.y + t * (curr.y - prev.y),
          z: prev.z + t * (curr.z - prev.z),
        };
        outPts.push(inter);
        capPoints.push(inter);
      }
    }

    const cleanOut = dedupPolygon3D(outPts);
    if (cleanOut.length >= 3) {
      nextFaces.push({ ...face, pts: cleanOut });
    }
  }

  // Deduplicate capPoints & form closing cap face
  const uniqueCap = [];
  for (const p of capPoints) {
    if (!uniqueCap.some((q) => dist3(p, q) < 1e-4)) {
      uniqueCap.push(p);
    }
  }

  if (uniqueCap.length >= 3) {
    const ordered = orderCoplanarPoints(uniqueCap, normal);
    nextFaces.push({ pts: ordered, normal, tag });
  }

  return nextFaces;
}

export function estimate3DBounds(constraints = [], extraPoints = []) {
  let maxX = 6;
  let maxY = 6;
  let maxZ = 6;

  constraints.forEach((con) => {
    const a1 = Number(con.coefficients?.[0] ?? 0);
    const a2 = Number(con.coefficients?.[1] ?? 0);
    const a3 = Number(con.coefficients?.[2] ?? 0);
    const rhs = Number(con.rhs ?? 0);
    if (Math.abs(a1) > EPS) {
      const ix = rhs / a1;
      if (ix > 0 && ix < 200) maxX = Math.max(maxX, ix * 1.2);
    }
    if (Math.abs(a2) > EPS) {
      const iy = rhs / a2;
      if (iy > 0 && iy < 200) maxY = Math.max(maxY, iy * 1.2);
    }
    if (Math.abs(a3) > EPS) {
      const iz = rhs / a3;
      if (iz > 0 && iz < 200) maxZ = Math.max(maxZ, iz * 1.2);
    }
  });

  extraPoints.forEach((pt) => {
    if (!pt) return;
    if (Number.isFinite(pt.x) && pt.x > 0 && pt.x < 200) maxX = Math.max(maxX, pt.x * 1.25);
    if (Number.isFinite(pt.y) && pt.y > 0 && pt.y < 200) maxY = Math.max(maxY, pt.y * 1.25);
    if (Number.isFinite(pt.z) && pt.z > 0 && pt.z < 200) maxZ = Math.max(maxZ, pt.z * 1.25);
  });

  return {
    maxX: Math.ceil(Math.min(Math.max(maxX, 5), 250)),
    maxY: Math.ceil(Math.min(Math.max(maxY, 5), 250)),
    maxZ: Math.ceil(Math.min(Math.max(maxZ, 5), 250)),
  };
}

/**
 * Computes the 3D feasible polytope faces, edges, and corner vertices for 3-var LP/IP.
 */
export function compute3DFeasiblePolytope(constraints = [], customBounds = null, extraPoints = []) {
  const bounds = customBounds || estimate3DBounds(constraints, extraPoints);
  const far = {
    maxX: bounds.maxX * 3.5,
    maxY: bounds.maxY * 3.5,
    maxZ: bounds.maxZ * 3.5,
  };

  let faces = createInitialCubeFaces(far.maxX, far.maxY, far.maxZ);

  constraints.forEach((con, idx) => {
    const a1 = Number(con.coefficients?.[0] ?? 0);
    const a2 = Number(con.coefficients?.[1] ?? 0);
    const a3 = Number(con.coefficients?.[2] ?? 0);
    const rhs = Number(con.rhs ?? 0);
    const rel = con.relation || '<=';

    if (rel === '<=') {
      faces = clipPolytopeHalfSpace(faces, a1, a2, a3, rhs, `c${idx}`);
    } else if (rel === '>=') {
      faces = clipPolytopeHalfSpace(faces, -a1, -a2, -a3, -rhs, `c${idx}`);
    } else if (rel === '=') {
      // Thin slab around equality plane so the feasible cross-section renders visibly
      const epsBand = 0.04;
      faces = clipPolytopeHalfSpace(faces, a1, a2, a3, rhs + epsBand, `c${idx}`);
      faces = clipPolytopeHalfSpace(faces, -a1, -a2, -a3, -rhs + epsBand, `c${idx}`);
    }
  });

  if (faces.length === 0) {
    return { status: 'INFEASIBLE', faces: [], edges: [], vertices: [], bounds };
  }

  // Detect unboundedness if any vertex lies on outer clipping cube
  const allRawPts = faces.flatMap((f) => f.pts);
  const touchesOuter = allRawPts.some(
    (p) => p.x > bounds.maxX * 2.8 || p.y > bounds.maxY * 2.8 || p.z > bounds.maxZ * 2.8
  );

  // Clip to display bounding box
  faces = clipPolytopeHalfSpace(faces, 1, 0, 0, bounds.maxX, 'bound');
  faces = clipPolytopeHalfSpace(faces, 0, 1, 0, bounds.maxY, 'bound');
  faces = clipPolytopeHalfSpace(faces, 0, 0, 1, bounds.maxZ, 'bound');

  const vertices = [];
  const edgeMap = new Map();

  const findOrAddVert = (p) => {
    const idx = vertices.findIndex((v) => dist3(v, p) < 1e-4);
    if (idx !== -1) return idx;
    vertices.push({ x: Number(p.x.toFixed(6)), y: Number(p.y.toFixed(6)), z: Number(p.z.toFixed(6)) });
    return vertices.length - 1;
  };

  faces.forEach((face) => {
    const idxs = face.pts.map(findOrAddVert);
    for (let i = 0; i < idxs.length; i++) {
      const a = idxs[i];
      const b = idxs[(i + 1) % idxs.length];
      if (a === b) continue;
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (!edgeMap.has(key)) {
        edgeMap.set(key, [vertices[a], vertices[b]]);
      }
    }
  });

  return {
    status: touchesOuter ? 'UNBOUNDED' : 'BOUNDED',
    faces,
    edges: Array.from(edgeMap.values()),
    vertices,
    bounds,
  };
}

/**
 * Computes the 3D cross-section polygon where c1*x + c2*y + c3*z = zVal intersects the polytope.
 */
export function slicePolytopeWithZPlane(polytope, c1, c2, c3, zVal) {
  if (!polytope || !polytope.edges || polytope.edges.length === 0) return null;
  const pts = [];

  for (const [p1, p2] of polytope.edges) {
    const v1 = c1 * p1.x + c2 * p1.y + c3 * p1.z - zVal;
    const v2 = c1 * p2.x + c2 * p2.y + c3 * p2.z - zVal;

    if (Math.abs(v1) <= 1e-5) pts.push(p1);
    if (Math.abs(v2) <= 1e-5) pts.push(p2);
    if ((v1 > 1e-5 && v2 < -1e-5) || (v1 < -1e-5 && v2 > 1e-5)) {
      const t = v1 / (v1 - v2);
      pts.push({
        x: p1.x + t * (p2.x - p1.x),
        y: p1.y + t * (p2.y - p1.y),
        z: p1.z + t * (p2.z - p1.z),
      });
    }
  }

  const unique = [];
  for (const p of pts) {
    if (!unique.some((q) => dist3(p, q) < 1e-4)) unique.push(p);
  }
  if (unique.length < 3) return null;
  return orderCoplanarPoints(unique, { x: c1, y: c2, z: c3 });
}

/**
 * Enumerates feasible 3D integer lattice points (x1, x2, x3) inside constraints.
 */
export function enumerate3DIntegerLattice(constraints = [], bounds = { maxX: 8, maxY: 8, maxZ: 8 }, maxPoints = 500) {
  const lx = Math.min(Math.floor(bounds.maxX), 15);
  const ly = Math.min(Math.floor(bounds.maxY), 15);
  const lz = Math.min(Math.floor(bounds.maxZ), 15);
  const pts = [];

  for (let x = 0; x <= lx; x++) {
    for (let y = 0; y <= ly; y++) {
      for (let z = 0; z <= lz; z++) {
        const ok = constraints.every((con) => {
          const a1 = Number(con.coefficients?.[0] ?? 0);
          const a2 = Number(con.coefficients?.[1] ?? 0);
          const a3 = Number(con.coefficients?.[2] ?? 0);
          const rhs = Number(con.rhs ?? 0);
          const lhs = a1 * x + a2 * y + a3 * z;
          const rel = con.relation || '<=';
          if (rel === '<=') return lhs <= rhs + 1e-6;
          if (rel === '>=') return lhs >= rhs - 1e-6;
          return Math.abs(lhs - rhs) <= 1e-6;
        });
        if (ok) {
          pts.push({ x, y, z });
          if (pts.length >= maxPoints) return pts;
        }
      }
    }
  }
  return pts;
}

/**
 * Builds a depth-sortable 3D surface mesh grid for z = f(x1, x2).
 */
export function build3DSurfaceMesh(evalFn, domain = { minX: -5, maxX: 5, minY: -5, maxY: 5 }, gridN = 18) {
  const { minX, maxX, minY, maxY } = domain;
  const n = Math.max(6, Math.min(gridN, 26));
  const dx = (maxX - minX) / n;
  const dy = (maxY - minY) / n;

  const grid = [];
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i <= n; i++) {
    const row = [];
    const x = minX + i * dx;
    for (let j = 0; j <= n; j++) {
      const y = minY + j * dy;
      const z = evalFn(x, y);
      if (Number.isFinite(z)) {
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
      row.push({ x, y, z: Number.isFinite(z) ? z : 0 });
    }
    grid.push(row);
  }

  if (!Number.isFinite(minZ) || !Number.isFinite(maxZ)) {
    minZ = 0;
    maxZ = 1;
  }
  const spanZ = Math.abs(maxZ - minZ) < 1e-9 ? 1 : maxZ - minZ;

  const quads = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const p00 = grid[i][j];
      const p10 = grid[i + 1][j];
      const p11 = grid[i + 1][j + 1];
      const p01 = grid[i][j + 1];
      const avgZ = (p00.z + p10.z + p11.z + p01.z) / 4;
      const t = (avgZ - minZ) / spanZ;
      quads.push({
        pts: [p00, p10, p11, p01],
        avgZ,
        normZ: Math.max(0, Math.min(1, t)),
      });
    }
  }

  return { quads, minZ, maxZ, spanZ };
}
