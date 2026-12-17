import React, { useState, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import SvgMathText from '../SvgMathText';
import MathText from '../../common/MathText';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { CAMERA_PRESETS, project3DPoint, sortFacesByDepth } from '../../../services/visual/projection3DEngine';
import {
  compute3DFeasiblePolytope,
  slicePolytopeWithZPlane,
  enumerate3DIntegerLattice,
  build3DSurfaceMesh,
} from '../../../services/visual/lpGeometry3DEngine';
import { formatVizNumber } from '../../../services/visual/chartScaleUtils';
import { solveBigM } from '../../../services/bigMEngine';
import { solveBranchAndBound } from '../../../services/branchAndBoundEngine';
import { solveParabolic2DKKT } from '../../../services/or2/nonlinearProgrammingEngine';
import { checkMatchesCurrentDailyProblem } from '../../../services/dailyChallengesService';
import { toFraction } from '../../../services/fractionUtils';

const parseNumSafe = (val, fallback = 0) => {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  try {
    return toFraction(String(val)).toNumber();
  } catch {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }
};

const PRESETS = [
  {
    id: 'lp3d_tetra',
    label: '3D LP: Simplex Tetrahedron Polytope',
    mode: 'LP_3D',
    isMax: true,
    c1: 5,
    c2: 4,
    c3: 6,
    constraints: [
      { coefficients: [1, 1, 1], relation: '<=', rhs: 6 },
      { coefficients: [2, 1, 0], relation: '<=', rhs: 8 },
      { coefficients: [0, 1, 2], relation: '<=', rhs: 8 },
    ],
  },
  {
    id: 'ip3d_lattice',
    label: '3D IP: Integer Lattice inside Polytope',
    mode: 'IP_3D',
    isMax: true,
    c1: 6,
    c2: 5,
    c3: 7,
    constraints: [
      { coefficients: [2, 1, 2], relation: '<=', rhs: 9 },
      { coefficients: [1, 2, 1], relation: '<=', rhs: 8 },
    ],
  },
  {
    id: 'nlp3d_dome',
    label: '3D NLP: Concave Paraboloid Dome',
    mode: 'NLP_3D',
    isMax: true,
    a: -1,
    b: -1.5,
    c: 0,
    d: 4,
    e: 6,
    k: 12,
    domainSpan: 5,
  },
  {
    id: 'nlp3d_saddle',
    label: '3D NLP: Hyperbolic Saddle Surface',
    mode: 'NLP_3D',
    isMax: false,
    a: 1,
    b: -1,
    c: 0,
    d: 0,
    e: 0,
    k: 5,
    domainSpan: 4,
  },
];

const Optimization3DVisual = () => {
  const { formatConfig } = useNumberFormat();
  const location = useLocation();
  const startInNlp3D = !location.state?.visualRecord && location.state?.initialMode === 'NLP_3D';
  const [selectedPreset, setSelectedPreset] = useState(() =>
    startInNlp3D ? 'nlp3d_dome' : PRESETS[0].id
  );
  const [mode, setMode] = useState(() => (startInNlp3D ? 'NLP_3D' : 'LP_3D')); // 'LP_3D' | 'IP_3D' | 'NLP_3D'
  const [isMax, setIsMax] = useState(true);

  // Camera orbit state
  const [yaw, setYaw] = useState(CAMERA_PRESETS.ISO.yaw);
  const [pitch, setPitch] = useState(CAMERA_PRESETS.ISO.pitch);
  const orbitRef = useRef({ active: false, x: 0, y: 0, yaw: 0, pitch: 0 });

  // 3D LP / IP state
  const [c1, setC1] = useState(5);
  const [c2, setC2] = useState(4);
  const [c3, setC3] = useState(6);
  const [constraints, setConstraints] = useState(PRESETS[0].constraints);
  const [zSlicePct, setZSlicePct] = useState(72);
  const [showZSlice, setShowZSlice] = useState(true);
  const [showLattice3D, setShowLattice3D] = useState(true);

  // 3D NLP state z = Ax1^2 + Bx2^2 + Cx1x2 + Dx1 + Ex2 + K
  const [a, setA] = useState(-1);
  const [b, setB] = useState(-1.5);
  const [c, setC] = useState(0);
  const [d, setD] = useState(4);
  const [e, setE] = useState(6);
  const [k, setK] = useState(12);
  const [domainSpan, setDomainSpan] = useState(5);
  const [showConstraintCut, setShowConstraintCut] = useState(false);

  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setIsMax(p.isMax);
    setImportError('');
    if (p.mode === 'LP_3D' || p.mode === 'IP_3D') {
      setC1(p.c1);
      setC2(p.c2);
      setC3(p.c3);
      setConstraints(p.constraints.map((con) => ({ ...con, coefficients: [...con.coefficients] })));
    } else {
      setA(p.a);
      setB(p.b);
      setC(p.c);
      setD(p.d);
      setE(p.e);
      setK(p.k);
      setDomainSpan(p.domainSpan || 5);
    }
  };

  const handleRandomize = () => {
    setImportError('');
    const rnd = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
    if (mode === 'LP_3D' || mode === 'IP_3D') {
      setIsMax(true);
      setC1(rnd(2, 9));
      setC2(rnd(2, 9));
      setC3(rnd(2, 9));
      setConstraints([
        { coefficients: [1, 1, 1], relation: '<=', rhs: rnd(5, 8) },
        { coefficients: [rnd(1, 2), 1, 0], relation: '<=', rhs: rnd(5, 9) },
        { coefficients: [0, 1, rnd(1, 2)], relation: '<=', rhs: rnd(5, 9) },
      ]);
    } else {
      const sign = isMax ? -1 : 1;
      setA(sign * rnd(1, 2));
      setB(sign * rnd(1, 2));
      setC(0);
      setD(-sign * rnd(2, 6));
      setE(-sign * rnd(2, 6));
      setK(rnd(4, 14));
    }
  };

  const lockout = useMemo(() => {
    if (mode === 'LP_3D' || mode === 'IP_3D') {
      return checkMatchesCurrentDailyProblem(mode === 'IP_3D' ? 'IP' : 'LP', {
        isMax,
        objective: [Number(c1), Number(c2), Number(c3)],
        constraints,
      });
    }
    return checkMatchesCurrentDailyProblem('NLP', {
      method: 'PARABOLIC_2D_KKT',
      isMax,
      a: Number(a),
      b: Number(b),
      c: Number(c),
      d: Number(d),
      e: Number(e),
      k: Number(k),
      constraints: [],
    });
  }, [mode, isMax, c1, c2, c3, constraints, a, b, c, d, e, k]);

  const data = useMemo(() => {
    if (lockout?.isMatch) return { locked: true };

    if (mode === 'LP_3D' || mode === 'IP_3D') {
      const obj = [Number(c1) || 0, Number(c2) || 0, Number(c3) || 0];
      const cleanCons = constraints.map((con) => ({
        coefficients: [
          Number(con.coefficients?.[0]) || 0,
          Number(con.coefficients?.[1]) || 0,
          Number(con.coefficients?.[2]) || 0,
        ],
        relation: con.relation || '<=',
        rhs: Number(con.rhs) || 0,
      }));

      const lpSol = solveBigM({ isMax, objective: obj, constraints: cleanCons });
      const ipSol = mode === 'IP_3D' ? solveBranchAndBound({ isMax, objective: obj, constraints: cleanCons }) : null;

      const optPt =
        lpSol && !lpSol.error && lpSol.variables
          ? {
              x: parseNumSafe(lpSol.variables.X1 ?? lpSol.variables['X₁'] ?? 0),
              y: parseNumSafe(lpSol.variables.X2 ?? lpSol.variables['X₂'] ?? 0),
              z: parseNumSafe(lpSol.variables.X3 ?? lpSol.variables['X₃'] ?? 0),
              objZ: parseNumSafe(lpSol.optimalZNumeric ?? lpSol.optimalZ ?? 0),
            }
          : null;

      const ipOptPt =
        ipSol && !ipSol.error && ipSol.variables
          ? {
              x: parseNumSafe(ipSol.variables.X1 ?? ipSol.variables['X₁'] ?? 0),
              y: parseNumSafe(ipSol.variables.X2 ?? ipSol.variables['X₂'] ?? 0),
              z: parseNumSafe(ipSol.variables.X3 ?? ipSol.variables['X₃'] ?? 0),
              objZ: parseNumSafe(ipSol.optimalZNumeric ?? ipSol.optimalZ ?? 0),
            }
          : null;

      const polytope = compute3DFeasiblePolytope(cleanCons, null, [optPt, ipOptPt]);
      const lattice = mode === 'IP_3D' ? enumerate3DIntegerLattice(cleanCons, polytope.bounds) : [];

      const zVals = polytope.vertices.map((v) => obj[0] * v.x + obj[1] * v.y + obj[2] * v.z);
      if (optPt) zVals.push(optPt.objZ);
      const minZ = zVals.length ? Math.min(...zVals) : 0;
      const maxZ = zVals.length ? Math.max(...zVals) : 30;

      return { kind: mode, polytope, lattice, optPt, ipOptPt, obj, minZ, maxZ };
    }

    // 3D NLP surface
    const span = Math.max(2, Math.min(12, Number(domainSpan) || 5));
    const evalFn = (x, y) =>
      (Number(a) || 0) * x * x +
      (Number(b) || 0) * y * y +
      (Number(c) || 0) * x * y +
      (Number(d) || 0) * x +
      (Number(e) || 0) * y +
      (Number(k) || 0);

    const mesh = build3DSurfaceMesh(evalFn, { minX: -span, maxX: span, minY: -span, maxY: span }, 16);
    const kktSol = solveParabolic2DKKT({
      a: Number(a) || 0,
      b: Number(b) || 0,
      c: Number(c) || 0,
      d: Number(d) || 0,
      e: Number(e) || 0,
      k: Number(k) || 0,
      isMax,
      constraints: showConstraintCut
        ? [{ coefficients: [1, 1], relation: '<=', rhs: span * 0.8 }]
        : [
            { coefficients: [1, 0], relation: '<=', rhs: span },
            { coefficients: [0, 1], relation: '<=', rhs: span },
          ],
      nonNegative: false,
    });

    const optPt =
      kktSol && !kktSol.error
        ? {
            x: parseNumSafe(kktSol.optimalX1, 0),
            y: parseNumSafe(kktSol.optimalX2, 0),
            z: parseNumSafe(kktSol.optimalZ, 0),
          }
        : null;

    return { kind: 'NLP_3D', mesh, span, kktSol, optPt };
  }, [lockout, mode, isMax, c1, c2, c3, constraints, a, b, c, d, e, k, domainSpan, showConstraintCut]);

  const handleImportConfig = (imported) => {
    setImportError('');
    if (imported.kind === 'VISUAL_CONFIG') {
      const cfg = imported.config;
      if (cfg.mode) setMode(cfg.mode);
      if (typeof cfg.isMax === 'boolean') setIsMax(cfg.isMax);
      if (cfg.c1 !== undefined) setC1(cfg.c1);
      if (cfg.c2 !== undefined) setC2(cfg.c2);
      if (cfg.c3 !== undefined) setC3(cfg.c3);
      if (Array.isArray(cfg.constraints)) setConstraints(cfg.constraints);
      if (cfg.a !== undefined) setA(cfg.a);
      if (cfg.b !== undefined) setB(cfg.b);
      if (cfg.c !== undefined) setC(cfg.c);
      if (cfg.d !== undefined) setD(cfg.d);
      if (cfg.e !== undefined) setE(cfg.e);
      if (cfg.k !== undefined) setK(cfg.k);
      if (cfg.domainSpan !== undefined) setDomainSpan(cfg.domainSpan);
      return;
    }
    const p = imported.payload;
    if (Array.isArray(p.objective) && p.objective.length >= 3 && Array.isArray(p.constraints)) {
      setMode(p.method === 'Branch & Bound' || p.method === 'Cutting Plane' ? 'IP_3D' : 'LP_3D');
      setIsMax(p.isMax !== undefined ? Boolean(p.isMax) : true);
      setC1(Number(p.objective[0]) || 0);
      setC2(Number(p.objective[1]) || 0);
      setC3(Number(p.objective[2]) || 0);
      setConstraints(
        p.constraints.map((con) => ({
          coefficients: [
            Number(con.coefficients?.[0]) || 0,
            Number(con.coefficients?.[1]) || 0,
            Number(con.coefficients?.[2]) || 0,
          ],
          relation: con.relation || '<=',
          rhs: Number(con.rhs) || 0,
        }))
      );
    } else {
      setImportError('JSON file does not contain compatible 3-variable LP/IP or 2D NLP data.');
    }
  };

  const W = 900;
  const H = 560;
  const currentSliceZ =
    data.kind === 'LP_3D' || data.kind === 'IP_3D'
      ? data.minZ + ((data.maxZ - data.minZ) * zSlicePct) / 100
      : 0;

  const statusBadge = lockout?.isMatch
    ? 'DAILY CHALLENGE LOCKED'
    : data.kind === 'NLP_3D'
      ? data.kktSol?.curvature || '3D SURFACE'
      : data.polytope?.status === 'INFEASIBLE'
        ? 'INFEASIBLE POLYTOPE'
        : data.polytope?.status === 'UNBOUNDED'
          ? 'UNBOUNDED POLYTOPE'
          : `${mode.replace('_', ' ')} OPTIMAL`;

  const metricsStrip = useMemo(() => {
    if (lockout?.isMatch) return [];
    if (data.kind === 'LP_3D' && data.optPt) {
      return [
        { label: 'Z*', value: formatVizNumber(data.optPt.objZ, formatConfig), highlight: true },
        {
          label: '(X_1*, X_2*, X_3*)',
          value: `(${formatVizNumber(data.optPt.x, formatConfig)}, ${formatVizNumber(data.optPt.y, formatConfig)}, ${formatVizNumber(data.optPt.z, formatConfig)})`,
        },
        { label: 'Vertices', value: data.polytope.vertices.length },
      ];
    }
    if (data.kind === 'IP_3D') {
      return [
        { label: 'Z_LP*', value: data.optPt ? formatVizNumber(data.optPt.objZ, formatConfig) : '—' },
        { label: 'Z_IP*', value: data.ipOptPt ? formatVizNumber(data.ipOptPt.objZ, formatConfig) : '—', highlight: true },
        {
          label: 'IP*',
          value: data.ipOptPt
            ? `(${formatVizNumber(data.ipOptPt.x, formatConfig)}, ${formatVizNumber(data.ipOptPt.y, formatConfig)}, ${formatVizNumber(data.ipOptPt.z, formatConfig)})`
            : '—',
        },
        { label: 'Lattice Pts', value: data.lattice.length },
      ];
    }
    if (data.kind === 'NLP_3D' && data.optPt) {
      return [
        { label: 'x_1*', value: formatVizNumber(data.optPt.x, formatConfig) },
        { label: 'x_2*', value: formatVizNumber(data.optPt.y, formatConfig) },
        { label: 'f*', value: formatVizNumber(data.optPt.z, formatConfig), highlight: true },
      ];
    }
    return [];
  }, [lockout, data, formatConfig]);

  const handleOrbitDown = (ev) => {
    if (ev.button !== 0) return;
    orbitRef.current = { active: true, x: ev.clientX, y: ev.clientY, yaw, pitch };
  };
  const handleOrbitMove = (ev) => {
    if (!orbitRef.current.active) return;
    const dx = ev.clientX - orbitRef.current.x;
    const dy = ev.clientY - orbitRef.current.y;
    setYaw(Math.round(orbitRef.current.yaw + dx * 0.45));
    setPitch(Math.max(-85, Math.min(88, Math.round(orbitRef.current.pitch + dy * 0.35))));
  };
  const handleOrbitUp = () => {
    orbitRef.current.active = false;
  };

  const renderSvg = () => {
    if (lockout?.isMatch) {
      return (
        <text x={W / 2} y={H / 2} fill="var(--error-text)" textAnchor="middle" fontSize="16" fontWeight="700">
          ACTIVE DAILY CHALLENGE LOCKED — SOLVE IN DAILY CHALLENGE
        </text>
      );
    }

    if (data.kind === 'LP_3D' || data.kind === 'IP_3D') {
      const bnd = data.polytope.bounds;
      const maxDim = Math.max(bnd.maxX, bnd.maxY, bnd.maxZ, 4);
      const cam = {
        yaw,
        pitch,
        scale: 280 / maxDim,
        cx: W / 2,
        cy: H / 2 + 24,
        center: { x: maxDim * 0.35, y: maxDim * 0.35, z: maxDim * 0.35 },
      };

      const proj = (p) => project3DPoint(p, cam);

      // Axes
      const o = proj({ x: 0, y: 0, z: 0 });
      const axX = proj({ x: bnd.maxX * 1.05, y: 0, z: 0 });
      const axY = proj({ x: 0, y: bnd.maxY * 1.05, z: 0 });
      const axZ = proj({ x: 0, y: 0, z: bnd.maxZ * 1.05 });

      // Depth-sort faces
      const projectedFaces = sortFacesByDepth(
        data.polytope.faces.map((f, idx) => {
          const pts2d = f.pts.map(proj);
          const avgDepth = pts2d.reduce((s, p) => s + p.depth, 0) / Math.max(1, pts2d.length);
          return {
            id: idx,
            pts2d,
            avgDepth,
            tag: f.tag,
          };
        })
      );

      // Z-slice cross-section polygon
      const slicePoly3D =
        showZSlice && data.polytope.faces.length > 0
          ? slicePolytopeWithZPlane(data.polytope, data.obj[0], data.obj[1], data.obj[2], currentSliceZ)
          : null;
      const slice2D = slicePoly3D ? slicePoly3D.map(proj) : null;

      return (
        <g
          data-no-pan="true"
          style={{ cursor: 'move' }}
          onPointerDown={handleOrbitDown}
          onPointerMove={handleOrbitMove}
          onPointerUp={handleOrbitUp}
          onPointerLeave={handleOrbitUp}
        >
          {/* Invisible hit box for smooth drag-to-orbit */}
          <rect x="0" y="0" width={W} height={H} fill="transparent" />

          {/* Coordinate Axes */}
          <line x1={o.sx} y1={o.sy} x2={axX.sx} y2={axX.sy} stroke="var(--viz-axis)" strokeWidth="2" />
          <line x1={o.sx} y1={o.sy} x2={axY.sx} y2={axY.sy} stroke="var(--viz-axis)" strokeWidth="2" />
          <line x1={o.sx} y1={o.sy} x2={axZ.sx} y2={axZ.sy} stroke="var(--viz-axis)" strokeWidth="2" />
          <SvgMathText text={`X_1 (${bnd.maxX})`} x={axX.sx + 10} y={axX.sy} fill="var(--viz-axis-label)" fontSize={12} fontWeight={800} textAnchor="start" />
          <SvgMathText text={`X_2 (${bnd.maxY})`} x={axY.sx - 10} y={axY.sy} fill="var(--viz-axis-label)" fontSize={12} fontWeight={800} textAnchor="end" />
          <SvgMathText text={`X_3 (${bnd.maxZ})`} x={axZ.sx} y={axZ.sy - 14} fill="var(--viz-axis-label)" fontSize={12} fontWeight={800} />

          {/* Depth-sorted translucent polytope faces */}
          {projectedFaces.map((f) => (
            <polygon
              key={`f-${f.id}`}
              points={f.pts2d.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ')}
              fill={f.tag === 'bound' ? 'var(--viz-series-2)' : 'var(--viz-feasible-stroke)'}
              fillOpacity={f.tag === 'bound' ? 0.08 : 0.16}
              stroke="var(--viz-feasible-stroke)"
              strokeWidth="1.2"
              strokeOpacity="0.6"
            />
          ))}

          {/* Polytope wireframe edges */}
          {data.polytope.edges.map(([p1, p2], idx) => {
            const a2d = proj(p1);
            const b2d = proj(p2);
            return (
              <line
                key={`e-${idx}`}
                x1={a2d.sx}
                y1={a2d.sy}
                x2={b2d.sx}
                y2={b2d.sy}
                stroke="var(--viz-feasible-stroke)"
                strokeWidth="1.8"
              />
            );
          })}

          {/* Z-plane intersection slice */}
          {slice2D && (
            <polygon
              points={slice2D.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ')}
              fill="var(--viz-optimal)"
              fillOpacity="0.28"
              stroke="var(--viz-optimal)"
              strokeWidth="2.2"
              strokeDasharray="6 4"
            />
          )}

          {/* 3D IP Integer Lattice Points */}
          {data.kind === 'IP_3D' &&
            showLattice3D &&
            data.lattice.map((pt, i) => {
              const p2 = proj(pt);
              return <circle key={`l3-${i}`} cx={p2.sx} cy={p2.sy} r="3" fill="var(--viz-series-2)" fillOpacity="0.82" />;
            })}

          {/* Vertices */}
          {data.polytope.vertices.map((v, i) => {
            const p2 = proj(v);
            const zVal = data.obj[0] * v.x + data.obj[1] * v.y + data.obj[2] * v.z;
            return (
              <circle
                key={`v3-${i}`}
                cx={p2.sx}
                cy={p2.sy}
                r="4.2"
                fill="var(--viz-node-bg)"
                stroke="var(--viz-node-border)"
                strokeWidth="1.6"
                onMouseEnter={() =>
                  setTooltip({
                    x: p2.sx,
                    y: p2.sy,
                    title: '3D VERTEX',
                    lines: [
                      `(${formatVizNumber(v.x, formatConfig)}, ${formatVizNumber(v.y, formatConfig)}, ${formatVizNumber(v.z, formatConfig)})`,
                      `Z = ${formatVizNumber(zVal, formatConfig)}`,
                    ],
                  })
                }
                onMouseLeave={() => setTooltip(null)}
              />
            );
          })}

          {/* LP Optimal Vertex */}
          {data.optPt && (() => {
            const p2 = proj(data.optPt);
            return (
              <g>
                <circle
                  cx={p2.sx}
                  cy={p2.sy}
                  r={data.kind === 'IP_3D' ? 6 : 8}
                  fill={data.kind === 'IP_3D' ? 'var(--viz-warning)' : 'var(--viz-optimal)'}
                  stroke="var(--viz-bg)"
                  strokeWidth="2"
                />
                {data.kind !== 'IP_3D' && (
                  <SvgMathText
                    text={`Z*=${formatVizNumber(data.optPt.objZ, formatConfig)}`}
                    x={p2.sx + 10}
                    y={p2.sy - 12}
                    fill="var(--viz-optimal)"
                    fontSize={12}
                    fontWeight={800}
                    textAnchor="start"
                  />
                )}
              </g>
            );
          })()}

          {/* IP Optimal Lattice Point */}
          {data.kind === 'IP_3D' && data.ipOptPt && (() => {
            const p2 = proj(data.ipOptPt);
            return (
              <g>
                <circle cx={p2.sx} cy={p2.sy} r="8.5" fill="var(--viz-optimal)" stroke="var(--viz-bg)" strokeWidth="2.5" />
                <SvgMathText
                  text={`IP* Z=${formatVizNumber(data.ipOptPt.objZ, formatConfig)}`}
                  x={p2.sx + 10}
                  y={p2.sy - 12}
                  fill="var(--viz-optimal)"
                  fontSize={12}
                  fontWeight={800}
                  textAnchor="start"
                />
              </g>
            );
          })()}

          <text x="16" y="24" fill="var(--text-dim)" fontSize="11">
            DRAG CANVAS TO ORBIT 3D · YAW {yaw}° · PITCH {pitch}°
          </text>
        </g>
      );
    }

    // 3D NLP Surface Mesh
    const { mesh, span, optPt } = data;
    const zSpan = Math.max(1, mesh.maxZ - mesh.minZ);
    const zMid = (mesh.minZ + mesh.maxZ) / 2;
    const zScale = (span * 1.4) / zSpan;

    const cam = {
      yaw,
      pitch,
      scale: 240 / (span * 2.2),
      cx: W / 2,
      cy: H / 2 + 12,
      center: { x: 0, y: 0, z: 0 },
    };
    const projSurf = (p) => project3DPoint({ x: p.x, y: p.y, z: (p.z - zMid) * zScale }, cam);

    const sortedQuads = sortFacesByDepth(
      mesh.quads.map((q, idx) => {
        const pts2d = q.pts.map(projSurf);
        const avgDepth = pts2d.reduce((s, p) => s + p.depth, 0) / 4;
        return { id: idx, pts2d, avgDepth, normZ: q.normZ };
      })
    );

    const opt2D = optPt ? projSurf(optPt) : null;

    return (
      <g
        data-no-pan="true"
        style={{ cursor: 'move' }}
        onPointerDown={handleOrbitDown}
        onPointerMove={handleOrbitMove}
        onPointerUp={handleOrbitUp}
        onPointerLeave={handleOrbitUp}
      >
        <rect x="0" y="0" width={W} height={H} fill="transparent" />

        {sortedQuads.map((q) => {
          const color = q.normZ > 0.65 ? 'var(--viz-optimal)' : q.normZ > 0.35 ? 'var(--viz-series-1)' : 'var(--viz-series-2)';
          return (
            <polygon
              key={`q-${q.id}`}
              points={q.pts2d.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ')}
              fill={color}
              fillOpacity={0.22 + q.normZ * 0.45}
              stroke="var(--viz-axis)"
              strokeOpacity="0.32"
              strokeWidth="0.7"
            />
          );
        })}

        {opt2D && (
          <g>
            <circle cx={opt2D.sx} cy={opt2D.sy} r="8" fill="var(--viz-optimal)" stroke="var(--viz-bg)" strokeWidth="2.5" />
            <SvgMathText
              text={`f*=${formatVizNumber(optPt.z, formatConfig)}`}
              x={opt2D.sx + 10}
              y={opt2D.sy - 12}
              fill="var(--viz-optimal)"
              fontSize={12}
              fontWeight={800}
              textAnchor="start"
            />
          </g>
        )}

        <text x="16" y="24" fill="var(--text-dim)" fontSize="11">
          DRAG CANVAS TO ORBIT 3D SURFACE · YAW {yaw}° · PITCH {pitch}°
        </text>
      </g>
    );
  };

  const renderControls = () => (
    <>
      <div className="visual-control-group">
        <div className="visual-control-label">3D OPTIMIZATION MODE</div>
        <div className="visual-action-row">
          {[
            { id: 'LP_3D', label: '3D LP' },
            { id: 'IP_3D', label: '3D IP' },
            { id: 'NLP_3D', label: '3D SURFACE' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`viz-toolbar-btn ${mode === m.id ? 'is-active' : ''}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="visual-action-row">
          <button type="button" onClick={() => setIsMax(true)} className={`viz-toolbar-btn ${isMax ? 'is-active' : ''}`}>MAXIMIZE</button>
          <button type="button" onClick={() => setIsMax(false)} className={`viz-toolbar-btn ${!isMax ? 'is-active' : ''}`}>MINIMIZE</button>
        </div>
      </div>

      {/* Camera Orbit Controls */}
      <div className="visual-control-group">
        <div className="visual-control-label">3D CAMERA VIEW</div>
        <div className="visual-action-row">
          {Object.values(CAMERA_PRESETS).map((cam) => (
            <button
              key={cam.label}
              type="button"
              className="viz-toolbar-btn"
              onClick={() => {
                setYaw(cam.yaw);
                setPitch(cam.pitch);
              }}
            >
              {cam.label}
            </button>
          ))}
        </div>
        <label className="visual-control-label" style={{ marginTop: '4px' }}>
          <span>YAW ({yaw}°)</span>
          <input type="range" min={-180} max={180} value={yaw} onChange={(e) => setYaw(Number(e.target.value))} style={{ width: '58%', accentColor: 'var(--neon)' }} />
        </label>
        <label className="visual-control-label">
          <span>PITCH ({pitch}°)</span>
          <input type="range" min={-85} max={88} value={pitch} onChange={(e) => setPitch(Number(e.target.value))} style={{ width: '58%', accentColor: 'var(--neon)' }} />
        </label>
      </div>

      {(mode === 'LP_3D' || mode === 'IP_3D') && (
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">
              <MathText text="OBJECTIVE Z = c_1 X_1 + c_2 X_2 + c_3 X_3" />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
              {[
                ['c_1', c1, setC1],
                ['c_2', c2, setC2],
                ['c_3', c3, setC3],
              ].map(([lbl, v, setter]) => (
                <label key={lbl} style={{ fontSize: '0.74rem' }}>
                  <MathText text={lbl} />
                  <input type="number" step="any" value={v} onChange={(e) => setter(e.target.value)} className="pill-input" style={{ width: '100%' }} />
                </label>
              ))}
            </div>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>Z-PLANE SLICE</span>
              <span>{formatVizNumber(currentSliceZ, formatConfig)}</span>
            </div>
            <input type="range" min={5} max={98} value={zSlicePct} onChange={(e) => setZSlicePct(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--neon)' }} />
            <div className="visual-action-row">
              <label style={{ fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                <input type="checkbox" checked={showZSlice} onChange={(e) => setShowZSlice(e.target.checked)} />
                Show Z-Slice Plane
              </label>
              {mode === 'IP_3D' && (
                <label style={{ fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={showLattice3D} onChange={(e) => setShowLattice3D(e.target.checked)} />
                  3D Lattice
                </label>
              )}
            </div>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>CONSTRAINTS ({constraints.length})</span>
              {constraints.length < 5 && (
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  onClick={() => setConstraints((prev) => [...prev, { coefficients: [1, 1, 1], relation: '<=', rhs: 8 }])}
                >
                  + ADD
                </button>
              )}
            </div>
            {constraints.map((con, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) 48px minmax(0, 1fr) 22px', gap: '3px', alignItems: 'center' }}>
                {[0, 1, 2].map((ci) => (
                  <input
                    key={ci}
                    type="number"
                    step="any"
                    value={con.coefficients[ci] ?? 0}
                    onChange={(e) =>
                      setConstraints((prev) =>
                        prev.map((item, i) => {
                          if (i !== idx) return item;
                          const nc = [...item.coefficients];
                          nc[ci] = e.target.value;
                          return { ...item, coefficients: nc };
                        })
                      )
                    }
                    className="pill-input"
                  />
                ))}
                <select
                  value={con.relation}
                  onChange={(e) =>
                    setConstraints((prev) => prev.map((item, i) => (i === idx ? { ...item, relation: e.target.value } : item)))
                  }
                  className="pill-select"
                  style={{ fontSize: '0.72rem', padding: '3px 22px 3px 6px' }}
                >
                  <option value="<=">≤</option>
                  <option value=">=">≥</option>
                  <option value="=">=</option>
                </select>
                <input
                  type="number"
                  step="any"
                  value={con.rhs}
                  onChange={(e) =>
                    setConstraints((prev) => prev.map((item, i) => (i === idx ? { ...item, rhs: e.target.value } : item)))
                  }
                  className="pill-input"
                />
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  disabled={constraints.length <= 1}
                  onClick={() => setConstraints((prev) => prev.filter((_, i) => i !== idx))}
                  style={{ padding: '3px 5px' }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {mode === 'NLP_3D' && (
        <div className="visual-control-group">
          <div className="visual-control-label" style={{ display: 'block', whiteSpace: 'normal', lineHeight: 1.4 }}>
            <MathText text="SURFACE z = A x_1^2 + B x_2^2 + C x_1 x_2 + D x_1 + E x_2 + K" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            {[
              ['A', a, setA],
              ['B', b, setB],
              ['C', c, setC],
              ['D', d, setD],
              ['E', e, setE],
              ['K', k, setK],
            ].map(([lbl, v, setter]) => (
              <label key={lbl} style={{ fontSize: '0.74rem' }}>
                {lbl}
                <input type="number" step="any" value={v} onChange={(e) => setter(e.target.value)} className="pill-input" style={{ width: '100%' }} />
              </label>
            ))}
          </div>
          <label className="visual-control-label" style={{ marginTop: '4px' }}>
            <span>DOMAIN [-{domainSpan}, {domainSpan}]</span>
            <input type="range" min={2} max={10} value={domainSpan} onChange={(e) => setDomainSpan(Number(e.target.value))} style={{ width: '52%', accentColor: 'var(--neon)' }} />
          </label>
          <label style={{ fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
            <input type="checkbox" checked={showConstraintCut} onChange={(e) => setShowConstraintCut(e.target.checked)} />
            Apply linear constraint bound
          </label>
        </div>
      )}
    </>
  );

  return (
    <VisualEditorLayout
      controlsTitle="3D OPT CONTROLS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      lockoutMsg={lockout?.isMatch ? lockout.message : ''}
      errorMsg={importError}
      controlsContent={renderControls()}
      canvasContent={
        <DiagramCanvas
          title={`3D OPTIMIZATION GRAPH — ${mode.replace('_', ' ')}`}
          moduleId="optimization-3d"
          exportPrefix={`pod_3d_${mode.toLowerCase()}`}
          statusBadge={statusBadge}
          statusVariant={lockout?.isMatch || data.polytope?.status === 'INFEASIBLE' ? 'error' : 'optimal'}
          tooltip={tooltip}
          metrics={metricsStrip}
          disablePan={true}
          showGridToggle={false}
          configData={{ mode, isMax, c1, c2, c3, constraints, a, b, c, d, e, k, domainSpan }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={
            mode === 'NLP_3D'
              ? [
                  { label: 'High Elevation', color: 'var(--viz-optimal)' },
                  { label: 'Mid Surface', color: 'var(--viz-series-1)' },
                  { label: 'Low Elevation', color: 'var(--viz-series-2)' },
                ]
              : [
                  { label: 'Feasible Polytope', color: 'var(--viz-feasible-stroke)' },
                  { label: 'Z-Slice / Optimal', color: 'var(--viz-optimal)', dashed: true },
                  ...(mode === 'IP_3D' ? [{ label: '3D Integer Lattice', color: 'var(--viz-series-2)', circle: true }] : []),
                ]
          }
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default Optimization3DVisual;
