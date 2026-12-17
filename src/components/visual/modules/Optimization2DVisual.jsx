import React, { useState, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import SvgMathText from '../SvgMathText';
import MathText from '../../common/MathText';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import {
  compute2DFeasibleRegion,
  enumerateIntegerLattice,
  computeIsoObjectiveSegment,
  clipLineToBox,
} from '../../../services/visual/lpGeometryEngine';
import {
  computeNiceTicks,
  createLinearScale,
  formatVizNumber,
} from '../../../services/visual/chartScaleUtils';
import { solveBigM } from '../../../services/bigMEngine';
import { solveCuttingPlane } from '../../../services/cuttingPlaneEngine';
import {
  solveParabolic1D,
  solveParabolic2DKKT,
  solveLagrangeQuadratic,
  solveGoldenSection,
} from '../../../services/or2/nonlinearProgrammingEngine';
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
    id: 'lp_production',
    label: 'LP: Product Mix (Bounded Polygon)',
    mode: 'LP',
    isMax: true,
    c1: 40,
    c2: 30,
    constraints: [
      { coefficients: [1, 1], relation: '<=', rhs: 12 },
      { coefficients: [2, 1], relation: '<=', rhs: 16 },
      { coefficients: [1, 2], relation: '<=', rhs: 18 },
    ],
  },
  {
    id: 'lp_equality',
    label: 'LP: Mixed Equality & >= Constraints',
    mode: 'LP',
    isMax: false,
    c1: 4,
    c2: 5,
    constraints: [
      { coefficients: [1, 1], relation: '=', rhs: 8 },
      { coefficients: [2, 1], relation: '>=', rhs: 10 },
      { coefficients: [0, 1], relation: '<=', rhs: 6 },
    ],
  },
  {
    id: 'ip_lattice',
    label: 'IP: Integer Lattice & Cutting Plane',
    mode: 'IP',
    isMax: true,
    c1: 5,
    c2: 4,
    constraints: [
      { coefficients: [6, 4], relation: '<=', rhs: 24 },
      { coefficients: [1, 2], relation: '<=', rhs: 6 },
    ],
  },
  {
    id: 'nlp_1d_parabola',
    label: 'NLP 1D: Concave Profit Parabola',
    mode: 'NLP_1D',
    nlp1dMethod: 'PARABOLIC',
    isMax: true,
    a1d: -2,
    b1d: 16,
    c1d: -10,
    c3gs: 0,
    lower1d: 0,
    upper1d: 8,
  },
  {
    id: 'nlp_2d_kkt',
    label: 'NLP 2D: Quadratic Elliptical Contours',
    mode: 'NLP_2D',
    isMax: true,
    a2: -1,
    b2: -2,
    c2q: 0,
    d2: 8,
    e2: 12,
    k2: 0,
    constraints: [
      { coefficients: [1, 1], relation: '<=', rhs: 5 },
      { coefficients: [2, 1], relation: '<=', rhs: 8 },
    ],
  },
];

const SERIES_COLORS = [
  'var(--viz-series-2)',
  'var(--viz-series-3)',
  'var(--viz-series-5)',
  'var(--viz-series-6)',
  'var(--viz-series-4)',
];

const Optimization2DVisual = () => {
  const { formatConfig } = useNumberFormat();
  const location = useLocation();
  const startInNlp1D = !location.state?.visualRecord && location.state?.initialMode === 'NLP_1D';
  const [selectedPreset, setSelectedPreset] = useState(() =>
    startInNlp1D ? 'nlp_1d_parabola' : PRESETS[0].id
  );
  const [mode, setMode] = useState(() => (startInNlp1D ? 'NLP_1D' : 'LP')); // 'LP' | 'IP' | 'NLP_1D' | 'NLP_2D'
  const [isMax, setIsMax] = useState(true);

  // LP / IP state
  const [c1, setC1] = useState(40);
  const [c2, setC2] = useState(30);
  const [constraints, setConstraints] = useState(PRESETS[0].constraints);
  const [zSweepPct, setZSweepPct] = useState(100);
  const [showLattice, setShowLattice] = useState(true);
  const [showIsoLine, setShowIsoLine] = useState(true);

  // NLP 1D state
  const [nlp1dMethod, setNlp1dMethod] = useState('PARABOLIC'); // 'PARABOLIC' | 'GOLDEN'
  const [a1d, setA1d] = useState(-2);
  const [b1d, setB1d] = useState(16);
  const [c1d, setC1d] = useState(-10);
  const [c3gs, setC3gs] = useState(0);
  const [lower1d, setLower1d] = useState(0);
  const [upper1d, setUpper1d] = useState(8);
  const [gsStepIdx, setGsStepIdx] = useState(0);

  // NLP 2D state
  const [a2, setA2] = useState(-1);
  const [b2, setB2] = useState(-2);
  const [c2q, setC2q] = useState(0);
  const [d2, setD2] = useState(8);
  const [e2, setE2] = useState(12);
  const [k2, setK2] = useState(0);
  const [nlp2dUseEquality, setNlp2dUseEquality] = useState(false);

  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (presetId) => {
    const p = PRESETS.find((item) => item.id === presetId);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setIsMax(p.isMax);
    setImportError('');
    if (p.mode === 'LP' || p.mode === 'IP') {
      setC1(p.c1);
      setC2(p.c2);
      setConstraints(p.constraints.map((c) => ({ ...c, coefficients: [...c.coefficients] })));
      setZSweepPct(100);
    } else if (p.mode === 'NLP_1D') {
      setNlp1dMethod(p.nlp1dMethod || 'PARABOLIC');
      setA1d(p.a1d);
      setB1d(p.b1d);
      setC1d(p.c1d);
      setC3gs(p.c3gs || 0);
      setLower1d(p.lower1d);
      setUpper1d(p.upper1d);
      setGsStepIdx(0);
    } else if (p.mode === 'NLP_2D') {
      setA2(p.a2);
      setB2(p.b2);
      setC2q(p.c2q);
      setD2(p.d2);
      setE2(p.e2);
      setK2(p.k2);
      setNlp2dUseEquality(false);
      setConstraints(p.constraints.map((c) => ({ ...c, coefficients: [...c.coefficients] })));
    }
  };

  const handleRandomize = () => {
    setImportError('');
    const rnd = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
    if (mode === 'LP' || mode === 'IP') {
      setIsMax(true);
      setC1(rnd(2, 12));
      setC2(rnd(2, 12));
      const x1Lim = rnd(5, 10);
      const x2Lim = rnd(5, 10);
      setConstraints([
        { coefficients: [rnd(1, 3), rnd(1, 2)], relation: '<=', rhs: x1Lim + x2Lim },
        { coefficients: [rnd(1, 2), rnd(2, 3)], relation: '<=', rhs: x1Lim + x2Lim + 2 },
        { coefficients: [1, 0], relation: '<=', rhs: x1Lim },
      ]);
      setZSweepPct(100);
    } else if (mode === 'NLP_1D') {
      const sign = isMax ? -1 : 1;
      setA1d(sign * rnd(1, 3));
      setB1d(-sign * rnd(6, 16));
      setC1d(rnd(-5, 10));
      setLower1d(0);
      setUpper1d(rnd(6, 10));
    } else {
      const sign = isMax ? -1 : 1;
      setA2(sign * rnd(1, 2));
      setB2(sign * rnd(1, 3));
      setC2q(0);
      setD2(-sign * rnd(4, 12));
      setE2(-sign * rnd(4, 12));
      setK2(0);
    }
  };

  // Daily Challenge Integrity Lockout check
  const lockout = useMemo(() => {
    if (mode === 'LP' || mode === 'IP') {
      return checkMatchesCurrentDailyProblem(mode, {
        isMax,
        objective: [Number(c1), Number(c2)],
        constraints,
      });
    }
    return checkMatchesCurrentDailyProblem('NLP', {
      method: mode === 'NLP_1D' ? (nlp1dMethod === 'GOLDEN' ? 'GOLDEN_SECTION' : 'PARABOLIC_1D') : 'PARABOLIC_2D_KKT',
      isMax,
      a: mode === 'NLP_1D' ? Number(a1d) : Number(a2),
      b: mode === 'NLP_1D' ? Number(b1d) : Number(b2),
      c: mode === 'NLP_1D' ? Number(c1d) : Number(c2q),
      d: Number(d2),
      e: Number(e2),
      k: Number(k2),
      constraints,
    });
  }, [mode, isMax, c1, c2, constraints, nlp1dMethod, a1d, b1d, c1d, a2, b2, c2q, d2, e2, k2]);

  // Solve & Compute Geometry
  const analysis = useMemo(() => {
    if (lockout?.isMatch) return { locked: true };

    if (mode === 'LP' || mode === 'IP') {
      const obj = [Number(c1) || 0, Number(c2) || 0];
      const cleanCons = constraints.map((c) => ({
        coefficients: [Number(c.coefficients?.[0]) || 0, Number(c.coefficients?.[1]) || 0],
        relation: c.relation || '<=',
        rhs: Number(c.rhs) || 0,
      }));

      const lpSol = solveBigM({ isMax, objective: obj, constraints: cleanCons });
      const ipSol = mode === 'IP' ? solveCuttingPlane({ isMax, objective: obj, constraints: cleanCons }) : null;

      const optPt =
        lpSol && !lpSol.error && lpSol.variables
          ? {
              x: parseNumSafe(lpSol.variables.X1 ?? lpSol.variables['X₁'] ?? 0),
              y: parseNumSafe(lpSol.variables.X2 ?? lpSol.variables['X₂'] ?? 0),
              z: parseNumSafe(lpSol.optimalZNumeric ?? lpSol.optimalZ ?? 0),
            }
          : null;

      const ipOptPt =
        ipSol && !ipSol.error && ipSol.variables
          ? {
              x: parseNumSafe(ipSol.variables.X1 ?? ipSol.variables['X₁'] ?? 0),
              y: parseNumSafe(ipSol.variables.X2 ?? ipSol.variables['X₂'] ?? 0),
              z: parseNumSafe(ipSol.optimalZNumeric ?? ipSol.optimalZ ?? 0),
            }
          : null;

      const geo = compute2DFeasibleRegion(cleanCons, null, [optPt, ipOptPt]);
      const lattice = mode === 'IP' ? enumerateIntegerLattice(cleanCons, geo.bounds) : [];

      // Evaluate Z across feasible vertices for Z-sweep range
      const zValues = geo.vertices.map((v) => obj[0] * v.x + obj[1] * v.y);
      if (optPt) zValues.push(optPt.z);
      const minZ = zValues.length ? Math.min(...zValues) : 0;
      const maxZ = zValues.length ? Math.max(...zValues) : 100;

      // Extract Simplex corner-point path from LP steps if available
      const simplexPath = [];
      (lpSol?.steps || []).forEach((s) => {
        if (s.tableau && s.basicVars && s.colHeaders) {
          const x1Idx = s.colHeaders.indexOf('X1');
          const x2Idx = s.colHeaders.indexOf('X2');
          const rhsIdx = s.colHeaders.length - 1;
          let x1Val = 0;
          let x2Val = 0;
          s.basicVars.forEach((bv, rIdx) => {
            if (bv === 'X1' && x1Idx >= 0) x1Val = parseNumSafe(s.tableau[rIdx]?.[rhsIdx], 0);
            if (bv === 'X2' && x2Idx >= 0) x2Val = parseNumSafe(s.tableau[rIdx]?.[rhsIdx], 0);
          });
          if (Number.isFinite(x1Val) && Number.isFinite(x2Val)) {
            if (
              simplexPath.length === 0 ||
              Math.hypot(x1Val - simplexPath[simplexPath.length - 1].x, x2Val - simplexPath[simplexPath.length - 1].y) > 1e-5
            ) {
              simplexPath.push({ x: x1Val, y: x2Val });
            }
          }
        }
      });

      return {
        kind: mode,
        geo,
        lpSol,
        ipSol,
        optPt,
        ipOptPt,
        lattice,
        minZ,
        maxZ,
        simplexPath,
        obj,
      };
    }

    if (mode === 'NLP_1D') {
      const L = Number(lower1d);
      const U = Number(upper1d);
      if (nlp1dMethod === 'GOLDEN') {
        const sol = solveGoldenSection({
          coeffs: [Number(c3gs) || 0, Number(a1d) || 0, Number(b1d) || 0, Number(c1d) || 0],
          lowerBound: L,
          upperBound: U,
          isMax,
        });
        return { kind: 'NLP_1D', method: 'GOLDEN', sol, L, U };
      }
      const sol = solveParabolic1D({
        a: Number(a1d),
        b: Number(b1d),
        c: Number(c1d),
        lowerBound: Number.isFinite(L) ? L : '',
        upperBound: Number.isFinite(U) ? U : '',
        isMax,
      });
      return { kind: 'NLP_1D', method: 'PARABOLIC', sol, L, U };
    }

    // NLP 2D
    const cleanCons = constraints.map((c) => ({
      coefficients: [Number(c.coefficients?.[0]) || 0, Number(c.coefficients?.[1]) || 0],
      relation: nlp2dUseEquality ? '=' : c.relation || '<=',
      rhs: Number(c.rhs) || 0,
    }));

    const sol = nlp2dUseEquality
      ? solveLagrangeQuadratic({
          a: a2,
          b: b2,
          c: c2q,
          d: d2,
          e: e2,
          k: k2,
          p: cleanCons[0]?.coefficients[0] ?? 1,
          q: cleanCons[0]?.coefficients[1] ?? 1,
          r: cleanCons[0]?.rhs ?? 5,
          isMax,
        })
      : solveParabolic2DKKT({
          a: a2,
          b: b2,
          c: c2q,
          d: d2,
          e: e2,
          k: k2,
          isMax,
          constraints: cleanCons,
          nonNegative: true,
        });

    const optPt =
      sol && !sol.error
        ? {
            x: parseNumSafe(sol.optimalX1, 0),
            y: parseNumSafe(sol.optimalX2, 0),
            z: parseNumSafe(sol.optimalZ, 0),
          }
        : null;

    const geo = compute2DFeasibleRegion(
      nlp2dUseEquality ? [cleanCons[0]] : cleanCons,
      null,
      optPt ? [optPt] : []
    );

    return {
      kind: 'NLP_2D',
      sol,
      optPt,
      geo,
      coeffs: { A: Number(a2), B: Number(b2), C: Number(c2q), D: Number(d2), E: Number(e2), K: Number(k2) },
    };
  }, [
    lockout,
    mode,
    isMax,
    c1,
    c2,
    constraints,
    nlp1dMethod,
    a1d,
    b1d,
    c1d,
    c3gs,
    lower1d,
    upper1d,
    a2,
    b2,
    c2q,
    d2,
    e2,
    k2,
    nlp2dUseEquality,
  ]);

  const handleImportConfig = (imported) => {
    setImportError('');
    if (imported.kind === 'VISUAL_CONFIG') {
      const cfg = imported.config;
      if (cfg.mode) setMode(cfg.mode);
      if (typeof cfg.isMax === 'boolean') setIsMax(cfg.isMax);
      if (cfg.c1 !== undefined) setC1(cfg.c1);
      if (cfg.c2 !== undefined) setC2(cfg.c2);
      if (Array.isArray(cfg.constraints)) setConstraints(cfg.constraints);
      if (cfg.nlp1dMethod) setNlp1dMethod(cfg.nlp1dMethod);
      if (cfg.a1d !== undefined) setA1d(cfg.a1d);
      if (cfg.b1d !== undefined) setB1d(cfg.b1d);
      if (cfg.c1d !== undefined) setC1d(cfg.c1d);
      if (cfg.c3gs !== undefined) setC3gs(cfg.c3gs);
      if (cfg.lower1d !== undefined) setLower1d(cfg.lower1d);
      if (cfg.upper1d !== undefined) setUpper1d(cfg.upper1d);
      if (cfg.a2 !== undefined) setA2(cfg.a2);
      if (cfg.b2 !== undefined) setB2(cfg.b2);
      if (cfg.c2q !== undefined) setC2q(cfg.c2q);
      if (cfg.d2 !== undefined) setD2(cfg.d2);
      if (cfg.e2 !== undefined) setE2(cfg.e2);
      if (cfg.k2 !== undefined) setK2(cfg.k2);
      if (typeof cfg.nlp2dUseEquality === 'boolean') setNlp2dUseEquality(cfg.nlp2dUseEquality);
      return;
    }
    const p = imported.payload;
    if (Array.isArray(p.objective) && p.objective.length >= 2 && Array.isArray(p.constraints)) {
      setMode(p.method === 'Cutting Plane' || p.method === 'Branch & Bound' ? 'IP' : 'LP');
      setIsMax(p.isMax !== undefined ? Boolean(p.isMax) : true);
      setC1(Number(p.objective[0]) || 0);
      setC2(Number(p.objective[1]) || 0);
      setConstraints(
        p.constraints.map((con) => ({
          coefficients: [Number(con.coefficients?.[0]) || 0, Number(con.coefficients?.[1]) || 0],
          relation: con.relation || '<=',
          rhs: Number(con.rhs) || 0,
        }))
      );
    } else {
      setImportError('JSON file does not contain compatible 2-variable LP/IP/NLP parameters.');
    }
  };

  // Chart layout geometry
  const W = 900;
  const H = 560;
  const PAD = { left: 72, right: 34, top: 34, bottom: 56 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const currentSweepZ =
    analysis.kind === 'LP' || analysis.kind === 'IP'
      ? analysis.minZ + ((analysis.maxZ - analysis.minZ) * zSweepPct) / 100
      : 0;

  const statusBadge = useMemo(() => {
    if (lockout?.isMatch) return 'DAILY CHALLENGE LOCKED';
    if (analysis.kind === 'LP' || analysis.kind === 'IP') {
      if (analysis.geo.status === 'INFEASIBLE') return 'INFEASIBLE REGION';
      if (analysis.geo.status === 'UNBOUNDED') return 'UNBOUNDED REGION';
      return `${analysis.kind} OPTIMAL FOUND`;
    }
    if (analysis.sol?.error) return 'CHECK DOMAIN';
    return mode === 'NLP_1D' ? '1D OPTIMUM' : 'KKT CONTOUR OPTIMUM';
  }, [lockout, analysis, mode]);

  const statusVariant = useMemo(() => {
    if (lockout?.isMatch || analysis.geo?.status === 'INFEASIBLE' || analysis.sol?.error) return 'error';
    if (analysis.geo?.status === 'UNBOUNDED') return 'warning';
    return 'optimal';
  }, [lockout, analysis]);

  const metricsStrip = useMemo(() => {
    if (lockout?.isMatch) return [];
    if (analysis.kind === 'LP' && analysis.optPt) {
      return [
        { label: 'Z*', value: formatVizNumber(analysis.optPt.z, formatConfig), highlight: true },
        { label: 'X_1*', value: formatVizNumber(analysis.optPt.x, formatConfig) },
        { label: 'X_2*', value: formatVizNumber(analysis.optPt.y, formatConfig) },
        { label: 'Corners', value: analysis.geo.vertices.length },
      ];
    }
    if (analysis.kind === 'IP') {
      return [
        {
          label: 'Z_LP*',
          value: analysis.optPt ? formatVizNumber(analysis.optPt.z, formatConfig) : '—',
        },
        {
          label: 'Z_IP*',
          value: analysis.ipOptPt ? formatVizNumber(analysis.ipOptPt.z, formatConfig) : '—',
          highlight: true,
        },
        {
          label: '(X_1*, X_2*)',
          value: analysis.ipOptPt
            ? `(${formatVizNumber(analysis.ipOptPt.x, formatConfig)}, ${formatVizNumber(analysis.ipOptPt.y, formatConfig)})`
            : '—',
        },
        { label: 'Integer Points', value: analysis.lattice.length },
      ];
    }
    if (analysis.kind === 'NLP_1D' && analysis.sol && !analysis.sol.error) {
      return [
        { label: 'x*', value: formatVizNumber(analysis.sol.optimalX, formatConfig), highlight: true },
        { label: 'f(x*)', value: formatVizNumber(analysis.sol.optimalZ, formatConfig), highlight: true },
        { label: 'Method', value: analysis.method === 'GOLDEN' ? 'Golden-Section' : 'Parabolic' },
      ];
    }
    if (analysis.kind === 'NLP_2D' && analysis.optPt) {
      return [
        { label: 'x_1*', value: formatVizNumber(analysis.optPt.x, formatConfig) },
        { label: 'x_2*', value: formatVizNumber(analysis.optPt.y, formatConfig) },
        { label: 'f*', value: formatVizNumber(analysis.optPt.z, formatConfig), highlight: true },
      ];
    }
    return [];
  }, [lockout, analysis, formatConfig]);

  const updateConstraint = (idx, field, val, coefIdx = 0) => {
    setConstraints((prev) =>
      prev.map((c, i) => {
        if (i !== idx) return c;
        if (field === 'coef') {
          const nextCoefs = [...c.coefficients];
          nextCoefs[coefIdx] = val;
          return { ...c, coefficients: nextCoefs };
        }
        return { ...c, [field]: val };
      })
    );
  };

  const renderControls = () => (
    <>
      {/* Mode Switcher */}
      <div className="visual-control-group">
        <div className="visual-control-label">GRAPHING MODE</div>
        <div className="visual-action-row">
          {[
            { id: 'LP', label: 'LP (2D)' },
            { id: 'IP', label: 'IP LATTICE' },
            { id: 'NLP_1D', label: 'NLP 1D' },
            { id: 'NLP_2D', label: 'NLP 2D' },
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
        <div className="visual-action-row" style={{ marginTop: '4px' }}>
          <button
            type="button"
            onClick={() => setIsMax(true)}
            className={`viz-toolbar-btn ${isMax ? 'is-active' : ''}`}
          >
            MAXIMIZE
          </button>
          <button
            type="button"
            onClick={() => setIsMax(false)}
            className={`viz-toolbar-btn ${!isMax ? 'is-active' : ''}`}
          >
            MINIMIZE
          </button>
        </div>
      </div>

      {/* Mode-Specific Inputs */}
      {(mode === 'LP' || mode === 'IP') && (
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">
              <MathText text="OBJECTIVE Z = c_1 X_1 + c_2 X_2" />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <label style={{ fontSize: '0.75rem' }}>
                <MathText text="c_1 (X_1)" />
                <input type="number" step="any" value={c1} onChange={(e) => setC1(e.target.value)} className="pill-input" style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.75rem' }}>
                <MathText text="c_2 (X_2)" />
                <input type="number" step="any" value={c2} onChange={(e) => setC2(e.target.value)} className="pill-input" style={{ width: '100%' }} />
              </label>
            </div>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>ISO-PROFIT / COST Z-SWEEP</span>
              <span>{formatVizNumber(currentSweepZ, formatConfig)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={zSweepPct}
              onChange={(e) => setZSweepPct(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--neon)' }}
            />
            <div className="visual-action-row">
              <label style={{ fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                <input type="checkbox" checked={showIsoLine} onChange={(e) => setShowIsoLine(e.target.checked)} />
                Show Iso-Z Line
              </label>
              {mode === 'IP' && (
                <label style={{ fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={showLattice} onChange={(e) => setShowLattice(e.target.checked)} />
                  Integer Lattice
                </label>
              )}
            </div>
          </div>
        </>
      )}

      {mode === 'NLP_1D' && (
        <div className="visual-control-group">
          <div className="visual-control-label">1D OBJECTIVE &amp; BOUNDS</div>
          <div className="visual-action-row">
            <button
              type="button"
              onClick={() => setNlp1dMethod('PARABOLIC')}
              className={`viz-toolbar-btn ${nlp1dMethod === 'PARABOLIC' ? 'is-active' : ''}`}
            >
              PARABOLIC
            </button>
            <button
              type="button"
              onClick={() => setNlp1dMethod('GOLDEN')}
              className={`viz-toolbar-btn ${nlp1dMethod === 'GOLDEN' ? 'is-active' : ''}`}
            >
              GOLDEN-SECTION
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            {nlp1dMethod === 'GOLDEN' && (
              <label style={{ fontSize: '0.74rem' }}>
                <MathText text="c_3 (x^3)" />
                <input type="number" step="any" value={c3gs} onChange={(e) => setC3gs(e.target.value)} className="pill-input" style={{ width: '100%' }} />
              </label>
            )}
            <label style={{ fontSize: '0.74rem' }}>
              <MathText text="a (x^2)" />
              <input type="number" step="any" value={a1d} onChange={(e) => setA1d(e.target.value)} className="pill-input" style={{ width: '100%' }} />
            </label>
            <label style={{ fontSize: '0.74rem' }}>
              b (x)
              <input type="number" step="any" value={b1d} onChange={(e) => setB1d(e.target.value)} className="pill-input" style={{ width: '100%' }} />
            </label>
            <label style={{ fontSize: '0.74rem' }}>
              c (const)
              <input type="number" step="any" value={c1d} onChange={(e) => setC1d(e.target.value)} className="pill-input" style={{ width: '100%' }} />
            </label>
            <label style={{ fontSize: '0.74rem' }}>
              Lower [L]
              <input type="number" step="any" value={lower1d} onChange={(e) => setLower1d(e.target.value)} className="pill-input" style={{ width: '100%' }} />
            </label>
            <label style={{ fontSize: '0.74rem' }}>
              Upper [U]
              <input type="number" step="any" value={upper1d} onChange={(e) => setUpper1d(e.target.value)} className="pill-input" style={{ width: '100%' }} />
            </label>
          </div>
          {nlp1dMethod === 'GOLDEN' && analysis.sol?.iterations?.length > 0 && (
            <div style={{ marginTop: '6px' }}>
              <div className="visual-control-label">
                <span>BRACKET ITERATION</span>
                <span>{Math.min(gsStepIdx + 1, analysis.sol.iterations.length)} / {analysis.sol.iterations.length}</span>
              </div>
              <input
                type="range"
                min={0}
                max={analysis.sol.iterations.length - 1}
                value={Math.min(gsStepIdx, analysis.sol.iterations.length - 1)}
                onChange={(e) => setGsStepIdx(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--neon)' }}
              />
            </div>
          )}
        </div>
      )}

      {mode === 'NLP_2D' && (
        <div className="visual-control-group">
          <div className="visual-control-label">
            <MathText text="f(x_1, x_2) = A x_1^2 + B x_2^2 + C x_1 x_2 + D x_1 + E x_2 + K" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            {[
              ['A (x_1^2)', a2, setA2],
              ['B (x_2^2)', b2, setB2],
              ['C (x_1 x_2)', c2q, setC2q],
              ['D (x_1)', d2, setD2],
              ['E (x_2)', e2, setE2],
              ['K', k2, setK2],
            ].map(([lbl, v, setter]) => (
              <label key={lbl} style={{ fontSize: '0.72rem' }}>
                <MathText text={lbl} />
                <input type="number" step="any" value={v} onChange={(e) => setter(e.target.value)} className="pill-input" style={{ width: '100%' }} />
              </label>
            ))}
          </div>
          <label style={{ fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', marginTop: '4px' }}>
            <input type="checkbox" checked={nlp2dUseEquality} onChange={(e) => setNlp2dUseEquality(e.target.checked)} />
            Lagrange Equality Mode (1st constraint)
          </label>
        </div>
      )}

      {/* Constraints list for LP / IP / NLP 2D */}
      {mode !== 'NLP_1D' && (
        <div className="visual-control-group">
          <div className="visual-control-label">
            <span>CONSTRAINTS ({constraints.length})</span>
            {constraints.length < 6 && (
              <button
                type="button"
                className="viz-toolbar-btn"
                onClick={() =>
                  setConstraints((prev) => [
                    ...prev,
                    { coefficients: [1, 1], relation: '<=', rhs: 10 },
                  ])
                }
              >
                + ADD
              </button>
            )}
          </div>

          {constraints.map((con, idx) => (
            <div
              key={idx}
              className="viz-constraint-row-2d"
            >
              <input
                type="number"
                step="any"
                value={con.coefficients[0]}
                onChange={(e) => updateConstraint(idx, 'coef', e.target.value, 0)}
                className="pill-input"
                aria-label={`Constraint ${idx + 1} X1`}
              />
              <input
                type="number"
                step="any"
                value={con.coefficients[1]}
                onChange={(e) => updateConstraint(idx, 'coef', e.target.value, 1)}
                className="pill-input"
                aria-label={`Constraint ${idx + 1} X2`}
              />
              <select
                value={con.relation}
                onChange={(e) => updateConstraint(idx, 'relation', e.target.value)}
                className="pill-select"
                style={{ fontSize: '0.76rem', padding: '4px 24px 4px 8px' }}
              >
                <option value="<=">≤</option>
                <option value=">=">≥</option>
                <option value="=">=</option>
              </select>
              <input
                type="number"
                step="any"
                value={con.rhs}
                onChange={(e) => updateConstraint(idx, 'rhs', e.target.value)}
                className="pill-input"
                aria-label={`Constraint ${idx + 1} RHS`}
              />
              <button
                type="button"
                className="viz-toolbar-btn"
                disabled={constraints.length <= 1}
                onClick={() => setConstraints((prev) => prev.filter((_, i) => i !== idx))}
                style={{ padding: '4px 6px' }}
                title="Remove constraint"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );

  const renderSvg = ({ showGrid }) => {
    if (lockout?.isMatch) {
      return (
        <g>
          <text x={W / 2} y={H / 2} fill="var(--error-text)" textAnchor="middle" fontSize="16" fontWeight="700">
            ACTIVE DAILY CHALLENGE LOCKED — SOLVE IN DAILY CHALLENGE
          </text>
        </g>
      );
    }

    if (analysis.kind === 'NLP_1D') {
      const L = Number.isFinite(analysis.L) ? analysis.L : -2;
      const U = Number.isFinite(analysis.U) ? analysis.U : 10;
      const domMin = Math.min(L, U) - 0.5;
      const domMax = Math.max(L, U) + 0.5;
      const eval1D = (x) =>
        analysis.method === 'GOLDEN'
          ? (Number(c3gs) || 0) * x * x * x + (Number(a1d) || 0) * x * x + (Number(b1d) || 0) * x + (Number(c1d) || 0)
          : (Number(a1d) || 0) * x * x + (Number(b1d) || 0) * x + (Number(c1d) || 0);

      const samples = [];
      let minY = Infinity;
      let maxY = -Infinity;
      const steps = 90;
      for (let i = 0; i <= steps; i++) {
        const x = domMin + ((domMax - domMin) * i) / steps;
        const y = eval1D(x);
        if (Number.isFinite(y)) {
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          samples.push({ x, y });
        }
      }
      if (!Number.isFinite(minY)) {
        minY = -10;
        maxY = 10;
      }
      const padY = Math.max(1, (maxY - minY) * 0.15);
      const xTicks = computeNiceTicks(domMin, domMax, 7);
      const yTicks = computeNiceTicks(minY - padY, maxY + padY, 6);
      const sx = createLinearScale(xTicks.domainMin, xTicks.domainMax, PAD.left, PAD.left + plotW);
      const sy = createLinearScale(yTicks.domainMin, yTicks.domainMax, PAD.top + plotH, PAD.top);

      const pathD = samples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.x).toFixed(2)} ${sy(p.y).toFixed(2)}`)
        .join(' ');

      const gsIter =
        analysis.method === 'GOLDEN' && analysis.sol?.iterations?.length
          ? analysis.sol.iterations[Math.min(gsStepIdx, analysis.sol.iterations.length - 1)]
          : null;

      const optX = analysis.sol && !analysis.sol.error ? parseNumSafe(analysis.sol.optimalX, null) : null;
      const optZ = analysis.sol && !analysis.sol.error ? parseNumSafe(analysis.sol.optimalZ, null) : null;

      return (
        <g>
          {showGrid && (
            <g>
              {xTicks.ticks.map((t) => (
                <line key={`gx-${t}`} x1={sx(t)} y1={PAD.top} x2={sx(t)} y2={PAD.top + plotH} stroke="var(--viz-grid-major)" strokeWidth="1" />
              ))}
              {yTicks.ticks.map((t) => (
                <line key={`gy-${t}`} x1={PAD.left} y1={sy(t)} x2={PAD.left + plotW} y2={sy(t)} stroke="var(--viz-grid-major)" strokeWidth="1" />
              ))}
            </g>
          )}

          {/* Golden-section bracket shading */}
          {gsIter && (
            <rect
              x={sx(gsIter.a)}
              y={PAD.top}
              width={Math.max(2, sx(gsIter.b) - sx(gsIter.a))}
              height={plotH}
              fill="var(--viz-feasible-fill)"
              stroke="var(--viz-series-2)"
              strokeDasharray="5 4"
            />
          )}

          {/* Bounds lines */}
          <line x1={sx(L)} y1={PAD.top} x2={sx(L)} y2={PAD.top + plotH} stroke="var(--viz-series-3)" strokeWidth="1.5" strokeDasharray="6 4" />
          <line x1={sx(U)} y1={PAD.top} x2={sx(U)} y2={PAD.top + plotH} stroke="var(--viz-series-3)" strokeWidth="1.5" strokeDasharray="6 4" />

          {/* Axes */}
          <line x1={PAD.left} y1={PAD.top + plotH} x2={PAD.left + plotW} y2={PAD.top + plotH} stroke="var(--viz-axis)" strokeWidth="2" />
          <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + plotH} stroke="var(--viz-axis)" strokeWidth="2" />

          {xTicks.ticks.map((t) => (
            <text key={`tx-${t}`} x={sx(t)} y={PAD.top + plotH + 18} fill="var(--viz-axis-label)" fontSize="11" textAnchor="middle">
              {formatVizNumber(t, formatConfig)}
            </text>
          ))}
          {yTicks.ticks.map((t) => (
            <text key={`ty-${t}`} x={PAD.left - 10} y={sy(t) + 4} fill="var(--viz-axis-label)" fontSize="11" textAnchor="end">
              {formatVizNumber(t, formatConfig)}
            </text>
          ))}

          {/* Curve */}
          <path d={pathD} fill="none" stroke="var(--viz-series-1)" strokeWidth="3" />

          {/* Golden-section probe points */}
          {gsIter && (
            <>
              <circle cx={sx(gsIter.x1)} cy={sy(gsIter.f1)} r="5.5" fill="var(--viz-series-2)" />
              <circle cx={sx(gsIter.x2)} cy={sy(gsIter.f2)} r="5.5" fill="var(--viz-series-5)" />
            </>
          )}

          {/* Optimal Point */}
          {optX !== null && optZ !== null && (
            <g
              onMouseEnter={() =>
                setTooltip({
                  x: sx(optX),
                  y: sy(optZ),
                  title: '1D OPTIMUM',
                  lines: [
                    `x* = ${formatVizNumber(optX, formatConfig)}`,
                    `f(x*) = ${formatVizNumber(optZ, formatConfig)}`,
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <line x1={sx(optX)} y1={sy(optZ)} x2={sx(optX)} y2={PAD.top + plotH} stroke="var(--viz-optimal)" strokeDasharray="4 4" strokeWidth="1.5" />
              <circle cx={sx(optX)} cy={sy(optZ)} r="7.5" fill="var(--viz-optimal)" stroke="var(--viz-bg)" strokeWidth="2" />
              <SvgMathText
                text={`(${formatVizNumber(optX, formatConfig)}, ${formatVizNumber(optZ, formatConfig)})`}
                x={sx(optX)}
                y={sy(optZ) - 18}
                fill="var(--viz-optimal)"
                fontSize={12}
                fontWeight={800}
              />
            </g>
          )}

          <SvgMathText text="x" x={PAD.left + plotW / 2} y={H - 14} fill="var(--viz-axis)" fontSize={13} fontWeight={800} />
          <SvgMathText text="f(x)" x={24} y={PAD.top + plotH / 2} fill="var(--viz-axis)" fontSize={13} fontWeight={800} />
        </g>
      );
    }

    // LP / IP / NLP 2D coordinate plot
    const geo = analysis.geo;
    const xTicks = computeNiceTicks(0, geo.bounds.maxX, 7);
    const yTicks = computeNiceTicks(0, geo.bounds.maxY, 6);
    const sx = createLinearScale(0, xTicks.domainMax, PAD.left, PAD.left + plotW);
    const sy = createLinearScale(0, yTicks.domainMax, PAD.top + plotH, PAD.top);

    const polyPoints = geo.polygon.map((p) => `${sx(p.x).toFixed(2)},${sy(p.y).toFixed(2)}`).join(' ');
    const isoSeg =
      (analysis.kind === 'LP' || analysis.kind === 'IP') && showIsoLine
        ? computeIsoObjectiveSegment(analysis.obj[0], analysis.obj[1], currentSweepZ, {
            maxX: xTicks.domainMax,
            maxY: yTicks.domainMax,
          })
        : null;

    // 2D NLP iso-contours around optimum
    const contourPaths = [];
    if (analysis.kind === 'NLP_2D' && analysis.coeffs) {
      const { A, B, C, D, E, K } = analysis.coeffs;
      const evalObj = (x, y) => A * x * x + B * y * y + C * x * y + D * x + E * y + K;
      const optZ = analysis.optPt?.z ?? evalObj(xTicks.domainMax / 2, yTicks.domainMax / 2);
      const span = Math.max(4, Math.abs(optZ) * 0.65);
      const levels = [optZ - span * 0.2, optZ - span * 0.45, optZ - span * 0.75, optZ + span * 0.2, optZ + span * 0.45];

      // Marching squares simple grid contour
      const nx = 32;
      const ny = 32;
      const dx = xTicks.domainMax / nx;
      const dy = yTicks.domainMax / ny;
      levels.forEach((lvl, lIdx) => {
        const segs = [];
        for (let i = 0; i < nx; i++) {
          for (let j = 0; j < ny; j++) {
            const x0 = i * dx;
            const y0 = j * dy;
            const v00 = evalObj(x0, y0) - lvl;
            const v10 = evalObj(x0 + dx, y0) - lvl;
            const v11 = evalObj(x0 + dx, y0 + dy) - lvl;
            const v01 = evalObj(x0, y0 + dy) - lvl;
            const pts = [];
            const interp = (xa, ya, va, xb, yb, vb) => {
              if ((va > 0 && vb < 0) || (va < 0 && vb > 0)) {
                const t = va / (va - vb);
                pts.push({ x: xa + t * (xb - xa), y: ya + t * (yb - ya) });
              }
            };
            interp(x0, y0, v00, x0 + dx, y0, v10);
            interp(x0 + dx, y0, v10, x0 + dx, y0 + dy, v11);
            interp(x0 + dx, y0 + dy, v11, x0, y0 + dy, v01);
            interp(x0, y0 + dy, v01, x0, y0, v00);
            if (pts.length >= 2) {
              segs.push(`M ${sx(pts[0].x).toFixed(1)} ${sy(pts[0].y).toFixed(1)} L ${sx(pts[1].x).toFixed(1)} ${sy(pts[1].y).toFixed(1)}`);
            }
          }
        }
        if (segs.length > 0) {
          contourPaths.push(
            <path key={`cnt-${lIdx}`} d={segs.join(' ')} stroke="var(--viz-series-2)" strokeOpacity="0.45" strokeWidth="1.2" fill="none" />
          );
        }
      });
    }

    return (
      <g>
        <defs>
          <clipPath id="opt2d-plot-clip">
            <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} />
          </clipPath>
        </defs>

        {showGrid && (
          <g>
            {xTicks.ticks.map((t) => (
              <line key={`gx-${t}`} x1={sx(t)} y1={PAD.top} x2={sx(t)} y2={PAD.top + plotH} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}
            {yTicks.ticks.map((t) => (
              <line key={`gy-${t}`} x1={PAD.left} y1={sy(t)} x2={PAD.left + plotW} y2={sy(t)} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}
          </g>
        )}

        <g clipPath="url(#opt2d-plot-clip)">
          {/* 2D NLP Contours */}
          {contourPaths}

          {/* Feasible Region Polygon */}
          {geo.polygon.length >= 3 && (
            <polygon
              points={polyPoints}
              fill="var(--viz-feasible-fill)"
              stroke="var(--viz-feasible-stroke)"
              strokeWidth="2.5"
              strokeDasharray={geo.status === 'UNBOUNDED' ? '8 5' : undefined}
            />
          )}

          {/* Equality Feasible Segment */}
          {geo.feasibleSegment && (
            <line
              x1={sx(geo.feasibleSegment[0].x)}
              y1={sy(geo.feasibleSegment[0].y)}
              x2={sx(geo.feasibleSegment[1].x)}
              y2={sy(geo.feasibleSegment[1].y)}
              stroke="var(--viz-feasible-stroke)"
              strokeWidth="5"
              strokeLinecap="round"
            />
          )}

          {/* Constraint Boundary Lines */}
          {geo.constraintLines.map((cl, idx) => {
            const seg = clipLineToBox(cl.a1, cl.a2, cl.rhs, xTicks.domainMax, yTicks.domainMax, 0, 0);
            if (!seg) return null;
            return (
              <line
                key={`con-${idx}`}
                x1={sx(seg[0].x)}
                y1={sy(seg[0].y)}
                x2={sx(seg[1].x)}
                y2={sy(seg[1].y)}
                stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                strokeWidth="1.8"
                strokeOpacity="0.85"
              />
            );
          })}

          {/* Integer Lattice Points */}
          {analysis.kind === 'IP' &&
            showLattice &&
            analysis.lattice.map((pt, i) => (
              <circle
                key={`lat-${i}`}
                cx={sx(pt.x)}
                cy={sy(pt.y)}
                r="3.2"
                fill="var(--viz-series-2)"
                fillOpacity="0.85"
              />
            ))}

          {/* Simplex Path */}
          {analysis.kind === 'LP' && analysis.simplexPath?.length >= 2 && (
            <polyline
              points={analysis.simplexPath.map((p) => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ')}
              fill="none"
              stroke="var(--viz-warning)"
              strokeWidth="2.2"
              strokeDasharray="4 3"
            />
          )}

          {/* Iso-Z Line */}
          {isoSeg && (
            <line
              x1={sx(isoSeg[0].x)}
              y1={sy(isoSeg[0].y)}
              x2={sx(isoSeg[1].x)}
              y2={sy(isoSeg[1].y)}
              stroke="var(--viz-optimal)"
              strokeWidth="2.2"
              strokeDasharray="7 5"
            />
          )}

          {/* Corner Vertices */}
          {geo.vertices.map((v, idx) => {
            const px = sx(v.x);
            const py = sy(v.y);
            const zVal =
              analysis.kind === 'NLP_2D' && analysis.coeffs
                ? analysis.coeffs.A * v.x * v.x +
                  analysis.coeffs.B * v.y * v.y +
                  analysis.coeffs.C * v.x * v.y +
                  analysis.coeffs.D * v.x +
                  analysis.coeffs.E * v.y +
                  analysis.coeffs.K
                : (analysis.obj?.[0] ?? 0) * v.x + (analysis.obj?.[1] ?? 0) * v.y;

            return (
              <circle
                key={`v-${idx}`}
                cx={px}
                cy={py}
                r="5"
                fill="var(--viz-node-bg)"
                stroke="var(--viz-node-border)"
                strokeWidth="2"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() =>
                  setTooltip({
                    x: px,
                    y: py,
                    title: 'CORNER VERTEX',
                    lines: [
                      `(X_1, X_2) = (${formatVizNumber(v.x, formatConfig)}, ${formatVizNumber(v.y, formatConfig)})`,
                      `Z = ${formatVizNumber(zVal, formatConfig)}`,
                    ],
                  })
                }
                onMouseLeave={() => setTooltip(null)}
              />
            );
          })}

          {/* LP/NLP Optimum Highlight */}
          {analysis.optPt && (
            <g
              onMouseEnter={() =>
                setTooltip({
                  x: sx(analysis.optPt.x),
                  y: sy(analysis.optPt.y),
                  title: analysis.kind === 'IP' ? 'CONTINUOUS LP OPTIMUM' : 'OPTIMAL POINT',
                  lines: [
                    `(X_1*, X_2*) = (${formatVizNumber(analysis.optPt.x, formatConfig)}, ${formatVizNumber(analysis.optPt.y, formatConfig)})`,
                    `Z* = ${formatVizNumber(analysis.optPt.z, formatConfig)}`,
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <circle
                cx={sx(analysis.optPt.x)}
                cy={sy(analysis.optPt.y)}
                r={analysis.kind === 'IP' ? 6 : 8}
                fill={analysis.kind === 'IP' ? 'var(--viz-warning)' : 'var(--viz-optimal)'}
                stroke="var(--viz-bg)"
                strokeWidth="2"
              />
              {analysis.kind !== 'IP' && (
                <SvgMathText
                  text={`*(${formatVizNumber(analysis.optPt.x, formatConfig)}, ${formatVizNumber(analysis.optPt.y, formatConfig)})`}
                  x={sx(analysis.optPt.x) + 12}
                  y={sy(analysis.optPt.y) - 14}
                  fill="var(--viz-optimal)"
                  fontSize={12}
                  fontWeight={800}
                  textAnchor="start"
                />
              )}
            </g>
          )}

          {/* IP Integer Optimum Highlight */}
          {analysis.kind === 'IP' && analysis.ipOptPt && (
            <g
              onMouseEnter={() =>
                setTooltip({
                  x: sx(analysis.ipOptPt.x),
                  y: sy(analysis.ipOptPt.y),
                  title: 'INTEGER OPTIMUM',
                  lines: [
                    `(X_1*, X_2*) = (${formatVizNumber(analysis.ipOptPt.x, formatConfig)}, ${formatVizNumber(analysis.ipOptPt.y, formatConfig)})`,
                    `Z_IP* = ${formatVizNumber(analysis.ipOptPt.z, formatConfig)}`,
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <circle
                cx={sx(analysis.ipOptPt.x)}
                cy={sy(analysis.ipOptPt.y)}
                r="8.5"
                fill="var(--viz-optimal)"
                stroke="var(--viz-bg)"
                strokeWidth="2.5"
              />
              <SvgMathText
                text={`IP*(${formatVizNumber(analysis.ipOptPt.x, formatConfig)}, ${formatVizNumber(analysis.ipOptPt.y, formatConfig)})`}
                x={sx(analysis.ipOptPt.x) + 12}
                y={sy(analysis.ipOptPt.y) - 14}
                fill="var(--viz-optimal)"
                fontSize={12}
                fontWeight={800}
                textAnchor="start"
              />
            </g>
          )}
        </g>

        {/* Axes */}
        <line x1={PAD.left} y1={PAD.top + plotH} x2={PAD.left + plotW} y2={PAD.top + plotH} stroke="var(--viz-axis)" strokeWidth="2" />
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + plotH} stroke="var(--viz-axis)" strokeWidth="2" />

        {xTicks.ticks.map((t) => (
          <text key={`tx-${t}`} x={sx(t)} y={PAD.top + plotH + 18} fill="var(--viz-axis-label)" fontSize="11" textAnchor="middle">
            {formatVizNumber(t, formatConfig)}
          </text>
        ))}
        {yTicks.ticks.map((t) => (
          <text key={`ty-${t}`} x={PAD.left - 10} y={sy(t) + 4} fill="var(--viz-axis-label)" fontSize="11" textAnchor="end">
            {formatVizNumber(t, formatConfig)}
          </text>
        ))}

        <SvgMathText text="X_1" x={PAD.left + plotW / 2} y={H - 14} fill="var(--viz-axis)" fontSize={13} fontWeight={800} />
        <SvgMathText text="X_2" x={24} y={PAD.top + plotH / 2} fill="var(--viz-axis)" fontSize={13} fontWeight={800} />
      </g>
    );
  };

  return (
    <VisualEditorLayout
      controlsTitle="2D LP / NLP CONTROLS"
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
          title={`2D OPTIMIZATION GRAPH — ${mode.replace('_', ' ')}`}
          moduleId="optimization-2d"
          exportPrefix={`pod_2d_${mode.toLowerCase()}`}
          statusBadge={statusBadge}
          statusVariant={statusVariant}
          tooltip={tooltip}
          metrics={metricsStrip}
          configData={{
            mode,
            isMax,
            c1,
            c2,
            constraints,
            nlp1dMethod,
            a1d,
            b1d,
            c1d,
            c3gs,
            lower1d,
            upper1d,
            a2,
            b2,
            c2q,
            d2,
            e2,
            k2,
            nlp2dUseEquality,
          }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={[
            { label: 'Feasible Region', color: 'var(--viz-feasible-stroke)' },
            { label: 'Iso-Z / Optimal', color: 'var(--viz-optimal)', dashed: true },
            ...(mode === 'IP' ? [{ label: 'Integer Lattice', color: 'var(--viz-series-2)', circle: true }] : []),
            ...(mode === 'NLP_2D' ? [{ label: 'Level Contours', color: 'var(--viz-series-2)' }] : []),
          ]}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default Optimization2DVisual;
