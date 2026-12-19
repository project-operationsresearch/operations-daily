import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { formatVizNumber } from '../../../services/visual/chartScaleUtils';

const REL_CYCLE = [0, 9, 3, 1];
const REL_META = {
  0: { symbol: '', label: 'None', color: 'var(--text-muted)' },
  1: { symbol: '△', label: 'Weak (1)', color: 'var(--viz-series-1)' },
  3: { symbol: '○', label: 'Medium (3)', color: 'var(--viz-series-2)' },
  9: { symbol: '●', label: 'Strong (9)', color: 'var(--viz-optimal)' },
};

const PRESETS = [
  {
    id: 'matrix_qfd_l',
    label: 'L-Matrix: QFD Customer vs. Process Specs',
    mode: 'MATRIX',
    matrixType: 'L',
    problem: 'Customer Requirements vs. Process Specs',
    rows: [
      { id: 'r1', label: 'Low Defect Rate', weight: 5 },
      { id: 'r2', label: 'Fast Lead Time', weight: 4 },
      { id: 'r3', label: 'Tight Tolerance', weight: 5 },
      { id: 'r4', label: 'Low Unit Cost', weight: 3 },
      { id: 'r5', label: 'Easy Maintenance', weight: 2 },
    ],
    cols: [
      { id: 'c1', label: 'SPC Monitoring' },
      { id: 'c2', label: 'SMED Setup' },
      { id: 'c3', label: 'CNC Calibration' },
      { id: 'c4', label: 'Auto Inspection' },
      { id: 'c5', label: 'Modular Tooling' },
    ],
    rightCols: [
      { id: 'rc1', label: 'Scrap Cost' },
      { id: 'rc2', label: 'Late Delivery' },
      { id: 'rc3', label: 'Rework Hours' },
    ],
    cells: {
      'r1-c1': 9, 'r1-c3': 3, 'r1-c4': 9,
      'r2-c2': 9, 'r2-c5': 3, 'r2-c4': 1,
      'r3-c1': 3, 'r3-c3': 9, 'r3-c4': 3,
      'r4-c2': 3, 'r4-c4': 3, 'r4-c5': 9,
      'r5-c2': 1, 'r5-c5': 9,
    },
    rightCells: {
      'r1-rc1': 9, 'r1-rc3': 9,
      'r2-rc2': 9,
      'r3-rc1': 9, 'r3-rc3': 3,
      'r4-rc1': 3, 'r4-rc3': 3,
      'r5-rc2': 3, 'r5-rc3': 1,
    },
    scaleMax: 10,
    criteria: [
      { id: 'cr1', label: 'Throughput Gain', weight: 30 },
      { id: 'cr2', label: 'Total Cost (ROI)', weight: 25 },
      { id: 'cr3', label: 'Safety & Ergonomics', weight: 20 },
      { id: 'cr4', label: 'WMS Integration', weight: 15 },
      { id: 'cr5', label: 'Vendor Support', weight: 10 },
    ],
    options: [
      { id: 'op1', label: 'Vendor A (AS/RS)', scores: { cr1: 9, cr2: 6, cr3: 9, cr4: 8, cr5: 7 } },
      { id: 'op2', label: 'Vendor B (AMR Fleet)', scores: { cr1: 8, cr2: 8, cr3: 8, cr4: 9, cr5: 8 } },
      { id: 'op3', label: 'Vendor C (Conveyor)', scores: { cr1: 7, cr2: 7, cr3: 6, cr4: 6, cr5: 7 } },
      { id: 'op4', label: 'Vendor D (Voice Pick)', scores: { cr1: 6, cr2: 9, cr3: 7, cr4: 7, cr5: 6 } },
    ],
  },
  {
    id: 'matrix_plant_t',
    label: 'T-Matrix: Process × Dept × Quality Risks',
    mode: 'MATRIX',
    matrixType: 'T',
    problem: 'Process Steps × Products × Risks (T-Matrix)',
    rows: [
      { id: 'r1', label: 'Stamping', weight: 4 },
      { id: 'r2', label: 'Welding', weight: 5 },
      { id: 'r3', label: 'Coating', weight: 3 },
      { id: 'r4', label: 'Final Assy', weight: 5 },
    ],
    cols: [
      { id: 'c1', label: 'Model X' },
      { id: 'c2', label: 'Model Y' },
      { id: 'c3', label: 'Model Z' },
    ],
    rightCols: [
      { id: 'rc1', label: 'Burr / Crack' },
      { id: 'rc2', label: 'Weld Spatter' },
      { id: 'rc3', label: 'Coating Peel' },
    ],
    cells: {
      'r1-c1': 9, 'r1-c2': 3, 'r1-c3': 1,
      'r2-c1': 9, 'r2-c2': 9, 'r2-c3': 3,
      'r3-c1': 3, 'r3-c2': 9, 'r3-c3': 9,
      'r4-c1': 9, 'r4-c2': 9, 'r4-c3': 9,
    },
    rightCells: {
      'r1-rc1': 9, 'r1-rc2': 1,
      'r2-rc1': 3, 'r2-rc2': 9,
      'r3-rc3': 9, 'r3-rc1': 1,
      'r4-rc2': 3, 'r4-rc3': 3,
    },
    scaleMax: 10,
    criteria: [
      { id: 'cr1', label: 'Throughput Gain', weight: 30 },
      { id: 'cr2', label: 'Total Cost (ROI)', weight: 25 },
      { id: 'cr3', label: 'Safety & Ergonomics', weight: 20 },
      { id: 'cr4', label: 'WMS Integration', weight: 15 },
      { id: 'cr5', label: 'Vendor Support', weight: 10 },
    ],
    options: [
      { id: 'op1', label: 'Vendor A (AS/RS)', scores: { cr1: 9, cr2: 6, cr3: 9, cr4: 8, cr5: 7 } },
      { id: 'op2', label: 'Vendor B (AMR Fleet)', scores: { cr1: 8, cr2: 8, cr3: 8, cr4: 9, cr5: 8 } },
      { id: 'op3', label: 'Vendor C (Conveyor)', scores: { cr1: 7, cr2: 7, cr3: 6, cr4: 6, cr5: 7 } },
      { id: 'op4', label: 'Vendor D (Voice Pick)', scores: { cr1: 6, cr2: 9, cr3: 7, cr4: 7, cr5: 6 } },
    ],
  },
  {
    id: 'prio_warehouse_vendor',
    label: 'Prioritization: Warehouse Automation Vendors',
    mode: 'PRIORITIZATION',
    matrixType: 'L',
    problem: 'Warehouse Automation Vendor Selection',
    rows: [
      { id: 'r1', label: 'Low Defect Rate', weight: 5 },
      { id: 'r2', label: 'Fast Lead Time', weight: 4 },
      { id: 'r3', label: 'Tight Tolerance', weight: 5 },
    ],
    cols: [
      { id: 'c1', label: 'SPC Monitoring' },
      { id: 'c2', label: 'SMED Setup' },
      { id: 'c3', label: 'CNC Calibration' },
    ],
    rightCols: [
      { id: 'rc1', label: 'Scrap Cost' },
      { id: 'rc2', label: 'Late Delivery' },
    ],
    cells: { 'r1-c1': 9, 'r2-c2': 9, 'r3-c3': 9 },
    rightCells: { 'r1-rc1': 9, 'r2-rc2': 9 },
    scaleMax: 10,
    criteria: [
      { id: 'cr1', label: 'Throughput Gain', weight: 30 },
      { id: 'cr2', label: 'Total Cost (ROI)', weight: 25 },
      { id: 'cr3', label: 'Safety & Ergonomics', weight: 20 },
      { id: 'cr4', label: 'WMS Integration', weight: 15 },
      { id: 'cr5', label: 'Vendor Support', weight: 10 },
    ],
    options: [
      { id: 'op1', label: 'Vendor A (AS/RS)', scores: { cr1: 9, cr2: 6, cr3: 9, cr4: 8, cr5: 7 } },
      { id: 'op2', label: 'Vendor B (AMR Fleet)', scores: { cr1: 8, cr2: 8, cr3: 8, cr4: 9, cr5: 8 } },
      { id: 'op3', label: 'Vendor C (Conveyor)', scores: { cr1: 7, cr2: 7, cr3: 6, cr4: 6, cr5: 7 } },
      { id: 'op4', label: 'Vendor D (Voice Pick)', scores: { cr1: 6, cr2: 9, cr3: 7, cr4: 7, cr5: 6 } },
    ],
  },
];

function cloneRows(list) {
  return (list || []).map((r, i) => ({
    id: String(r.id || `r_${i + 1}`),
    label: String(r.label || `Row ${i + 1}`),
    weight: Math.min(5, Math.max(1, Number(r.weight) || 1)),
  }));
}

function cloneCols(list, prefix = 'c') {
  return (list || []).map((c, i) => ({
    id: String(c.id || `${prefix}_${i + 1}`),
    label: String(c.label || `Col ${i + 1}`),
  }));
}

function cloneCriteria(list) {
  return (list || []).map((c, i) => ({
    id: String(c.id || `cr_${i + 1}`),
    label: String(c.label || `Criterion ${i + 1}`),
    weight: Math.max(0, Number(c.weight) || 0),
  }));
}

function cloneOptions(list) {
  return (list || []).map((o, i) => ({
    id: String(o.id || `op_${i + 1}`),
    label: String(o.label || `Option ${i + 1}`),
    scores: { ...(o.scores || {}) },
  }));
}

function truncateLabel(str, max = 14) {
  const s = String(str || '').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

const MatrixPrioritizationVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState(PRESETS[0].mode);
  const [matrixType, setMatrixType] = useState(PRESETS[0].matrixType);
  const [problem, setProblem] = useState(PRESETS[0].problem);
  const [rows, setRows] = useState(() => cloneRows(PRESETS[0].rows));
  const [cols, setCols] = useState(() => cloneCols(PRESETS[0].cols, 'c'));
  const [rightCols, setRightCols] = useState(() => cloneCols(PRESETS[0].rightCols, 'rc'));
  const [cells, setCells] = useState({ ...PRESETS[0].cells });
  const [rightCells, setRightCells] = useState({ ...PRESETS[0].rightCells });
  const [scaleMax, setScaleMax] = useState(PRESETS[0].scaleMax);
  const [criteria, setCriteria] = useState(() => cloneCriteria(PRESETS[0].criteria));
  const [options, setOptions] = useState(() => cloneOptions(PRESETS[0].options));
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setMatrixType(p.matrixType);
    setProblem(p.problem);
    setRows(cloneRows(p.rows));
    setCols(cloneCols(p.cols, 'c'));
    setRightCols(cloneCols(p.rightCols, 'rc'));
    setCells({ ...p.cells });
    setRightCells({ ...p.rightCells });
    setScaleMax(p.scaleMax);
    setCriteria(cloneCriteria(p.criteria));
    setOptions(cloneOptions(p.options));
    setTooltip(null);
    setImportError('');
  };

  const handleRandomize = () => {
    if (mode === 'MATRIX') {
      const next = {};
      for (let i = 0; i < rows.length; i++) {
        for (let j = 0; j < cols.length; j++) {
          const v = REL_CYCLE[Math.floor(Math.random() * REL_CYCLE.length)];
          if (v > 0) next[`${rows[i].id}-${cols[j].id}`] = v;
        }
      }
      setCells(next);
      if (matrixType === 'T') {
        const nextR = {};
        for (let i = 0; i < rows.length; i++) {
          for (let j = 0; j < rightCols.length; j++) {
            const v = REL_CYCLE[Math.floor(Math.random() * REL_CYCLE.length)];
            if (v > 0) nextR[`${rows[i].id}-${rightCols[j].id}`] = v;
          }
        }
        setRightCells(nextR);
      }
    } else {
      setOptions((prev) =>
        prev.map((op) => {
          const sc = {};
          for (let i = 0; i < criteria.length; i++) {
            sc[criteria[i].id] = Math.floor(Math.random() * scaleMax) + 1;
          }
          return { ...op, scores: sc };
        })
      );
    }
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    setTooltip(null);
    const cfg = imported?.kind === 'VISUAL_CONFIG' ? imported.config : imported?.payload;
    if (!cfg || (!Array.isArray(cfg.rows) && !Array.isArray(cfg.criteria))) {
      setImportError('JSON file does not contain valid Matrix / Prioritization data.');
      return;
    }
    if (cfg.mode === 'MATRIX' || cfg.mode === 'PRIORITIZATION') setMode(cfg.mode);
    if (cfg.matrixType === 'L' || cfg.matrixType === 'T') setMatrixType(cfg.matrixType);
    if (typeof cfg.problem === 'string' && cfg.problem.trim()) setProblem(cfg.problem);
    if (Array.isArray(cfg.rows) && cfg.rows.length >= 2) setRows(cloneRows(cfg.rows));
    if (Array.isArray(cfg.cols) && cfg.cols.length >= 2) setCols(cloneCols(cfg.cols, 'c'));
    if (Array.isArray(cfg.rightCols) && cfg.rightCols.length >= 2) setRightCols(cloneCols(cfg.rightCols, 'rc'));
    if (cfg.cells && typeof cfg.cells === 'object') setCells({ ...cfg.cells });
    if (cfg.rightCells && typeof cfg.rightCells === 'object') setRightCells({ ...cfg.rightCells });
    if (cfg.scaleMax === 5 || cfg.scaleMax === 10) setScaleMax(cfg.scaleMax);
    if (Array.isArray(cfg.criteria) && cfg.criteria.length >= 2) setCriteria(cloneCriteria(cfg.criteria));
    if (Array.isArray(cfg.options) && cfg.options.length >= 2) setOptions(cloneOptions(cfg.options));
  };

  const cycleCell = (rowId, colId, isRight = false) => {
    const key = `${rowId}-${colId}`;
    const setter = isRight ? setRightCells : setCells;
    setter((prev) => {
      const cur = Number(prev[key]) || 0;
      const idx = REL_CYCLE.indexOf(cur);
      const nextVal = REL_CYCLE[(idx + 1) % REL_CYCLE.length];
      const copy = { ...prev };
      if (nextVal === 0) delete copy[key];
      else copy[key] = nextVal;
      return copy;
    });
  };

  // Matrix computations
  const matrixStats = useMemo(() => {
    const rowTotals = {};
    const leftColTotals = {};
    const rightColTotals = {};

    for (let j = 0; j < cols.length; j++) leftColTotals[cols[j].id] = 0;
    for (let j = 0; j < rightCols.length; j++) rightColTotals[rightCols[j].id] = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      let relSum = 0;
      for (let j = 0; j < cols.length; j++) {
        const v = Number(cells[`${r.id}-${cols[j].id}`]) || 0;
        relSum += v;
        leftColTotals[cols[j].id] += r.weight * v;
      }
      if (matrixType === 'T') {
        for (let j = 0; j < rightCols.length; j++) {
          const v = Number(rightCells[`${r.id}-${rightCols[j].id}`]) || 0;
          relSum += v;
          rightColTotals[rightCols[j].id] += r.weight * v;
        }
      }
      rowTotals[r.id] = r.weight * relSum;
    }

    let topColLabel = '—';
    let topColScore = 0;
    for (let j = 0; j < cols.length; j++) {
      const s = leftColTotals[cols[j].id];
      if (s > topColScore) {
        topColScore = s;
        topColLabel = cols[j].label;
      }
    }
    let topRightScore = 0;
    if (matrixType === 'T') {
      for (let j = 0; j < rightCols.length; j++) {
        const s = rightColTotals[rightCols[j].id];
        if (s > topRightScore) topRightScore = s;
      }
    }

    return { rowTotals, leftColTotals, rightColTotals, topColLabel, topColScore, topRightScore };
  }, [rows, cols, rightCols, cells, rightCells, matrixType]);

  // Prioritization computations
  const prioStats = useMemo(() => {
    let rawWeightSum = 0;
    for (let i = 0; i < criteria.length; i++) {
      rawWeightSum += Math.max(0, Number(criteria[i].weight) || 0);
    }
    const normCriteria = criteria.map((c) => {
      const w = Math.max(0, Number(c.weight) || 0);
      const norm = rawWeightSum > 0 ? w / rawWeightSum : 1 / Math.max(1, criteria.length);
      return { ...c, rawWeight: w, normWeight: norm, pct: norm * 100 };
    });

    const scored = options.map((op) => {
      let total = 0;
      const clamped = {};
      for (let i = 0; i < normCriteria.length; i++) {
        const cr = normCriteria[i];
        const raw = Number(op.scores?.[cr.id]);
        const s = Number.isFinite(raw) ? Math.min(scaleMax, Math.max(1, raw)) : 1;
        clamped[cr.id] = s;
        total += cr.normWeight * s;
      }
      return { ...op, scores: clamped, total };
    });

    const ranked = [...scored].sort((a, b) => b.total - a.total);
    const rankMap = {};
    for (let i = 0; i < ranked.length; i++) {
      rankMap[ranked[i].id] = i + 1;
    }

    return {
      rawWeightSum,
      normCriteria,
      scored,
      ranked,
      rankMap,
      winner: ranked[0] || null,
    };
  }, [criteria, options, scaleMax]);

  const handleScaleChange = (newScale) => {
    if (newScale === scaleMax) return;
    const ratio = newScale / scaleMax;
    setScaleMax(newScale);
    setOptions((prev) =>
      prev.map((op) => {
        const nextScores = {};
        for (let i = 0; i < criteria.length; i++) {
          const cid = criteria[i].id;
          const v = Number(op.scores?.[cid]) || 1;
          nextScores[cid] = Math.min(newScale, Math.max(1, Math.round(v * ratio)));
        }
        return { ...op, scores: nextScores };
      })
    );
  };

  // Matrix SVG
  const matrixDims = useMemo(() => {
    const cellW = 76;
    const cellH = 48;
    const rowLabelW = 160;
    const headerH = 74;
    const totalColW = 78;
    const topY = 74;
    const W =
      matrixType === 'T'
        ? Math.max(920, cols.length * cellW + rowLabelW + rightCols.length * cellW + 96)
        : Math.max(820, rowLabelW + cols.length * cellW + totalColW + 96);
    const H = Math.max(440, topY + headerH + rows.length * cellH + 84);
    return { W, H, cellW, cellH, rowLabelW, headerH, totalColW, topY };
  }, [rows.length, cols.length, rightCols.length, matrixType]);

  const renderMatrixSvg = (showGrid) => {
    const { W, H, cellW, cellH, rowLabelW, headerH, totalColW, topY } = matrixDims;

    if (matrixType === 'T') {
      const totalGridW = cols.length * cellW + rowLabelW + rightCols.length * cellW;
      const startX = (W - totalGridW) / 2;
      const leftGridX = startX;
      const centerX = leftGridX + cols.length * cellW;
      const rightGridX = centerX + rowLabelW;
      const bodyY = topY + headerH;

      return (
        <g>
          {showGrid && (
            <g opacity="0.16">
              {Array.from({ length: Math.ceil(W / 40) }).map((_, i) => (
                <line key={`mgx-${i}`} x1={i * 40} y1="0" x2={i * 40} y2={H} stroke="var(--viz-grid-major)" strokeWidth="1" />
              ))}
            </g>
          )}
          <text x={W / 2} y="32" fill="var(--text-main)" fontFamily="Orbitron, monospace" fontSize="15.5" fontWeight="800" textAnchor="middle">
            {problem.toUpperCase()}
          </text>
          <text x={W / 2} y="50" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
            T-MATRIX · CLICK ANY CELL TO CYCLE (NONE → ● 9 → ○ 3 → △ 1)
          </text>

          {/* Left column headers */}
          {cols.map((c, j) => (
            <g key={c.id}>
              <rect x={leftGridX + j * cellW} y={topY} width={cellW} height={headerH} fill="var(--viz-node-bg)" stroke="var(--border-subtle)" />
              <text x={leftGridX + j * cellW + cellW / 2} y={topY + headerH / 2 + 4} fill="var(--viz-series-2)" fontSize="10.5" fontWeight="800" textAnchor="middle">
                {truncateLabel(c.label, 11)}
              </text>
            </g>
          ))}
          {/* Center header */}
          <rect x={centerX} y={topY} width={rowLabelW} height={headerH} fill="var(--viz-surface)" stroke="var(--viz-optimal)" strokeWidth="1.6" />
          <text x={centerX + rowLabelW / 2} y={topY + headerH / 2 - 4} fill="var(--viz-optimal)" fontSize="11" fontWeight="800" textAnchor="middle">
            CENTER FACTORS
          </text>
          <text x={centerX + rowLabelW / 2} y={topY + headerH / 2 + 12} fill="var(--text-muted)" fontSize="9.5" textAnchor="middle">
            (Weight 1–5)
          </text>
          {/* Right column headers */}
          {rightCols.map((c, j) => (
            <g key={c.id}>
              <rect x={rightGridX + j * cellW} y={topY} width={cellW} height={headerH} fill="var(--viz-node-bg)" stroke="var(--border-subtle)" />
              <text x={rightGridX + j * cellW + cellW / 2} y={topY + headerH / 2 + 4} fill="var(--viz-series-5)" fontSize="10.5" fontWeight="800" textAnchor="middle">
                {truncateLabel(c.label, 11)}
              </text>
            </g>
          ))}

          {/* Rows */}
          {rows.map((r, i) => {
            const ry = bodyY + i * cellH;
            return (
              <g key={r.id}>
                {cols.map((c, j) => {
                  const val = Number(cells[`${r.id}-${c.id}`]) || 0;
                  const meta = REL_META[val] || REL_META[0];
                  return (
                    <g
                      key={`L-${r.id}-${c.id}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => cycleCell(r.id, c.id, false)}
                      onMouseMove={(e) =>
                        setTooltip({
                          x: e.clientX,
                          y: e.clientY,
                          title: `${r.label} × ${c.label}`,
                          lines: [`Relationship: ${meta.label}`, `Weighted Contribution: ${r.weight * val}`, 'Click to cycle strength'],
                        })
                      }
                      onMouseLeave={() => setTooltip(null)}
                    >
                      <rect x={leftGridX + j * cellW} y={ry} width={cellW} height={cellH} fill="var(--viz-bg)" stroke="var(--border-subtle)" />
                      <text x={leftGridX + j * cellW + cellW / 2} y={ry + cellH / 2 + 7} fill={meta.color} fontSize="20" fontWeight="800" textAnchor="middle">
                        {meta.symbol}
                      </text>
                    </g>
                  );
                })}

                <rect x={centerX} y={ry} width={rowLabelW} height={cellH} fill="var(--viz-node-bg)" stroke="var(--border-subtle)" />
                <text x={centerX + rowLabelW / 2} y={ry + 21} fill="var(--text-main)" fontSize="11" fontWeight="800" textAnchor="middle">
                  {truncateLabel(r.label, 20)}
                </text>
                <text x={centerX + rowLabelW / 2} y={ry + 36} fill="var(--text-muted)" fontSize="9.5" textAnchor="middle">
                  W={r.weight} · Tot={matrixStats.rowTotals[r.id]}
                </text>

                {rightCols.map((c, j) => {
                  const val = Number(rightCells[`${r.id}-${c.id}`]) || 0;
                  const meta = REL_META[val] || REL_META[0];
                  return (
                    <g
                      key={`R-${r.id}-${c.id}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => cycleCell(r.id, c.id, true)}
                      onMouseMove={(e) =>
                        setTooltip({
                          x: e.clientX,
                          y: e.clientY,
                          title: `${r.label} × ${c.label}`,
                          lines: [`Relationship: ${meta.label}`, `Weighted Contribution: ${r.weight * val}`, 'Click to cycle strength'],
                        })
                      }
                      onMouseLeave={() => setTooltip(null)}
                    >
                      <rect x={rightGridX + j * cellW} y={ry} width={cellW} height={cellH} fill="var(--viz-bg)" stroke="var(--border-subtle)" />
                      <text x={rightGridX + j * cellW + cellW / 2} y={ry + cellH / 2 + 7} fill={meta.color} fontSize="20" fontWeight="800" textAnchor="middle">
                        {meta.symbol}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Column Importance Footer */}
          {cols.map((c, j) => {
            const score = matrixStats.leftColTotals[c.id];
            const isTop = score > 0 && score === matrixStats.topColScore;
            return (
              <g key={`lf-${c.id}`}>
                <rect x={leftGridX + j * cellW} y={bodyY + rows.length * cellH} width={cellW} height="38" fill="var(--viz-surface)" stroke={isTop ? 'var(--viz-optimal)' : 'var(--border-subtle)'} strokeWidth={isTop ? '2' : '1'} />
                <text x={leftGridX + j * cellW + cellW / 2} y={bodyY + rows.length * cellH + 23} fill={isTop ? 'var(--viz-optimal)' : 'var(--text-main)'} fontSize="12" fontWeight="800" textAnchor="middle">
                  {score}
                </text>
              </g>
            );
          })}
          <rect x={centerX} y={bodyY + rows.length * cellH} width={rowLabelW} height="38" fill="var(--viz-surface)" stroke="var(--border-subtle)" />
          <text x={centerX + rowLabelW / 2} y={bodyY + rows.length * cellH + 23} fill="var(--text-dim)" fontSize="10" fontWeight="800" textAnchor="middle">
            WEIGHTED TOTAL
          </text>
          {rightCols.map((c, j) => {
            const score = matrixStats.rightColTotals[c.id];
            const isTop = score > 0 && score === matrixStats.topRightScore;
            return (
              <g key={`rf-${c.id}`}>
                <rect x={rightGridX + j * cellW} y={bodyY + rows.length * cellH} width={cellW} height="38" fill="var(--viz-surface)" stroke={isTop ? 'var(--viz-optimal)' : 'var(--border-subtle)'} strokeWidth={isTop ? '2' : '1'} />
                <text x={rightGridX + j * cellW + cellW / 2} y={bodyY + rows.length * cellH + 23} fill={isTop ? 'var(--viz-optimal)' : 'var(--text-main)'} fontSize="12" fontWeight="800" textAnchor="middle">
                  {score}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    // L-Matrix layout
    const totalGridW = rowLabelW + cols.length * cellW + totalColW;
    const startX = (W - totalGridW) / 2;
    const bodyY = topY + headerH;

    return (
      <g>
        {showGrid && (
          <g opacity="0.16">
            {Array.from({ length: Math.ceil(W / 40) }).map((_, i) => (
              <line key={`lgx-${i}`} x1={i * 40} y1="0" x2={i * 40} y2={H} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}
          </g>
        )}
        <text x={W / 2} y="32" fill="var(--text-main)" fontFamily="Orbitron, monospace" fontSize="15.5" fontWeight="800" textAnchor="middle">
          {problem.toUpperCase()}
        </text>
        <text x={W / 2} y="50" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
          L-MATRIX · CLICK ANY CELL TO CYCLE (NONE → ● 9 → ○ 3 → △ 1)
        </text>

        {/* Corner header */}
        <rect x={startX} y={topY} width={rowLabelW} height={headerH} fill="var(--viz-surface)" stroke="var(--border-subtle)" />
        <text x={startX + rowLabelW / 2} y={topY + headerH / 2 - 4} fill="var(--text-dim)" fontSize="10.5" fontWeight="800" textAnchor="middle">
          REQUIREMENT
        </text>
        <text x={startX + rowLabelW / 2} y={topY + headerH / 2 + 12} fill="var(--text-muted)" fontSize="9.5" textAnchor="middle">
          (Weight 1–5)
        </text>

        {cols.map((c, j) => (
          <g key={c.id}>
            <rect x={startX + rowLabelW + j * cellW} y={topY} width={cellW} height={headerH} fill="var(--viz-node-bg)" stroke="var(--border-subtle)" />
            <text x={startX + rowLabelW + j * cellW + cellW / 2} y={topY + headerH / 2 + 4} fill="var(--viz-series-2)" fontSize="10.2" fontWeight="800" textAnchor="middle">
              {truncateLabel(c.label, 11)}
            </text>
          </g>
        ))}

        <rect x={startX + rowLabelW + cols.length * cellW} y={topY} width={totalColW} height={headerH} fill="var(--viz-surface)" stroke="var(--border-subtle)" />
        <text x={startX + rowLabelW + cols.length * cellW + totalColW / 2} y={topY + headerH / 2 + 4} fill="var(--viz-optimal)" fontSize="10.2" fontWeight="800" textAnchor="middle">
          ROW TOT
        </text>

        {/* Rows */}
        {rows.map((r, i) => {
          const ry = bodyY + i * cellH;
          return (
            <g key={r.id}>
              <rect x={startX} y={ry} width={rowLabelW} height={cellH} fill="var(--viz-node-bg)" stroke="var(--border-subtle)" />
              <text x={startX + 10} y={ry + 21} fill="var(--text-main)" fontSize="11" fontWeight="800">
                {truncateLabel(r.label, 20)}
              </text>
              <text x={startX + 10} y={ry + 36} fill="var(--text-muted)" fontSize="9.5">
                Weight: {r.weight}
              </text>

              {cols.map((c, j) => {
                const val = Number(cells[`${r.id}-${c.id}`]) || 0;
                const meta = REL_META[val] || REL_META[0];
                return (
                  <g
                    key={`cell-${r.id}-${c.id}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => cycleCell(r.id, c.id, false)}
                    onMouseMove={(e) =>
                      setTooltip({
                        x: e.clientX,
                        y: e.clientY,
                        title: `${r.label} × ${c.label}`,
                        lines: [`Strength: ${meta.label}`, `Weighted Contribution: ${r.weight * val}`, 'Click cell to cycle'],
                      })
                    }
                    onMouseLeave={() => setTooltip(null)}
                  >
                    <rect x={startX + rowLabelW + j * cellW} y={ry} width={cellW} height={cellH} fill="var(--viz-bg)" stroke="var(--border-subtle)" />
                    <text x={startX + rowLabelW + j * cellW + cellW / 2} y={ry + cellH / 2 + 7} fill={meta.color} fontSize="21" fontWeight="800" textAnchor="middle">
                      {meta.symbol}
                    </text>
                  </g>
                );
              })}

              <rect x={startX + rowLabelW + cols.length * cellW} y={ry} width={totalColW} height={cellH} fill="var(--viz-surface)" stroke="var(--border-subtle)" />
              <text x={startX + rowLabelW + cols.length * cellW + totalColW / 2} y={ry + cellH / 2 + 4} fill="var(--text-main)" fontSize="12" fontWeight="800" textAnchor="middle">
                {matrixStats.rowTotals[r.id]}
              </text>
            </g>
          );
        })}

        {/* Column Importance Row */}
        <rect x={startX} y={bodyY + rows.length * cellH} width={rowLabelW} height="40" fill="var(--viz-surface)" stroke="var(--border-subtle)" />
        <text x={startX + rowLabelW / 2} y={bodyY + rows.length * cellH + 24} fill="var(--viz-optimal)" fontSize="10.2" fontWeight="800" textAnchor="middle">
          COL IMPORTANCE
        </text>
        {cols.map((c, j) => {
          const score = matrixStats.leftColTotals[c.id];
          const isTop = score > 0 && score === matrixStats.topColScore;
          return (
            <g key={`cf-${c.id}`}>
              <rect
                x={startX + rowLabelW + j * cellW}
                y={bodyY + rows.length * cellH}
                width={cellW}
                height="40"
                fill="var(--viz-surface)"
                stroke={isTop ? 'var(--viz-optimal)' : 'var(--border-subtle)'}
                strokeWidth={isTop ? '2.2' : '1'}
              />
              <text
                x={startX + rowLabelW + j * cellW + cellW / 2}
                y={bodyY + rows.length * cellH + 25}
                fill={isTop ? 'var(--viz-optimal)' : 'var(--text-main)'}
                fontSize="12.5"
                fontWeight="800"
                textAnchor="middle"
              >
                {score}
              </text>
            </g>
          );
        })}
        <rect x={startX + rowLabelW + cols.length * cellW} y={bodyY + rows.length * cellH} width={totalColW} height="40" fill="var(--viz-surface)" stroke="var(--border-subtle)" />
        <text x={startX + rowLabelW + cols.length * cellW + totalColW / 2} y={bodyY + rows.length * cellH + 24} fill="var(--text-muted)" fontSize="10" fontWeight="800" textAnchor="middle">
          Σ
        </text>
      </g>
    );
  };

  // Prioritization SVG
  const prioDims = useMemo(() => {
    const optLabelW = 165;
    const critW = 92;
    const totalW = 86;
    const rankW = 60;
    const rowH = 38;
    const headerH = 52;
    const topY = 70;
    const tableW = optLabelW + criteria.length * critW + totalW + rankW;
    const W = Math.max(900, tableW + 80);
    const tableBottom = topY + headerH + options.length * rowH;
    const barTop = tableBottom + 54;
    const H = Math.max(520, barTop + options.length * 36 + 38);
    return { W, H, optLabelW, critW, totalW, rankW, rowH, headerH, topY, tableW, tableBottom, barTop };
  }, [criteria.length, options.length]);

  const renderPrioritizationSvg = (showGrid) => {
    const { W, H, optLabelW, critW, totalW, rankW, rowH, headerH, topY, tableW, barTop } = prioDims;
    const startX = (W - tableW) / 2;
    const barLabelW = 175;
    const barMaxW = Math.min(540, W - barLabelW - 140);
    const barStartX = (W - (barLabelW + barMaxW + 76)) / 2 + barLabelW;

    return (
      <g>
        {showGrid && (
          <g opacity="0.14">
            {Array.from({ length: Math.ceil(W / 40) }).map((_, i) => (
              <line key={`pgx-${i}`} x1={i * 40} y1="0" x2={i * 40} y2={H} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}
          </g>
        )}
        <text x={W / 2} y="32" fill="var(--text-main)" fontFamily="Orbitron, monospace" fontSize="15.5" fontWeight="800" textAnchor="middle">
          {problem.toUpperCase()}
        </text>
        <text x={W / 2} y="50" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
          WEIGHTED PRIORITIZATION MATRIX · SCALE 1–{scaleMax} · AUTO-NORMALIZED TO 100%
        </text>

        {/* Table Header */}
        <rect x={startX} y={topY} width={optLabelW} height={headerH} fill="var(--viz-surface)" stroke="var(--border-subtle)" />
        <text x={startX + 12} y={topY + 31} fill="var(--text-dim)" fontSize="10.5" fontWeight="800">
          ALTERNATIVE
        </text>

        {prioStats.normCriteria.map((cr, j) => (
          <g key={cr.id}>
            <rect x={startX + optLabelW + j * critW} y={topY} width={critW} height={headerH} fill="var(--viz-node-bg)" stroke="var(--border-subtle)" />
            <text x={startX + optLabelW + j * critW + critW / 2} y={topY + 21} fill="var(--text-main)" fontSize="10" fontWeight="800" textAnchor="middle">
              {truncateLabel(cr.label, 12)}
            </text>
            <text x={startX + optLabelW + j * critW + critW / 2} y={topY + 39} fill="var(--viz-series-2)" fontSize="10" fontWeight="800" textAnchor="middle">
              {cr.pct.toFixed(1)}%
            </text>
          </g>
        ))}

        <rect x={startX + optLabelW + criteria.length * critW} y={topY} width={totalW} height={headerH} fill="var(--viz-surface)" stroke="var(--border-subtle)" />
        <text x={startX + optLabelW + criteria.length * critW + totalW / 2} y={topY + 31} fill="var(--viz-optimal)" fontSize="10.5" fontWeight="800" textAnchor="middle">
          TOTAL
        </text>

        <rect x={startX + optLabelW + criteria.length * critW + totalW} y={topY} width={rankW} height={headerH} fill="var(--viz-surface)" stroke="var(--border-subtle)" />
        <text x={startX + optLabelW + criteria.length * critW + totalW + rankW / 2} y={topY + 31} fill="var(--viz-optimal)" fontSize="10.5" fontWeight="800" textAnchor="middle">
          RANK
        </text>

        {/* Table Body */}
        {prioStats.scored.map((op, i) => {
          const ry = topY + headerH + i * rowH;
          const rank = prioStats.rankMap[op.id];
          const isWin = rank === 1;
          return (
            <g key={op.id}>
              <rect
                x={startX}
                y={ry}
                width={optLabelW}
                height={rowH}
                fill="var(--viz-node-bg)"
                stroke={isWin ? 'var(--viz-optimal)' : 'var(--border-subtle)'}
                strokeWidth={isWin ? '1.8' : '1'}
              />
              <text x={startX + 12} y={ry + 23} fill={isWin ? 'var(--viz-optimal)' : 'var(--text-main)'} fontSize="11" fontWeight="800">
                {truncateLabel(op.label, 21)}
              </text>

              {prioStats.normCriteria.map((cr, j) => {
                const s = op.scores[cr.id];
                const contrib = cr.normWeight * s;
                return (
                  <g
                    key={`sc-${op.id}-${cr.id}`}
                    onMouseMove={(e) =>
                      setTooltip({
                        x: e.clientX,
                        y: e.clientY,
                        title: `${op.label} · ${cr.label}`,
                        lines: [
                          `Raw Score: ${s} / ${scaleMax}`,
                          `Normalized Weight: ${cr.pct.toFixed(1)}%`,
                          `Weighted Contribution: ${formatVizNumber(contrib, formatConfig)}`,
                        ],
                      })
                    }
                    onMouseLeave={() => setTooltip(null)}
                  >
                    <rect x={startX + optLabelW + j * critW} y={ry} width={critW} height={rowH} fill="var(--viz-bg)" stroke="var(--border-subtle)" />
                    <text x={startX + optLabelW + j * critW + critW / 2} y={ry + 23} fill="var(--text-main)" fontSize="11.5" fontWeight="700" textAnchor="middle">
                      {s}
                    </text>
                  </g>
                );
              })}

              <rect x={startX + optLabelW + criteria.length * critW} y={ry} width={totalW} height={rowH} fill="var(--viz-surface)" stroke={isWin ? 'var(--viz-optimal)' : 'var(--border-subtle)'} strokeWidth={isWin ? '1.8' : '1'} />
              <text x={startX + optLabelW + criteria.length * critW + totalW / 2} y={ry + 23} fill={isWin ? 'var(--viz-optimal)' : 'var(--text-main)'} fontSize="12" fontWeight="800" textAnchor="middle">
                {op.total.toFixed(2)}
              </text>

              <rect x={startX + optLabelW + criteria.length * critW + totalW} y={ry} width={rankW} height={rowH} fill="var(--viz-surface)" stroke={isWin ? 'var(--viz-optimal)' : 'var(--border-subtle)'} strokeWidth={isWin ? '1.8' : '1'} />
              <text x={startX + optLabelW + criteria.length * critW + totalW + rankW / 2} y={ry + 23} fill={isWin ? 'var(--viz-optimal)' : 'var(--viz-series-2)'} fontSize="12" fontWeight="800" textAnchor="middle">
                #{rank}
              </text>
            </g>
          );
        })}

        {/* Ranked Horizontal Bar Comparison */}
        <text x={W / 2} y={barTop - 16} fill="var(--text-dim)" fontFamily="Orbitron, monospace" fontSize="12" fontWeight="800" textAnchor="middle" letterSpacing="1">
          RANKED SCORE COMPARISON
        </text>
        {prioStats.ranked.map((op, i) => {
          const by = barTop + i * 36;
          const bw = Math.max(8, (op.total / scaleMax) * barMaxW);
          const isWin = i === 0;
          const color = isWin ? 'var(--viz-optimal)' : 'var(--viz-series-2)';
          return (
            <g
              key={`bar-${op.id}`}
              style={{ cursor: 'pointer' }}
              onMouseMove={(e) =>
                setTooltip({
                  x: e.clientX,
                  y: e.clientY,
                  title: `#${i + 1} ${op.label}`,
                  lines: [`Weighted Score: ${op.total.toFixed(2)} / ${scaleMax}`, `Score Ratio: ${((op.total / scaleMax) * 100).toFixed(1)}%`],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <text x={barStartX - 12} y={by + 18} fill={isWin ? 'var(--viz-optimal)' : 'var(--text-main)'} fontSize="11.2" fontWeight="800" textAnchor="end">
                #{i + 1}  {truncateLabel(op.label, 20)}
              </text>
              <rect x={barStartX} y={by + 3} width={barMaxW} height="22" rx="5" fill="var(--viz-surface)" stroke="var(--border-subtle)" />
              <rect x={barStartX} y={by + 3} width={bw} height="22" rx="5" fill={color} fillOpacity={isWin ? '0.88' : '0.68'} stroke={color} strokeWidth="1.2" />
              <text x={barStartX + barMaxW + 12} y={by + 18} fill={color} fontSize="11.5" fontWeight="800">
                {op.total.toFixed(2)} / {scaleMax}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  const metrics =
    mode === 'MATRIX'
      ? [
          { label: 'MATRIX', value: `${matrixType}-MATRIX` },
          { label: 'ROWS', value: `${rows.length}` },
          { label: 'TOP COLUMN', value: `${matrixStats.topColLabel} (${matrixStats.topColScore})`, highlight: true },
        ]
      : [
          { label: 'CRITERIA', value: `${criteria.length}` },
          { label: 'OPTIONS', value: `${options.length}` },
          { label: 'WEIGHT SUM', value: `${prioStats.rawWeightSum.toFixed(0)} → 100%` },
          ...(prioStats.winner
            ? [{ label: 'TOP RANK #1', value: `${prioStats.winner.label} (${prioStats.winner.total.toFixed(2)})`, highlight: true }]
            : []),
        ];

  const legendItems =
    mode === 'MATRIX'
      ? [
          { label: 'Strong ● (9)', color: 'var(--viz-optimal)', circle: true },
          { label: 'Medium ○ (3)', color: 'var(--viz-series-2)', circle: true },
          { label: 'Weak △ (1)', color: 'var(--viz-series-1)' },
        ]
      : [
          { label: 'Rank #1 Top Choice', color: 'var(--viz-optimal)' },
          { label: 'Other Alternatives', color: 'var(--viz-series-2)' },
        ];

  const configData = {
    mode,
    problem,
    matrixType,
    rows,
    cols,
    rightCols,
    cells,
    rightCells,
    scaleMax,
    criteria,
    options,
  };

  return (
    <VisualEditorLayout
      controlsTitle="MATRIX & PRIORITIZATION"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      errorMsg={importError}
      controlsContent={
        <>
          <div className="visual-control-group">
            <span className="visual-control-label">DIAGRAM MODE</span>
            <div className="visual-action-row" style={{ gap: '6px' }}>
              <button
                type="button"
                className={`pill-button ${mode === 'MATRIX' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('MATRIX');
                  setTooltip(null);
                }}
                style={{ flex: 1, fontSize: '0.72rem', padding: '5px 8px' }}
              >
                MATRIX
              </button>
              <button
                type="button"
                className={`pill-button ${mode === 'PRIORITIZATION' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('PRIORITIZATION');
                  setTooltip(null);
                }}
                style={{ flex: 1, fontSize: '0.72rem', padding: '5px 8px' }}
              >
                PRIORITIZATION
              </button>
            </div>

            {mode === 'MATRIX' ? (
              <div className="visual-action-row" style={{ gap: '6px', marginTop: '6px' }}>
                <button
                  type="button"
                  className={`pill-button ${matrixType === 'L' ? 'is-active' : ''}`}
                  onClick={() => setMatrixType('L')}
                  style={{ flex: 1, fontSize: '0.72rem', padding: '4px 8px' }}
                >
                  L-MATRIX
                </button>
                <button
                  type="button"
                  className={`pill-button ${matrixType === 'T' ? 'is-active' : ''}`}
                  onClick={() => setMatrixType('T')}
                  style={{ flex: 1, fontSize: '0.72rem', padding: '4px 8px' }}
                >
                  T-MATRIX
                </button>
              </div>
            ) : (
              <div className="visual-action-row" style={{ gap: '6px', marginTop: '6px' }}>
                <button
                  type="button"
                  className={`pill-button ${scaleMax === 5 ? 'is-active' : ''}`}
                  onClick={() => handleScaleChange(5)}
                  style={{ flex: 1, fontSize: '0.72rem', padding: '4px 8px' }}
                >
                  SCALE 1–5
                </button>
                <button
                  type="button"
                  className={`pill-button ${scaleMax === 10 ? 'is-active' : ''}`}
                  onClick={() => handleScaleChange(10)}
                  style={{ flex: 1, fontSize: '0.72rem', padding: '4px 8px' }}
                >
                  SCALE 1–10
                </button>
              </div>
            )}

            <label className="visual-control-label" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px', marginTop: '6px' }}>
              <span>TITLE</span>
              <input type="text" value={problem} onChange={(e) => setProblem(e.target.value)} className="pill-input" style={{ width: '100%' }} />
            </label>
          </div>

          {mode === 'MATRIX' ? (
            <>
              <div className="visual-control-group">
                <div className="visual-control-label">
                  <span>ROWS ({rows.length}/8)</span>
                  {rows.length < 8 && (
                    <button
                      type="button"
                      onClick={() => setRows((prev) => [...prev, { id: `r_${Date.now()}`, label: `Row ${prev.length + 1}`, weight: 3 }])}
                      className="pill-button"
                      style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                    >
                      + ROW
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '140px', overflowY: 'auto' }}>
                  {rows.map((r, idx) => (
                    <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <input
                        type="text"
                        value={r.label}
                        onChange={(e) => setRows((prev) => prev.map((it) => (it.id === r.id ? { ...it, label: e.target.value } : it)))}
                        className="pill-input"
                        style={{ flex: 1, minWidth: '70px', fontSize: '0.74rem', padding: '3px 6px' }}
                        aria-label={`Row ${idx + 1} label`}
                      />
                      <input
                        type="number"
                        min="1"
                        max="5"
                        value={r.weight}
                        onChange={(e) => {
                          const w = Math.min(5, Math.max(1, Number(e.target.value) || 1));
                          setRows((prev) => prev.map((it) => (it.id === r.id ? { ...it, weight: w } : it)));
                        }}
                        className="pill-input"
                        style={{ width: '44px', fontSize: '0.74rem', padding: '3px', textAlign: 'center' }}
                        title="Row Weight (1-5)"
                      />
                      {rows.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((it) => it.id !== r.id))}
                          className="row-del-btn"
                          style={{ padding: '2px 5px', fontSize: '0.68rem' }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="visual-control-group">
                <div className="visual-control-label">
                  <span>{matrixType === 'T' ? 'LEFT COLUMNS' : 'COLUMNS'} ({cols.length}/7)</span>
                  {cols.length < 7 && (
                    <button
                      type="button"
                      onClick={() => setCols((prev) => [...prev, { id: `c_${Date.now()}`, label: `Col ${prev.length + 1}` }])}
                      className="pill-button"
                      style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                    >
                      + COL
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '120px', overflowY: 'auto' }}>
                  {cols.map((c) => (
                    <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <input
                        type="text"
                        value={c.label}
                        onChange={(e) => setCols((prev) => prev.map((it) => (it.id === c.id ? { ...it, label: e.target.value } : it)))}
                        className="pill-input"
                        style={{ flex: 1, minWidth: '70px', fontSize: '0.74rem', padding: '3px 6px' }}
                      />
                      {cols.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setCols((prev) => prev.filter((it) => it.id !== c.id))}
                          className="row-del-btn"
                          style={{ padding: '2px 5px', fontSize: '0.68rem' }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {matrixType === 'T' && (
                <div className="visual-control-group">
                  <div className="visual-control-label">
                    <span>RIGHT COLUMNS ({rightCols.length}/5)</span>
                    {rightCols.length < 5 && (
                      <button
                        type="button"
                        onClick={() => setRightCols((prev) => [...prev, { id: `rc_${Date.now()}`, label: `Risk ${prev.length + 1}` }])}
                        className="pill-button"
                        style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                      >
                        + COL
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '110px', overflowY: 'auto' }}>
                    {rightCols.map((c) => (
                      <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <input
                          type="text"
                          value={c.label}
                          onChange={(e) => setRightCols((prev) => prev.map((it) => (it.id === c.id ? { ...it, label: e.target.value } : it)))}
                          className="pill-input"
                          style={{ flex: 1, minWidth: '70px', fontSize: '0.74rem', padding: '3px 6px' }}
                        />
                        {rightCols.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setRightCols((prev) => prev.filter((it) => it.id !== c.id))}
                            className="row-del-btn"
                            style={{ padding: '2px 5px', fontSize: '0.68rem' }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="visual-control-group">
                <div className="visual-control-label">
                  <span>CRITERIA ({criteria.length}/6)</span>
                  {criteria.length < 6 && (
                    <button
                      type="button"
                      onClick={() => {
                        const cid = `cr_${Date.now()}`;
                        setCriteria((prev) => [...prev, { id: cid, label: `Criterion ${prev.length + 1}`, weight: 15 }]);
                        setOptions((prev) => prev.map((o) => ({ ...o, scores: { ...o.scores, [cid]: Math.ceil(scaleMax / 2) } })));
                      }}
                      className="pill-button"
                      style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                    >
                      + CRIT
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '140px', overflowY: 'auto' }}>
                  {criteria.map((cr) => (
                    <div key={cr.id} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <input
                        type="text"
                        value={cr.label}
                        onChange={(e) => setCriteria((prev) => prev.map((it) => (it.id === cr.id ? { ...it, label: e.target.value } : it)))}
                        className="pill-input"
                        style={{ flex: 1, minWidth: '70px', fontSize: '0.73rem', padding: '3px 6px' }}
                      />
                      <input
                        type="number"
                        min="0"
                        value={cr.weight}
                        onChange={(e) => {
                          const w = Math.max(0, Number(e.target.value) || 0);
                          setCriteria((prev) => prev.map((it) => (it.id === cr.id ? { ...it, weight: w } : it)));
                        }}
                        className="pill-input"
                        style={{ width: '50px', fontSize: '0.73rem', padding: '3px', textAlign: 'center' }}
                        title="Raw Weight (auto-normalized to 100%)"
                      />
                      {criteria.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setCriteria((prev) => prev.filter((it) => it.id !== cr.id))}
                          className="row-del-btn"
                          style={{ padding: '2px 5px', fontSize: '0.68rem' }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="visual-control-group">
                <div className="visual-control-label">
                  <span>ALTERNATIVES ({options.length}/6)</span>
                  {options.length < 6 && (
                    <button
                      type="button"
                      onClick={() => {
                        const sc = {};
                        for (let i = 0; i < criteria.length; i++) sc[criteria[i].id] = Math.ceil(scaleMax / 2);
                        setOptions((prev) => [...prev, { id: `op_${Date.now()}`, label: `Option ${prev.length + 1}`, scores: sc }]);
                      }}
                      className="pill-button"
                      style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                    >
                      + OPT
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '210px', overflowY: 'auto', paddingRight: '2px' }}>
                  {options.map((op) => (
                    <div
                      key={op.id}
                      style={{
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '6px',
                        padding: '6px',
                        background: 'var(--surface-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <input
                          type="text"
                          value={op.label}
                          onChange={(e) => setOptions((prev) => prev.map((it) => (it.id === op.id ? { ...it, label: e.target.value } : it)))}
                          className="pill-input"
                          style={{ flex: 1, minWidth: '70px', fontSize: '0.74rem', padding: '3px 6px', fontWeight: 700 }}
                        />
                        {options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setOptions((prev) => prev.filter((it) => it.id !== op.id))}
                            className="row-del-btn"
                            style={{ padding: '2px 5px', fontSize: '0.68rem' }}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(78px, 1fr))', gap: '4px' }}>
                        {criteria.map((cr) => (
                          <label key={cr.id} style={{ display: 'flex', flexDirection: 'column', fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cr.label}</span>
                            <input
                              type="number"
                              min="1"
                              max={scaleMax}
                              value={op.scores?.[cr.id] ?? 1}
                              onChange={(e) => {
                                const val = Math.min(scaleMax, Math.max(1, Number(e.target.value) || 1));
                                setOptions((prev) =>
                                  prev.map((it) =>
                                    it.id === op.id ? { ...it, scores: { ...it.scores, [cr.id]: val } } : it
                                  )
                                );
                              }}
                              className="pill-input"
                              style={{ width: '100%', fontSize: '0.72rem', padding: '2px 4px', textAlign: 'center' }}
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      }
      canvasContent={
        <DiagramCanvas
          title={mode === 'MATRIX' ? `MATRIX DIAGRAM (${matrixType})` : 'PRIORITIZATION MATRIX'}
          moduleId="matrix-prioritization"
          exportPrefix={mode === 'MATRIX' ? 'matrix_diagram' : 'prioritization_matrix'}
          viewBoxWidth={mode === 'MATRIX' ? matrixDims.W : prioDims.W}
          viewBoxHeight={mode === 'MATRIX' ? matrixDims.H : prioDims.H}
          statusBadge={
            mode === 'MATRIX'
              ? `${matrixType}-MATRIX`
              : prioStats.winner
                ? `#1 ${truncateLabel(prioStats.winner.label, 14).toUpperCase()}`
                : 'READY'
          }
          statusVariant="optimal"
          metrics={metrics}
          legendItems={legendItems}
          tooltip={tooltip}
          configData={configData}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
        >
          {({ showGrid }) => (mode === 'MATRIX' ? renderMatrixSvg(showGrid) : renderPrioritizationSvg(showGrid))}
        </DiagramCanvas>
      }
    />
  );
};

export default MatrixPrioritizationVisual;
