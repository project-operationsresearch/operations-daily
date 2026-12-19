import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { computeNiceTicks, createLinearScale, formatVizNumber } from '../../../services/visual/chartScaleUtils';
import { XBAR_R_CONSTANTS, solveCapabilitySPC } from '../../../services/om/leanQualityEngine';

const PRESETS = [
  {
    id: 'xbar_in_control',
    label: 'X̄ & R: In-Control CNC Machining (n = 5)',
    mode: 'XBAR_R',
    subgroupSize: 5,
    showRunRules: true,
    xbarRows: [
      { id: 1, label: 'SG1', samples: [25.01, 24.98, 25.02, 24.99, 25.00] },
      { id: 2, label: 'SG2', samples: [24.97, 25.01, 25.03, 25.00, 24.99] },
      { id: 3, label: 'SG3', samples: [25.02, 25.00, 24.98, 25.01, 25.02] },
      { id: 4, label: 'SG4', samples: [24.99, 24.97, 25.01, 25.00, 24.98] },
      { id: 5, label: 'SG5', samples: [25.00, 25.03, 24.99, 25.01, 25.02] },
      { id: 6, label: 'SG6', samples: [24.98, 25.00, 25.02, 24.99, 25.01] },
      { id: 7, label: 'SG7', samples: [25.01, 24.99, 24.98, 25.02, 25.00] },
      { id: 8, label: 'SG8', samples: [25.03, 25.00, 25.01, 24.99, 24.98] },
      { id: 9, label: 'SG9', samples: [24.99, 25.02, 25.00, 24.98, 25.01] },
      { id: 10, label: 'SG10', samples: [25.00, 24.99, 25.01, 25.02, 24.98] },
    ],
  },
  {
    id: 'xbar_ooc_shift',
    label: 'X̄ & R: Tool Wear Shift & Run Violation (n = 4)',
    mode: 'XBAR_R',
    subgroupSize: 4,
    showRunRules: true,
    xbarRows: [
      { id: 1, label: 'SG1', samples: [10.01, 9.98, 10.02, 9.99] },
      { id: 2, label: 'SG2', samples: [9.99, 10.01, 9.97, 10.00] },
      { id: 3, label: 'SG3', samples: [10.00, 9.98, 10.01, 9.99] },
      { id: 4, label: 'SG4', samples: [10.02, 10.03, 10.01, 10.00] },
      { id: 5, label: 'SG5', samples: [10.03, 10.04, 10.02, 10.03] },
      { id: 6, label: 'SG6', samples: [10.04, 10.05, 10.03, 10.04] },
      { id: 7, label: 'SG7', samples: [10.05, 10.06, 10.04, 10.07] },
      { id: 8, label: 'SG8', samples: [10.07, 10.08, 10.06, 10.09] },
      { id: 9, label: 'SG9', samples: [10.09, 10.10, 10.08, 10.11] },
      { id: 10, label: 'SG10', samples: [10.11, 10.13, 10.09, 10.12] },
    ],
  },
  {
    id: 'p_variable_n',
    label: 'p-Chart: Variable Sample Size Lot Inspection',
    mode: 'P_CHART',
    showRunRules: true,
    pRows: [
      { id: 1, label: 'Lot 1', n: 100, defectives: 4 },
      { id: 2, label: 'Lot 2', n: 120, defectives: 5 },
      { id: 3, label: 'Lot 3', n: 80, defectives: 3 },
      { id: 4, label: 'Lot 4', n: 150, defectives: 6 },
      { id: 5, label: 'Lot 5', n: 100, defectives: 5 },
      { id: 6, label: 'Lot 6', n: 90, defectives: 3 },
      { id: 7, label: 'Lot 7', n: 110, defectives: 16 },
      { id: 8, label: 'Lot 8', n: 140, defectives: 6 },
      { id: 9, label: 'Lot 9', n: 100, defectives: 4 },
      { id: 10, label: 'Lot 10', n: 120, defectives: 5 },
    ],
  },
  {
    id: 'c_defects',
    label: 'c-Chart: PCB Solder Defects per Board',
    mode: 'C_CHART',
    showRunRules: true,
    cRows: [
      { id: 1, label: 'B1', count: 3 },
      { id: 2, label: 'B2', count: 5 },
      { id: 3, label: 'B3', count: 2 },
      { id: 4, label: 'B4', count: 4 },
      { id: 5, label: 'B5', count: 6 },
      { id: 6, label: 'B6', count: 3 },
      { id: 7, label: 'B7', count: 14 },
      { id: 8, label: 'B8', count: 4 },
      { id: 9, label: 'B9', count: 5 },
      { id: 10, label: 'B10', count: 3 },
    ],
  },
  {
    id: 'imr_batch_viscosity',
    label: 'I–MR: Batch Chemical Viscosity (cP)',
    mode: 'I_MR',
    showRunRules: true,
    imrRows: [
      { id: 1, label: 'B1', value: 42.1 },
      { id: 2, label: 'B2', value: 41.6 },
      { id: 3, label: 'B3', value: 42.8 },
      { id: 4, label: 'B4', value: 41.9 },
      { id: 5, label: 'B5', value: 42.3 },
      { id: 6, label: 'B6', value: 41.7 },
      { id: 7, label: 'B7', value: 47.5 },
      { id: 8, label: 'B8', value: 42.2 },
      { id: 9, label: 'B9', value: 42.0 },
      { id: 10, label: 'B10', value: 41.8 },
    ],
  },
  {
    id: 'u_variable_lot',
    label: 'u-Chart: Variable Lot Defects per Unit',
    mode: 'U_CHART',
    showRunRules: true,
    uRows: [
      { id: 1, label: 'L1', n: 50, count: 18 },
      { id: 2, label: 'L2', n: 80, count: 29 },
      { id: 3, label: 'L3', n: 40, count: 15 },
      { id: 4, label: 'L4', n: 100, count: 36 },
      { id: 5, label: 'L5', n: 60, count: 21 },
      { id: 6, label: 'L6', n: 45, count: 34 },
      { id: 7, label: 'L7', n: 90, count: 31 },
      { id: 8, label: 'L8', n: 70, count: 24 },
      { id: 9, label: 'L9', n: 55, count: 20 },
      { id: 10, label: 'L10', n: 85, count: 30 },
    ],
  },
];

const DEFAULT_XBAR = PRESETS[0].xbarRows;
const DEFAULT_P = PRESETS[2].pRows;
const DEFAULT_C = PRESETS[3].cRows;
const DEFAULT_IMR = PRESETS[4].imrRows;
const DEFAULT_U = PRESETS[5].uRows;

function cloneRows(rows) {
  return rows.map((r) => ({ ...r, samples: r.samples ? [...r.samples] : undefined }));
}

/**
 * Evaluates Western Electric run rules (2/3 > 2σ, 4/5 > 1σ, 8 consecutive same side)
 * relative to centerline `cl` and per-point 1σ scale `sigmas[i]`.
 */
function evaluateWesternElectric(values, cl, sigmas) {
  const z = values.map((v, i) => {
    const s = sigmas[i];
    if (!Number.isFinite(s) || s <= 1e-12) return 0;
    return (v - cl) / s;
  });

  return values.map((_, i) => {
    const rules = [];
    // Rule 2: 2 of 3 consecutive points beyond 2σ on the same side
    if (i >= 2 && Math.abs(z[i]) > 2) {
      const win = [z[i - 2], z[i - 1], z[i]];
      if (win.filter((val) => val > 2).length >= 2 || win.filter((val) => val < -2).length >= 2) {
        rules.push('WE2 (2/3 > 2σ)');
      }
    }
    // Rule 3: 4 of 5 consecutive points beyond 1σ on the same side
    if (i >= 4 && Math.abs(z[i]) > 1) {
      const win = z.slice(i - 4, i + 1);
      if (win.filter((val) => val > 1).length >= 4 || win.filter((val) => val < -1).length >= 4) {
        rules.push('WE3 (4/5 > 1σ)');
      }
    }
    // Rule 4: 8 consecutive points on the same side of center line
    if (i >= 7) {
      const win = z.slice(i - 7, i + 1);
      if (win.every((val) => val > 1e-9) || win.every((val) => val < -1e-9)) {
        rules.push('WE4 (8-pt run)');
      }
    }
    return rules;
  });
}

const SpcChartVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState('XBAR_R');
  const [subgroupSize, setSubgroupSize] = useState(5);
  const [showRunRules, setShowRunRules] = useState(true);
  const [xbarRows, setXbarRows] = useState(() => cloneRows(DEFAULT_XBAR));
  const [pRows, setPRows] = useState(() => cloneRows(DEFAULT_P));
  const [cRows, setCRows] = useState(() => cloneRows(DEFAULT_C));
  const [imrRows, setImrRows] = useState(() => cloneRows(DEFAULT_IMR));
  const [uRows, setURows] = useState(() => cloneRows(DEFAULT_U));
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setShowRunRules(p.showRunRules ?? true);
    if (p.mode === 'XBAR_R') {
      setSubgroupSize(p.subgroupSize);
      setXbarRows(cloneRows(p.xbarRows));
    } else if (p.mode === 'P_CHART') {
      setPRows(cloneRows(p.pRows));
    } else if (p.mode === 'I_MR') {
      setImrRows(cloneRows(p.imrRows));
    } else if (p.mode === 'U_CHART') {
      setURows(cloneRows(p.uRows));
    } else {
      setCRows(cloneRows(p.cRows));
    }
    setTooltip(null);
    setImportError('');
  };

  const handleRandomize = () => {
    const pick = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    applyPreset(pick.id);
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setTooltip(null);
    const matchingPreset = PRESETS.find((p) => p.mode === nextMode);
    if (matchingPreset) setSelectedPreset(matchingPreset.id);
  };

  const handleSubgroupSizeChange = (nextN) => {
    const clamped = Math.max(2, Math.min(10, Number(nextN) || 5));
    setSubgroupSize(clamped);
    setXbarRows((prev) =>
      prev.map((row) => {
        const cur = row.samples || [];
        if (cur.length === clamped) return row;
        if (cur.length > clamped) return { ...row, samples: cur.slice(0, clamped) };
        const fill = cur[cur.length - 1] ?? 0;
        return { ...row, samples: [...cur, ...Array(clamped - cur.length).fill(fill)] };
      })
    );
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    setTooltip(null);
    const cfg = imported?.kind === 'VISUAL_CONFIG' ? imported.config : imported?.payload;
    if (!cfg || typeof cfg !== 'object') {
      setImportError('JSON file does not contain valid SPC Control Chart settings.');
      return;
    }
    const nextMode = ['XBAR_R', 'I_MR', 'P_CHART', 'C_CHART', 'U_CHART'].includes(cfg.mode) ? cfg.mode : 'XBAR_R';
    setMode(nextMode);
    setSelectedPreset('');
    if (typeof cfg.showRunRules === 'boolean') setShowRunRules(cfg.showRunRules);
    if (Number.isFinite(Number(cfg.subgroupSize))) {
      setSubgroupSize(Math.max(2, Math.min(10, Math.round(Number(cfg.subgroupSize)))));
    }
    if (Array.isArray(cfg.xbarRows) && cfg.xbarRows.length >= 2) {
      setXbarRows(cloneRows(cfg.xbarRows));
    }
    if (Array.isArray(cfg.pRows) && cfg.pRows.length >= 2) {
      setPRows(cloneRows(cfg.pRows));
    }
    if (Array.isArray(cfg.cRows) && cfg.cRows.length >= 2) {
      setCRows(cloneRows(cfg.cRows));
    }
    if (Array.isArray(cfg.imrRows) && cfg.imrRows.length >= 3) {
      setImrRows(cloneRows(cfg.imrRows));
    }
    if (Array.isArray(cfg.uRows) && cfg.uRows.length >= 2) {
      setURows(cloneRows(cfg.uRows));
    }
  };

  const analysis = useMemo(() => {
    if (mode === 'XBAR_R') {
      const n = Math.max(2, Math.min(10, Math.round(Number(subgroupSize) || 5)));
      const consts = XBAR_R_CONSTANTS[n] || XBAR_R_CONSTANTS[5];
      const subgroups = xbarRows.map((r, idx) => ({
        label: String(r.label || `SG${idx + 1}`).trim() || `SG${idx + 1}`,
        samples: Array.from({ length: n }, (_, j) => {
          const val = Number(r.samples?.[j]);
          return Number.isFinite(val) ? val : 0;
        }),
      }));

      const engineRes = solveCapabilitySPC({
        subMode: 'SPC',
        chartType: 'XBAR_R',
        subgroupSize: n,
        subgroups,
      });

      if (engineRes.error) {
        return { error: engineRes.error };
      }

      const xSigma = Math.max(1e-12, (engineRes.xBarUCL - engineRes.grandMean) / 3);
      const rSigma = Math.max(1e-12, (engineRes.rUCL - engineRes.rBar) / 3);
      const xVals = engineRes.rows.map((r) => r.mean);
      const rVals = engineRes.rows.map((r) => r.range);
      const xWe = evaluateWesternElectric(xVals, engineRes.grandMean, Array(xVals.length).fill(xSigma));
      const rWe = evaluateWesternElectric(rVals, engineRes.rBar, Array(rVals.length).fill(rSigma));

      const rows = engineRes.rows.map((r, idx) => ({
        ...r,
        xOoc: r.mean > engineRes.xBarUCL + 1e-9 || r.mean < engineRes.xBarLCL - 1e-9,
        rOoc: r.range > engineRes.rUCL + 1e-9 || r.range < engineRes.rLCL - 1e-9,
        xWe: xWe[idx],
        rWe: rWe[idx],
      }));

      return {
        mode: 'XBAR_R',
        consts,
        n,
        grandMean: engineRes.grandMean,
        rBar: engineRes.rBar,
        xBarUCL: engineRes.xBarUCL,
        xBarLCL: engineRes.xBarLCL,
        rUCL: engineRes.rUCL,
        rLCL: engineRes.rLCL,
        estimatedSigma: engineRes.estimatedSigma,
        xSigma,
        rows,
        oocCount: rows.filter((r) => r.xOoc || r.rOoc).length,
        weCount: rows.filter((r) => (r.xWe.length > 0 && !r.xOoc) || (r.rWe.length > 0 && !r.rOoc)).length,
      };
    }

    if (mode === 'P_CHART') {
      if (pRows.length < 2) return { error: 'p-Chart requires at least 2 inspection lots.' };
      const parsed = pRows.map((r, idx) => {
        const n = Math.max(1, Math.round(Number(r.n) || 1));
        const d = Math.max(0, Math.min(n, Math.round(Number(r.defectives) || 0)));
        return {
          label: String(r.label || `Lot ${idx + 1}`).trim() || `Lot ${idx + 1}`,
          n,
          defectives: d,
          p: d / n,
        };
      });
      const totalN = parsed.reduce((acc, r) => acc + r.n, 0);
      const totalD = parsed.reduce((acc, r) => acc + r.defectives, 0);
      const pBar = totalN > 0 ? totalD / totalN : 0;
      const isVariableN = parsed.some((r) => r.n !== parsed[0].n);

      const sigmas = parsed.map((r) => Math.sqrt((pBar * (1 - pBar)) / r.n));
      const weFlags = evaluateWesternElectric(
        parsed.map((r) => r.p),
        pBar,
        sigmas
      );

      const rows = parsed.map((r, idx) => {
        const se = sigmas[idx];
        const ucl = Math.min(1, pBar + 3 * se);
        const lcl = Math.max(0, pBar - 3 * se);
        const ooc = r.p > ucl + 1e-9 || r.p < lcl - 1e-9;
        return { ...r, ucl, lcl, ooc, we: weFlags[idx] };
      });

      return {
        mode: 'P_CHART',
        pBar,
        isVariableN,
        minLcl: Math.min(...rows.map((r) => r.lcl)),
        maxUcl: Math.max(...rows.map((r) => r.ucl)),
        avgN: totalN / rows.length,
        rows,
        oocCount: rows.filter((r) => r.ooc).length,
        weCount: rows.filter((r) => !r.ooc && r.we.length > 0).length,
      };
    }

    if (mode === 'I_MR') {
      const subgroups = imrRows.map((r, idx) => ({
        label: String(r.label || `B${idx + 1}`).trim() || `B${idx + 1}`,
        value: Number(r.value) || 0,
      }));
      const engineRes = solveCapabilitySPC({ subMode: 'SPC', chartType: 'I_MR', subgroups });
      if (engineRes.error) return { error: engineRes.error };

      const iSigma = Math.max(1e-12, (engineRes.iUCL - engineRes.centerLine) / 3);
      const iWe = evaluateWesternElectric(
        engineRes.rows.map((r) => r.value),
        engineRes.centerLine,
        Array(engineRes.rows.length).fill(iSigma)
      );
      const rows = engineRes.rows.map((r, idx) => ({
        ...r,
        iOoc: r.iStatus === 'OUT OF CONTROL',
        mrOoc: r.mrStatus === 'OUT OF CONTROL',
        iWe: iWe[idx],
        mrWe: [],
      }));
      return {
        mode: 'I_MR',
        centerLine: engineRes.centerLine,
        iUCL: engineRes.iUCL,
        iLCL: engineRes.iLCL,
        mrBar: engineRes.mrBar,
        mrUCL: engineRes.mrUCL,
        mrLCL: engineRes.mrLCL,
        estimatedSigma: engineRes.estimatedSigma,
        iSigma,
        rows,
        oocCount: rows.filter((r) => r.iOoc || r.mrOoc).length,
        weCount: rows.filter((r) => !r.iOoc && r.iWe.length > 0).length,
      };
    }

    if (mode === 'U_CHART') {
      const subgroups = uRows.map((r, idx) => ({
        label: String(r.label || `L${idx + 1}`).trim() || `L${idx + 1}`,
        count: Math.max(0, Number(r.count) || 0),
        n: Math.max(1, Number(r.n) || 1),
      }));
      const engineRes = solveCapabilitySPC({ subMode: 'SPC', chartType: 'U_CHART', subgroups });
      if (engineRes.error) return { error: engineRes.error };
      const uBar = engineRes.centerLine;
      const sigmas = engineRes.rows.map((r) => Math.sqrt(Math.max(0, uBar) / Math.max(1, r.n)));
      const weFlags = evaluateWesternElectric(engineRes.rows.map((r) => r.u), uBar, sigmas);
      const rows = engineRes.rows.map((r, idx) => ({
        ...r,
        ooc: !r.inControl,
        we: weFlags[idx],
      }));
      return {
        mode: 'U_CHART',
        uBar,
        isVariableN: rows.some((r) => r.n !== rows[0].n),
        minLcl: Math.min(...rows.map((r) => r.lcl)),
        maxUcl: Math.max(...rows.map((r) => r.ucl)),
        avgN: engineRes.totalUnits / rows.length,
        rows,
        oocCount: rows.filter((r) => r.ooc).length,
        weCount: rows.filter((r) => !r.ooc && r.we.length > 0).length,
      };
    }

    // C_CHART
    const subgroups = cRows.map((r, idx) => ({
      label: String(r.label || `U${idx + 1}`).trim() || `U${idx + 1}`,
      count: Math.max(0, Number(r.count) || 0),
    }));
    const engineRes = solveCapabilitySPC({
      subMode: 'SPC',
      chartType: 'C_CHART',
      subgroups,
    });
    if (engineRes.error) return { error: engineRes.error };

    const sigma = Math.sqrt(Math.max(0, engineRes.centerLine));
    const vals = engineRes.rows.map((r) => r.count);
    const weFlags = evaluateWesternElectric(vals, engineRes.centerLine, Array(vals.length).fill(sigma));
    const rows = engineRes.rows.map((r, idx) => ({
      ...r,
      ooc: !r.inControl,
      we: weFlags[idx],
    }));

    return {
      mode: 'C_CHART',
      cBar: engineRes.centerLine,
      ucl: engineRes.ucl,
      lcl: engineRes.lcl,
      sigma,
      rows,
      oocCount: rows.filter((r) => r.ooc).length,
      weCount: rows.filter((r) => !r.ooc && r.we.length > 0).length,
    };
  }, [mode, subgroupSize, xbarRows, pRows, cRows, imrRows, uRows]);

  const showPointTooltip = (e, fallbackX, fallbackY, payload) => {
    const vp = e.currentTarget.closest('.viz-svg-viewport')?.getBoundingClientRect();
    if (vp) {
      setTooltip({
        x: e.clientX - vp.left,
        y: e.clientY - vp.top,
        ...payload,
      });
    } else {
      setTooltip({ x: fallbackX, y: fallbackY, ...payload });
    }
  };

  const W = 960;
  const H = 580;
  const PAD = { left: 86, right: 118, top: 44, bottom: 52 };
  const plotW = W - PAD.left - PAD.right;

  const renderPanelChart = ({
    panelTitle,
    topY,
    height,
    rows,
    getVal,
    getUcl,
    getLcl,
    cl,
    getOoc,
    getWe,
    sigmaZone,
    showXAxisLabels,
    seriesColor,
    chartKind,
  }) => {
    const allBounds = [
      cl,
      ...rows.map(getVal),
      ...rows.map(getUcl),
      ...rows.map(getLcl),
    ].filter(Number.isFinite);
    const minRaw = Math.min(...allBounds);
    const maxRaw = Math.max(...allBounds);
    const span = Math.max(1e-6, maxRaw - minRaw);
    const tickInfo = computeNiceTicks(minRaw - span * 0.12, maxRaw + span * 0.12, 5);
    const sy = createLinearScale(tickInfo.domainMin, tickInfo.domainMax, topY + height, topY);

    const nPts = Math.max(1, rows.length);
    const stepX = plotW / Math.max(1, nPts);
    const cx = (idx) => PAD.left + (idx + 0.5) * stepX;

    const polyPoints = rows.map((r, i) => `${cx(i).toFixed(1)},${sy(getVal(r)).toFixed(1)}`).join(' ');

    const isStepped = (chartKind === 'P_CHART' || chartKind === 'U_CHART') && analysis.isVariableN;
    const buildStepPath = (boundFn) =>
      rows
        .map((r, i) => {
          const x0 = (PAD.left + i * stepX).toFixed(1);
          const x1 = (PAD.left + (i + 1) * stepX).toFixed(1);
          const y = sy(boundFn(r)).toFixed(1);
          return i === 0 ? `M ${x0} ${y} L ${x1} ${y}` : `L ${x0} ${y} L ${x1} ${y}`;
        })
        .join(' ');

    const uclLast = getUcl(rows[rows.length - 1]);
    const lclLast = getLcl(rows[rows.length - 1]);

    return (
      <g>
        {/* Panel surface */}
        <rect
          x={PAD.left}
          y={topY}
          width={plotW}
          height={height}
          fill="var(--viz-surface)"
          fillOpacity="0.65"
          stroke="var(--border-subtle)"
          strokeWidth="1.2"
        />

        {/* Panel header */}
        <text x={PAD.left + 8} y={topY - 10} fill="var(--text-main)" fontSize="12" fontWeight="800" letterSpacing="1.2">
          {panelTitle}
        </text>

        {/* Horizontal grid + Y ticks */}
        {tickInfo.ticks.map((t, i) => {
          const py = sy(t);
          if (py < topY - 2 || py > topY + height + 2) return null;
          return (
            <g key={i}>
              <line x1={PAD.left} y1={py} x2={PAD.left + plotW} y2={py} stroke="var(--viz-grid-minor)" strokeWidth="1" />
              <text x={PAD.left - 10} y={py + 4} fill="var(--viz-axis)" fontSize="10.5" textAnchor="end" fontWeight="600">
                {formatVizNumber(t, formatConfig)}
              </text>
            </g>
          );
        })}

        {/* Optional 1σ and 2σ zone bands when Western Electric rules enabled */}
        {showRunRules && Number.isFinite(sigmaZone) && sigmaZone > 1e-12 && !isStepped && (
          <>
            {[1, 2, -1, -2].map((mult) => {
              const zy = sy(cl + mult * sigmaZone);
              if (zy <= topY || zy >= topY + height) return null;
              return (
                <line
                  key={mult}
                  x1={PAD.left}
                  y1={zy}
                  x2={PAD.left + plotW}
                  y2={zy}
                  stroke="var(--viz-grid-major)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
              );
            })}
          </>
        )}

        {/* Center Line (CL) */}
        <line x1={PAD.left} y1={sy(cl)} x2={PAD.left + plotW} y2={sy(cl)} stroke="var(--viz-series-1)" strokeWidth="2" />
        <text x={PAD.left + plotW + 8} y={sy(cl) + 4} fill="var(--viz-series-1)" fontSize="11" fontWeight="800">
          CL {formatVizNumber(cl, formatConfig)}
        </text>

        {/* UCL & LCL */}
        {isStepped ? (
          <>
            <path d={buildStepPath(getUcl)} fill="none" stroke="var(--viz-critical)" strokeWidth="1.8" strokeDasharray="6 4" />
            <path d={buildStepPath(getLcl)} fill="none" stroke="var(--viz-critical)" strokeWidth="1.8" strokeDasharray="6 4" />
          </>
        ) : (
          <>
            <line
              x1={PAD.left}
              y1={sy(uclLast)}
              x2={PAD.left + plotW}
              y2={sy(uclLast)}
              stroke="var(--viz-critical)"
              strokeWidth="1.8"
              strokeDasharray="6 4"
            />
            <line
              x1={PAD.left}
              y1={sy(lclLast)}
              x2={PAD.left + plotW}
              y2={sy(lclLast)}
              stroke="var(--viz-critical)"
              strokeWidth="1.8"
              strokeDasharray="6 4"
            />
          </>
        )}
        <text x={PAD.left + plotW + 8} y={sy(uclLast) + 4} fill="var(--viz-critical)" fontSize="10.5" fontWeight="800">
          UCL {formatVizNumber(uclLast, formatConfig)}
        </text>
        <text x={PAD.left + plotW + 8} y={sy(lclLast) + 4} fill="var(--viz-critical)" fontSize="10.5" fontWeight="800">
          LCL {formatVizNumber(lclLast, formatConfig)}
        </text>

        {/* Connecting polyline */}
        {rows.length >= 2 && (
          <polyline points={polyPoints} fill="none" stroke={seriesColor} strokeWidth="2.4" strokeLinejoin="round" />
        )}

        {/* Data points & X labels */}
        {rows.map((r, i) => {
          const px = cx(i);
          const py = sy(getVal(r));
          const isOoc = getOoc(r);
          const weList = showRunRules ? getWe(r) : [];
          const hasWe = !isOoc && weList.length > 0;
          const ptColor = isOoc ? 'var(--viz-critical)' : hasWe ? 'var(--viz-warning)' : seriesColor;
          const statusLabel = isOoc ? 'OUT OF CONTROL (3σ)' : hasWe ? weList.join(', ') : 'IN CONTROL';

          return (
            <g
              key={r.label + i}
              style={{ cursor: 'pointer' }}
              onMouseEnter={(e) =>
                showPointTooltip(e, px, py, {
                  title: `${r.label} · ${chartKind}`,
                  lines: [
                    `Value: ${formatVizNumber(getVal(r), formatConfig)}`,
                    `UCL / LCL: ${formatVizNumber(getUcl(r), formatConfig)} / ${formatVizNumber(getLcl(r), formatConfig)}`,
                    `Status: ${statusLabel}`,
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              {(isOoc || hasWe) && (
                <circle
                  cx={px}
                  cy={py}
                  r="10"
                  fill="none"
                  stroke={ptColor}
                  strokeWidth="2"
                  strokeDasharray={hasWe ? '3 2' : undefined}
                />
              )}
              <circle cx={px} cy={py} r="5.2" fill={ptColor} stroke="var(--viz-bg)" strokeWidth="1.6" />
              {showXAxisLabels && (
                <text
                  x={px}
                  y={topY + height + 18}
                  fill="var(--viz-axis)"
                  fontSize="10.5"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {r.label}
                </text>
              )}
            </g>
          );
        })}
      </g>
    );
  };

  const renderSvg = (showGrid) => {
    if (analysis.error) return null;

    const bgGrid = showGrid && (
      <g>
        {Array.from({ length: 12 }, (_, idx) => {
          const gx = PAD.left + (idx * plotW) / 11;
          return <line key={`vg-${idx}`} x1={gx} y1={34} x2={gx} y2={H - 36} stroke="var(--viz-grid-minor)" strokeWidth="0.8" />;
        })}
      </g>
    );

    if (analysis.mode === 'XBAR_R') {
      return (
        <g>
          {bgGrid}
          {renderPanelChart({
            panelTitle: `X̄ CHART (SUBGROUP MEANS · n = ${analysis.n}, A₂ = ${analysis.consts.A2})`,
            topY: 42,
            height: 222,
            rows: analysis.rows,
            getVal: (r) => r.mean,
            getUcl: () => analysis.xBarUCL,
            getLcl: () => analysis.xBarLCL,
            cl: analysis.grandMean,
            getOoc: (r) => r.xOoc,
            getWe: (r) => r.xWe,
            sigmaZone: analysis.xSigma,
            showXAxisLabels: false,
            seriesColor: 'var(--viz-series-2)',
            chartKind: 'X̄',
          })}
          {renderPanelChart({
            panelTitle: `R CHART (SUBGROUP RANGES · D₃ = ${analysis.consts.D3}, D₄ = ${analysis.consts.D4})`,
            topY: 314,
            height: 210,
            rows: analysis.rows,
            getVal: (r) => r.range,
            getUcl: () => analysis.rUCL,
            getLcl: () => analysis.rLCL,
            cl: analysis.rBar,
            getOoc: (r) => r.rOoc,
            getWe: (r) => r.rWe,
            sigmaZone: null,
            showXAxisLabels: true,
            seriesColor: 'var(--viz-series-5)',
            chartKind: 'R',
          })}
        </g>
      );
    }

    if (analysis.mode === 'I_MR') {
      const mrRows = analysis.rows.slice(1);
      return (
        <g>
          {bgGrid}
          {renderPanelChart({
            panelTitle: 'INDIVIDUALS (I) CHART (E₂ = 2.660)',
            topY: 42,
            height: 222,
            rows: analysis.rows,
            getVal: (r) => r.value,
            getUcl: () => analysis.iUCL,
            getLcl: () => analysis.iLCL,
            cl: analysis.centerLine,
            getOoc: (r) => r.iOoc,
            getWe: (r) => r.iWe,
            sigmaZone: analysis.iSigma,
            showXAxisLabels: false,
            seriesColor: 'var(--viz-series-2)',
            chartKind: 'I',
          })}
          {renderPanelChart({
            panelTitle: 'MOVING RANGE (MR) CHART (SPAN n = 2, D₄ = 3.267)',
            topY: 314,
            height: 210,
            rows: mrRows,
            getVal: (r) => r.mr ?? 0,
            getUcl: () => analysis.mrUCL,
            getLcl: () => 0,
            cl: analysis.mrBar,
            getOoc: (r) => r.mrOoc,
            getWe: () => [],
            sigmaZone: null,
            showXAxisLabels: true,
            seriesColor: 'var(--viz-series-5)',
            chartKind: 'MR',
          })}
        </g>
      );
    }

    if (analysis.mode === 'U_CHART') {
      return (
        <g>
          {bgGrid}
          {renderPanelChart({
            panelTitle: analysis.isVariableN
              ? 'u-CHART (DEFECTS PER UNIT · VARIABLE SAMPLE SIZE nᵢ)'
              : 'u-CHART (DEFECTS PER UNIT)',
            topY: 54,
            height: 454,
            rows: analysis.rows,
            getVal: (r) => r.u,
            getUcl: (r) => r.ucl,
            getLcl: (r) => r.lcl,
            cl: analysis.uBar,
            getOoc: (r) => r.ooc,
            getWe: (r) => r.we,
            sigmaZone: analysis.isVariableN ? null : Math.sqrt(Math.max(0, analysis.uBar) / Math.max(1, analysis.avgN)),
            showXAxisLabels: true,
            seriesColor: 'var(--viz-series-2)',
            chartKind: 'U_CHART',
          })}
        </g>
      );
    }

    if (analysis.mode === 'P_CHART') {
      return (
        <g>
          {bgGrid}
          {renderPanelChart({
            panelTitle: analysis.isVariableN
              ? 'p-CHART (PROPORTION DEFECTIVE · VARIABLE SAMPLE SIZE nᵢ)'
              : 'p-CHART (PROPORTION DEFECTIVE)',
            topY: 54,
            height: 454,
            rows: analysis.rows,
            getVal: (r) => r.p,
            getUcl: (r) => r.ucl,
            getLcl: (r) => r.lcl,
            cl: analysis.pBar,
            getOoc: (r) => r.ooc,
            getWe: (r) => r.we,
            sigmaZone: analysis.isVariableN ? null : Math.sqrt((analysis.pBar * (1 - analysis.pBar)) / analysis.avgN),
            showXAxisLabels: true,
            seriesColor: 'var(--viz-series-2)',
            chartKind: 'P_CHART',
          })}
        </g>
      );
    }

    return (
      <g>
        {bgGrid}
        {renderPanelChart({
          panelTitle: 'c-CHART (DEFECTS PER INSPECTION UNIT)',
          topY: 54,
          height: 454,
          rows: analysis.rows,
          getVal: (r) => r.count,
          getUcl: () => analysis.ucl,
          getLcl: () => analysis.lcl,
          cl: analysis.cBar,
          getOoc: (r) => r.ooc,
          getWe: (r) => r.we,
          sigmaZone: analysis.sigma,
          showXAxisLabels: true,
          seriesColor: 'var(--viz-series-2)',
          chartKind: 'C_CHART',
        })}
      </g>
    );
  };

  const metrics = useMemo(() => {
    if (analysis.error) return [];
    if (analysis.mode === 'XBAR_R') {
      return [
        { label: 'X̿', value: formatVizNumber(analysis.grandMean, formatConfig), highlight: true },
        { label: 'R̄', value: formatVizNumber(analysis.rBar, formatConfig) },
        { label: 'σ̂', value: formatVizNumber(analysis.estimatedSigma, formatConfig) },
        { label: 'OOC', value: `${analysis.oocCount} SG` },
        ...(showRunRules ? [{ label: 'WE FLAGS', value: `${analysis.weCount}` }] : []),
      ];
    }
    if (analysis.mode === 'I_MR') {
      return [
        { label: 'X̄', value: formatVizNumber(analysis.centerLine, formatConfig), highlight: true },
        { label: 'MR̄', value: formatVizNumber(analysis.mrBar, formatConfig) },
        { label: 'σ̂', value: formatVizNumber(analysis.estimatedSigma, formatConfig) },
        { label: 'OOC', value: `${analysis.oocCount} PTS` },
      ];
    }
    if (analysis.mode === 'U_CHART') {
      return [
        { label: 'ū', value: formatVizNumber(analysis.uBar, formatConfig), highlight: true },
        { label: 'AVG n', value: formatVizNumber(analysis.avgN, formatConfig) },
        { label: 'LCL..UCL', value: `${formatVizNumber(analysis.minLcl, formatConfig)}..${formatVizNumber(analysis.maxUcl, formatConfig)}` },
        { label: 'OOC', value: `${analysis.oocCount} LOTS` },
      ];
    }
    if (analysis.mode === 'P_CHART') {
      return [
        { label: 'p̄', value: formatVizNumber(analysis.pBar, formatConfig), highlight: true },
        { label: 'AVG n', value: formatVizNumber(analysis.avgN, formatConfig) },
        { label: 'LCL..UCL', value: `${formatVizNumber(analysis.minLcl, formatConfig)}..${formatVizNumber(analysis.maxUcl, formatConfig)}` },
        { label: 'OOC', value: `${analysis.oocCount} LOTS` },
      ];
    }
    return [
      { label: 'c̄', value: formatVizNumber(analysis.cBar, formatConfig), highlight: true },
      { label: 'LCL', value: formatVizNumber(analysis.lcl, formatConfig) },
      { label: 'UCL', value: formatVizNumber(analysis.ucl, formatConfig) },
      { label: 'OOC', value: `${analysis.oocCount} UNITS` },
    ];
  }, [analysis, formatConfig, showRunRules]);

  const statusBadge = analysis.error
    ? 'INPUT ERROR'
    : analysis.oocCount > 0
    ? `${analysis.oocCount} OUT OF CONTROL`
    : showRunRules && analysis.weCount > 0
    ? `${analysis.weCount} RUN RULE ALERT${analysis.weCount > 1 ? 'S' : ''}`
    : 'IN STATISTICAL CONTROL';

  const statusVariant = analysis.error
    ? 'error'
    : analysis.oocCount > 0
    ? 'error'
    : showRunRules && analysis.weCount > 0
    ? 'warning'
    : 'optimal';

  const legendItems = [
    { label: 'Subgroup Statistic', color: 'var(--viz-series-2)', circle: true },
    { label: 'Center Line (CL)', color: 'var(--viz-series-1)' },
    { label: '3σ Control Limits (UCL / LCL)', color: 'var(--viz-critical)', dashed: true },
    { label: 'Out of Control (3σ)', color: 'var(--viz-critical)', circle: true },
    ...(showRunRules ? [{ label: 'Western Electric Alert', color: 'var(--viz-warning)', circle: true }] : []),
  ];

  const configData = {
    mode,
    subgroupSize,
    showRunRules,
    xbarRows,
    pRows,
    cRows,
    imrRows,
    uRows,
  };

  const addRow = () => {
    if (mode === 'XBAR_R' && xbarRows.length < 20) {
      const last = xbarRows[xbarRows.length - 1];
      setXbarRows((prev) => [
        ...prev,
        {
          id: Date.now(),
          label: `SG${prev.length + 1}`,
          samples: [...(last?.samples || Array(subgroupSize).fill(0))],
        },
      ]);
    } else if (mode === 'I_MR' && imrRows.length < 20) {
      setImrRows((prev) => [...prev, { id: Date.now(), label: `B${prev.length + 1}`, value: 42.0 }]);
    } else if (mode === 'U_CHART' && uRows.length < 20) {
      setURows((prev) => [...prev, { id: Date.now(), label: `L${prev.length + 1}`, n: 60, count: 20 }]);
    } else if (mode === 'P_CHART' && pRows.length < 20) {
      setPRows((prev) => [...prev, { id: Date.now(), label: `Lot ${prev.length + 1}`, n: 100, defectives: 4 }]);
    } else if (mode === 'C_CHART' && cRows.length < 20) {
      setCRows((prev) => [...prev, { id: Date.now(), label: `U${prev.length + 1}`, count: 3 }]);
    }
  };

  const removeRow = (idx) => {
    if (mode === 'XBAR_R' && xbarRows.length > 3) {
      setXbarRows((prev) => prev.filter((_, i) => i !== idx));
    } else if (mode === 'I_MR' && imrRows.length > 3) {
      setImrRows((prev) => prev.filter((_, i) => i !== idx));
    } else if (mode === 'U_CHART' && uRows.length > 3) {
      setURows((prev) => prev.filter((_, i) => i !== idx));
    } else if (mode === 'P_CHART' && pRows.length > 3) {
      setPRows((prev) => prev.filter((_, i) => i !== idx));
    } else if (mode === 'C_CHART' && cRows.length > 3) {
      setCRows((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const rowCount =
    mode === 'XBAR_R'
      ? xbarRows.length
      : mode === 'I_MR'
        ? imrRows.length
        : mode === 'U_CHART'
          ? uRows.length
          : mode === 'P_CHART'
            ? pRows.length
            : cRows.length;

  return (
    <VisualEditorLayout
      controlsTitle="SPC CHART CONTROLS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset || PRESETS[0].id)}
      errorMsg={importError || analysis.error || ''}
      controlsContent={
        <>
          {/* Mode Selector */}
          <div className="visual-control-group">
            <div className="visual-control-label">CONTROL CHART TYPE</div>
            <div className="visual-action-row" style={{ flexWrap: 'wrap', gap: '4px' }}>
              {[
                { id: 'XBAR_R', label: 'X̄ & R' },
                { id: 'I_MR', label: 'I–MR' },
                { id: 'P_CHART', label: 'p-CHART' },
                { id: 'C_CHART', label: 'c-CHART' },
                { id: 'U_CHART', label: 'u-CHART' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleModeChange(opt.id)}
                  className={`pill-button ${mode === opt.id ? 'is-active' : ''}`}
                  style={{ flex: '1 1 68px', fontSize: '0.72rem', padding: '5px 6px' }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="visual-control-label" style={{ justifyContent: 'flex-start', gap: '8px', cursor: 'pointer', marginTop: '4px' }}>
              <input
                type="checkbox"
                checked={showRunRules}
                onChange={(e) => setShowRunRules(e.target.checked)}
              />
              <span>WESTERN ELECTRIC RUN RULES (WE2 / WE3 / WE4)</span>
            </label>

            {mode === 'XBAR_R' && (
              <label className="visual-control-label" style={{ marginTop: '4px' }}>
                <span>SUBGROUP SIZE (n)</span>
                <select
                  value={subgroupSize}
                  onChange={(e) => handleSubgroupSizeChange(e.target.value)}
                  className="pill-select"
                  style={{ fontSize: '0.8rem', padding: '3px 8px' }}
                >
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <option key={n} value={n}>
                      n = {n}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* Subgroup Data Editor */}
          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>{mode === 'XBAR_R' ? `SUBGROUPS (${rowCount})` : mode === 'P_CHART' ? `LOTS (${rowCount})` : `UNITS (${rowCount})`}</span>
              {rowCount < 20 && (
                <button
                  type="button"
                  onClick={addRow}
                  className="pill-button"
                  style={{ fontSize: '0.7rem', padding: '2px 8px' }}
                >
                  + ADD ROW
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '300px', overflowY: 'auto', paddingRight: '2px' }}>
              {mode === 'XBAR_R' &&
                xbarRows.map((row, idx) => (
                  <div
                    key={row.id || idx}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      padding: '6px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-panel)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <input
                        type="text"
                        value={row.label}
                        onChange={(e) =>
                          setXbarRows((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                        }
                        className="pill-input"
                        style={{ width: '68px', fontSize: '0.76rem', padding: '3px 6px' }}
                        aria-label={`Subgroup ${idx + 1} label`}
                      />
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', flex: 1 }}>
                        {subgroupSize} samples
                      </span>
                      {xbarRows.length > 3 && (
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          className="row-del-btn"
                          style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                          title="Remove subgroup"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {Array.from({ length: subgroupSize }, (_, sIdx) => (
                        <input
                          key={sIdx}
                          type="number"
                          step="any"
                          value={row.samples?.[sIdx] ?? 0}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                            setXbarRows((prev) =>
                              prev.map((r, i) => {
                                if (i !== idx) return r;
                                const nextSamples = [...(r.samples || [])];
                                nextSamples[sIdx] = val;
                                return { ...r, samples: nextSamples };
                              })
                            );
                          }}
                          className="pill-input"
                          style={{ width: '60px', fontSize: '0.74rem', padding: '3px 5px' }}
                          aria-label={`${row.label} sample ${sIdx + 1}`}
                        />
                      ))}
                    </div>
                  </div>
                ))}

              {mode === 'P_CHART' &&
                pRows.map((row, idx) => (
                  <div key={row.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) =>
                        setPRows((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                      }
                      className="pill-input"
                      style={{ width: '66px', fontSize: '0.75rem', padding: '4px 6px' }}
                      aria-label={`Lot ${idx + 1} label`}
                    />
                    <input
                      type="number"
                      min="1"
                      value={row.n}
                      onChange={(e) => {
                        const nVal = Math.max(1, Number(e.target.value) || 1);
                        setPRows((prev) => prev.map((r, i) => (i === idx ? { ...r, n: nVal } : r)));
                      }}
                      className="pill-input"
                      style={{ flex: 1, minWidth: '52px', fontSize: '0.75rem', padding: '4px 6px' }}
                      title="Sample size (n)"
                      aria-label={`${row.label} sample size`}
                    />
                    <input
                      type="number"
                      min="0"
                      value={row.defectives}
                      onChange={(e) => {
                        const dVal = Math.max(0, Number(e.target.value) || 0);
                        setPRows((prev) => prev.map((r, i) => (i === idx ? { ...r, defectives: dVal } : r)));
                      }}
                      className="pill-input"
                      style={{ flex: 1, minWidth: '52px', fontSize: '0.75rem', padding: '4px 6px' }}
                      title="Defectives count (d)"
                      aria-label={`${row.label} defectives`}
                    />
                    {pRows.length > 3 && (
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        className="row-del-btn"
                        style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                        title="Remove lot"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}

              {mode === 'I_MR' &&
                imrRows.map((row, idx) => (
                  <div key={row.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) =>
                        setImrRows((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                      }
                      className="pill-input"
                      style={{ flex: 1, fontSize: '0.76rem', padding: '4px 6px' }}
                    />
                    <input
                      type="number"
                      step="any"
                      value={row.value}
                      onChange={(e) => {
                        const v = e.target.value === '' ? 0 : Number(e.target.value);
                        setImrRows((prev) => prev.map((r, i) => (i === idx ? { ...r, value: v } : r)));
                      }}
                      className="pill-input"
                      style={{ width: '80px', fontSize: '0.76rem', padding: '4px 6px' }}
                    />
                    {imrRows.length > 3 && (
                      <button type="button" onClick={() => removeRow(idx)} className="row-del-btn" style={{ padding: '2px 6px', fontSize: '0.72rem' }}>
                        ✕
                      </button>
                    )}
                  </div>
                ))}

              {mode === 'U_CHART' &&
                uRows.map((row, idx) => (
                  <div key={row.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) =>
                        setURows((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                      }
                      className="pill-input"
                      style={{ width: '66px', fontSize: '0.75rem', padding: '4px 6px' }}
                    />
                    <input
                      type="number"
                      min="1"
                      value={row.n}
                      onChange={(e) => {
                        const nVal = Math.max(1, Number(e.target.value) || 1);
                        setURows((prev) => prev.map((r, i) => (i === idx ? { ...r, n: nVal } : r)));
                      }}
                      className="pill-input"
                      style={{ flex: 1, minWidth: '52px', fontSize: '0.75rem', padding: '4px 6px' }}
                      title="Sample size (nᵢ)"
                    />
                    <input
                      type="number"
                      min="0"
                      value={row.count}
                      onChange={(e) => {
                        const cVal = Math.max(0, Number(e.target.value) || 0);
                        setURows((prev) => prev.map((r, i) => (i === idx ? { ...r, count: cVal } : r)));
                      }}
                      className="pill-input"
                      style={{ flex: 1, minWidth: '52px', fontSize: '0.75rem', padding: '4px 6px' }}
                      title="Defect count (cᵢ)"
                    />
                    {uRows.length > 3 && (
                      <button type="button" onClick={() => removeRow(idx)} className="row-del-btn" style={{ padding: '2px 6px', fontSize: '0.72rem' }}>
                        ✕
                      </button>
                    )}
                  </div>
                ))}

              {mode === 'C_CHART' &&
                cRows.map((row, idx) => (
                  <div key={row.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) =>
                        setCRows((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                      }
                      className="pill-input"
                      style={{ flex: 1, fontSize: '0.76rem', padding: '4px 6px' }}
                      aria-label={`Unit ${idx + 1} label`}
                    />
                    <input
                      type="number"
                      min="0"
                      value={row.count}
                      onChange={(e) => {
                        const cVal = Math.max(0, Number(e.target.value) || 0);
                        setCRows((prev) => prev.map((r, i) => (i === idx ? { ...r, count: cVal } : r)));
                      }}
                      className="pill-input"
                      style={{ width: '74px', fontSize: '0.76rem', padding: '4px 6px' }}
                      title="Defects count (c)"
                      aria-label={`${row.label} defect count`}
                    />
                    {cRows.length > 3 && (
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        className="row-del-btn"
                        style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                        title="Remove unit"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
            </div>
            {(mode === 'P_CHART' || mode === 'U_CHART') && (
              <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                Columns: Label · Sample Size (nᵢ) · {mode === 'P_CHART' ? 'Defectives (dᵢ)' : 'Defects (cᵢ)'}
              </div>
            )}
          </div>
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="SPC CONTROL CHARTS"
          moduleId="spc-chart"
          exportPrefix="spc_control_chart"
          viewBoxWidth={W}
          viewBoxHeight={H}
          statusBadge={statusBadge}
          statusVariant={statusVariant}
          metrics={metrics}
          legendItems={legendItems}
          tooltip={tooltip}
          configData={configData}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
        >
          {({ showGrid }) => renderSvg(showGrid)}
        </DiagramCanvas>
      }
    />
  );
};

export default SpcChartVisual;
